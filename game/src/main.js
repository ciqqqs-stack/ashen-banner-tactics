// Ashen Banner — game state, turn flow, input, animation and chapter logic.
'use strict';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
AB.loadImages();

const G = {
  screen: 'title', difficulty: 1, help: false, busy: false,
  mouse: { x: -1, y: -1 }, buttons: [], state: null,
  selected: null, reachable: null, threat: null, targetTiles: null,
  areaPreview: null, hoverPath: null, cursor: null, hoverUnit: null,
  mode: 'idle', menu: false, forecast: null, undoPos: null,
  particles: [], floaters: [], projectiles: [], shake: 0, banner: null,
  hint: '', rating: 3, heroLevel: 0,
};
window.__AB = { G, AB };

const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---- campaign / chapter setup ----------------------------------------------
function startChapter(index) {
  const ch = AB.CHAPTERS[index];
  const state = {
    chapter: index, rows: ch.rows, units: [], turn: 1, phase: 'player',
    log: [], rng: AB.makeRng((Date.now() % 2147483647) || 7),
    totalTurns: G.state ? G.state.totalTurns : 0,
    kills: G.state ? G.state.kills : 0, reinforced: false,
  };
  AB.HERO_CLASSES.forEach((c, i) =>
    state.units.push(AB.makeUnit(c, 'hero', ch.heroes[i][0], ch.heroes[i][1], G.heroLevel)));
  for (const [type, x, y] of ch.foes) state.units.push(makeFoe(type, x, y));
  G.state = state;
  clearSelection();
  AB.log(state, ch.title + ' — ' + ch.objective);
  AB.log(state, 'Your move, commander. Click a hero to see movement (blue) and attack range (red).');
  G.hint = 'Click a hero · blue = move · red = attack range';
  showBanner('PLAYER PHASE', ch.objective, 'rgba(20,70,110,0.94)');
}
function makeFoe(type, x, y) {
  const u = AB.makeUnit(AB.FOE_TYPES[type], 'foe', x, y, 0);
  if (G.difficulty === 0) { u.maxHp = Math.round(u.maxHp * 0.85); u.hp = u.maxHp; u.atk -= 1; }
  if (G.difficulty === 2) { u.maxHp = Math.round(u.maxHp * 1.2); u.hp = u.maxHp; u.atk += 2; }
  return u;
}
function showBanner(title, sub, color) { G.banner = { title, sub, color, t: 0 }; }
function clearSelection() {
  G.selected = null; G.reachable = null; G.threat = null; G.targetTiles = null;
  G.areaPreview = null; G.hoverPath = null; G.menu = false; G.forecast = null;
  G.mode = 'idle'; G.undoPos = null;
}

// ---- selection and orders ----------------------------------------------------
function selectUnit(unit) {
  G.selected = unit; G.menu = false; G.forecast = null; G.mode = 'move';
  G.reachable = AB.reachableTiles(G.state, unit);
  G.threat = AB.threatenedTiles(G.state, unit, G.reachable);
  G.targetTiles = null; G.undoPos = null;
  G.cursor = { x: unit.x, y: unit.y };
  G.hint = unit.name + ': click a blue tile to move, a red-ringed foe to attack, Esc to cancel.';
  AB.Audio.sfx('select');
}
function openActionMenu() {
  G.menu = true; G.mode = 'menu'; G.reachable = null; G.threat = null;
  G.targetTiles = null; G.hoverPath = null;
  G.hint = 'Choose orders for ' + G.selected.name + '.';
}
function openForecast(attacker, defender, bonus, abilityName) {
  G.forecast = { attacker, defender, bonus: bonus || 0, abilityName: abilityName || null,
    fc: AB.forecastCombat(G.state, attacker, defender, bonus || 0) };
  G.menu = false; G.mode = 'forecast';
  AB.Audio.sfx('select');
}
function finishHeroTurn(unit) {
  unit.acted = true;
  clearSelection();
  if (checkChapterEnd()) return;
  const left = AB.aliveUnits(G.state, 'hero').filter(u => !u.acted);
  if (!left.length) { G.hint = 'All heroes have acted — enemy phase.'; setTimeout(endPlayerTurn, 650); }
  else G.hint = left.length + ' hero(es) still to act. Tab jumps to the next.';
}

// ---- animation helpers -------------------------------------------------------
async function animateMove(unit, path) {
  if (path.length < 2) return;
  unit.movedTiles = path.length - 1;
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1], to = path[i], steps = 9;
    AB.Audio.sfx('move');
    for (let s = 1; s <= steps; s++) {
      unit.px = from.x + (to.x - from.x) * s / steps;
      unit.py = from.y + (to.y - from.y) * s / steps;
      await sleep(16);
    }
  }
  unit.x = path[path.length - 1].x; unit.y = path[path.length - 1].y;
  unit.px = unit.x; unit.py = unit.y;
}
function spawnParticles(x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = (0.3 + Math.random()) * (speed || 90);
    G.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40,
      r: 2 + Math.random() * 3.5, life: 0.7 + Math.random() * 0.5, color });
  }
}
function floater(x, y, text, color, size) {
  G.floaters.push({ x, y, text, color, size: size || 26, life: 1.15 });
}
async function animateProjectile(from, to, color) {
  const a = AB.tileCenter(from.x, from.y), b = AB.tileCenter(to.x, to.y);
  const p = { x: a.x, y: a.y - 8, vx: 0, vy: 0, color };
  G.projectiles.push(p);
  const steps = 16;
  for (let s = 1; s <= steps; s++) {
    const k = s / steps;
    p.x = a.x + (b.x - a.x) * k;
    p.y = a.y - 8 + (b.y - 8 - (a.y - 8)) * k - Math.sin(k * Math.PI) * 34;
    p.vx = (b.x - a.x) / steps * 60; p.vy = (b.y - a.y) / steps * 60;
    await sleep(16);
  }
  G.projectiles = G.projectiles.filter(q => q !== p);
}
async function animateLunge(unit, target) {
  const dx = Math.sign(target.x - unit.x) * 0.32, dy = Math.sign(target.y - unit.y) * 0.32;
  for (let s = 0; s <= 6; s++) { unit.px = unit.x + dx * s / 6; unit.py = unit.y + dy * s / 6; await sleep(16); }
  for (let s = 6; s >= 0; s--) { unit.px = unit.x + dx * s / 6; unit.py = unit.y + dy * s / 6; await sleep(16); }
  unit.px = unit.x; unit.py = unit.y;
}

// One strike with full presentation. Returns true if defender died.
async function performStrike(attacker, defender, bonus, label) {
  const dist = AB.manhattan(attacker.x, attacker.y, defender.x, defender.y);
  const ranged = dist > 1;
  AB.Audio.sfx(attacker.key === 'mage' || attacker.cls === 'Pyromancer' || attacker.cls === 'Cult Captain'
    ? 'magic' : ranged ? 'bow' : 'sword');
  if (ranged) await animateProjectile(attacker, defender,
    attacker.team === 'hero' ? '#ffd34d' : '#ff8a70');
  else await animateLunge(attacker, defender);
  const result = AB.rollStrike(G.state, attacker, defender, bonus);
  const c = AB.tileCenter(defender.x, defender.y);
  if (!result.hit) {
    floater(c.x, c.y - 38, 'MISS', '#cfe0ea', 22); AB.Audio.sfx('miss');
    AB.log(G.state, attacker.name + ' missed ' + defender.name + '.');
    await sleep(380); return false;
  }
  const died = AB.applyDamage(G.state, defender, result.dmg, attacker.name);
  spawnParticles(c.x, c.y - 6, result.crit ? '#ffd34d' : '#ff6a55', result.crit ? 34 : 20, 130);
  floater(c.x, c.y - 42, (result.crit ? 'CRIT ' : '') + '-' + result.dmg,
    result.crit ? '#ffd34d' : '#ff9a85', result.crit ? 32 : 26);
  if (label) floater(c.x, c.y - 72, label, '#f2d492', 17);
  G.shake = result.crit ? 9 : 5;
  AB.Audio.sfx('hit');
  AB.log(G.state, attacker.name + ' hit ' + defender.name + ' for ' + result.dmg +
    (result.crit ? ' (critical!)' : '') + '.');
  if (died) {
    AB.Audio.sfx('death');
    spawnParticles(c.x, c.y, '#e8dfc8', 40, 110);
    if (defender.team === 'foe') G.state.kills++;
    await sleep(420);
  } else await sleep(380);
  return died;
}

// Attack + possible counterattack.
async function performCombat(attacker, defender, bonus, label) {
  const died = await performStrike(attacker, defender, bonus, label);
  if (!died && !attacker.dead) {
    const d = AB.manhattan(attacker.x, attacker.y, defender.x, defender.y);
    if (d >= defender.minR && d <= defender.maxR) {
      floater(AB.tileCenter(defender.x, defender.y).x,
        AB.tileCenter(defender.x, defender.y).y - 66, 'COUNTER', '#bfe0ff', 16);
      await sleep(220);
      await performStrike(defender, attacker, 0, null);
    }
  }
}

// ---- abilities -----------------------------------------------------------------
async function useAbility(unit, targetTile, targetUnit) {
  const ab = unit.ability;
  unit.cd = ab.cd;
  G.busy = true; G.menu = false; G.targetTiles = null; G.areaPreview = null; G.forecast = null;
  if (ab.kind === 'self') { // Shield Wall
    const allies = AB.aliveUnits(G.state, 'hero')
      .filter(u => AB.manhattan(u.x, u.y, unit.x, unit.y) <= 1);
    for (const a of allies) {
      a.guardBonus = 4;
      const c = AB.tileCenter(a.x, a.y);
      spawnParticles(c.x, c.y, '#8ec9ff', 16, 70);
      floater(c.x, c.y - 42, '🛡 +4 DEF', '#bfe0ff', 19);
    }
    AB.Audio.sfx('heal');
    AB.log(G.state, unit.name + ' raises the Shield Wall over ' + allies.length + ' hero(es).');
    await sleep(650);
  } else if (ab.kind === 'ally') { // Mend
    AB.Audio.sfx('heal');
    await animateProjectile(unit, targetUnit, '#8effa8');
    const healed = AB.healUnit(G.state, targetUnit, 14);
    const c = AB.tileCenter(targetUnit.x, targetUnit.y);
    spawnParticles(c.x, c.y, '#8effa8', 26, 70);
    floater(c.x, c.y - 42, '+' + healed + ' HP', '#8effa8', 26);
    AB.log(G.state, unit.name + ' mends ' + targetUnit.name + ' for ' + healed + ' HP.');
    await sleep(600);
  } else if (ab.kind === 'tile') { // Arrow Volley / Fireball (area)
    const isFire = unit.key === 'mage';
    AB.Audio.sfx(isFire ? 'magic' : 'bow');
    await animateProjectile(unit, targetTile, isFire ? '#ff9a3d' : '#ffd34d');
    const tiles = AB.areaTiles(targetTile.x, targetTile.y);
    for (const t of tiles) {
      const c = AB.tileCenter(t.x, t.y);
      spawnParticles(c.x, c.y, isFire ? '#ff7a3d' : '#ffe9a8', 18, 120);
    }
    G.shake = isFire ? 10 : 6; AB.Audio.sfx('hit');
    for (const t of tiles) {
      const foe = AB.unitAt(G.state, t.x, t.y);
      if (!foe || foe.team !== 'foe') continue;
      if (G.state.rng() * 100 < (isFire ? 92 : 85)) {
        const base = AB.forecastStrike(G.state, unit, foe, 0).dmg;
        const dmg = isFire ? base : Math.max(1, Math.round(base * 0.7));
        const died = AB.applyDamage(G.state, foe, dmg, ab.name);
        const c = AB.tileCenter(foe.x, foe.y);
        floater(c.x, c.y - 42, '-' + dmg, '#ffb37a', 25);
        if (died) { G.state.kills++; AB.Audio.sfx('death'); }
      } else floater(AB.tileCenter(foe.x, foe.y).x, AB.tileCenter(foe.x, foe.y).y - 42, 'MISS', '#cfe0ea', 20);
    }
    AB.log(G.state, unit.name + ' unleashes ' + ab.name + '!');
    await sleep(700);
  } else if (ab.kind === 'enemy') { // Ember Charge / Backstab via forecast
    let bonus = 0;
    if (unit.key === 'lancer') bonus = unit.movedTiles;
    if (unit.key === 'rogue') {
      const flanked = AB.aliveUnits(G.state, 'hero')
        .some(u => u !== unit && AB.manhattan(u.x, u.y, targetUnit.x, targetUnit.y) === 1);
      bonus = flanked ? unit.atk : 0;
    }
    await performCombat(unit, targetUnit, bonus, ab.name);
  }
  G.busy = false;
  finishHeroTurn(unit);
}

// ---- turn flow -------------------------------------------------------------------
function phaseUpkeep(team) {
  for (const u of AB.aliveUnits(G.state, team)) {
    u.acted = false; u.movedTiles = 0;
    if (u.cd > 0) u.cd--;
    const terr = AB.terrainAt(G.state, u.x, u.y);
    if (terr.heal && u.hp < u.maxHp) {
      const healed = AB.healUnit(G.state, u, terr.heal);
      floater(AB.tileCenter(u.x, u.y).x, AB.tileCenter(u.x, u.y).y - 40,
        '+' + healed + ' fort', '#8effa8', 16);
    }
  }
}
async function endPlayerTurn() {
  if (G.busy || G.screen !== 'battle' || G.state.phase !== 'player') return;
  clearSelection();
  G.state.phase = 'enemy'; G.state.totalTurns++;
  for (const u of AB.aliveUnits(G.state, 'foe')) u.guardBonus = 0;
  showBanner('ENEMY PHASE', 'The Ashen host moves…', 'rgba(110,32,24,0.94)');
  AB.Audio.sfx('turn');
  G.busy = true;
  await sleep(950);
  phaseUpkeep('foe');
  for (const foe of AB.aliveUnits(G.state, 'foe')) {
    if (foe.dead || G.screen !== 'battle') continue;
    const plan = AB.planEnemyTurn(G.state, foe);
    G.cursor = { x: foe.x, y: foe.y };
    await animateMove(foe, plan.path);
    if (plan.target && !plan.target.dead) {
      const d = AB.manhattan(foe.x, foe.y, plan.target.x, plan.target.y);
      if (d >= foe.minR && d <= foe.maxR) await performCombat(foe, plan.target, 0, null);
    }
    foe.acted = true;
    if (checkChapterEnd()) { G.busy = false; return; }
    await sleep(180);
  }
  G.busy = false;
  // reinforcements
  const ch = AB.CHAPTERS[G.state.chapter];
  if (ch.reinforcements && !G.state.reinforced && G.state.turn >= ch.reinforcements.turn) {
    G.state.reinforced = true;
    for (const [type, x, y] of ch.reinforcements.list)
      if (!AB.unitAt(G.state, x, y)) G.state.units.push(makeFoe(type, x, y));
    AB.log(G.state, 'A horn sounds — enemy reinforcements arrive!');
    showBanner('REINFORCEMENTS', 'More foes enter the field!', 'rgba(110,32,24,0.94)');
    AB.Audio.sfx('turn');
    await sleep(900);
  }
  G.state.turn++;
  G.state.phase = 'player';
  for (const u of AB.aliveUnits(G.state, 'hero')) u.guardBonus = 0;
  phaseUpkeep('hero');
  showBanner('PLAYER PHASE', 'Turn ' + G.state.turn + ' — ' + ch.objective, 'rgba(20,70,110,0.94)');
  AB.Audio.sfx('turn');
  G.hint = 'Turn ' + G.state.turn + ': click a hero. Blue = move, red = attack range.';
}

function checkChapterEnd() {
  if (G.screen !== 'battle') return true;
  const heroes = AB.aliveUnits(G.state, 'hero');
  const foes = AB.aliveUnits(G.state, 'foe');
  const ch = AB.CHAPTERS[G.state.chapter];
  if (!heroes.length) {
    G.screen = 'defeat'; G.rating = 0; AB.Audio.sfx('defeat');
    return true;
  }
  const won = ch.kind === 'rout' ? foes.length === 0 : !foes.some(f => f.boss);
  if (!won) return false;
  G.rating = Math.max(1, 3 - (heroes.length <= 3 ? 1 : 0) - (G.state.turn > 9 ? 1 : 0));
  if (G.state.chapter >= AB.CHAPTERS.length - 1) {
    G.screen = 'victory'; AB.Audio.sfx('victory');
  } else {
    G.screen = 'chapter-clear'; AB.Audio.sfx('victory');
  }
  clearSelection();
  return true;
}

// ---- input ---------------------------------------------------------------------
function tileFromMouse(mx, my) {
  const x = Math.floor((mx - AB.BOARD_X) / AB.TILE), y = Math.floor((my - AB.BOARD_Y) / AB.TILE);
  return AB.inBounds(x, y) ? { x, y } : null;
}
async function clickTile(tile) {
  if (G.screen !== 'battle' || G.busy || G.state.phase !== 'player' || G.forecast) return;
  const unit = AB.unitAt(G.state, tile.x, tile.y);
  if (G.mode === 'attack' && G.selected) {
    if (unit && unit.team === 'foe') {
      const d = AB.manhattan(G.selected.x, G.selected.y, unit.x, unit.y);
      if (d >= G.selected.minR && d <= G.selected.maxR) { openForecast(G.selected, unit, 0, null); return; }
    }
    AB.Audio.sfx('error'); return;
  }
  if (G.mode === 'ability' && G.selected) {
    const ab = G.selected.ability;
    const d = AB.manhattan(G.selected.x, G.selected.y, tile.x, tile.y);
    if (ab.kind === 'tile' && d >= ab.minR && d <= ab.maxR) { useAbility(G.selected, tile, null); return; }
    if (ab.kind === 'ally' && unit && unit.team === 'hero' && d <= ab.maxR) { useAbility(G.selected, tile, unit); return; }
    if (ab.kind === 'enemy' && unit && unit.team === 'foe' && d >= ab.minR && d <= ab.maxR) {
      let bonus = 0;
      if (G.selected.key === 'lancer') bonus = G.selected.movedTiles;
      if (G.selected.key === 'rogue' && AB.aliveUnits(G.state, 'hero')
        .some(u => u !== G.selected && AB.manhattan(u.x, u.y, unit.x, unit.y) === 1)) bonus = G.selected.atk;
      G.pendingAbility = true;
      openForecast(G.selected, unit, bonus, ab.name);
      return;
    }
    AB.Audio.sfx('error'); return;
  }
  if (unit && unit.team === 'hero' && !unit.acted && G.mode !== 'menu') { selectUnit(unit); return; }
  if (G.selected && G.mode === 'move') {
    if (unit && unit.team === 'foe') { // attack without moving
      const d = AB.manhattan(G.selected.x, G.selected.y, unit.x, unit.y);
      if (d >= G.selected.minR && d <= G.selected.maxR) {
        G.undoPos = null; openForecast(G.selected, unit, 0, null); return;
      }
    }
    const node = G.reachable && G.reachable.get(AB.tileKey(tile.x, tile.y));
    if (node && (tile.x !== G.selected.x || tile.y !== G.selected.y)) {
      const hero = G.selected;
      G.undoPos = { x: hero.x, y: hero.y };
      G.busy = true; G.reachable = null; G.threat = null; G.hoverPath = null;
      await animateMove(hero, AB.pathTo(node));
      G.busy = false;
      openActionMenu();
      return;
    }
    if (unit === G.selected) { G.undoPos = null; openActionMenu(); return; }
    clearSelection();
    G.hint = 'Click a hero · blue = move · red = attack range';
  }
}

function handleAction(action) {
  AB.Audio.ensure();
  if (action.startsWith('diff-')) { G.difficulty = Number(action.slice(5)); AB.Audio.sfx('select'); return; }
  switch (action) {
    case 'start': case 'play-again':
      G.heroLevel = 0; G.state = null; G.screen = 'battle'; startChapter(0); break;
    case 'next-chapter':
      G.heroLevel++; G.screen = 'battle'; startChapter(G.state.chapter + 1); break;
    case 'retry': case 'restart':
      if (G.screen === 'battle' || G.screen === 'defeat') { G.screen = 'battle'; startChapter(G.state.chapter); }
      break;
    case 'help': G.help = true; break;
    case 'close-help': G.help = false; break;
    case 'mute': AB.Audio.toggleMute(); break;
    case 'end-turn': endPlayerTurn(); break;
    case 'back':
      G.forecast = null; G.pendingAbility = false;
      if (G.selected) openActionMenu();
      break;
    case 'menu-attack': {
      G.menu = false; G.mode = 'attack';
      G.targetTiles = AB.ringTiles(G.selected.x, G.selected.y, G.selected.minR, G.selected.maxR);
      G.hint = 'Click a highlighted enemy — forecast first, then strike.';
      break;
    }
    case 'menu-ability': {
      const ab = G.selected.ability;
      if (ab.kind === 'self') { useAbility(G.selected, null, null); break; }
      G.menu = false; G.mode = 'ability';
      G.targetTiles = AB.ringTiles(G.selected.x, G.selected.y, ab.minR, ab.maxR);
      G.hint = ab.name + ': ' + ab.text;
      break;
    }
    case 'menu-undo': {
      const u = G.selected;
      u.x = G.undoPos.x; u.y = G.undoPos.y; u.px = u.x; u.py = u.y; u.movedTiles = 0;
      selectUnit(u);
      break;
    }
    case 'menu-wait': {
      const u = G.selected;
      AB.log(G.state, u.name + ' holds position.');
      finishHeroTurn(u);
      break;
    }
    case 'forecast-confirm': {
      const f = G.forecast; G.forecast = null;
      if (G.pendingAbility) { G.pendingAbility = false; useAbility(f.attacker, null, f.defender); }
      else {
        G.busy = true;
        performCombat(f.attacker, f.defender, f.bonus, f.abilityName)
          .then(() => { G.busy = false; finishHeroTurn(f.attacker); });
      }
      break;
    }
  }
}

canvas.addEventListener('pointermove', e => {
  const rect = canvas.getBoundingClientRect();
  G.mouse.x = (e.clientX - rect.left) * AB.W / rect.width;
  G.mouse.y = (e.clientY - rect.top) * AB.H / rect.height;
  const tile = tileFromMouse(G.mouse.x, G.mouse.y);
  if (tile && G.screen === 'battle') {
    G.cursor = tile;
    G.hoverUnit = AB.unitAt(G.state, tile.x, tile.y);
    if (G.mode === 'move' && G.reachable) {
      const node = G.reachable.get(AB.tileKey(tile.x, tile.y));
      G.hoverPath = node ? AB.pathTo(node) : null;
    } else G.hoverPath = null;
    if (G.mode === 'ability' && G.selected && G.selected.ability.kind === 'tile') {
      const ab = G.selected.ability;
      const d = AB.manhattan(G.selected.x, G.selected.y, tile.x, tile.y);
      G.areaPreview = d >= ab.minR && d <= ab.maxR ? AB.areaTiles(tile.x, tile.y) : null;
    } else G.areaPreview = null;
  } else G.hoverUnit = null;
});
canvas.addEventListener('pointerdown', e => {
  AB.Audio.ensure();
  const rect = canvas.getBoundingClientRect();
  const mx = (e.clientX - rect.left) * AB.W / rect.width;
  const my = (e.clientY - rect.top) * AB.H / rect.height;
  G.mouse.x = mx; G.mouse.y = my;
  for (const b of G.buttons)
    if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) { handleAction(b.action); return; }
  if (G.help) return;
  const tile = tileFromMouse(mx, my);
  if (tile) clickTile(tile);
});
window.addEventListener('keydown', e => {
  AB.Audio.ensure();
  const k = e.key.toLowerCase();
  if (k === 'm') { AB.Audio.toggleMute(); return; }
  if (k === 'escape') {
    if (G.help) { G.help = false; return; }
    if (G.forecast || G.mode === 'attack' || G.mode === 'ability') { handleAction('back'); return; }
    if (G.mode === 'menu' && G.undoPos) { handleAction('menu-undo'); return; }
    clearSelection(); return;
  }
  if (G.screen === 'title' && (k === 'enter' || k === ' ')) { handleAction('start'); return; }
  if (G.screen !== 'battle' || G.busy) return;
  if (!G.cursor) G.cursor = { x: 0, y: 0 };
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (moves[k]) {
    e.preventDefault();
    G.cursor.x = Math.max(0, Math.min(AB.COLS - 1, G.cursor.x + moves[k][0]));
    G.cursor.y = Math.max(0, Math.min(AB.ROWS - 1, G.cursor.y + moves[k][1]));
    G.hoverUnit = AB.unitAt(G.state, G.cursor.x, G.cursor.y);
  } else if (k === 'enter') clickTile({ ...G.cursor });
  else if (k === ' ') { e.preventDefault(); endPlayerTurn(); }
  else if (k === 'tab') {
    e.preventDefault();
    const ready = AB.aliveUnits(G.state, 'hero').filter(u => !u.acted);
    if (ready.length) {
      const idx = G.selected ? ready.indexOf(G.selected) : -1;
      selectUnit(ready[(idx + 1) % ready.length]);
    }
  } else if (k >= '1' && k <= '4' && G.menu) {
    handleAction(['menu-attack', 'menu-ability', 'menu-undo', 'menu-wait'][Number(k) - 1]);
  }
});

// Responsive fit: keep 1280x800 logical size, scale with CSS.
function fitCanvas() {
  const scale = Math.min(window.innerWidth / AB.W, window.innerHeight / AB.H);
  canvas.style.width = (AB.W * scale) + 'px';
  canvas.style.height = (AB.H * scale) + 'px';
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

// ---- deterministic demo states for screenshots (?shot=1..4) ---------------------
function place(unit, x, y, hp) { unit.x = x; unit.y = y; unit.px = x; unit.py = y; if (hp) unit.hp = hp; }
function setupShot(n) {
  G.screen = 'battle'; G.heroLevel = n >= 3 ? 1 : 0;
  startChapter(n === 3 ? 1 : n === 4 ? 2 : 0);
  G.state.rng = AB.makeRng(12345);
  const H = AB.aliveUnits(G.state, 'hero'), F = AB.aliveUnits(G.state, 'foe');
  G.banner = null;
  if (n === 1) { // mid-battle: lancer selected, movement + attack range shown
    G.state.turn = 3;
    place(H[0], 5, 4, 24); place(H[1], 4, 3, 22); place(H[2], 4, 5, 17);
    place(H[3], 3, 4, 23); place(H[4], 6, 4, 27); place(H[5], 5, 3, 20);
    place(F[0], 8, 4, 15); place(F[1], 9, 3, 24); place(F[2], 10, 5, 20);
    place(F[3], 8, 6, 18); place(F[4], 9, 2, 19);
    F[5].dead = true; F[6].dead = true;
    G.state.log = ['Tomas Reed hit Brigand for 7.', 'Wren slips through the pines, daggers ready.',
      'Ser Branna holds the bridgehead — blue tiles move, red tiles strike.'];
    selectUnit(H[0]);
    G.cursor = { x: 8, y: 4 }; G.hoverUnit = F[0];
    G.hoverPath = [{ x: 5, y: 4 }, { x: 6, y: 4 }, { x: 7, y: 4 }];
  } else if (n === 2) { // damage forecast: mage vs brigand on the bridge
    G.state.turn = 4;
    place(H[0], 5, 4, 21); place(H[1], 4, 2, 22); place(H[2], 6, 4, 16);
    place(H[3], 4, 5, 23); place(H[4], 5, 6, 24); place(H[5], 6, 3, 19);
    place(F[0], 8, 4, 13); place(F[1], 9, 3, 24); place(F[2], 10, 5, 14);
    place(F[3], 8, 6, 18); place(F[4], 9, 2, 19);
    F[5].dead = true; F[6].dead = true;
    G.state.log = ['Ilse Vane steps onto the Stone Bridge.', 'Her ember staff crackles — Fireball is ready.'];
    G.selected = H[2]; G.cursor = { x: 8, y: 4 };
    openForecast(H[2], F[0], 0, 'Fireball forecast');
  } else if (n === 3) { // chapter II, enemy phase, commander visible
    G.state.turn = 5; G.state.phase = 'enemy';
    place(H[0], 4, 5, 19); place(H[1], 3, 6, 15); place(H[2], 4, 7, 20);
    place(H[3], 2, 7, 23); place(H[4], 5, 6, 22); place(H[5], 6, 5, 12);
    H[1].acted = true; H[5].acted = true;
    G.state.log = ['A horn sounds — enemy reinforcements arrive!',
      'Commander Vex raises the Ashen Banner in the ruins.'];
    showBanner('ENEMY PHASE', 'Commander Vex orders the advance…', 'rgba(110,32,24,0.94)');
    G.banner.t = -1.1; // still on screen when the screenshot lands
    G.cursor = { x: 7, y: 1 }; G.hoverUnit = F[F.length - 1];
  } else if (n === 4) { // campaign victory
    G.state.turn = 8; G.state.totalTurns = 21; G.state.kills = 24; G.rating = 3;
    place(H[0], 8, 4, 18); place(H[1], 7, 3, 12); place(H[2], 7, 5, 9);
    place(H[3], 6, 4, 20); place(H[4], 9, 4, 15); place(H[5], 8, 3, 11);
    for (const f of F) f.dead = true;
    G.state.log = ['Warlord Kharzul has fallen to Ser Branna.', 'The Ashen Banner burns.'];
    G.screen = 'victory';
  }
}

// ---- boot + main loop -------------------------------------------------------------
const params = new URLSearchParams(location.search);
if (params.has('shot')) setupShot(Number(params.get('shot')) || 1);
else { G.state = null; startChapter(0); G.screen = 'title'; G.banner = null; }

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (G.banner) { G.banner.t += dt; if (G.banner.t > 2.2) G.banner = null; }
  G.shake = Math.max(0, G.shake - dt * 26);
  for (const u of G.state ? G.state.units : []) u.flash = Math.max(0, u.flash - dt * 2.2);
  G.particles = G.particles.filter(p => (p.life -= dt) > 0);
  for (const p of G.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 160 * dt; }
  G.floaters = G.floaters.filter(f => (f.life -= dt) > 0);
  for (const f of G.floaters) f.y -= 34 * dt;
  AB.draw(ctx, G, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
