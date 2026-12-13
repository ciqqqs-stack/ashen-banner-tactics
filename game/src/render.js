// Ashen Banner — all canvas rendering: painted board, units, panels, screens.
'use strict';

AB.W = 1280; AB.H = 800;
AB.images = {};
AB.loadImages = function () {
  const paths = ['assets/title-vale.jpg'];
  for (const c of AB.HERO_CLASSES) paths.push(c.portrait);
  for (const k in AB.FOE_TYPES) paths.push(AB.FOE_TYPES[k].portrait);
  for (const p of [...new Set(paths)]) { const img = new Image(); img.src = p; AB.images[p] = img; }
};

const FONT = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';
AB.tileCenter = (x, y) => ({ x: AB.BOARD_X + x * AB.TILE + AB.TILE / 2, y: AB.BOARD_Y + y * AB.TILE + AB.TILE / 2 });
// Deterministic per-tile hash for painted detail that never flickers.
function tileHash(x, y, n) { let h = (x * 374761393 + y * 668265263 + n * 2246822519) >>> 0; h = (h ^ (h >> 13)) * 1274126177 >>> 0; return ((h ^ (h >> 16)) >>> 0) / 4294967296; }

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function panel(ctx, x, y, w, h, fill) {
  rr(ctx, x, y, w, h, 10); ctx.fillStyle = fill || 'rgba(16,28,36,0.92)'; ctx.fill();
  ctx.strokeStyle = 'rgba(212,175,105,0.45)'; ctx.lineWidth = 1.5; ctx.stroke();
}
function text(ctx, s, x, y, size, color, align, weight) {
  ctx.font = (weight || 600) + ' ' + size + 'px ' + FONT;
  ctx.fillStyle = color; ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}
function wrapText(ctx, s, x, y, maxW, size, color, lineH) {
  ctx.font = '500 ' + size + 'px ' + FONT; ctx.fillStyle = color;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const words = s.split(' '); let line = '', yy = y;
  for (const w of words) {
    if (ctx.measureText(line + w).width > maxW && line) { ctx.fillText(line, x, yy); yy += lineH; line = ''; }
    line += w + ' ';
  }
  if (line) ctx.fillText(line, x, yy);
  return yy;
}
// Portrait clipped into a circle with a team ring.
function portraitCircle(ctx, unit, cx, cy, r, dim) {
  const img = AB.images[unit.portrait];
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  if (img && img.complete && img.naturalWidth) ctx.drawImage(img, cx - r, cy - r, r * 2, r * 2);
  else { ctx.fillStyle = unit.team === 'hero' ? '#2b5ea7' : '#8c2f2f'; ctx.fillRect(cx - r, cy - r, r * 2, r * 2); }
  if (dim) { ctx.fillStyle = 'rgba(10,14,18,0.55)'; ctx.fillRect(cx - r, cy - r, r * 2, r * 2); }
  if (unit.flash > 0) { ctx.fillStyle = 'rgba(255,70,50,' + (unit.flash * 0.55) + ')'; ctx.fillRect(cx - r, cy - r, r * 2, r * 2); }
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = unit.boss ? '#e8b34b' : unit.team === 'hero' ? '#57a7e8' : '#e85d4f';
  ctx.lineWidth = unit.boss ? 3.5 : 2.5; ctx.stroke();
}
function hpBar(ctx, x, y, w, unit) {
  const frac = Math.max(0, unit.hp / unit.maxHp);
  rr(ctx, x, y, w, 7, 3); ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fill();
  if (frac > 0) { rr(ctx, x + 1, y + 1, (w - 2) * frac, 5, 2);
    ctx.fillStyle = frac > 0.5 ? '#5ec95e' : frac > 0.25 ? '#e8b34b' : '#e84f4f'; ctx.fill(); }
}
function button(ctx, G, x, y, w, h, label, action, opts) {
  opts = opts || {};
  const hover = G.mouse.x >= x && G.mouse.x <= x + w && G.mouse.y >= y && G.mouse.y <= y + h;
  rr(ctx, x, y, w, h, 8);
  ctx.fillStyle = opts.disabled ? 'rgba(50,60,68,0.8)' : hover ? (opts.color || '#2e6da8') : (opts.color ? shade(opts.color) : '#1d425f');
  ctx.fill();
  ctx.strokeStyle = hover && !opts.disabled ? '#f2d492' : 'rgba(212,175,105,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, opts.size || 17, opts.disabled ? '#8a97a1' : '#f5ecd7', 'center', 700);
  if (!opts.disabled) G.buttons.push({ x, y, w, h, action });
}
function shade(hex) { return hex; } // base colour; hover uses the raw colour

// ---- painted terrain -------------------------------------------------------
function paintTile(ctx, state, x, y, t) {
  const px = AB.BOARD_X + x * AB.TILE, py = AB.BOARD_Y + y * AB.TILE, S = AB.TILE;
  const ch = state.rows[y][x];
  const v = tileHash(x, y, 1);
  const bases = { '.': ['#6d8f4c', '#5f8143'], '=': ['#8a7a5c', '#7d6e52'], 'F': ['#4d703e', '#426236'],
    'H': ['#7d8455', '#727a4c'], 'R': ['#2e6f8e', '#2a6582'], 'B': ['#9a8d76', '#8d8069'],
    'T': ['#6e7a6a', '#64705f'], 'U': ['#6f6a5e', '#655f54'], 'M': ['#5c6066', '#52565c'] };
  const grad = ctx.createLinearGradient(px, py, px, py + S);
  grad.addColorStop(0, bases[ch][0]); grad.addColorStop(1, bases[ch][1]);
  ctx.fillStyle = grad; ctx.fillRect(px, py, S, S);
  if ((x + y) % 2 === 0) { ctx.fillStyle = 'rgba(255,250,220,0.045)'; ctx.fillRect(px, py, S, S); }
  // grass / ground speckle
  for (let i = 0; i < 7; i++) {
    const gx = px + tileHash(x, y, 10 + i) * S, gy = py + tileHash(x, y, 30 + i) * S;
    ctx.fillStyle = 'rgba(255,255,230,' + (0.05 + tileHash(x, y, 50 + i) * 0.07) + ')';
    ctx.fillRect(gx, gy, 3, 2);
  }
  if (ch === 'F') { // pine trees
    for (let i = 0; i < 3; i++) {
      const tx = px + 12 + tileHash(x, y, 70 + i) * (S - 24), ty = py + 16 + tileHash(x, y, 90 + i) * (S - 26);
      ctx.fillStyle = '#4a3826'; ctx.fillRect(tx - 2, ty + 8, 4, 8);
      for (let l = 0; l < 3; l++) {
        ctx.fillStyle = ['#2c4f2e', '#35603a', '#3f7346'][l];
        ctx.beginPath();
        ctx.moveTo(tx, ty - 16 + l * 8); ctx.lineTo(tx - 11 + l * 2.5, ty + 2 + l * 6);
        ctx.lineTo(tx + 11 - l * 2.5, ty + 2 + l * 6); ctx.closePath(); ctx.fill();
      }
    }
  } else if (ch === 'H') { // hill contours + peak
    ctx.strokeStyle = 'rgba(60,64,38,0.55)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(px + S / 2, py + S * 0.72, S * (0.42 - i * 0.12), S * (0.2 - i * 0.055), 0, Math.PI, 0);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(240,235,210,0.8)';
    ctx.beginPath(); ctx.moveTo(px + S / 2, py + 10); ctx.lineTo(px + S / 2 - 7, py + 24);
    ctx.lineTo(px + S / 2 + 7, py + 24); ctx.closePath(); ctx.fill();
  } else if (ch === 'R') { // animated river
    ctx.strokeStyle = 'rgba(190,230,245,0.5)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 12 + i * 18, off = Math.sin(t / 500 + x + i * 2) * 4;
      ctx.beginPath(); ctx.moveTo(px + 4, wy + off);
      ctx.quadraticCurveTo(px + S / 2, wy - 5 + off, px + S - 4, wy + off); ctx.stroke();
    }
  } else if (ch === 'B') { // bridge planks + rails
    ctx.fillStyle = '#a89a7e'; ctx.fillRect(px, py + 6, S, S - 12);
    ctx.strokeStyle = 'rgba(70,58,40,0.6)'; ctx.lineWidth = 2;
    for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(px + i * S / 4, py + 6); ctx.lineTo(px + i * S / 4, py + S - 6); ctx.stroke(); }
    ctx.fillStyle = '#6d5b40'; ctx.fillRect(px, py + 2, S, 5); ctx.fillRect(px, py + S - 7, S, 5);
  } else if (ch === '=') { // road stones
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = 'rgba(210,195,165,' + (0.25 + tileHash(x, y, 110 + i) * 0.3) + ')';
      ctx.beginPath();
      ctx.ellipse(px + 8 + tileHash(x, y, 120 + i) * (S - 16), py + 8 + tileHash(x, y, 140 + i) * (S - 16), 6, 4, v, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (ch === 'T') { // fort walls + tower + banner
    ctx.fillStyle = '#8d9296'; ctx.fillRect(px + 6, py + 14, S - 12, S - 20);
    ctx.fillStyle = '#7a7f84';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 8 + i * 13, py + 8, 8, 8);
    ctx.fillStyle = '#5d4a36'; ctx.fillRect(px + S / 2 - 7, py + S - 26, 14, 20);
    ctx.fillStyle = '#2b5ea7';
    ctx.beginPath(); ctx.moveTo(px + S / 2, py + 2); ctx.lineTo(px + S / 2 + 13, py + 7);
    ctx.lineTo(px + S / 2, py + 12); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#3c3c3c'; ctx.beginPath(); ctx.moveTo(px + S / 2, py + 2); ctx.lineTo(px + S / 2, py + 16); ctx.stroke();
  } else if (ch === 'U') { // broken columns
    for (let i = 0; i < 3; i++) {
      const cx = px + 12 + i * 18, chh = 16 + tileHash(x, y, 160 + i) * 22;
      ctx.fillStyle = '#a39a8a'; ctx.fillRect(cx, py + S - 10 - chh, 9, chh);
      ctx.fillStyle = '#8d8474'; ctx.fillRect(cx - 2, py + S - 13 - chh, 13, 5);
    }
    ctx.fillStyle = 'rgba(60,55,45,0.5)'; ctx.fillRect(px + 6, py + S - 12, S - 12, 4);
  } else if (ch === 'M') { // crag
    ctx.fillStyle = '#6d7278';
    ctx.beginPath(); ctx.moveTo(px + 6, py + S - 6); ctx.lineTo(px + S / 2, py + 6);
    ctx.lineTo(px + S - 6, py + S - 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8ecf0';
    ctx.beginPath(); ctx.moveTo(px + S / 2 - 8, py + 20); ctx.lineTo(px + S / 2, py + 6);
    ctx.lineTo(px + S / 2 + 8, py + 20); ctx.lineTo(px + S / 2, py + 15); ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(20,30,24,0.35)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, S - 1, S - 1);
}

// ---- board + units ---------------------------------------------------------
function drawBoard(ctx, G, t) {
  const state = G.state;
  ctx.save();
  if (G.shake > 0) ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
  // board frame
  rr(ctx, AB.BOARD_X - 8, AB.BOARD_Y - 8, AB.COLS * AB.TILE + 16, AB.ROWS * AB.TILE + 16, 12);
  ctx.fillStyle = '#14222b'; ctx.fill();
  ctx.strokeStyle = 'rgba(212,175,105,0.7)'; ctx.lineWidth = 2; ctx.stroke();
  for (let y = 0; y < AB.ROWS; y++) for (let x = 0; x < AB.COLS; x++) paintTile(ctx, state, x, y, t);
  const pulse = 0.55 + Math.sin(t / 280) * 0.18;
  // attack-range tiles (red) under movement tiles (blue)
  if (G.threat) for (const k of G.threat) {
    const [x, y] = k.split(',').map(Number);
    if (G.reachable && G.reachable.has(k)) continue;
    ctx.fillStyle = 'rgba(232,72,58,' + (pulse * 0.72) + ')';
    ctx.fillRect(AB.BOARD_X + x * AB.TILE + 2, AB.BOARD_Y + y * AB.TILE + 2, AB.TILE - 4, AB.TILE - 4);
    ctx.strokeStyle = 'rgba(255,140,120,0.75)'; ctx.lineWidth = 1.5;
    ctx.strokeRect(AB.BOARD_X + x * AB.TILE + 2.5, AB.BOARD_Y + y * AB.TILE + 2.5, AB.TILE - 5, AB.TILE - 5);
  }
  if (G.reachable) for (const node of G.reachable.values()) {
    ctx.fillStyle = 'rgba(64,150,235,' + (pulse * 0.34) + ')';
    ctx.fillRect(AB.BOARD_X + node.x * AB.TILE + 2, AB.BOARD_Y + node.y * AB.TILE + 2, AB.TILE - 4, AB.TILE - 4);
    ctx.strokeStyle = 'rgba(170,215,255,0.8)'; ctx.lineWidth = 1.5;
    ctx.strokeRect(AB.BOARD_X + node.x * AB.TILE + 2.5, AB.BOARD_Y + node.y * AB.TILE + 2.5, AB.TILE - 5, AB.TILE - 5);
  }
  if (G.targetTiles) for (const tile of G.targetTiles) {
    ctx.fillStyle = G.mode === 'ability' && G.selected && G.selected.ability.kind === 'ally'
      ? 'rgba(90,220,140,0.45)' : 'rgba(255,120,60,' + (pulse * 0.55) + ')';
    ctx.fillRect(AB.BOARD_X + tile.x * AB.TILE + 2, AB.BOARD_Y + tile.y * AB.TILE + 2, AB.TILE - 4, AB.TILE - 4);
  }
  if (G.areaPreview) for (const tile of G.areaPreview) {
    ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 3;
    ctx.strokeRect(AB.BOARD_X + tile.x * AB.TILE + 3, AB.BOARD_Y + tile.y * AB.TILE + 3, AB.TILE - 6, AB.TILE - 6);
  }
  // hover path dots
  if (G.hoverPath && G.hoverPath.length > 1) {
    ctx.fillStyle = 'rgba(255,240,200,0.95)';
    for (const p of G.hoverPath.slice(1)) {
      const c = AB.tileCenter(p.x, p.y);
      ctx.beginPath(); ctx.arc(c.x, c.y, 5, 0, Math.PI * 2); ctx.fill();
    }
  }
  // units, sorted by row for overlap sanity
  const units = [...state.units].filter(u => !u.dead).sort((a, b) => a.py - b.py);
  for (const u of units) drawUnit(ctx, G, u, t);
  // cursor
  if (G.cursor && G.screen === 'battle') {
    const px = AB.BOARD_X + G.cursor.x * AB.TILE, py = AB.BOARD_Y + G.cursor.y * AB.TILE;
    ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 3;
    const L = 14;
    for (const [cx, cy, sx, sy] of [[px, py, 1, 1], [px + AB.TILE, py, -1, 1], [px, py + AB.TILE, 1, -1], [px + AB.TILE, py + AB.TILE, -1, -1]]) {
      ctx.beginPath(); ctx.moveTo(cx + sx * L, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + sy * L); ctx.stroke();
    }
  }
  // projectiles, particles, floating numbers
  for (const p of G.projectiles) {
    ctx.strokeStyle = p.color; ctx.lineWidth = 3; ctx.beginPath();
    ctx.moveTo(p.x - p.vx * 0.05, p.y - p.vy * 0.05); ctx.lineTo(p.x, p.y); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2); ctx.fill();
  }
  for (const p of G.particles) {
    ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of G.floaters) {
    ctx.globalAlpha = Math.min(1, f.life * 1.6);
    text(ctx, f.text, f.x, f.y, f.size || 24, f.color, 'center', 800);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawUnit(ctx, G, u, t) {
  const cx = AB.BOARD_X + u.px * AB.TILE + AB.TILE / 2;
  const bob = u.acted ? 0 : Math.sin(t / 420 + u.id * 1.7) * 1.6;
  const cy = AB.BOARD_Y + u.py * AB.TILE + AB.TILE / 2 - 3 + bob;
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 25, 20, 6, 0, 0, Math.PI * 2); ctx.fill();
  if (G.selected === u) {
    ctx.strokeStyle = 'rgba(255,211,77,' + (0.7 + Math.sin(t / 200) * 0.3) + ')';
    ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, 29, 0, Math.PI * 2); ctx.stroke();
  }
  portraitCircle(ctx, u, cx, cy, 23, u.acted && u.team === 'hero');
  // class glyph badge
  ctx.beginPath(); ctx.arc(cx + 18, cy + 16, 10, 0, Math.PI * 2);
  ctx.fillStyle = u.team === 'hero' ? '#1d425f' : '#5f1d1d'; ctx.fill();
  ctx.strokeStyle = '#d4af69'; ctx.lineWidth = 1.2; ctx.stroke();
  text(ctx, u.glyph, cx + 18, cy + 17, 12, '#f5ecd7', 'center', 700);
  if (u.boss) text(ctx, '♛', cx, cy - 33, 20, '#e8b34b', 'center', 800);
  if (u.guardBonus > 0) text(ctx, '🛡', cx - 19, cy - 18, 14, '#bfe0ff', 'center', 700);
  hpBar(ctx, cx - 23, cy + 26, 46, u);
  text(ctx, u.hp + '', cx, cy + 30, 10, '#fff', 'center', 800);
}

// ---- top bar with turn order ----------------------------------------------
function drawTopBar(ctx, G) {
  const state = G.state, ch = AB.CHAPTERS[state.chapter];
  panel(ctx, 16, 10, 1248, 74);
  text(ctx, 'ASHEN BANNER', 34, 32, 21, '#f2d492', 'left', 800);
  text(ctx, ch.title, 34, 58, 14, '#b9cdd8', 'left', 600);
  const phaseLabel = state.phase === 'player' ? 'PLAYER PHASE' : 'ENEMY PHASE';
  rr(ctx, 330, 22, 168, 30, 15);
  ctx.fillStyle = state.phase === 'player' ? '#1d5f8a' : '#8a2a1d'; ctx.fill();
  text(ctx, phaseLabel, 414, 38, 15, '#fff', 'center', 800);
  text(ctx, 'Turn ' + state.turn, 414, 66, 14, '#b9cdd8', 'center', 700);
  text(ctx, 'Objective: ' + ch.objective, 516, 73, 12.5, '#e8dfc8', 'left', 600);
  // turn order: every living unit by speed, acted ones dimmed
  text(ctx, 'TURN ORDER', 516, 20, 11, '#8fa8b5', 'left', 800);
  const order = [...AB.aliveUnits(state)].sort((a, b) => b.spd - a.spd || a.id - b.id);
  order.forEach((u, i) => {
    const spacing = Math.min(46, 584 / Math.max(1, order.length - 1));
    const cx = 536 + i * spacing, cy = 42;
    const active = (state.phase === 'player') === (u.team === 'hero') && !u.acted;
    if (active) { ctx.beginPath(); ctx.arc(cx, cy, 19, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 2.5; ctx.stroke(); }
    portraitCircle(ctx, u, cx, cy, 16, u.acted);
    text(ctx, u.spd + '', cx + 13, cy + 13, 10, '#f2d492', 'center', 800);
  });
  text(ctx, '⚔ ' + AB.aliveUnits(state, 'foe').length + ' foes left', 1210, 32, 15, '#f0b8ae', 'right', 700);
}

// ---- right panel: unit card, terrain, menu / forecast ----------------------
function drawUnitCard(ctx, G, unit, x, y, w) {
  panel(ctx, x, y, w, 196);
  const img = AB.images[unit.portrait];
  ctx.save(); rr(ctx, x + 12, y + 12, 104, 104, 10); ctx.clip();
  if (img && img.complete && img.naturalWidth) ctx.drawImage(img, x + 12, y + 12, 104, 104);
  ctx.restore();
  rr(ctx, x + 12, y + 12, 104, 104, 10);
  ctx.strokeStyle = unit.team === 'hero' ? '#57a7e8' : '#e85d4f'; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, unit.name + (unit.boss ? ' ♛' : ''), x + 130, y + 28, 22, '#f5ecd7', 'left', 800);
  text(ctx, unit.cls + ' · ' + unit.weapon, x + 130, y + 52, 14, '#b9cdd8', 'left', 600);
  text(ctx, 'HP ' + unit.hp + ' / ' + unit.maxHp, x + 130, y + 78, 16, '#fff', 'left', 800);
  hpBar(ctx, x + 130, y + 92, w - 146, unit);
  const stats = [['ATK', unit.atk], ['DEF', AB.effectiveDef(G.state, unit)], ['SPD', unit.spd],
                 ['MOV', unit.move], ['RNG', unit.minR + '–' + unit.maxR],
                 ['TEAM', unit.team === 'hero' ? 'Vale' : 'Ashen']];
  stats.forEach(([k, v], i) => {
    const sx = x + 16 + (i % 3) * ((w - 32) / 3), sy = y + 140 + ((i / 3) | 0) * 30;
    text(ctx, k, sx, sy, 12, '#8fa8b5', 'left', 800);
    text(ctx, v + '', sx + 44, sy, 16, '#f5ecd7', 'left', 800);
  });
  if (unit.ability) {
    const ready = unit.cd <= 0;
    text(ctx, '✦ ' + unit.ability.name + (ready ? ' — ready' : ' — ' + unit.cd + ' turns'),
      x + 16, y + 185, 13.5, ready ? '#ffd34d' : '#8fa8b5', 'left', 700);
  }
}

function drawRightPanel(ctx, G) {
  const x = 808, w = 448;
  const focus = G.forecast ? G.forecast.defender : (G.selected || G.hoverUnit);
  if (focus) drawUnitCard(ctx, G, focus, x, 96, w);
  else {
    panel(ctx, x, 96, w, 196);
    text(ctx, 'The Ember Vale', x + 18, 126, 22, '#f2d492', 'left', 800);
    wrapText(ctx, AB.CHAPTERS[G.state.chapter].intro, x + 18, 156, w - 36, 15, '#d8e4ea', 22);
    text(ctx, 'Click a blue-ringed hero to move and strike.', x + 18, 252, 14.5, '#ffd34d', 'left', 700);
  }
  // terrain card
  const terrTile = G.cursor || (focus ? { x: focus.x, y: focus.y } : null);
  panel(ctx, x, 304, w, 74);
  if (terrTile) {
    const terr = AB.terrainAt(G.state, terrTile.x, terrTile.y);
    text(ctx, '⛰ ' + terr.name, x + 16, 326, 17, '#f5ecd7', 'left', 800);
    text(ctx, terr.blurb, x + 16, 354, 14, '#b9cdd8', 'left', 600);
  }
  // action area
  const ay = 390;
  if (G.forecast) drawForecast(ctx, G, x, ay, w);
  else if (G.menu) drawActionMenu(ctx, G, x, ay, w);
  else if (G.mode === 'ability' || G.mode === 'attack') {
    panel(ctx, x, ay, w, 264);
    const a = G.selected.ability;
    text(ctx, G.mode === 'attack' ? '⚔ Choose a target' : '✦ ' + a.name, x + 18, ay + 34, 21, '#ffd34d', 'left', 800);
    wrapText(ctx, G.mode === 'attack'
      ? 'Click a highlighted enemy to see the damage forecast before you strike.'
      : a.text, x + 18, ay + 72, w - 36, 15.5, '#d8e4ea', 23);
    button(ctx, G, x + 18, ay + 196, 180, 46, '← Back (Esc)', 'back');
  } else {
    panel(ctx, x, ay, w, 264);
    text(ctx, 'Squad of the Vale', x + 18, ay + 30, 18, '#f2d492', 'left', 800);
    AB.aliveUnits(G.state, 'hero').forEach((u, i) => {
      const sy = ay + 62 + i * 33;
      portraitCircle(ctx, u, x + 34, sy, 13, u.acted);
      text(ctx, u.name + ' · ' + u.cls, x + 56, sy, 14.5, u.acted ? '#7d8b94' : '#eef3f6', 'left', 700);
      text(ctx, u.hp + '/' + u.maxHp + (u.acted ? '  ✓ done' : ''), x + w - 18, sy, 14,
        u.acted ? '#7d8b94' : '#9fd89f', 'right', 700);
    });
  }
}

function drawActionMenu(ctx, G, x, y, w) {
  const u = G.selected;
  panel(ctx, x, y, w, 264);
  text(ctx, u.name + ' — orders', x + 18, y + 32, 20, '#f2d492', 'left', 800);
  const foesInRange = AB.aliveUnits(G.state, 'foe').some(f => {
    const d = AB.manhattan(u.x, u.y, f.x, f.y); return d >= u.minR && d <= u.maxR;
  });
  button(ctx, G, x + 18, y + 58, w - 36, 48, '⚔  Attack' + (foesInRange ? '' : '  (no foe in range)'),
    'menu-attack', { disabled: !foesInRange, color: '#8a2a1d', size: 18 });
  const ab = u.ability;
  button(ctx, G, x + 18, y + 116, w - 36, 48,
    '✦  ' + ab.name + (u.cd > 0 ? '  (' + u.cd + ' turns)' : ''), 'menu-ability',
    { disabled: u.cd > 0, color: '#5b3a8a', size: 18 });
  wrapText(ctx, ab.text, x + 18, y + 182, w - 36, 13.5, '#b9cdd8', 19);
  button(ctx, G, x + 18, y + 204, (w - 48) / 2, 44, '↩ Undo move', 'menu-undo', { disabled: !G.undoPos });
  button(ctx, G, x + 30 + (w - 48) / 2, y + 204, (w - 48) / 2, 44, '✓ Wait', 'menu-wait', { color: '#2e6da8' });
}

function drawForecast(ctx, G, x, y, w) {
  const { attacker, defender, fc, abilityName } = G.forecast;
  panel(ctx, x, y, w, 264, 'rgba(38,24,20,0.95)');
  text(ctx, '⚔ ' + (abilityName || 'Damage forecast'), x + 18, y + 30, 20, '#ffd34d', 'left', 800);
  portraitCircle(ctx, attacker, x + 52, y + 86, 30, false);
  text(ctx, attacker.name, x + 52, y + 132, 13.5, '#cfe6ff', 'center', 700);
  text(ctx, attacker.hp + ' HP', x + 52, y + 150, 13, '#9fd89f', 'center', 700);
  text(ctx, '➜', x + w / 2, y + 86, 30, '#ffd34d', 'center', 800);
  portraitCircle(ctx, defender, x + w - 52, y + 86, 30, false);
  text(ctx, defender.name, x + w - 52, y + 132, 13.5, '#ffd2c9', 'center', 700);
  text(ctx, defender.hp + ' HP', x + w - 52, y + 150, 13, '#f0a49a', 'center', 700);
  const kill = fc.strike.dmg >= defender.hp;
  text(ctx, 'Hit ' + fc.strike.hit + '%    Damage ' + fc.strike.dmg +
    (kill ? '   ☠ LETHAL' : ''), x + w / 2, y + 178, 18, kill ? '#ff8a70' : '#f5ecd7', 'center', 800);
  text(ctx, fc.counter
    ? 'Counter: ' + fc.counter.hit + '% for ' + fc.counter.dmg + ' damage'
    : 'No counterattack', x + w / 2, y + 202, 14.5, '#b9cdd8', 'center', 600);
  button(ctx, G, x + 18, y + 216, (w - 48) / 2, 40, '⚔ Strike!', 'forecast-confirm', { color: '#8a2a1d' });
  button(ctx, G, x + 30 + (w - 48) / 2, y + 216, (w - 48) / 2, 40, '← Back', 'back');
}

// ---- bottom bar ------------------------------------------------------------
function drawBottomBar(ctx, G) {
  panel(ctx, 16, 668, 1248, 118);
  const lines = G.state.log.slice(-3);
  lines.forEach((line, i) =>
    text(ctx, '• ' + line, 36, 694 + i * 26, 14.5, i === lines.length - 1 ? '#eef3f6' : '#93a9b5', 'left', 600));
  text(ctx, G.hint || '', 36, 772, 13.5, '#ffd34d', 'left', 600);
  const canEnd = G.state.phase === 'player' && !G.busy && G.screen === 'battle';
  button(ctx, G, 872, 688, 180, 52, 'End Turn ⏭', 'end-turn', { disabled: !canEnd, color: '#2e6da8', size: 18 });
  button(ctx, G, 1064, 688, 84, 52, '? Help', 'help');
  button(ctx, G, 1158, 688, 84, 52, AB.Audio.muted ? '🔇 Off' : '🔊 On', 'mute');
  button(ctx, G, 872, 748, 180, 30, 'Restart chapter', 'restart', { size: 13 });
  text(ctx, 'Space end turn · Tab next hero', 1064, 756, 11.5, '#7d8b94', 'left', 600);
  text(ctx, 'Esc cancel · M mute · Enter confirm', 1064, 773, 11.5, '#7d8b94', 'left', 600);
}

// ---- full screens ----------------------------------------------------------
function drawTitle(ctx, G, t) {
  const img = AB.images['assets/title-vale.jpg'];
  if (img && img.complete && img.naturalWidth) ctx.drawImage(img, 0, 0, AB.W, AB.H);
  const grad = ctx.createLinearGradient(0, 0, 0, AB.H);
  grad.addColorStop(0, 'rgba(6,14,20,0.55)'); grad.addColorStop(0.55, 'rgba(6,14,20,0.15)');
  grad.addColorStop(1, 'rgba(6,14,20,0.88)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, AB.W, AB.H);
  // drifting embers
  for (let i = 0; i < 40; i++) {
    const ex = (tileHash(i, 7, 3) * AB.W + t / 30 * (0.4 + tileHash(i, 7, 4))) % AB.W;
    const ey = AB.H - ((t / 22 * (0.5 + tileHash(i, 7, 5)) + tileHash(i, 7, 6) * AB.H) % AB.H);
    ctx.fillStyle = 'rgba(255,170,80,' + (0.25 + tileHash(i, 7, 8) * 0.5) + ')';
    ctx.beginPath(); ctx.arc(ex, ey, 1.6 + tileHash(i, 7, 9) * 2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 18;
  text(ctx, 'ASHEN BANNER', AB.W / 2, 128, 84, '#f2d492', 'center', 800);
  text(ctx, 'T A C T I C S   O F   T H E   E M B E R   V A L E', AB.W / 2, 182, 24, '#e8dfc8', 'center', 700);
  ctx.restore();
  text(ctx, 'Lead six heroes across three battles — bridge, ruins and the warlord\'s fort.',
    AB.W / 2, 224, 18, '#d8e4ea', 'center', 600);
  // hero roster
  AB.HERO_CLASSES.forEach((c, i) => {
    const cx = AB.W / 2 + (i - 2.5) * 118, cy = 512;
    const fake = { portrait: c.portrait, team: 'hero', flash: 0, boss: false };
    portraitCircle(ctx, fake, cx, cy, 46, false);
    text(ctx, c.name, cx, cy + 66, 15, '#f5ecd7', 'center', 800);
    text(ctx, c.cls, cx, cy + 86, 13, '#b9cdd8', 'center', 600);
  });
  // difficulty + start
  text(ctx, 'Difficulty', AB.W / 2 - 190, 648, 15, '#b9cdd8', 'center', 800);
  ['Story', 'Knight', 'Warlord'].forEach((d, i) => {
    const bx = AB.W / 2 - 300 + i * 128;
    button(ctx, G, bx, 668, 116, 42, (G.difficulty === i ? '● ' : '') + d, 'diff-' + i,
      { color: G.difficulty === i ? '#8a6a1d' : '#1d425f' });
  });
  button(ctx, G, AB.W / 2 + 130, 652, 230, 58, '⚔  Begin the campaign', 'start', { color: '#8a2a1d', size: 19 });
  button(ctx, G, AB.W / 2 + 130, 720, 230, 40, '? How to play', 'help', { size: 15 });
}

function drawEndScreen(ctx, G) {
  drawBattle(ctx, G, performance.now());
  ctx.fillStyle = 'rgba(5,10,14,0.72)'; ctx.fillRect(0, 0, AB.W, AB.H);
  const s = G.state, x = AB.W / 2 - 330, y = 150, w = 660, h = 470;
  panel(ctx, x, y, w, h, 'rgba(16,28,36,0.97)');
  const img = AB.images['assets/title-vale.jpg'];
  ctx.save(); rr(ctx, x + 18, y + 18, w - 36, 170, 10); ctx.clip();
  if (img && img.complete && img.naturalWidth) ctx.drawImage(img, x + 18, y + 18, w - 36, 340);
  ctx.restore();
  const won = G.screen === 'victory' || G.screen === 'chapter-clear';
  const title = G.screen === 'victory' ? '🏆 THE VALE IS FREE'
    : G.screen === 'chapter-clear' ? '⚑ CHAPTER CLEAR' : '☠ THE BANNER FALLS';
  text(ctx, title, AB.W / 2, y + 228, 40, won ? '#f2d492' : '#f0a49a', 'center', 800);
  const msg = G.screen === 'victory'
    ? 'Kharzul is defeated and the Ashen Banner burns. The Ember Vale breathes again.'
    : G.screen === 'chapter-clear'
      ? 'The field is yours. Your heroes rest, mend their wounds and grow stronger (+3 HP, +1 ATK).'
      : 'Your squad has fallen. The Vale remembers those who stood on the bridge.';
  wrapText(ctx, msg, x + 60, y + 272, w - 120, 16, '#d8e4ea', 23);
  const stars = '★★★'.slice(0, G.rating) + '☆☆☆'.slice(0, 3 - G.rating);
  text(ctx, 'Rating  ' + stars + '    Turns ' + s.totalTurns + '    Heroes standing ' +
    AB.aliveUnits(s, 'hero').length + '/6    Foes felled ' + s.kills,
    AB.W / 2, y + 330, 17, '#f5ecd7', 'center', 800);
  if (G.screen === 'chapter-clear')
    button(ctx, G, AB.W / 2 - 150, y + 366, 300, 56, '➜  Next chapter', 'next-chapter', { color: '#8a2a1d', size: 19 });
  else if (G.screen === 'victory')
    button(ctx, G, AB.W / 2 - 150, y + 366, 300, 56, '↻  Play again', 'play-again', { color: '#8a2a1d', size: 19 });
  else
    button(ctx, G, AB.W / 2 - 150, y + 366, 300, 56, '↻  Retry chapter', 'retry', { color: '#8a2a1d', size: 19 });
}

function drawHelp(ctx, G) {
  ctx.fillStyle = 'rgba(5,10,14,0.8)'; ctx.fillRect(0, 0, AB.W, AB.H);
  const x = AB.W / 2 - 420, y = 90, w = 840, h = 620;
  panel(ctx, x, y, w, h, 'rgba(16,28,36,0.98)');
  text(ctx, 'How to play — Ashen Banner', AB.W / 2, y + 42, 28, '#f2d492', 'center', 800);
  const lines = [
    ['Goal', 'Win all three chapters. Rout the raiders, defeat Commander Vex, then Warlord Kharzul.'],
    ['Your turn', 'Click a hero: blue tiles are movement (Dijkstra over terrain costs), red tiles are attack range.'],
    ['', 'Click a blue tile to move, then Attack, use the hero\'s Ability, Undo, or Wait.'],
    ['Forecast', 'Attacking first shows hit %, damage and the enemy counterattack. Nothing is hidden.'],
    ['Terrain', 'Forest +1 DEF/+20 avoid · Hill +1 DEF, +10 hit · Fort +2 DEF and heals · Ruins +2 DEF.'],
    ['', 'Rivers and crags block movement — fight for the bridge.'],
    ['Abilities', 'Shield Wall, Arrow Volley, Fireball (area), Mend, Ember Charge, Backstab — each on cooldown.'],
    ['Turn order', 'The top bar lists every unit by SPD. Gold rings can still act this phase.'],
    ['Keys', 'Arrows/WASD move cursor · Enter confirm · Esc cancel · Tab next hero · Space end turn · M mute.'],
    ['Enemy AI', 'Foes focus wounded heroes and your cleric, seek cover, and bosses hold until you approach.'],
  ];
  lines.forEach(([k, v], i) => {
    text(ctx, k, x + 40, y + 96 + i * 44, 16, '#ffd34d', 'left', 800);
    text(ctx, v, x + 170, y + 96 + i * 44, 15.5, '#eef3f6', 'left', 600);
  });
  button(ctx, G, AB.W / 2 - 110, y + h - 72, 220, 48, 'Close (Esc)', 'close-help', { color: '#2e6da8' });
}

function drawBanner(ctx, G) {
  if (!G.banner) return;
  const a = Math.min(1, G.banner.t * 3) * Math.min(1, (2.2 - G.banner.t) * 2);
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = Math.max(0, a);
  const bw = 560, bx = AB.BOARD_X + (AB.COLS * AB.TILE - bw) / 2, by = 330;
  rr(ctx, bx, by, bw, 92, 14);
  ctx.fillStyle = G.banner.color; ctx.fill();
  ctx.strokeStyle = '#f2d492'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, G.banner.title, bx + bw / 2, by + 34, 34, '#fff', 'center', 800);
  text(ctx, G.banner.sub || '', bx + bw / 2, by + 66, 16, '#e8dfc8', 'center', 600);
  ctx.restore();
}

function drawBattle(ctx, G, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, AB.H);
  grad.addColorStop(0, '#16262f'); grad.addColorStop(1, '#0b141a');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, AB.W, AB.H);
  drawTopBar(ctx, G);
  drawBoard(ctx, G, t);
  drawRightPanel(ctx, G);
  drawBottomBar(ctx, G);
  drawBanner(ctx, G);
}

// Entry point called every animation frame by main.js.
AB.draw = function (ctx, G, t) {
  G.buttons = [];
  if (G.screen === 'title') drawTitle(ctx, G, t);
  else if (G.screen === 'battle') drawBattle(ctx, G, t);
  else drawEndScreen(ctx, G);
  if (G.help) drawHelp(ctx, G);
};
