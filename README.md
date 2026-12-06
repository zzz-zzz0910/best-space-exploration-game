# Starlight Cartographer

![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)
![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/zzz-zzz0910/best-space-exploration-game/rank.svg)
![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/zzz-zzz0910/best-space-exploration-game/reward.svg)

**Five minutes to save twelve worlds.**

[make.fun bounty — Best Space Exploration Game](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

The sun is dying. You have five minutes to chart twelve worlds, follow the leads each discovery opens, and dock home before the nova — or lose the survey with the ship.

![Cover](screenshots/1-cover.jpg)

## Play

Open `game/index.html` in a browser (or serve the `game/` folder with any static server):

```
npx serve game
```

- **WASD / arrows** — fly
- **E** — hold to scan a world
- **SHIFT** — boost
- **Click** — set a course (right-click cancels it)
- **P** — pause · **M** — mute · **R** — restart · **ENTER** — launch / finish when docked

## The expedition

- **12 worlds, one chain.** Every first chart opens a lead to the next world — the survey is a story, not a checklist.
- **4 anomalies, 3 relics, 1 lifepod.** The system holds more than worlds, and a rescue beacon can change the whole run.
- **A dying sun.** The nova clock ticks down from 5:00; solar flares sweep the system on a timer. Dock home to bank the haul — the score is what you bring back, not what you find.
- **The Maw.** A gravity well at the system's edge that bends every route.
- **Taught by doing.** The first minute teaches itself: fly, scan, dock — one hint at a time, each dismissed by the action it names.

## Screenshots

| | |
|---|---|
| ![Cover](screenshots/1-cover.jpg) | ![Discovery](screenshots/2-discovery.jpg) |
| *Surveying Thistledown — the glass world sings one note.* | *Five worlds charted, the chain open, the next lead waiting.* |
| ![Flare](screenshots/3-flare.jpg) | ![Title](screenshots/4-title.jpg) |
| *The sun is about to erupt — fly clear of the heat.* | *The front door: five minutes to save twelve worlds.* |

## Build

Pure browser JavaScript — no build step, no dependencies. The game lives in `game/src/`:

- `main.js` — loop, screens, shortcuts, screenshot mode
- `world.js` — simulation: ship, sites, leads, flares, nova, scoring
- `render.js` — the scene: pre-rendered nebulae, sites, ship, scan beam
- `hud.js` — resources, nova clock, compass, minimap, log, discovery card
- `audio.js` — synthesized sound: ambient pad, discovery chimes, signal ping
- `shots.js` — the four deterministic screenshot stages

Deterministic: the seeded world (seed 1337) is identical every run. Screenshot stages are available at `game/index.html?shot=1-cover` (also `2-discovery`, `3-flare`, `4-title`).

## License

MIT — see [LICENSE](LICENSE).
