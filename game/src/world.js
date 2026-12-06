// Starlight Cartographer VI — The Dying Sun Survey. The world. Builds the
// Heliotrope system from a seed and steps it forward: Newtonian flight,
// scanning, pickups, asteroid hits, docking at Port Meridian, the leads that
// chain one discovery to the next, and the sun's death at the end of the
// clock. The hazards themselves (the Maw, the flare cycle, the lifepod
// beacon, the nova) live in hazards.js; this file wires them into the flight
// rules. Pure simulation: no canvas, no sound, no DOM — the renderer reads
// this state and draws it, and the screenshot autopilot drives it.
import {
  ANOMALIES, ANOMALY, ASTEROID_HIT, BEACON, COMET, COUNTS, DOCK, FLARE_HIT,
  HOME, MAW, NOVA, PICKUP, PLANET_BOUNCE, RELIC, RELICS, SCAN, SCORE, SHIP,
  SITES, SUN, WORLD,
} from './config.js';
import { clamp, distance, hashString, int, mulberry32, range, shortLine, wrapAngle } from './random.js';
import { applyBlackHole, createHazards, flareBurn, flareRadius, stepBeacon, stepFlare, stepNova, FLARE_ERUPT, FLARE_WARN } from './hazards.js';

export const EVENT_NONE = 0;
export const EVENT_DISCOVERED = 1;
export const EVENT_PICKUP = 2;
export const EVENT_HIT = 4;
export const EVENT_OVER = 8;
export const EVENT_WIN = 16;
export const EVENT_DOCKED = 32;
export const EVENT_FLARE = 64;
export const EVENT_BEACON = 128;
export const EVENT_NOVA = 256;
export const EVENT_RELIC = 512;
export const KIND_CRYSTAL = 'crystal';
export const KIND_FUEL = 'fuel';
export const KIND_RELIC = 'relic';

/** Build a fresh system. `seed` fixes every star, rock and crystal. */
export function createWorld(seed) {
  const rng = mulberry32(seed);
  const hazards = createHazards(rng);
  const sites = SITES.map((def) => ({
    ...def,
    x: SUN.x + Math.cos(def.angle) * def.orbit,
    y: SUN.y + Math.sin(def.angle) * def.orbit * 0.82,
    discovered: false,
    seed: hashString(def.id),
  }));
  const home = {
    id: 'home', kind: 'station', name: HOME.name,
    x: SUN.x + Math.cos(HOME.angle) * HOME.orbit,
    y: SUN.y + Math.sin(HOME.angle) * HOME.orbit * 0.82,
    size: HOME.size, color: '#7dd8ff', deep: '#1c4a66', glow: '#bfeaff',
  };
  const stars = [];
  for (let i = 0; i < COUNTS.stars; i += 1) {
    stars.push({ x: range(rng, 0, WORLD.width), y: range(rng, 0, WORLD.height), r: range(rng, 0.6, 2.4), layer: int(rng, 0, 2), tw: range(rng, 0, Math.PI * 2), warm: rng() < 0.22 });
  }
  const nebulae = [];
  const nebulaHues = [265, 200, 320, 180, 20, 290];
  for (let i = 0; i < COUNTS.nebulae; i += 1) {
    nebulae.push({ x: range(rng, 250, WORLD.width - 250), y: range(rng, 250, WORLD.height - 250), r: range(rng, 280, 560), hue: nebulaHues[i % nebulaHues.length], alpha: range(rng, 0.10, 0.2) });
  }
  const asteroids = [];
  for (let i = 0; i < COUNTS.asteroids; i += 1) {
    // A belt between Vesper and Kargol, plus a few strays everywhere else —
    // but never near Port Meridian, where the expedition launches. The belt
    // is thin enough to thread, not a wall: a careful pilot crosses it
    // without a scratch, and a careless one pays for it.
    const inBelt = rng() < 0.6;
    const a = range(rng, 0, Math.PI * 2);
    const orbit = inBelt ? range(rng, 960, 1080) : range(rng, 480, 1900);
    const x = SUN.x + Math.cos(a) * orbit;
    const y = SUN.y + Math.sin(a) * orbit * 0.82;
    const verts = [];
    const n = int(rng, 7, 10);
    for (let v = 0; v < n; v += 1) verts.push(range(rng, 0.7, 1.3));
    asteroids.push({
      x: clamp(x, 60, WORLD.width - 60), y: clamp(y, 60, WORLD.height - 60),
      r: range(rng, 12, 30), vx: range(rng, -14, 14), vy: range(rng, -14, 14),
      rot: range(rng, 0, Math.PI * 2), spin: range(rng, -0.4, 0.4), verts,
      shade: range(rng, 0.75, 1.1),
    });
  }
  // The launch lane: the ship starts on the far side of Port Meridian from
  // the sun, 200 out — just outside the dock ring, and far outside the sun's
  // flare zone, so a pilot who does not touch the controls is safe until
  // the first flare. (The old spawn sat inside the erupted flare ring.)
  const homeDx = home.x - SUN.x;
  const homeDy = home.y - SUN.y;
  const homeDist = Math.hypot(homeDx, homeDy);
  const spawnX = home.x + (homeDx / homeDist) * 200;
  const spawnY = home.y + (homeDy / homeDist) * 200;
  const spawnAngle = Math.atan2(homeDy, homeDx);
  for (const rock of asteroids) {
    if (distance(rock.x, rock.y, spawnX, spawnY) < 340) {
      rock.x = clamp(rock.x + 500, 60, WORLD.width - 60);
      rock.y = clamp(rock.y - 300, 60, WORLD.height - 60);
    }
  }
  const crystals = [];
  for (let i = 0; i < COUNTS.crystals; i += 1) {
    crystals.push({ kind: KIND_CRYSTAL, x: range(rng, 120, WORLD.width - 120), y: range(rng, 120, WORLD.height - 120), active: true, phase: range(rng, 0, Math.PI * 2) });
  }
  // The Maw's orbit holds the richest crystals in the system: six of them
  // parked in a ring around the black hole, for pilots willing to risk it.
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + 0.5;
    crystals.push({ kind: KIND_CRYSTAL, x: MAW.x + Math.cos(a) * 360, y: MAW.y + Math.sin(a) * 360, active: true, phase: range(rng, 0, Math.PI * 2), rich: true });
  }
  const fuelPods = [];
  for (let i = 0; i < COUNTS.fuelPods; i += 1) {
    fuelPods.push({ kind: KIND_FUEL, x: range(rng, 120, WORLD.width - 120), y: range(rng, 120, WORLD.height - 120), active: true, phase: range(rng, 0, Math.PI * 2) });
  }
  // Two fuel pods parked near home so a dry ship can always limp back.
  fuelPods[0].x = home.x + 280; fuelPods[0].y = home.y + 140;
  fuelPods[1].x = home.x - 160; fuelPods[1].y = home.y - 120;
  // Four deep-space anomalies drift off the beaten path: a second kind of
  // discovery for pilots who wander. Each one scans like a site.
  const anomalies = [];
  for (let i = 0; i < ANOMALY.count; i += 1) {
    const def = ANOMALIES[i];
    anomalies.push({
      id: `anomaly-${def.id}`, kind: 'anomaly', name: def.name,
      x: range(rng, 300, WORLD.width - 300), y: range(rng, 300, WORLD.height - 300),
      vx: range(rng, -6, 6), vy: range(rng, -6, 6), size: 30,
      discovered: false, phase: range(rng, 0, Math.PI * 2),
      science: ANOMALY.science, yield: ANOMALY.yield, blurb: def.blurb,
    });
  }
  // Three relics, the rarest finds in the system, each parked near a hazard
  // on purpose — the best stories are always told in dangerous places.
  const relics = RELICS.map((def) => ({
    ...def, kind: KIND_RELIC, active: true, size: 22,
    phase: range(rng, 0, Math.PI * 2),
    science: RELIC.science, yield: RELIC.yield,
  }));
  return {
    seed, time: 0, rng,
    ship: { x: spawnX, y: spawnY, vx: 0, vy: 0, angle: spawnAngle, hull: SHIP.hull, fuel: SHIP.fuel, thrusting: false, boosting: false, invuln: 0, trail: [] },
    sites, home, stars, nebulae, asteroids, crystals, fuelPods, anomalies, relics,
    comet: { angle: 0.6, x: 0, y: 0, size: 26, discovered: false, name: 'Comet Halcyon', science: COMET.science, yield: COMET.yield, blurb: 'A once-in-a-decade visitor, tail full of ice and light.' },
    maw: hazards.maw, flare: hazards.flare, beacon: hazards.beacon, nova: hazards.nova,
    particles: [],
    credits: 0, science: 0, crystalsCollected: 0, anomaliesFound: 0, beaconsSaved: 0, relicsFound: 0,
    log: [], banner: null, bannerTime: 0, shake: 0, card: null,
    scan: { site: null, progress: 0 },
    screen: 'title', overReason: '', stranded: 0, docked: false, launch: 0,
    lead: null, dockBonus: 0,
    camera: { x: home.x, y: home.y },
    best: 0,
  };
}

/** Reset a world to its starting state, keeping the seed and best score. */
export function resetWorld(world) {
  const fresh = createWorld(world.seed);
  fresh.best = world.best;
  Object.keys(fresh).forEach((k) => { world[k] = fresh[k]; });
}

/** Add a line to the survey log (newest first, seven kept). */
export function addLog(world, text, kind) {
  world.log.unshift({ time: world.time, text, kind: kind || 'info' });
  if (world.log.length > 7) world.log.length = 7;
}

/** Flash a centre-screen banner for a few seconds. */
export function setBanner(world, text, sub) {
  world.banner = { text, sub: sub || '' };
  world.bannerTime = 3.2;
}

/** Open the discovery card for a freshly charted find. */
export function setCard(world, title, blurb, reward, lead) {
  world.card = { title, blurb, reward, lead: lead || '', ttl: 7 };
}

/** Spawn a burst of glowing particles at a point. */
export function burst(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const a = world.rng() * Math.PI * 2;
    const v = speed * (0.3 + world.rng() * 0.7);
    world.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.7, maxLife: 0.7, size: 2 + world.rng() * 3, color });
  }
  if (world.particles.length > 320) world.particles.splice(0, world.particles.length - 320);
}

export function discoveredCount(world) {
  return world.sites.filter((s) => s.discovered).length;
}

/** The expedition's score: everything found, plus the dock bonus. */
export function score(world) {
  return world.credits + world.science * SCORE.perScience + discoveredCount(world) * SCORE.perSite
    + world.beaconsSaved * SCORE.perBeacon + world.relicsFound * SCORE.perRelic + world.dockBonus;
}

/** A grade for the expedition report, from the final score. */
export function grade(world) {
  const s = score(world);
  if (s >= 30000) return 'S';
  if (s >= 22000) return 'A';
  if (s >= 15000) return 'B';
  if (s >= 9000) return 'C';
  return 'D';
}

/**
 * Bank the haul: end the expedition while docked at Port Meridian. Every
 * second left on the nova clock pays. Call only while docked — the station
 * is the only place a survey can be brought home.
 */
export function finishExpedition(world) {
  if (!world.docked) return false;
  world.dockBonus = Math.floor(world.nova.t) * NOVA.dockBonusPerSecond;
  world.screen = 'win';
  return true;
}

/**
 * The next thing worth flying to. A live lead jumps the queue — the story
 * points somewhere, and the compass follows the story — then the nearest
 * uncharted site, the comet, an anomaly, a relic, or a lit lifepod beacon,
 * which always jumps the queue because its light is dying. The compass, the
 * signal chime, the gold ring in the world and the minimap all point at it:
 * one target, four voices, so a pilot can always find it.
 */
export function nextTarget(world) {
  if (world.beacon.active) {
    return { x: world.beacon.x, y: world.beacon.y, name: `Lifepod ${world.beacon.id}`, kind: 'beacon', distance: distance(world.ship.x, world.ship.y, world.beacon.x, world.beacon.y) };
  }
  if (world.lead) {
    const target = world.sites.find((s) => s.id === world.lead);
    if (target && !target.discovered) {
      return { x: target.x, y: target.y, name: target.name, kind: 'lead', distance: distance(world.ship.x, world.ship.y, target.x, target.y) };
    }
  }
  let best = null;
  let bestD = Infinity;
  const consider = (obj, label) => {
    const d = distance(world.ship.x, world.ship.y, obj.x, obj.y);
    if (d < bestD) { bestD = d; best = { x: obj.x, y: obj.y, name: obj.name, kind: label, distance: d }; }
  };
  for (const site of world.sites) if (!site.discovered) consider(site, 'site');
  for (const a of world.anomalies) if (!a.discovered) consider(a, 'anomaly');
  for (const r of world.relics) if (r.active) consider(r, 'relic');
  if (!world.comet.discovered) consider(world.comet, 'comet');
  if (!best) return { x: world.home.x, y: world.home.y, name: world.home.name, kind: 'home', distance: distance(world.ship.x, world.ship.y, world.home.x, world.home.y) };
  return best;
}

function nearestScannable(world, maxRange) {
  let best = null;
  let bestD = maxRange;
  const consider = (obj, size) => {
    if (obj.discovered) return;
    const d = distance(world.ship.x, world.ship.y, obj.x, obj.y) - (size || 0);
    if (d < bestD) { bestD = d; best = obj; }
  };
  for (const site of world.sites) consider(site, site.size);
  for (const a of world.anomalies) consider(a, a.size);
  consider(world.comet, world.comet.size);
  // The beacon is one persistent object, so the scan can track it across
  // steps instead of meeting a fresh copy every frame.
  if (world.beacon.active) consider(world.beacon, world.beacon.size);
  return best;
}

/**
 * Step the simulation by `dt` seconds. `input` is {left, right, thrust,
 * brake, boost, scan, waypoint} — all plain booleans/numbers, so the
 * autopilot and the keyboard drive the same code. Returns an event bitmask.
 */
export function stepWorld(world, input, dt) {
  if (world.screen !== 'play') return EVENT_NONE;
  let events = EVENT_NONE;
  const ship = world.ship;
  world.time += dt;
  if (world.bannerTime > 0) world.bannerTime -= dt;
  if (world.card && world.card.ttl > 0) world.card.ttl -= dt;
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 2.2);

  // --- the launch: the first seconds are a cinematic, not a flight. The
  // ship pulls away from the dock on its own, the camera draws back, and
  // the sun's clock does not start until the pilot has the stick. The first
  // half of the launch adds speed; the second half bleeds it down to a
  // cruise the pilot can steer — the old launch handed over at 564, faster
  // than the game's own top speed, and the ship coasted away from the first
  // lead while the pilot was still reading the screen. ---
  if (world.launch > 0) {
    world.launch -= dt;
    const away = Math.atan2(ship.y - world.home.y, ship.x - world.home.x);
    ship.angle = away;
    ship.thrusting = true;
    if (world.launch > 1.3) {
      ship.vx += Math.cos(away) * SHIP.thrust * 0.7 * dt;
      ship.vy += Math.sin(away) * SHIP.thrust * 0.7 * dt;
    } else {
      const speed = Math.hypot(ship.vx, ship.vy);
      if (speed > SHIP.cruiseSpeed) {
        const k = Math.min(1, 2.4 * dt);
        ship.vx += (Math.cos(away) * SHIP.cruiseSpeed - ship.vx) * k;
        ship.vy += (Math.sin(away) * SHIP.cruiseSpeed - ship.vy) * k;
      }
    }
    ship.x = clamp(ship.x + ship.vx * dt, 20, WORLD.width - 20);
    ship.y = clamp(ship.y + ship.vy * dt, 20, WORLD.height - 20);
    world.camera.x += (ship.x - world.camera.x) * Math.min(1, 4 * dt);
    world.camera.y += (ship.y - world.camera.y) * Math.min(1, 4 * dt);
    ship.trail.unshift({ x: ship.x, y: ship.y });
    if (ship.trail.length > 22) ship.trail.length = 22;
    return EVENT_NONE;
  }

  // --- hazards tick first: the nova clock, the flare clock, the beacon,
  // the Maw's pull. The nova is the spine of the run: at zero the sun dies
  // and the expedition ends in a final transmission. ---
  const novaChange = stepNova(world, dt);
  if (novaChange === 'warn') {
    events |= EVENT_NOVA;
    addLog(world, 'One minute left. The sun is dying — bring the survey home.', 'warn');
    setBanner(world, 'ONE MINUTE', 'The sun is dying. Dock at Port Meridian to bank your haul');
  } else if (novaChange === 'nova') {
    world.screen = 'nova';
    world.overReason = 'nova';
    events |= EVENT_NOVA | EVENT_OVER;
    burst(world, SUN.x, SUN.y, '#ffffff', 60, 420);
    burst(world, ship.x, ship.y, '#ffd27a', 24, 200);
    addLog(world, 'The sun has gone nova. Final transmission sent.', 'warn');
    return events;
  }
  const flareChange = stepFlare(world, dt);
  if (flareChange === FLARE_WARN) {
    events |= EVENT_FLARE;
    addLog(world, 'Solar flare warning — the sun is about to erupt!', 'warn');
    setBanner(world, 'SOLAR FLARE INCOMING', 'Clear the sun — the danger ring is about to swell');
  } else if (flareChange === FLARE_ERUPT) {
    events |= EVENT_FLARE;
    addLog(world, 'Solar flare erupting! Stay clear of the sun.', 'warn');
    setBanner(world, 'SOLAR FLARE', 'The sun is burning — keep your distance');
  } else if (flareChange === 'calm') {
    addLog(world, 'The flare has passed. The sun is calm again.', 'info');
  }
  const beaconChange = stepBeacon(world, dt);
  if (beaconChange === 'spawned') {
    events |= EVENT_BEACON;
    addLog(world, `Distress beacon lit — a lifepod is drifting out there (${BEACON.lifetime}s).`, 'warn');
    setBanner(world, 'DISTRESS BEACON', 'A lifepod is calling. Reach it before its light dies');
  } else if (beaconChange === 'lost') {
    events |= EVENT_BEACON;
    addLog(world, 'The lifepod beacon went dark. Nobody reached it in time.', 'warn');
  }
  const mawDamage = applyBlackHole(world, dt);
  if (mawDamage > 0 && Math.floor(world.time * 2) !== Math.floor((world.time - dt) * 2)) {
    addLog(world, 'The Maw is tearing at the hull — pull away!', 'warn');
  }

  // --- the comet rides its long ellipse around the sun ---
  world.comet.angle += (Math.PI * 2 / COMET.period) * dt;
  world.comet.x = SUN.x + Math.cos(world.comet.angle) * COMET.orbitA;
  world.comet.y = SUN.y + Math.sin(world.comet.angle) * COMET.orbitB * 0.82;
  for (const a of world.anomalies) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.phase += dt * 0.7;
    if (a.x < 200 || a.x > WORLD.width - 200) a.vx *= -1;
    if (a.y < 200 || a.y > WORLD.height - 200) a.vy *= -1;
  }
  for (const r of world.relics) r.phase += dt * 0.9;
  // --- particles age and drift ---
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const p = world.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.98;
    p.vy *= 0.98;
    if (p.life <= 0) world.particles.splice(i, 1);
  }

  // --- steering and thrust (Newtonian: velocity persists, drag is gentle) ---
  if (input.left) ship.angle -= SHIP.turn * dt;
  if (input.right) ship.angle += SHIP.turn * dt;
  if (input.waypoint) {
    const want = Math.atan2(input.waypoint.y - ship.y, input.waypoint.x - ship.x);
    const diff = wrapAngle(want - ship.angle);
    ship.angle += clamp(diff, -SHIP.turn * dt, SHIP.turn * dt);
  }
  // The brake is an explicit "stop" and it wins over the waypoint. The
  // waypoint is a stale, forgotten order — a click from a minute ago —
  // and if it keeps the throttle open while the pilot brakes, the two
  // fight: below ~130 speed the thrust (340) beats the brake (2.6×speed),
  // so a ship braking into Port Meridian settles into a stable orbit at
  // ~140 out, ~80 speed, and never docks. The keyboard thrust (W) is a
  // live order and still counts; only the remembered waypoint yields.
  const wantThrust = (input.thrust || input.waypoint) && !input.brake;
  const boosting = wantThrust && input.boost && ship.fuel > 0;
  ship.thrusting = wantThrust && ship.fuel > 0;
  ship.boosting = boosting;
  if (ship.thrusting) {
    const accel = SHIP.thrust * (boosting ? SHIP.boost : 1);
    ship.vx += Math.cos(ship.angle) * accel * dt;
    ship.vy += Math.sin(ship.angle) * accel * dt;
    ship.fuel = Math.max(0, ship.fuel - (SHIP.fuelDrain + (boosting ? SHIP.boostDrain : 0)) * dt);
    // Exhaust sparks trail behind the nozzle.
    const bx = ship.x - Math.cos(ship.angle) * 18;
    const by = ship.y - Math.sin(ship.angle) * 18;
    world.particles.push({ x: bx, y: by, vx: -Math.cos(ship.angle) * 90 + (world.rng() - 0.5) * 40, vy: -Math.sin(ship.angle) * 90 + (world.rng() - 0.5) * 40, life: 0.45, maxLife: 0.45, size: 2.5, color: boosting ? '#ffb347' : '#7dd8ff' });
  }
  if (input.brake) {
    ship.vx *= Math.max(0, 1 - SHIP.brake * dt);
    ship.vy *= Math.max(0, 1 - SHIP.brake * dt);
  }
  const drag = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x = clamp(ship.x + ship.vx * dt, 20, WORLD.width - 20);
  ship.y = clamp(ship.y + ship.vy * dt, 20, WORLD.height - 20);
  if (ship.x <= 20 || ship.x >= WORLD.width - 20) ship.vx *= -0.4;
  if (ship.y <= 20 || ship.y >= WORLD.height - 20) ship.vy *= -0.4;
  // Remember the trail so the renderer can draw a fading wake.
  ship.trail.unshift({ x: ship.x, y: ship.y });
  if (ship.trail.length > 22) ship.trail.length = 22;

  // --- camera follows the ship ---
  world.camera.x += (ship.x - world.camera.x) * Math.min(1, 4 * dt);
  world.camera.y += (ship.y - world.camera.y) * Math.min(1, 4 * dt);

  // --- asteroids drift and hit (one hit grants brief invulnerability, so a
  // single rock cannot shred the hull frame after frame) ---
  if (ship.invuln > 0) ship.invuln -= dt;
  for (const rock of world.asteroids) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.rot += rock.spin * dt;
    if (rock.x < 30 || rock.x > WORLD.width - 30) rock.vx *= -1;
    if (rock.y < 30 || rock.y > WORLD.height - 30) rock.vy *= -1;
    const d = distance(ship.x, ship.y, rock.x, rock.y);
    if (d < rock.r + SHIP.radius) {
      const push = Math.atan2(ship.y - rock.y, ship.x - rock.x);
      ship.vx += Math.cos(push) * 160;
      ship.vy += Math.sin(push) * 160;
      rock.vx -= Math.cos(push) * 40;
      rock.vy -= Math.sin(push) * 40;
      if (ship.invuln > 0) continue;
      ship.hull -= ASTEROID_HIT;
      ship.invuln = 0.8;
      world.shake = 1;
      events |= EVENT_HIT;
      burst(world, ship.x, ship.y, '#ffb347', 14, 160);
      addLog(world, `Hull hit! Asteroid strike (-${ASTEROID_HIT} hull).`, 'warn');
      setBanner(world, 'HULL BREACH', 'Asteroid strike — check the damage');
    }
  }

  // --- the sun's flare zone burns (harder while a flare erupts) ---
  // A docked ship is inside the station: the flare cannot touch it.
  const sunD = distance(ship.x, ship.y, SUN.x, SUN.y);
  if (!world.docked && sunD < flareRadius(world.flare)) {
    ship.hull -= flareBurn(world.flare) * dt;
    if (Math.floor(world.time * 2) !== Math.floor((world.time - dt) * 2)) {
      addLog(world, world.flare.phase === FLARE_ERUPT ? 'Solar flare burning the hull — get clear!' : 'Warning: solar flare zone — hull burning!', 'warn');
    }
  }

  // --- planets are solid: bounce off, hard hits hurt ---
  for (const site of world.sites) {
    if (site.kind !== 'planet') continue;
    const d = distance(ship.x, ship.y, site.x, site.y);
    if (d < site.size + SHIP.radius) {
      const push = Math.atan2(ship.y - site.y, ship.x - site.x);
      ship.x = site.x + Math.cos(push) * (site.size + SHIP.radius + 1);
      ship.y = site.y + Math.sin(push) * (site.size + SHIP.radius + 1);
      const into = -(Math.cos(push) * ship.vx + Math.sin(push) * ship.vy);
      if (into > 120 && ship.invuln <= 0) {
        ship.hull -= PLANET_BOUNCE;
        ship.invuln = 0.8;
        world.shake = 0.7;
        events |= EVENT_HIT;
        burst(world, ship.x, ship.y, '#ff8a66', 10, 120);
        addLog(world, `Hard landing on ${site.name} (-${PLANET_BOUNCE} hull).`, 'warn');
      }
      ship.vx = Math.cos(push) * Math.abs(into) * 0.5 + ship.vx * 0.4;
      ship.vy = Math.sin(push) * Math.abs(into) * 0.5 + ship.vy * 0.4;
    }
  }

  // --- pickups: crystals pay, fuel pods refuel, relics are the rarest finds ---
  for (const item of [...world.crystals, ...world.fuelPods, ...world.relics]) {
    if (!item.active) continue;
    if (distance(ship.x, ship.y, item.x, item.y) < PICKUP.radius + SHIP.radius) {
      item.active = false;
      events |= EVENT_PICKUP;
      if (item.kind === KIND_CRYSTAL) {
        const pay = item.rich ? PICKUP.crystalCredits * 2 : PICKUP.crystalCredits;
        world.credits += pay;
        world.crystalsCollected += 1;
        burst(world, item.x, item.y, '#8fe8ff', 10, 110);
        addLog(world, item.rich ? `Rich star-crystal from the Maw's orbit (+${pay} credits).` : `Star-crystal recovered (+${pay} credits).`, 'pickup');
      } else if (item.kind === KIND_FUEL) {
        ship.fuel = Math.min(100, ship.fuel + PICKUP.fuelAmount);
        burst(world, item.x, item.y, '#7dff9a', 10, 110);
        addLog(world, `Fuel pod collected (+${PICKUP.fuelAmount} fuel).`, 'pickup');
      } else {
        world.science += item.science;
        world.credits += item.yield;
        world.relicsFound += 1;
        events |= EVENT_RELIC;
        burst(world, item.x, item.y, '#ffd27a', 26, 200);
        addLog(world, `Relic recovered: ${item.name} — ${shortLine(item.blurb)}`, 'find');
        setBanner(world, `RELIC: ${item.name.toUpperCase()}`, item.blurb);
        setCard(world, item.name, item.blurb, `+${item.science} science · +${item.yield} cr`, '');
      }
    }
  }

  // --- scanning: hold E near an uncharted site, anomaly, comet or lifepod.
  // The scan is sticky: once it locks onto a target it stays locked while
  // that target is in range, even if another find drifts marginally closer.
  // Without that, the scan flickers between two near finds and never
  // finishes — the pilot holds the beam on one thing until it is charted. ---
  let target = world.scan.site;
  if (target && (!input.scan || target.discovered || distance(ship.x, ship.y, target.x, target.y) >= (target.size || 0) + SCAN.range)) {
    target = null;
    world.scan = { site: null, progress: 0 };
  }
  if (!target) target = nearestScannable(world, SCAN.range + 60);
  if (input.scan && target && distance(ship.x, ship.y, target.x, target.y) < (target.size || 0) + SCAN.range) {
    if (world.scan.site !== target) world.scan = { site: target, progress: 0 };
    world.scan.progress += dt / SCAN.seconds;
    if (world.scan.progress >= 1) {
      world.science += target.science;
      world.credits += target.yield;
      world.scan = { site: null, progress: 0 };
      events |= EVENT_DISCOVERED;
      burst(world, target.x, target.y, '#a5f3c0', 26, 200);
      const reward = `+${target.science} science · +${target.yield} cr`;
      // The log keeps the headline, not the receipt: the reward already
      // shows on the discovery card, so a log line that repeats it is a
      // line that gets cut off mid-sentence in a still frame. Chart lines
      // carry one thought — the find and its first clause.
      if (target.kind === 'anomaly') {
        target.discovered = true;
        world.anomaliesFound += 1;
        addLog(world, `Anomaly resolved: ${target.name} — ${shortLine(target.blurb)}`, 'find');
        setBanner(world, `${target.name.toUpperCase()} RESOLVED`, target.blurb);
        setCard(world, target.name, target.blurb, reward, '');
      } else if (target.kind === 'beacon') {
        world.beacon.active = false;
        world.beacon.next = BEACON.interval;
        world.beaconsSaved += 1;
        events |= EVENT_BEACON;
        addLog(world, `Lifepod ${world.beacon.id} recovered — a survivor, safe aboard.`, 'find');
        setBanner(world, 'SURVIVOR RESCUED', 'A lifepod crew is safe aboard the Kestrel');
        setCard(world, `Lifepod ${world.beacon.id}`, target.blurb, reward, '');
      } else if (target.kind === 'comet' || target.name === 'Comet Halcyon') {
        target.discovered = true;
        addLog(world, `Comet Halcyon charted — ${shortLine(target.blurb)}`, 'find');
        setBanner(world, 'COMET HALCYON CHARTED', target.blurb);
        setCard(world, 'Comet Halcyon', target.blurb, reward, '');
      } else {
        target.discovered = true;
        // Charting a site opens the next chapter: the lead points at the
        // next find, and the compass follows the story.
        world.lead = target.leadTo || null;
        const next = world.sites.find((s) => s.id === world.lead);
        addLog(world, `Charted ${target.name} — ${shortLine(target.blurb)}`, 'find');
        if (next) addLog(world, `LEAD → ${next.name}: ${shortLine(target.lead)}`, 'lead');
        setBanner(world, `${target.name.toUpperCase()} CHARTED`, target.blurb);
        setCard(world, target.name, target.blurb, reward, next ? `LEAD → ${next.name}: ${target.lead}` : '');
      }
    }
  } else {
    world.scan = { site: null, progress: 0 };
  }

  // --- docking at Port Meridian: refuel, repair, and the choice to finish.
  // The station is a safe harbour, and its service is free: the old version
  // charged credits and waived the bill when the pilot was broke, which
  // meant the price was never real. The price of docking is the time it
  // costs to fly home — and with the dock bonus at 3 credits a second, an
  // early return is now a genuine decision. Docking does NOT end the run by
  // itself — ending is a deliberate choice (press ENTER while docked),
  // because a surveyor racing past the station, or one who only needs a
  // patch, must not lose their expedition by accident. ---
  const homeD = distance(ship.x, ship.y, world.home.x, world.home.y);
  const wasDocked = world.docked;
  const dockSpeed = Math.hypot(ship.vx, ship.vy);
  world.docked = homeD < DOCK.range && dockSpeed < 60;
  if (world.docked && !wasDocked) {
    events |= EVENT_DOCKED;
    // Moored is moored: drop the stale waypoint, or the moment the pilot
    // releases the brake the ship throttles straight through the station
    // and out of the dock again.
    input.waypoint = null;
    let note = 'Docked at Port Meridian.';
    if (ship.fuel < 100) {
      ship.fuel = 100;
      note += ' Refuelled.';
    }
    if (ship.hull < 100) {
      ship.hull = Math.min(100, ship.hull + DOCK.repairAmount);
      note += ' Hull patched.';
    }
    addLog(world, note, 'info');
  }

  // --- endings ---
  if (ship.hull <= 0) {
    ship.hull = 0;
    world.screen = 'over';
    world.overReason = 'destroyed';
    events |= EVENT_OVER;
    burst(world, ship.x, ship.y, '#ff6a4d', 40, 260);
    addLog(world, 'The Kestrel broke apart. Expedition lost.', 'warn');
    return events;
  }
  if (ship.fuel <= 0 && speed < 15) {
    world.stranded += dt;
    if (world.stranded > 1.5) {
      world.screen = 'over';
      world.overReason = 'stranded';
      events |= EVENT_OVER;
      addLog(world, 'Out of fuel, adrift in the dark. Expedition lost.', 'warn');
      return events;
    }
  } else {
    world.stranded = 0;
  }
  return events;
}
