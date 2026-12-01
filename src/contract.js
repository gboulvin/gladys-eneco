// -----------------------------------------------------------------------------
// Delegated pricing of the Eneco dynamic contract (energy contracts capability).
//
// Gladys sends the half-hour intervals of one billing period; each one costs
// its kWh times the price of the hour it falls in. Deterministic: a retry
// gets the same answer.
// -----------------------------------------------------------------------------

import { fetchMarketPrices, contractPrice } from './prices.js';

const HOUR_MS = 3_600_000;

// The contract inputs (template `inputs`) override the integration config.
export function contractParams(contract, config) {
  const inputs = contract?.inputs ?? {};
  const pick = (key) =>
    Number.isFinite(Number(inputs[key])) && inputs[key] !== null && inputs[key] !== ''
      ? Number(inputs[key])
      : config[key];
  return {
    markup: pick('markup'),
    energy_tax: pick('energy_tax'),
    vat_percent: pick('vat_percent'),
    cheap_threshold: config.cheap_threshold,
  };
}

const hourOf = (isoDate) => Math.floor(Date.parse(isoDate) / HOUR_MS) * HOUR_MS;

/**
 * Price the intervals: `[{ starts_at, cost, label }]`, one per interval. An
 * hour without market price throws: the core retries later, and never stores
 * a silent zero.
 */
export async function priceIntervals(
  { contract, intervals },
  config,
  fetchPrices = fetchMarketPrices,
) {
  if (intervals.length === 0) {
    return [];
  }
  const params = contractParams(contract, config);
  const starts = intervals.map(({ starts_at }) => hourOf(starts_at));
  const from = new Date(Math.min(...starts));
  const till = new Date(Math.max(...starts) + HOUR_MS);
  const byHour = new Map((await fetchPrices(from, till)).map(({ start, price }) => [start, price]));
  return intervals.map(({ starts_at, kwh }) => {
    const market = byHour.get(hourOf(starts_at));
    if (market === undefined) {
      throw new Error(`No market price for ${starts_at}`);
    }
    // A negative price is a credit the contract does not pay out as a cost.
    const cost = Math.max(0, kwh * contractPrice(market, params));
    return { starts_at, cost, label: 'Eneco dynamic' };
  });
}

/**
 * Current price of the contract and when it changes.
 * @returns {Promise<{ price: number|null, valid_until?: string, next_price?: number }>}
 */
export async function currentPrice(
  { contract },
  config,
  now = Date.now(),
  fetchPrices = fetchMarketPrices,
) {
  const params = contractParams(contract, config);
  const hour = Math.floor(now / HOUR_MS) * HOUR_MS;
  const prices = await fetchPrices(new Date(hour), new Date(hour + 2 * HOUR_MS));
  const current = prices.find(({ start }) => start === hour);
  if (!current) {
    return { price: null };
  }
  const next = prices.find(({ start }) => start === hour + HOUR_MS);
  return {
    price: contractPrice(current.price, params),
    valid_until: new Date(hour + HOUR_MS).toISOString(),
    ...(next ? { next_price: contractPrice(next.price, params) } : {}),
    label: 'Eneco dynamic',
  };
}
