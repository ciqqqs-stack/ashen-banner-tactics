// Ashen Banner — enemy AI: score every (destination, target) pair, else advance.
'use strict';

// Score a hypothetical attack: damage, kills, focus on weak/healer targets,
// minus expected counter damage. Higher is better for the enemy.
AB.scoreAttack = function (state, foe, target) {
  const f = AB.forecastCombat(state, foe, target, 0);
  let score = f.strike.dmg * (f.strike.hit / 100) * 10;
  if (f.strike.dmg >= target.hp) score += 500;                 // secure a kill
  score += (1 - target.hp / target.maxHp) * 60;                // finish the wounded
  if (target.key === 'cleric') score += 45;                    // hunt the healer
  if (target.key === 'mage' || target.key === 'archer') score += 25;
  if (f.counter) score -= f.counter.dmg * (f.counter.hit / 100) * 7;
  score += AB.terrainAt(state, foe.x, foe.y).def * 6;          // prefer cover
  return score;
};

// Decide one enemy's turn: {path, dest, target|null}.
// Bosses hold position until a hero comes within 5 tiles or turn 3 begins.
AB.planEnemyTurn = function (state, foe) {
  const heroes = AB.aliveUnits(state, 'hero');
  if (!heroes.length) return { path: [{ x: foe.x, y: foe.y }], target: null };
  const nearest = Math.min(...heroes.map(h => AB.manhattan(foe.x, foe.y, h.x, h.y)));
  const reach = AB.reachableTiles(state, foe);
  let best = null;
  for (const node of reach.values()) {
    const fromX = foe.x, fromY = foe.y;
    foe.x = node.x; foe.y = node.y; // hypothetical position for scoring
    for (const hero of heroes) {
      const d = AB.manhattan(node.x, node.y, hero.x, hero.y);
      if (d < foe.minR || d > foe.maxR) continue;
      const score = AB.scoreAttack(state, foe, hero) - node.cost * 2;
      if (!best || score > best.score) best = { score, node, target: hero };
    }
    foe.x = fromX; foe.y = fromY;
  }
  if (best) return { path: AB.pathTo(best.node), target: best.target };
  if (foe.boss && nearest > 5 && state.turn < 3)
    return { path: [{ x: foe.x, y: foe.y }], target: null };
  // No attack available: advance toward the nearest hero, preferring cover.
  let bestNode = null, bestScore = -Infinity;
  for (const node of reach.values()) {
    const d = Math.min(...heroes.map(h => AB.manhattan(node.x, node.y, h.x, h.y)));
    const score = -d * 20 + AB.terrainAt(state, node.x, node.y).def * 5 - node.cost;
    if (score > bestScore) { bestScore = score; bestNode = node; }
  }
  return { path: AB.pathTo(bestNode), target: null };
};
