import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contractPrice, parseMarketPrices, summarize, toCalendarEntries } from '../src/prices.js';
import { contractParams, currentPrice, priceIntervals } from '../src/contract.js';
import { DEFAULT_CONFIG, normalizeConfig } from '../src/config.js';

const HOUR = 3_600_000;
const T0 = Date.UTC(2026, 0, 12, 10); // an exact hour
const hours = [0, 1, 2].map((i) => ({ start: T0 + i * HOUR, price: [0.1, 0.05, 0.2][i] }));
const params = { markup: 0.02, energy_tax: 0.1, vat_percent: 21, cheap_threshold: 0.25 };

test('normalizeConfig coerces numbers and falls back to defaults', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
  const config = normalizeConfig({ markup: '0.02', vat_percent: '', cheap_threshold: 'x' });
  assert.equal(config.markup, 0.02);
  assert.equal(config.vat_percent, DEFAULT_CONFIG.vat_percent);
  assert.equal(config.cheap_threshold, DEFAULT_CONFIG.cheap_threshold);
});

test('contractPrice adds margin and tax, then VAT', () => {
  assert.equal(contractPrice(0.1, params), 0.2662); // (0.1+0.02+0.1)*1.21
});

test('parseMarketPrices keeps usable whole hours, sorted', () => {
  const body = {
    Prices: [
      { price: 0.2, readingDate: new Date(T0 + HOUR).toISOString() },
      { price: 'x', readingDate: new Date(T0).toISOString() },
      { price: 0.1, readingDate: new Date(T0 + 1000).toISOString() },
      { price: 0.1, readingDate: new Date(T0).toISOString() },
    ],
  };
  assert.deepEqual(parseMarketPrices(body), [
    { start: T0, price: 0.1 },
    { start: T0 + HOUR, price: 0.2 },
  ]);
  assert.deepEqual(parseMarketPrices({}), []);
});

test('an hour becomes two half-hour calendar slots', () => {
  const entries = toCalendarEntries([hours[0]]);
  assert.equal(entries.length, 2);
  assert.equal(entries[1].starts_at, new Date(T0 + HOUR / 2).toISOString());
  assert.equal(entries[1].price, 0.1);
});

test('summarize finds current, next and cheapest hour', () => {
  const s = summarize(hours, T0 + 1000, params);
  assert.equal(s.price, contractPrice(0.1, params));
  assert.equal(s.nextPrice, contractPrice(0.05, params));
  assert.equal(s.cheapest.startsAt, new Date(T0 + HOUR).toISOString());
  assert.equal(s.isCheap, false);
  assert.equal(summarize(hours, T0 + HOUR + 1, params).isCheap, true);
  assert.equal(summarize(hours, T0 - 10 * HOUR, params).price, null);
});

test('contract inputs override the integration config', () => {
  const config = normalizeConfig({ markup: 0.5 });
  assert.equal(contractParams({ inputs: { markup: 0.01 } }, config).markup, 0.01);
  assert.equal(contractParams({ inputs: {} }, config).markup, 0.5);
});

test('priceIntervals prices each half hour with the price of its hour', async () => {
  const config = normalizeConfig(params);
  const intervals = [
    { starts_at: new Date(T0).toISOString(), kwh: 1 },
    { starts_at: new Date(T0 + HOUR / 2).toISOString(), kwh: 2 },
    { starts_at: new Date(T0 + HOUR).toISOString(), kwh: 1 },
  ];
  const costs = await priceIntervals(
    { contract: { inputs: {} }, intervals },
    config,
    async () => hours,
  );
  assert.deepEqual(
    costs.map((c) => c.cost),
    [contractPrice(0.1, params), 2 * contractPrice(0.1, params), contractPrice(0.05, params)],
  );
});

test('priceIntervals never answers a silent zero when a price is missing', async () => {
  const intervals = [{ starts_at: new Date(T0 + 5 * HOUR).toISOString(), kwh: 1 }];
  await assert.rejects(
    priceIntervals({ contract: {}, intervals }, normalizeConfig(), async () => hours),
    /No market price/,
  );
});

test('a negative market price costs nothing, never a negative cost', async () => {
  const intervals = [{ starts_at: new Date(T0).toISOString(), kwh: 1 }];
  const [{ cost }] = await priceIntervals(
    { contract: {}, intervals },
    normalizeConfig({ energy_tax: 0, markup: 0 }),
    async () => [{ start: T0, price: -0.3 }],
  );
  assert.equal(cost, 0);
});

test('currentPrice resolves the price and when it changes', async () => {
  const result = await currentPrice(
    { contract: {} },
    normalizeConfig(params),
    T0 + 5,
    async () => hours,
  );
  assert.equal(result.price, contractPrice(0.1, params));
  assert.equal(result.valid_until, new Date(T0 + HOUR).toISOString());
  assert.equal(result.next_price, contractPrice(0.05, params));
  assert.deepEqual(await currentPrice({ contract: {} }, normalizeConfig(), T0, async () => []), {
    price: null,
  });
});
