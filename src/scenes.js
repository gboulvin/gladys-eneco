// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`), keyed by the manifest key.
// Scene TRIGGERS are fired by the refresh (src/devices/dynamicPrice.js).
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { refreshPrices } from './devices/dynamicPrice.js';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  // Never fires a trigger: a scene must not start itself through its action.
  async refresh_prices(gladys, { config }) {
    logger.info('Scene action refresh_prices');
    const summary = await refreshPrices(gladys, config, { fireEvents: false });
    return {
      current_price: summary.price ?? 0,
      next_price: summary.nextPrice ?? 0,
      is_cheap: summary.isCheap,
    };
  },
};
