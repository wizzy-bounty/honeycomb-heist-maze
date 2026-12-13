// Keyboard and mouse: six hex directions on Q/W/E/A/S/D (plus arrows as an
// approximation), and click-to-fly picking that finds the nearest hex centre.

import { cellCenter } from './render.js';

// Direction indexes match DIRS in maze.js: E, NE, NW, W, SW, SE.
const KEY_DIR = {
  KeyD: 0, ArrowRight: 0,
  KeyE: 1, ArrowUp: 1,
  KeyQ: 2, KeyW: 2,
  KeyA: 3, ArrowLeft: 3,
  KeyZ: 4, KeyS: 4, ArrowDown: 4,
  KeyC: 5, KeyX: 5,
};

export function bindInput(canvas, hooks) {
  window.addEventListener('keydown', (ev) => {
    if (ev.repeat && !(ev.code in KEY_DIR)) return;
    if (ev.code in KEY_DIR) {
      ev.preventDefault();
      hooks.onDirection(KEY_DIR[ev.code]);
    } else if (ev.code === 'KeyR') hooks.onRestart();
    else if (ev.code === 'KeyP') hooks.onPause();
    else if (ev.code === 'KeyM') hooks.onMute();
    else if (ev.code === 'Enter' || ev.code === 'Space') hooks.onConfirm();
  });
  canvas.addEventListener('pointerdown', (ev) => {
    const rect = canvas.getBoundingClientRect();
    const x = (ev.clientX - rect.left) * (canvas.width / rect.width);
    const y = (ev.clientY - rect.top) * (canvas.height / rect.height);
    hooks.onPoint(x, y);
  });
}

export function nearestCell(maze, view, x, y) {
  let best = null, bestDist = Infinity;
  for (const cell of maze.cells.values()) {
    const c = cellCenter(view, cell.q, cell.r);
    const d = (c.x - x) ** 2 + (c.y - y) ** 2;
    if (d < bestDist) { bestDist = d; best = cell; }
  }
  return bestDist <= (view.size * 1.15) ** 2 ? { q: best.q, r: best.r } : null;
}
