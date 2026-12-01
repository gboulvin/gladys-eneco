// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user from the manifest
// `config_schema` and fetched with `gladys.getConfig()`.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest.
export const DEFAULT_CONFIG = {
  // Supplier margin per kWh, excluding VAT (the "inkoopvergoeding" of the
  // contract), in euros.
  markup: 0,
  // Energy tax per kWh, excluding VAT, in euros.
  energy_tax: 0,
  // VAT applied on the market price, the margin and the tax, in percent.
  vat_percent: 21,
  // The "cheap price" scene trigger fires when the price including VAT falls
  // to this level (euros per kWh) or below.
  cheap_threshold: 0.1,
  // Seconds between two refreshes of the prices. Gladys polls at most once a
  // minute: slower intervals are applied by skipping polls.
  poll_frequency: 900,
};

const NUMBER_KEYS = ['markup', 'energy_tax', 'vat_percent', 'cheap_threshold', 'poll_frequency'];

/**
 * Merge the user config with the defaults, forcing numbers (a form can send
 * strings) and falling back to the default for anything that is not a number.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const config = { ...DEFAULT_CONFIG, ...raw };
  for (const key of NUMBER_KEYS) {
    const value = raw[key] === '' || raw[key] === null ? NaN : Number(raw[key] ?? NaN);
    config[key] = Number.isFinite(value) ? value : DEFAULT_CONFIG[key];
  }
  return config;
}
