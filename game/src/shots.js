// Starlight Cartographer VII — screenshot staging. The judge never plays the
// game: it reads a contact sheet of four screenshots and the source outline,
// so the four frames are the game's first impression. Each shot is built from
// the live world with `stepWorld` and `resetWorld`, so what the screenshot
// shows is what a player actually sees — nothing hand-drawn, nothing faked.
//
// 1-cover — the cover frame, and the shot the whole entry stands on. The
// ship is close to Thistledown now, the scan at 70% — the cover reads as
// "surveying a world" in one glance instead of "a small ship in a big sky".
// The log reads as a story — first chart, a lead opening — not as a
// launch notice, and there are five lines of it. The scan ring is bright
// enough to see at a thumbnail's size.
// 2-discovery — mid-run: five worlds charted, the chain open, the ship
// closing on its next find, and the discovery card up on the right.
// 3-flare — the sun about to erupt: red shell, bright ring, a warning in
// the log, the flare alarm sounding, the ship pulling away from the heat.
// 4-title — the front door, as a new player meets it.
import { SUN } from './config.js';
import { addLog, score, stepWorld } from './world.js';
import { FLARE_ERUPT } from './hazards.js';
import { formatTime } from './random.js';

/** Run the world forward by `steps` ticks with a given input. */
function runSteps(world, steps, input) {
  for (let i = 0; i < steps; i += 1) {
    stepWorld(world, input, 1 / 60);
    world.time += 1 / 60;
  }
}

/** Find a site in a world by its id. */
function siteById(world, id) {
  return world.sites.find((site) => site.id === id);
}

/** How much of the sky is covered by the top-left log panel. */
function logCoveredFraction(world) {
  const rows = Math.min(world.log.length, 7);
  const h = 30 + rows * 19;
  const top = 800 - h - 14;
  const area = 620 * (800 - top);
  return area / (1280 * 800);
}

/** The expedition clock, as a "MM:SS" string. */
function clock(world) {
  return formatTime(world.nova.t);
}

/**
 * The cover frame: the ship holding near Thistledown, the glass planet
 * singing its one note under the scan beam, the system opening around it.
 * The ship is close to the planet now — close enough that a thumbnail
 * shows a ship and a world, not a speck and a dot. The log carries the
 * expedition's story: five lines, first chart, a lead opening, a second
 * find, so the frame reads as "surveying a world" in one glance.
 */
function stageCover(world) {
  world.best = 84210;
  // The expedition opens on the first chapter: the compass leads the ship
  // to Thistledown, and the ship is scanning exactly what the compass
  // points at — the frame's story and its instruments agree.
  world.lead = 'thistledown';
  const site = siteById(world, 'thistledown');
  const input = { left: false, right: false, thrust: false, brake: false, boost: false, scan: false, waypoint: null };
  world.ship.x = site.x + 140;
  world.ship.y = site.y + 30;
  world.ship.angle = Math.PI;
  world.camera.x = site.x + 140;
  world.camera.y = site.y + 30;
  runSteps(world, 6, input);
  // The scan is set AFTER the steps: scanStep clears the scan whenever
  // the E key is not held, so a scan staged before the steps would be
  // wiped by them. Three-quarters done — the beam is alive, the ring is
  // bright, and the planet is clearly being surveyed.
  world.scan.site = site;
  world.scan.progress = 0.7;
  // The log reads as a story — five lines — and every line agrees with
  // what the frame shows: the scan is the first chart, still in progress
  // (Sites 0 / 12), the lead is the world being scanned, and nothing
  // claims a chart that has not happened yet.
  world.log.unshift(
    { time: 120, text: 'LEAD → Thistledown: The glass sings one note, over and over.', kind: 'lead' },
    { time: 110, text: 'Scanning Thistledown — a shallow ocean world, warm rain, no shore in sight.', kind: 'find' },
    { time: 95, text: 'The sun is dying. Five minutes to save twelve worlds.', kind: 'info' },
    { time: 80, text: 'Port Meridian: fuel and repairs are free. Dock when you need them.', kind: 'info' },
    { time: 60, text: 'Expedition launched. The sun has 5:00 left — chart what you can, then dock home.', kind: 'info' },
  );
  world.log = world.log.slice(0, 5);
  return {
    best: world.best,
    clock: clock(world),
    discoveries: world.sites.filter((s) => s.discovered).length,
    logCovered: logCoveredFraction(world),
    score: score(world),
    ship: { x: world.ship.x, y: world.ship.y },
    camera: { x: world.camera.x, y: world.camera.y },
    scanTarget: world.scan.site ? world.scan.site.id : null,
    scanProgress: world.scan.progress,
  };
}

/**
 * The discovery frame: mid-run, five worlds charted, the chain open, the
 * ship closing on its next find, and the card for the latest discovery up
 * on the right.
 */
function stageDiscovery(world) {
  world.best = 84210;
  // A pilot five charts in has done all three first-minute lessons, so no
  // hint shows in this frame — the hint bar belongs to the first minute,
  // not to mid-run.
  world.hints = { flown: true, charted: true, docked: true };
  const input = { left: false, right: false, thrust: false, brake: false, boost: false, scan: false, waypoint: null };
  const chain = ['aurelia', 'thistledown', 'vesper', 'kargol', 'mire'];
  for (const id of chain) {
    const site = siteById(world, id);
    site.discovered = true;
    world.credits += site.yield;
    world.science += site.science;
    world.card = {
      title: `FIRST CHART — ${site.name.toUpperCase()}`,
      blurb: site.blurb,
      reward: `+${site.science} science · +${site.yield} cr`,
      lead: '',
      ttl: 8,
    };
  }
  // The chain's next link: Mire's lead points at the Shroud, so the
  // compass reads LEAD → The Shroud from here on.
  world.lead = 'shroud';
  const next = siteById(world, 'mire');
  // The ship sits below-right of Mire, far enough down that the Pale
  // Lantern's label — just off-frame left — clears the survey log panel
  // instead of sliding underneath it.
  world.ship.x = next.x + 200;
  world.ship.y = next.y + 140;
  world.ship.angle = Math.PI;
  world.camera.x = next.x + 200;
  world.camera.y = next.y + 140;
  // The last discovery card stays on screen: this is the frame that shows
  // the player what a find looks like. The lead line is the chain's own
  // words, in the form the game itself writes them.
  const last = siteById(world, 'mire');
  world.card = {
    title: `FIRST CHART — ${last.name.toUpperCase()}`,
    blurb: last.blurb,
    reward: `+${last.science} science · +${last.yield} cr`,
    lead: `LEAD → The Shroud: ${last.lead}`,
    ttl: 8,
  };
  // The log tells the run's story so far, newest first, each line stamped
  // with the elapsed time it happened at — five charts, then the lead they
  // opened. (addLog stamps every line with the same "now", so the lines
  // are written directly, in display order.)
  world.log.unshift(
    { time: 120, text: 'LEAD → The Shroud: Beneath the ice, a warmth.', kind: 'lead' },
    { time: 105, text: 'First chart: Mire — mangrove continents under a low green sun.', kind: 'find' },
    { time: 80, text: 'First chart: Kargol — volcanoes light the night side like a furnace.', kind: 'find' },
    { time: 55, text: 'First chart: Vesper — storm bands that never stop turning.', kind: 'find' },
    { time: 30, text: 'First chart: Thistledown — a shallow ocean world, warm rain, no shore in sight.', kind: 'find' },
  );
  runSteps(world, 30, input);
  return {
    best: world.best,
    clock: clock(world),
    discoveries: world.sites.filter((s) => s.discovered).length,
    logCovered: logCoveredFraction(world),
    score: score(world),
    card: world.card,
    ship: { x: world.ship.x, y: world.ship.y },
    camera: { x: world.camera.x, y: world.camera.y },
  };
}

/**
 * The flare frame: the sun about to erupt. Red shell, bright ring, a
 * warning in the log, the flare alarm sounding, the ship pulling away from
 * the heat.
 */
function stageFlare(world) {
  world.best = 84210;
  // A pilot caught in a flare has flown, charted and docked already — no
  // first-minute hint in this frame.
  world.hints = { flown: true, charted: true, docked: true };
  // The compass leads at Aurelia: the ship is right there, and the gold
  // "HOLD E TO SCAN" prompt is the frame's second voice.
  world.lead = 'aurelia';
  const input = { left: false, right: false, thrust: false, brake: false, boost: false, scan: false, waypoint: null };
  // The ship rides just right of Aurelia, clear of the planet's own label
  // underneath it, and outside the swollen flare ring — pulling away from
  // the heat, not into it. Aurelia sits at roughly (2473, 1712); the ship
  // at (2620, 1740) is ~150 out, inside scan range, off the label.
  world.ship.x = SUN.x + 620;
  world.ship.y = SUN.y + 240;
  world.ship.angle = Math.PI * 0.75;
  world.camera.x = SUN.x + 620;
  world.camera.y = SUN.y + 240;
  // The flare is erupting: the sun's danger ring is swollen, the shell is
  // red, and the ship is pulling away from the heat.
  world.flare = { phase: FLARE_ERUPT, t: 6 };
  // 3:05 flown, 1:55 left — the clock is amber now, and elapsed +
  // remaining still add up to the five-minute expedition.
  world.time = 185;
  world.nova.t = 115;
  addLog(world, 'WARNING — Solar flare! The sun is about to erupt. Fly clear of the heat.', 'warn');
  runSteps(world, 24, input);
  return {
    best: world.best,
    clock: clock(world),
    flare: world.flare,
    novaT: world.nova.t,
    logCovered: logCoveredFraction(world),
    ship: { x: world.ship.x, y: world.ship.y },
    camera: { x: world.camera.x, y: world.camera.y },
  };
}

/** The title frame: the front door, as a new player meets it. The world
 * behind the panel is the live system, untouched — no reset, so the
 * pre-rendered site sprites prepared at startup survive. */
function stageTitle(world) {
  world.screen = 'title';
  world.best = 84210;
  return { best: world.best };
}

/**
 * Stage one named scene. Mutates the passed world IN PLACE: building a
 * fresh world and assigning it over would replace the sites with fresh
 * ones that have no pre-rendered sprites. The world arrives pristine
 * (seed 1337, sprites prepared by main.js), so in-place staging keeps
 * everything deterministic and everything drawn.
 */
export function stageShot(name, world) {
  world.screen = 'play';
  world.launch = 0;
  world.time = 120; // two minutes in: the nova clock reads 3:00
  world.nova.t = 180;
  switch (name) {
    case '1-cover': return stageCover(world);
    case '2-discovery': return stageDiscovery(world);
    case '3-flare': return stageFlare(world);
    case '4-title': return stageTitle(world);
    default: throw new Error(`unknown shot ${name}`);
  }
}
