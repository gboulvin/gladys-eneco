import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { PRICES_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { SPOT_CALENDAR, resetState } from '../src/devices/dynamicPrice.js';
import { buildDiscoveredDevices } from '../src/devices/index.js';
import { normalizeConfig } from '../src/config.js';

const HOUR = 3_600_000;
const config = normalizeConfig({ markup: 0, energy_tax: 0, vat_percent: 0 });
const realFetch = globalThis.fetch;
const makeGladys = () => createFakeGladys({ energyCalendars: { [SPOT_CALENDAR]: [] } });

afterEach(() => {
  globalThis.fetch = realFetch;
  resetState();
});

// The market answers the current hour at 0.05 and the next at 0.2.
function stubMarket() {
  const first = Date.now() - (Date.now() % HOUR);
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => ({
      Prices: [0.05, 0.2].map((price, i) => ({
        price,
        readingDate: new Date(first + i * HOUR).toISOString(),
      })),
    }),
  });
}

test('the refresh_prices scene action returns its declared outputs and fires no trigger', async () => {
  stubMarket();
  const gladys = makeGladys();
  const outputs = await SCENE_ACTIONS.refresh_prices(gladys, { fields: {}, config });
  assert.deepEqual(outputs, { current_price: 0.05, next_price: 0.2, is_cheap: true });
  assert.equal(gladys.fake.sceneEvents.length, 0);
});

test('the refresh_prices scene action fails when the provider is down', async () => {
  globalThis.fetch = async () => ({ ok: false, status: 503 });
  await assert.rejects(SCENE_ACTIONS.refresh_prices(makeGladys(), { fields: {}, config }), /503/);
});

test('the widget content is valid, before and after a refresh', async () => {
  const gladys = makeGladys();
  const widget = WIDGETS[PRICES_WIDGET];
  const get = () => widget.get(gladys, { settings: {}, language: 'en', units: 'metric', config });
  assert.deepEqual(validateWidgetContent(await get()), []);

  stubMarket();
  await widget.action(gladys, { actionKey: 'refresh', params: {}, settings: {}, config });
  const content = await get();
  assert.deepEqual(validateWidgetContent(content), []);
  const status = content.components.find((c) => c.type === 'status');
  assert.ok(
    status.items.some((item) => item.color === 'success'),
    'cheap price shows success',
  );
});

test('the live tiles reference published features', async () => {
  const gladys = makeGladys();
  const ids = new Set(
    buildDiscoveredDevices(gladys, config).flatMap((d) => d.features.map((f) => f.external_id)),
  );
  const content = await WIDGETS[PRICES_WIDGET].get(gladys, { config });
  const tiles = content.components.filter((c) => c.device_feature);
  assert.equal(tiles.length, 2);
  for (const tile of tiles) {
    assert.ok(ids.has(tile.device_feature));
  }
});

test('the refresh button answers a short multi-language toast; unknown actions fail', async () => {
  stubMarket();
  const gladys = makeGladys();
  const widget = WIDGETS[PRICES_WIDGET];
  const toast = await widget.action(gladys, { actionKey: 'refresh', params: {}, config });
  for (const lang of ['en', 'fr', 'de', 'es']) {
    assert.ok(toast[lang] && toast[lang].length <= 200);
  }
  await assert.rejects(widget.action(gladys, { actionKey: 'nope', params: {}, config }), /Unknown/);
});

test('refreshWidgets nudges every widget', () => {
  const gladys = makeGladys();
  refreshWidgets(gladys);
  assert.deepEqual(gladys.fake.widgetRefreshes, Object.keys(WIDGETS));
});
