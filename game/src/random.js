// Starlight Cartographer VII — small pure helpers. A seeded generator so
// the same seed always builds the same system, and the geometry the world
// and the renderer both need. Nothing here touches the canvas or the DOM.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A stable 0..1 hash of a short string, for per-site surface seeds. */
export function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Clamp a value to the 0..1 range. */
export function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function distance(x1, y1, x2, y2) {
  return Math.hypot(x2 - x1, y2 - y1);
}

export function range(rng, lo, hi) {
  return lo + rng() * (hi - lo);
}

export function int(rng, lo, hi) {
  return Math.floor(range(rng, lo, hi + 1));
}

/** Wrap an angle to (-PI, PI]. */
export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a <= -Math.PI) a += Math.PI * 2;
  return a;
}

/** Format seconds as M:SS for the nova clock. */
export function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Pick a value from a list by a seeded roll. */
export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

/** A gentle ease for pulsing glows: 0..1, smooth in and out. */
export function pulse(t, period) {
  return 0.5 + 0.5 * Math.sin((t / period) * Math.PI * 2);
}

/**
 * The first clause of a line, for the survey log. A log line is read in a
 * still frame, so it carries one thought: the part before the first em-dash
 * or the end of the first sentence, with its full stop. The discovery card
 * keeps the whole line — the log keeps the headline.
 */
export function shortLine(text) {
  const cut = text.split(' — ')[0].split('. ')[0];
  return cut.endsWith('.') ? cut : `${cut}.`;
}
