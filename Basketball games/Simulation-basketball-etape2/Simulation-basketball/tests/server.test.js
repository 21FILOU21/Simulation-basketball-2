import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createAppServer } from '../src/app/server.js';

let dir;
let server;
let base;

before(async () => {
  dir = await mkdtemp(join(tmpdir(), 'basket-srv-'));
  server = createAppServer({ dataFile: join(dir, 'league.json') });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await rm(dir, { recursive: true, force: true });
});

test('GET /api/league crée puis charge le fichier de données', async () => {
  const res = await fetch(`${base}/api/league`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.created, true);
  assert.deepEqual(body.counts, { players: 0, teams: 0 });
  JSON.parse(await readFile(join(dir, 'league.json'), 'utf8'));

  const again = await (await fetch(`${base}/api/league`)).json();
  assert.equal(again.created, false);
});

test('GET / sert l\'interface et indique qu\'aucune simulation n\'existe', async () => {
  const res = await fetch(`${base}/`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/html/);
  assert.match(await res.text(), /Aucune simulation n'est disponible/);
});

test('les fichiers statiques de l\'interface sont servis', async () => {
  for (const [path, type] of [['/app.js', /javascript/], ['/styles.css', /css/]]) {
    const res = await fetch(`${base}${path}`);
    assert.equal(res.status, 200, path);
    assert.match(res.headers.get('content-type'), type);
  }
});

test('la traversée de dossiers est bloquée', async () => {
  const res = await fetch(`${base}/..%2F..%2Fpackage.json`);
  assert.ok([403, 404].includes(res.status));
  const body = await res.text();
  assert.ok(!body.includes('simulation-basketball"'));
});

test('chemin inconnu : 404 ; méthode non GET : 405', async () => {
  assert.equal((await fetch(`${base}/inconnu.js`)).status, 404);
  const post = await fetch(`${base}/api/league`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  assert.equal(post.status, 405);
});
