// Starlight Cartographer — screenshot scenes. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (turn toward the nearest uncharted site, thrust when lined up,
// hold E to scan when in range, brake near the target), so every frame is
// what a short game really looks like and the same seed always gives the
// same frame. The start scene shows the title over a live system; the play
// scene is mid-expedition with discoveries logged; the end scene is a
// reckless run into the asteroid belt that ends the expedition.
import { STEP, SUN } from './config.js';
import { distance, wrapAngle } from './random.js';
import { addLog, resetWorld, score, stepWorld, EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 75;
const END_LIMIT_SECONDS = 300;

/** Steer toward `target` with a little asteroid avoidance. */
function speedOf(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

function autopilot(world, reckless) {
  const ship = world.ship;
  const input = { left: false, right: false, thrust: false, brake: false, boost: false, scan: false, waypoint: null };
  let tx;
  let ty;
  if (reckless) {
    // Full speed at the sun: a hurried pilot, caught out by the belt.
    tx = SUN.x;
    ty = SUN.y;
  } else {
    let target = null;
    let bestD = Infinity;
    for (const site of world.sites) {
      if (site.discovered) continue;
      const d = distance(ship.x, ship.y, site.x, site.y);
      if (d < bestD) { bestD = d; target = site; }
    }
    if (!target) {
      tx = world.home.x;
      ty = world.home.y;
    } else {
      tx = target.x;
      ty = target.y;
      const d = distance(ship.x, ship.y, target.x, target.y);
      if (d < target.size + 150) {
        // In scan range: hold still and scan, never thrust into the planet.
        input.scan = true;
        input.brake = true;
      } else if (d < target.size + 260 && speedOf(ship) > 130) {
        input.brake = true;
      }
    }
  }
  // Never sit in the sun's flare zone: if inside it, run straight out.
  const sunD = distance(ship.x, ship.y, SUN.x, SUN.y);
  if (sunD < SUN.flare + 90) {
    const away = Math.atan2(ship.y - SUN.y, ship.x - SUN.x);
    tx = ship.x + Math.cos(away) * 400;
    ty = ship.y + Math.sin(away) * 400;
    input.scan = false;
    input.brake = false;
  }
  // Dodge the nearest rock dead ahead: steer around it on the side the
  // target lies, and brake if it is right on top of the ship.
  let threat = null;
  let threatD = 240;
  for (const rock of world.asteroids) {
    const d = distance(ship.x, ship.y, rock.x, rock.y);
    if (d < threatD) { threatD = d; threat = rock; }
  }
  if (threat && !reckless) {
    const away = Math.atan2(ship.y - threat.y, ship.x - threat.x);
    // Sidestep: aim 90 degrees off the rock, toward the target's side.
    const toTarget = Math.atan2(ty - ship.y, tx - ship.x);
    const side = wrapAngle(toTarget - away) > 0 ? 1 : -1;
    tx = ship.x + Math.cos(away + side * 1.1) * 320;
    ty = ship.y + Math.sin(away + side * 1.1) * 320;
    if (threatD < 130) input.brake = true;
  }
  const want = Math.atan2(ty - ship.y, tx - ship.x);
  const diff = wrapAngle(want - ship.angle);
  if (diff > 0.12) input.right = true;
  else if (diff < -0.12) input.left = true;
  else input.thrust = true;
  if (Math.abs(diff) < 0.5 && !input.brake) input.thrust = true;
  if (reckless) input.thrust = true;
  return input;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is
 * start) and return the screen to draw and the best score to show.
 */
export function stageShot(name, world) {
  resetWorld(world);
  if (name !== 'play' && name !== 'end' && name !== 'survey') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      // The title floats over a system that is already alive: drift the
      // asteroids and let the stars twinkle, ship parked at home.
      for (const rock of world.asteroids) {
        rock.x += rock.vx * STEP;
        rock.y += rock.vy * STEP;
        rock.rot += rock.spin * STEP;
      }
      world.time += STEP;
    }
    world.screen = SCREEN_TITLE;
    addLog(world, 'Welcome aboard the Kestrel. Press ENTER to launch.');
    return { screen: SCREEN_TITLE, best: 0 };
  }
  world.screen = SCREEN_PLAY;
  const reckless = name === 'end';
  if (name === 'survey') {
    // Run the survey until a scan is under way, then freeze mid-scan: the
    // frame shows the scan ring answering on a real site.
    for (let i = 0; i < 150 / STEP && !world.scan.site; i += 1) {
      stepWorld(world, autopilot(world, false), STEP);
      if (world.screen !== SCREEN_PLAY) break;
    }
    for (let i = 0; i < 10 / STEP && world.scan.site && world.scan.progress < 0.55; i += 1) {
      const input = autopilot(world, false);
      input.scan = true;
      stepWorld(world, input, STEP);
      if (world.screen !== SCREEN_PLAY) break;
    }
    if (world.scan.site) {
      world.banner = { text: `SCANNING ${world.scan.site.name.toUpperCase()}…`, sub: world.scan.site.blurb };
      world.bannerTime = 99;
    }
    return { screen: SCREEN_PLAY, best: score(world) };
  }
  const limit = reckless ? END_LIMIT_SECONDS : PLAY_SECONDS;
  let ended = false;
  for (let i = 0; i < limit / STEP; i += 1) {
    const events = stepWorld(world, autopilot(world, reckless), STEP);
    if (events & (EVENT_OVER | EVENT_WIN)) { ended = true; break; }
  }
  if (reckless && !ended) {
    // The reckless run survived the belt: end it in the flare zone instead.
    world.ship.x = SUN.x + SUN.flare - 40;
    world.ship.y = SUN.y;
    world.ship.vx = 0;
    world.ship.vy = 0;
    for (let i = 0; i < 120 / STEP && world.screen === SCREEN_PLAY; i += 1) {
      stepWorld(world, { left: false, right: false, thrust: false, brake: false, boost: false, scan: false, waypoint: null }, STEP);
    }
  }
  if (world.screen === SCREEN_PLAY) {
    // Play scene that is still going: keep it in play, banner the progress.
    world.banner = { text: `${world.sites.filter((s) => s.discovered).length} SITES CHARTED`, sub: 'The survey continues…' };
    world.bannerTime = 99;
  }
  const screen = world.screen === 'over' ? SCREEN_OVER : world.screen === 'win' ? SCREEN_WIN : SCREEN_PLAY;
  return { screen, best: score(world) };
}
