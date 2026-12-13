# Ashen Banner — Tactics of the Ember Vale

[![make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/competitions/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/ciqqqs-stack/ashen-banner-tactics/rank.svg)](https://make.fun/competitions/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/ciqqqs-stack/ashen-banner-tactics/reward.svg)](https://make.fun/competitions/best-turn-based-tactics-game-20261213-1600)

A complete, original turn-based tactics game built for the
[make.fun best turn-based tactics game bounty](https://make.fun/competitions/best-turn-based-tactics-game-20261213-1600).
Lead six heroes — knight, archer, mage, cleric, lancer and rogue — across three
painted grid battles: the Stone Bridge, the Ruins of the Ashen Court, and the
Warlord of Embers' fort.

![Bridge battle](screenshots/1-bridge-battle.jpg)

## How to play

- Click a hero: **blue tiles** are movement (Dijkstra over terrain costs),
  **red tiles** are attack range. Click a blue tile to move, then choose
  **Attack**, the hero's **Ability**, **Undo move**, or **Wait**.
- Attacking first opens a **damage forecast**: hit %, damage, lethality and the
  enemy counterattack. Nothing is hidden.
- Terrain matters: pine forest (+1 DEF, +20 avoid), high hill (+1 DEF, +10 hit),
  watch fort (+2 DEF, heals 4 HP/turn), ashen ruins (+2 DEF). Rivers and crags
  block movement — fight for the bridge.
- Abilities on cooldown: Shield Wall, Arrow Volley, Fireball (area damage),
  Mend, Ember Charge (+damage per tile moved) and Backstab (double when flanking).
- The **turn-order bar** lists every unit by SPD; gold rings can still act.
- Enemy AI focuses wounded heroes and your cleric, seeks cover, and bosses hold
  position until you approach. Commander Vex calls reinforcements on turn 4.
- Heroes level up between chapters (+3 HP, +1 ATK). Three difficulties:
  Story, Knight, Warlord. End screens rate your campaign ★–★★★.
- Keys: arrows/WASD cursor, Enter confirm, Esc cancel, Tab next hero,
  Space end turn, M mute. Synthesized WebAudio music and sound effects throughout.

## Run it

Static files, no build step, no network: open `game/index.html` in desktop
Chrome, or serve locally with `node serve.ts` (http://localhost:8080).
`mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` packages `game/` and
`screenshots/` and writes `dossier.json` via `vendor/makefun-game.ts`.

## Layout

- `game/src/maps.js` — chapters, terrain table, objectives
- `game/src/units.js` — hero classes, enemy types, abilities
- `game/src/board.js` — Dijkstra movement, ranges, area tiles
- `game/src/combat.js` — hit/damage maths, forecasts, counters
- `game/src/ai.js` — enemy planning and target scoring
- `game/src/audio.js` — WebAudio music and SFX
- `game/src/render.js` — painted board, panels, turn order, screens
- `game/src/main.js` — state, turn flow, input, animation
- `game/assets/` — generated title art and unit portraits

All names, art, music and levels are original. MIT licensed.
