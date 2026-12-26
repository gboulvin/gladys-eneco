# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.2.2] - 2026-12-26

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

### Fixed

- Memory growth: date formatters are now built once and reused instead of at every call.

## [1.2.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.2.0] - 2026-12-05

### Added

- Belgium: `Eneco dynamic contract (Belgium)` template, priced on the Belgian day-ahead market (Energy-Charts, 15 minutes, 6 % VAT by default), and the `spot-be` tariff calendar fed by the device refresh.
- Fixed-price templates `Eneco fixed contract (Netherlands)` and `Eneco fixed contract (Belgium)`: your fixed price per kWh + energy tax, then VAT.

### Changed

- `countries` is now `["NL", "BE"]`; the catalog description and the docs name both countries. Gas is not covered: Gladys energy contracts price electricity.

## [1.1.0] - 2026-12-01

### Added

- Eneco dynamic contract: hourly Dutch day-ahead prices (EnergyZero), a device with the current and next hour price (VAT included), the `spot-nl` tariff calendar and a delegated `Eneco dynamic contract` template for the energy contracts wizard.
- Scene triggers `cheap_price_started` and `tomorrow_prices_available`, scene action `refresh_prices`, dashboard widget `dynamic_prices`.
- Manifest and documentation in English, French, German and Spanish; cover image.

### Changed

- SDK `@gladysassistant/integration-sdk` checked against its latest version (0.16.1, already current).

### Removed

- The template's demo devices, weather driver, example triggers, actions and widget. The Toon thermostat is not supported yet.

[Unreleased]: https://github.com/gboulvin/gladys-eneco/compare/v1.2.2...HEAD
[1.2.2]: https://github.com/gboulvin/gladys-eneco/compare/v1.2.1...v1.2.2
[1.2.1]: https://github.com/gboulvin/gladys-eneco/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/gboulvin/gladys-eneco/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/gboulvin/gladys-eneco/releases/tag/v1.1.0
