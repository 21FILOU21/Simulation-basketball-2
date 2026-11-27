import { loadLeagueFile, mutateLeagueFile } from './store.js';
import { validatePlayer } from './validate.js';

/**
 * Opérations sur les joueurs (ajout, modification, import, export).
 * Résultat d'échec : { ok: false, code, message, problems } avec code parmi
 * 'invalid' | 'conflict' | 'not_found' | 'unreadable' | 'internal'.
 */

export const MAX_IMPORT_PLAYERS = 5000;

const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const fail = (code, message, problems = []) => ({ ok: false, code, message, problems });

/** Identifiants présents dans le fichier brut, y compris ceux des entrées invalides. */
function rawPlayerIds(raw) {
  return new Set(raw.players.filter(isObject).map((p) => p.id).filter((id) => typeof id === 'string'));
}

function unknownTeamProblem(player, validatedTeams, path) {
  if (player.teamId === null) return null;
  if (validatedTeams.some((t) => t.id === player.teamId)) return null;
  return {
    severity: 'error',
    path: `${path}.teamId`,
    message: `L'équipe « ${player.teamId} » n'existe pas.`,
  };
}

/** Ajoute un joueur. L'identifiant ne doit pas déjà exister. */
export function addPlayer(filePath, input) {
  return mutateLeagueFile(filePath, (raw, loaded) => {
    const { player, problems } = validatePlayer(input, 'player');
    if (!player) return fail('invalid', 'Joueur invalide.', problems);

    const teamProblem = unknownTeamProblem(player, loaded.data.teams, 'player');
    if (teamProblem) return fail('invalid', 'Joueur invalide.', [teamProblem]);

    if (rawPlayerIds(raw).has(player.id)) {
      return fail('conflict', `Un joueur avec l'identifiant « ${player.id} » existe déjà.`);
    }

    raw.players.push(player);
    return { ok: true, changed: true, player, problems };
  });
}

/**
 * Modifie un joueur existant. Les champs fournis remplacent les anciens ;
 * « attributes » est fusionné attribut par attribut ; l'identifiant est immuable.
 * Pour vider un champ optionnel, envoyer null.
 */
export function updatePlayer(filePath, id, patch) {
  return mutateLeagueFile(filePath, (raw, loaded) => {
    if (!isObject(patch)) return fail('invalid', 'Les modifications doivent être un objet.');
    if (patch.id !== undefined && patch.id !== id) {
      return fail('invalid', "L'identifiant d'un joueur ne peut pas être modifié.", [
        { severity: 'error', path: 'player.id', message: "L'identifiant est immuable." },
      ]);
    }

    const index = raw.players.findIndex((p) => isObject(p) && p.id === id);
    if (index === -1) return fail('not_found', `Aucun joueur « ${id} ».`);

    const existing = raw.players[index];
    const merged = { ...existing, ...patch, id };
    if (patch.attributes === undefined) {
      merged.attributes = existing.attributes;
    } else if (isObject(patch.attributes) && isObject(existing.attributes)) {
      merged.attributes = { ...existing.attributes, ...patch.attributes };
    }

    const { player, problems } = validatePlayer(merged, 'player');
    if (!player) return fail('invalid', 'Modification invalide, joueur inchangé.', problems);

    const teamProblem = unknownTeamProblem(player, loaded.data.teams, 'player');
    if (teamProblem) return fail('invalid', 'Modification invalide, joueur inchangé.', [teamProblem]);

    raw.players[index] = player;
    return { ok: true, changed: true, player, problems };
  });
}

/**
 * Importe des joueurs depuis un JSON : soit une liste, soit un objet avec « players »
 * (par exemple un fichier exporté par l'application).
 * @param {'reject'|'skip'|'replace'} onConflict comportement si l'identifiant existe déjà :
 *   rejeter (défaut, signalé), ignorer, ou remplacer le joueur existant.
 * Les joueurs valides sont ajoutés même si d'autres sont rejetés ; chaque rejet est signalé.
 */
export function importPlayers(filePath, payload, { onConflict = 'reject' } = {}) {
  return mutateLeagueFile(filePath, (raw, loaded) => {
    if (!['reject', 'skip', 'replace'].includes(onConflict)) {
      return fail('invalid', `Option de conflit inconnue : « ${onConflict} ».`);
    }

    let list;
    if (Array.isArray(payload)) list = payload;
    else if (isObject(payload) && Array.isArray(payload.players)) list = payload.players;
    else return fail('invalid', 'Le fichier à importer doit être une liste de joueurs ou un objet avec « players ».');

    if (isObject(payload) && Number.isInteger(payload.formatVersion) && payload.formatVersion > loaded.data.formatVersion) {
      return fail('invalid', `Format d'import incompatible (version ${payload.formatVersion}).`);
    }
    if (list.length > MAX_IMPORT_PLAYERS) {
      return fail('invalid', `Import limité à ${MAX_IMPORT_PLAYERS} joueurs (reçu : ${list.length}).`);
    }

    const existingIds = rawPlayerIds(raw);
    const batchIds = new Set();
    const summary = { added: 0, replaced: 0, skipped: 0, rejected: 0 };
    const problems = [];

    list.forEach((item, i) => {
      const path = `players[${i}]`;
      const result = validatePlayer(item, path);
      problems.push(...result.problems);
      const { player } = result;
      if (!player) return void summary.rejected++;

      const teamProblem = unknownTeamProblem(player, loaded.data.teams, path);
      if (teamProblem) {
        problems.push(teamProblem);
        return void summary.rejected++;
      }

      if (batchIds.has(player.id)) {
        problems.push({ severity: 'error', path: `${path}.id`, message: `Identifiant « ${player.id} » en double dans le fichier importé.` });
        return void summary.rejected++;
      }
      batchIds.add(player.id);

      if (existingIds.has(player.id)) {
        if (onConflict === 'skip') return void summary.skipped++;
        if (onConflict === 'reject') {
          problems.push({ severity: 'error', path: `${path}.id`, message: `Le joueur « ${player.id} » existe déjà (non importé).` });
          return void summary.rejected++;
        }
        const index = raw.players.findIndex((p) => isObject(p) && p.id === player.id);
        raw.players[index] = player;
        return void summary.replaced++;
      }

      raw.players.push(player);
      existingIds.add(player.id);
      summary.added++;
    });

    return { ok: true, changed: summary.added + summary.replaced > 0, ...summary, problems };
  });
}

/** Données validées prêtes à être exportées (les entrées invalides sont exclues et comptées). */
export async function exportLeague(filePath, now = new Date()) {
  const loaded = await loadLeagueFile(filePath);
  if (!loaded.ok) return fail('unreadable', loaded.fatal);
  return {
    ok: true,
    data: { ...loaded.data, meta: { ...loaded.data.meta, exportedAt: now.toISOString() } },
    rejected: loaded.rejected,
  };
}
