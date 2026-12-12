// generator.js — seeded endless labyrinths for DUALITY.
// Each half is carved by a recursive backtracker with a few loops knocked
// through, then mechanics are layered on by tier. Every candidate is put
// through the joint solver: a seed ships only when the solver proves both
// souls can finish under shared inputs, and the solver's par ships with it.

import { solveLevel } from './solver.js';

export function mulberry32(seed) {
  let t = seed >>> 0;
  return function next() {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function carveMaze(rand, width, height) {
  const grid = Array.from({ length: height }, () => Array(width).fill('#'));
  const stack = [{ x: 1, y: 1 }];
  grid[1][1] = '.';
  const steps = [
    { dx: 2, dy: 0 },
    { dx: -2, dy: 0 },
    { dx: 0, dy: 2 },
    { dx: 0, dy: -2 },
  ];
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const options = steps.filter((s) => {
      const nx = current.x + s.dx;
      const ny = current.y + s.dy;
      return nx > 0 && ny > 0 && nx < width - 1 && ny < height - 1 && grid[ny][nx] === '#';
    });
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const step = options[Math.floor(rand() * options.length)];
    grid[current.y + step.dy / 2][current.x + step.dx / 2] = '.';
    grid[current.y + step.dy][current.x + step.dx] = '.';
    stack.push({ x: current.x + step.dx, y: current.y + step.dy });
  }
  // Knock a few loops through so souls can wait, circle and recover.
  const loops = Math.floor(width * height * 0.045);
  for (let i = 0; i < loops; i += 1) {
    const x = 1 + Math.floor(rand() * (width - 2));
    const y = 1 + Math.floor(rand() * (height - 2));
    if (grid[y][x] !== '#') continue;
    const horizontal = grid[y][x - 1] !== '#' && grid[y][x + 1] !== '#';
    const vertical = grid[y - 1][x] !== '#' && grid[y + 1][x] !== '#';
    if (horizontal || vertical) grid[y][x] = '.';
  }
  return grid;
}

function floorCells(grid) {
  const cells = [];
  grid.forEach((row, y) => {
    row.forEach((cell, x) => {
      if (cell !== '#') cells.push({ x, y });
    });
  });
  return cells;
}

function shortestPath(grid, from, to) {
  const key = (x, y) => `${x},${y}`;
  const parent = new Map([[key(from.x, from.y), null]]);
  const queue = [from];
  let head = 0;
  while (head < queue.length) {
    const current = queue[head];
    head += 1;
    if (current.x === to.x && current.y === to.y) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = current.x + dx;
      const ny = current.y + dy;
      if (grid[ny]?.[nx] === undefined || grid[ny][nx] === '#') continue;
      if (parent.has(key(nx, ny))) continue;
      parent.set(key(nx, ny), current);
      queue.push({ x: nx, y: ny });
    }
  }
  if (!parent.has(key(to.x, to.y))) return null;
  const path = [];
  let cursor = to;
  while (cursor) {
    path.push(cursor);
    cursor = parent.get(key(cursor.x, cursor.y));
  }
  return path.reverse();
}

function placeRandom(rand, grid, char, avoid) {
  const cells = floorCells(grid).filter(
    (c) => grid[c.y][c.x] === '.' && !avoid.some((a) => a.x === c.x && a.y === c.y),
  );
  if (cells.length === 0) return null;
  const cell = cells[Math.floor(rand() * cells.length)];
  grid[cell.y][cell.x] = char;
  return cell;
}

function toRows(grid) {
  return grid.map((row) => row.join(''));
}

function buildCandidate(seed) {
  const rand = mulberry32(seed);
  const width = 13;
  const height = 11;
  const gridA = carveMaze(rand, width, height);
  const gridB = carveMaze(rand, width, height);
  const startA = { x: 1, y: 1 };
  const exitA = { x: width - 2, y: height - 2 };
  const startB = { x: width - 2, y: 1 };
  const exitB = { x: 1, y: height - 2 };
  gridA[startA.y][startA.x] = 'S';
  gridA[exitA.y][exitA.x] = 'E';
  gridB[startB.y][startB.x] = 'S';
  gridB[exitB.y][exitB.x] = 'E';

  const tier = seed % 4;
  const level = {
    id: `endless-${seed}`,
    name: `Endless #${seed}`,
    hint: 'A fresh labyrinth, proven solvable before it reached you.',
    teaches: 'endless',
    a: toRows(gridA),
    b: toRows(gridB),
  };
  const tryLayer = (apply) => {
    const snapshotA = gridA.map((row) => [...row]);
    const snapshotB = gridB.map((row) => [...row]);
    apply();
    level.a = toRows(gridA);
    level.b = toRows(gridB);
    if (solveLevel(level).solvable) return true;
    snapshotA.forEach((row, y) => {
      gridA[y] = row;
    });
    snapshotB.forEach((row, y) => {
      gridB[y] = row;
    });
    level.a = toRows(gridA);
    level.b = toRows(gridB);
    return false;
  };

  if (tier >= 1) {
    tryLayer(() => {
      const path = shortestPath(gridB, startB, exitB);
      if (path && path.length > 4) {
        const doorCell = path[Math.floor(path.length * 0.7)];
        gridB[doorCell.y][doorCell.x] = 'D';
      }
      placeRandom(rand, gridA, 'K', [startA, exitA]);
    });
  }
  if (tier >= 2) {
    tryLayer(() => {
      placeRandom(rand, gridA, 'P', [startA, exitA]);
      placeRandom(rand, gridB, 'P', [startB, exitB]);
    });
  }
  if (tier >= 3) {
    tryLayer(() => {
      placeRandom(rand, gridA, 'X', [startA, exitA]);
      placeRandom(rand, gridB, 'X', [startB, exitB]);
      placeRandom(rand, gridA, '>', [startA, exitA]);
      placeRandom(rand, gridB, '<', [startB, exitB]);
    });
  }
  placeRandom(rand, gridA, 'o', [startA, exitA]);
  placeRandom(rand, gridA, 'o', [startA, exitA]);
  placeRandom(rand, gridB, 'o', [startB, exitB]);
  placeRandom(rand, gridB, 'o', [startB, exitB]);
  level.a = toRows(gridA);
  level.b = toRows(gridB);
  return level;
}

export function generateEndless(seed) {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const candidate = buildCandidate(seed + attempt * 7919);
    const result = solveLevel(candidate);
    if (result.solvable) {
      return { level: candidate, par: result.par, seedUsed: seed + attempt * 7919 };
    }
  }
  return null;
}
