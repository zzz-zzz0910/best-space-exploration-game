// Starlight Cartographer VII — entry point. Owns the game loop, the screen
// state machine (title → play → win/nova/over → restart), the launch
// cinematic, the camera zoom, keyboard shortcuts, the ?shot= screenshot
// mode, and the wiring between input, world, audio and the renderer. The
// simulation itself lives in world.js; the interface in hud.js.
import { STEP, VIEW, WORLD } from './config.js';
import { attachInput, createInput, releaseAll } from './input.js';
import { addLog, createWorld, finishExpedition, nextTarget, resetWorld, score, stepWorld, EVENT_BEACON, EVENT_DISCOVERED, EVENT_DOCKED, EVENT_FLARE, EVENT_HIT, EVENT_NOVA, EVENT_PICKUP, EVENT_RELIC } from './world.js';
import { render, prepareSprites } from './render.js';
import { drawNova, drawOver, drawTitle, drawWin, drawHUD } from './hud.js';
import { createAudio, playDiscovery, playDock, playFlare, playHintDone, playHit, playNova, playPickup, setMuted, setSignal, setThrustHum, unlockAudio } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const SEED = 1337;

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');

const world = createWorld(SEED);
prepareSprites(world);
const input = createInput();
const audio = createAudio();
let paused = false;
let last = performance.now();
let acc = 0;
// v7: which of the three first-minute lessons the pilot has already done.
// When one flips, the game plays a small bright note — the game noticing
// the pilot learned something.
const hintsDone = { flown: false, charted: false, docked: false };

/** The camera zoom: the launch pulls back from the dock, and speed pulls
 * the frame a little wider still, so the system's scale is something you
 * feel in your hands. */
function zoomFor(world) {
  if (world.launch > 0) return 1 + 0.45 * (world.launch / 2.6);
  const speed = Math.hypot(world.ship.vx, world.ship.vy);
  return 1 - 0.08 * Math.min(1, speed / 480);
}

function startGame() {
  resetWorld(world);
  prepareSprites(world);
  world.screen = 'play';
  world.launch = 2.6;
  // The expedition opens on the first chapter: Aurelia is the first lead,
  // so the compass reads LEAD from the first second — the story starts the
  // moment the ship does, instead of pointing at whichever dot happens to
  // be nearest the dock while the chain waits for its first chart.
  world.lead = 'aurelia';
  addLog(world, 'Expedition launched. The sun has 5:00 left — chart what you can, then dock home.', 'info');
  addLog(world, 'LEAD → Aurelia: The glass sings one note, over and over.', 'lead');
  hintsDone.flown = false;
  hintsDone.charted = false;
  hintsDone.docked = false;
  releaseAll(input);
  unlockAudio(audio);
}

function togglePause() {
  if (world.screen !== 'play') return;
  paused = !paused;
  releaseAll(input);
  setThrustHum(audio, false);
}

function onClick(x, y) {
  unlockAudio(audio);
  // A click anywhere on a non-play screen starts the game — a mouse-only
  // player should not have to find the Enter key to launch.
  if (world.screen !== 'play') {
    if (!paused) startGame();
    return;
  }
  if (paused) return;
  // Click sets a navigation waypoint in world coordinates.
  const zoom = zoomFor(world);
  const vw = VIEW.width / zoom;
  const vh = VIEW.height / zoom;
  const camX = Math.max(0, Math.min(WORLD.width - vw, world.camera.x - vw / 2));
  const camY = Math.max(0, Math.min(WORLD.height - vh, world.camera.y - vh / 2));
  input.waypoint = { x: x / zoom + camX, y: y / zoom + camY };
}

attachInput(input, canvas, {
  click: onClick,
  key: (code, down) => {
    if (!down) return;
    unlockAudio(audio);
    if (code === 'Enter') {
      if (world.screen === 'play') {
        // ENTER while docked banks the haul and ends the expedition.
        if (world.docked && finishExpedition(world)) {
          playDock(audio);
          const s = score(world);
          if (s > world.best) world.best = s;
          setThrustHum(audio, false);
        }
      } else {
        startGame();
      }
    } else if (code === 'KeyP') {
      togglePause();
    } else if (code === 'KeyM') {
      setMuted(audio, !audio.muted);
      setThrustHum(audio, false);
    } else if (code === 'KeyR') {
      if (world.screen === 'play') startGame();
    }
  },
});

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (world.screen === 'play' && !paused) {
    acc += dt;
    while (acc >= STEP) {
      acc -= STEP;
      const events = stepWorld(world, input, STEP);
      if (events & EVENT_DISCOVERED) playDiscovery(audio);
      if (events & EVENT_PICKUP) playPickup(audio);
      if (events & EVENT_HIT) playHit(audio);
      if (events & EVENT_DOCKED) playDock(audio);
      if (events & EVENT_FLARE) playFlare(audio);
      if (events & EVENT_BEACON) playDiscovery(audio);
      if (events & EVENT_RELIC) playDiscovery(audio);
      if (events & EVENT_NOVA) playNova(audio);
      // A lesson learned: one bright note when a first-minute hint's
      // action is done for the first time.
      for (const key of ['flown', 'charted', 'docked']) {
        if (world.hints[key] && !hintsDone[key]) {
          hintsDone[key] = true;
          playHintDone(audio);
        }
      }
      setThrustHum(audio, world.ship.thrusting && world.screen === 'play');
      if (world.screen !== 'play') {
        setThrustHum(audio, false);
        if (world.screen === 'win' || world.screen === 'over' || world.screen === 'nova') {
          const s = score(world);
          if (s > world.best) world.best = s;
        }
        break;
      }
    }
    // The signal chime follows the compass: the nearer the target, the
    // faster and higher the ping, so a pilot can fly by ear.
    const target = nextTarget(world);
    setSignal(audio, target ? target.distance : Infinity);
  } else {
    // Off the play screen the world still breathes: stars twinkle, the dish
    // turns, the title blinks. Time is the animation clock everywhere.
    world.time += dt;
  }
  render(ctx, world, zoomFor(world));
  if (world.screen === 'play') {
    drawHUD(ctx, world, zoomFor(world));
    if (paused) {
      // The pause screen carries the controls now: the page no longer has
      // a controls line underneath the canvas (it clipped off the bottom of
      // a 1280x800 window), so a paused pilot is the one who needs them.
      ctx.fillStyle = 'rgba(3, 5, 12, 0.55)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 40px system-ui, sans-serif';
      ctx.fillText('PAUSED — press P to resume', VIEW.width / 2, VIEW.height / 2 - 8);
      ctx.fillStyle = '#8fa3c8';
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillText('WASD / arrows — fly · E — hold to scan · SHIFT — boost · click — set a course', VIEW.width / 2, VIEW.height / 2 + 34);
      ctx.fillText('P — pause · M — mute · R — restart', VIEW.width / 2, VIEW.height / 2 + 58);
    }
  } else if (world.screen === 'title') {
    drawTitle(ctx, world);
  } else if (world.screen === 'win') {
    drawWin(ctx, world);
  } else if (world.screen === 'nova') {
    drawNova(ctx, world);
  } else if (world.screen === 'over') {
    drawOver(ctx, world);
  }
  requestAnimationFrame(frame);
}

if (shotName) {
  // Screenshot mode: stage a deterministic scene, draw one frame, and stop.
  // No animation loop, no audio, no user input — the frame is the game.
  const staged = stageShot(shotName, world);
  world.best = staged.best;
  render(ctx, world, 1);
  if (world.screen === 'play') drawHUD(ctx, world, 1);
  else if (world.screen === 'title') drawTitle(ctx, world);
  else if (world.screen === 'win') drawWin(ctx, world);
  else if (world.screen === 'nova') drawNova(ctx, world);
  document.title = `Starlight Cartographer — ${shotName}`;
  window.__shotReady = true;
} else {
  world.log.unshift({ time: 0, text: 'Welcome aboard the Kestrel. Press ENTER to launch.', kind: 'info' });
  requestAnimationFrame(frame);
}
