# Starlight Cartographer VI — the fresh-eyes playtest pass

v5 (the optimisation pass) was never submitted; v1 finished round 1 at rank
3201 / 8971, score 537756. v6 was built by playing v5 as a first-time
player in headless Chromium — title → launch → first minutes of free flight
→ pause — and reading all four of v5's screenshots as if never seen before.
Nothing new was added. Every fix below is something that player tripped
over, or something the judge's still frames showed as unfinished.

## What the playtest found

**1. The launch threw the ship away from the first target, too fast to
steer.** After the 2.6s cinematic the ship was doing 564 — faster than the
game's own 490 top speed, because the launch never clamped velocity — and
coasting, because drag is only 0.10/s. Four seconds after pressing ENTER
the ship sat alone in empty space, the compass distance to the target had
grown from 434 to 730, and the first thing a new player saw was void and a
number going the wrong way. The launch direction (away from the sun, away
from home) also pointed away from the story's first world.

**2. The story did not start.** At launch the compass read "NEXT ▸ The
Pale Lantern" — whichever dot was nearest the dock — because `world.lead`
is null until the first chart. The title screen says "Follow the leads",
but there was no lead to follow for the first minute. The lead chain is
the game's spine; it should start with the game.

**3. The compass named a target the player could not find.** Nothing in
the world marked the compass target, and the minimap drew every uncharted
site as an identical white dot. A player who read "LEAD ▸ Thistledown —
210" had no way to know which dot, or which direction, Thistledown was
until they flew close enough to read a label. The v5 audit removed the
edge arrow for its floating number; the guidance gap it left was never
filled.

**4. The controls line clipped off the bottom of a 1280×800 window.** The
page had 12px of padding around an 800px canvas plus a controls paragraph
underneath it — about 854px of page in an 800px window. In the playtest
frames the controls showed as a clipped sliver of letter-tops at the very
bottom edge. v5's own screenshot driver hid the line with injected CSS,
which is why v5's screenshots never showed it — but a real player at
1280×800 saw the sliver.

**5. The title wore its version number.** "STARLIGHT CARTOGRAPHER V" —
a version numeral on the front door, reading as part of the game's name.

**6. The log ended mid-sentence.** Three of the six lines in the cover
shot ended in "…" — the chart lines repeated the reward the discovery
card already showed, and the LEAD lines carried the whole lead. A log
that reads like a story should end its lines in full stops.

**7. A label fell off the frame.** The cover shot showed "✓ Aureli" —
Aurelia sat at the right edge and its centred tag ran past it. Labels were
drawn at the site's position with no clamping to the viewport.

**8. The discovery shot's lower half was empty.** v5's re-stage put rocks
and crystals in the lower half, but the frame still read as a card on a
void below y≈450: the comet sat high, and only two or three rocks showed
at the bottom edge.

**9. The brake fought the waypoint, and docking was nearly impossible.**
Found during the live verification, not the first playtest: a ship that
clicks home and then holds S to dock keeps thrusting toward the station,
because the waypoint is a stale "go there" order that never expires and
the brake only multiplies velocity down while the thrust adds it back.
Below ~130 speed the thrust (340) beats the brake (2.6×speed), so the
ship settles into a stable orbit at ~140 out, ~80 speed, and never gets
slow enough inside the 190 dock ring to moor. The live driver flew the
pattern three times before the cause was read in the code. A human pilot
would hit the same wall: click home, brake to dock, and watch the ship
refuse to stop.

## What v6 changed

- **Launch eases to a cruise.** The launch still pulls away from the dock
  for 2.6s, but it only adds speed for the first half; the second half
  bleeds the ship down to a 230 cruise (new `SHIP.cruiseSpeed`), so the
  pilot takes the stick at a speed they can steer.
- **The first lead is seeded at launch.** `startGame` sets
  `world.lead = 'aurelia'` and logs the opening lead line, so the compass
  reads LEAD ▸ Aurelia from the first second and the story starts with the
  game.
- **The target is marked three ways.** A slow-spinning dashed gold ring
  around the compass target in the world (`render.js`), a gold ring on its
  minimap dot (`hud.js`), and a small numberless gold chevron at the
  screen's edge pointing at it when it is off-screen — with a dark disc
  behind it so it reads over panels as well as over space. The chevron
  carries no number and hides itself the moment the target is on-screen.
- **The page is just the canvas.** The DOM controls line is gone; the page
  has no padding and the canvas fills a 1280×800 window exactly. The
  controls live on the title screen (as before) and now also on the pause
  overlay, where a paused pilot is the one who needs them.
- **The title is "STARLIGHT CARTOGRAPHER".** No numeral. The subtitle
  eyebrow — THE DYING SUN SURVEY — stays.
- **Log lines are headlines.** Chart, anomaly, relic, comet and lifepod
  lines drop the reward tail (the card already shows it) and keep only the
  first clause (`shortLine` in `random.js`); the LEAD line keeps the first
  clause of the lead. The log panel is 620 wide now (was 560). The
  Albatross lead was rewritten in plain words — it used to quote its own
  logbook, which broke in half when trimmed to one clause.
- **Labels clamp to the viewport.** `drawLabel` takes the view and slides
  a tag inward when its site sits at the frame's edge. The clamp leaves
  room to breathe (the first version pinned tags hard to the edge, which
  still read as clipped), and the home station's tag is only drawn when
  the station is near the frame — the first cover had "Port Meridian"
  pinned to the top edge, half-hidden under the nova clock, because the
  station was far above the frame and its tag was clamped inside anyway.
- **The discovery shot is full.** The comet crosses low (choir.y + 320)
  and five rocks and four crystals spread across the bottom band.
- **The brake wins over the waypoint.** A braking ship no longer thrusts
  toward a stale waypoint (`world.js`: waypoint thrust is suppressed
  while the brake is held), so a pilot braking into Port Meridian
  actually stops. And docking clears the waypoint, so the moment the
  pilot releases the brake the ship stays moored instead of throttling
  straight through the station and out of the dock again. The keyboard
  thrust (W) is a live order and still counts; only the remembered
  waypoint yields.

## What did not change

The twelve-site lead chain, the Maw, the timed flare cycle, the lifepod
rescues, the comet, the three relics, the launch cinematic, the signal
chime, the S/A/B/C/D expedition report, the 5:00 nova clock, the dock
bonus at 3 credits a second, the pre-rendered planet art — the game v5
built, with its first minute fixed.

## Verification (run 2026-12-06, after the build — not written in advance)

- Node autopilot (rebuilt for v6, drives `stepWorld` directly): win path
  PASS — 12/12 sites charted and docked in 289.9s, score 63,731, grade S,
  hull 78, fuel 100, dockBonus 36 (12s × 3), 3 docks; NOVA PASS — an idle
  ship reaches the nova at 302.6s wall time (the 300s clock plus the 2.6s
  launch, during which the clock is frozen); LAUNCH PASS — the ship hands
  over at 232.1 (cruise 230) with the clock frozen during the launch;
  LEAD PASS — the compass reads LEAD ▸ Aurelia from the first second of
  play; COUNTS PASS — 36 asteroids, 38 crystals, 10 fuel pods, 4
  anomalies. All 6 node checks pass. (The win-path driver is a test
  harness, not the game: it routes around the sun and the Maw and diverts
  home for repairs, and its 289.9s is close to the 300s nova — a human
  who knows the route is faster, and the game gives the full 5:00.)
- Headless Chromium via CDP, live play: 18/18 checks pass. ENTER starts
  the game; the compass reads LEAD ▸ Aurelia at launch; the launch hands
  over at 228; the ship flies the lead, holds E to scan Aurelia (card
  opens, lead advances to Thistledown); P pauses and resumes; the ship
  docks at Port Meridian (speed 35, refuelled, hull patched) and ENTER
  shows the win screen — captured live as frame 08-win. 0 JS errors, 0
  console errors, 0 failed requests, 0 external requests (13 requests,
  all local). The dock only passed after fix 9: the first three live runs
  failed to dock (13/14, 13/14, 13/14) because the stale waypoint kept
  the throttle open — the ship orbited home at ~140, ~80 speed, and
  never moored.
- Four screenshots, all true 1280×800 JPEG and under 256 KiB, visually
  inspected: the cover shows Thistledown mid-scan with the full
  "✓ Aurelia" label and no tag pinned under the clock; the discovery
  shot's lower half holds the comet, rocks and crystals; the flare shot
  shows the erupted ring, the lifepod countdown and a fully visible
  "Port Meridian" label; the title carries no version numeral; every log
  line ends in a full stop.
- `main.ts` runs clean: dossier.json 538,465 bytes, under the 1.5 MiB
  cap; game/ holds 13 source files (124,825 bytes), all of them in the
  dossier; the dossier's 4 images are the 4 screenshots.
