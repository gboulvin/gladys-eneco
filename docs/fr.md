# Eneco

Contrats d'énergie Eneco pour Gladys Assistant, aux Pays-Bas et en Belgique : prix dynamiques et fixes de l'électricité, scènes et widget de tableau de bord.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **Eneco** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Ouvrez l'onglet **Configuration** et saisissez les conditions de votre contrat : marge du fournisseur et taxe énergie par kWh (hors TVA), TVA, seuil de « prix bas » et intervalle d'actualisation. Les prix horaires day-ahead viennent de l'API publique EnergyZero : ni compte ni clé. **Tester le fournisseur de prix** vérifie la connexion.

## Utilisation

L'appareil **Eneco dynamic contract** affiche le prix du kWh (TVA comprise) de l'heure en cours et de la suivante sur le marché néerlandais. L'intégration alimente aussi les calendriers tarifaires `spot-nl` (Pays-Bas, EnergyZero) et `spot-be` (Belgique, Energy-Charts), et propose quatre modèles dans l'assistant de contrats d'énergie de Gladys, tous tarifés par l'intégration :

| Modèle                             | Pays | Prix                                                                |
| ---------------------------------- | ---- | ------------------------------------------------------------------- |
| Contrat dynamique Eneco            | NL   | marché day-ahead + marge + taxe énergie, puis TVA (21 %)            |
| Contrat dynamique Eneco (Belgique) | BE   | marché day-ahead belge (15 minutes) + marge + taxes, puis TVA (6 %) |
| Contrat fixe Eneco (Pays-Bas)      | NL   | votre prix fixe + taxe énergie, puis TVA (21 %)                     |
| Contrat fixe Eneco (Belgique)      | BE   | votre prix fixe + taxes, puis TVA (6 %)                             |

Renseignez les champs du modèle avec les conditions de votre contrat (euros par kWh hors TVA ; la TVA est modifiable). Pour le contrat dynamique belge, ajoutez aussi l'appareil Eneco : son actualisation alimente le calendrier `spot-be`.

## Scènes et tableaux de bord

- Déclencheurs : **Prix bas atteint** (le prix est descendu à votre seuil, avec `price`, `next_price` et `starts_at`) et **Prix de demain disponibles** (avec le prix et l'heure les plus bas).
- Action : **Actualiser les prix** (retourne le prix actuel, le prix suivant et si le prix est bas).
- Widget **Prix dynamiques** : prix actuel et de l'heure suivante, niveau de prix, heure la moins chère à venir et bouton d'actualisation.

## Limites

**Pays :** Pays-Bas (NL) et Belgique (BE) uniquement. **Électricité uniquement :** les contrats d'énergie de Gladys tarifent l'électricité, il n'y a donc pas de tarif gaz ni autre. Le thermostat Toon n'est pas encore pris en charge. Les prix viennent du marché ou des chiffres que vous saisissez, pas de votre compte Eneco : vérifiez la marge, les taxes et redevances (variables selon la région en Belgique) avec votre contrat. Les déclencheurs, l'action et le widget suivent le marché néerlandais.

## Aide

Une question ou un problème ? Posez-la sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-eneco/issues).
