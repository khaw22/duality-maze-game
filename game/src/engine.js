// engine.js — DUALITY game state and move rules.
// Pure logic, no DOM: the solver, the generator, the tests and the live
// game all drive the same stepCore() so a rule can never drift between them.

import { DIRECTIONS, ONE_WAY, SCORING, TILES } from './config.js';

export function parseLevel(level) {
  const parseHalf = (rows) => {
    let start = null;
    let exit = null;
    const shards = [];
    rows.forEach((row, y) => {
      [...row].forEach((cell, x) => {
        if (cell === TILES.START) start = { x, y };
        if (cell === TILES.EXIT) exit = { x, y };
        if (cell === TILES.SHARD) shards.push({ x, y });
      });
    });
    return { rows, start, exit, shards, width: rows[0].length, height: rows.length };
  };
  const a = parseHalf(level.a);
  const b = parseHalf(level.b);
  return {
    id: level.id,
    name: level.name,
    hint: level.hint,
    teaches: level.teaches,
    a,
    b,
    width: a.width,
    height: a.height,
    shardTotal: a.shards.length + b.shards.length,
  };
}

export function cellAt(half, x, y) {
  if (y < 0 || y >= half.rows.length) return TILES.WALL;
  const row = half.rows[y];
  if (x < 0 || x >= row.length) return TILES.WALL;
  return row[x];
}

// Phase walls are solid while floor(moveCount / 2) is even — two counted
// moves solid, two counted moves open, repeating.
export function phaseSolid(moveCount) {
  return Math.floor(moveCount / 2) % 2 === 0;
}

export function canEnter(half, x, y, dirName, hasKey, moveCount) {
  const cell = cellAt(half, x, y);
  if (cell === TILES.WALL) return false;
  if (cell === TILES.DOOR && !hasKey) return false;
  if (cell === TILES.PHASE && phaseSolid(moveCount)) return false;
  const gate = ONE_WAY[cell];
  if (gate) {
    const dir = DIRECTIONS[dirName];
    if (gate.dx !== dir.dx || gate.dy !== dir.dy) return false;
  }
  return true;
}

// A portal destination is judged without a travel direction: the soul
// materialises there, so one-way gates accept it, but walls, locked doors
// and solid phase walls refuse it.
function canMaterialise(half, x, y, hasKey, moveCount) {
  const cell = cellAt(half, x, y);
  if (cell === TILES.WALL) return false;
  if (cell === TILES.DOOR && !hasKey) return false;
  if (cell === TILES.PHASE && phaseSolid(moveCount)) return false;
  return true;
}

export function initialCoreState(parsed) {
  return {
    ax: parsed.a.start.x,
    ay: parsed.a.start.y,
    bx: parsed.b.start.x,
    by: parsed.b.start.y,
    hasKey: false,
    aDone: false,
    bDone: false,
    moves: 0,
  };
}

// One shared input. Returns the next core state, or null when neither soul
// can move (a bump that costs nothing). Parked souls stay parked; a soul
// that reaches its exit parks there. Stepping on a portal swaps the two
// souls' coordinates across the halves when both landing cells accept them.
export function stepCore(parsed, state, dirName) {
  const dir = DIRECTIONS[dirName];
  let ax = state.ax;
  let ay = state.ay;
  let bx = state.bx;
  let by = state.by;
  if (!state.aDone) {
    const nx = ax + dir.dx;
    const ny = ay + dir.dy;
    if (canEnter(parsed.a, nx, ny, dirName, state.hasKey, state.moves)) {
      ax = nx;
      ay = ny;
    }
  }
  if (!state.bDone) {
    const nx = bx + dir.dx;
    const ny = by + dir.dy;
    if (canEnter(parsed.b, nx, ny, dirName, state.hasKey, state.moves)) {
      bx = nx;
      by = ny;
    }
  }
  if (ax === state.ax && ay === state.ay && bx === state.bx && by === state.by) {
    return null;
  }
  const moves = state.moves + 1;
  let hasKey = state.hasKey;
  if (cellAt(parsed.a, ax, ay) === TILES.KEY) hasKey = true;
  if (cellAt(parsed.b, bx, by) === TILES.KEY) hasKey = true;

  let swapped = false;
  const aOnPortal = cellAt(parsed.a, ax, ay) === TILES.PORTAL;
  const bOnPortal = cellAt(parsed.b, bx, by) === TILES.PORTAL;
  if ((aOnPortal || bOnPortal) && !state.aDone && !state.bDone) {
    const aLands = canMaterialise(parsed.a, bx, by, hasKey, moves);
    const bLands = canMaterialise(parsed.b, ax, ay, hasKey, moves);
    if (aLands && bLands) {
      const keepX = ax;
      const keepY = ay;
      ax = bx;
      ay = by;
      bx = keepX;
      by = keepY;
      swapped = true;
      if (cellAt(parsed.a, ax, ay) === TILES.KEY) hasKey = true;
      if (cellAt(parsed.b, bx, by) === TILES.KEY) hasKey = true;
    }
  }

  const aDone = state.aDone || cellAt(parsed.a, ax, ay) === TILES.EXIT;
  const bDone = state.bDone || cellAt(parsed.b, bx, by) === TILES.EXIT;
  return { ax, ay, bx, by, hasKey, aDone, bDone, moves, swapped };
}

function revealAround(half, explored, x, y) {
  const r = SCORING.revealRadius;
  for (let dy = -r; dy <= r; dy += 1) {
    for (let dx = -r; dx <= r; dx += 1) {
      if (Math.abs(dx) + Math.abs(dy) > r) continue;
      const cx = x + dx;
      const cy = y + dy;
      if (cx < 0 || cy < 0 || cx >= half.width || cy >= half.height) continue;
      explored.add(`${cx},${cy}`);
    }
  }
}

function floorCellCount(half) {
  let count = 0;
  for (const row of half.rows) {
    for (const cell of row) {
      if (cell !== TILES.WALL) count += 1;
    }
  }
  return count;
}

export class DualityGame {
  constructor(level) {
    this.parsed = parseLevel(level);
    this.core = initialCoreState(this.parsed);
    this.history = [];
    this.shardsTaken = new Set();
    this.exploredA = new Set();
    this.exploredB = new Set();
    this.totalFloorCells = floorCellCount(this.parsed.a) + floorCellCount(this.parsed.b);
    this.collectShards();
    this.reveal();
  }

  get won() {
    return this.core.aDone && this.core.bDone;
  }

  get moves() {
    return this.core.moves;
  }

  shardKey(halfName, x, y) {
    return `${halfName}:${x},${y}`;
  }

  collectShards() {
    const { ax, ay, bx, by } = this.core;
    if (cellAt(this.parsed.a, ax, ay) === TILES.SHARD) {
      this.shardsTaken.add(this.shardKey('a', ax, ay));
    }
    if (cellAt(this.parsed.b, bx, by) === TILES.SHARD) {
      this.shardsTaken.add(this.shardKey('b', bx, by));
    }
  }

  reveal() {
    revealAround(this.parsed.a, this.exploredA, this.core.ax, this.core.ay);
    revealAround(this.parsed.b, this.exploredB, this.core.bx, this.core.by);
  }

  exploredPercent() {
    let lit = 0;
    const countLit = (half, explored) => {
      for (const key of explored) {
        const [x, y] = key.split(',').map(Number);
        if (cellAt(half, x, y) !== TILES.WALL) lit += 1;
      }
    };
    countLit(this.parsed.a, this.exploredA);
    countLit(this.parsed.b, this.exploredB);
    if (this.totalFloorCells === 0) return 100;
    return Math.round((lit / this.totalFloorCells) * 100);
  }

  snapshot() {
    return {
      core: { ...this.core },
      shardsTaken: new Set(this.shardsTaken),
    };
  }

  // Applies one input. Returns an event record for sound and effects:
  // { moved, bumped, keyPicked, swapped, aParked, bParked, shardPicked, won }
  move(dirName) {
    const events = {
      moved: false,
      bumped: false,
      keyPicked: false,
      swapped: false,
      aParked: false,
      bParked: false,
      shardPicked: false,
      won: false,
    };
    if (this.won) return events;
    const next = stepCore(this.parsed, this.core, dirName);
    if (!next) {
      events.bumped = true;
      return events;
    }
    this.history.push(this.snapshot());
    const before = this.core;
    const shardsBefore = this.shardsTaken.size;
    this.core = next;
    this.collectShards();
    this.reveal();
    events.moved = true;
    events.keyPicked = !before.hasKey && next.hasKey;
    events.swapped = Boolean(next.swapped);
    events.aParked = !before.aDone && next.aDone;
    events.bParked = !before.bDone && next.bDone;
    events.shardPicked = this.shardsTaken.size > shardsBefore;
    events.won = this.won;
    return events;
  }

  // Undo restores the previous souls/key/shards but costs penalty moves, so
  // a wrong turn is never free. The explored map stays lit — you remember
  // the corridors you have seen.
  undo() {
    const previous = this.history.pop();
    if (!previous) return false;
    this.core = { ...previous.core, moves: previous.core.moves + SCORING.undoPenaltyMoves };
    this.shardsTaken = previous.shardsTaken;
    return true;
  }

  restart() {
    this.core = initialCoreState(this.parsed);
    this.history = [];
    this.shardsTaken = new Set();
    this.exploredA = new Set();
    this.exploredB = new Set();
    this.collectShards();
    this.reveal();
  }
}
