// Canvas rendering: meadow floors, hedge walls, the bee, the wasps and all
// the little labels that make a screenshot read at a glance.

import { DIRS, keyOf } from './maze.js';

const SQRT3 = Math.sqrt(3);

export function layoutMaze(maze, width, height) {
  const size = Math.min(
    (width - 70) / (SQRT3 * (maze.cols + maze.rows / 2)),
    (height - 64) / (1.5 * maze.rows + 0.5),
  );
  const w = SQRT3 * size * (maze.cols + maze.rows / 2);
  const h = size * (1.5 * maze.rows + 0.5);
  return { size, ox: (width - w) / 2 + SQRT3 * size / 2, oy: (height - h) / 2 + size };
}

export function cellCenter(view, q, r) {
  return {
    x: view.ox + view.size * SQRT3 * (q + r / 2),
    y: view.oy + view.size * 1.5 * r,
  };
}

function hexPath(ctx, x, y, size) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 180) * (60 * i - 30);
    const px = x + size * Math.cos(a), py = y + size * Math.sin(a);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function corner(x, y, size, deg) {
  const a = (Math.PI / 180) * deg;
  return { x: x + size * Math.cos(a), y: y + size * Math.sin(a) };
}

const DIR_ANGLE = [0, -60, -120, 180, 120, 60];

function drawFloors(ctx, s, t) {
  for (const cell of s.maze.cells.values()) {
    const { x, y } = cellCenter(s.view, cell.q, cell.r);
    const visited = s.visited.has(keyOf(cell.q, cell.r));
    const checker = (cell.q + cell.r) % 2 === 0;
    hexPath(ctx, x, y, s.view.size - 1.5);
    ctx.fillStyle = visited ? (checker ? '#ffe29a' : '#ffd97a') : (checker ? '#fdf3d8' : '#f7ead2');
    ctx.fill();
    if (visited) {
      ctx.fillStyle = 'rgba(217,144,0,.55)';
      ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Start burrow and the hive exit, both labelled so the goal is unmissable.
  const start = cellCenter(s.view, s.start.q, s.start.r);
  hexPath(ctx, start.x, start.y, s.view.size * 0.62);
  ctx.fillStyle = '#b7e4a8'; ctx.fill();
  ctx.strokeStyle = '#3e7d3a'; ctx.lineWidth = 3; ctx.stroke();

  const exit = cellCenter(s.view, s.exit.q, s.exit.r);
  const pulse = 1 + 0.07 * Math.sin(t / 260);
  hexPath(ctx, exit.x, exit.y, s.view.size * 0.86 * pulse);
  ctx.fillStyle = '#ffb703'; ctx.fill();
  ctx.strokeStyle = '#b26a00'; ctx.lineWidth = 4; ctx.stroke();
  hexPath(ctx, exit.x, exit.y, s.view.size * 0.58);
  ctx.fillStyle = '#ffcf4d'; ctx.fill();
  ctx.strokeStyle = 'rgba(178,106,0,.75)'; ctx.lineWidth = 3;
  for (const f of [-0.3, 0, 0.3]) {
    ctx.beginPath();
    ctx.moveTo(exit.x - s.view.size * 0.42, exit.y + s.view.size * f);
    ctx.lineTo(exit.x + s.view.size * 0.42, exit.y + s.view.size * f);
    ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(exit.x, exit.y + s.view.size * 0.08, s.view.size * 0.17, 0, Math.PI * 2);
  ctx.fillStyle = '#6b3d00'; ctx.fill();
}

// Labels drawn after the walls so nothing hides the goal.
function drawLabels(ctx, s) {
  const start = cellCenter(s.view, s.start.q, s.start.r);
  label(ctx, 'START', start.x, start.y + s.view.size * 0.58, '#2c5b2a');
  const exit = cellCenter(s.view, s.exit.q, s.exit.r);
  label(ctx, 'HIVE EXIT', exit.x, exit.y - s.view.size * 0.72, '#7a4a00', 16);
  for (const gate of s.gates) {
    if (gate.open) continue;
    const g = cellCenter(s.view, gate.q, gate.r);
    label(ctx, 'AMBER GATE', g.x, g.y + s.view.size * 0.72, '#7a4a00', 11);
  }
  for (const item of s.items) {
    if (item.taken || item.kind !== 'key') continue;
    const k = cellCenter(s.view, item.q, item.r);
    label(ctx, 'KEY', k.x, k.y + s.view.size * 0.55, '#8a5600', 11);
  }
}

function label(ctx, text, x, y, color, px) {
  ctx.font = '800 ' + (px || 12) + 'px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,248,230,.9)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function drawWalls(ctx, s) {
  ctx.lineCap = 'round';
  for (const pass of [0, 1]) {
    for (const cell of s.maze.cells.values()) {
      const { x, y } = cellCenter(s.view, cell.q, cell.r);
      for (let d = 0; d < 6; d++) {
        if (!cell.walls[d]) continue;
        const a = corner(x, y, s.view.size, DIR_ANGLE[d] - 30);
        const b = corner(x, y, s.view.size, DIR_ANGLE[d] + 30);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
        if (pass === 0) { ctx.strokeStyle = '#1e5631'; ctx.lineWidth = Math.max(7, s.view.size * 0.24); }
        else { ctx.strokeStyle = '#2f7d46'; ctx.lineWidth = Math.max(3.5, s.view.size * 0.12); }
        ctx.stroke();
      }
    }
  }
}

function drawItems(ctx, s, t) {
  for (const item of s.items) {
    if (item.taken) continue;
    const { x, y } = cellCenter(s.view, item.q, item.r);
    const bob = Math.sin(t / 380 + item.q * 1.7 + item.r) * 2.5;
    if (item.kind === 'pollen') {
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i + t / 2400;
        ctx.beginPath();
        ctx.ellipse(x + Math.cos(a) * 8, y + bob + Math.sin(a) * 8, 7, 4.6, a, 0, Math.PI * 2);
        ctx.fillStyle = '#ff8fab'; ctx.fill();
      }
      ctx.beginPath(); ctx.arc(x, y + bob, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#ffd23f'; ctx.fill();
      ctx.strokeStyle = '#d99000'; ctx.lineWidth = 2; ctx.stroke();
    } else if (item.kind === 'key') {
      ctx.save(); ctx.translate(x, y + bob); ctx.rotate(-0.6);
      ctx.strokeStyle = '#b26a00'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(-8, 0, 7, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-1, 0); ctx.lineTo(16, 0); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(11, 7); ctx.moveTo(16, 0); ctx.lineTo(16, 8); ctx.stroke();
      ctx.restore();
    } else if (item.kind === 'honey') {
      ctx.beginPath();
      ctx.moveTo(x, y + bob - 13);
      ctx.bezierCurveTo(x + 10, y + bob + 2, x + 8, y + bob + 12, x, y + bob + 12);
      ctx.bezierCurveTo(x - 8, y + bob + 12, x - 10, y + bob + 2, x, y + bob - 13);
      ctx.fillStyle = '#ff9e00'; ctx.fill();
      ctx.strokeStyle = '#b26a00'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.beginPath(); ctx.arc(x - 3, y + bob + 4, 2.6, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fill();
    }
  }
  for (const gate of s.gates) {
    if (gate.open) continue;
    const { x, y } = cellCenter(s.view, gate.q, gate.r);
    hexPath(ctx, x, y, s.view.size * 0.8);
    ctx.fillStyle = 'rgba(255,183,3,.35)'; ctx.fill();
    ctx.strokeStyle = '#b26a00'; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = '#7a4a00'; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
    for (const f of [-0.36, -0.12, 0.12, 0.36]) {
      ctx.beginPath();
      ctx.moveTo(x + s.view.size * f, y - s.view.size * 0.5);
      ctx.lineTo(x + s.view.size * f, y + s.view.size * 0.5);
      ctx.stroke();
    }
  }
}

// Soft ground shadow so flying actors read as hovering above the hex floor.
function softShadow(ctx, x, y, rx) {
  ctx.save();
  ctx.beginPath(); ctx.ellipse(x, y + 17, rx, rx * 0.3, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(96,64,12,.20)'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(x, y + 17, rx * 0.6, rx * 0.18, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(96,64,12,.16)'; ctx.fill();
  ctx.restore();
}

function drawBee(ctx, x, y, face, t, ghost) {
  softShadow(ctx, x, y, 17);
  ctx.save(); ctx.translate(x, y + Math.sin(t / 150) * 2); ctx.scale(face, 1);
  if (ghost) ctx.globalAlpha = 0.45 + 0.3 * Math.sin(t / 60);
  const flap = Math.sin(t / 28) * 0.55;
  ctx.fillStyle = 'rgba(210,240,255,.9)';
  for (const sgn of [-1, 1]) {
    ctx.save(); ctx.rotate(sgn * (0.5 + flap * 0.4));
    ctx.beginPath(); ctx.ellipse(-2, -13, 13, 6, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.beginPath(); ctx.ellipse(0, 0, 16, 12.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd23f'; ctx.fill();
  ctx.strokeStyle = '#8a5600'; ctx.lineWidth = 2; ctx.stroke();
  ctx.save();
  ctx.beginPath(); ctx.ellipse(0, 0, 16, 12.5, 0, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = '#2b2118';
  ctx.fillRect(-11, -13, 6, 26); ctx.fillRect(-1, -13, 6, 26);
  ctx.restore();
  ctx.beginPath(); ctx.arc(11, -3, 3.4, 0, Math.PI * 2); ctx.fillStyle = '#2b2118'; ctx.fill();
  ctx.beginPath(); ctx.arc(12.2, -4.2, 1.2, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
  ctx.strokeStyle = '#2b2118'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(8, -11); ctx.quadraticCurveTo(13, -19, 18, -18); ctx.stroke();
  ctx.beginPath(); ctx.arc(18, -18, 2.4, 0, Math.PI * 2); ctx.fillStyle = '#2b2118'; ctx.fill();
  ctx.restore();
}

function drawWasp(ctx, x, y, face, t, alert) {
  softShadow(ctx, x, y, 19);
  ctx.save(); ctx.translate(x, y + Math.sin(t / 120 + x) * 2.4); ctx.scale(face, 1);
  const flap = Math.sin(t / 22) * 0.6;
  ctx.fillStyle = 'rgba(255,220,200,.85)';
  for (const sgn of [-1, 1]) {
    ctx.save(); ctx.rotate(sgn * (0.55 + flap * 0.4));
    ctx.beginPath(); ctx.ellipse(-3, -12, 14, 5.5, -0.55, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.moveTo(-16, 0); ctx.lineTo(-27, 3); ctx.lineTo(-16, 6); ctx.closePath();
  ctx.fillStyle = '#3a2410'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, 0, 17, 11, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#ff7b00'; ctx.fill();
  ctx.strokeStyle = '#7a2e00'; ctx.lineWidth = 2; ctx.stroke();
  ctx.save();
  ctx.beginPath(); ctx.ellipse(0, 0, 17, 11, 0, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = '#2b1608';
  ctx.fillRect(-13, -12, 6, 24); ctx.fillRect(-3, -12, 6, 24); ctx.fillRect(7, -12, 5, 24);
  ctx.restore();
  ctx.strokeStyle = '#2b1608'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(7, -8); ctx.lineTo(15, -4); ctx.stroke();
  ctx.beginPath(); ctx.arc(12, -1, 3, 0, Math.PI * 2); ctx.fillStyle = '#c1121f'; ctx.fill();
  ctx.restore();
  if (alert) label(ctx, '!', x, y - 30, '#c1121f', 24);
}

export function drawScene(ctx, s, t) {
  const { width, height } = ctx.canvas;
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#fdf6dd'); grad.addColorStop(1, '#f3dfae');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = 'rgba(120,180,90,.16)';
  for (let i = 0; i < 26; i++) {
    const bx = ((i * 197) % width), by = ((i * 131) % height);
    ctx.beginPath(); ctx.ellipse(bx, by, 46, 17, i, 0, Math.PI * 2); ctx.fill();
  }
  ctx.save();
  if (s.shake > 0) ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
  drawFloors(ctx, s, t);
  drawItems(ctx, s, t);
  drawWalls(ctx, s);
  drawLabels(ctx, s);
  for (const wasp of s.wasps) drawWasp(ctx, wasp.px, wasp.py, wasp.face, t, wasp.alert);
  drawBee(ctx, s.player.px, s.player.py, s.player.face, t, s.invulnUntil > performance.now());
  for (const p of s.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = p.color; ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of s.floaters) label(ctx, f.text, f.x, f.y, f.color, 17);
  ctx.restore();

  label(ctx, s.levelName.toUpperCase(), 178, 30, '#2c5b2a', 19);
  label(ctx, s.keysHeld > 0 ? 'AMBER KEY × ' + s.keysHeld : 'NO KEY — FIND ONE', width - 118, 30, '#8a5600', 15);
  if (s.boostUntil > performance.now()) label(ctx, 'HONEY BOOST!', width / 2, 30, '#d96f00', 19);
  if (s.flash > 0) {
    ctx.fillStyle = 'rgba(193,18,31,' + (0.22 * s.flash) + ')';
    ctx.fillRect(0, 0, width, height);
  }
  if (s.paused) {
    ctx.fillStyle = 'rgba(43,33,24,.45)';
    ctx.fillRect(0, 0, width, height);
    const pw = 280, ph = 118, px = (width - pw) / 2, py = (height - ph) / 2;
    ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 18);
    ctx.fillStyle = 'rgba(255,248,230,.96)'; ctx.fill();
    ctx.strokeStyle = '#b26a00'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#7a4a00';
    ctx.fillRect(width / 2 - 52, py + 24, 11, 34);
    ctx.fillRect(width / 2 - 32, py + 24, 11, 34);
    label(ctx, 'PAUSED', width / 2 + 34, py + 42, '#7a4a00', 34);
    label(ctx, 'Press P or tap pause to resume', width / 2, py + 86, '#8a5600', 14);
  }
}

export { DIRS };
