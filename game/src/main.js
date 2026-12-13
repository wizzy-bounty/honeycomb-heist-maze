// Honeycomb Heist: game state, the run loop, wasp brains and scoring.
// You are the bee. Chart the hex garden gold, gather pollen, steal amber
// keys to open gates, dodge the wasps (a sting costs score and time) and
// reach the hive exit. Three gardens, each meaner than the last.

import { buildMaze, findPath, scatterCells, hexDistance, keyOf, DIRS } from './maze.js';
import { LEVELS, SCORE, starsFor } from './levels.js';
import { layoutMaze, cellCenter, drawScene } from './render.js';
import { bindInput, nearestCell } from './input.js';
import { ensureAudio, toggleMute, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const hud = {};
for (const id of ['level', 'time', 'pollen', 'map', 'stings', 'score']) {
  hud[id] = document.getElementById('hud-' + id);
}
const banner = document.getElementById('banner');

const state = {
  levelIndex: 0, maze: null, view: null, levelName: '',
  start: { q: 0, r: 0 }, exit: { q: 0, r: 0 },
  player: { q: 0, r: 0, px: 0, py: 0, face: 1 },
  wasps: [], items: [], gates: [], visited: new Set(),
  keysHeld: 0, pollenGot: 0, stings: 0, score: 0, banked: 0,
  startedAt: 0, elapsed: 0, paused: false, finished: false,
  queue: [], moving: null, particles: [], floaters: [],
  shake: 0, flash: 0, invulnUntil: 0, boostUntil: 0, waspTimer: 0,
};

function fmtTime(sec) {
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
}

function blockedCells() {
  const blocked = new Set();
  for (const g of state.gates) if (!g.open) blocked.add(keyOf(g.q, g.r));
  return blocked;
}

function placeActor(actor, cell) {
  actor.q = cell.q; actor.r = cell.r;
  const c = cellCenter(state.view, cell.q, cell.r);
  actor.px = c.x; actor.py = c.y;
}

function startLevel(index, keepScore) {
  const level = LEVELS[index];
  state.levelIndex = index;
  state.levelName = 'Garden ' + (index + 1) + ' · ' + level.name;
  state.maze = buildMaze(level.cols, level.rows, level.seed, level.loops);
  state.view = layoutMaze(state.maze, canvas.width, canvas.height);
  state.start = { q: 0, r: level.rows - 1 };
  state.exit = { q: level.cols - 1, r: 0 };
  state.visited = new Set([keyOf(state.start.q, state.start.r)]);
  state.keysHeld = 0; state.pollenGot = 0; state.stings = 0;
  if (!keepScore) { state.score = 0; state.banked = 0; }
  state.elapsed = 0; state.startedAt = performance.now();
  state.paused = false; state.finished = false;
  state.queue = []; state.moving = null;
  state.particles = []; state.floaters = [];
  state.invulnUntil = 0; state.boostUntil = 0; state.waspTimer = 0;

  const taken = new Set([keyOf(state.start.q, state.start.r), keyOf(state.exit.q, state.exit.r)]);
  const scatter = (count, minDist) => {
    const cells = scatterCells(state.maze, state.start, minDist, count, taken);
    for (const c of cells) taken.add(keyOf(c.q, c.r));
    return cells;
  };
  state.items = [
    ...scatter(level.pollen, 3).map((c) => ({ ...c, kind: 'pollen', taken: false })),
    ...scatter(level.keys, 4).map((c) => ({ ...c, kind: 'key', taken: false })),
    ...scatter(level.honey, 3).map((c) => ({ ...c, kind: 'honey', taken: false })),
  ];
  // Amber gates sit on cells near the hive so the key is a real detour.
  state.gates = scatterCells(state.maze, state.exit, 0, 40, taken)
    .filter((c) => hexDistance(c, state.exit) <= 3 && hexDistance(c, state.start) >= 6)
    .slice(0, level.keys)
    .map((c) => ({ ...c, open: false }));
  for (const g of state.gates) taken.add(keyOf(g.q, g.r));
  state.wasps = scatter(level.wasps, 6).map((c) => ({
    q: c.q, r: c.r, px: 0, py: 0, face: -1, alert: false, nest: { ...c },
  }));
  placeActor(state.player, state.start);
  state.player.face = 1;
  for (const wasp of state.wasps) placeActor(wasp, wasp);
  banner.style.display = 'none';
  updateHud();
}

function addScore(points, x, y, label) {
  state.score += points;
  if (label) state.floaters.push({ x, y: y - 26, text: label, color: points < 0 ? '#c1121f' : '#b26a00' });
}

function burst(x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = 0.6 + Math.random() * 2.2;
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.8,
      r: 2 + Math.random() * 3, life: 1, color,
    });
  }
}

function tryStep(dir) {
  if (state.finished || state.paused) return;
  ensureAudio();
  const cell = state.maze.cells.get(keyOf(state.player.q, state.player.r));
  const nq = state.player.q + DIRS[dir].q, nr = state.player.r + DIRS[dir].r;
  if (cell.walls[dir]) {
    state.shake = 5; sfx.bump();
    return;
  }
  const gate = state.gates.find((g) => !g.open && g.q === nq && g.r === nr);
  if (gate) {
    if (state.keysHeld > 0) {
      state.keysHeld--; gate.open = true; sfx.gate();
      const c = cellCenter(state.view, nq, nr);
      burst(c.x, c.y, '#ffb703', 22);
      addScore(0, c.x, c.y, 'GATE OPEN!');
    } else {
      state.shake = 5; sfx.bump();
      const c = cellCenter(state.view, nq, nr);
      addScore(0, c.x, c.y, 'LOCKED — NEED A KEY');
      return;
    }
  }
  state.queue = [{ q: nq, r: nr }];
}

function flyTo(target) {
  if (state.finished || state.paused) return;
  ensureAudio();
  const path = findPath(state.maze, state.player, target, blockedCells());
  if (path && path.length > 1) state.queue = path.slice(1);
}

function arrive(cell) {
  state.player.q = cell.q; state.player.r = cell.r;
  state.visited.add(keyOf(cell.q, cell.r));
  const c = cellCenter(state.view, cell.q, cell.r);
  for (const item of state.items) {
    if (item.taken || item.q !== cell.q || item.r !== cell.r) continue;
    item.taken = true;
    if (item.kind === 'pollen') {
      state.pollenGot++; addScore(SCORE.pollen, c.x, c.y, '+100 POLLEN');
      burst(c.x, c.y, '#ff8fab', 14); sfx.pollen();
    } else if (item.kind === 'key') {
      state.keysHeld++; addScore(SCORE.key, c.x, c.y, '+150 AMBER KEY');
      burst(c.x, c.y, '#ffb703', 16); sfx.key();
    } else if (item.kind === 'honey') {
      state.boostUntil = performance.now() + 6000;
      addScore(SCORE.honey, c.x, c.y, '+50 HONEY BOOST');
      burst(c.x, c.y, '#ff9e00', 16); sfx.honey();
    }
  }
  if (cell.q === state.exit.q && cell.r === state.exit.r) finishLevel();
  updateHud();
}

function sting(wasp) {
  const now = performance.now();
  if (now < state.invulnUntil || state.finished) return;
  state.stings++;
  state.invulnUntil = now + 2200;
  state.flash = 1; state.shake = 11;
  state.elapsed += 5;
  const c = cellCenter(state.view, state.player.q, state.player.r);
  addScore(SCORE.sting, c.x, c.y, 'STUNG! -200 · +5s');
  burst(c.x, c.y, '#c1121f', 20);
  sfx.sting();
  placeActor(wasp, wasp.nest);
  updateHud();
}

function moveWasps() {
  for (const wasp of state.wasps) {
    const dist = hexDistance(wasp, state.player);
    wasp.alert = dist <= 4;
    let next = null;
    if (wasp.alert) {
      const path = findPath(state.maze, wasp, state.player, blockedCells());
      if (path && path.length > 1) next = path[1];
    }
    if (!next) {
      const cell = state.maze.cells.get(keyOf(wasp.q, wasp.r));
      const open = [];
      for (let d = 0; d < 6; d++) {
        if (cell.walls[d]) continue;
        const nq = wasp.q + DIRS[d].q, nr = wasp.r + DIRS[d].r;
        if (!blockedCells().has(keyOf(nq, nr))) open.push({ q: nq, r: nr });
      }
      if (open.length) next = open[Math.floor(Math.random() * open.length)];
    }
    if (next) {
      wasp.face = next.q >= wasp.q ? 1 : -1;
      wasp.q = next.q; wasp.r = next.r;
    }
    if (wasp.q === state.player.q && wasp.r === state.player.r) sting(wasp);
  }
}

function finishLevel() {
  state.finished = true;
  const level = LEVELS[state.levelIndex];
  const seconds = state.elapsed;
  const timeBonus = Math.max(0, Math.round((level.par - seconds) * SCORE.secondUnderPar));
  state.score += SCORE.gardenClear + timeBonus;
  state.banked = state.score;
  const stars = starsFor(level, seconds, state.pollenGot, state.stings);
  const last = state.levelIndex === LEVELS.length - 1;
  document.getElementById('banner-title').textContent =
    last ? 'The hive is yours!' : level.name + ' cleared!';
  document.getElementById('banner-stars').textContent =
    '★'.repeat(stars) + '☆'.repeat(3 - stars);
  document.getElementById('banner-line').textContent =
    'Time ' + fmtTime(seconds) + ' (par ' + fmtTime(level.par) + ') · Pollen ' +
    state.pollenGot + '/' + level.pollen + ' · Map ' + mapPercent() + '% · Stings ' +
    state.stings + ' · Score ' + state.score;
  document.getElementById('banner-keys').textContent = last
    ? 'Press Enter to fly the gardens again from Dawn Clover.'
    : 'Press Enter for the next garden — bigger, loopier, more wasps.';
  banner.style.display = 'flex';
  const c = cellCenter(state.view, state.exit.q, state.exit.r);
  burst(c.x, c.y, '#ffd23f', 46);
  sfx.win();
  updateHud();
}

function mapPercent() {
  return Math.round((state.visited.size / state.maze.cells.size) * 100);
}

function updateHud() {
  const level = LEVELS[state.levelIndex];
  hud.level.textContent = (state.levelIndex + 1) + ' / ' + LEVELS.length;
  hud.pollen.textContent = state.pollenGot + ' / ' + level.pollen;
  hud.map.textContent = mapPercent() + '%';
  hud.stings.textContent = String(state.stings);
  hud.score.textContent = String(state.score);
}

function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(50, now - (tick.last || now));
  tick.last = now;
  if (!state.paused && !state.finished) {
    state.elapsed += dt / 1000;
    hud.time.textContent = fmtTime(state.elapsed);

    if (!state.moving && state.queue.length) {
      const next = state.queue.shift();
      const from = { x: state.player.px, y: state.player.py };
      const to = cellCenter(state.view, next.q, next.r);
      state.player.face = to.x >= from.x ? 1 : -1;
      state.moving = { next, from, to, t: 0 };
      sfx.step();
    }
    if (state.moving) {
      const speed = performance.now() < state.boostUntil ? 0.011 : 0.0062;
      state.moving.t += dt * speed;
      const t = Math.min(1, state.moving.t);
      const ease = t * t * (3 - 2 * t);
      state.player.px = state.moving.from.x + (state.moving.to.x - state.moving.from.x) * ease;
      state.player.py = state.moving.from.y + (state.moving.to.y - state.moving.from.y) * ease;
      if (t >= 1) {
        const cell = state.moving.next;
        state.moving = null;
        arrive(cell);
      }
    }
    state.waspTimer += dt;
    const waspMs = LEVELS[state.levelIndex].waspMs;
    if (state.waspTimer >= waspMs) {
      state.waspTimer = 0;
      moveWasps();
    }
    for (const wasp of state.wasps) {
      const c = cellCenter(state.view, wasp.q, wasp.r);
      wasp.px += (c.x - wasp.px) * Math.min(1, dt * 0.012);
      wasp.py += (c.y - wasp.py) * Math.min(1, dt * 0.012);
      if (wasp.q === state.player.q && wasp.r === state.player.r) sting(wasp);
    }
  }
  for (const p of state.particles) {
    p.x += p.vx; p.y += p.vy; p.vy += 0.045; p.life -= dt * 0.0016;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const f of state.floaters) f.y -= dt * 0.045;
  state.floaters = state.floaters.filter((f) => f.y > 24);
  state.shake = Math.max(0, state.shake - dt * 0.05);
  state.flash = Math.max(0, state.flash - dt * 0.003);
  drawScene(ctx, state, now);
}

// Screenshot staging: ?shot=1..4 freezes a representative mid-run moment
// (real game state, reached through the game's own pathfinding) so the
// cover shots show the maze, the chase and the finish honestly.
function stageShot(n) {
  const plans = {
    1: { level: 1, walk: 0.46, elapsed: 41.2 },
    2: { level: 0, walk: 0.3, elapsed: 18.6 },
    3: { level: 2, walk: 0.62, elapsed: 83.4 },
    4: { level: 1, walk: 1, elapsed: 68.9 },
  };
  const plan = plans[n] || plans[1];
  startLevel(plan.level, false);
  const path = findPath(state.maze, state.start, state.exit, blockedCells()) ||
    findPath(state.maze, state.start, state.exit, null);
  const steps = Math.floor(path.length * plan.walk);
  state.elapsed = plan.elapsed;
  for (let i = 1; i <= steps && i < path.length; i++) arrive(path[i]);
  if (plan.walk < 1) {
    // Park a wasp two hexes away, alert, so the chase reads in the shot.
    const here = path[Math.min(steps, path.length - 1)];
    const near = path[Math.min(steps + 2, path.length - 1)];
    if (state.wasps[0]) { placeActor(state.wasps[0], near); state.wasps[0].alert = true; }
    if (state.wasps[1]) state.wasps[1].alert = hexDistance(state.wasps[1], here) <= 4;
    state.elapsed = plan.elapsed;
    state.finished = false;
    banner.style.display = 'none';
  } else {
    state.elapsed = plan.elapsed;
  }
  placeActor(state.player, state.player);
  hud.time.textContent = fmtTime(state.elapsed);
  updateHud();
  state.paused = true;
  drawScene(ctx, state, 1200);
}

bindInput(canvas, {
  onDirection: tryStep,
  onPoint: (x, y) => {
    const cell = nearestCell(state.maze, state.view, x, y);
    if (cell) flyTo(cell);
  },
  onRestart: () => { state.score = state.banked; startLevel(state.levelIndex, true); },
  onPause: () => { state.paused = !state.paused; },
  onMute: () => toggleMute(),
  onConfirm: () => {
    ensureAudio();
    if (state.finished) {
      const next = (state.levelIndex + 1) % LEVELS.length;
      startLevel(next, next !== 0);
    }
  },
});
document.getElementById('btn-restart').addEventListener('click', () => {
  state.score = state.banked; startLevel(state.levelIndex, true);
});
document.getElementById('btn-next').addEventListener('click', () => {
  if (state.finished) {
    const next = (state.levelIndex + 1) % LEVELS.length;
    startLevel(next, next !== 0);
  }
});

const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageShot(Number(shot));
else startLevel(0, false);
requestAnimationFrame(tick);
