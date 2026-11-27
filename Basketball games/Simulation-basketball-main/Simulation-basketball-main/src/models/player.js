export const PLAYER_POSITIONS = Object.freeze(["PG", "SG", "SF", "PF", "C"]);

export const ATTRIBUTE_GROUPS = Object.freeze({
  offense: ["threePoint", "midRange", "finishing", "freeThrow", "ballHandling", "passing", "shotCreation"],
  defense: ["perimeterDefense", "interiorDefense", "steal", "block", "defensiveRebound"],
  physical: ["speed", "strength", "stamina", "vertical", "decisionMaking"]
});

const ALL_ATTRIBUTES = Object.values(ATTRIBUTE_GROUPS).flat();

export function createPlayer(input) {
  const errors = validatePlayer(input);
  if (errors.length) {
    throw new TypeError(`Joueur invalide : ${errors.join(" ")}`);
  }

  const attributes = {};
  for (const key of ALL_ATTRIBUTES) {
    attributes[key] = input.attributes?.[key] ?? 50;
  }

  return {
    id: input.id.trim(),
    name: input.name.trim(),
    teamId: input.teamId?.trim() || null,
    jerseyNumber: input.jerseyNumber ?? null,
    position: input.position,
    secondaryPositions: [...(input.secondaryPositions ?? [])],
    heightCm: input.heightCm ?? null,
    weightKg: input.weightKg ?? null,
    available: input.available ?? true,
    attributes
  };
}

export function validatePlayer(input) {
  const errors = [];
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return ["Les données du joueur doivent être un objet."];
  }
  if (typeof input.id !== "string" || !input.id.trim()) errors.push("L'identifiant est obligatoire.");
  if (typeof input.name !== "string" || !input.name.trim()) errors.push("Le nom est obligatoire.");
  if (!PLAYER_POSITIONS.includes(input.position)) errors.push("Le poste principal est invalide.");
  if (input.teamId != null && typeof input.teamId !== "string") errors.push("teamId doit être une chaîne ou null.");
  if (input.jerseyNumber != null && (!Number.isInteger(input.jerseyNumber) || input.jerseyNumber < 0 || input.jerseyNumber > 99)) {
    errors.push("Le numéro de maillot doit être un entier entre 0 et 99.");
  }
  if (input.secondaryPositions != null && (!Array.isArray(input.secondaryPositions) || input.secondaryPositions.some(p => !PLAYER_POSITIONS.includes(p)))) {
    errors.push("Les postes secondaires sont invalides.");
  }
  if (input.attributes != null && (typeof input.attributes !== "object" || Array.isArray(input.attributes))) {
    errors.push("Les attributs doivent être un objet.");
  } else if (input.attributes) {
    for (const [key, value] of Object.entries(input.attributes)) {
      if (!ALL_ATTRIBUTES.includes(key)) errors.push(`Attribut inconnu : ${key}.`);
      else if (!Number.isFinite(value) || value < 0 || value > 100) errors.push(`L'attribut ${key} doit être compris entre 0 et 100.`);
    }
  }
  if (input.heightCm != null && (!Number.isFinite(input.heightCm) || input.heightCm <= 0)) errors.push("La taille doit être positive.");
  if (input.weightKg != null && (!Number.isFinite(input.weightKg) || input.weightKg <= 0)) errors.push("Le poids doit être positif.");
  if (input.available != null && typeof input.available !== "boolean") errors.push("available doit être un booléen.");
  return errors;
}

export function validatePlayers(players) {
  if (!Array.isArray(players)) return ["La liste des joueurs doit être un tableau."];
  const errors = [];
  const ids = new Set();
  players.forEach((player, index) => {
    const playerErrors = validatePlayer(player);
    for (const error of playerErrors) errors.push(`Joueur #${index + 1} : ${error}`);
    if (player && typeof player.id === "string" && player.id.trim()) {
      if (ids.has(player.id.trim())) errors.push(`Identifiant de joueur dupliqué : ${player.id.trim()}.`);
      ids.add(player.id.trim());
    }
  });
  return errors;
}
