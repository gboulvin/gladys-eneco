# Eneco

Eneco-Energieverträge für Gladys Assistant in den Niederlanden und Belgien: dynamische und feste Strompreise, Szenen und ein Dashboard-Widget.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Eneco** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: die Integration erscheint in der Liste.

## Konfiguration

Öffnen Sie den Reiter **Konfiguration** und geben Sie Ihre Vertragsbedingungen ein: Lieferantenaufschlag und Energiesteuer pro kWh (ohne MwSt.), MwSt., Schwelle für „günstigen Preis“ und Aktualisierungsintervall. Die stündlichen Day-Ahead-Preise stammen von der öffentlichen EnergyZero-API: kein Konto, kein Schlüssel. Mit **Preisanbieter testen** prüfen Sie die Verbindung.

## Verwendung

Das Gerät **Eneco dynamic contract** zeigt den kWh-Preis (inkl. MwSt.) der aktuellen und der nächsten Stunde am niederländischen Markt. Die Integration speist außerdem die Tarifkalender `spot-nl` (Niederlande, EnergyZero) und `spot-be` (Belgien, Energy-Charts) und bietet im Vertragsassistenten von Gladys vier Vorlagen an, die alle von der Integration berechnet werden:

| Vorlage                              | Land | Preis                                                                           |
| ------------------------------------ | ---- | ------------------------------------------------------------------------------- |
| Eneco dynamischer Vertrag            | NL   | Day-Ahead-Markt + Aufschlag + Energiesteuer, dann MwSt. (21 %)                  |
| Eneco dynamischer Vertrag (Belgien)  | BE   | belgischer Day-Ahead-Markt (15 Minuten) + Aufschlag + Abgaben, dann MwSt. (6 %) |
| Eneco Festpreisvertrag (Niederlande) | NL   | Ihr Festpreis + Energiesteuer, dann MwSt. (21 %)                                |
| Eneco Festpreisvertrag (Belgien)     | BE   | Ihr Festpreis + Abgaben, dann MwSt. (6 %)                                       |

Tragen Sie in der Vorlage die Bedingungen Ihres Vertrags ein (Euro pro kWh ohne MwSt.; die MwSt. ist änderbar). Fügen Sie für den belgischen dynamischen Vertrag auch das Eneco-Gerät hinzu: Seine Aktualisierung speist den Kalender `spot-be`.

## Szenen und Dashboards

- Auslöser: **Günstiger Preis erreicht** (der Preis hat Ihre Schwelle erreicht, mit `price`, `next_price` und `starts_at`) und **Preise für morgen verfügbar** (mit niedrigstem Preis und Stunde).
- Aktion: **Preise aktualisieren** (liefert aktuellen Preis, nächsten Preis und ob der Preis günstig ist).
- Widget **Dynamische Preise**: aktueller und nächster Stundenpreis, Preisniveau, günstigste Stunde und eine Aktualisieren-Schaltfläche.

## Einschränkungen

**Länder:** nur Niederlande (NL) und Belgien (BE). **Nur Strom:** Die Energieverträge von Gladys berechnen Strom, einen Gas- oder anderen Tarif gibt es daher nicht. Der Toon-Thermostat wird noch nicht unterstützt. Die Preise stammen vom Markt oder aus Ihren Eingaben, nicht aus Ihrem Eneco-Konto: Prüfen Sie Aufschlag, Steuern und Abgaben (in Belgien je nach Region verschieden) anhand Ihres Vertrags. Auslöser, Aktion und Widget folgen dem niederländischen Markt.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-eneco/issues).
