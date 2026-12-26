// -----------------------------------------------------------------------------
// Dashboard widgets (manifest `widgets`), keyed by the manifest key.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { dynamicPrice, getLastSummary, refreshPrices } from './devices/dynamicPrice.js';

const logger = createLogger({ name: 'widgets' });

export const PRICES_WIDGET = 'dynamic_prices';
const ACTIONS = { REFRESH: 'refresh' };

// Intl formatters hold native memory the GC does not see: build it once and
// reuse it rather than creating one at every call.
const AMSTERDAM_TIME = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Amsterdam',
  hour: '2-digit',
  minute: '2-digit',
});

// Time of an ISO instant, as the Netherlands read it.
const timeOf = (iso) => AMSTERDAM_TIME.format(new Date(iso));

const euro = (price) => `${price.toFixed(3)} €/kWh`;

function statusItems(summary) {
  if (!summary) {
    return [
      {
        label: { en: 'Market', fr: 'Marché', de: 'Markt', es: 'Mercado' },
        icon: 'clock',
        value: {
          en: 'Waiting for the first refresh',
          fr: 'En attente de la première mise à jour',
          de: 'Warten auf die erste Aktualisierung',
          es: 'Esperando la primera actualización',
        },
        color: WIDGET_COLORS.NEUTRAL,
      },
    ];
  }
  const items = [
    {
      label: { en: 'Price level', fr: 'Niveau de prix', de: 'Preisniveau', es: 'Nivel de precio' },
      icon: 'euro',
      value: summary.isCheap
        ? { en: 'Cheap', fr: 'Bas', de: 'Günstig', es: 'Barato' }
        : { en: 'Normal', fr: 'Normal', de: 'Normal', es: 'Normal' },
      color: summary.isCheap ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.NEUTRAL,
    },
  ];
  if (summary.cheapest) {
    items.push({
      label: {
        en: 'Cheapest hour ahead',
        fr: 'Heure la moins chère à venir',
        de: 'Günstigste Stunde',
        es: 'Hora más barata',
      },
      icon: 'trending-down',
      value: `${timeOf(summary.cheapest.startsAt)} · ${euro(summary.cheapest.price)}`,
      color: WIDGET_COLORS.INFO,
    });
  }
  return items;
}

export const WIDGETS = {
  [PRICES_WIDGET]: {
    async get(gladys) {
      logger.debug(`onWidgetGet <- ${PRICES_WIDGET}`);
      return {
        ttl_seconds: 300,
        components: [
          // Live tiles follow the published states of the device.
          {
            type: 'value',
            label: { en: 'Price now', fr: 'Prix actuel', de: 'Preis jetzt', es: 'Precio actual' },
            icon: 'zap',
            device_feature: dynamicPrice.featureExternalId(gladys, 'price'),
          },
          {
            type: 'value',
            label: {
              en: 'Next hour',
              fr: 'Heure suivante',
              de: 'Nächste Stunde',
              es: 'Próxima hora',
            },
            icon: 'clock',
            device_feature: dynamicPrice.featureExternalId(gladys, 'next-price'),
          },
          { type: 'status', items: statusItems(getLastSummary()) },
          {
            type: 'button',
            label: {
              en: 'Refresh prices',
              fr: 'Actualiser les prix',
              de: 'Preise aktualisieren',
              es: 'Actualizar precios',
            },
            icon: 'refresh-cw',
            style: 'secondary',
            action: { key: ACTIONS.REFRESH },
          },
        ],
      };
    },

    async action(gladys, { actionKey, config }) {
      logger.info(`onWidgetAction <- ${PRICES_WIDGET}.${actionKey}`);
      if (actionKey === ACTIONS.REFRESH) {
        // A tap is a user action, not an event: no trigger is fired.
        const summary = await refreshPrices(gladys, config, { fireEvents: false });
        return {
          en: `Prices refreshed: ${summary.price ?? '?'} €/kWh now.`,
          fr: `Prix actualisés : ${summary.price ?? '?'} €/kWh actuellement.`,
          de: `Preise aktualisiert: ${summary.price ?? '?'} €/kWh aktuell.`,
          es: `Precios actualizados: ${summary.price ?? '?'} €/kWh ahora.`,
        };
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/** Ask the core to re-pull every widget now (fire-and-forget). */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
