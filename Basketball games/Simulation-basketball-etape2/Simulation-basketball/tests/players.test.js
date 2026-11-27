import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { addPlayer, exportLeague, importPlayers, updatePlayer, MAX_IMPORT_PLAYERS } from '../src/data/players.js';
import { loadLeagueFile } from '../src/data/store.js';
import { makeLeague, makePlayer, makeTeam } from './fixtures.js';

async function withFile(initial, fn) {
  const dir = await mkdtemp(join(tmpdir(), 'basket-pl-'));
  const file = join(dir, 'league.json');
  if (initial !== undefined) await writeFile(file, typeof initial === 'string' ? initial : JSON.stringify(initial));
  try {
    await fn(file);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

const readJson = async (file) => JSON.parse(await readFile(file, 'utf8'));

// --- Ajout ---------------------------------------------------------------------

test('ajout : le joueur est écrit sur le disque et rechargé identique', async () => {
  await withFile(undefined, async (file) => {
    const r = await addPlayer(file, makePlayer('p1', { name: '  Alex  ' }));
    assert.equal(r.ok, true);
    assert.equal(r.player.name, 'Alex');
    const loaded = await loadLeagueFile(file);
    assert.equal(loaded.data.players.length, 1);
    assert.equal(loaded.data.players[0].id, 'p1');
  });
});

test('ajout : un joueur invalide est refusé et le fichier reste intact', async () => {
  const original = JSON.stringify(makeLeague({ players: [makePlayer('p1')] }));
  await withFile(original, async (file) => {
    const bad = makePlayer('p2');
    bad.attributes.speed = 150;
    const r = await addPlayer(file, bad);
    assert.equal(r.ok, false);
    assert.equal(r.code, 'invalid');
    assert.ok(r.problems.length > 0);
    assert.equal(await readFile(file, 'utf8'), original);
  });
});

test('ajout : identifiant déjà utilisé → conflit', async () => {
  await withFile(makeLeague({ players: [makePlayer('p1')] }), async (file) => {
    const r = await addPlayer(file, makePlayer('p1', { name: 'Autre' }));
    assert.equal(r.ok, false);
    assert.equal(r.code, 'conflict');
    assert.equal((await readJson(file)).players.length, 1);
  });
});

test('ajout : l\'identifiant d\'une entrée invalide du fichier reste réservé', async () => {
  const broken = makePlayer('p1');
  broken.attributes.speed = 999;
  await withFile(makeLeague({ players: [broken] }), async (file) => {
    const r = await addPlayer(file, makePlayer('p1'));
    assert.equal(r.code, 'conflict');
  });
});

test('ajout : équipe inexistante refusée, équipe existante acceptée', async () => {
  await withFile(makeLeague({ teams: [makeTeam('t1', [])] }), async (file) => {
    assert.equal((await addPlayer(file, makePlayer('p1', { teamId: 'nope' }))).code, 'invalid');
    assert.equal((await addPlayer(file, makePlayer('p2', { teamId: 't1' }))).ok, true);
  });
});

test('ajout : une entrée invalide déjà présente et les données non concernées sont CONSERVÉES', async () => {
  const broken = makePlayer('broken');
  broken.attributes.dunk = -5;
  const league = makeLeague({
    meta: { note: 'à garder' },
    players: [makePlayer('p1'), broken],
    teams: [makeTeam('t1', ['p1'])],
    futureField: { x: 1 },
  });
  await withFile(league, async (file) => {
    const r = await addPlayer(file, makePlayer('p2'));
    assert.equal(r.ok, true);
    const onDisk = await readJson(file);
    assert.equal(onDisk.players.length, 3);
    assert.deepEqual(onDisk.players[1], broken, 'l\'entrée invalide doit rester inchangée');
    assert.deepEqual(onDisk.teams, league.teams);
    assert.deepEqual(onDisk.meta, { note: 'à garder' });
    assert.deepEqual(onDisk.futureField, { x: 1 });
  });
});

test('ajout : une sauvegarde .bak de la version précédente est créée', async () => {
  const before = makeLeague({ players: [makePlayer('p1')] });
  await withFile(before, async (file) => {
    await addPlayer(file, makePlayer('p2'));
    assert.deepEqual(await readJson(`${file}.bak`), before);
  });
});

test('ajout : un fichier corrompu ou incompatible n\'est jamais modifié', async () => {
  await withFile('{ pas du json', async (file) => {
    const r = await addPlayer(file, makePlayer('p1'));
    assert.equal(r.code, 'unreadable');
    assert.equal(await readFile(file, 'utf8'), '{ pas du json');
  });
  const future = JSON.stringify(makeLeague({ formatVersion: 7 }));
  await withFile(future, async (file) => {
    assert.equal((await addPlayer(file, makePlayer('p1'))).code, 'unreadable');
    assert.equal(await readFile(file, 'utf8'), future);
  });
});

test('ajout : fichier absent → créé automatiquement puis le joueur est ajouté', async () => {
  await withFile(undefined, async (file) => {
    await assert.rejects(access(file));
    assert.equal((await addPlayer(file, makePlayer('p1'))).ok, true);
    assert.equal((await readJson(file)).players.length, 1);
  });
});

test('ajouts simultanés : aucun n\'est perdu (écritures sérialisées)', async () => {
  await withFile(undefined, async (file) => {
    const results = await Promise.all(Array.from({ length: 25 }, (_, i) => addPlayer(file, makePlayer(`p${i}`))));
    assert.ok(results.every((r) => r.ok));
    assert.equal((await readJson(file)).players.length, 25);
  });
});

test('aucun fichier temporaire ne reste après une écriture', async () => {
  await withFile(undefined, async (file) => {
    await addPlayer(file, makePlayer('p1'));
    await assert.rejects(access(`${file}.tmp`));
  });
});

// --- Modification ----------------------------------------------------------------

test('modification : fusion des champs et des attributs, autres attributs conservés', async () => {
  await withFile(makeLeague({ players: [makePlayer('p1')] }), async (file) => {
    const r = await updatePlayer(file, 'p1', { name: 'Nouveau nom', attributes: { speed: 91 } });
    assert.equal(r.ok, true);
    const p = (await readJson(file)).players[0];
    assert.equal(p.name, 'Nouveau nom');
    assert.equal(p.attributes.speed, 91);
    assert.equal(p.attributes.passing, 60);
    assert.equal(p.jerseyNumber, 7);
  });
});

test('modification : valeur invalide refusée, joueur inchangé', async () => {
  const original = JSON.stringify(makeLeague({ players: [makePlayer('p1')] }));
  await withFile(original, async (file) => {
    const r = await updatePlayer(file, 'p1', { attributes: { speed: 101 } });
    assert.equal(r.ok, false);
    assert.equal(r.code, 'invalid');
    assert.equal(await readFile(file, 'utf8'), original);
  });
});

test('modification : l\'identifiant est immuable', async () => {
  await withFile(makeLeague({ players: [makePlayer('p1')] }), async (file) => {
    const r = await updatePlayer(file, 'p1', { id: 'p2' });
    assert.equal(r.code, 'invalid');
  });
});

test('modification : joueur inconnu → not_found', async () => {
  await withFile(makeLeague(), async (file) => {
    assert.equal((await updatePlayer(file, 'ghost', { name: 'x' })).code, 'not_found');
  });
});

test('modification : on peut vider un champ optionnel avec null', async () => {
  await withFile(makeLeague({ players: [makePlayer('p1')] }), async (file) => {
    await updatePlayer(file, 'p1', { heightCm: null });
    assert.equal((await readJson(file)).players[0].heightCm, null);
  });
});

test('modification : équipe inexistante refusée', async () => {
  await withFile(makeLeague({ players: [makePlayer('p1')] }), async (file) => {
    assert.equal((await updatePlayer(file, 'p1', { teamId: 'nope' })).code, 'invalid');
  });
});

test('modification : permet de réparer une entrée invalide, sans toucher aux autres', async () => {
  const broken = makePlayer('p1');
  broken.attributes.speed = 999;
  const other = makePlayer('p2');
  await withFile(makeLeague({ players: [broken, other] }), async (file) => {
    const r = await updatePlayer(file, 'p1', { attributes: { speed: 70 } });
    assert.equal(r.ok, true);
    const onDisk = await readJson(file);
    assert.equal(onDisk.players[0].attributes.speed, 70);
    assert.deepEqual(onDisk.players[1], other);
  });
});

test('modification : le corps doit être un objet', async () => {
  await withFile(makeLeague({ players: [makePlayer('p1')] }), async (file) => {
    assert.equal((await updatePlayer(file, 'p1', 'texte')).code, 'invalid');
    assert.equal((await updatePlayer(file, 'p1', [1])).code, 'invalid');
  });
});

// --- Import -----------------------------------------------------------------------

test('import : une liste de joueurs valides est ajoutée en une écriture', async () => {
  await withFile(undefined, async (file) => {
    const r = await importPlayers(file, [makePlayer('a'), makePlayer('b'), makePlayer('c')]);
    assert.equal(r.ok, true);
    assert.deepEqual([r.added, r.replaced, r.skipped, r.rejected], [3, 0, 0, 0]);
    assert.equal((await readJson(file)).players.length, 3);
  });
});

test('import : accepte un objet { players } (fichier exporté)', async () => {
  await withFile(undefined, async (file) => {
    const r = await importPlayers(file, makeLeague({ players: [makePlayer('a')] }));
    assert.equal(r.added, 1);
  });
});

test('import : les joueurs invalides sont rejetés et signalés, les valides importés', async () => {
  await withFile(undefined, async (file) => {
    const bad = makePlayer('bad');
    bad.attributes.passing = 'beaucoup';
    const r = await importPlayers(file, [makePlayer('a'), bad, 'pas un objet', makePlayer('b')]);
    assert.equal(r.ok, true);
    assert.deepEqual([r.added, r.rejected], [2, 2]);
    assert.ok(r.problems.some((p) => p.path === 'players[1].attributes.passing'));
    assert.deepEqual((await readJson(file)).players.map((p) => p.id), ['a', 'b']);
  });
});

test('import : conflit « reject » (défaut) — l\'existant est conservé et le rejet signalé', async () => {
  await withFile(makeLeague({ players: [makePlayer('a', { name: 'Ancien' })] }), async (file) => {
    const r = await importPlayers(file, [makePlayer('a', { name: 'Nouveau' })]);
    assert.deepEqual([r.added, r.rejected], [0, 1]);
    assert.equal((await readJson(file)).players[0].name, 'Ancien');
  });
});

test('import : conflit « skip » ignore, « replace » remplace', async () => {
  await withFile(makeLeague({ players: [makePlayer('a', { name: 'Ancien' })] }), async (file) => {
    const skipped = await importPlayers(file, [makePlayer('a', { name: 'Nouveau' })], { onConflict: 'skip' });
    assert.equal(skipped.skipped, 1);
    assert.equal((await readJson(file)).players[0].name, 'Ancien');

    const replaced = await importPlayers(file, [makePlayer('a', { name: 'Nouveau' })], { onConflict: 'replace' });
    assert.equal(replaced.replaced, 1);
    const players = (await readJson(file)).players;
    assert.equal(players.length, 1);
    assert.equal(players[0].name, 'Nouveau');
  });
});

test('import : doublon d\'identifiant dans le fichier importé → le second est rejeté', async () => {
  await withFile(undefined, async (file) => {
    const r = await importPlayers(file, [makePlayer('a'), makePlayer('a', { name: 'Bis' })]);
    assert.deepEqual([r.added, r.rejected], [1, 1]);
  });
});

test('import : équipe inexistante → rejet du joueur concerné', async () => {
  await withFile(undefined, async (file) => {
    const r = await importPlayers(file, [makePlayer('a', { teamId: 'nope' }), makePlayer('b')]);
    assert.deepEqual([r.added, r.rejected], [1, 1]);
  });
});

test('import : entrées invalides existantes conservées', async () => {
  const broken = makePlayer('broken');
  broken.attributes.speed = -1;
  await withFile(makeLeague({ players: [broken] }), async (file) => {
    await importPlayers(file, [makePlayer('a')]);
    const players = (await readJson(file)).players;
    assert.deepEqual(players[0], broken);
    assert.equal(players.length, 2);
  });
});

test('import : charge utile invalide, version trop récente, option inconnue, trop de joueurs', async () => {
  await withFile(makeLeague(), async (file) => {
    const before = await readFile(file, 'utf8');
    assert.equal((await importPlayers(file, 'texte')).code, 'invalid');
    assert.equal((await importPlayers(file, { foo: 1 })).code, 'invalid');
    assert.equal((await importPlayers(file, { formatVersion: 9, players: [] })).code, 'invalid');
    assert.equal((await importPlayers(file, [], { onConflict: 'boom' })).code, 'invalid');
    assert.equal((await importPlayers(file, new Array(MAX_IMPORT_PLAYERS + 1).fill(0))).code, 'invalid');
    assert.equal(await readFile(file, 'utf8'), before);
  });
});

test('import : rien à écrire → pas de nouvelle sauvegarde ni réécriture', async () => {
  const content = JSON.stringify(makeLeague({ players: [makePlayer('a')] }));
  await withFile(content, async (file) => {
    const r = await importPlayers(file, [makePlayer('a')], { onConflict: 'skip' });
    assert.equal(r.ok, true);
    assert.equal(await readFile(file, 'utf8'), content);
    await assert.rejects(access(`${file}.bak`));
  });
});

// --- Export ------------------------------------------------------------------------

test('export : données valides uniquement, avec date d\'export, rejets comptés', async () => {
  const broken = makePlayer('broken');
  broken.attributes.speed = 500;
  await withFile(makeLeague({ players: [makePlayer('a'), broken] }), async (file) => {
    const r = await exportLeague(file, new Date('2026-01-02T03:04:05Z'));
    assert.equal(r.ok, true);
    assert.deepEqual(r.data.players.map((p) => p.id), ['a']);
    assert.equal(r.data.meta.exportedAt, '2026-01-02T03:04:05.000Z');
    assert.equal(r.rejected.players, 1);
  });
});

test('export puis import : aller-retour sans perte', async () => {
  await withFile(makeLeague({ players: [makePlayer('a'), makePlayer('b', { primaryPosition: 'C', secondaryPositions: ['PF'] })] }), async (fileA) => {
    const exported = await exportLeague(fileA);
    await withFile(undefined, async (fileB) => {
      const r = await importPlayers(fileB, exported.data);
      assert.equal(r.added, 2);
      assert.deepEqual((await readJson(fileB)).players, exported.data.players);
    });
  });
});

test('export : fichier illisible → erreur', async () => {
  await withFile('nope', async (file) => {
    assert.equal((await exportLeague(file)).code, 'unreadable');
  });
});
