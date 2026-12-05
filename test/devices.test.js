import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices, createPoller, DEVICE_BLUEPRINTS } from '../src/devices/index.js';
import {
  CHEAP_PRICE_TRIGGER,
  TOMORROW_PRICES_TRIGGER,
  SPOT_CALENDAR,
  refreshBelgianCalendar,
  refreshPrices,
  resetState,
} from '../src/devices/dynamicPrice.js';
import { normalizeConfig } from '../src/config.js';
import { fetchMarketPrices } from '../src/prices.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const HOUR = 3_600_000;
const config = normalizeConfig({ markup: 0, energy_tax: 0, vat_percent: 0, cheap_threshold: 0.1 });
// 2026-01-12 10:00 UTC = 11:00 in Amsterdam; Amsterdam midnight = 23:00 UTC the day before.
const NOW = Date.UTC(2026, 0, 12, 10, 20);
const DAY_START = Date.UTC(2026, 0, 11, 23);

const makeGladys = () => createFakeGladys({ energyCalendars: { [SPOT_CALENDAR]: [] } });
const hoursOf = (list, first) => list.map((price, i) => ({ start: first + i * HOUR, price }));

const realFetch = globalThis.fetch;
beforeEach(() => resetState());
afterEach(() => {
  globalThis.fetch = realFetch;
});

// Replace the network by a list of hours (ms start, market price), changeable.
function stubFetch(list) {
  const source = { list };
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => ({
      Prices: source.list.map(({ start, price }) => ({
        price,
        readingDate: new Date(start).toISOString(),
      })),
    }),
  });
  return source;
}

test('Gladys accepts the discovery payload, every feature has its columns', async () => {
  const gladys = makeGladys();
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
  assert.equal(gladys.fake.discoveredDevices.length, DEVICE_BLUEPRINTS.length);
  for (const device of buildDiscoveredDevices(gladys, config)) {
    for (const f of device.features) {
      assert.ok(f.name && Number.isFinite(f.min) && Number.isFinite(f.max) && f.min <= f.max);
      assert.equal(typeof f.read_only, 'boolean');
      assert.equal(typeof f.has_feedback, 'boolean');
    }
  }
});

test('the poller reads at the configured interval', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const gladys = makeGladys();
  stubFetch(hoursOf([0.3, 0.1], Date.now() - (Date.now() % HOUR)));
  const poll = createPoller();
  const device = { external_id: DEVICE_BLUEPRINTS[0].deviceExternalId(gladys) };
  const cfg = normalizeConfig({ poll_frequency: 300 });
  assert.equal(
    DEVICE_BLUEPRINTS[0].buildDevice(gladys, cfg).poll_frequency,
    DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
  );
  assert.equal(await poll(gladys, device, cfg), true, 'first poll reads');
  t.mock.timers.tick(DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
  assert.equal(await poll(gladys, device, cfg), false, 'skipped after one minute');
  t.mock.timers.tick(4 * DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
  assert.equal(await poll(gladys, device, cfg), true, 'read again after five minutes');
  assert.equal(await poll(gladys, { external_id: 'unknown' }, cfg), false);
});

test('a refresh publishes the states and the half-hourly spot calendar', async () => {
  const gladys = makeGladys();
  stubFetch(hoursOf([0.3, 0.08, 0.2], NOW - (NOW % HOUR)));
  const summary = await refreshPrices(gladys, config, { now: NOW });
  assert.equal(summary.price, 0.3);
  assert.equal(summary.nextPrice, 0.08);
  const [price, next] = gladys.fake.states;
  assert.equal(price.state, 0.3);
  assert.equal(next.state, 0.08);
  assert.equal(gladys.fake.publishedEnergyCalendars.length, 1);
  assert.equal(gladys.fake.energyRecalculations, 1);
});

test('the cheap trigger fires on the transition only, never on the first refresh', async () => {
  const gladys = makeGladys();
  const first = NOW - (NOW % HOUR);
  const source = stubFetch(hoursOf([0.05, 0.3], first));
  await refreshPrices(gladys, config, { fireEvents: true, now: NOW });
  assert.equal(gladys.fake.sceneEvents.length, 0, 'unknown before: no event after a restart');

  source.list = hoursOf([0.3, 0.05], first);
  await refreshPrices(gladys, config, { fireEvents: true, now: NOW });
  assert.equal(gladys.fake.sceneEvents.length, 0, 'not cheap');

  await refreshPrices(gladys, config, { fireEvents: true, now: NOW + HOUR });
  assert.equal(gladys.fake.sceneEvents.length, 1);
  assert.equal(gladys.fake.sceneEvents[0].key, CHEAP_PRICE_TRIGGER);

  await refreshPrices(gladys, config, { fireEvents: true, now: NOW + HOUR });
  assert.equal(gladys.fake.sceneEvents.length, 1, 'still cheap: no second event');
});

test('the tomorrow trigger fires when the next day appears, and its data is declared', async () => {
  const gladys = makeGladys();
  const source = stubFetch(hoursOf([0.2], DAY_START));
  await refreshPrices(gladys, config, { fireEvents: true, now: NOW });
  source.list = hoursOf([0.2, 0.1], DAY_START + 24 * HOUR - HOUR);
  await refreshPrices(gladys, config, { fireEvents: true, now: NOW });
  const events = gladys.fake.sceneEvents.filter((e) => e.key === TOMORROW_PRICES_TRIGGER);
  assert.equal(events.length, 1);
  const trigger = manifest.scene_triggers.find((x) => x.key === TOMORROW_PRICES_TRIGGER);
  const declared = [...trigger.fields, ...trigger.variables].map((x) => x.key);
  for (const key of Object.keys(events[0].data)) {
    assert.ok(declared.includes(key), `data.${key} is not declared`);
  }
});

test('no event is fired when fireEvents is false', async () => {
  const gladys = makeGladys();
  const first = NOW - (NOW % HOUR);
  const source = stubFetch(hoursOf([0.3, 0.3], first));
  await refreshPrices(gladys, config, { fireEvents: true, now: NOW });
  source.list = hoursOf([0.05, 0.05], first);
  await refreshPrices(gladys, config, { fireEvents: false, now: NOW });
  assert.equal(gladys.fake.sceneEvents.length, 0);
});

test('a refresh without any price fails', async () => {
  stubFetch([]);
  await assert.rejects(refreshPrices(makeGladys(), config, { now: NOW }), /No market price/);
});

test('fetchMarketPrices reads the HTTP response and refuses an error status', async () => {
  stubFetch(hoursOf([0.1], NOW - (NOW % HOUR)));
  assert.equal((await fetchMarketPrices(new Date(NOW), new Date(NOW + HOUR))).length, 1);
  globalThis.fetch = async () => ({ ok: false, status: 500 });
  await assert.rejects(fetchMarketPrices(new Date(NOW), new Date(NOW + HOUR)), /HTTP 500/);
});

test('the Belgian calendar is published best effort, never failing the poll', async () => {
  const gladys = createFakeGladys({ energyCalendars: { 'spot-be': [] } });
  const first = Math.floor(NOW / 900_000) * 900;
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => ({ unix_seconds: [first, first + 900], price: [100, 200] }),
  });
  assert.equal(await refreshBelgianCalendar(gladys, { now: NOW }), true);
  assert.equal(gladys.fake.publishedEnergyCalendars.length, 1);
  globalThis.fetch = async () => ({ ok: false, status: 500 });
  assert.equal(await refreshBelgianCalendar(gladys, { now: NOW }), false);
  globalThis.fetch = async () => ({ ok: true, json: async () => ({}) });
  assert.equal(await refreshBelgianCalendar(gladys, { now: NOW }), false);
});
