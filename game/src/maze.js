// Hex maze generation and pathfinding on an axial grid (pointy-top hexes).
// A maze is a set of cells; walls live on the six edges of every cell and are
// carved by a recursive backtracker, then a few extra loops are knocked open
// so a wrong turn is a detour, not a dead stop.

export const DIRS = [
  { q: 1, r: 0, name: 'E' },
  { q: 1, r: -1, name: 'NE' },
  { q: 0, r: -1, name: 'NW' },
  { q: -1, r: 0, name: 'W' },
  { q: -1, r: 1, name: 'SW' },
  { q: 0, r: 1, name: 'SE' },
];

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const keyOf = (q, r) => q + ',' + r;

export function buildMaze(cols, rows, seed, loops) {
  const rand = mulberry32(seed);
  const cells = new Map();
  for (let r = 0; r < rows; r++) {
    for (let q = 0; q < cols; q++) {
      cells.set(keyOf(q, r), { q, r, walls: [true, true, true, true, true, true], seen: false });
    }
  }
  const inside = (q, r) => q >= 0 && q < cols && r >= 0 && r < rows;
  const stack = [cells.get(keyOf(0, rows - 1))];
  stack[0].seen = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = [];
    for (let d = 0; d < 6; d++) {
      const nq = cur.q + DIRS[d].q, nr = cur.r + DIRS[d].r;
      if (inside(nq, nr) && !cells.get(keyOf(nq, nr)).seen) options.push(d);
    }
    if (!options.length) { stack.pop(); continue; }
    const d = options[Math.floor(rand() * options.length)];
    const nxt = cells.get(keyOf(cur.q + DIRS[d].q, cur.r + DIRS[d].r));
    cur.walls[d] = false;
    nxt.walls[(d + 3) % 6] = false;
    nxt.seen = true;
    stack.push(nxt);
  }
  // Knock open extra loops so chases have escape routes.
  let opened = 0, guard = 0;
  while (opened < loops && guard++ < 400) {
    const q = Math.floor(rand() * cols), r = Math.floor(rand() * rows);
    const d = Math.floor(rand() * 6);
    const nq = q + DIRS[d].q, nr = r + DIRS[d].r;
    if (!inside(nq, nr)) continue;
    const a = cells.get(keyOf(q, r)), b = cells.get(keyOf(nq, nr));
    if (a.walls[d]) { a.walls[d] = false; b.walls[(d + 3) % 6] = false; opened++; }
  }
  return { cols, rows, cells, rand };
}

// Breadth-first path over open edges. `blocked` is a Set of cell keys that
// cannot be entered (locked amber gates); returns cell list or null.
export function findPath(maze, from, to, blocked) {
  const startK = keyOf(from.q, from.r), goalK = keyOf(to.q, to.r);
  if (startK === goalK) return [from];
  const prev = new Map([[startK, null]]);
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift();
    const cell = maze.cells.get(keyOf(cur.q, cur.r));
    for (let d = 0; d < 6; d++) {
      if (cell.walls[d]) continue;
      const nq = cur.q + DIRS[d].q, nr = cur.r + DIRS[d].r;
      const nk = keyOf(nq, nr);
      if (prev.has(nk) || (blocked && blocked.has(nk))) continue;
      prev.set(nk, cur);
      if (nk === goalK) {
        const path = [{ q: nq, r: nr }];
        let p = cur;
        while (p) { path.unshift(p); p = prev.get(keyOf(p.q, p.r)); }
        return path;
      }
      queue.push({ q: nq, r: nr });
    }
  }
  return null;
}

export function hexDistance(a, b) {
  const dq = a.q - b.q, dr = a.r - b.r;
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
}

// Cells at least `minDist` from `away`, shuffled with the maze rng, for
// scattering pollen, keys, honey and wasp nests away from the start.
export function scatterCells(maze, away, minDist, count, taken) {
  const pool = [];
  for (const cell of maze.cells.values()) {
    if (hexDistance(cell, away) >= minDist && !taken.has(keyOf(cell.q, cell.r))) pool.push(cell);
  }
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(maze.rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count).map((c) => ({ q: c.q, r: c.r }));
}
