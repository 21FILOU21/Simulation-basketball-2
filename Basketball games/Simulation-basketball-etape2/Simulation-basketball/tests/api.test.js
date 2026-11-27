import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createAppServer } from '../src/app/server.js';
import { makePlayer } from './fixtures.js';

let dir;
let file;
let server;
let base;
let port;

before(async () => {
  dir = await mkdtemp(join(tmpdir(), 'basket-api-'));
  file = join(dir, 'league.json');
  server = createAppServer({ dataFile: file });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  port = server.address().port;
  base = `http://127.0.0.1:${port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await rm(dir, { recursive: true, force: true });
});

const json = (method, path, body) =>
  fetch(`${base}${path}`, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

/** Requête bas niveau pour contrôler Host / Origin (que fetch peut restreindre). */
function raw(method, path, headers, body) {
  return new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port, method, path, headers }, (res) => {
      let text = '';
      res.on('data', (c) => (text += c));
      res.on('end', () => resolve({ status: res.statusCode, text }));
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

test('POST /api/players : 201 puis le joueur apparaît dans /api/league', async () => {
  const res = await json('POST', '/api/players', makePlayer('api1'));
  assert.equal(res.status, 201);
  const body = await res.json();
  assert.equal(body.ok, true);
  const league = await (await fetch(`${base}/api/league`)).json();
  assert.ok(league.players.some((p) => p.id === 'api1'));
});

test('POST /api/players : 422 avec problèmes détaillés si invalide', async () => {
  const bad = makePlayer('api2');
  bad.attributes.speed = 1000;
  const res = await json('POST', '/api/players', bad);
  assert.equal(res.status, 422);
  const body = await res.json();
  assert.equal(body.ok, false);
  assert.ok(body.problems.some((p) => p.path === 'player.attributes.speed'));
});

test('POST /api/players : 409 si l\'identifiant existe', async () => {
  assert.equal((await json('POST', '/api/players', makePlayer('api1'))).status, 409);
});

test('PUT /api/players/:id : 200, 404 pour un inconnu, 422 si invalide', async () => {
  assert.equal((await json('PUT', '/api/players/api1', { name: 'Modifié' })).status, 200);
  const league = await (await fetch(`${base}/api/league`)).json();
  assert.equal(league.players.find((p) => p.id === 'api1').name, 'Modifié');
  assert.equal((await json('PUT', '/api/players/inconnu', { name: 'x' })).status, 404);
  assert.equal((await json('PUT', '/api/players/api1', { primaryPosition: 'ZZ' })).status, 422);
});

test('POST /api/import : résumé et option onConflict', async () => {
  const res = await json('POST', '/api/import?onConflict=skip', [makePlayer('api1'), makePlayer('imp1')]);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.deepEqual([body.added, body.skipped], [1, 1]);
  assert.equal((await json('POST', '/api/import?onConflict=bizarre', [])).status, 422);
});

test('GET /api/export : téléchargement JSON réimportable', async () => {
  const res = await fetch(`${base}/api/export`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-disposition'), /attachment/);
  const data = await res.json();
  assert.equal(data.formatVersion, 1);
  assert.ok(data.players.length >= 2);
});

test('GET /api/schema : liste des attributs, postes et statuts', async () => {
  const s = await (await fetch(`${base}/api/schema`)).json();
  assert.deepEqual(s.positions, ['PG', 'SG', 'SF', 'PF', 'C']);
  assert.ok(s.attributeGroups.offense.attributes.threePointShooting);
});

test('JSON invalide dans le corps : 400', async () => {
  const res = await fetch(`${base}/api/players`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{oups' });
  assert.equal(res.status, 400);
});

test('corps trop volumineux : 413', async () => {
  const big = JSON.stringify({ x: 'a'.repeat(5 * 1024 * 1024 + 10) });
  const res = await fetch(`${base}/api/import`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: big });
  assert.equal(res.status, 413);
});

test('protection : Content-Type autre que JSON refusé (415) et rien n\'est écrit', async () => {
  const before = await readFile(file, 'utf8');
  const res = await fetch(`${base}/api/players`, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(makePlayer('evil')) });
  assert.equal(res.status, 415);
  assert.equal(await readFile(file, 'utf8'), before);
});

test('protection : Origin étranger refusé (403)', async () => {
  const r = await raw('POST', '/api/players', { 'Content-Type': 'application/json', Origin: 'https://evil.example' }, JSON.stringify(makePlayer('evil2')));
  assert.equal(r.status, 403);
});

test('protection : Origin local accepté', async () => {
  const r = await raw('POST', '/api/players', { 'Content-Type': 'application/json', Origin: `http://localhost:${port}` }, JSON.stringify(makePlayer('okorigin')));
  assert.equal(r.status, 201);
});

test('protection : Host étranger refusé (DNS rebinding), y compris en lecture', async () => {
  const r = await raw('GET', '/api/league', { Host: 'evil.example' });
  assert.equal(r.status, 403);
});

test('méthode incorrecte sur une route d\'API : 405', async () => {
  assert.equal((await fetch(`${base}/api/players`)).status, 405);
  assert.equal((await json('POST', '/api/export', {})).status, 405);
  assert.equal((await fetch(`${base}/api/players/api1`)).status, 405);
});
