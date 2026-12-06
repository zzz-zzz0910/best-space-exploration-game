// Starlight Cartographer VI — the scene. Draws the Heliotrope system the
// way a surveyor sees it: deep space, the dying sun, the Maw, twelve worlds
// with real surfaces, and one small ship with a long way to go. The camera
// carries a zoom: the launch pulls back from the dock, and speed pulls the
// frame a little wider still, so the system's scale is something you feel.
// Pure drawing: reads world state, draws pixels, changes nothing.
//
// The compass names a target, so the scene marks it: the current target
// wears a pulsing gold ring in the world, so a pilot can find it by looking
// — not by guessing which dot on the minimap it is.
import { SUN, VIEW, WORLD } from './config.js';
import { clamp, pulse } from './random.js';
import { drawSite, prepareSiteSprites } from './planets.js';
import { flareRadius } from './hazards.js';
import { nextTarget } from './world.js';

/** One glow sprite per nebula hue, painted once and stamped per frame. */
let nebulaSprites = null;
function prepareNebulaSprites() {
  if (nebulaSprites) return nebulaSprites;
  nebulaSprites = {};
  for (const hue of [265, 200, 320, 180, 20, 290]) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, `hsla(${hue}, 70%, 55%, 0.5)`);
    g.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    nebulaSprites[hue] = canvas;
  }
  return nebulaSprites;
}

/** Prepare every pre-rendered picture the renderer stamps: planet surfaces
 * and nebula glows. Call once after the world is built, and again after any
 * reset (which builds fresh sites without sprites). */
export function prepareSprites(world) {
  prepareSiteSprites(world);
  prepareNebulaSprites();
}

function drawBackground(ctx, world, view) {
  // Deep space.
  const bg = ctx.createRadialGradient(
    view.cx, view.cy, 100, view.cx, view.cy, 900,
  );
  bg.addColorStop(0, '#0a1024');
  bg.addColorStop(1, '#02040a');
  ctx.fillStyle = bg;
  ctx.fillRect(view.x0, view.y0, view.w, view.h);
  // Nebulae: slow, huge, coloured breaths of gas — stamped from the
  // pre-rendered glow sprites, not rebuilt as gradients every frame.
  const sprites = prepareNebulaSprites();
  for (const n of world.nebulae) {
    if (n.x + n.r < view.x0 || n.x - n.r > view.x0 + view.w) continue;
    if (n.y + n.r < view.y0 || n.y - n.r > view.y0 + view.h) continue;
    ctx.globalAlpha = n.alpha / 0.5;
    ctx.drawImage(sprites[n.hue], n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
  }
  ctx.globalAlpha = 1;
  // Three parallax starfields: the far layer barely moves, the near layer
  // drifts, so the void has depth.
  for (const s of world.stars) {
    const px = s.x + (world.camera.x - s.x) * 0.04 * s.layer;
    const py = s.y + (world.camera.y - s.y) * 0.04 * s.layer;
    if (px < view.x0 || px > view.x0 + view.w) continue;
    if (py < view.y0 || py > view.y0 + view.h) continue;
    const tw = 0.55 + 0.45 * Math.sin(world.time * 1.5 + s.tw);
    ctx.globalAlpha = tw * (0.5 + s.layer * 0.25);
    ctx.fillStyle = s.warm ? '#ffd9a0' : '#cfe4ff';
    ctx.beginPath();
    ctx.arc(px, py, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** The sun: a burning disc, a corona, a dashed flare ring — and, as the
 * nova clock runs down, a star that grows redder, brighter, more restless. */
function drawSun(ctx, world, view) {
  const novaT = world.nova.t;
  const dying = 1 - novaT / 300; // 0 at launch, 1 at the nova
  const throb = 1 + 0.06 * Math.sin(world.time * (2 + dying * 6));
  const r = SUN.radius * throb;
  if (SUN.x + r < view.x0 || SUN.x - r > view.x0 + view.w) return;
  if (SUN.y + r < view.y0 || SUN.y - r > view.y0 + view.h) return;
  // Corona: three soft shells, redder as the end approaches.
  for (let i = 3; i >= 1; i -= 1) {
    const g = ctx.createRadialGradient(SUN.x, SUN.y, r * 0.7, SUN.x, SUN.y, r * (1 + i * 0.55));
    const hue = 42 - dying * 30;
    g.addColorStop(0, `hsla(${hue}, 95%, 60%, ${0.30 - i * 0.06})`);
    g.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(SUN.x, SUN.y, r * (1 + i * 0.55), 0, Math.PI * 2);
    ctx.fill();
  }
  // The disc itself.
  const disc = ctx.createRadialGradient(SUN.x - r * 0.3, SUN.y - r * 0.3, r * 0.1, SUN.x, SUN.y, r);
  disc.addColorStop(0, '#fff7d6');
  disc.addColorStop(0.6, dying > 0.7 ? '#ff8a3d' : '#ffb347');
  disc.addColorStop(1, dying > 0.7 ? '#e83a1e' : '#ff7a2e');
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(SUN.x, SUN.y, r, 0, Math.PI * 2);
  ctx.fill();
  // The flare ring: a dashed circle marking the burn zone. It swells and
  // turns angry while a flare erupts.
  const fr = flareRadius(world.flare);
  const erupting = world.flare.phase === 'erupt';
  ctx.beginPath();
  ctx.arc(SUN.x, SUN.y, fr, 0, Math.PI * 2);
  ctx.strokeStyle = erupting ? 'rgba(255, 90, 40, 0.85)' : 'rgba(255, 170, 80, 0.4)';
  ctx.lineWidth = erupting ? 4 : 2;
  ctx.setLineDash([14, 10]);
  ctx.lineDashOffset = -world.time * 24;
  ctx.stroke();
  ctx.setLineDash([]);
  if (erupting) {
    ctx.beginPath();
    ctx.arc(SUN.x, SUN.y, fr, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 90, 40, 0.06)';
    ctx.fill();
  }
}

/** The Maw: a black hole — an accretion disc spinning around a hole in the
 * sky, and a faint violet pull-field showing how far its hunger reaches. */
function drawMaw(ctx, world, view) {
  const maw = world.maw;
  if (maw.x + 560 < view.x0 || maw.x - 560 > view.x0 + view.w) return;
  if (maw.y + 560 < view.y0 || maw.y - 560 > view.y0 + view.h) return;
  // Pull field: a whisper of violet, so the danger is visible before it
  // is felt.
  const field = ctx.createRadialGradient(maw.x, maw.y, 60, maw.x, maw.y, 560);
  field.addColorStop(0, 'rgba(150, 90, 255, 0.14)');
  field.addColorStop(1, 'rgba(150, 90, 255, 0)');
  ctx.fillStyle = field;
  ctx.beginPath();
  ctx.arc(maw.x, maw.y, 560, 0, Math.PI * 2);
  ctx.fill();
  // Accretion disc: a tilted, spinning ring of hot gas.
  ctx.save();
  ctx.translate(maw.x, maw.y);
  ctx.rotate(0.35);
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.ellipse(0, 0, 110 + i * 26, 34 + i * 9, 0, maw.spin + i, maw.spin + i + Math.PI * 1.2);
    ctx.strokeStyle = i === 0 ? 'rgba(255, 200, 120, 0.9)' : i === 1 ? 'rgba(200, 120, 255, 0.7)' : 'rgba(140, 80, 255, 0.45)';
    ctx.lineWidth = 9 - i * 2;
    ctx.stroke();
  }
  ctx.restore();
  // The hole itself: black, ringed with bent light.
  ctx.beginPath();
  ctx.arc(maw.x, maw.y, maw.radius, 0, Math.PI * 2);
  ctx.fillStyle = '#000000';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(maw.x, maw.y, maw.radius, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(220, 180, 255, 0.9)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

/** Faint orbit rings around the sun, so the system's shape reads at a glance. */
function drawOrbits(ctx, world, view) {
  ctx.save();
  ctx.strokeStyle = 'rgba(140, 170, 220, 0.10)';
  ctx.lineWidth = 1;
  for (const site of world.sites) {
    if (site.orbit > 1900) continue;
    ctx.beginPath();
    ctx.ellipse(SUN.x, SUN.y, site.orbit, site.orbit * 0.82, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Home: Port Meridian, a ring station with a lit dock. */
function drawHome(ctx, world) {
  const h = world.home;
  ctx.save();
  ctx.translate(h.x, h.y);
  ctx.rotate(world.time * 0.08);
  ctx.beginPath();
  ctx.arc(0, 0, h.size, 0, Math.PI * 2);
  ctx.strokeStyle = '#7dd8ff';
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, h.size - 12, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(125, 216, 255, 0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * h.size, Math.sin(a) * h.size, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#bfeaff';
    ctx.fill();
  }
  ctx.restore();
  // The dock range, barely visible — the safe harbour's edge.
  ctx.beginPath();
  ctx.arc(h.x, h.y, 190, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(125, 216, 255, 0.12)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 8]);
  ctx.stroke();
  ctx.setLineDash([]);
}

/**
 * A name tag under a world. The tag is clamped inside the frame: a world
 * sitting at the screen's edge used to lose the end of its name — the cover
 * shot showed "✓ Aureli" with the last letters off the frame. The tag
 * slides inward instead, and never above the top of the frame.
 */
function drawLabel(ctx, view, x, y, text, color, size) {
  ctx.font = `${size || 12}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  const w = ctx.measureText(text).width;
  // Clamp the tag inside the frame with room to breathe: a world at the
  // screen's edge used to lose the end of its name ("✓ Aureli" on the
  // cover), and a tag pinned hard to the bottom edge read as clipped even
  // when it technically fit. The whole 17px tag box sits inside the frame.
  const cx = clamp(x, view.x0 + w / 2 + 8, view.x0 + view.w - w / 2 - 8);
  const cy = clamp(y, view.y0 + 17, view.y0 + view.h - 8);
  ctx.fillStyle = 'rgba(2, 4, 10, 0.65)';
  ctx.fillRect(cx - w / 2 - 4, cy - 13, w + 8, 17);
  ctx.fillStyle = color || '#c8d6f0';
  ctx.fillText(text, cx, cy);
}

/** Sites, anomalies, relics, crystals, fuel, rocks, comet, beacon. */
function drawWorldObjects(ctx, world, view) {
  drawOrbits(ctx, world, view);
  for (const site of world.sites) {
    if (site.x + site.size + 90 < view.x0 || site.x - site.size - 90 > view.x0 + view.w) continue;
    if (site.y + site.size + 90 < view.y0 || site.y - site.size - 90 > view.y0 + view.h) continue;
    drawSite(ctx, site, world.time);
    drawLabel(ctx, view, site.x, site.y + site.size + 20, site.discovered ? `✓ ${site.name}` : site.name, site.discovered ? '#ffd27a' : '#c8d6f0');
  }
  drawHome(ctx, world);
  // Home's tag only when the station is near the frame: the tag is clamped
  // inside the viewport, so a station far above the frame used to pin its
  // tag to the top edge — right under the nova clock, half-covered. A
  // station that is not in view gets no tag at all.
  if (world.home.x > view.x0 - 100 && world.home.x < view.x0 + view.w + 100
    && world.home.y > view.y0 - 100 && world.home.y < view.y0 + view.h + 100) {
    drawLabel(ctx, view, world.home.x, world.home.y + world.home.size + 20, world.home.name, '#7dd8ff');
  }
  // Anomalies: drifting diamonds that pulse like a held breath.
  for (const a of world.anomalies) {
    if (a.discovered) continue;
    if (a.x < view.x0 || a.x > view.x0 + view.w || a.y < view.y0 || a.y > view.y0 + view.h) continue;
    const p = pulse(world.time + a.phase, 2.4);
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(Math.PI / 4);
    ctx.globalAlpha = 0.55 + p * 0.45;
    ctx.fillStyle = '#b78cff';
    ctx.fillRect(-11, -11, 22, 22);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#e8dcff';
    ctx.fillRect(-5, -5, 10, 10);
    ctx.restore();
    drawLabel(ctx, view, a.x, a.y + 34, a.name, '#c9a5f5', 11);
  }
  // Relics: gold diamonds, the rarest finds in the system.
  for (const r of world.relics) {
    if (!r.active) continue;
    if (r.x < view.x0 || r.x > view.x0 + view.w || r.y < view.y0 || r.y > view.y0 + view.h) continue;
    const p = pulse(world.time + r.phase, 1.8);
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.rotate(Math.PI / 4);
    ctx.shadowColor = '#ffd27a';
    ctx.shadowBlur = 14 + p * 10;
    ctx.fillStyle = '#ffd27a';
    ctx.fillRect(-12, -12, 24, 24);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff3d6';
    ctx.fillRect(-5, -5, 10, 10);
    ctx.restore();
    drawLabel(ctx, view, r.x, r.y + 36, r.name, '#ffd27a', 11);
  }
  // Crystals and fuel pods.
  for (const item of [...world.crystals, ...world.fuelPods]) {
    if (!item.active) continue;
    if (item.x < view.x0 || item.x > view.x0 + view.w || item.y < view.y0 || item.y > view.y0 + view.h) continue;
    const p = pulse(world.time + item.phase, 2);
    ctx.save();
    ctx.translate(item.x, item.y);
    ctx.rotate(Math.PI / 4);
    ctx.globalAlpha = 0.6 + p * 0.4;
    if (item.kind === 'crystal') {
      ctx.fillStyle = item.rich ? '#ffd27a' : '#8fe8ff';
      const s = item.rich ? 11 : 8;
      ctx.fillRect(-s, -s, s * 2, s * 2);
    } else {
      ctx.fillStyle = '#7dff9a';
      ctx.fillRect(-9, -9, 18, 18);
      ctx.fillStyle = '#0a2a12';
      ctx.fillRect(-4, -4, 8, 8);
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  // Asteroids: grey, tumbling, irregular.
  for (const rock of world.asteroids) {
    if (rock.x + 40 < view.x0 || rock.x - 40 > view.x0 + view.w) continue;
    if (rock.y + 40 < view.y0 || rock.y - 40 > view.y0 + view.h) continue;
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.rot);
    ctx.beginPath();
    for (let i = 0; i < rock.verts.length; i += 1) {
      const a = (i / rock.verts.length) * Math.PI * 2;
      const r = rock.r * rock.verts[i];
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = `rgb(${Math.floor(96 * rock.shade)}, ${Math.floor(100 * rock.shade)}, ${Math.floor(112 * rock.shade)})`;
    ctx.fill();
    ctx.strokeStyle = 'rgba(200, 210, 230, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }
}

/** Comet Halcyon: a bright head and a long streaming tail. */
function drawComet(ctx, world, view) {
  const c = world.comet;
  if (c.x + 200 < view.x0 || c.x - 200 > view.x0 + view.w) return;
  if (c.y + 200 < view.y0 || c.y - 200 > view.y0 + view.h) return;
  const tail = Math.atan2(c.y - SUN.y, c.x - SUN.x);
  for (let i = 1; i <= 10; i += 1) {
    const t = i / 10;
    const x = c.x - Math.cos(tail) * i * 16;
    const y = c.y - Math.sin(tail) * i * 16;
    ctx.globalAlpha = (1 - t) * 0.5;
    ctx.fillStyle = '#a5d8ff';
    ctx.beginPath();
    ctx.arc(x, y, 10 * (1 - t) + 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(c.x, c.y, 10, 0, Math.PI * 2);
  ctx.fillStyle = '#eaf6ff';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(c.x, c.y, 16, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(165, 216, 255, 0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  if (!c.discovered) drawLabel(ctx, view, c.x, c.y + 34, 'Comet Halcyon', '#a5d8ff', 11);
  else drawLabel(ctx, view, c.x, c.y + 34, '✓ Comet Halcyon', '#ffd27a', 11);
}

/** The lifepod beacon: a pulsing distress light with a countdown ring. */
function drawBeacon(ctx, world, view) {
  const b = world.beacon;
  if (!b.active) return;
  if (b.x < view.x0 || b.x > view.x0 + view.w || b.y < view.y0 || b.y > view.y0 + view.h) return;
  const p = pulse(world.time, 0.8);
  ctx.beginPath();
  ctx.arc(b.x, b.y, 40 + p * 14, 0, Math.PI * 2);
  ctx.strokeStyle = `rgba(255, 90, 77, ${0.35 + p * 0.4})`;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(b.x, b.y, 12, 0, Math.PI * 2);
  ctx.fillStyle = '#ff5a4d';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(b.x, b.y, 12, 0, Math.PI * 2);
  ctx.strokeStyle = '#ffb3ad';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Countdown ring: the light dying, second by second.
  ctx.beginPath();
  ctx.arc(b.x, b.y, 20, -Math.PI / 2, -Math.PI / 2 + (b.timer / 45) * Math.PI * 2);
  ctx.strokeStyle = '#ffd27a';
  ctx.lineWidth = 3;
  ctx.stroke();
  drawLabel(ctx, view, b.x, b.y + 36, `Lifepod ${b.id} — ${Math.ceil(b.timer)}s`, '#ff8a80', 12);
}

/** The Kestrel: a surveyor with a rotating dish, twin survey prongs, a
 * glowing cockpit, running lights and a flickering engine flame. */
function drawShip(ctx, world) {
  const s = world.ship;
  // Fading wake.
  for (let i = 0; i < s.trail.length; i += 1) {
    const t = s.trail[i];
    const a = (1 - i / s.trail.length) * 0.28;
    ctx.fillStyle = `rgba(125, 216, 255, ${a})`;
    ctx.beginPath();
    ctx.arc(t.x, t.y, 3.5 * (1 - i / s.trail.length) + 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  if (s.thrusting) {
    const flick = 0.8 + Math.random() * 0.5;
    const len = (s.boosting ? 34 : 22) * flick;
    const g = ctx.createLinearGradient(-14, 0, -14 - len, 0);
    g.addColorStop(0, s.boosting ? 'rgba(255, 179, 71, 0.95)' : 'rgba(125, 216, 255, 0.9)');
    g.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-14, -5);
    ctx.lineTo(-14 - len, 0);
    ctx.lineTo(-14, 5);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a dart with swept wings.
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-12, -11);
  ctx.lineTo(-7, -4);
  ctx.lineTo(-16, -4);
  ctx.lineTo(-16, 4);
  ctx.lineTo(-7, 4);
  ctx.lineTo(-12, 11);
  ctx.closePath();
  ctx.fillStyle = '#dfe8f5';
  ctx.fill();
  ctx.strokeStyle = '#7dd8ff';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Twin survey prongs.
  ctx.beginPath();
  ctx.moveTo(14, -6);
  ctx.lineTo(26, -9);
  ctx.moveTo(14, 6);
  ctx.lineTo(26, 9);
  ctx.strokeStyle = '#9fe8ff';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Rotating survey dish.
  ctx.save();
  ctx.rotate(world.time * 1.4);
  ctx.beginPath();
  ctx.arc(2, 0, 6, 0, Math.PI * 2);
  ctx.fillStyle = '#2a4a66';
  ctx.fill();
  ctx.strokeStyle = '#bfeaff';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(2, 0);
  ctx.lineTo(8, 0);
  ctx.stroke();
  ctx.restore();
  // Glowing cockpit.
  ctx.beginPath();
  ctx.arc(8, 0, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = '#7dffce';
  ctx.fill();
  // Running lights.
  const blink = 0.5 + 0.5 * Math.sin(world.time * 4);
  ctx.globalAlpha = 0.4 + blink * 0.6;
  ctx.fillStyle = '#ff5a4d';
  ctx.beginPath();
  ctx.arc(-14, -4, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.restore();
}

/** The scan beam: a bright line from the ship's nose to the target, with a
 * progress ring closing around it, so a scan answers while it happens. */
function drawScan(ctx, world) {
  const scan = world.scan;
  if (!scan.site) return;
  const s = world.ship;
  const t = scan.site;
  const grad = ctx.createLinearGradient(s.x, s.y, t.x, t.y);
  grad.addColorStop(0, 'rgba(165, 243, 192, 0.9)');
  grad.addColorStop(1, 'rgba(165, 243, 192, 0.15)');
  ctx.beginPath();
  ctx.moveTo(s.x, s.y);
  ctx.lineTo(t.x, t.y);
  ctx.strokeStyle = grad;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Expanding rings around the target.
  for (let i = 0; i < 3; i += 1) {
    const rr = 20 + ((world.time * 60 + i * 22) % 66);
    ctx.beginPath();
    ctx.arc(t.x, t.y, rr, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(165, 243, 192, ${0.5 * (1 - rr / 90)})`;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // Progress ring.
  ctx.beginPath();
  ctx.arc(t.x, t.y, (t.size || 30) + 14, -Math.PI / 2, -Math.PI / 2 + scan.progress * Math.PI * 2);
  ctx.strokeStyle = '#a5f3c0';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#a5f3c0';
  ctx.fillText(`SCANNING ${Math.floor(scan.progress * 100)}%`, t.x, t.y - (t.size || 30) - 22);
}

/** Particles: sparks, bursts, exhaust — the system's glitter. */
function drawParticles(ctx, world) {
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/**
 * The compass target, marked in the world itself: a slow-spinning dashed
 * gold ring around whatever the compass is pointing at, so a pilot can find
 * it by looking instead of guessing which dot on the minimap it is. The
 * ring breathes — it is a guide, not a warning. Not drawn during the launch
 * (the pilot is watching the cinematic) or for the trip home (home needs no
 * introduction).
 */
function drawTargetRing(ctx, world, view) {
  if (world.screen !== 'play' || world.launch > 0) return;
  const t = nextTarget(world);
  if (!t || t.kind === 'home') return;
  const size = t.kind === 'beacon' ? 40 : 52;
  if (t.x + size + 30 < view.x0 || t.x - size - 30 > view.x0 + view.w) return;
  if (t.y + size + 30 < view.y0 || t.y - size - 30 > view.y0 + view.h) return;
  const breathe = 0.55 + 0.3 * Math.sin(world.time * 2.4);
  ctx.save();
  ctx.beginPath();
  ctx.arc(t.x, t.y, size + 26, 0, Math.PI * 2);
  ctx.strokeStyle = `rgba(255, 210, 122, ${breathe})`;
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.lineDashOffset = -world.time * 18;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

/**
 * The frame. `zoom` is 1 in normal play: the launch pulls it wider and
 * speed pulls it a touch wider still, so the system's scale is felt.
 * Everything is drawn in world space, then the HUD draws over it in screen
 * space.
 */
export function render(ctx, world, zoom) {
  const z = zoom || 1;
  const vw = VIEW.width / z;
  const vh = VIEW.height / z;
  const camX = clamp(world.camera.x, vw / 2, WORLD.width - vw / 2);
  const camY = clamp(world.camera.y, vh / 2, WORLD.height - vh / 2);
  const view = { x0: camX - vw / 2, y0: camY - vh / 2, w: vw, h: vh, cx: camX, cy: camY };
  ctx.save();
  if (world.shake > 0) {
    ctx.translate((Math.random() - 0.5) * world.shake * 8, (Math.random() - 0.5) * world.shake * 8);
  }
  ctx.scale(z, z);
  ctx.translate(-view.x0, -view.y0);
  drawBackground(ctx, world, view);
  drawSun(ctx, world, view);
  drawMaw(ctx, world, view);
  drawWorldObjects(ctx, world, view);
  drawTargetRing(ctx, world, view);
  drawComet(ctx, world, view);
  drawBeacon(ctx, world, view);
  drawParticles(ctx, world);
  drawShip(ctx, world);
  drawScan(ctx, world);
  ctx.restore();
  // The nova wash: as the clock dies, the whole frame warms and reddens.
  const dying = 1 - world.nova.t / 300;
  if (dying > 0.55 && world.screen === 'play') {
    ctx.fillStyle = `rgba(255, 60, 20, ${(dying - 0.55) * 0.10})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  // Vignette: the frame holds together at the edges.
  const vg = ctx.createRadialGradient(
    VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.45,
    VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.85,
  );
  vg.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vg.addColorStop(1, 'rgba(0, 0, 0, 0.35)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}
