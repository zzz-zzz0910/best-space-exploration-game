// Starlight Cartographer — input. Keyboard and mouse, kept as plain state the
// world step reads: the autopilot can drive the same fields, so a screenshot
// and a human play the same game.
export function createInput() {
  return {
    left: false, right: false, thrust: false, brake: false, boost: false,
    scan: false, waypoint: null, mouse: { x: 0, y: 0 },
    pressed: {}, // keys pressed since last read, for one-shot actions
  };
}

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'thrust', KeyW: 'thrust',
  ArrowDown: 'brake', KeyS: 'brake',
  ShiftLeft: 'boost', ShiftRight: 'boost',
  KeyE: 'scan',
};

/** Attach listeners to `window`; returns a detach function. */
export function attachInput(input, canvas, hooks) {
  const down = (e) => {
    const field = KEYMAP[e.code];
    if (field) {
      input[field] = true;
      e.preventDefault();
    }
    input.pressed[e.code] = true;
    if (hooks && hooks.key) hooks.key(e.code, true);
  };
  const up = (e) => {
    const field = KEYMAP[e.code];
    if (field) input[field] = false;
    if (hooks && hooks.key) hooks.key(e.code, false);
  };
  const move = (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = e.clientX - rect.left;
    input.mouse.y = e.clientY - rect.top;
  };
  const click = (e) => {
    move(e);
    if (hooks && hooks.click) hooks.click(input.mouse.x, input.mouse.y);
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('mousemove', move);
  canvas.addEventListener('click', click);
  return () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
    canvas.removeEventListener('mousemove', move);
    canvas.removeEventListener('click', click);
  };
}

/** True once for a key pressed since the last frame, then cleared. */
export function wasPressed(input, code) {
  if (input.pressed[code]) {
    input.pressed[code] = false;
    return true;
  }
  return false;
}

/** Clear every held key (used when pausing or changing screens). */
export function releaseAll(input) {
  input.left = input.right = input.thrust = input.brake = input.boost = input.scan = false;
  input.waypoint = null;
  input.pressed = {};
}
