// config.js — shared constants for DUALITY: palette, timing, scoring, tiles.

export const PALETTE = {
  background: '#0a0e1a',
  panel: '#0e1526',
  floorExplored: '#1b2a4a',
  floorExploredEdge: '#2c4470',
  floorHidden: '#0c1220',
  wallExplored: '#33477a',
  wallExploredTop: '#4a67a3',
  wallHidden: '#151f36',
  soulCyan: '#22d3ee',
  soulMagenta: '#f472b6',
  exitGold: '#fbbf24',
  exitGreen: '#34d399',
  keyGold: '#fde68a',
  portalViolet: '#a78bfa',
  phaseRose: '#fb7185',
  shardIce: '#a5f3fc',
  ink: '#e5ecf9',
  inkDim: '#8fa3c8',
};

export const TIMING = {
  moveTweenMs: 110,
  bumpShakeMs: 140,
  rippleMs: 900,
};

export const SCORING = {
  undoPenaltyMoves: 3,
  twoStarFactor: 1.4,
  revealRadius: 2,
};

// Tile legend used by every level map string.
// '#' wall, '.' floor, 'S' soul start, 'E' exit, 'K' shared key,
// 'D' locked door, 'P' portal, 'o' echo shard, 'X' phase wall,
// '>' '<' '^' 'v' one-way gates (enter only along the arrow).
export const TILES = {
  WALL: '#',
  FLOOR: '.',
  START: 'S',
  EXIT: 'E',
  KEY: 'K',
  DOOR: 'D',
  PORTAL: 'P',
  SHARD: 'o',
  PHASE: 'X',
};

export const ONE_WAY = {
  '>': { dx: 1, dy: 0 },
  '<': { dx: -1, dy: 0 },
  '^': { dx: 0, dy: -1 },
  v: { dx: 0, dy: 1 },
};

export const DIRECTIONS = {
  up: { dx: 0, dy: -1 },
  down: { dx: 0, dy: 1 },
  left: { dx: -1, dy: 0 },
  right: { dx: 1, dy: 0 },
};

export function starsForMoves(moves, par) {
  if (par <= 0) return 1;
  if (moves <= par) return 3;
  if (moves <= Math.ceil(par * SCORING.twoStarFactor)) return 2;
  return 1;
}

export function formatClock(ms) {
  const totalTenths = Math.floor(ms / 100);
  const minutes = Math.floor(totalTenths / 600);
  const seconds = Math.floor((totalTenths % 600) / 10);
  const tenths = totalTenths % 10;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  return `${mm}:${ss}.${tenths}`;
}
