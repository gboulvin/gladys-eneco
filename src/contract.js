// -----------------------------------------------------------------------------
// Delegated pricing of the Eneco contracts (energy contracts capability):
// dynamic (Netherlands, Belgium) and fixed (Netherlands, Belgium) electricity.
//
// Gladys sends the half-hour intervals of one billing period; each one costs
// its kWh times the price of the market at that time (dynamic) or the fixed
// price. Deterministic: a retry gets the same answer.
// -----------------------------------------------------------------------------

import {
  fetchMarketPrices,
  fetchBelgianPrices,
  contractPrice,
  intervalPrice,
  priceAt,
} from './prices.js';

const HOUR_MS = 3_600_000;
const QUARTER_MS = HOUR_MS / 4;

// The contract templates of the manifest `energy_contracts.templates`. Keys are
// forever: a user's contracts reference them. `vat` is the residential VAT of
// the country (NL 21 %, BE 6 %), used when the contract gives none. Only the
// original Dutch dynamic template falls back on the integration config, so a
// Belgian contract never inherits a Dutch margin.
export const TEMPLATES = {
  'eneco-dynamic': {
    kind: 'dynamic',
    market: 'nl',
    vat: 21,
    useConfig: true,
    label: 'Eneco dynamic',
  },
  'eneco-dynamic-be': { kind: 'dynamic', market: 'be', vat: 6, label: 'Eneco dynamic BE' },
  'eneco-fixed-nl': { kind: 'fixed', vat: 21, label: 'Eneco fixed' },
  'eneco-fixed-be': { kind: 'fixed', vat: 6, label: 'Eneco fixed BE' },
};

const MARKETS = {
  nl: { fetch: fetchMarketPrices, step: HOUR_MS },
  be: { fetch: fetchBelgianPrices, step: QUARTER_MS },
};

function templateOf(contract) {
  // A contract without template key is the first template, for old callers.
  const key = contract?.template_key ?? 'eneco-dynamic';
  const template = TEMPLATES[key];
  if (!template) {
    throw new Error(`Unknown contract template: ${key}`);
  }
  return template;
}

// The contract inputs (template `inputs`) override the integration config.
export function contractParams(contract, config) {
  const template = templateOf(contract);
  const inputs = contract?.inputs ?? {};
  const fallback = template.useConfig
    ? config
    : { markup: 0, energy_tax: 0, vat_percent: template.vat, price: undefined };
  const pick = (key) =>
    Number.isFinite(Number(inputs[key])) && inputs[key] !== null && inputs[key] !== ''
      ? Number(inputs[key])
      : fallback[key];
  const params = {
    markup: pick('markup'),
    energy_tax: pick('energy_tax'),
    vat_percent: pick('vat_percent'),
    cheap_threshold: config.cheap_threshold,
  };
  if (template.kind === 'fixed') {
    // The fixed energy price is the whole point of the contract: without it
    // there is nothing honest to answer, and a zero would hide the mistake.
    const price = pick('price');
    if (price === undefined) {
      throw new Error('The fixed price of the contract is missing');
    }
    params.price = price;
  }
  return params;
}

// Price per kWh, VAT included, for a market price (dynamic) or for the fixed
// price of the contract.
function pricePerKwh(template, params, market) {
  return contractPrice(template.kind === 'fixed' ? params.price : market, {
    ...params,
    // A fixed contract carries its margin inside the price.
    markup: template.kind === 'fixed' ? 0 : params.markup,
  });
}

const hourOf = (isoDate) => Math.floor(Date.parse(isoDate) / HOUR_MS) * HOUR_MS;

/**
 * Price the intervals: `[{ starts_at, cost, label }]`, one per interval. An
 * hour without market price throws: the core retries later, and never stores
 * a silent zero.
 */
export async function priceIntervals({ contract, intervals }, config, fetchPrices) {
  if (intervals.length === 0) {
    return [];
  }
  const template = templateOf(contract);
  const params = contractParams(contract, config);
  let market = () => undefined;
  if (template.kind === 'dynamic') {
    const starts = intervals.map(({ starts_at }) => hourOf(starts_at));
    const from = new Date(Math.min(...starts));
    const till = new Date(Math.max(...starts) + HOUR_MS);
    const entries = await (fetchPrices ?? MARKETS[template.market].fetch)(from, till);
    market = (startsAt) => {
      const price = intervalPrice(entries, Date.parse(startsAt));
      if (price === undefined) {
        throw new Error(`No market price for ${startsAt}`);
      }
      return price;
    };
  }
  return intervals.map(({ starts_at, kwh }) => {
    // A negative price is a credit the contract does not pay out as a cost.
    const cost = Math.max(0, kwh * pricePerKwh(template, params, market(starts_at)));
    return { starts_at, cost, label: template.label };
  });
}

/**
 * Current price of the contract and when it changes.
 * @returns {Promise<{ price: number|null, valid_until?: string, next_price?: number }>}
 */
export async function currentPrice({ contract }, config, now = Date.now(), fetchPrices) {
  const template = templateOf(contract);
  const params = contractParams(contract, config);
  if (template.kind === 'fixed') {
    return { price: pricePerKwh(template, params), label: template.label };
  }
  const { fetch: fetchMarket, step } = MARKETS[template.market];
  const hour = Math.floor(now / HOUR_MS) * HOUR_MS;
  const entries = await (fetchPrices ?? fetchMarket)(new Date(hour), new Date(hour + 2 * HOUR_MS));
  const current = [...entries].reverse().find(({ start }) => start <= now);
  if (!current || priceAt(entries, now) === undefined) {
    return { price: null };
  }
  // A gap in the market data is not a next price.
  const next = entries.find(({ start }) => start > current.start && start - current.start <= step);
  return {
    price: pricePerKwh(template, params, current.price),
    valid_until: new Date(next ? next.start : current.start + step).toISOString(),
    ...(next ? { next_price: pricePerKwh(template, params, next.price) } : {}),
    label: template.label,
  };
}
