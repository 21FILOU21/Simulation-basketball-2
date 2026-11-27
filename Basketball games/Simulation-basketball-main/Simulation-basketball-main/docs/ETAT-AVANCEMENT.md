# État d'avancement — Simulation-basketball

Dernière mise à jour : 2026-10-26

## Résumé

Le dépôt démarre avec un README minimal. Cette branche ajoute les fondations techniques de l'étape 1. Aucun moteur de match n'est encore implémenté.

## État des fonctionnalités

| Fonctionnalité | État | Notes |
|---|---|---|
| Application web locale | Implémenté, vérification à exécuter | Serveur Node.js intégré, sans dépendance externe |
| Interface initiale | Implémenté, vérification à exécuter | Accueil, état des fonctionnalités et formulaire de joueur |
| Modèle de joueur | Implémenté, tests ajoutés | Attributs bornés entre 0 et 100, postes contrôlés |
| Modèle d'équipe | Implémenté, tests ajoutés | Identifiants de joueurs uniques et références vérifiées |
| Fichier de joueurs | Implémenté, tests ajoutés | JSON versionné créé automatiquement s'il est absent |
| API locale des joueurs | Implémenté, vérification à exécuter | Lecture et sauvegarde via le serveur local |
| Tests automatisés | Implémentés, vérification à exécuter | Tests Node.js natifs, sans dépendance tierce |
| Moteur de match NBA | Planifié | Non implémenté |
| Données réelles NBA | Planifié | Aucune donnée NBA réelle intégrée |
| Équipes jouables et tactiques | Planifié | Le modèle initial ne constitue pas encore une gestion complète d'effectif |

## Lancement

Prérequis : Node.js 20 ou plus récent.

```bash
npm start
```

Ouvrir ensuite http://127.0.0.1:4173.

L'API locale crée `data/players.json` s'il est absent. L'application doit être lancée via le serveur Node.js, car le navigateur seul ne peut pas écrire librement dans ce fichier.

## Tests

```bash
npm test
```

Les tests couvrent les validations de joueurs et d'équipes, la création automatique du fichier JSON, la sauvegarde/relecture et la détection d'un JSON invalide. Les résultats d'exécution doivent être consignés après lancement effectif des commandes.

## Décisions techniques

- Node.js avec modules ES natifs, sans dépendances d'exécution tierces.
- HTML/CSS/JavaScript pour l'interface.
- Moteur séparé de l'interface.
- Format de données JSON avec version explicite.
- Données initiales vides plutôt que joueurs NBA inventés.
- Sauvegarde locale par API HTTP limitée à l'application exécutée sur la machine.

## Risques et limites connus

- L'API est prévue pour un usage local mono-utilisateur; elle n'est pas conçue pour être exposée sur Internet.
- Les tests n'ont pas à être considérés comme réussis avant leur exécution dans un environnement Node.js.
- La validation du modèle de joueur sera étendue lorsque le schéma complet des attributs sera défini.
- L'étape 2 (système complet des données de joueurs) n'est pas commencée.

## Prochaine étape

Après validation et acceptation de ces fondations, commencer l'étape 2 : modèle complet des attributs, import/export et gestion des données des joueurs.
