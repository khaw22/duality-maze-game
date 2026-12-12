// main.js — DUALITY boot, game loop and HUD.
// Owns the live DualityGame, tweens soul movement between grid steps,
// keeps the timer/moves/par/shards/explored HUD honest, wires input and
// sound, stores star progress, and applies deterministic ?shot= scenes.

import { SoundFX } from './audio.js';
import { PALETTE, TIMING, formatClock, starsForMoves } from './config.js';
import { DualityGame, phaseSolid } from './engine.js';
import { generateEndless } from './generator.js';
import { bindDpad, bindKeyboard, bindSwipe } from './input.js';
import { LEVELS } from './levels.js';
import { MazeRenderer } from './render.js';
import { buildShot } from './shots.js';
import { solveLevel } from './solver.js';

const canvas = document.getElementById('game');
const renderer = new MazeRenderer(canvas);
const sound = new SoundFX();

const el = (id) => document.getElementById(id);
const hud = {
  level: el('hud-level'),
  time: el('hud-time'),
  moves: el('hud-moves'),
  par: el('hud-par'),
  shards: el('hud-shards'),
  explored: el('hud-explored'),
  key: el('hud-key'),
  phase: el('hud-phase'),
  stars: el('hud-stars'),
  hint: el('level-hint'),
  select: el('level-select'),
  overlay: el('win-overlay'),
  winStars: el('win-stars'),
  winStats: el('win-stats'),
  soundButton: el('btn-sound'),
};

const parCache = new Map();
function parFor(level) {
  if (!parCache.has(level.id)) {
    const result = solveLevel(level);
    parCache.set(level.id, result.solvable ? result.par : 0);
  }
  return parCache.get(level.id);
}

function loadProgress() {
  try {
    return JSON.parse(window.localStorage.getItem('duality-progress-v1') || '{}');
  } catch {
    return {};
  }
}

function saveProgress(progress) {
  try {
    window.localStorage.setItem('duality-progress-v1', JSON.stringify(progress));
  } catch {
    // Progress is a nicety; the game plays the same without storage.
  }
}

const state = {
  levelIndex: 0,
  level: LEVELS[0],
  game: null,
  par: 0,
  displayA: { x: 0, y: 0 },
  displayB: { x: 0, y: 0 },
  tween: null,
  queuedDir: null,
  startedAt: null,
  frozenClockMs: null,
  frozenNow: null,
  endlessSeed: 20261212,
  progress: loadProgress(),
  lastTrailAt: 0,
};

function corePositions() {
  const c = state.game.core;
  return { a: { x: c.ax, y: c.ay }, b: { x: c.bx, y: c.by } };
}

function syncDisplayToCore() {
  const pos = corePositions();
  state.displayA = { ...pos.a };
  state.displayB = { ...pos.b };
  state.tween = null;
  renderer.trailA = [];
  renderer.trailB = [];
}

function trailPoint(halfName, display) {
  const lay = renderer.layout(state.game.parsed);
  const panel = halfName === 'a' ? lay.a : lay.b;
  return renderer.cellCenter(panel, lay.cell, display.x, display.y);
}

function levelHasPhase(level) {
  return level.a.some((row) => row.includes('X')) || level.b.some((row) => row.includes('X'));
}

function refreshLevelSelect() {
  hud.select.innerHTML = '';
  LEVELS.forEach((level, i) => {
    const option = document.createElement('option');
    const stars = state.progress[level.id] || 0;
    option.value = String(i);
    option.textContent = stars > 0 ? `${level.name}  ${'★'.repeat(stars)}` : level.name;
    hud.select.appendChild(option);
  });
  hud.select.value = String(state.levelIndex);
}

function loadLevel(index) {
  state.levelIndex = index;
  state.level = LEVELS[index];
  state.game = new DualityGame(state.level);
  state.par = parFor(state.level);
  state.startedAt = null;
  state.queuedDir = null;
  syncDisplayToCore();
  hud.overlay.classList.add('hidden');
  hud.hint.textContent = state.level.hint;
  refreshLevelSelect();
  updateHud(0);
}

function loadEndless() {
  state.endlessSeed += 1;
  const generated = generateEndless(state.endlessSeed * 2654435761 % 2147483647);
  if (!generated) return;
  state.level = generated.level;
  state.game = new DualityGame(state.level);
  state.par = generated.par;
  state.startedAt = null;
  state.queuedDir = null;
  syncDisplayToCore();
  hud.overlay.classList.add('hidden');
  hud.hint.textContent = `${state.level.name} · par ${state.par} · ${state.level.hint}`;
  updateHud(0);
}

function elapsedMs(now) {
  if (state.frozenClockMs !== null) return state.frozenClockMs;
  if (state.startedAt === null) return 0;
  return now - state.startedAt;
}

function updateHud(now) {
  const game = state.game;
  hud.level.textContent = state.level.name;
  hud.time.textContent = formatClock(elapsedMs(now));
  hud.moves.textContent = String(game.moves);
  hud.par.textContent = String(state.par);
  hud.shards.textContent = `${game.shardsTaken.size}/${game.parsed.shardTotal}`;
  hud.explored.textContent = `${game.exploredPercent()}%`;
  hud.key.classList.toggle('hidden', !game.core.hasKey);
  if (levelHasPhase(state.level)) {
    const beat = game.moves % 4;
    const dots = '●'.repeat(beat + 1) + '○'.repeat(3 - beat);
    hud.phase.textContent = `PHASE ${phaseSolid(game.moves) ? 'SOLID' : 'OPEN'} ${dots}`;
    hud.phase.classList.remove('hidden');
  } else {
    hud.phase.classList.add('hidden');
  }
  const stars = starsForMoves(game.moves, state.par);
  hud.stars.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
}

function burstAt(halfName, gx, gy, color, count) {
  const lay = renderer.layout(state.game.parsed);
  const panel = halfName === 'a' ? lay.a : lay.b;
  renderer.burst(panel, lay.cell, gx, gy, color, count);
}

function showWin(now) {
  const game = state.game;
  const stars = starsForMoves(game.moves, state.par);
  if (!state.level.id.startsWith('endless')) {
    const previous = state.progress[state.level.id] || 0;
    if (stars > previous) {
      state.progress[state.level.id] = stars;
      saveProgress(state.progress);
      refreshLevelSelect();
    }
  }
  hud.winStars.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
  hud.winStats.innerHTML = '';
  const rows = [
    ['Time', formatClock(elapsedMs(now))],
    ['Moves', `${game.moves} · par ${state.par}`],
    ['Echo shards', `${game.shardsTaken.size}/${game.parsed.shardTotal}`],
    ['Map explored', `${game.exploredPercent()}%`],
    ['Undos cost', '+3 moves each — wrong turns are never free'],
  ];
  for (const [label, value] of rows) {
    const dt = document.createElement('dt');
    dt.textContent = label;
    const dd = document.createElement('dd');
    dd.textContent = value;
    hud.winStats.appendChild(dt);
    hud.winStats.appendChild(dd);
  }
  hud.overlay.classList.remove('hidden');
}

function applyMove(dirName, now) {
  const game = state.game;
  if (!game || game.won) return;
  if (state.tween) {
    state.queuedDir = dirName;
    return;
  }
  if (state.startedAt === null && state.frozenClockMs === null) state.startedAt = now;
  const before = corePositions();
  const beforeKey = game.core.hasKey;
  const events = game.move(dirName);
  if (events.bumped) {
    renderer.noteBump(now);
    sound.bump();
    return;
  }
  if (!events.moved) return;
  const after = corePositions();
  state.tween = {
    fromA: { ...state.displayA },
    fromB: { ...state.displayB },
    toA: after.a,
    toB: after.b,
    start: now,
  };
  sound.moveBlip({
    a: before.a.x !== after.a.x || before.a.y !== after.a.y,
    b: before.b.x !== after.b.x || before.b.y !== after.b.y,
  });
  if (events.keyPicked) {
    sound.keyChime();
    burstAt('a', after.a.x, after.a.y, PALETTE.keyGold, 14);
    burstAt('b', after.b.x, after.b.y, PALETTE.keyGold, 14);
  } else if (!beforeKey && game.core.hasKey) {
    sound.keyChime();
  }
  if (events.swapped) {
    sound.portalSweep();
    burstAt('a', after.a.x, after.a.y, PALETTE.portalViolet, 16);
    burstAt('b', after.b.x, after.b.y, PALETTE.portalViolet, 16);
  }
  if (events.shardPicked) sound.shardSparkle();
  if (events.aParked) {
    sound.parkBell();
    burstAt('a', after.a.x, after.a.y, PALETTE.soulCyan, 22);
  }
  if (events.bParked) {
    sound.parkBell();
    burstAt('b', after.b.x, after.b.y, PALETTE.soulMagenta, 22);
  }
  if (events.won) {
    sound.clearArpeggio();
    renderer.noteWin(now);
    burstAt('a', after.a.x, after.a.y, PALETTE.exitGold, 26);
    burstAt('b', after.b.x, after.b.y, PALETTE.exitGold, 26);
    window.setTimeout(() => showWin(performance.now()), 650);
  }
  updateHud(now);
}

function stepTween(now) {
  if (!state.tween) return;
  const t = Math.min(1, (now - state.tween.start) / TIMING.moveTweenMs);
  const ease = 1 - (1 - t) * (1 - t);
  const mix = (from, to) => ({ x: from.x + (to.x - from.x) * ease, y: from.y + (to.y - from.y) * ease });
  state.displayA = mix(state.tween.fromA, state.tween.toA);
  state.displayB = mix(state.tween.fromB, state.tween.toB);
  if (t >= 1) {
    state.tween = null;
    if (state.queuedDir) {
      const dir = state.queuedDir;
      state.queuedDir = null;
      applyMove(dir, now);
    }
  }
}

function frame(nowArg) {
  const now = state.frozenNow !== null ? state.frozenNow : nowArg;
  stepTween(now);
  if (now - state.lastTrailAt > 28) {
    state.lastTrailAt = now;
    renderer.pushTrail(renderer.trailA, trailPoint('a', state.displayA));
    renderer.pushTrail(renderer.trailB, trailPoint('b', state.displayB));
  }
  renderer.draw(state.game, { now, displayA: state.displayA, displayB: state.displayB });
  updateHud(now);
  if (!window.__dualityReady) window.__dualityReady = true;
  window.requestAnimationFrame(frame);
}

const callbacks = {
  onMove: (dir) => applyMove(dir, performance.now()),
  onUndo: () => {
    if (state.game.undo()) {
      sound.undoTick();
      syncDisplayToCore();
      updateHud(performance.now());
    }
  },
  onRestart: () => {
    state.game.restart();
    state.startedAt = null;
    syncDisplayToCore();
    hud.overlay.classList.add('hidden');
    updateHud(performance.now());
  },
  onToggleMute: () => {
    sound.muted = !sound.muted;
    hud.soundButton.textContent = sound.muted ? 'Sound: Off' : 'Sound: On';
  },
  onConfirm: () => {
    if (state.game.won) nextLevel();
  },
};

function nextLevel() {
  if (state.level.id.startsWith('endless')) {
    loadEndless();
    return;
  }
  const next = state.levelIndex + 1;
  if (next < LEVELS.length) loadLevel(next);
  else loadEndless();
}

bindKeyboard(callbacks);
bindDpad(document.getElementById('dpad'), callbacks);
bindSwipe(canvas, callbacks);
el('btn-undo').addEventListener('click', callbacks.onUndo);
el('btn-restart').addEventListener('click', callbacks.onRestart);
hud.soundButton.addEventListener('click', callbacks.onToggleMute);
el('btn-endless').addEventListener('click', loadEndless);
el('btn-next').addEventListener('click', nextLevel);
el('btn-replay').addEventListener('click', callbacks.onRestart);
hud.select.addEventListener('change', () => loadLevel(Number(hud.select.value)));

function applyShot(shot) {
  loadLevel(shot.levelIndex);
  state.frozenNow = shot.frozenNow;
  state.frozenClockMs = shot.clockMs;
  for (const dir of shot.moves) {
    state.game.move(dir);
    const pos = corePositions();
    state.displayA = { ...pos.a };
    state.displayB = { ...pos.b };
    renderer.pushTrail(renderer.trailA, trailPoint('a', state.displayA));
    renderer.pushTrail(renderer.trailB, trailPoint('b', state.displayB));
  }
  if (shot.showWin) {
    renderer.noteWin(shot.frozenNow - 260);
    burstAt('a', state.game.core.ax, state.game.core.ay, PALETTE.exitGold, 26);
    burstAt('b', state.game.core.bx, state.game.core.by, PALETTE.exitGold, 26);
    renderer.updateParticles(140);
    showWin(shot.frozenNow);
  }
  updateHud(shot.frozenNow);
}

const shotName =
  window.__DUALITY_SHOT__ || new URLSearchParams(window.location.search).get('shot');
const shot = shotName ? buildShot(shotName) : null;
if (shot) applyShot(shot);
else loadLevel(0);

window.requestAnimationFrame(frame);
