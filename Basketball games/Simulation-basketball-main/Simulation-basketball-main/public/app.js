const statusElement = document.querySelector("#data-status");
const countElement = document.querySelector("#player-count");
const emptyElement = document.querySelector("#empty-state");
const listElement = document.querySelector("#player-list");
const formElement = document.querySelector("#player-form");
let players = [];

function showStatus(message, isError = false) {
  statusElement.textContent = message;
  statusElement.style.color = isError ? "#ff9c9c" : "";
}

function renderPlayers() {
  countElement.textContent = `${players.length} joueur${players.length === 1 ? "" : "s"}`;
  emptyElement.hidden = players.length > 0;
  listElement.replaceChildren();
  for (const player of players) {
    const item = document.createElement("li");
    const name = document.createElement("strong");
    name.textContent = player.name;
    const details = document.createElement("small");
    details.textContent = `${player.position} · ${player.id}`;
    item.append(name, details);
    listElement.append(item);
  }
}

async function requestJson(url, options) {
  const response = await fetch(url, options);
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || "La requête a échoué.");
  return payload;
}

async function loadPlayers() {
  try {
    const payload = await requestJson("/api/players");
    players = payload.players;
    renderPlayers();
    showStatus("Données locales chargées depuis data/players.json.");
  } catch (error) {
    showStatus(error.message, true);
  }
}

formElement.addEventListener("submit", async event => {
  event.preventDefault();
  const formData = new FormData(formElement);
  const jerseyValue = formData.get("jerseyNumber");
  const player = {
    id: String(formData.get("id")).trim(),
    name: String(formData.get("name")).trim(),
    position: String(formData.get("position")),
    jerseyNumber: jerseyValue === "" ? null : Number(jerseyValue),
    teamId: null
  };
  if (players.some(existing => existing.id === player.id)) {
    showStatus("Cet identifiant existe déjà. Choisissez-en un autre.", true);
    return;
  }
  try {
    const payload = await requestJson("/api/players", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ players: [...players, player] })
    });
    players = payload.players;
    renderPlayers();
    formElement.reset();
    showStatus("Joueur ajouté et sauvegardé localement.");
  } catch (error) {
    showStatus(error.message, true);
  }
});

loadPlayers();
