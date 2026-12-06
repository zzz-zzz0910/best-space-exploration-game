// Starlight Cartographer VII — the dangers that make a route a decision.
// The Maw's gravity, the sun's flare cycle, the lifepod beacon — and the
// Dying Sun itself, the clock the whole expedition runs against. Each hazard
// lives here, apart from the ship's flight rules, so each one can be read
// and tuned on its own. Pure simulation: no canvas, no sound, no DOM.
import { BEACON, FLARE, MAW, NOVA, SUN, WORLD } from './config.js';
import { clamp, distance, range } from './random.js';

export const FLARE_CALM = 'calm';
export const FLARE_WARN = 'warn';
export const FLARE_ERUPT = 'erupt';
// The flare's danger radius grows as the eruption approaches: the warn
// phase is already wider than calm, so a pilot who heeds the warning has
// room to clear out before the burn triples.
export const FLARE_WARN_RADIUS = 330;

/** Fresh hazard state for a new expedition. */
export function createHazards(rng) {
  return {
    maw: { x: MAW.x, y: MAW.y, radius: MAW.radius, spin: 0 },
    flare: { phase: FLARE_CALM, t: FLARE.cycle },
    beacon: { active: false, x: 0, y: 0, timer: 0, next: BEACON.firstIn, id: 0, kind: 'beacon', name: 'Lifepod', size: 24, science: BEACON.science, yield: BEACON.yield, blurb: 'A survivor, waiting in the dark.', discovered: false },
    nova: { t: NOVA.seconds, warned: false },
    rng,
  };
}

/** The sun's current danger radius: it swells while a flare erupts. */
export function flareRadius(flare) {
  return flare.phase === FLARE_ERUPT ? SUN.flareMax : SUN.flare;
}

/** The hull burn per second inside the flare zone right now. */
export function flareBurn(flare) {
  return flare.phase === FLARE_ERUPT ? FLARE.burn : 6;
}

/** Step the flare clock: calm → warning → eruption → calm again. */
export function stepFlare(world, dt) {
  const flare = world.flare;
  flare.t -= dt;
  if (flare.t > 0) return null;
  if (flare.phase === FLARE_CALM) {
    flare.phase = FLARE_WARN;
    flare.t = FLARE.warn;
    return 'warn';
  }
  if (flare.phase === FLARE_WARN) {
    flare.phase = FLARE_ERUPT;
    flare.t = FLARE.erupt;
    return 'erupt';
  }
  flare.phase = FLARE_CALM;
  flare.t = FLARE.cycle;
  return 'calm';
}

/**
 * The Maw pulls the ship toward it. The pull grows as the ship closes in,
 * and inside the kill radius the hull shreds. Returns the hull damage dealt
 * this step (0 when the ship is out of reach).
 */
export function applyBlackHole(world, dt) {
  const ship = world.ship;
  const maw = world.maw;
  maw.spin += dt * 0.9;
  const d = distance(ship.x, ship.y, maw.x, maw.y);
  if (d >= MAW.pullRadius) return 0;
  const closeness = 1 - d / MAW.pullRadius;
  const pull = MAW.pull * closeness + 40;
  const ax = ((maw.x - ship.x) / d) * pull;
  const ay = ((maw.y - ship.y) / d) * pull;
  ship.vx += ax * dt;
  ship.vy += ay * dt;
  if (d < MAW.killRadius) {
    ship.hull -= MAW.burn * dt;
    world.shake = Math.max(world.shake, 0.8);
    return MAW.burn * dt;
  }
  return 0;
}

/**
 * Step the lifepod beacon: it appears on a timer, counts down while lit, and
 * goes dark if nobody reaches it. Returns 'spawned', 'lost' or null.
 */
export function stepBeacon(world, dt) {
  const beacon = world.beacon;
  if (!beacon.active) {
    beacon.next -= dt;
    if (beacon.next > 0) return null;
    beacon.active = true;
    beacon.id += 1;
    beacon.timer = BEACON.lifetime;
    beacon.x = range(world.rng, 400, WORLD.width - 400);
    beacon.y = range(world.rng, 400, WORLD.height - 400);
    // Never strand a rescue on top of the Maw or inside the flare zone.
    if (distance(beacon.x, beacon.y, MAW.x, MAW.y) < 500) beacon.x = clamp(beacon.x + 700, 400, WORLD.width - 400);
    if (distance(beacon.x, beacon.y, SUN.x, SUN.y) < SUN.flare + 120) beacon.y = clamp(beacon.y - 500, 400, WORLD.height - 400);
    return 'spawned';
  }
  beacon.timer -= dt;
  if (beacon.timer > 0) return null;
  beacon.active = false;
  beacon.next = BEACON.interval;
  return 'lost';
}

/**
 * Step the Dying Sun. Returns 'warn' once, when the clock crosses the
 * one-minute mark, and 'nova' when it reaches zero. The clock only runs
 * while the expedition is actually flying — not during the launch, and not
 * on the title screen.
 */
export function stepNova(world, dt) {
  const nova = world.nova;
  nova.t -= dt;
  if (!nova.warned && nova.t <= NOVA.warnAt) {
    nova.warned = true;
    return 'warn';
  }
  if (nova.t <= 0) {
    nova.t = 0;
    return 'nova';
  }
  return null;
}
