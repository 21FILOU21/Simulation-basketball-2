import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ensurePlayerData, loadPlayerData, savePlayerData } from "./src/data/player-store.js";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(ROOT, "public");
const PLAYER_FILE = path.join(ROOT, "data", "players.json");
const PORT = Number(process.env.PORT || 4173);
const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml"
};

function sendJson(response, status, value) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  response.end(JSON.stringify(value));
}

async function readRequestBody(request) {
  let body = "";
  for await (const chunk of request) {
    body += chunk;
    if (body.length > 1_000_000) throw new Error("La requête dépasse la limite de 1 Mo.");
  }
  return JSON.parse(body || "{}");
}

const server = http.createServer(async (request, response) => {
  try {
    const url = new URL(request.url, `http://${request.headers.host || "localhost"}`);

    if (url.pathname === "/api/players" && request.method === "GET") {
      sendJson(response, 200, await ensurePlayerData(PLAYER_FILE));
      return;
    }

    if (url.pathname === "/api/players" && request.method === "PUT") {
      const payload = await readRequestBody(request);
      if (!payload || !Array.isArray(payload.players)) {
        sendJson(response, 400, { error: "Le champ players doit être un tableau." });
        return;
      }
      sendJson(response, 200, await savePlayerData(PLAYER_FILE, payload.players));
      return;
    }

    if (url.pathname.startsWith("/api/")) {
      sendJson(response, 404, { error: "Route API introuvable." });
      return;
    }

    const requestedPath = url.pathname === "/" ? "/index.html" : decodeURIComponent(url.pathname);
    const filePath = path.resolve(PUBLIC_DIR, `.${requestedPath}`);
    if (filePath !== PUBLIC_DIR && !filePath.startsWith(PUBLIC_DIR + path.sep)) {
      sendJson(response, 403, { error: "Accès refusé." });
      return;
    }
    const fileInfo = await stat(filePath);
    if (!fileInfo.isFile()) {
      sendJson(response, 404, { error: "Fichier introuvable." });
      return;
    }
    response.writeHead(200, { "Content-Type": MIME_TYPES[path.extname(filePath)] || "application/octet-stream" });
    response.end(await readFile(filePath));
  } catch (error) {
    const status = error instanceof SyntaxError ? 400 : error.code === "ENOENT" ? 404 : 500;
    sendJson(response, status, { error: status === 500 ? "Une erreur interne est survenue." : error.message });
  }
});

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  server.listen(PORT, "127.0.0.1", () => {
    console.log(`Simulation-basketball disponible sur http://127.0.0.1:${PORT}`);
  });
}

export { server };
