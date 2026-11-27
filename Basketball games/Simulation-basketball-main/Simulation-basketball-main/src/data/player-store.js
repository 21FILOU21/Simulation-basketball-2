import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { validatePlayers } from "../models/player.js";

export const EMPTY_PLAYER_DATA = Object.freeze({ version: 1, players: [] });

export async function ensurePlayerData(filePath) {
  await mkdir(path.dirname(filePath), { recursive: true });
  try {
    await readFile(filePath, "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    await writeFile(filePath, JSON.stringify(EMPTY_PLAYER_DATA, null, 2) + "\n", { flag: "wx" }).catch(async writeError => {
      if (writeError.code !== "EEXIST") throw writeError;
    });
  }
  return loadPlayerData(filePath);
}

export async function loadPlayerData(filePath) {
  let parsed;
  try {
    parsed = JSON.parse(await readFile(filePath, "utf8"));
  } catch (error) {
    if (error instanceof SyntaxError) throw new Error("Le fichier des joueurs contient un JSON invalide.", { cause: error });
    throw error;
  }
  if (!parsed || typeof parsed !== "object" || parsed.version !== 1 || !Array.isArray(parsed.players)) {
    throw new Error("Format de données incompatible : version 1 et tableau players attendus.");
  }
  const errors = validatePlayers(parsed.players);
  if (errors.length) throw new Error(`Données de joueurs invalides : ${errors.join(" ")}`);
  return parsed;
}

export async function savePlayerData(filePath, players) {
  const errors = validatePlayers(players);
  if (errors.length) throw new Error(`Données de joueurs invalides : ${errors.join(" ")}`);
  await mkdir(path.dirname(filePath), { recursive: true });
  const payload = JSON.stringify({ version: 1, players }, null, 2) + "\n";
  const temporaryPath = `${filePath}.tmp`;
  await writeFile(temporaryPath, payload, "utf8");
  await writeFile(filePath, payload, "utf8");
  const { unlink } = await import("node:fs/promises");
  await unlink(temporaryPath).catch(() => {});
  return { version: 1, players };
}
