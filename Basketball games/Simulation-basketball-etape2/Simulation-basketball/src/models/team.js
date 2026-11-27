import { LINEUP_STARTERS_COUNT, RECOMMENDED_BENCH_COUNT } from './constants.js';

/** Un joueur peut jouer s'il est actif et marqué disponible. */
export function isPlayerAvailable(player) {
  return player.status === 'active' && player.available === true;
}

/**
 * Vérifie qu'une équipe peut commencer un match.
 * @param {object} team équipe validée
 * @param {object[]} players tous les joueurs validés du fichier
 * @returns {{ready: boolean, errors: string[], warnings: string[]}}
 */
export function checkTeamLineup(team, players) {
  const errors = [];
  const warnings = [];
  const byId = new Map(players.map((p) => [p.id, p]));

  if (team.starters.length !== LINEUP_STARTERS_COUNT) {
    errors.push(
      `${team.starters.length} titulaire(s) sélectionné(s) : il en faut exactement ${LINEUP_STARTERS_COUNT}.`,
    );
  }

  for (const id of team.starters) {
    const p = byId.get(id);
    if (!p) errors.push(`Le titulaire « ${id} » n'existe pas dans les données.`);
    else if (!isPlayerAvailable(p)) errors.push(`Le titulaire « ${p.name} » n'est pas disponible.`);
  }

  const availableBench = team.bench.filter((id) => {
    const p = byId.get(id);
    return p && isPlayerAvailable(p);
  });
  if (availableBench.length < RECOMMENDED_BENCH_COUNT) {
    warnings.push(
      `Seulement ${availableBench.length} remplaçant(s) disponible(s) (au moins ${RECOMMENDED_BENCH_COUNT} recommandés).`,
    );
  }

  return { ready: errors.length === 0, errors, warnings };
}
