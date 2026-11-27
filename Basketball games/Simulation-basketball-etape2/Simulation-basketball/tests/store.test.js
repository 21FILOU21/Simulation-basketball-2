import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadLeagueFile } from '../src/data/store.js';
import { makeLeague, makePlayer } from './fixtures.js';

async function withTempDir(fn) {
  const dir = await mkdtemp(join(tmpdir(), 'basket-test-'));
  try {
    await fn(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test('fichier absent : créé automatiquement (dossier compris), vide et valide', async () => {
  await withTempDir(async (dir) => {
    const file = join(dir, 'sous', 'dossier', 'league.json');
    const r = await loadLeagueFile(file);
    assert.equal(r.ok, true);
    assert.equal(r.created, true);
    const onDisk = JSON.parse(await readFile(file, 'utf8'));
    assert.equal(onDisk.formatVersion, 1);
    assert.deepEqual(onDisk.players, []);
    assert.deepEqual(onDisk.teams, []);
  });
});

test('second chargement : le fichier existant est relu, pas recréé', async () => {
  await withTempDir(async (dir) => {
    const file = join(dir, 'league.json');
    await loadLeagueFile(file);
    const r = await loadLeagueFile(file);
    assert.equal(r.ok, true);
    assert.equal(r.created, false);
  });
});

test('fichier existant avec des joueurs : chargé sans modification', async () => {
  await withTempDir(async (dir) => {
    const file = join(dir, 'league.json');
    const content = JSON.stringify(makeLeague({ players: [makePlayer('p1')] }));
    await writeFile(file, content);
    const r = await loadLeagueFile(file);
    assert.equal(r.data.players.length, 1);
    assert.equal(await readFile(file, 'utf8'), content);
  });
});

test('JSON corrompu : erreur claire et fichier NON écrasé', async () => {
  await withTempDir(async (dir) => {
    const file = join(dir, 'league.json');
    await writeFile(file, '{ "formatVersion": 1, "players": [');
    const r = await loadLeagueFile(file);
    assert.equal(r.ok, false);
    assert.match(r.fatal, /JSON valide/);
    assert.equal(await readFile(file, 'utf8'), '{ "formatVersion": 1, "players": [');
  });
});

test('version incompatible : erreur claire et fichier NON écrasé', async () => {
  await withTempDir(async (dir) => {
    const file = join(dir, 'league.json');
    const content = JSON.stringify(makeLeague({ formatVersion: 42 }));
    await writeFile(file, content);
    const r = await loadLeagueFile(file);
    assert.equal(r.ok, false);
    assert.match(r.fatal, /incompatible/);
    assert.equal(await readFile(file, 'utf8'), content);
  });
});

test('chemin impossible à créer : échec propre sans exception', async () => {
  await withTempDir(async (dir) => {
    const blocker = join(dir, 'fichier');
    await writeFile(blocker, 'x');
    // « fichier » est un fichier, donc on ne peut pas y créer un dossier.
    const r = await loadLeagueFile(join(blocker, 'league.json'));
    assert.equal(r.ok, false);
    assert.match(r.fatal, /Impossible/);
  });
});

test('le chemin est un dossier : échec propre', async () => {
  await withTempDir(async (dir) => {
    const asDir = join(dir, 'league.json');
    await mkdir(asDir);
    const r = await loadLeagueFile(asDir);
    assert.equal(r.ok, false);
  });
});
