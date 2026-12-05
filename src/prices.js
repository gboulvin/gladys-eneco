// -----------------------------------------------------------------------------
// Dynamic prices: the hourly day-ahead market prices of the Netherlands, read
// from the public EnergyZero API (no account, no key), and the maths that turns
// a market price into the price of an Eneco dynamic contract.
//
// Pure functions except fetchMarketPrices: the tests never touch the network.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'prices' });

const HOUR_MS = 3_600_000;
const HALF_HOUR_MS = HOUR_MS / 2;
const QUARTER_MS = HOUR_MS / 4;
const API_URL = 'https://api.energyzero.nl/v1/energyprices';
// Public, keyless: Belgian day-ahead prices (CC BY 4.0, Bundesnetzagentur | SMARD.de).
const ENERGY_CHARTS_URL = 'https://api.energy-charts.info/price';

/**
 * Fetch the hourly market prices of electricity (euros per kWh, VAT excluded)
 * between two instants.
 * @param {Date} from
 * @param {Date} till
 * @returns {Promise<Array<{ start: number, price: number }>>} ascending, `start` in ms
 */
export async function fetchMarketPrices(from, till) {
  // interval=4 is hourly, usageType=1 is electricity, inclBtw=false excludes VAT.
  const url =
    `${API_URL}?fromDate=${from.toISOString()}&tillDate=${till.toISOString()}` +
    `&interval=4&usageType=1&inclBtw=false`;
  logger.debug('EnergyZero request ->', url);
  const response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (!response.ok) {
    throw new Error(`EnergyZero HTTP ${response.status}`);
  }
  return parseMarketPrices(await response.json());
}

/**
 * Read the EnergyZero payload, ignoring the entries that are not a usable hour.
 * @param {{ Prices?: Array<{ price: number, readingDate: string }> }} body
 */
export function parseMarketPrices(body) {
  return (body?.Prices ?? [])
    .map((entry) => ({ start: Date.parse(entry.readingDate), price: Number(entry.price) }))
    .filter(
      ({ start, price }) =>
        Number.isFinite(start) && Number.isFinite(price) && start % HOUR_MS === 0,
    )
    .sort((a, b) => a.start - b.start);
}

/**
 * Price per kWh of the contract (VAT included) for a market price.
 * Rounded to 5 decimals: it is a display and billing value, not a float.
 */
export function contractPrice(marketPrice, { markup, energy_tax, vat_percent }) {
  const total = (marketPrice + markup + energy_tax) * (1 + vat_percent / 100);
  return Math.round(total * 1e5) / 1e5;
}

/**
 * The tariff calendar of Gladys is half-hourly: each hour covers two slots.
 */
export function toCalendarEntries(hours) {
  return hours.flatMap(({ start, price }) => [
    { starts_at: new Date(start).toISOString(), price },
    { starts_at: new Date(start + HALF_HOUR_MS).toISOString(), price },
  ]);
}

/**
 * The hour containing `now`, the next one, and the cheapest remaining hour.
 * @param {Array<{ start: number, price: number }>} hours market prices
 * @param {number} now ms
 */
export function summarize(hours, now, params) {
  const current = hours.find(({ start }) => start <= now && now < start + HOUR_MS);
  const next = hours.find(({ start }) => start === (current?.start ?? NaN) + HOUR_MS);
  const upcoming = hours
    .filter(({ start }) => start + HOUR_MS > now)
    .map(({ start, price }) => ({ start, price: contractPrice(price, params) }));
  const cheapest = upcoming.reduce(
    (best, hour) => (!best || hour.price < best.price ? hour : best),
    null,
  );
  const price = current ? contractPrice(current.price, params) : null;
  return {
    startsAt: current ? new Date(current.start).toISOString() : null,
    price,
    nextPrice: next ? contractPrice(next.price, params) : null,
    cheapest: cheapest
      ? { startsAt: new Date(cheapest.start).toISOString(), price: cheapest.price }
      : null,
    isCheap: price !== null && price <= params.cheap_threshold,
    hours: hours.length,
  };
}

const DAY_MS = 86_400_000;
const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);

/**
 * Fetch the Belgian day-ahead market prices (euros per kWh, VAT excluded)
 * from Energy-Charts. The market is quoted per quarter hour; older days are
 * hourly: `start` is the instant each price begins.
 * @param {Date} from
 * @param {Date} till
 * @returns {Promise<Array<{ start: number, price: number }>>} ascending, `start` in ms
 */
export async function fetchBelgianPrices(from, till) {
  // The API takes UTC days: ask one more and cut locally.
  const url =
    `${ENERGY_CHARTS_URL}?bzn=BE&start=${isoDay(from.getTime())}` +
    `&end=${isoDay(till.getTime() + DAY_MS)}`;
  logger.debug('Energy-Charts request ->', url);
  const response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (!response.ok) {
    throw new Error(`Energy-Charts HTTP ${response.status}`);
  }
  return parseBelgianPrices(await response.json()).filter(
    ({ start }) => start >= from.getTime() && start < till.getTime(),
  );
}

/**
 * Read the Energy-Charts payload (EUR/MWh) into euros per kWh, ignoring the
 * entries that are not a usable quarter hour.
 * @param {{ unix_seconds?: number[], price?: Array<number|null> }} body
 */
export function parseBelgianPrices(body) {
  const seconds = body?.unix_seconds ?? [];
  const prices = body?.price ?? [];
  return seconds
    .map((second, i) => ({
      start: Number(second) * 1000,
      price: prices[i] === null ? NaN : Number(prices[i]) / 1000,
    }))
    .filter(
      ({ start, price }) =>
        Number.isFinite(start) && Number.isFinite(price) && start % QUARTER_MS === 0,
    )
    .sort((a, b) => a.start - b.start);
}

/**
 * Market price in force at an instant: the latest entry that began before it,
 * for as long as the entry lasts (up to the next one; the last one lasts as
 * long as the entry before it, an hour at most). `undefined` when the market
 * has no price there (never a zero).
 */
export function priceAt(entries, instant) {
  let index = -1;
  while (index + 1 < entries.length && entries[index + 1].start <= instant) {
    index += 1;
  }
  if (index < 0) {
    return undefined;
  }
  const { start, price } = entries[index];
  const lasts = entries[index + 1]
    ? entries[index + 1].start - start
    : index > 0
      ? start - entries[index - 1].start
      : HOUR_MS;
  return instant - start < Math.min(lasts, HOUR_MS) ? price : undefined;
}

/**
 * Market price of a half-hour consumption interval: the mean of its two
 * quarter hours (the same value twice on an hourly market). `undefined` when
 * one is unknown.
 */
export function intervalPrice(entries, start) {
  const first = priceAt(entries, start);
  const second = priceAt(entries, start + QUARTER_MS);
  return first === undefined || second === undefined ? undefined : (first + second) / 2;
}

/** Entries of a 15-minute tariff calendar (`spot-be`). */
export function toQuarterCalendarEntries(entries) {
  return entries.map(({ start, price }) => ({ starts_at: new Date(start).toISOString(), price }));
}
