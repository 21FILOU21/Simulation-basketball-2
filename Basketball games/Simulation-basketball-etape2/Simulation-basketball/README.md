# Simulation-basketball

Simulateur de matchs de basketball NBA, possession par possession.

> **État actuel : étape 2 sur 10 (données des joueurs).** Aucun match ne peut être simulé pour
> l'instant : le moteur n'existe pas encore. Voir [`docs/ETAT-AVANCEMENT.md`](docs/ETAT-AVANCEMENT.md).

## Technologie et raisons du choix

- **Node.js (≥ 20) en JavaScript ES modules, sans aucune dépendance** (pas de `npm install` nécessaire).
- **Interface web locale** (HTML/CSS/JS) servie par un petit serveur Node sur `127.0.0.1`.
- **Tests** avec le lanceur intégré `node:test`.

Pourquoi un serveur local plutôt qu'une page ouverte directement dans le navigateur ? Un navigateur
ne peut pas lire ni écrire librement un fichier sur le disque. Le serveur Node lit et crée
réellement `data/league.json`, ce qui évite de dépendre d'un export/import manuel. Le moteur
(étapes suivantes) sera du JavaScript pur, testable sans interface ni navigateur.

## Prérequis, lancement, tests

```bash
node --version   # 20 ou plus
npm start        # http://localhost:3000   (variable PORT pour changer le port)
npm test         # lance tous les tests automatisés
```

Variables d'environnement optionnelles : `PORT`, `BASKETBALL_DATA_FILE` (chemin du fichier de données).

## Fichier de données

- Emplacement par défaut : `data/league.json` (ignoré par git : c'est une donnée locale).
- **Créé automatiquement** au premier chargement s'il est absent, vide mais valide.
- Format : `formatVersion`, `meta`, `players[]`, `teams[]`. Version actuelle : **1**.
- Un fichier illisible (JSON corrompu) ou d'une version incompatible **n'est jamais écrasé** : l'application
  affiche l'erreur.
- Un joueur ou une équipe invalide est rejeté et signalé ; les autres éléments se chargent normalement.
- Migrations : le mécanisme existe (`MIGRATIONS` dans `src/data/validate.js`) mais aucune n'est encore nécessaire.
- Les joueurs doivent porter `isFictional: true/false` : aucune donnée fictive ne doit passer pour une donnée NBA.

### Écriture (étape 2)

Ajout, modification, import et export de joueurs se font depuis l'interface ou l'API. Garanties :

- Les écritures travaillent sur le contenu **brut** du fichier : les entrées invalides (rejetées à l'affichage) et
  les données non concernées sont **conservées telles quelles**, jamais effacées en silence.
- Le résultat est revalidé avant écriture ; l'écriture est atomique ; l'ancienne version est copiée dans
  `data/league.json.bak` (une seule sauvegarde, la plus récente).
- Les écritures sont exécutées une à la fois (pas de perte en cas de requêtes simultanées).
- L'identifiant d'un joueur est immuable. La suppression de joueurs n'est pas implémentée.
- **Export** : toutes les données valides (`formatVersion`, `meta.exportedAt`, `players`, `teams`).
- **Import** : une liste de joueurs, ou un fichier exporté. Chaque joueur invalide est rejeté et signalé, les autres
  sont importés. Si l'identifiant existe déjà : `reject` (défaut), `skip` ou `replace`. Limite : 5000 joueurs.
  L'import de joueurs ne crée pas d'équipes ; un joueur qui référence une équipe inexistante est rejeté.

### API locale

| Route | Rôle |
|---|---|
| `GET /api/league` | données validées + problèmes détectés |
| `GET /api/schema` | postes, statuts, groupes d'attributs |
| `GET /api/export` | téléchargement JSON |
| `POST /api/players` | ajouter un joueur (201 ; 422 invalide ; 409 identifiant existant) |
| `PUT /api/players/:id` | modifier (champs fusionnés, `attributes` fusionné attribut par attribut) |
| `POST /api/import?onConflict=reject\|skip\|replace` | importer des joueurs |

Protections (application locale) : serveur sur `127.0.0.1`, en-tête `Host` limité à `localhost`/`127.0.0.1`,
écritures refusées si l'`Origin` n'est pas locale ou si le `Content-Type` n'est pas `application/json`, corps limité à 5 Mo.

## Organisation du code

| Dossier | Rôle |
|---|---|
| `src/models/` | constantes (attributs, postes), fichier vide par défaut, règle de composition d'équipe |
| `src/data/` | validation (`validate.js`), fichier (`store.js`), opérations sur les joueurs (`players.js`) |
| `src/app/` | serveur local et démarrage |
| `src/ui/` | interface (affichage uniquement, aucune logique de jeu) |
| `tests/` | tests unitaires et d'intégration |
| `docs/` | suivi de l'avancement |

Les dossiers `rules/`, `simulation/`, `ai/`, `statistics/`, `storage/` ne sont pas créés tant qu'ils seraient vides.

## Modèle de joueur (résumé)

Identité (id, nom, équipe, maillot, postes, taille, poids, main), statut et disponibilité, `isFictional`,
et **33 attributs de 0 à 100** répartis en offensifs, défensifs, physiques et mentaux
(liste et écarts documentés dans `src/models/constants.js`). Ces attributs ne sont pas encore utilisés
par un moteur ; chacun devra y avoir un rôle précis, sinon il sera retiré.
