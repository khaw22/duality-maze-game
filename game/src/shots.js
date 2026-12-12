// shots.js — deterministic screenshot scenes for DUALITY.
// Opening the game with ?shot=cover|key|finale|win replays a fixed prefix
// of the solver's own solution path, so every screenshot is a real render
// of the game's code in a genuine mid-solve state: souls mid-labyrinth,
// trails drawn, the explored map half lit, HUD counting.

import { DualityGame } from './engine.js';
import { LEVELS } from './levels.js';
import { solveLevel } from './solver.js';

function prefixKeepingBothSeeking(level, path, fraction) {
  let count = Math.max(1, Math.floor(path.length * fraction));
  const game = new DualityGame(level);
  const states = [];
  for (const dir of path) {
    game.move(dir);
    states.push({ aDone: game.core.aDone, bDone: game.core.bDone });
  }
  while (count > 1 && (states[count - 1].aDone || states[count - 1].bDone)) {
    count -= 1;
  }
  return path.slice(0, count);
}

function prefixAfterKey(level, path, extra) {
  const game = new DualityGame(level);
  let keyAt = -1;
  path.forEach((dir, i) => {
    game.move(dir);
    if (keyAt < 0 && game.core.hasKey) keyAt = i;
  });
  const count = Math.min(path.length - 1, (keyAt < 0 ? Math.floor(path.length / 2) : keyAt) + 1 + extra);
  return path.slice(0, Math.max(1, count));
}

export function buildShot(name) {
  if (name === 'cover') {
    const levelIndex = 3; // One Way Down — gates, trails, half-lit map.
    const level = LEVELS[levelIndex];
    const { path } = solveLevel(level);
    return {
      levelIndex,
      moves: prefixKeepingBothSeeking(level, path, 0.62),
      clockMs: 47300,
      frozenNow: 4200,
      showWin: false,
    };
  }
  if (name === 'key') {
    const levelIndex = 5; // Key and Portal — key taken, doors and portal live.
    const level = LEVELS[levelIndex];
    const { path } = solveLevel(level);
    return {
      levelIndex,
      moves: prefixAfterKey(level, path, 9),
      clockMs: 38100,
      frozenNow: 4200,
      showWin: false,
    };
  }
  if (name === 'finale') {
    const levelIndex = 7; // Duality — every mechanic on screen at once.
    const level = LEVELS[levelIndex];
    const { path } = solveLevel(level);
    return {
      levelIndex,
      moves: prefixKeepingBothSeeking(level, path, 0.55),
      clockMs: 66400,
      frozenNow: 4200,
      showWin: false,
    };
  }
  if (name === 'win') {
    const levelIndex = 7;
    const level = LEVELS[levelIndex];
    const { path } = solveLevel(level);
    return {
      levelIndex,
      moves: path,
      clockMs: 83400,
      frozenNow: 4200,
      showWin: true,
    };
  }
  return null;
}
