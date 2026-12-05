# Eneco

Eneco energy contracts for Gladys Assistant, for the Netherlands and Belgium: dynamic and fixed electricity prices, scenes and a dashboard widget.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Eneco** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Open the **Configuration** tab and enter the terms of your contract: supplier margin and energy tax per kWh (excluding VAT), VAT, the "cheap price" threshold and the refresh interval. The hourly day-ahead prices come from the public EnergyZero API: no account and no key. Use **Test the price provider** to check the connection.

## Usage

The **Eneco dynamic contract** device shows the price per kWh (VAT included) of the current and of the next hour on the Dutch market. The integration also feeds the `spot-nl` (Netherlands, EnergyZero) and `spot-be` (Belgium, Energy-Charts) tariff calendars, and offers four templates in the energy contracts wizard of Gladys, all priced by the integration:

| Template                           | Country | Price                                                                   |
| ---------------------------------- | ------- | ----------------------------------------------------------------------- |
| Eneco dynamic contract             | NL      | day-ahead market + margin + energy tax, then VAT (21 %)                 |
| Eneco dynamic contract (Belgium)   | BE      | Belgian day-ahead market (15 minutes) + margin + levies, then VAT (6 %) |
| Eneco fixed contract (Netherlands) | NL      | your fixed price + energy tax, then VAT (21 %)                          |
| Eneco fixed contract (Belgium)     | BE      | your fixed price + levies, then VAT (6 %)                               |

Fill the inputs of the template with the terms of your contract (euros per kWh excluding VAT; the VAT can be changed). For the Belgian dynamic contract, add the Eneco device too: its refresh feeds the `spot-be` calendar.

## Scenes and dashboards

- Triggers: **Cheap price started** (the price fell to your threshold, with `price`, `next_price` and `starts_at`) and **Tomorrow's prices available** (with the cheapest price and hour).
- Action: **Refresh the prices** (outputs the current price, the next price and whether the price is cheap).
- Widget **Dynamic prices**: current and next hour price, price level, cheapest hour ahead and a refresh button.

## Limits

**Countries:** the Netherlands (NL) and Belgium (BE) only. **Electricity only:** Gladys energy contracts price electricity, so there is no gas or other tariff. The Toon thermostat is not supported yet. Prices come from the market or from the figures you enter, not from your Eneco account: check the margin, taxes and levies (which vary by region in Belgium) against your contract. The scene triggers, the action and the widget follow the Dutch market.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-eneco/issues).
