// -----------------------------------------------------------------------------
// Device registry. Each device lives in its own file and exposes:
//   - key, deviceExternalId(gladys), buildDevice(gladys, config): discovery
//   - onPoll(gladys, config) (optional): periodic read (see createPoller)
//   - sceneTriggers (optional): manifest `scene_triggers` keys it fires
// -----------------------------------------------------------------------------

import { DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { dynamicPrice, CHEAP_PRICE_TRIGGER, TOMORROW_PRICES_TRIGGER } from './dynamicPrice.js';

export const DEVICE_BLUEPRINTS = [dynamicPrice];

// Every scene trigger key the code fires: each must be declared in the manifest.
export const SCENE_TRIGGER_KEYS = [CHEAP_PRICE_TRIGGER, TOMORROW_PRICES_TRIGGER];

export function buildDiscoveredDevices(gladys, config) {
  return DEVICE_BLUEPRINTS.map((bp) => bp.buildDevice(gladys, config));
}

export function findBlueprintByDevice(gladys, device) {
  return DEVICE_BLUEPRINTS.find((bp) => bp.deviceExternalId(gladys) === device.external_id);
}

// Gladys' poll ticks drift by a few milliseconds: a read due within the next
// half-minute runs now.
const POLL_TOLERANCE_MS = DEVICE_POLL_FREQUENCIES.EVERY_MINUTES / 2;

/**
 * Create the `onPoll` dispatcher, honouring the `poll_frequency` of the config
 * (seconds). Resolves `true` when the device was read, `false` when skipped. A
 * read that throws is retried at the next poll.
 */
export function createPoller() {
  const lastReads = new Map();
  return async function pollDevice(gladys, device, config) {
    const blueprint = findBlueprintByDevice(gladys, device);
    if (!blueprint || typeof blueprint.onPoll !== 'function') {
      return false;
    }
    const now = Date.now();
    const lastRead = lastReads.get(device.external_id);
    if (
      lastRead !== undefined &&
      now - lastRead < config.poll_frequency * 1000 - POLL_TOLERANCE_MS
    ) {
      return false;
    }
    await blueprint.onPoll(gladys, config);
    lastReads.set(device.external_id, now);
    return true;
  };
}
