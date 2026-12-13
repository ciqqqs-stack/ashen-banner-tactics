// Ashen Banner — hit/damage maths, forecasts, counters and damage application.
'use strict';

// Seeded RNG so screenshot/demo states are deterministic; normal play reseeds.
AB.makeRng = function (seed) {
  let s = (seed >>> 0) || 1;
  return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
};

// Effective defence including terrain and Shield Wall guard bonus.
AB.effectiveDef = (state, unit) =>
  unit.def + AB.terrainAt(state, unit.x, unit.y).def + (unit.guardBonus || 0);

// Forecast one strike from attacker onto defender (no state change).
AB.forecastStrike = function (state, attacker, defender, bonus) {
  const terr = AB.terrainAt(state, defender.x, defender.y);
  const highGround = state.rows[attacker.y][attacker.x] === 'H' ? 10 : 0;
  const hit = Math.max(35, Math.min(100, 88 + highGround - terr.avoid +
    (attacker.spd - defender.spd) * 2));
  let dmg = Math.max(1, attacker.atk + (bonus || 0) - AB.effectiveDef(state, defender));
  return { hit, dmg, critChance: 10 + Math.max(0, attacker.spd - defender.spd) };
};

// Full forecast including the defender's counterattack if in range.
AB.forecastCombat = function (state, attacker, defender, bonus) {
  const strike = AB.forecastStrike(state, attacker, defender, bonus);
  const dist = AB.manhattan(attacker.x, attacker.y, defender.x, defender.y);
  let counter = null;
  if (dist >= defender.minR && dist <= defender.maxR && strike.dmg < defender.hp)
    counter = AB.forecastStrike(state, defender, attacker, 0);
  return { strike, counter };
};

// Roll one strike. Returns {hit, crit, dmg}.
AB.rollStrike = function (state, attacker, defender, bonus) {
  const f = AB.forecastStrike(state, attacker, defender, bonus);
  if (state.rng() * 100 >= f.hit) return { hit: false, crit: false, dmg: 0 };
  const crit = state.rng() * 100 < f.critChance;
  return { hit: true, crit, dmg: crit ? Math.round(f.dmg * 1.5) : f.dmg };
};

// Apply damage, mark death, log it. Returns true if the unit died.
AB.applyDamage = function (state, unit, dmg, sourceName) {
  unit.hp = Math.max(0, unit.hp - dmg);
  unit.flash = 1;
  if (unit.hp <= 0 && !unit.dead) {
    unit.dead = true;
    AB.log(state, unit.name + ' has fallen' + (sourceName ? ' to ' + sourceName : '') + '.');
    return true;
  }
  return false;
};

AB.healUnit = function (state, unit, amount) {
  const healed = Math.min(amount, unit.maxHp - unit.hp);
  unit.hp += healed;
  return healed;
};

// Battle log, newest last, capped.
AB.log = function (state, text) {
  state.log.push(text);
  if (state.log.length > 40) state.log.shift();
};
