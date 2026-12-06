// Starlight Cartographer VI — planet surfaces. Each world gets its own
// painter, seeded from its name so the same planet always looks the same:
// cratered gold, cloud seas, storm bands, a furnace, green continents, ice
// cracks, a ringed ember, and the angular hulls of the derelicts. Every
// sphere also gets a day side and a night side — a terminator and a lit rim
// on the sun side — so the worlds read as round and lit, not flat.
//
// A planet's surface is painted once, to an offscreen canvas, when the
// world is built, and the frame just stamps the picture. Only the things
// that actually move — the shepherd moons, the wreck's blinking light, the
// charted ring — are drawn per frame. Pure drawing: these functions take a
// canvas context and a site, and paint.
import { SUN } from './config.js';
import { mulberry32, range } from './random.js';

/** The angle from a site toward the sun, for the lit rim and terminator. */
function sunAngle(site) {
  return Math.atan2(SUN.y - site.y, SUN.x - site.x);
}

/** Paint the night side: a dark wash on the half away from the sun. */
function paintNight(ctx, site, alpha) {
  const a = sunAngle(site);
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, site.size, 0, Math.PI * 2);
  ctx.clip();
  const grad = ctx.createLinearGradient(
    -Math.cos(a) * site.size, -Math.sin(a) * site.size,
    Math.cos(a) * site.size, Math.sin(a) * site.size,
  );
  grad.addColorStop(0, `rgba(2, 4, 12, ${alpha})`);
  grad.addColorStop(0.55, 'rgba(2, 4, 12, 0)');
  grad.addColorStop(1, 'rgba(2, 4, 12, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(-site.size, -site.size, site.size * 2, site.size * 2);
  ctx.restore();
}

/** A thin lit rim on the sun side of the sphere. */
function paintRim(ctx, site) {
  const a = sunAngle(site);
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, site.size - 1, a - 1.1, a + 1.1);
  ctx.strokeStyle = site.glow;
  ctx.globalAlpha = 0.75;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
}

function paintCraters(ctx, site, rng) {
  for (let i = 0; i < 26; i += 1) {
    const a = rng() * Math.PI * 2;
    const d = Math.sqrt(rng()) * (site.size - 8);
    const r = 3 + rng() * 9;
    const x = Math.cos(a) * d;
    const y = Math.sin(a) * d;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x - r * 0.25, y - r * 0.25, r * 0.7, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
    ctx.fill();
  }
}

function paintClouds(ctx, site, rng) {
  for (let i = 0; i < 16; i += 1) {
    const a = rng() * Math.PI * 2;
    const d = Math.sqrt(rng()) * (site.size - 6);
    const x = Math.cos(a) * d;
    const y = Math.sin(a) * d;
    const r = 6 + rng() * 16;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function paintBands(ctx, site, rng) {
  const bands = 5 + Math.floor(rng() * 3);
  for (let i = 0; i < bands; i += 1) {
    const y = -site.size + ((i + 0.5) / bands) * site.size * 2;
    const h = (site.size * 2) / bands * (0.5 + rng() * 0.4);
    ctx.beginPath();
    ctx.ellipse(0, y, site.size * 0.98, h, 0, 0, Math.PI * 2);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.10)' : 'rgba(0, 0, 0, 0.16)';
    ctx.fill();
  }
}

function paintStorm(ctx, site, rng) {
  paintBands(ctx, site, rng);
  // A great red spot that never stops turning.
  const a = rng() * Math.PI * 2;
  const x = Math.cos(a) * site.size * 0.4;
  const y = Math.sin(a) * site.size * 0.3;
  ctx.beginPath();
  ctx.ellipse(x, y, 14, 8, a, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 90, 60, 0.55)';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x, y, 8, 4.5, a, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 160, 120, 0.7)';
  ctx.fill();
}

function paintCracks(ctx, site, rng) {
  for (let i = 0; i < 9; i += 1) {
    let x = (rng() - 0.5) * site.size * 1.4;
    let y = (rng() - 0.5) * site.size * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 5; s += 1) {
      x += (rng() - 0.5) * 26;
      y += (rng() - 0.5) * 26;
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = 'rgba(220, 240, 255, 0.35)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
}

/** A derelict's fixed tilt, from its seed — the same every frame. */
function wreckTilt(site) {
  return Math.sin(site.seed * 6.28) * 0.6;
}

/** A derelict: angular hull plates, a spine, and a lit window. The running
 * light is drawn per frame (it blinks), so it is not part of the sprite. */
function paintWreck(ctx, site, rng) {
  const w = site.size * 1.5;
  const h = site.size * 0.7;
  ctx.save();
  ctx.rotate(wreckTilt(site));
  ctx.fillStyle = site.color;
  ctx.beginPath();
  ctx.moveTo(-w / 2, -h / 2);
  ctx.lineTo(w / 2, -h / 3);
  ctx.lineTo(w / 2, h / 3);
  ctx.lineTo(-w / 2, h / 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillRect(-w / 2, -h / 6, w, h / 3);
  ctx.fillStyle = site.glow;
  ctx.fillRect(-w * 0.1, -h * 0.12, w * 0.2, h * 0.24);
  ctx.restore();
}

/** The ring of a ringed world, tilted — static, so it bakes into the
 * sprite. The shepherd moons ride it and move, so they are drawn per frame. */
function paintRing(ctx, site) {
  ctx.save();
  ctx.rotate(-0.42);
  ctx.beginPath();
  ctx.ellipse(0, 0, site.size * 1.9, site.size * 0.42, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 194, 122, 0.55)';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, 0, site.size * 1.55, site.size * 0.34, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 220, 160, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

/**
 * Paint one site's whole static picture — base sphere, surface, ring,
 * day/night — onto a context already translated so the site sits at (0, 0).
 * Called once per site, never per frame.
 */
function paintSprite(ctx, site) {
  const rng = mulberry32(Math.floor(site.seed * 1e9));
  // Base sphere.
  const g = ctx.createRadialGradient(
    -site.size * 0.35, -site.size * 0.35, site.size * 0.1,
    0, 0, site.size,
  );
  g.addColorStop(0, site.glow);
  g.addColorStop(0.45, site.color);
  g.addColorStop(1, site.deep);
  ctx.beginPath();
  ctx.arc(0, 0, site.size, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  // Surface, clipped to the sphere.
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, site.size, 0, Math.PI * 2);
  ctx.clip();
  if (site.surface === 'craters') paintCraters(ctx, site, rng);
  else if (site.surface === 'clouds') paintClouds(ctx, site, rng);
  else if (site.surface === 'bands') paintBands(ctx, site, rng);
  else if (site.surface === 'storm') paintStorm(ctx, site, rng);
  else if (site.surface === 'cracks') paintCracks(ctx, site, rng);
  else if (site.surface === 'wreck') paintWreck(ctx, site, rng);
  ctx.restore();
  if (site.ringed) paintRing(ctx, site);
  if (site.kind === 'planet') {
    paintNight(ctx, site, 0.5);
    paintRim(ctx, site);
  }
}

/** Render one site's sprite canvas and keep it on the site. */
export function prepareSiteSprite(site) {
  const pad = site.ringed ? Math.ceil(site.size * 2.1) : Math.ceil(site.size * 1.15);
  const size = Math.ceil(site.size * 2) + pad * 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.translate(size / 2, size / 2);
  paintSprite(ctx, site);
  site.sprite = { canvas, half: size / 2 };
}

/** Render every site's sprite. Call once after the world is built — and
 * again after any reset, which builds fresh sites without sprites. */
export function prepareSiteSprites(world) {
  for (const site of world.sites) prepareSiteSprite(site);
}

/**
 * Draw one site: its pre-rendered picture, then only the things that move —
 * the shepherd moons on a ringed world, the wreck's blinking light, and the
 * gold ring a charted world wears. `time` drives the moons and the blink.
 */
export function drawSite(ctx, site, time) {
  if (!site.sprite) prepareSiteSprite(site);
  ctx.drawImage(site.sprite.canvas, site.x - site.sprite.half, site.y - site.sprite.half);
  if (site.ringed) {
    ctx.save();
    ctx.translate(site.x, site.y);
    ctx.rotate(-0.42);
    for (let i = 0; i < 2; i += 1) {
      const a = time * 0.12 + i * Math.PI + site.seed * 4;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * site.size * 1.75, Math.sin(a) * site.size * 0.38, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#ffe9c4';
      ctx.fill();
    }
    ctx.restore();
  }
  if (site.surface === 'wreck') {
    const w = site.size * 1.5;
    const h = site.size * 0.7;
    const tilt = wreckTilt(site);
    const lx = Math.cos(tilt) * w * 0.32 - Math.sin(tilt) * (-h * 0.1);
    const ly = Math.sin(tilt) * w * 0.32 + Math.cos(tilt) * (-h * 0.1);
    const blink = 0.5 + 0.5 * Math.sin(time * 2 + site.seed * 20);
    ctx.save();
    ctx.globalAlpha = 0.3 + blink * 0.7;
    ctx.beginPath();
    ctx.arc(site.x + lx, site.y + ly, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#ff5a4d';
    ctx.fill();
    ctx.restore();
  }
  // A charted world wears a gold ring: the survey has been here.
  if (site.discovered) {
    ctx.beginPath();
    ctx.arc(site.x, site.y, site.size + 7, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 210, 122, 0.8)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}
