// solver.js — joint-state breadth-first solver for DUALITY.
// The search state is (aPos, bPos, hasKey, aDone, bDone, moves mod 4):
// phase walls depend on the move counter's beat, so the beat is part of
// the state. BFS over that space proves a level solvable and yields the
// par — the fewest shared inputs that park both souls.

import { initialCoreState, parseLevel, stepCore } from './engine.js';

const DIR_NAMES = ['up', 'down', 'left', 'right'];

function stateKey(s) {
  return [
    s.ax,
    s.ay,
    s.bx,
    s.by,
    s.hasKey ? 1 : 0,
    s.aDone ? 1 : 0,
    s.bDone ? 1 : 0,
    s.moves % 4,
  ].join(',');
}

export function solveLevel(level, maxStates = 900000) {
  const parsed = parseLevel(level);
  const start = initialCoreState(parsed);
  const startKey = stateKey(start);
  const parent = new Map([[startKey, null]]);
  const via = new Map();
  const queue = [start];
  let head = 0;
  let goalKey = null;
  while (head < queue.length) {
    const current = queue[head];
    head += 1;
    if (current.aDone && current.bDone) {
      goalKey = stateKey(current);
      break;
    }
    if (parent.size > maxStates) break;
    const currentKey = stateKey(current);
    for (const dirName of DIR_NAMES) {
      const next = stepCore(parsed, current, dirName);
      if (!next) continue;
      const key = stateKey(next);
      if (parent.has(key)) continue;
      parent.set(key, currentKey);
      via.set(key, dirName);
      queue.push(next);
    }
  }
  if (!goalKey) return { solvable: false, par: null, path: null, states: parent.size };
  const path = [];
  let cursor = goalKey;
  while (cursor && cursor !== startKey) {
    path.push(via.get(cursor));
    cursor = parent.get(cursor);
  }
  path.reverse();
  return { solvable: true, par: path.length, path, states: parent.size };
}

export function parForLevel(level) {
  const result = solveLevel(level);
  return result.solvable ? result.par : null;
}
