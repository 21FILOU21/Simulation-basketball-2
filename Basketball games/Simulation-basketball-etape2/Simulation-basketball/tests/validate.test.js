import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateLeague, validatePlayer, validateTeam } from '../src/data/validate.js';
import { checkTeamLineup } from '../src/models/team.js';
import { createDefaultLeague } from '../src/models/league.js';
import { ATTRIBUTE_KEYS } from '../src/models/constants.js';
import { makeLeague, makePlayer, makeTeam } from './fixtures.js';

const errorsOf = (problems) => problems.filter((p) => p.severity === 'error');

// --- Joueurs -----------------------------------------------------------------

test('un joueur complet et valide est accepté', () => {
  const { player, problems } = validatePlayer(makePlayer('p1'));
  assert.ok(player);
  assert.equal(errorsOf(problems).length, 0);
  assert.equal(player.attributes.speed, 60);
});

test('tous les groupes d\'attributs sont couverts (aucun doublon de clé)', () => {
  assert.equal(new Set(ATTRIBUTE_KEYS).size, ATTRIBUTE_KEYS.length);
  assert.ok(ATTRIBUTE_KEYS.length >= 30);
});

test('un attribut hors limites est rejeté avec un message clair', () => {
  const p = makePlayer('p1');
  p.attributes.speed = 101;
  const { player, problems } = validatePlayer(p);
  assert.equal(player, null);
  assert.match(problems[0].message, /entre 0 et 100/);
  assert.equal(problems[0].path, 'player.attributes.speed');
});

test('un attribut négatif ou non fini est rejeté', () => {
  for (const bad of [-1, NaN, Infinity]) {
    const p = makePlayer('p1');
    p.attributes.passing = bad;
    assert.equal(validatePlayer(p).player, null, `valeur ${bad}`);
  }
});

test('un nombre écrit en texte n\'est pas converti silencieusement', () => {
  const p = makePlayer('p1');
  p.attributes.dunk = '80';
  assert.equal(validatePlayer(p).player, null);
  const q = makePlayer('p2', { jerseyNumber: '23' });
  assert.equal(validatePlayer(q).player, null);
});

test('un attribut manquant est signalé', () => {
  const p = makePlayer('p1');
  delete p.attributes.block;
  const { player, problems } = validatePlayer(p);
  assert.equal(player, null);
  assert.ok(problems.some((x) => x.path === 'player.attributes.block'));
});

test('champs obligatoires manquants : id, nom, poste, statut, isFictional', () => {
  const { player, problems } = validatePlayer({ attributes: makePlayer('x').attributes });
  assert.equal(player, null);
  const paths = problems.map((p) => p.path);
  for (const f of ['id', 'name', 'primaryPosition', 'status', 'available', 'isFictional']) {
    assert.ok(paths.includes(`player.${f}`), `champ ${f} non signalé`);
  }
});

test('poste invalide et poste secondaire identique au principal sont rejetés', () => {
  assert.equal(validatePlayer(makePlayer('p1', { primaryPosition: 'XX' })).player, null);
  assert.equal(validatePlayer(makePlayer('p2', { secondaryPositions: ['PG'] })).player, null);
  assert.equal(validatePlayer(makePlayer('p3', { secondaryPositions: ['SG', 'SG'] })).player, null);
});

test('un attribut inconnu produit un avertissement mais le joueur reste valide', () => {
  const p = makePlayer('p1');
  p.attributes.superpower = 99;
  const { player, problems } = validatePlayer(p);
  assert.ok(player);
  assert.equal(problems[0].severity, 'warning');
  assert.equal(player.attributes.superpower, undefined);
});

test('taille hors plage rejetée, champs optionnels absents acceptés', () => {
  assert.equal(validatePlayer(makePlayer('p1', { heightCm: 400 })).player, null);
  const { player } = validatePlayer(makePlayer('p2', { heightCm: null, weightKg: undefined, dominantHand: undefined }));
  assert.ok(player);
  assert.equal(player.heightCm, null);
});

test('un identifiant avec espace est rejeté', () => {
  assert.equal(validatePlayer(makePlayer('a b')).player, null);
});

// --- Équipes -----------------------------------------------------------------

test('une équipe valide est acceptée, même avec une composition incomplète (brouillon)', () => {
  const { team } = validateTeam(makeTeam('t1', ['a', 'b'], { starters: ['a'], bench: ['b'] }));
  assert.ok(team);
});

test('un joueur ne peut pas être titulaire deux fois', () => {
  const { team, problems } = validateTeam(makeTeam('t1', ['a', 'b', 'c', 'd', 'e'], { starters: ['a', 'a', 'b', 'c', 'd'] }));
  assert.equal(team, null);
  assert.ok(problems.some((p) => /plusieurs fois/.test(p.message)));
});

test('un joueur ne peut pas être à la fois titulaire et remplaçant', () => {
  const { team } = validateTeam(makeTeam('t1', ['a', 'b'], { starters: ['a'], bench: ['a', 'b'] }));
  assert.equal(team, null);
});

test('plus de 5 titulaires est refusé', () => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
  assert.equal(validateTeam(makeTeam('t1', ids, { starters: ids, bench: [] })).team, null);
});

test('une stratégie inconnue est refusée', () => {
  assert.equal(validateTeam(makeTeam('t1', ['a'], { offenseStrategy: 'chaos' })).team, null);
});

// --- Fichier complet ---------------------------------------------------------

test('le fichier par défaut est valide', () => {
  const r = validateLeague(createDefaultLeague());
  assert.equal(r.ok, true);
  assert.equal(r.issues.length, 0);
  assert.deepEqual([r.data.players.length, r.data.teams.length], [0, 0]);
});

test('un joueur invalide n\'empêche pas le chargement des autres', () => {
  const bad = makePlayer('bad');
  bad.attributes.speed = 500;
  const r = validateLeague(makeLeague({ players: [makePlayer('p1'), bad, makePlayer('p2')] }));
  assert.equal(r.ok, true);
  assert.deepEqual(r.data.players.map((p) => p.id), ['p1', 'p2']);
  assert.equal(r.rejected.players, 1);
  assert.ok(r.issues.length > 0);
});

test('identifiants de joueurs dupliqués : le doublon est ignoré et signalé', () => {
  const r = validateLeague(makeLeague({ players: [makePlayer('p1'), makePlayer('p1')] }));
  assert.equal(r.data.players.length, 1);
  assert.equal(r.rejected.players, 1);
  assert.ok(r.issues.some((i) => /dupliqué/.test(i.message)));
});

test('identifiants d\'équipes dupliqués', () => {
  const r = validateLeague(makeLeague({ teams: [makeTeam('t1', ['a']), makeTeam('t1', ['a'])] }));
  assert.equal(r.data.teams.length, 1);
  assert.equal(r.rejected.teams, 1);
});

test('un joueur qui référence une équipe inexistante : affectation retirée et signalée', () => {
  const r = validateLeague(makeLeague({ players: [makePlayer('p1', { teamId: 'fantome' })] }));
  assert.equal(r.data.players[0].teamId, null);
  assert.ok(r.issues.some((i) => /équipe inexistante/.test(i.message)));
});

test('une équipe qui référence un joueur inexistant : référence retirée et signalée', () => {
  const r = validateLeague(
    makeLeague({ players: [makePlayer('a')], teams: [makeTeam('t1', ['a', 'ghost'], { starters: ['a', 'ghost'], bench: [] })] }),
  );
  assert.deepEqual(r.data.teams[0].playerIds, ['a']);
  assert.deepEqual(r.data.teams[0].starters, ['a']);
  assert.ok(r.issues.some((i) => /inexistants ou rejetés/.test(i.message)));
});

test('version de format plus récente : erreur fatale explicite', () => {
  const r = validateLeague(makeLeague({ formatVersion: 99 }));
  assert.equal(r.ok, false);
  assert.match(r.fatal, /incompatible/);
});

test('version absente, nulle ou non entière : erreur fatale', () => {
  for (const v of [undefined, 0, 1.5, '1']) {
    assert.equal(validateLeague(makeLeague({ formatVersion: v })).ok, false, `version ${v}`);
  }
});

test('contenu qui n\'est pas un objet : erreur fatale sans exception', () => {
  for (const raw of [null, [], 'texte', 42]) assert.equal(validateLeague(raw).ok, false);
});

test('« players » ou « teams » non liste : erreur fatale', () => {
  assert.equal(validateLeague(makeLeague({ players: {} })).ok, false);
  assert.equal(validateLeague(makeLeague({ teams: null })).ok, false);
});

// --- Composition -------------------------------------------------------------

function lineupFixture(n, overrides = {}) {
  const ids = Array.from({ length: n }, (_, i) => `p${i}`);
  const players = ids.map((id) => makePlayer(id));
  const team = makeTeam('t1', ids, overrides);
  return { players, team };
}

test('composition prête : 5 titulaires disponibles et banc suffisant', () => {
  const { players, team } = lineupFixture(10);
  const r = checkTeamLineup(team, players);
  assert.equal(r.ready, true);
  assert.equal(r.warnings.length, 0);
});

test('composition incomplète : moins de 5 titulaires bloque le match', () => {
  const { players, team } = lineupFixture(10, { starters: ['p0', 'p1', 'p2'] });
  const r = checkTeamLineup(team, players);
  assert.equal(r.ready, false);
  assert.match(r.errors[0], /exactement 5/);
});

test('un titulaire indisponible bloque le match', () => {
  const { players, team } = lineupFixture(10);
  players[0].available = false;
  const r = checkTeamLineup(team, players);
  assert.equal(r.ready, false);
  assert.ok(r.errors.some((e) => /pas disponible/.test(e)));
});

test('un joueur blessé (statut) est traité comme indisponible', () => {
  const { players, team } = lineupFixture(10);
  players[1].status = 'injured';
  assert.equal(checkTeamLineup(team, players).ready, false);
});

test('banc trop court : avertissement non bloquant', () => {
  const { players, team } = lineupFixture(6);
  const r = checkTeamLineup(team, players);
  assert.equal(r.ready, true);
  assert.equal(r.warnings.length, 1);
});
