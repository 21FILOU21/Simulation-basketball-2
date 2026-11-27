import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { ensurePlayerData, loadPlayerData, savePlayerData } from "../src/data/player-store.js";

test("crée automatiquement une base vide si le fichier manque", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "basket-data-"));
  const file = path.join(dir, "nested", "players.json");
  try {
    const data = await ensurePlayerData(file);
    assert.deepEqual(data, { version: 1, players: [] });
    assert.deepEqual(JSON.parse(await readFile(file, "utf8")), data);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("sauvegarde et recharge des joueurs validés", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "basket-data-"));
  const file = path.join(dir, "players.json");
  const players = [{ id: "p1", name: "Test", position: "SG" }];
  try {
    await savePlayerData(file, players);
    assert.deepEqual((await loadPlayerData(file)).players, players);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("signale un JSON invalide sans le remplacer", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "basket-data-"));
  const file = path.join(dir, "players.json");
  try {
    await writeFile(file, "{oops", "utf8");
    await assert.rejects(loadPlayerData(file), /JSON invalide/);
    assert.equal(await readFile(file, "utf8"), "{oops");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
