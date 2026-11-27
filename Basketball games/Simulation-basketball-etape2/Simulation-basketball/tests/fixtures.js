import { ATTRIBUTE_KEYS } from '../src/models/constants.js';

/** Joueur fictif de test (jamais présenté comme un vrai joueur NBA). */
export function makePlayer(id, overrides = {}) {
  return {
    id,
    name: `Joueur Test ${id}`,
    teamId: null,
    jerseyNumber: 7,
    primaryPosition: 'PG',
    secondaryPositions: ['SG'],
    heightCm: 190,
    weightKg: 85,
    dominantHand: 'right',
    status: 'active',
    available: true,
    isFictional: true,
    attributes: Object.fromEntries(ATTRIBUTE_KEYS.map((k) => [k, 60])),
    ...overrides,
  };
}

export function makeTeam(id, playerIds, overrides = {}) {
  return {
    id,
    name: `Équipe Test ${id}`,
    playerIds,
    starters: playerIds.slice(0, 5),
    bench: playerIds.slice(5),
    offenseStrategy: 'balanced',
    defenseStrategy: 'man-to-man',
    rotationPreference: 'balanced',
    ...overrides,
  };
}

export function makeLeague(overrides = {}) {
  return { formatVersion: 1, meta: {}, players: [], teams: [], ...overrides };
}
