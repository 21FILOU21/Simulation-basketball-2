import test from "node:test";
import assert from "node:assert/strict";
import { createPlayer, validatePlayer, validatePlayers } from "../src/models/player.js";
import { createTeam, validateTeam } from "../src/models/team.js";

const playerInput = { id: "test-pg", name: "Joueur Test", position: "PG", attributes: { threePoint: 80 } };

test("crée un joueur avec des attributs par défaut et des valeurs fournies", () => {
  const player = createPlayer(playerInput);
  assert.equal(player.attributes.threePoint, 80);
  assert.equal(player.attributes.midRange, 50);
  assert.equal(player.position, "PG");
});

test("rejette un attribut hors de l'échelle 0–100", () => {
  assert.ok(validatePlayer({ ...playerInput, attributes: { threePoint: 101 } }).length > 0);
});

test("détecte les identifiants de joueurs dupliqués", () => {
  assert.ok(validatePlayers([playerInput, playerInput]).some(error => error.includes("dupliqué")));
});

test("valide une équipe avec des joueurs connus", () => {
  const player = createPlayer(playerInput);
  const team = createTeam({ id: "team-a", name: "Équipe test", playerIds: [player.id] }, [player]);
  assert.deepEqual(team.playerIds, ["test-pg"]);
});

test("rejette les joueurs inconnus et les doublons dans une équipe", () => {
  const errors = validateTeam({ id: "team-a", name: "Équipe test", playerIds: ["missing", "missing"] }, []);
  assert.ok(errors.some(error => error.includes("plusieurs fois")));
  assert.ok(errors.some(error => error.includes("introuvable")));
});
