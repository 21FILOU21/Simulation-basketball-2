# État d'avancement

Dernière mise à jour : 2026-10-26 — **étape 2 (données des joueurs)** terminée ; étape 1 (fondations) conservée.

## Terminé et vérifié

**Étape 1**
- Application web locale (`npm start`), création automatique de `data/league.json` (vide, valide), y compris les dossiers parents. *(testé)*
- Chargement et validation : champs obligatoires, bornes 0–100, postes, doublons, références inexistantes, nombres écrits en texte refusés. *(testé)*
- Un élément invalide est rejeté et signalé sans bloquer le reste ; fichier corrompu ou de version incompatible jamais écrasé. *(testé)*
- Règle de composition d'équipe (5 titulaires disponibles, avertissement si banc < 3). *(testé)*

**Étape 2**
- **Ajout** d'un joueur (identifiant unique, équipe existante, validation complète). *(testé)*
- **Modification** : fusion des champs et des attributs, identifiant immuable, `null` pour vider un champ optionnel, réparation possible d'une entrée invalide. *(testé)*
- **Import** JSON (liste ou fichier exporté) : rejets signalés un par un, doublons internes détectés, politique `reject` / `skip` / `replace`, limite de 5000. *(testé)*
- **Export** JSON des données valides, aller-retour export → import sans perte. *(testé)*
- **Conservation des données** : les entrées invalides déjà présentes et les champs inconnus du fichier ne sont jamais effacés par une écriture. *(testé)*
- **Sécurité d'écriture** : sérialisation des écritures (25 ajouts simultanés sans perte), revalidation avant écriture, écriture atomique, sauvegarde `.bak`, aucun fichier temporaire résiduel. *(testé)*
- **API locale** avec codes HTTP cohérents (201/200/400/404/405/409/413/415/422) et protections Host / Origin / Content-Type. *(testé)*
- 89 tests automatisés (`npm test`), tous réussis.

## Implémenté mais non entièrement vérifié

- **Interface (formulaire, import, export, listes)** : vérifiée par un test ponctuel avec jsdom (création, erreur de validation affichée, modification, import, import invalide, aucune erreur JavaScript), mais **ce test n'est pas dans le dépôt** et l'interface n'a **jamais été ouverte dans un vrai navigateur** (aspect visuel, mise en page, défilement non vérifiés).
- **Mécanisme de migration de format** : présent, sans migration réelle, donc jamais exercé.
- **Tactiques stockées** (`offenseStrategy`, `defenseStrategy`, `rotationPreference`) : validées comme valeurs, sans effet.
- **Bouton d'export** : la route est testée ; le déclenchement du téléchargement par le navigateur ne l'est pas.

## Planifié (non implémenté)

Étapes 3 à 10 : gestion des équipes et génération d'adversaire, moteur de match, événements et statistiques, règles avancées,
fatigue, IA, interface de match, sauvegarde des résultats, calibration statistique. Aussi : suppression de joueurs,
création/modification d'équipes (l'import ne crée pas d'équipes).

**Il n'existe aucun moteur de simulation, aucune statistique de match et aucune donnée NBA.**

## Problèmes connus et limites

- Le dépôt GitHub n'a pas pu être audité ni modifié depuis la session (compte GitHub non lié) : rien n'a été commité ni poussé.
- Aucun joueur d'exemple fourni ; les joueurs fictifs n'existent que dans `tests/fixtures.js` et dans ce que l'utilisateur saisit.
- Le formulaire pré-remplit les attributs à 50 pour un nouveau joueur : c'est une valeur de départ visible, pas une donnée estimée.
- Une seule sauvegarde `.bak` (la précédente) est conservée.
- Les 33 attributs n'ont pas encore d'usage dans un moteur.
- Pas de suppression de joueur ; si un identifiant est mal saisi, il faut éditer le fichier JSON à la main.

## Décisions techniques

| Décision | Raison |
|---|---|
| Node 22 + ES modules, zéro dépendance | Pas de compilation, lancement simple, moteur testable sans navigateur. |
| Serveur local `127.0.0.1` | Permet d'écrire un vrai fichier sur le disque, ce qu'un navigateur seul ne peut pas faire. |
| Rejet d'un élément invalide plutôt que correction | Pas de conversion silencieuse ; les erreurs sont visibles. |
| **Écritures sur le JSON brut, pas sur les données validées** | Sinon une sauvegarde effacerait définitivement les entrées invalides que le chargement met de côté. |
| Verrou d'écriture + écriture atomique + `.bak` | Pas de perte entre requêtes simultanées, pas de fichier à moitié écrit, retour arrière possible. |
| Identifiant immuable | Les équipes et futurs historiques de matchs s'y réfèrent. |
| Import : un joueur invalide n'annule pas les autres | Un fichier de 500 joueurs avec 2 erreurs reste utilisable ; chaque rejet est expliqué. |
| Import : équipe inconnue = rejet (et non effacement de l'affectation) | Ne pas modifier silencieusement les données de l'utilisateur. |
| Protections Host / Origin / Content-Type | Une page web tierce ouverte dans le navigateur ne doit pas pouvoir modifier le fichier local. |
| `isFictional` obligatoire | Empêche de présenter des données inventées comme authentiques. |

## Tests disponibles

`validate.test.js` (joueurs, équipes, fichier, composition) · `store.test.js` (création, chargement, fichiers corrompus) ·
`players.test.js` (ajout, modification, import, export, conservation des données, concurrence) ·
`api.test.js` (routes d'écriture, codes HTTP, protections) · `server.test.js` (lecture, fichiers statiques, traversée de dossiers).

## Prochaine étape recommandée

**Étape 3 — Gestion des équipes** : création/modification d'équipes, affectation des joueurs, titulaires et remplaçants,
validation des compositions (la règle `checkTeamLineup` existe déjà), génération reproductible d'un adversaire (graine
aléatoire contrôlée). À lancer sur demande explicite.
