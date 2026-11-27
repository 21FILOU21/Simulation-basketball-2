import {
  ATTRIBUTE_KEYS,
  ATTRIBUTE_MAX,
  ATTRIBUTE_MIN,
  DEFENSE_STRATEGIES,
  DOMINANT_HANDS,
  FORMAT_VERSION,
  LINEUP_STARTERS_COUNT,
  OFFENSE_STRATEGIES,
  PLAYER_STATUSES,
  POSITIONS,
  ROTATION_PREFERENCES,
} from '../models/constants.js';

/**
 * Validation des données. Principe : un élément invalide est REJETÉ et signalé,
 * il ne fait jamais planter le chargement des autres éléments.
 * Aucune conversion silencieuse : "23" (texte) n'est pas accepté comme nombre.
 *
 * Un "problème" a la forme { severity: 'error' | 'warning', path, message }.
 */

const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;

const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNonEmptyString = (v) => typeof v === 'string' && v.trim().length > 0;
const isFiniteNumber = (v) => typeof v === 'number' && Number.isFinite(v);

function issue(severity, path, message) {
  return { severity, path, message };
}

/** Valide un champ numérique optionnel (null/absent accepté). */
function checkOptionalNumber(raw, key, min, max, path, problems) {
  const v = raw[key];
  if (v === undefined || v === null) return null;
  if (!isFiniteNumber(v)) {
    problems.push(issue('error', `${path}.${key}`, `« ${key} » doit être un nombre (reçu : ${JSON.stringify(v)}).`));
    return null;
  }
  if (v < min || v > max) {
    problems.push(issue('error', `${path}.${key}`, `« ${key} » doit être compris entre ${min} et ${max} (reçu : ${v}).`));
    return null;
  }
  return v;
}

/**
 * Valide un joueur.
 * @returns {{player: object|null, problems: object[]}} player est null si au
 * moins une erreur bloquante est présente.
 */
export function validatePlayer(raw, path = 'player') {
  const problems = [];
  if (!isObject(raw)) {
    return { player: null, problems: [issue('error', path, 'Le joueur doit être un objet.')] };
  }

  if (!isNonEmptyString(raw.id) || !ID_PATTERN.test(raw.id)) {
    problems.push(issue('error', `${path}.id`, 'Identifiant obligatoire (lettres, chiffres, « - » ou « _ », sans espace).'));
  }
  if (!isNonEmptyString(raw.name)) {
    problems.push(issue('error', `${path}.name`, 'Le nom est obligatoire.'));
  }

  if (raw.teamId !== undefined && raw.teamId !== null && !isNonEmptyString(raw.teamId)) {
    problems.push(issue('error', `${path}.teamId`, '« teamId » doit être un identifiant d\'équipe ou null.'));
  }

  let jerseyNumber = null;
  if (raw.jerseyNumber !== undefined && raw.jerseyNumber !== null) {
    if (!Number.isInteger(raw.jerseyNumber) || raw.jerseyNumber < 0 || raw.jerseyNumber > 99) {
      problems.push(issue('error', `${path}.jerseyNumber`, 'Le numéro de maillot doit être un entier entre 0 et 99.'));
    } else {
      jerseyNumber = raw.jerseyNumber;
    }
  }

  if (!POSITIONS.includes(raw.primaryPosition)) {
    problems.push(issue('error', `${path}.primaryPosition`, `Poste principal invalide (attendu : ${POSITIONS.join(', ')}).`));
  }

  const secondaryPositions = [];
  if (raw.secondaryPositions !== undefined && raw.secondaryPositions !== null) {
    if (!Array.isArray(raw.secondaryPositions)) {
      problems.push(issue('error', `${path}.secondaryPositions`, 'Les postes secondaires doivent former une liste.'));
    } else {
      for (const pos of raw.secondaryPositions) {
        if (!POSITIONS.includes(pos)) {
          problems.push(issue('error', `${path}.secondaryPositions`, `Poste secondaire invalide : ${JSON.stringify(pos)}.`));
        } else if (pos === raw.primaryPosition || secondaryPositions.includes(pos)) {
          problems.push(issue('error', `${path}.secondaryPositions`, `Poste « ${pos} » en double ou identique au poste principal.`));
        } else {
          secondaryPositions.push(pos);
        }
      }
    }
  }

  const heightCm = checkOptionalNumber(raw, 'heightCm', 150, 250, path, problems);
  const weightKg = checkOptionalNumber(raw, 'weightKg', 50, 200, path, problems);

  let dominantHand = null;
  if (raw.dominantHand !== undefined && raw.dominantHand !== null) {
    if (!DOMINANT_HANDS.includes(raw.dominantHand)) {
      problems.push(issue('error', `${path}.dominantHand`, `Main dominante invalide (attendu : ${DOMINANT_HANDS.join(', ')}).`));
    } else {
      dominantHand = raw.dominantHand;
    }
  }

  if (!PLAYER_STATUSES.includes(raw.status)) {
    problems.push(issue('error', `${path}.status`, `Statut invalide (attendu : ${PLAYER_STATUSES.join(', ')}).`));
  }
  if (typeof raw.available !== 'boolean') {
    problems.push(issue('error', `${path}.available`, '« available » doit valoir true ou false.'));
  }
  if (typeof raw.isFictional !== 'boolean') {
    problems.push(
      issue('error', `${path}.isFictional`, '« isFictional » (true/false) est obligatoire : un joueur fictif doit être identifié comme tel.'),
    );
  }

  const attributes = {};
  if (!isObject(raw.attributes)) {
    problems.push(issue('error', `${path}.attributes`, 'Les attributs sont obligatoires (objet).'));
  } else {
    for (const key of ATTRIBUTE_KEYS) {
      const v = raw.attributes[key];
      if (v === undefined || v === null) {
        problems.push(issue('error', `${path}.attributes.${key}`, `Attribut manquant : « ${key} ».`));
      } else if (!isFiniteNumber(v)) {
        problems.push(issue('error', `${path}.attributes.${key}`, `« ${key} » doit être un nombre (reçu : ${JSON.stringify(v)}).`));
      } else if (v < ATTRIBUTE_MIN || v > ATTRIBUTE_MAX) {
        problems.push(
          issue('error', `${path}.attributes.${key}`, `« ${key} » doit être compris entre ${ATTRIBUTE_MIN} et ${ATTRIBUTE_MAX} (reçu : ${v}).`),
        );
      } else {
        attributes[key] = v;
      }
    }
    for (const key of Object.keys(raw.attributes)) {
      if (!ATTRIBUTE_KEYS.includes(key)) {
        problems.push(issue('warning', `${path}.attributes.${key}`, `Attribut inconnu ignoré : « ${key} ».`));
      }
    }
  }

  if (problems.some((p) => p.severity === 'error')) return { player: null, problems };

  return {
    player: {
      id: raw.id,
      name: raw.name.trim(),
      teamId: raw.teamId ?? null,
      jerseyNumber,
      primaryPosition: raw.primaryPosition,
      secondaryPositions,
      heightCm,
      weightKg,
      dominantHand,
      status: raw.status,
      available: raw.available,
      isFictional: raw.isFictional,
      attributes,
    },
    problems,
  };
}

function checkIdList(raw, key, path, problems) {
  const v = raw[key];
  if (!Array.isArray(v)) {
    problems.push(issue('error', `${path}.${key}`, `« ${key} » doit être une liste d'identifiants.`));
    return [];
  }
  const seen = new Set();
  const out = [];
  for (const id of v) {
    if (!isNonEmptyString(id)) {
      problems.push(issue('error', `${path}.${key}`, `Identifiant invalide dans « ${key} » : ${JSON.stringify(id)}.`));
    } else if (seen.has(id)) {
      problems.push(issue('error', `${path}.${key}`, `Joueur « ${id} » sélectionné plusieurs fois dans « ${key} ».`));
    } else {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

/**
 * Valide la structure d'une équipe (sans vérifier l'existence des joueurs :
 * cette vérification croisée est faite par validateLeague).
 * Une composition incomplète (moins de 5 titulaires) est ACCEPTÉE ici — c'est un
 * brouillon ; checkTeamLineup décide si elle permet de jouer.
 */
export function validateTeam(raw, path = 'team') {
  const problems = [];
  if (!isObject(raw)) {
    return { team: null, problems: [issue('error', path, "L'équipe doit être un objet.")] };
  }

  if (!isNonEmptyString(raw.id) || !ID_PATTERN.test(raw.id)) {
    problems.push(issue('error', `${path}.id`, 'Identifiant obligatoire (lettres, chiffres, « - » ou « _ », sans espace).'));
  }
  if (!isNonEmptyString(raw.name)) {
    problems.push(issue('error', `${path}.name`, "Le nom de l'équipe est obligatoire."));
  }

  const playerIds = checkIdList(raw, 'playerIds', path, problems);
  const starters = checkIdList(raw, 'starters', path, problems);
  const bench = checkIdList(raw, 'bench', path, problems);

  if (starters.length > LINEUP_STARTERS_COUNT) {
    problems.push(issue('error', `${path}.starters`, `Au plus ${LINEUP_STARTERS_COUNT} titulaires (reçu : ${starters.length}).`));
  }
  for (const id of starters) {
    if (!playerIds.includes(id)) problems.push(issue('error', `${path}.starters`, `Titulaire « ${id} » absent de l'effectif.`));
    if (bench.includes(id)) problems.push(issue('error', `${path}.bench`, `Joueur « ${id} » à la fois titulaire et remplaçant.`));
  }
  for (const id of bench) {
    if (!playerIds.includes(id)) problems.push(issue('error', `${path}.bench`, `Remplaçant « ${id} » absent de l'effectif.`));
  }

  const enumChecks = [
    ['offenseStrategy', OFFENSE_STRATEGIES],
    ['defenseStrategy', DEFENSE_STRATEGIES],
    ['rotationPreference', ROTATION_PREFERENCES],
  ];
  for (const [key, allowed] of enumChecks) {
    if (!allowed.includes(raw[key])) {
      problems.push(issue('error', `${path}.${key}`, `« ${key} » invalide (attendu : ${allowed.join(', ')}).`));
    }
  }

  if (problems.some((p) => p.severity === 'error')) return { team: null, problems };

  return {
    team: {
      id: raw.id,
      name: raw.name.trim(),
      playerIds,
      starters,
      bench,
      offenseStrategy: raw.offenseStrategy,
      defenseStrategy: raw.defenseStrategy,
      rotationPreference: raw.rotationPreference,
    },
    problems,
  };
}

/**
 * Migrations de format : MIGRATIONS[n] transforme un fichier de version n en
 * version n+1. Aucune n'existe encore (la version 1 est la première).
 */
export const MIGRATIONS = {};

function migrate(raw) {
  let current = raw;
  while (current.formatVersion < FORMAT_VERSION) {
    const step = MIGRATIONS[current.formatVersion];
    if (!step) return { error: `Aucune migration disponible depuis la version ${current.formatVersion}.` };
    current = step(current);
  }
  return { data: current };
}

/**
 * Valide un fichier de données complet.
 * @returns {{ok: boolean, fatal: string|null, data: object|null, issues: object[],
 *            rejected: {players: number, teams: number}}}
 * `ok` est false uniquement pour une erreur fatale (fichier illisible ou version
 * incompatible). Des éléments rejetés individuellement n'empêchent pas `ok`.
 */
export function validateLeague(raw) {
  const fail = (fatal) => ({ ok: false, fatal, data: null, issues: [], rejected: { players: 0, teams: 0 } });

  if (!isObject(raw)) return fail('Le fichier de données doit contenir un objet JSON.');
  if (!Number.isInteger(raw.formatVersion) || raw.formatVersion < 1) {
    return fail('Version de format absente ou invalide (« formatVersion » doit être un entier ≥ 1).');
  }
  if (raw.formatVersion > FORMAT_VERSION) {
    return fail(
      `Format incompatible : le fichier est en version ${raw.formatVersion}, cette application gère jusqu'à la version ${FORMAT_VERSION}. Mettez l'application à jour.`,
    );
  }

  let source = raw;
  if (raw.formatVersion < FORMAT_VERSION) {
    const migrated = migrate(raw);
    if (migrated.error) return fail(migrated.error);
    source = migrated.data;
  }

  if (!Array.isArray(source.players)) return fail('« players » doit être une liste.');
  if (!Array.isArray(source.teams)) return fail('« teams » doit être une liste.');

  const issues = [];
  const rejected = { players: 0, teams: 0 };

  // Équipes (structure) d'abord, pour pouvoir vérifier les références des joueurs.
  const teams = [];
  const teamIds = new Set();
  source.teams.forEach((rawTeam, i) => {
    const path = `teams[${i}]`;
    const { team, problems } = validateTeam(rawTeam, path);
    issues.push(...problems);
    if (!team) return void rejected.teams++;
    if (teamIds.has(team.id)) {
      issues.push(issue('error', `${path}.id`, `Identifiant d'équipe dupliqué : « ${team.id} » (équipe ignorée).`));
      return void rejected.teams++;
    }
    teamIds.add(team.id);
    teams.push(team);
  });

  const players = [];
  const playerIds = new Set();
  source.players.forEach((rawPlayer, i) => {
    const path = `players[${i}]`;
    const { player, problems } = validatePlayer(rawPlayer, path);
    issues.push(...problems);
    if (!player) return void rejected.players++;
    if (playerIds.has(player.id)) {
      issues.push(issue('error', `${path}.id`, `Identifiant de joueur dupliqué : « ${player.id} » (joueur ignoré).`));
      return void rejected.players++;
    }
    if (player.teamId !== null && !teamIds.has(player.teamId)) {
      issues.push(
        issue('error', `${path}.teamId`, `Le joueur « ${player.name} » référence une équipe inexistante (« ${player.teamId} ») : affectation retirée.`),
      );
      player.teamId = null;
    }
    playerIds.add(player.id);
    players.push(player);
  });

  // Références équipe -> joueurs : une référence orpheline est retirée et signalée.
  for (const team of teams) {
    const path = `teams[${teams.indexOf(team)}]`;
    for (const key of ['playerIds', 'starters', 'bench']) {
      const kept = team[key].filter((id) => playerIds.has(id));
      if (kept.length !== team[key].length) {
        const missing = team[key].filter((id) => !playerIds.has(id));
        issues.push(
          issue('error', `${path}.${key}`, `Référence(s) vers des joueurs inexistants ou rejetés retirée(s) : ${missing.join(', ')}.`),
        );
        team[key] = kept;
      }
    }
  }

  return {
    ok: true,
    fatal: null,
    data: { formatVersion: FORMAT_VERSION, meta: isObject(source.meta) ? source.meta : {}, players, teams },
    issues,
    rejected,
  };
}
