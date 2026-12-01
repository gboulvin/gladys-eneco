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
const API_URL = 'https://api.energyzero.nl/v1/energyprices';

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
