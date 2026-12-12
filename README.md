# DUALITY — Two Souls, One Labyrinth

[![make.fun bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme)
[![make.fun rank](https://make.fun/badge/best-maze-game-20261212-1200/khaw22/duality-maze-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme)
[![make.fun reward](https://make.fun/badge/best-maze-game-20261212-1200/khaw22/duality-maze-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme)

Entry for the make.fun bounty **"Make the best maze game"**
(`best-maze-game-20261212-1200`).

**One mind. Two souls. One labyrinth.**

Every input moves **two souls at once**: the cyan soul in the left labyrinth
and the magenta soul in the right. The wall layouts differ, so a single move
sends the two souls down different paths — one step right might free the cyan
soul and trap the magenta one. Park each soul on its own glowing **EXIT** to
clear the level. A parked soul waits while its twin finishes.

## How to play

- **Arrow keys / WASD** move both souls. The on-screen D-pad and pointer
  swipe work too.
- The run is **timed and counted**: the HUD shows elapsed time, your move
  count against the level's **par**, echo shards collected, and how much of
  the map you have lit.
- The **map fills as you go**: corridors around each soul light up bright
  with a fading trail, unexplored floor stays dim, and the exits glow from
  the first frame so the way out is always marked.
- **Wrong turns cost.** Match par for 3 stars. **Undo (Z)** restores the
  previous state but adds **+3 penalty moves**; **R** restarts the level.
- **M** mutes the synth sound effects (each soul blips at its own pitch).

## Mechanics, one per level

| Level | Name | New mechanic | Par |
| --- | --- | --- | --- |
| 1 | Two First Steps | Dual movement | 36 |
| 2 | One Key, Two Doors | A shared key opens every door | 26 |
| 3 | The Swap | Portals trade the souls' places | 24 |
| 4 | One Way Down | One-way chevron gates | 23 |
| 5 | Phase Shift | Phase walls: solid 2 moves, open 2 | 28 |
| 6 | Key and Portal | Key + portal combined | 25 |
| 7 | Crosswind | One-way + phase routes | 22 |
| 8 | Duality | Finale — everything at once | 26 |

Par is not a guess: a breadth-first solver over the joint state
(both souls' positions, key, parked flags, and the phase beat) proves every
level solvable and computes the fewest shared inputs that finish it. The
**Endless ∞** mode generates fresh labyrinth pairs with a seeded recursive
backtracker, layers mechanics by tier, and ships a seed only when the same
solver proves it solvable — its par ships with it.

Echo shards hide in the side corridors as optional collectibles; the star
rating is decided by moves against par alone.

## Run it

Play in a desktop browser (fully offline, no network requests):

```sh
node serve.ts
# open http://127.0.0.1:8080/
```

Or serve `game/` with any static file server and open `game/index.html`.

Hand in the entry exactly as the grader runs it:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
# writes out/game/, out/screenshots/ and out/dossier.json
```

## Source layout

- `game/index.html`, `game/styles.css` — page shell, HUD, controls, legend.
- `game/src/config.js` — palette, timing, scoring, tile legend.
- `game/src/levels.js` — the eight handcrafted labyrinth pairs.
- `game/src/engine.js` — game state and every move rule (key, portal swap,
  one-way gates, phase beat, parking, undo).
- `game/src/solver.js` — joint-state BFS that proves solvability and par.
- `game/src/generator.js` — seeded endless labyrinths, solver-gated.
- `game/src/render.js` — canvas drawing: explored-map lighting, trails,
  particles, exits and gates.
- `game/src/audio.js` — WebAudio synth effects, no audio files.
- `game/src/input.js` — keyboard, D-pad and swipe.
- `game/src/shots.js` — deterministic `?shot=` scenes used for the
  screenshots (real solver-path replays).
- `game/src/main.js` — boot, loop, tweened movement, HUD, win screen.
- `main.ts` — copies `game/` + `screenshots/` to the output directory and
  writes `dossier.json` via `vendor/makefun-game.ts`.
- `serve.ts` — tiny local static server for play-testing.

## License

MIT — see `LICENSE`. The game, its art, names and sounds are original.
