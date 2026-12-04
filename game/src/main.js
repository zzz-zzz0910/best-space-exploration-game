// Starlight Cartographer — entry point. Owns the game loop, the screen state
// machine (title → play → over/win → restart), keyboard shortcuts, the
// ?shot= screenshot mode, and the wiring between input, world, audio and the
// renderer. The simulation itself lives in world.js.
import { STEP, VIEW } from './config.js';
import { attachInput, createInput, releaseAll } from './input.js';
import { addLog, createWorld, resetWorld, score, stepWorld, EVENT_DISCOVERED, EVENT_DOCKED, EVENT_HIT, EVENT_PICKUP } from './world.js';
import { render } from './render.js';
import { createAudio, playDiscovery, playDock, playHit, playPickup, setThrustHum, unlockAudio } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const SEED = 1337;

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');

const world = createWorld(SEED);
const input = createInput();
const audio = createAudio();
world.input = input; // the renderer reads the waypoint from here
let paused = false;
let last = performance.now();
let acc = 0;

function startGame() {
  resetWorld(world);
  world.screen = 'play';
  addLog(world, 'Expedition launched. Chart all 10 sites, then dock home.');
  releaseAll(input);
  unlockAudio(audio);
}

function togglePause() {
  if (world.screen !== 'play') return;
  paused = !paused;
  releaseAll(input);
}

function onClick(x, y) {
  unlockAudio(audio);
  if (world.screen !== 'play' || paused) return;
  // Click sets a navigation waypoint in world coordinates.
  const camX = Math.max(0, Math.min(4400 - VIEW.width, world.camera.x - VIEW.width / 2));
  const camY = Math.max(0, Math.min(3200 - VIEW.height, world.camera.y - VIEW.height / 2));
  input.waypoint = { x: x + camX, y: y + camY };
}

attachInput(input, canvas, {
  click: onClick,
  key: (code, down) => {
    if (!down) return;
    unlockAudio(audio);
    if (code === 'Enter') {
      if (world.screen !== 'play') startGame();
    } else if (code === 'KeyP') {
      togglePause();
    } else if (code === 'KeyM') {
      audio.muted = !audio.muted;
      setThrustHum(audio, false);
    } else if (code === 'KeyR') {
      if (world.screen === 'play') startGame();
    }
  },
});

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!paused && world.screen === 'play') {
    acc += dt;
    while (acc >= STEP) {
      acc -= STEP;
      const events = stepWorld(world, input, STEP);
      if (events & EVENT_DISCOVERED) playDiscovery(audio);
      if (events & EVENT_PICKUP) playPickup(audio);
      if (events & EVENT_HIT) playHit(audio);
      if (events & EVENT_DOCKED) playDock(audio);
      setThrustHum(audio, world.ship.thrusting && world.screen === 'play');
      if (world.screen !== 'play') {
        setThrustHum(audio, false);
        if (world.screen === 'win' || world.screen === 'over') {
          const s = score(world);
          if (s > world.best) world.best = s;
        }
        break;
      }
    }
  }
  render(ctx, world);
  if (paused && world.screen === 'play') {
    ctx.fillStyle = 'rgba(3, 5, 12, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — press P to resume', VIEW.width / 2, VIEW.height / 2);
  }
  requestAnimationFrame(frame);
}

if (shotName) {
  // Screenshot mode: stage a deterministic scene, draw one frame, and stop.
  // No animation loop, no audio, no user input — the frame is the game.
  const staged = stageShot(shotName, world);
  world.best = staged.best;
  render(ctx, world);
  document.title = `Starlight Cartographer — ${shotName}`;
  window.__shotReady = true;
} else {
  world.log.unshift({ time: 0, text: 'Welcome aboard the Kestrel. Press ENTER to launch.' });
  requestAnimationFrame(frame);
}
