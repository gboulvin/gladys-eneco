# Eneco

Eneco dynamic energy contract for Gladys Assistant: hourly electricity prices of the Dutch market, your contract price, scenes and a dashboard widget.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Eneco** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Open the **Configuration** tab and enter the terms of your contract: supplier margin and energy tax per kWh (excluding VAT), VAT, the "cheap price" threshold and the refresh interval. The hourly day-ahead prices come from the public EnergyZero API: no account and no key. Use **Test the price provider** to check the connection.

## Usage

The **Eneco dynamic contract** device shows the price per kWh (VAT included) of the current and of the next hour. The integration also feeds the `spot-nl` tariff calendar and offers the **Eneco dynamic contract** template in the energy contracts wizard of Gladys, so your consumption is priced hour by hour.

## Scenes and dashboards

- Triggers: **Cheap price started** (the price fell to your threshold, with `price`, `next_price` and `starts_at`) and **Tomorrow's prices available** (with the cheapest price and hour).
- Action: **Refresh the prices** (outputs the current price, the next price and whether the price is cheap).
- Widget **Dynamic prices**: current and next hour price, price level, cheapest hour ahead and a refresh button.

## Limits

This version covers the dynamic contract only. The Toon thermostat is not supported yet. Prices come from the market, not from your Eneco account: check the margin and taxes against your contract.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-eneco/issues).
