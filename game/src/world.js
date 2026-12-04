// Starlight Cartographer — the world. Builds the Heliotrope system from a
// seed and steps it forward: Newtonian flight, scanning, pickups, asteroid
// hits, solar flares, docking at Port Meridian, and the expedition's end.
// Pure simulation: no canvas, no sound, no DOM — the renderer reads this
// state and draws it, and the screenshot autopilot drives it.
import {
  ASTEROID_HIT, COUNTS, DOCK, FLARE_HIT, HOME, PICKUP, PLANET_BOUNCE,
  SCAN, SCORE, SHIP, SITES, SUN, WORLD,
} from './config.js';
import { clamp, distance, int, mulberry32, range, wrapAngle } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_DISCOVERED = 1;
export const EVENT_PICKUP = 2;
export const EVENT_HIT = 4;
export const EVENT_OVER = 8;
export const EVENT_WIN = 16;
export const EVENT_DOCKED = 32;
export const KIND_CRYSTAL = 'crystal';
export const KIND_FUEL = 'fuel';
export const KIND_ASTEROID = 'asteroid';

/** Build a fresh system. `seed` fixes every star, rock and crystal. */
export function createWorld(seed) {
  const rng = mulberry32(seed);
  const sites = SITES.map((def, i) => {
    const angle = def.angle !== undefined ? def.angle : (i / SITES.length) * Math.PI * 2 + 0.35;
    return {
      ...def,
      x: SUN.x + Math.cos(angle) * def.orbit,
      y: SUN.y + Math.sin(angle) * def.orbit * 0.82,
      discovered: false,
    };
  });
  const home = {
    id: 'home', kind: 'station', name: HOME.name,
    x: SUN.x + Math.cos(HOME.angle) * HOME.orbit,
    y: SUN.y + Math.sin(HOME.angle) * HOME.orbit * 0.82,
    size: HOME.size, color: '#7dd8ff', glow: '#bfeaff',
  };
  const stars = [];
  for (let i = 0; i < COUNTS.stars; i += 1) {
    stars.push({ x: range(rng, 0, WORLD.width), y: range(rng, 0, WORLD.height), r: range(rng, 0.6, 2.2), layer: int(rng, 0, 2), tw: range(rng, 0, Math.PI * 2) });
  }
  const nebulae = [];
  for (let i = 0; i < 7; i += 1) {
    nebulae.push({ x: range(rng, 300, WORLD.width - 300), y: range(rng, 300, WORLD.height - 300), r: range(rng, 260, 520), hue: pickHue(rng) });
  }
  const asteroids = [];
  for (let i = 0; i < COUNTS.asteroids; i += 1) {
    // A belt between Vesper and Kargol, plus a few strays everywhere else —
    // but never near Port Meridian, where the expedition launches.
    const inBelt = rng() < 0.7;
    const a = range(rng, 0, Math.PI * 2);
    const orbit = inBelt ? range(rng, 1050, 1220) : range(rng, 550, 2100);
    const x = SUN.x + Math.cos(a) * orbit;
    const y = SUN.y + Math.sin(a) * orbit * 0.82;
    const verts = [];
    const n = int(rng, 7, 10);
    for (let v = 0; v < n; v += 1) verts.push(range(rng, 0.7, 1.3));
    asteroids.push({
      x: clamp(x, 60, WORLD.width - 60), y: clamp(y, 60, WORLD.height - 60),
      r: range(rng, 12, 30), vx: range(rng, -14, 14), vy: range(rng, -14, 14),
      rot: range(rng, 0, Math.PI * 2), spin: range(rng, -0.4, 0.4), verts,
    });
  }
  // Keep the launch lane clear: push any rock within 260 of the ship away.
  const spawnX = home.x + 190;
  const spawnY = home.y + 60;
  for (const rock of asteroids) {
    if (distance(rock.x, rock.y, spawnX, spawnY) < 260) {
      rock.x = clamp(rock.x + 500, 60, WORLD.width - 60);
      rock.y = clamp(rock.y - 300, 60, WORLD.height - 60);
    }
  }
  const crystals = [];
  for (let i = 0; i < COUNTS.crystals; i += 1) {
    crystals.push({ kind: KIND_CRYSTAL, x: range(rng, 120, WORLD.width - 120), y: range(rng, 120, WORLD.height - 120), active: true, phase: range(rng, 0, Math.PI * 2) });
  }
  const fuelPods = [];
  for (let i = 0; i < COUNTS.fuelPods; i += 1) {
    fuelPods.push({ kind: KIND_FUEL, x: range(rng, 120, WORLD.width - 120), y: range(rng, 120, WORLD.height - 120), active: true, phase: range(rng, 0, Math.PI * 2) });
  }
  // Two fuel pods parked near home so a dry ship can always limp back.
  fuelPods[0].x = home.x + 280; fuelPods[0].y = home.y + 140;
  fuelPods[1].x = home.x - 160; fuelPods[1].y = home.y - 120;
  return {
    seed, time: 0, rng,
    ship: { x: home.x + 190, y: home.y + 60, vx: 0, vy: 0, angle: -Math.PI / 2, hull: SHIP.hull, fuel: SHIP.fuel, thrusting: false, boosting: false, invuln: 0 },
    sites, home, stars, nebulae, asteroids, crystals, fuelPods,
    credits: 0, science: 0, crystalsCollected: 0,
    log: [], banner: null, bannerTime: 0,
    scan: { site: null, progress: 0 },
    screen: 'title', overReason: '', stranded: 0, docked: false,
    camera: { x: home.x, y: home.y },
    best: 0,
  };
}

function pickHue(rng) {
  const hues = [265, 200, 320, 180, 20];
  return hues[Math.floor(rng() * hues.length)];
}

/** Reset a world to its starting state, keeping the seed. */
export function resetWorld(world) {
  const fresh = createWorld(world.seed);
  fresh.best = world.best;
  Object.keys(fresh).forEach((k) => { world[k] = fresh[k]; });
}

/** Add a line to the survey log (newest first, six kept). */
export function addLog(world, text) {
  world.log.unshift({ time: world.time, text });
  if (world.log.length > 6) world.log.length = 6;
}

/** Flash a centre-screen banner for a few seconds. */
export function setBanner(world, text, sub) {
  world.banner = { text, sub: sub || '' };
  world.bannerTime = 3.2;
}

export function discoveredCount(world) {
  return world.sites.filter((s) => s.discovered).length;
}

export function score(world) {
  const timeBonus = Math.max(0, SCORE.timeBonus - Math.floor(world.time)) * SCORE.perSecond;
  return world.credits + world.science * SCORE.perScience + discoveredCount(world) * SCORE.perSite + timeBonus;
}

/** One-line objective text for the HUD: what to do next. */
export function objective(world) {
  const left = world.sites.length - discoveredCount(world);
  if (left > 0) return `Chart the system: ${left} site${left === 1 ? '' : 's'} left to scan (hold E near one)`;
  return 'All sites charted — dock at Port Meridian to finish the expedition';
}

function nearestSite(world, maxRange) {
  let best = null;
  let bestD = maxRange;
  for (const site of world.sites) {
    if (site.discovered) continue;
    const d = distance(world.ship.x, world.ship.y, site.x, site.y) - site.size;
    if (d < bestD) { bestD = d; best = site; }
  }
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

  // --- steering and thrust (Newtonian: velocity persists, drag is gentle) ---
  if (input.left) ship.angle -= SHIP.turn * dt;
  if (input.right) ship.angle += SHIP.turn * dt;
  if (input.waypoint) {
    const want = Math.atan2(input.waypoint.y - ship.y, input.waypoint.x - ship.x);
    const diff = wrapAngle(want - ship.angle);
    ship.angle += clamp(diff, -SHIP.turn * dt, SHIP.turn * dt);
  }
  const wantThrust = input.thrust || input.waypoint;
  const boosting = wantThrust && input.boost && ship.fuel > 0;
  ship.thrusting = wantThrust && ship.fuel > 0;
  ship.boosting = boosting;
  if (ship.thrusting) {
    const accel = SHIP.thrust * (boosting ? SHIP.boost : 1);
    ship.vx += Math.cos(ship.angle) * accel * dt;
    ship.vy += Math.sin(ship.angle) * accel * dt;
    ship.fuel = Math.max(0, ship.fuel - (SHIP.fuelDrain + (boosting ? SHIP.boostDrain : 0)) * dt);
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
      events |= EVENT_HIT;
      addLog(world, `Hull hit! Asteroid strike (-${ASTEROID_HIT} hull).`);
      setBanner(world, 'HULL BREACH', 'Asteroid strike — check the damage');
    }
  }

  // --- the sun's flare zone burns ---
  const sunD = distance(ship.x, ship.y, SUN.x, SUN.y);
  if (sunD < SUN.flare) {
    ship.hull -= FLARE_HIT * dt;
    if (Math.floor(world.time * 2) !== Math.floor((world.time - dt) * 2)) {
      addLog(world, 'Warning: solar flare zone — hull burning!');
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
        events |= EVENT_HIT;
        addLog(world, `Hard landing on ${site.name} (-${PLANET_BOUNCE} hull).`);
      }
      ship.vx = Math.cos(push) * Math.abs(into) * 0.5 + ship.vx * 0.4;
      ship.vy = Math.sin(push) * Math.abs(into) * 0.5 + ship.vy * 0.4;
    }
  }

  // --- pickups: crystals pay, fuel pods refuel ---
  for (const item of [...world.crystals, ...world.fuelPods]) {
    if (!item.active) continue;
    if (distance(ship.x, ship.y, item.x, item.y) < PICKUP.radius + SHIP.radius) {
      item.active = false;
      events |= EVENT_PICKUP;
      if (item.kind === KIND_CRYSTAL) {
        world.credits += PICKUP.crystalCredits;
        world.crystalsCollected += 1;
        addLog(world, `Star-crystal recovered (+${PICKUP.crystalCredits} credits).`);
      } else {
        ship.fuel = Math.min(100, ship.fuel + PICKUP.fuelAmount);
        addLog(world, `Fuel pod collected (+${PICKUP.fuelAmount} fuel).`);
      }
    }
  }

  // --- scanning: hold E near an uncharted site to chart it ---
  const target = nearestSite(world, SCAN.range + 60);
  if (input.scan && target && distance(ship.x, ship.y, target.x, target.y) < target.size + SCAN.range) {
    if (world.scan.site !== target) world.scan = { site: target, progress: 0 };
    world.scan.progress += dt / SCAN.seconds;
    if (world.scan.progress >= 1) {
      target.discovered = true;
      world.science += target.science;
      world.credits += target.yield;
      world.scan = { site: null, progress: 0 };
      events |= EVENT_DISCOVERED;
      addLog(world, `Charted ${target.name} — ${target.blurb} (+${target.science} science, +${target.yield} cr).`);
      setBanner(world, `${target.name.toUpperCase()} CHARTED`, target.blurb);
    }
  } else {
    world.scan = { site: null, progress: 0 };
  }

  // --- docking at Port Meridian: refuel, repair, and finish the expedition ---
  const homeD = distance(ship.x, ship.y, world.home.x, world.home.y);
  const wasDocked = world.docked;
  world.docked = homeD < DOCK.range;
  if (world.docked && !wasDocked) {
    events |= EVENT_DOCKED;
    let note = 'Docked at Port Meridian.';
    if (ship.fuel < 100 && world.credits >= DOCK.refuelCost) {
      world.credits -= DOCK.refuelCost;
      ship.fuel = 100;
      note += ` Refuelled (-${DOCK.refuelCost} cr).`;
    } else if (ship.fuel < 100) {
      ship.fuel = 100;
      note += ' Refuelled on the house.';
    }
    if (ship.hull < 100 && world.credits >= DOCK.repairCost) {
      world.credits -= DOCK.repairCost;
      ship.hull = Math.min(100, ship.hull + DOCK.repairAmount);
      note += ` Hull patched (-${DOCK.repairCost} cr).`;
    }
    addLog(world, note);
    if (discoveredCount(world) === world.sites.length) {
      world.screen = 'win';
      events |= EVENT_WIN;
      return events;
    }
  }

  // --- endings ---
  if (ship.hull <= 0) {
    ship.hull = 0;
    world.screen = 'over';
    world.overReason = 'destroyed';
    events |= EVENT_OVER;
    addLog(world, 'The Kestrel broke apart. Expedition lost.');
    return events;
  }
  if (ship.fuel <= 0 && speed < 15) {
    world.stranded += dt;
    if (world.stranded > 1.5) {
      world.screen = 'over';
      world.overReason = 'stranded';
      events |= EVENT_OVER;
      addLog(world, 'Out of fuel, adrift in the dark. Expedition lost.');
      return events;
    }
  } else {
    world.stranded = 0;
  }
  return events;
}
