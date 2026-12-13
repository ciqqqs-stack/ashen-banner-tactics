// Ashen Banner — chapter maps, terrain table and objectives.
// Terrain chars: . plain  F forest  H hill  R river  B bridge  = road
//                T fort   U ruins   M mountain (impassable)
'use strict';
const AB = window.AB = window.AB || {};

AB.TERRAIN = {
  '.': { name: 'Ember Plain', cost: 1, def: 0, avoid: 0,  heal: 0, pass: true,  blurb: 'Open grass. No cover.' },
  '=': { name: 'Old Road',    cost: 1, def: 0, avoid: 0,  heal: 0, pass: true,  blurb: 'Worn stones, easy marching.' },
  'F': { name: 'Pine Forest', cost: 2, def: 1, avoid: 20, heal: 0, pass: true,  blurb: '+1 DEF, +20 avoid. Costs 2 to enter.' },
  'H': { name: 'High Hill',   cost: 2, def: 1, avoid: 10, heal: 0, pass: true,  blurb: '+1 DEF, +10 avoid, +10 hit from above.' },
  'R': { name: 'River Sarn',  cost: 99, def: 0, avoid: 0, heal: 0, pass: false, blurb: 'Too deep to ford. Use the bridge.' },
  'B': { name: 'Stone Bridge', cost: 1, def: 0, avoid: 0, heal: 0, pass: true,  blurb: 'The only crossing. Hold it well.' },
  'T': { name: 'Watch Fort',  cost: 1, def: 2, avoid: 15, heal: 4, pass: true,  blurb: '+2 DEF, +15 avoid, heals 4 HP / turn.' },
  'U': { name: 'Ashen Ruins', cost: 2, def: 2, avoid: 10, heal: 0, pass: true,  blurb: '+2 DEF, +10 avoid among broken walls.' },
  'M': { name: 'Crag',        cost: 99, def: 0, avoid: 0, heal: 0, pass: false, blurb: 'Sheer rock. No one climbs this.' },
};

AB.CHAPTERS = [
  {
    title: 'Chapter I — The Bridge at Dawn',
    objective: 'Rout the raiders: defeat every enemy.',
    kind: 'rout',
    intro: 'Raiders hold the Stone Bridge and the ford road. ' +
           'Drive them from the Ember Vale before the mist lifts.',
    rows: [
      '....FF....HH',
      '..F....RR...',
      '.....F.RR.F.',
      '.==....RR...',
      '....===BB===',
      '..F....RR.U.',
      '....H..RR...',
      '.F.....RR.F.',
      '....FF...T..',
    ],
    heroes: [[1, 4], [0, 3], [0, 5], [1, 6], [0, 4], [2, 3]],
    foes: [
      ['brigand', 8, 4], ['brigand', 9, 3], ['darkarcher', 10, 5],
      ['brigand', 7, 6], ['cultmage', 10, 2], ['darkarcher', 9, 7],
      ['brigand', 10, 4],
    ],
  },
  {
    title: 'Chapter II — Ruins of the Ashen Court',
    objective: 'Defeat Commander Vex, the cult captain.',
    kind: 'boss',
    intro: 'In the ruined court, Commander Vex raises the Ashen Banner. ' +
           'Cut the banner down. Reinforcements may answer his horn.',
    rows: [
      'FF....UU...M',
      'F..H..UU..F.',
      '...==....FF.',
      '.F.==.HH....',
      '....==..U.T.',
      '..H.==......',
      '.FF..==.F.H.',
      '....F.==....',
      'M....==..FF.',
    ],
    heroes: [[1, 8], [0, 7], [2, 8], [0, 8], [3, 7], [1, 6]],
    foes: [
      ['brigand', 5, 4], ['darkarcher', 7, 3], ['cultmage', 8, 1],
      ['brigand', 9, 5], ['darkarcher', 10, 7], ['cultmage', 6, 0],
      ['brigand', 8, 6], ['commander', 7, 1],
    ],
    reinforcements: { turn: 4, list: [['brigand', 11, 0], ['darkarcher', 11, 8]] },
  },
  {
    title: 'Chapter III — The Warlord of Embers',
    objective: 'Defeat Warlord Kharzul and end the war.',
    kind: 'boss',
    intro: 'Kharzul waits in his watch fort above the river, ' +
           'greatsword lit with ember-fire. One last battle for the Vale.',
    rows: [
      '..FF..RR..HH',
      '.F....RR.TT.',
      '....H.RR....',
      '..==..RR.F..',
      '.====.BB.===',
      '..==..RR....',
      '.F....RR.U..',
      '....FFRR..F.',
      'HH....RR....',
    ],
    heroes: [[1, 4], [0, 3], [0, 5], [1, 6], [0, 4], [2, 5]],
    foes: [
      ['brigand', 8, 4], ['darkarcher', 9, 3], ['cultmage', 10, 6],
      ['brigand', 7, 2], ['brigand', 9, 7], ['darkarcher', 11, 5],
      ['cultmage', 8, 1], ['brigand', 10, 4], ['warlord', 10, 1],
    ],
  },
];
