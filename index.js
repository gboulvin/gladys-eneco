// -----------------------------------------------------------------------------
// Entry point of the Eneco integration: SDK wiring only. Handlers are
// registered BEFORE connect(); the logic lives in src/.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './src/config.js';
import { currentPrice, priceIntervals } from './src/contract.js';
import { buildDiscoveredDevices, createPoller } from './src/devices/index.js';
import { refreshBelgianCalendar, refreshPrices } from './src/devices/dynamicPrice.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();

// Current configuration (hot-reloaded via onConfigUpdated).
let config = normalizeConfig();

// --- Discovery ---------------------------------------------------------------
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing discovered devices');
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
});

// --- Polling: the poller applies the refresh interval of the config ----------
const pollDevice = createPoller();
gladys.onPoll(async (device) => {
  if (!(await pollDevice(gladys, device, config))) {
    logger.debug(`onPoll skipped (not due) for ${device.external_id}`);
  }
});

// --- Manifest action: button of the Configuration screen ---------------------
gladys.onAction('test_prices', async () => {
  logger.info('Action test_prices -> live request to the price provider');
  const summary = await refreshPrices(gladys, config, { fireEvents: false });
  await refreshBelgianCalendar(gladys);
  return {
    en: `Prices OK: ${summary.price} €/kWh now, ${summary.hours} hours known.`,
    fr: `Prix OK : ${summary.price} €/kWh actuellement, ${summary.hours} heures connues.`,
    de: `Preise OK: aktuell ${summary.price} €/kWh, ${summary.hours} Stunden bekannt.`,
    es: `Precios OK: ${summary.price} €/kWh ahora, ${summary.hours} horas conocidas.`,
  };
});

// --- Scene actions -----------------------------------------------------------
for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, config }));
}

// --- Dashboard widgets -------------------------------------------------------
for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, config }));
  if (typeof widget.action === 'function') {
    gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
      widget.action(gladys, { actionKey, params, settings, config }),
    );
  }
}

// --- Energy contracts: delegated pricing of the dynamic contract -------------
gladys.onEnergyPrice((request) => priceIntervals(request, config));
gladys.onEnergyCurrent((request) => currentPrice(request, config));

// --- Configuration updated by the user ---------------------------------------
gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  config = normalizeConfig(newConfig);
  refreshWidgets(gladys);
});

// --- Connection lifecycle ----------------------------------------------------
gladys.on('connected', async () => {
  try {
    config = normalizeConfig(await gladys.getConfig());
    await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
    refreshWidgets(gladys);
    await gladys.setConnectionStatus(true);
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
    await gladys
      .setConnectionStatus(false, {
        en: 'Initialization failed, check the integration logs.',
        fr: "L'initialisation a échoué, consultez les logs de l'intégration.",
        de: 'Initialisierung fehlgegeschlagen, siehe Logs der Integration.',
        es: 'La inicialización falló, consulte los logs de la integración.',
      })
      .catch(() => {});
  }
});

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

logger.info('Starting the Eneco integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
