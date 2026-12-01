# Eneco

Contrat d'énergie dynamique Eneco pour Gladys Assistant : prix horaires de l'électricité du marché néerlandais, prix de votre contrat, scènes et widget de tableau de bord.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **Eneco** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Ouvrez l'onglet **Configuration** et saisissez les conditions de votre contrat : marge du fournisseur et taxe énergie par kWh (hors TVA), TVA, seuil de « prix bas » et intervalle d'actualisation. Les prix horaires day-ahead viennent de l'API publique EnergyZero : ni compte ni clé. **Tester le fournisseur de prix** vérifie la connexion.

## Utilisation

L'appareil **Eneco dynamic contract** affiche le prix du kWh (TVA incluse) de l'heure en cours et de la suivante. L'intégration alimente aussi le calendrier tarifaire `spot-nl` et propose le modèle **Contrat dynamique Eneco** dans l'assistant de contrats d'énergie de Gladys : votre consommation est valorisée heure par heure.

## Scènes et tableaux de bord

- Déclencheurs : **Prix bas atteint** (le prix est descendu à votre seuil, avec `price`, `next_price` et `starts_at`) et **Prix de demain disponibles** (avec le prix et l'heure les plus bas).
- Action : **Actualiser les prix** (retourne le prix actuel, le prix suivant et si le prix est bas).
- Widget **Prix dynamiques** : prix actuel et de l'heure suivante, niveau de prix, heure la moins chère à venir et bouton d'actualisation.

## Limites

Cette version couvre le contrat dynamique uniquement. Le thermostat Toon n'est pas encore pris en charge. Les prix viennent du marché, pas de votre compte Eneco : vérifiez la marge et les taxes avec votre contrat.

## Aide

Une question ou un problème ? Posez-la sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-eneco/issues).
