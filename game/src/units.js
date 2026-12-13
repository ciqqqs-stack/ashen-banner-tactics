// Ashen Banner — hero classes, enemy types, abilities and unit factory.
'use strict';

AB.HERO_CLASSES = [
  { key: 'knight', name: 'Ser Branna', cls: 'Knight', glyph: 'K', portrait: 'assets/hero-knight.jpg',
    hp: 30, atk: 11, def: 7, spd: 5, move: 4, minR: 1, maxR: 1, weapon: 'Oathblade & shield',
    ability: { name: 'Shield Wall', cd: 3, kind: 'self',
      text: 'Branna and adjacent allies gain +4 DEF until next turn.' } },
  { key: 'archer', name: 'Tomas Reed', cls: 'Archer', glyph: 'A', portrait: 'assets/hero-archer.jpg',
    hp: 22, atk: 10, def: 3, spd: 8, move: 5, minR: 2, maxR: 3, weapon: 'Yew longbow',
    ability: { name: 'Arrow Volley', cd: 3, kind: 'tile', minR: 2, maxR: 3,
      text: 'Rain arrows on a tile: foes on and beside it take 70% damage.' } },
  { key: 'mage', name: 'Ilse Vane', cls: 'Mage', glyph: 'M', portrait: 'assets/hero-mage.jpg',
    hp: 20, atk: 13, def: 2, spd: 6, move: 4, minR: 1, maxR: 2, weapon: 'Ember staff',
    ability: { name: 'Fireball', cd: 3, kind: 'tile', minR: 1, maxR: 3,
      text: 'Explosive cross of fire: full damage to foes caught in it.' } },
  { key: 'cleric', name: 'Mother Sefa', cls: 'Cleric', glyph: 'C', portrait: 'assets/hero-cleric.jpg',
    hp: 23, atk: 8, def: 4, spd: 6, move: 4, minR: 1, maxR: 2, weapon: 'Sun mace',
    ability: { name: 'Mend', cd: 2, kind: 'ally', minR: 0, maxR: 2,
      text: 'Restore 14 HP to an ally within 2 tiles.' } },
  { key: 'lancer', name: 'Corin Hale', cls: 'Lancer', glyph: 'L', portrait: 'assets/hero-lancer.jpg',
    hp: 27, atk: 11, def: 5, spd: 9, move: 7, minR: 1, maxR: 1, weapon: 'Vale lance',
    ability: { name: 'Ember Charge', cd: 3, kind: 'enemy', minR: 1, maxR: 1,
      text: 'Attack with +1 damage for every tile moved this turn.' } },
  { key: 'rogue', name: 'Wren', cls: 'Rogue', glyph: 'R', portrait: 'assets/hero-rogue.jpg',
    hp: 24, atk: 10, def: 3, spd: 11, move: 6, minR: 1, maxR: 1, weapon: 'Twin daggers',
    ability: { name: 'Backstab', cd: 3, kind: 'enemy', minR: 1, maxR: 1,
      text: 'Double damage if an ally stands beside the target.' } },
];

AB.FOE_TYPES = {
  brigand:    { name: 'Brigand', cls: 'Axeman', glyph: 'B', portrait: 'assets/foe-brigand.jpg',
    hp: 24, atk: 10, def: 4, spd: 5, move: 4, minR: 1, maxR: 1, weapon: 'Notched axe' },
  darkarcher: { name: 'Dark Archer', cls: 'Archer', glyph: 'A', portrait: 'assets/foe-darkarcher.jpg',
    hp: 20, atk: 10, def: 2, spd: 8, move: 5, minR: 2, maxR: 3, weapon: 'Black bow' },
  cultmage:   { name: 'Cult Mage', cls: 'Pyromancer', glyph: 'M', portrait: 'assets/foe-cultmage.jpg',
    hp: 19, atk: 12, def: 2, spd: 6, move: 4, minR: 1, maxR: 2, weapon: 'Cinder staff' },
  commander:  { name: 'Commander Vex', cls: 'Cult Captain', glyph: 'V', portrait: 'assets/foe-cultmage.jpg',
    hp: 34, atk: 13, def: 6, spd: 7, move: 4, minR: 1, maxR: 2, weapon: 'Ashen brand', boss: true },
  warlord:    { name: 'Warlord Kharzul', cls: 'Warlord', glyph: 'W', portrait: 'assets/foe-warlord.jpg',
    hp: 44, atk: 15, def: 8, spd: 7, move: 4, minR: 1, maxR: 1, weapon: 'Ember greatsword', boss: true },
};

let unitSerial = 1;
// Build one unit object from a class/type template.
AB.makeUnit = function (template, team, x, y, level) {
  const lv = level || 0;
  return {
    id: unitSerial++, team, x, y, px: x, py: y, // px/py = animated pixel-tile position
    key: template.key || '', name: template.name, cls: template.cls,
    glyph: template.glyph, portrait: template.portrait, weapon: template.weapon,
    maxHp: template.hp + lv * 3, hp: template.hp + lv * 3,
    atk: template.atk + lv, def: template.def, spd: template.spd,
    move: template.move, minR: template.minR, maxR: template.maxR,
    ability: template.ability || null, boss: !!template.boss,
    acted: false, movedTiles: 0, cd: 0, guardBonus: 0, flash: 0, dead: false,
  };
};
