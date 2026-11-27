# Simulation-basketball

Fondations d'un simulateur de basketball détaillé, conçu pour évoluer vers une simulation possession par possession. Cette version constitue uniquement l'étape 1 : elle ne simule pas encore de matchs et n'intègre aucune statistique NBA présentée comme réelle.

## Prérequis

- Node.js 20 ou plus récent
- npm (fourni avec Node.js)

Aucune dépendance npm tierce n'est requise pour exécuter l'application ou ses tests.

## Installation et lancement

Depuis la racine du projet :

```bash
npm start
```

Ouvrir ensuite http://127.0.0.1:4173 dans le navigateur.

Le serveur local fournit l'interface et l'API de données. Il est nécessaire pour que l'application puisse créer et sauvegarder le fichier JSON sur l'ordinateur.

## Données des joueurs

Les données sont stockées dans `data/players.json`, dans un format versionné :

```json
{
  "version": 1,
  "players": []
}
```

Si le fichier est absent, la route locale `GET /api/players` le crée automatiquement. L'interface permet d'ajouter un joueur de test; la sauvegarde passe par `PUT /api/players`. Les données sont validées avant leur enregistrement. Si le JSON est invalide, l'application signale une erreur au lieu de remplacer silencieusement le fichier.

L'API est prévue pour une utilisation locale mono-utilisateur. Ne publiez pas ce serveur sur Internet.

## Tests

Exécuter :

```bash
npm test
```

Les tests automatisés utilisent le test runner natif de Node.js et couvrent les modèles de joueurs et d'équipes, la validation, la création du fichier de données, la sauvegarde et la détection d'un JSON invalide.

GitHub Actions exécute également `npm test` sur les pushes et les pull requests.

## Organisation du code

- `server.js` — serveur local et API des joueurs
- `public/` — interface HTML, CSS et JavaScript
- `src/models/` — modèles et validation des joueurs et équipes
- `src/data/` — lecture, création et sauvegarde des données
- `data/players.json` — base locale versionnée des joueurs
- `tests/` — tests automatisés
- `docs/ETAT-AVANCEMENT.md` — état des fonctionnalités, décisions et limites

## État du développement

**Implémenté :** fondations de l'application, interface initiale, modèle de joueur et d'équipe, stockage JSON local et tests automatisés.

**Pas encore implémenté :** moteur de match, règles NBA, statistiques de match, rotations, fatigue, intelligence artificielle tactique, équipes complètes et données NBA réelles.

Consulter [docs/ETAT-AVANCEMENT.md](docs/ETAT-AVANCEMENT.md) pour le suivi détaillé. La prochaine étape, à commencer après validation explicite, est l'étape 2 consacrée aux données des joueurs.
