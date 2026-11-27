/**
 * Constantes du modèle de données.
 *
 * Échelle des attributs : entiers ou décimaux de 0 à 100. Un attribut de 90 est
 * nettement supérieur à 60 mais ne représente PAS une probabilité de réussite
 * directe : le moteur (étape 4+) convertira ces valeurs en probabilités.
 *
 * Écarts par rapport à la liste du cahier des charges :
 * - `offensiveRebound` ajouté : le cahier ne prévoit que le rebond défensif, or
 *   les rebonds offensifs sont une action à intégrer (section 8).
 * - `dribbling` du cahier = `ballHandling` (contrôle du ballon) ;
 *   "défense individuelle" = `onBallDefense`, "défense collective" = `teamDefense`.
 *
 * Aucun attribut n'est encore consommé par un moteur (il n'existe pas). Chacun
 * devra avoir un usage identifiable dès l'étape 4 ; sinon il sera retiré.
 */

export const FORMAT_VERSION = 1;

export const POSITIONS = Object.freeze(['PG', 'SG', 'SF', 'PF', 'C']);

export const DOMINANT_HANDS = Object.freeze(['right', 'left', 'ambidextrous']);

export const PLAYER_STATUSES = Object.freeze(['active', 'inactive', 'injured']);

export const ATTRIBUTE_MIN = 0;
export const ATTRIBUTE_MAX = 100;

/** Groupes d'attributs : clé technique -> libellé français. */
export const ATTRIBUTE_GROUPS = Object.freeze({
  offense: {
    label: 'Attributs offensifs',
    attributes: {
      threePointShooting: 'Tir à trois points',
      midRangeShooting: 'Tir à mi-distance',
      closeShooting: 'Finition près du panier',
      layup: 'Layup',
      dunk: 'Dunk',
      freeThrow: 'Lancers francs',
      ballHandling: 'Contrôle du ballon',
      passing: 'Passes',
      courtVision: 'Vision du jeu',
      shotCreation: 'Création de tirs',
      offBallMovement: 'Jeu sans ballon',
      drivingAbility: 'Attaque du panier',
      ballSecurity: 'Protection du ballon (éviter les pertes)',
      offensiveRebound: 'Rebond offensif',
    },
  },
  defense: {
    label: 'Attributs défensifs',
    attributes: {
      perimeterDefense: 'Défense extérieure',
      interiorDefense: 'Défense intérieure',
      shotContest: 'Contestation des tirs',
      steal: 'Interceptions',
      block: 'Contres',
      onBallDefense: 'Défense individuelle',
      teamDefense: 'Défense collective',
      defensiveRebound: 'Rebond défensif',
      defensiveDiscipline: 'Discipline défensive',
    },
  },
  physical: {
    label: 'Attributs physiques',
    attributes: {
      speed: 'Vitesse',
      acceleration: 'Accélération',
      agility: 'Agilité',
      strength: 'Force',
      stamina: 'Endurance',
      verticalLeap: 'Détente verticale',
    },
  },
  mental: {
    label: 'Attributs mentaux',
    attributes: {
      basketballIQ: 'Intelligence de jeu',
      decisionMaking: 'Prise de décision',
      consistency: 'Régularité',
      clutch: 'Résistance à la pression',
    },
  },
});

/** Liste plate de toutes les clés d'attributs. */
export const ATTRIBUTE_KEYS = Object.freeze(
  Object.values(ATTRIBUTE_GROUPS).flatMap((g) => Object.keys(g.attributes)),
);

// --- Équipes -----------------------------------------------------------------

export const LINEUP_STARTERS_COUNT = 5;
/** Minimum de remplaçants disponibles recommandé (avertissement, non bloquant). */
export const RECOMMENDED_BENCH_COUNT = 3;

/**
 * Valeurs de tactique acceptées. Elles sont seulement STOCKÉES à l'étape 1 :
 * aucun moteur ne les utilise encore.
 */
export const OFFENSE_STRATEGIES = Object.freeze(['balanced', 'fast-pace', 'inside', 'perimeter']);
export const DEFENSE_STRATEGIES = Object.freeze(['man-to-man', 'zone', 'pressure']);
export const ROTATION_PREFERENCES = Object.freeze(['balanced', 'short-bench', 'deep-bench']);
