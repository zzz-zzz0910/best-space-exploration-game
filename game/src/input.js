// Starlight Cartographer VII — input. Keyboard and mouse, plain state: the
// world reads `left, right, thrust, brake, boost, scan, waypoint` every
// step, and the autopilot writes the same shape, so a human and a test drive
// the same code. The canvas owns the listeners; the game owns the meaning.
export function createInput() {
  return {
    left: false, right: false, thrust: false, brake: false,
    boost: false, scan: false, waypoint: null,
  };
}

/** Clear every held key — used on pause, on launch, on screen changes, so
 * a stuck key can never fly the ship by itself. */
export function releaseAll(input) {
  input.left = false;
  input.right = false;
  input.thrust = false;
  input.brake = false;
  input.boost = false;
  input.scan = false;
  input.waypoint = null;
}

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'thrust', KeyW: 'thrust',
  ArrowDown: 'brake', KeyS: 'brake',
  ShiftLeft: 'boost', ShiftRight: 'boost',
  KeyE: 'scan',
};

/**
 * Wire the canvas and the window. `handlers` is {click(x, y), key(code,
 * down)}: click sets a waypoint, key handles the screen-level shortcuts
 * (Enter, P, M, R). Movement keys update the input state directly.
 */
export function attachInput(input, canvas, handlers) {
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') e.preventDefault();
    const field = KEYMAP[e.code];
    if (field) {
      input[field] = true;
      if (e.code === 'KeyE') input.waypoint = null; // scanning beats steering
      e.preventDefault();
    }
    if (handlers.key) handlers.key(e.code, true);
  });
  window.addEventListener('keyup', (e) => {
    const field = KEYMAP[e.code];
    if (field) input[field] = false;
    if (handlers.key) handlers.key(e.code, false);
  });
  window.addEventListener('blur', () => releaseAll(input));
  // A right-click also clears a stale waypoint: a pilot who clicked the
  // wrong side of the system can take the order back without flying there.
  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    input.waypoint = null;
  });
  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 1280;
    const y = ((e.clientY - rect.top) / rect.height) * 800;
    if (handlers.click) handlers.click(x, y);
  });
}
