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

// --- Belgium, fixed contracts ------------------------------------------------
import {
  parseBelgianPrices,
  intervalPrice,
  toQuarterCalendarEntries,
  fetchBelgianPrices,
} from '../src/prices.js';
import { TEMPLATES } from '../src/contract.js';

const QUARTER = HOUR / 4;
const quarters = [100, 200, 300, 400].map((mwh, i) => ({
  start: T0 + i * QUARTER,
  price: mwh / 1000,
}));

test('parseBelgianPrices converts EUR/MWh to EUR/kWh and drops unusable entries', () => {
  const body = {
    unix_seconds: [T0 / 1000, T0 / 1000 + 900, T0 / 1000 + 1, T0 / 1000 + 1800],
    price: [120, null, 50, -10],
  };
  assert.deepEqual(parseBelgianPrices(body), [
    { start: T0, price: 0.12 },
    { start: T0 + 2 * QUARTER, price: -0.01 },
  ]);
  assert.deepEqual(parseBelgianPrices({}), []);
});

test('a half hour takes the mean of its two quarter hours', () => {
  assert.ok(Math.abs(intervalPrice(quarters, T0) - 0.15) < 1e-12);
  assert.ok(Math.abs(intervalPrice(quarters, T0 + 2 * QUARTER) - 0.35) < 1e-12);
  assert.equal(intervalPrice(quarters, T0 + 4 * QUARTER), undefined);
  assert.equal(toQuarterCalendarEntries(quarters).length, 4);
});

test('the Belgian dynamic template prices from the 15-minute market, with 6 % VAT', async () => {
  const contract = { template_key: 'eneco-dynamic-be', inputs: { markup: 0.01 } };
  const intervals = [{ starts_at: new Date(T0).toISOString(), kwh: 2 }];
  const [{ cost, label }] = await priceIntervals(
    { contract, intervals },
    normalizeConfig({ markup: 0.5, vat_percent: 21 }),
    async () => quarters,
  );
  // The Dutch config never leaks in: (0.15 + 0.01 + 0) * 1.06 per kWh.
  assert.equal(cost, 2 * contractPrice(0.15, { markup: 0.01, energy_tax: 0, vat_percent: 6 }));
  assert.equal(label, 'Eneco dynamic BE');
  await assert.rejects(
    priceIntervals(
      { contract, intervals: [{ starts_at: new Date(T0 + HOUR).toISOString(), kwh: 1 }] },
      normalizeConfig(),
      async () => quarters,
    ),
    /No market price/,
  );
});

test('the Belgian current price moves every quarter hour', async () => {
  const result = await currentPrice(
    { contract: { template_key: 'eneco-dynamic-be', inputs: { vat_percent: 0 } } },
    normalizeConfig(),
    T0 + QUARTER + 5,
    async () => quarters,
  );
  assert.equal(result.price, 0.2);
  assert.equal(result.next_price, 0.3);
  assert.equal(result.valid_until, new Date(T0 + 2 * QUARTER).toISOString());
});

test('fixed contracts price kWh x (price + tax) x VAT, and refuse a missing price', async () => {
  const intervals = [{ starts_at: new Date(T0).toISOString(), kwh: 2 }];
  for (const [key, vat] of [
    ['eneco-fixed-nl', 21],
    ['eneco-fixed-be', 6],
  ]) {
    const contract = { template_key: key, inputs: { price: 0.2, energy_tax: 0.05 } };
    const [{ cost }] = await priceIntervals({ contract, intervals }, normalizeConfig());
    assert.equal(cost, 2 * contractPrice(0.2, { markup: 0, energy_tax: 0.05, vat_percent: vat }));
    const current = await currentPrice({ contract }, normalizeConfig());
    assert.equal(
      current.price,
      contractPrice(0.2, { markup: 0, energy_tax: 0.05, vat_percent: vat }),
    );
    assert.equal(current.valid_until, undefined);
    await assert.rejects(
      priceIntervals({ contract: { template_key: key, inputs: {} }, intervals }, normalizeConfig()),
      /fixed price/,
    );
  }
});

test('an unknown template is refused, and every template is declared in the manifest', async () => {
  await assert.rejects(
    currentPrice({ contract: { template_key: 'nope' } }, normalizeConfig()),
    /Unknown contract template/,
  );
  const { readFile } = await import('node:fs/promises');
  const manifest = JSON.parse(
    await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
  );
  const declared = manifest.energy_contracts.templates.map((t) => t.key).sort();
  assert.deepEqual(declared, Object.keys(TEMPLATES).sort());
});

test('fetchBelgianPrices keeps the requested window and refuses an error status', async () => {
  const realFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => ({
      ok: true,
      json: async () => ({
        unix_seconds: [T0 / 1000 - 900, T0 / 1000, T0 / 1000 + 900],
        price: [100, 200, 300],
      }),
    });
    const got = await fetchBelgianPrices(new Date(T0), new Date(T0 + QUARTER));
    assert.deepEqual(got, [{ start: T0, price: 0.2 }]);
    globalThis.fetch = async () => ({ ok: false, status: 503 });
    await assert.rejects(fetchBelgianPrices(new Date(T0), new Date(T0 + HOUR)), /503/);
  } finally {
    globalThis.fetch = realFetch;
  }
});
