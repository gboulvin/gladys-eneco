// -----------------------------------------------------------------------------
// Device type: the Eneco DYNAMIC CONTRACT.
//
// One virtual device carrying the price per kWh of the current and of the next
// hour. Refreshing it also feeds the `spot-nl` tariff calendar and fires the
// scene triggers.
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import {
  fetchBelgianPrices,
  fetchMarketPrices,
  summarize,
  toCalendarEntries,
  toQuarterCalendarEntries,
} from '../prices.js';

const DEVICE_TYPE = 'dynamic-contract';
const logger = createLogger({ name: DEVICE_TYPE });

// The contract has no serial: the market it follows identifies it. Never change.
const PLATFORM_DEVICE_ID = 'nl';

export const SPOT_CALENDAR = 'spot-nl';
export const SPOT_CALENDAR_BE = 'spot-be';
export const CHEAP_PRICE_TRIGGER = 'cheap_price_started';
export const TOMORROW_PRICES_TRIGGER = 'tomorrow_prices_available';

const FEATURE = { PRICE: 'price', NEXT_PRICE: 'next-price' };
const DAY_MS = 86_400_000;

// What the last refresh learnt, kept in memory for the widget and to detect the
// transitions that fire the triggers. `null` until the first refresh.
let lastSummary = null;
let lastHadTomorrow = null;
let lastWasCheap = null;

export function getLastSummary() {
  return lastSummary;
}

/** Forget the state of the last refresh (tests). */
export function resetState() {
  lastSummary = null;
  lastHadTomorrow = null;
  lastWasCheap = null;
}

const priceFeature = (ids, key, name) => ({
  name,
  external_id: ids.feature(key),
  category: DEVICE_FEATURE_CATEGORIES.CURRENCY,
  type: DEVICE_FEATURE_TYPES.CURRENCY.DECIMAL,
  unit: DEVICE_FEATURE_UNITS.EURO,
  min: -5,
  max: 10,
  read_only: true,
  has_feedback: false,
  keep_history: true,
});

// Intl formatters hold native memory the GC does not see: build it once and
// reuse it rather than creating one at every call.
const AMSTERDAM_CLOCK = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Amsterdam',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

// Amsterdam midnight, as an instant: the market day starts there.
function startOfDayAmsterdam(now) {
  const parts = AMSTERDAM_CLOCK.formatToParts(new Date(now));
  const get = (type) => Number(parts.find((part) => part.type === type).value);
  return now - ((get('hour') * 60 + get('minute')) * 60_000 + (now % 60_000));
}

export const dynamicPrice = {
  key: DEVICE_TYPE,

  deviceExternalId(gladys) {
    return gladys.externalIds(DEVICE_TYPE, PLATFORM_DEVICE_ID).device;
  },

  featureExternalId(gladys, key) {
    return gladys.externalIds(DEVICE_TYPE, PLATFORM_DEVICE_ID).feature(key);
  },

  buildDevice(gladys) {
    const ids = gladys.externalIds(DEVICE_TYPE, PLATFORM_DEVICE_ID);
    return {
      name: 'Eneco dynamic contract',
      external_id: ids.device,
      // Gladys polls at most once a minute; the user's interval is applied by
      // the poll dispatcher (createPoller in ./index.js).
      should_poll: true,
      poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
      features: [
        priceFeature(ids, FEATURE.PRICE, 'Current price (€/kWh)'),
        priceFeature(ids, FEATURE.NEXT_PRICE, 'Next hour price (€/kWh)'),
      ],
    };
  },

  async onPoll(gladys, config) {
    await refreshPrices(gladys, config, { fireEvents: true });
    await refreshBelgianCalendar(gladys);
  },
};

/**
 * Read the market prices, publish the states and the tariff calendar, and fire
 * the triggers. `fireEvents` is false when the refresh answers a scene action:
 * a scene must never be started as a consequence of its own action.
 * @returns the summary of the prices (see `summarize`)
 */
export async function refreshPrices(gladys, config, { fireEvents = false, now = Date.now() } = {}) {
  const dayStart = startOfDayAmsterdam(now);
  // Yesterday evening to the end of tomorrow: the market publishes tomorrow
  // around 14:00, the calendar accepts at most 7 days ahead.
  const hours = await fetchMarketPrices(
    new Date(dayStart - DAY_MS),
    new Date(dayStart + 3 * DAY_MS),
  );
  if (hours.length === 0) {
    throw new Error('No market price received');
  }
  const summary = summarize(hours, now, config);

  const entries = toCalendarEntries(hours);
  await gladys.publishEnergyCalendar(SPOT_CALENDAR, entries);
  gladys.requestEnergyRecalculation();

  const states = [];
  if (summary.price !== null) {
    states.push({
      device_feature_external_id: dynamicPrice.featureExternalId(gladys, FEATURE.PRICE),
      state: summary.price,
    });
  }
  if (summary.nextPrice !== null) {
    states.push({
      device_feature_external_id: dynamicPrice.featureExternalId(gladys, FEATURE.NEXT_PRICE),
      state: summary.nextPrice,
    });
  }
  if (states.length > 0) {
    await gladys.publishStates(states);
  }
  logger.info(`Prices refreshed: ${summary.price} €/kWh now, ${hours.length} hours known`);

  const hasTomorrow = hours.some(({ start }) => start >= dayStart + DAY_MS);
  const deviceId = dynamicPrice.deviceExternalId(gladys);
  if (fireEvents) {
    // Fire on a transition only, never on the first refresh after a restart.
    if (summary.isCheap && lastWasCheap === false) {
      await gladys.publishSceneEvent(CHEAP_PRICE_TRIGGER, {
        device: deviceId,
        price: summary.price,
        next_price: summary.nextPrice,
        starts_at: summary.startsAt,
      });
    }
    if (hasTomorrow && lastHadTomorrow === false) {
      await gladys.publishSceneEvent(TOMORROW_PRICES_TRIGGER, {
        device: deviceId,
        cheapest_price: summary.cheapest?.price ?? null,
        cheapest_starts_at: summary.cheapest?.startsAt ?? null,
      });
    }
  }
  lastWasCheap = summary.isCheap;
  lastHadTomorrow = hasTomorrow;
  lastSummary = summary;
  return summary;
}

/**
 * Feed the Belgian `spot-be` calendar the Belgian dynamic template reads.
 * Best effort: the Dutch device must keep working when this market is down, so
 * a failure is logged and never thrown.
 * @returns {Promise<boolean>} whether the calendar was published
 */
export async function refreshBelgianCalendar(gladys, { now = Date.now() } = {}) {
  try {
    const dayStart = startOfDayAmsterdam(now);
    const entries = await fetchBelgianPrices(
      new Date(dayStart - DAY_MS),
      new Date(dayStart + 3 * DAY_MS),
    );
    if (entries.length === 0) {
      return false;
    }
    // The core recalculates the costs reading a changed value by itself.
    await gladys.publishEnergyCalendar(SPOT_CALENDAR_BE, toQuarterCalendarEntries(entries));
    return true;
  } catch (err) {
    logger.warn(`Belgian prices not refreshed: ${err.message}`);
    return false;
  }
}
