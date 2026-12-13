# honeycomb-heist-maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/wizzy-bounty/honeycomb-heist-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/wizzy-bounty/honeycomb-heist-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**Honeycomb Heist** — a hex maze in three gardens. You are the bee: chart the
honeycomb gold as you fly, gather pollen, steal amber keys to open amber
gates, dodge the wasps (a sting costs 200 points and 5 seconds) and reach
the HIVE exit against the clock. Each garden is bigger, loopier and better
guarded than the last, with par times and a three-star rating per run.

## Play

Open `game/index.html` in a desktop browser, or serve it:

```
node serve.ts   # http://localhost:8080
```

Move six ways with **Q E · A D · Z C** (or the arrow keys), or click any hex
and the bee pathfinds there. **R** restarts the garden, **P** pauses, **M**
mutes the synthesized sound. Honey drops give a speed boost; the map fills
gold behind you and the HUD counts time, pollen, map charted, stings, score.

## Layout

- `game/` — the static game (no build step, no network): `index.html` plus
  `src/maze.js` (hex generation + pathfinding), `src/levels.js` (gardens and
  scoring), `src/render.js` (canvas art), `src/input.js` (keys + click-to-fly),
  `src/audio.js` (synthesized sound), `src/main.js` (state, wasps, run loop).
- `main.ts` — hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`.
- `screenshots/` — real renders of the game (`?shot=1..4` stages each moment
  through the game's own pathfinding).

MIT licensed.
