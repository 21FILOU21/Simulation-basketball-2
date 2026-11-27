export function validateTeam(team, players = []) {
  const errors = [];
  if (!team || typeof team !== "object" || Array.isArray(team)) return ["Les données de l'équipe doivent être un objet."];
  if (typeof team.id !== "string" || !team.id.trim()) errors.push("L'identifiant de l'équipe est obligatoire.");
  if (typeof team.name !== "string" || !team.name.trim()) errors.push("Le nom de l'équipe est obligatoire.");
  if (!Array.isArray(team.playerIds)) errors.push("playerIds doit être un tableau.");
  else {
    if (new Set(team.playerIds).size !== team.playerIds.length) errors.push("Un joueur ne peut pas être ajouté plusieurs fois à la même équipe.");
    const knownIds = new Set(players.map(player => player.id));
    for (const id of team.playerIds) if (!knownIds.has(id)) errors.push(`Joueur introuvable : ${id}.`);
  }
  return errors;
}

export function createTeam(input, players = []) {
  const errors = validateTeam(input, players);
  if (errors.length) throw new TypeError(`Équipe invalide : ${errors.join(" ")}`);
  return {
    id: input.id.trim(),
    name: input.name.trim(),
    playerIds: [...input.playerIds],
    starters: [...(input.starters ?? [])],
    bench: [...(input.bench ?? [])],
    offenseStrategy: input.offenseStrategy ?? "balanced",
    defenseStrategy: input.defenseStrategy ?? "man-to-man"
  };
}
