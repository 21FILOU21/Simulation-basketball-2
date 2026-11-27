import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadLeagueFile } from '../data/store.js';
import { addPlayer, exportLeague, importPlayers, updatePlayer } from '../data/players.js';
import {
  ATTRIBUTE_GROUPS,
  DOMINANT_HANDS,
  FORMAT_VERSION,
  PLAYER_STATUSES,
  POSITIONS,
} from '../models/constants.js';

const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));
export const DEFAULT_UI_DIR = join(ROOT, 'src', 'ui');
export const DEFAULT_DATA_FILE = join(ROOT, 'data', 'league.json');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
};

const MAX_BODY_BYTES = 5 * 1024 * 1024;
const LOCAL_HOSTNAMES = ['localhost', '127.0.0.1'];
const STATUS_BY_CODE = { invalid: 422, conflict: 409, not_found: 404, unreadable: 409, internal: 500 };

function sendJson(res, status, body, extraHeaders = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extraHeaders });
  res.end(JSON.stringify(body));
}

function sendResult(res, result, successStatus = 200) {
  if (result.ok) return sendJson(res, successStatus, result);
  return sendJson(res, STATUS_BY_CODE[result.code] ?? 500, result);
}

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function readJsonBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new HttpError(413, 'Corps de requête trop volumineux.');
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new HttpError(400, "Le corps de la requête n'est pas un JSON valide.");
  }
}

function hostnameOf(hostHeader) {
  try {
    return new URL(`http://${hostHeader}`).hostname;
  } catch {
    return null;
  }
}

/**
 * Protections d'une application locale :
 *  - en-tête Host limité à localhost / 127.0.0.1 (contre le « DNS rebinding ») ;
 *  - pour les écritures : Origin éventuel local, et Content-Type application/json obligatoire
 *    (un site tiers ne peut pas envoyer ce type sans pré-vérification CORS, que nous n'autorisons pas).
 */
function guardRequest(req) {
  if (!LOCAL_HOSTNAMES.includes(hostnameOf(req.headers.host ?? ''))) throw new HttpError(403, 'Hôte non autorisé.');
  if (req.method === 'POST' || req.method === 'PUT') {
    const origin = req.headers.origin;
    if (origin && !LOCAL_HOSTNAMES.includes(hostnameOf(origin.replace(/^[a-z]+:\/\//i, '')))) {
      throw new HttpError(403, 'Origine non autorisée.');
    }
    const type = (req.headers['content-type'] ?? '').toLowerCase();
    if (!type.startsWith('application/json')) throw new HttpError(415, 'Content-Type « application/json » requis.');
  }
}

/**
 * Serveur local : interface statique + API. Le serveur lit et écrit le fichier JSON
 * sur le disque (ce qu'un navigateur seul ne peut pas faire). Écoute sur 127.0.0.1 uniquement.
 *
 * API : GET /api/league · GET /api/schema · GET /api/export
 *       POST /api/players · PUT /api/players/:id · POST /api/import?onConflict=reject|skip|replace
 */
export function createAppServer({ dataFile = DEFAULT_DATA_FILE, uiDir = DEFAULT_UI_DIR } = {}) {
  const uiRoot = resolve(uiDir);

  async function handleApi(req, res, url) {
    const { pathname } = url;
    const playerMatch = pathname.match(/^\/api\/players\/([^/]+)$/);

    const routes = {
      '/api/league': 'GET',
      '/api/schema': 'GET',
      '/api/export': 'GET',
      '/api/players': 'POST',
      '/api/import': 'POST',
    };
    const expected = playerMatch ? 'PUT' : routes[pathname];
    if (!expected) return false;
    if (req.method !== expected) {
      sendJson(res, 405, { error: 'Méthode non autorisée.' }, { Allow: expected });
      return true;
    }

    if (pathname === '/api/league') {
      const result = await loadLeagueFile(dataFile);
      sendJson(res, 200, {
        ok: result.ok,
        created: result.created,
        filePath: result.filePath,
        fatal: result.fatal,
        issues: result.issues,
        rejected: result.rejected,
        counts: result.data ? { players: result.data.players.length, teams: result.data.teams.length } : null,
        players: result.data ? result.data.players : [],
        teams: result.data ? result.data.teams : [],
      });
    } else if (pathname === '/api/schema') {
      sendJson(res, 200, {
        formatVersion: FORMAT_VERSION,
        attributeGroups: ATTRIBUTE_GROUPS,
        positions: POSITIONS,
        dominantHands: DOMINANT_HANDS,
        statuses: PLAYER_STATUSES,
      });
    } else if (pathname === '/api/export') {
      const result = await exportLeague(dataFile);
      if (!result.ok) return sendResult(res, result), true;
      sendJson(res, 200, result.data, {
        'Content-Disposition': 'attachment; filename="simulation-basketball-export.json"',
        'X-Rejected-Players': String(result.rejected.players),
        'X-Rejected-Teams': String(result.rejected.teams),
      });
    } else if (pathname === '/api/players') {
      sendResult(res, await addPlayer(dataFile, await readJsonBody(req)), 201);
    } else if (playerMatch) {
      sendResult(res, await updatePlayer(dataFile, decodeURIComponent(playerMatch[1]), await readJsonBody(req)));
    } else if (pathname === '/api/import') {
      const onConflict = url.searchParams.get('onConflict') ?? 'reject';
      sendResult(res, await importPlayers(dataFile, await readJsonBody(req), { onConflict }));
    }
    return true;
  }

  return createServer(async (req, res) => {
    try {
      guardRequest(req);
      const url = new URL(req.url, 'http://localhost');

      if (await handleApi(req, res, url)) return;

      if (req.method !== 'GET') return sendJson(res, 405, { error: 'Méthode non autorisée.' });

      const relative = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname).replace(/^\/+/, '');
      const target = resolve(uiRoot, normalize(relative));
      if (target !== uiRoot && !target.startsWith(uiRoot + sep)) return sendJson(res, 403, { error: 'Accès refusé.' });
      const type = MIME[extname(target)];
      if (!type) return sendJson(res, 404, { error: 'Introuvable.' });

      try {
        const body = await readFile(target);
        res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' });
        res.end(body);
      } catch {
        sendJson(res, 404, { error: 'Introuvable.' });
      }
    } catch (err) {
      if (err instanceof HttpError) return sendJson(res, err.status, { ok: false, code: 'http', message: err.message, problems: [] });
      sendJson(res, 500, { error: `Erreur interne : ${err.message}` });
    }
  });
}
