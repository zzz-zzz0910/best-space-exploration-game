// Starlight Cartographer VI — the staged scenes for the screenshots. Each
// shot builds a real moment of the game out of the live world state — a scan
// in progress under a dying sun, a discovery card for the Hollow Choir, a
// flare erupting while a lifepod counts down — then the page draws exactly
// one frame of it. Nothing here is faked pixels: it is the game's own
// renderer, fed a chosen situation. The live game never calls this file.
//
// v6 re-stages the discovery: v5's left the frame's lower half mostly empty
// dark space, and its log lines were the old long form that ended in "…"
// mid-sentence. The log lines here are the new short form — headlines, not
// receipts — and the comet, rocks and crystals now fill the lower half.
import { addLog, setBanner, setCard } from './world.js';
import { FLARE_ERUPT, FLARE_WARN } from './hazards.js';

function markCharted(world, ids) {
  for (const site of world.sites) {
    if (ids.includes(site.id)) site.discovered = true;
  }
}

function fillLog(world, lines) {
  for (const line of lines) addLog(world, line.text, line.kind);
}

function placeShip(world, x, y, angle) {
  world.ship.x = x;
  world.ship.y = y;
  world.ship.angle = angle;
  world.ship.vx = 0;
  world.ship.vy = 0;
  world.camera.x = x;
  world.camera.y = y;
}

/** Stage one named scene. Returns {best} for the title screen's record. */
export function stageShot(name, world) {
  world.screen = 'play';
  world.time = 28; // 28 seconds in: the nova clock reads 4:32
  world.nova.t = 272;
  world.best = 18400;
  if (name === 'cover') return stageCover(world);
  if (name === 'discovery') return stageDiscovery(world);
  if (name === 'flare') return stageFlare(world);
  if (name === 'title') return stageTitle(world);
  return { best: world.best };
}

/**
 * The cover: the Kestrel mid-scan of Thistledown, the beam live, the dying
 * sun looming top-centre, the comet streaking past, the nova clock at 4:32,
 * the log full of finds and one gold lead line — the whole game, in one
 * frame. The camera sits between the sun and the planet, so the frame holds
 * the sun, the ship and the planet at once instead of a planet alone in a
 * void. The gold ring marks Thistledown as the compass target, and the
 * labels are clamped to the frame now — no more "✓ Aureli" at the edge.
 */
function stageCover(world) {
  const thistledown = world.sites.find((s) => s.id === 'thistledown');
  markCharted(world, ['aurelia']);
  world.credits = 320;
  world.science = 150;
  world.lead = 'thistledown';
  // The ship sits off Thistledown, nose on the planet, beam at 70%.
  placeShip(world, thistledown.x - 190, thistledown.y - 90, Math.atan2(thistledown.y - (thistledown.y - 90), thistledown.x - (thistledown.x - 190)));
  world.ship.thrusting = false;
  world.scan = { site: thistledown, progress: 0.7 };
  // Frame the shot between the sun and the planet: the sun top-centre, the
  // ship mid-left, Thistledown lower-right.
  world.camera.x = 1850;
  world.camera.y = 1750;
  // The comet crosses the frame's upper-left, its tail streaming away from
  // the sun, so the frame holds motion, not just a parked ship.
  world.comet.x = 1500;
  world.comet.y = 1600;
  world.comet.angle = 2.2;
  // A few rocks and crystals drift into the frame's middle band, so the
  // cover reads as a lived-in system, not a void.
  const rocks = [[-450, -60], [-280, 130], [-560, 40], [-120, 220]];
  rocks.forEach(([dx, dy], i) => { world.asteroids[i].x = thistledown.x + dx; world.asteroids[i].y = thistledown.y + dy; });
  const gems = [[-350, -180], [-520, 90], [-300, 160], [-640, -40]];
  gems.forEach(([dx, dy], i) => { world.crystals[i].x = thistledown.x + dx; world.crystals[i].y = thistledown.y + dy; });
  world.flare = { phase: FLARE_WARN, t: 4 };
  fillLog(world, [
    { text: 'Charted Aurelia — Dune seas of gold glass, singing in the wind.', kind: 'find' },
    { text: 'LEAD → Thistledown: The glass sings one note, over and over.', kind: 'lead' },
    { text: 'Rich star-crystal from the Maw’s orbit (+50 credits).', kind: 'pickup' },
    { text: 'Anomaly resolved: The Whisper — Something out here is answering back.', kind: 'find' },
    { text: 'Fuel pod collected (+35 fuel).', kind: 'pickup' },
    { text: 'Solar flare warning — the sun is about to erupt!', kind: 'warn' },
  ]);
  return { best: world.best };
}

/**
 * The discovery: the card for the Hollow Choir is open — the new twelfth
 * site, the end of the lead chain — the banner still up, the log's top line
 * the chart itself, with the lead that closes the circle. The lower half
 * gets company now: the comet crosses low, rocks and crystals spread across
 * the bottom band, so the frame is a system, not a card on a void.
 */
function stageDiscovery(world) {
  const choir = world.sites.find((s) => s.id === 'choir');
  markCharted(world, ['aurelia', 'thistledown', 'vesper', 'kargol', 'mire', 'shroud', 'emberline', 'albatross', 'spire', 'mine', 'lantern', 'choir']);
  world.credits = 940;
  world.science = 720;
  world.relicsFound = 1;
  placeShip(world, choir.x + 180, choir.y + 120, Math.atan2(choir.y - (choir.y + 120), choir.x - (choir.x + 180)));
  // Shift the frame left so the Choir sits fully in view instead of
  // half-clipped against the right edge.
  world.camera.x = world.ship.x - 120;
  world.ship.thrusting = false;
  world.scan = { site: null, progress: 0 };
  // The lower half gets company: the comet crosses low and the rocks and
  // crystals spread across the bottom band, so the frame is full below the
  // card as well as above it.
  const rocks = [[-500, 300], [-260, 380], [-700, 220], [120, 360], [-80, 430]];
  rocks.forEach(([dx, dy], i) => { world.asteroids[i].x = choir.x + dx; world.asteroids[i].y = choir.y + dy; });
  const gems = [[-420, 260], [-620, 340], [-340, 420], [40, 300]];
  gems.forEach(([dx, dy], i) => { world.crystals[i].x = choir.x + dx; world.crystals[i].y = choir.y + dy; });
  world.comet.x = choir.x - 420;
  world.comet.y = choir.y + 320;
  world.comet.angle = 2.6;
  setBanner(world, 'THE HOLLOW CHOIR CHARTED', 'A derelict that hums in four-part harmony.');
  setCard(world, 'The Hollow Choir', 'A derelict that hums in four-part harmony. No crew, no power, no explanation.', '+95 science · +150 cr', 'LEAD → Aurelia: The Choir’s last note is the first note of the glass on Aurelia. The system is a circle.');
  fillLog(world, [
    { text: 'Charted The Hollow Choir — A derelict that hums in four-part harmony.', kind: 'find' },
    { text: 'LEAD → Aurelia: The Choir’s last note is the first note of the glass on Aurelia.', kind: 'lead' },
    { text: 'Relic recovered: The First Map — A chart of this system, drawn before anyone lived here.', kind: 'find' },
    { text: 'Charted The Pale Lantern — A lighthouse that outlived its crew.', kind: 'find' },
    { text: 'Anomaly resolved: The Whisper — Something out here is answering back.', kind: 'find' },
  ]);
  return { best: world.best };
}

/**
 * The flare: the sun is erupting, the danger ring swollen, the Kestrel
 * boosting clear with its flame out — and a lifepod beacon is lit at the
 * same time, so the frame holds both a threat and a rescue, with the nova
 * clock still ticking above it all.
 */
function stageFlare(world) {
  markCharted(world, ['aurelia', 'thistledown', 'vesper']);
  world.credits = 260;
  world.science = 190;
  world.ship.hull = 78;
  world.ship.fuel = 54;
  // The ship rides the swollen flare ring, nose pointing away, boosting.
  const sunX = 2000;
  const sunY = 1500;
  const a = -0.9;
  placeShip(world, sunX + Math.cos(a) * 470, sunY + Math.sin(a) * 470, a);
  // Nudge the frame down so Relay Spire clears the top bar instead of
  // peeking over it, half-clipped, and right a touch so Port Meridian's
  // label fits inside the left edge.
  world.camera.y = world.ship.y + 90;
  world.camera.x = world.ship.x - 40;
  world.ship.thrusting = true;
  world.ship.boosting = true;
  world.ship.vx = Math.cos(a) * 240;
  world.ship.vy = Math.sin(a) * 240;
  world.flare = { phase: FLARE_ERUPT, t: 6 };
  // A lifepod drifts just inside the frame, counting down.
  Object.assign(world.beacon, { active: true, x: world.ship.x + 330, y: world.ship.y + 190, timer: 31, next: 75, id: 2 });
  setBanner(world, 'SOLAR FLARE', 'The sun is burning — keep your distance');
  fillLog(world, [
    { text: 'Solar flare erupting! Stay clear of the sun.', kind: 'warn' },
    { text: 'Distress beacon lit — a lifepod is drifting out there (45s).', kind: 'warn' },
    { text: 'Charted Vesper — Storm bands that never stop turning.', kind: 'find' },
    { text: 'Hull hit! Asteroid strike (-8 hull).', kind: 'warn' },
    { text: 'Charted Thistledown — A shallow ocean world, warm rain, no shore in sight.', kind: 'find' },
  ]);
  return { best: world.best };
}

/** The title: the expedition's front door, over the live system. */
function stageTitle(world) {
  world.screen = 'title';
  world.time = 0.5; // the PRESS ENTER line blinks on at this phase
  world.nova.t = 300;
  // The ship sits at its launch berth, nose away from the sun; the camera
  // frames it with Port Meridian behind, Relay Spire's label clear of the
  // top edge.
  world.camera.x = world.ship.x;
  world.camera.y = world.ship.y + 80;
  return { best: world.best };
}
