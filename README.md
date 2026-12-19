# Skylark Airmail

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/banken07/skylark-airmail/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/banken07/skylark-airmail/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

Entry for [Make the best flight game](https://make.fun/bounty/best-flight-game-20261219-1200) on make.fun.

A golden-hour airmail flight game over a lantern-lit archipelago. Thread the
glowing rings between islands, mind your fuel and your airframe, then bring
the Skylark home to the lit runway at Home Field.

## Play

Serve `game/` with any static file server and open `index.html` in desktop
Chrome — or just open the file. No network requests, no build step.

- **W / S** throttle · **A D / ← →** bank and turn · **↑ ↓** climb and dive
- **Mouse** gentle steer · **F** flaps · **G** gear · **Space** brake
- **C** cockpit / chase camera · **P** pause · **R** restart · **1–3** pick sortie
- **M** mute

## Sorties

1. **Lantern Run** — the full ring course in kind morning light.
2. **Storm Post** — crosswind, fast fuel burn, rings pay double.
3. **Dusk Delivery** — last light; follow the lit rings and runway lamps home.

## Structure

- `game/src/world.js` — deterministic archipelago, runway, ring course
- `game/src/aircraft.js` — energy-honest flight model (stall, flaps, damage)
- `game/src/missions.js` — the three sorties, scoring and debrief
- `game/src/render.js` — software-3D canvas renderer (terrain, sea, rings)
- `game/src/hud.js` — lit instruments, compass tape, chart, cockpit
- `game/src/audio.js` — synthesised engine, wind and chimes (no audio files)
- `game/src/main.js` — game loop, input, title autopilot
- `main.ts` — copies `game/` + `screenshots/` out and writes `dossier.json`

MIT licensed. All art, names and sounds are original and drawn/synthesised
in code.
