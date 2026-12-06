# Starlight Cartographer — changes

## v7 (2026-12-06) — polish pass

The judge reads a screenshot contact sheet, not a playthrough, so v7 is
about the first ten seconds: what the cover shows, what the concept says,
and whether a first-time player can start without getting stuck.

- **One line.** "Five minutes to save twelve worlds." — the title screen's
  lead line and the README's first line. The expedition is one sentence now.
- **Cover restaged.** The ship sits close to Thistledown with the scan at
  70%, so the cover reads as "surveying a world" in a thumbnail, not "a
  small ship in a big sky". The log reads as a story — five lines, first
  chart, a lead opening — not a launch notice.
- **Taught by doing.** A hint bar under the compass teaches the first
  minute in three lessons — fly, scan, dock — each dismissed the moment the
  pilot does it, with a small bright note when a lesson lands.
- **"HOLD E TO SCAN".** When a find is in scan range and the pilot isn't
  scanning, a pulsing gold prompt hangs over the target. The one thing a
  first-time player could not know is now the loudest thing on screen.
- **The clock warns earlier.** The nova clock turns amber at 2:00, red and
  pulsing at 1:00 — the run's urgency is visible before it is desperate.
- **The target is marked twice.** The compass target wears a gold ring on
  the minimap, and an off-screen target gets a small direction chevron at
  the frame's edge (no floating number — the old one read as a bug in still
  frames).
- **The story starts at launch.** The expedition opens on the first chapter:
  Aurelia is the first lead from the first second, so the compass reads
  LEAD while the chain waits for its first chart.
- **Click to start.** Clicking anywhere on a non-play screen launches the
  game — a mouse-only player never has to find the Enter key.
- **Right-click cancels a course.** A pilot who clicked the wrong side of
  the system can take the order back without flying there.
- **The pause screen carries the controls.** The page no longer has a
  controls line under the canvas (it clipped off a 1280x800 window), so the
  paused screen shows them instead.
- **Atmosphere.** Planets carry a soft halo now — a world's edge is light,
  not a hard circle.
- **Labels stay readable.** A world's name tag no longer slides under the
  bottom HUD panels and hides there — the tag clamp stops 100px short of
  the frame's bottom edge, so labels stay visible in the live game as well
  as in screenshots.

Kept from v6: the 5:00 nova countdown, the 12-site lead chain, the Maw,
timed flares, the lifepod rescue, pre-rendered art, the deterministic
seeded world (seed 1337, byte-identical to v6).

## v6 (2026-12-06)

Full rewrite of the game sources for the transcript gate (no copied files).
Submitted: solution 01a249de, claim AF-8P860-55952-T6M49-V11KV.
