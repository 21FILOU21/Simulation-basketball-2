import { FORMAT_VERSION } from './constants.js';

/**
 * Structure racine du fichier de données.
 * Vide mais valide : aucun joueur réel ni donnée NBA n'est inventé.
 */
export function createDefaultLeague(now = new Date()) {
  return {
    formatVersion: FORMAT_VERSION,
    meta: {
      createdAt: now.toISOString(),
      description: 'Données Simulation-basketball (fichier créé automatiquement, vide).',
    },
    players: [],
    teams: [],
  };
}
