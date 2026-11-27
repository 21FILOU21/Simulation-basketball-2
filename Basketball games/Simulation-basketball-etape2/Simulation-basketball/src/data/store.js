import { mkdir, readFile, rename, writeFile, access, copyFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { createDefaultLeague } from '../models/league.js';
import { FORMAT_VERSION } from '../models/constants.js';
import { validateLeague } from './validate.js';

async function exists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

/** Écriture atomique : fichier temporaire puis renommage, pour ne jamais laisser un fichier à moitié écrit. */
export async function writeJsonAtomic(path, value) {
  await mkdir(dirname(path), { recursive: true });
  const tmp = `${path}.tmp`;
  await writeFile(tmp, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
  await rename(tmp, path);
}

/**
 * Charge le fichier de données ; le crée (vide mais valide) s'il est absent.
 * Un fichier existant mais illisible ou incompatible n'est JAMAIS écrasé.
 *
 * @returns {Promise<{ok: boolean, created: boolean, filePath: string, fatal: string|null,
 *   data: object|null, issues: object[], rejected: object}>}
 */
export async function loadLeagueFile(filePath) {
  let created = false;
  if (!(await exists(filePath))) {
    try {
      await writeJsonAtomic(filePath, createDefaultLeague());
      created = true;
    } catch (err) {
      return failure(filePath, `Impossible de créer le fichier de données : ${err.message}`);
    }
  }

  let text;
  try {
    text = await readFile(filePath, 'utf8');
  } catch (err) {
    return failure(filePath, `Impossible de lire le fichier de données : ${err.message}`);
  }

  let raw;
  try {
    raw = JSON.parse(text);
  } catch (err) {
    return failure(filePath, `Le fichier n'est pas un JSON valide (${err.message}). Il n'a pas été modifié.`);
  }

  const result = validateLeague(raw);
  return { created, filePath, ...result };
}

function failure(filePath, fatal) {
  return { ok: false, created: false, filePath, fatal, data: null, issues: [], rejected: { players: 0, teams: 0 } };
}

// --- Modification du fichier -------------------------------------------------

let queue = Promise.resolve();

/**
 * Modifie le fichier de façon sûre :
 *  - les écritures sont sérialisées (une à la fois) ;
 *  - le mutateur travaille sur le contenu BRUT du fichier : les entrées invalides
 *    (rejetées au chargement) et les données non concernées sont conservées telles quelles ;
 *  - le résultat est revalidé avant écriture ;
 *  - l'ancienne version est copiée dans « <fichier>.bak » puis l'écriture est atomique.
 *
 * @param {string} filePath
 * @param {(raw: object, validated: object) => {ok: boolean, changed?: boolean}} mutator
 *   reçoit le JSON brut (modifiable) et le résultat de validation avant modification.
 */
export function mutateLeagueFile(filePath, mutator) {
  const run = queue.then(() => applyMutation(filePath, mutator));
  queue = run.catch(() => {});
  return run;
}

async function applyMutation(filePath, mutator) {
  const loaded = await loadLeagueFile(filePath);
  if (!loaded.ok) return { ok: false, code: 'unreadable', message: loaded.fatal, problems: [] };

  const raw = JSON.parse(await readFile(filePath, 'utf8'));
  if (raw.formatVersion !== FORMAT_VERSION) {
    return {
      ok: false,
      code: 'unreadable',
      message: `Le fichier est en version ${raw.formatVersion} : migrez-le avant de le modifier.`,
      problems: [],
    };
  }

  const outcome = mutator(raw, loaded);
  if (!outcome.ok || !outcome.changed) return outcome;

  const check = validateLeague(raw);
  if (!check.ok) {
    return { ok: false, code: 'internal', message: `Modification annulée, résultat invalide : ${check.fatal}`, problems: [] };
  }

  try {
    if (await exists(filePath)) await copyFile(filePath, `${filePath}.bak`);
    await writeJsonAtomic(filePath, raw);
  } catch (err) {
    return { ok: false, code: 'internal', message: `Écriture impossible : ${err.message}`, problems: [] };
  }
  return outcome;
}
