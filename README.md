# Lumen Hollow

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/canvascn00-crypto/maze-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/canvascn00-crypto/maze-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**Lumen Hollow** is a lantern-lit maze descent, built for make.fun's
["Make the best maze game"](https://make.fun/bounty/best-maze-game-20261212-1200)
bounty. You carry one small lantern through five growing mazes — Mosslight,
Violet, Ember, Frost and Gilded Hollow. Each depth hides ember keys that open
its locked Gilded Gate; the exit is always marked with a gold star and a beam
of light, but the path to it is not. Your lantern light spills through the
corridors and the fog-of-war minimap fills in as you explore, so mapping the
maze *is* the game. Star shards reward detours, wisps hunt the light and
steal hearts and seconds, and every run is timed and counted: total time,
steps and score stay on screen from the first step to the final gate.

## How to play

- **Move:** WASD or arrow keys, hold the mouse to steer, or use the on-screen
  pad (touch works too)
- **Dash:** Space / Shift, or the DASH button — a short burst that slips past
  wisps, on a cooldown meter
- **Pause:** P or Esc · **Restart depth:** R · **Sound:** M
- Find every ember key in a depth to open its Gilded Gate, then follow the
  gold compass arrow to the EXIT. Clear all five depths for a star rating
  based on time and shards; your best clear time is remembered.

## Run it

```sh
node serve.ts
```

then open <http://localhost:8080>. Or simply open `game/index.html` in a
desktop browser — the game is plain static files with no build step, no
libraries and no network requests. All art is canvas vector drawing and all
sound (chimes, gate chords, a drifting ambient pad) is synthesised live with
WebAudio oscillators. Mazes are seeded, so `?seed=N` replays a known set of
depths, and `?shot=start|play|gate|win&seed=1` renders the deterministic
states used for the entry screenshots.

## Layout

- `game/` — the playable game (`index.html` + ES modules in `game/src/`)
- `screenshots/` — real renders of the game's own code (first is the cover)
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with the vendored library in
  `vendor/makefun-game.ts`
- `serve.ts` — tiny static server for local play

MIT licensed; original name, art, sounds and levels.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
