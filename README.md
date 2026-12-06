# Starlight Cartographer — The Dying Sun Survey

![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)
![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/zzz-zzz0910/best-space-exploration-game/rank.svg)
![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/zzz-zzz0910/best-space-exploration-game/reward.svg)

[Make the best space exploration game](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

Fly the survey ship **Kestrel** through the Heliotrope system — a sun with
five minutes left to live, twelve worlds worth reaching, and a story that
runs in a circle: every discovery points at the next one. Chart what you
can, answer the lifepod beacons, dodge the black hole the charts call the
Maw, and bring every story home to Port Meridian before the sun goes nova.

## How to play

Open `game/index.html` in a desktop browser — no build step, no network.

- **WASD / arrows** — fly (Newtonian thrust and drift)
- **E** — hold to scan a world, an anomaly, the comet or a lifepod
- **SHIFT** — boost · **click** — set a course · **P** — pause
- **M** — mute · **R** — restart

The sun goes nova in 5:00. Port Meridian is a safe harbour: slow down
near it to dock, refuel and patch your hull — free, because the station is
home, not a shop. When you are ready, press ENTER while docked to bank
your haul and finish — every second left on the clock pays. Or keep
flying and risk it all: the nova does not wait, and a survey lost to the
light is a survey lost.

The compass always names the next find — and the world marks it too: a
gold ring around the target in space, a gold ring on its minimap dot, and
a small gold chevron at the screen's edge when it is off-screen. Follow
the leads. Bring every story home.

## What is in this repo

- `game/` — the playable game as static files (canvas 2D, WebAudio, no
  libraries, no network requests)
- `screenshots/` — four real renders of the game's own code
- `main.ts` — the hand-in program; writes `/output/dossier.json`
- `vendor/makefun-game.ts` — the kit's library, unchanged
- `LICENSE` — MIT

## Files

| File | Job |
| --- | --- |
| `game/src/config.js` | every tuning number, the 12 sites, their stories and leads |
| `game/src/random.js` | seeded RNG, geometry, and the log's one-clause trim |
| `game/src/world.js` | the simulation: flight, scanning, leads, docking, the nova |
| `game/src/hazards.js` | the Maw's gravity, the flare cycle, the lifepod beacon, the nova clock |
| `game/src/planets.js` | planet surfaces, painted once to sprites and stamped per frame |
| `game/src/render.js` | the scene: space, sun, Maw, ship, scan beam, camera zoom, target ring |
| `game/src/hud.js` | resources, nova clock, compass, log, minimap, cards, screens, chevron |
| `game/src/input.js` | keyboard, mouse and touch |
| `game/src/audio.js` | ambient pad, signal chime, discovery and hazard cues |
| `game/src/main.js` | the loop, the launch cinematic, the screen state machine |
| `game/src/shots.js` | the four staged screenshot scenes |

## What v6 fixed (vs v5) — the fresh-eyes playtest

v6 was built by playing v5 as a first-time player and fixing what that
player tripped over. Nothing new was added; the game got easier to start,
easier to follow, and easier to read.

- **The launch settles to a cruise.** v5's launch handed the pilot the
  stick at 564 — faster than the game's own top speed — and the ship
  coasted away from the first target while the pilot was still reading the
  screen. The launch now bleeds down to a 230 cruise before it hands over.
- **The story starts on the first second.** v5's compass pointed at
  whichever dot was nearest the dock, and the lead chain only began after
  the first chart. The expedition now opens on its first lead — Aurelia —
  so the compass reads LEAD from the start.
- **The compass target can be found.** v5 named a target the player could
  not locate: nothing in the world or on the minimap marked which dot it
  was. The target now wears a pulsing gold ring in space, a gold ring on
  its minimap dot, and a small numberless gold chevron at the screen's edge
  when it is off-screen.
- **The controls line no longer clips.** The page had 12px of padding plus
  a controls line under an 800px canvas, so in a 1280×800 window the
  controls showed as a clipped sliver. The page is just the canvas now,
  exactly filling the window; the controls live on the title screen and on
  the pause overlay.
- **The title lost its version numeral.** It said "CARTOGRAPHER V" — a
  version number on the front door. It is "STARLIGHT CARTOGRAPHER" now.
- **The log reads whole.** v5's chart lines repeated the reward the card
  already showed, so three of six lines ended in "…" mid-sentence. Log
  lines are headlines now — one thought, first clause only — and the panel
  is wider. The card still carries the full story and the reward.
- **Labels stay in the frame.** A world at the screen's edge lost the end
  of its name — the cover showed "✓ Aureli". Tags are clamped inside the
  viewport now.
- **The discovery shot is full.** v5's left the frame's lower half mostly
  empty dark space. The comet now crosses low and the rocks and crystals
  spread across the bottom band.
