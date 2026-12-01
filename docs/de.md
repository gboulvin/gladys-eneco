# Eneco

Dynamischer Eneco-Stromvertrag für Gladys Assistant: stündliche Strompreise des niederländischen Marktes, Ihr Vertragspreis, Szenen und ein Dashboard-Widget.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Eneco** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: die Integration erscheint in der Liste.

## Konfiguration

Öffnen Sie den Reiter **Konfiguration** und geben Sie Ihre Vertragsbedingungen ein: Lieferantenaufschlag und Energiesteuer pro kWh (ohne MwSt.), MwSt., Schwelle für „günstigen Preis“ und Aktualisierungsintervall. Die stündlichen Day-Ahead-Preise stammen von der öffentlichen EnergyZero-API: kein Konto, kein Schlüssel. Mit **Preisanbieter testen** prüfen Sie die Verbindung.

## Verwendung

Das Gerät **Eneco dynamic contract** zeigt den kWh-Preis (inkl. MwSt.) der aktuellen und der nächsten Stunde. Die Integration speist außerdem den Tarifkalender `spot-nl` und bietet die Vorlage **Eneco dynamischer Vertrag** im Assistenten für Energieverträge von Gladys an: Ihr Verbrauch wird stundenweise bewertet.

## Szenen und Dashboards

- Auslöser: **Günstiger Preis erreicht** (der Preis hat Ihre Schwelle erreicht, mit `price`, `next_price` und `starts_at`) und **Preise für morgen verfügbar** (mit niedrigstem Preis und Stunde).
- Aktion: **Preise aktualisieren** (liefert aktuellen Preis, nächsten Preis und ob der Preis günstig ist).
- Widget **Dynamische Preise**: aktueller und nächster Stundenpreis, Preisniveau, günstigste Stunde und eine Aktualisieren-Schaltfläche.

## Einschränkungen

Diese Version deckt nur den dynamischen Vertrag ab. Der Toon-Thermostat wird noch nicht unterstützt. Die Preise stammen vom Markt, nicht aus Ihrem Eneco-Konto: prüfen Sie Aufschlag und Steuern anhand Ihres Vertrags.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-eneco/issues).
