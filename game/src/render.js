// Starlight Cartographer — rendering. Draws the whole game on one canvas:
// parallax starfield and nebulae, the sun, planets and derelicts, asteroids,
// pickups, the survey ship Kestrel, then the HUD (resources, minimap, survey
// log, objective) and the title / game-over / victory screens. Nothing here
// changes the simulation; it only reads world state.
import { SUN, VIEW, WORLD } from './config.js';
import { discoveredCount, objective, score } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

function fmtTime(t) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function bar(ctx, x, y, w, h, frac, fill, label, value) {
  ctx.fillStyle = 'rgba(8,12,24,0.72)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 2, y + 2, Math.max(0, (w - 4) * Math.max(0, Math.min(1, frac))), h - 4);
  ctx.strokeStyle = 'rgba(180,200,255,0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = '#dfe8ff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.fillText(value, x + w - 6, y + h / 2 + 0.5);
}

function drawBackground(ctx, world, camX, camY) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, '#050914');
  g.addColorStop(0.55, '#0a1030');
  g.addColorStop(1, '#12082a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  for (const neb of world.nebulae) {
    const sx = neb.x - camX * 0.25;
    const sy = neb.y - camY * 0.25;
    const rg = ctx.createRadialGradient(sx, sy, 0, sx, sy, neb.r);
    rg.addColorStop(0, `hsla(${neb.hue}, 70%, 45%, 0.16)`);
    rg.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
    ctx.fillStyle = rg;
    ctx.fillRect(sx - neb.r, sy - neb.r, neb.r * 2, neb.r * 2);
  }
  for (const star of world.stars) {
    const par = 0.3 + star.layer * 0.25;
    let sx = (star.x - camX * par) % VIEW.width;
    let sy = (star.y - camY * par) % VIEW.height;
    if (sx < 0) sx += VIEW.width;
    if (sy < 0) sy += VIEW.height;
    const tw = 0.55 + 0.45 * Math.sin(world.time * 1.5 + star.tw);
    ctx.globalAlpha = tw * (0.5 + star.layer * 0.25);
    ctx.fillStyle = star.layer === 2 ? '#cfe0ff' : '#ffffff';
    ctx.beginPath();
    ctx.arc(sx, sy, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawSun(ctx, camX, camY) {
  const sx = SUN.x - camX;
  const sy = SUN.y - camY;
  const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, SUN.flare * 1.4);
  glow.addColorStop(0, 'rgba(255, 190, 80, 0.5)');
  glow.addColorStop(0.5, 'rgba(255, 120, 40, 0.14)');
  glow.addColorStop(1, 'rgba(255, 120, 40, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - SUN.flare * 1.4, sy - SUN.flare * 1.4, SUN.flare * 2.8, SUN.flare * 2.8);
  ctx.strokeStyle = 'rgba(255, 120, 60, 0.5)';
  ctx.setLineDash([6, 10]);
  ctx.beginPath();
  ctx.arc(sx, sy, SUN.flare, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  const body = ctx.createRadialGradient(sx - 30, sy - 30, 10, sx, sy, SUN.radius);
  body.addColorStop(0, '#fff3c4');
  body.addColorStop(0.5, '#ffb347');
  body.addColorStop(1, '#e85d04');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(sx, sy, SUN.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HELIOTROPE', sx, sy + SUN.radius + 22);
}

function drawPlanet(ctx, site, camX, camY) {
  const sx = site.x - camX;
  const sy = site.y - camY;
  const glow = ctx.createRadialGradient(sx, sy, site.size * 0.6, sx, sy, site.size * 1.9);
  glow.addColorStop(0, site.glow + '55');
  glow.addColorStop(1, site.glow + '00');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - site.size * 2, sy - site.size * 2, site.size * 4, site.size * 4);
  if (site.ringed) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-0.4);
    ctx.strokeStyle = 'rgba(255, 194, 122, 0.75)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, site.size * 1.7, site.size * 0.45, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  const body = ctx.createRadialGradient(sx - site.size * 0.35, sy - site.size * 0.35, site.size * 0.1, sx, sy, site.size);
  body.addColorStop(0, site.glow);
  body.addColorStop(0.55, site.color);
  body.addColorStop(1, '#0a0a18');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(sx, sy, site.size, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = site.discovered ? 'rgba(120, 255, 170, 0.9)' : 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = site.discovered ? 2.5 : 1.5;
  ctx.beginPath();
  ctx.arc(sx, sy, site.size + 4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(site.discovered ? `✓ ${site.name}` : `? ${site.name}`, sx, sy - site.size - 12);
  if (!site.discovered) {
    ctx.fillStyle = 'rgba(220, 235, 255, 0.75)';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText('fly close · hold E to scan', sx, sy + site.size + 18);
  }
}

function drawDerelict(ctx, site, camX, camY, time) {
  const sx = site.x - camX;
  const sy = site.y - camY;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(Math.sin(time * 0.4 + site.x) * 0.15);
  ctx.strokeStyle = site.discovered ? '#78ffaa' : '#c8ccd4';
  ctx.fillStyle = 'rgba(40, 46, 60, 0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-site.size, 0);
  ctx.lineTo(-site.size * 0.4, -site.size * 0.5);
  ctx.lineTo(site.size * 0.6, -site.size * 0.4);
  ctx.lineTo(site.size, 0);
  ctx.lineTo(site.size * 0.5, site.size * 0.45);
  ctx.lineTo(-site.size * 0.5, site.size * 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = site.discovered ? '#78ffaa' : '#ffb347';
  ctx.beginPath();
  ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(site.discovered ? `✓ ${site.name}` : `? ${site.name}`, sx, sy - site.size - 14);
}

function drawStation(ctx, home, camX, camY) {
  const sx = home.x - camX;
  const sy = home.y - camY;
  const glow = ctx.createRadialGradient(sx, sy, 10, sx, sy, 150);
  glow.addColorStop(0, 'rgba(125, 216, 255, 0.35)');
  glow.addColorStop(1, 'rgba(125, 216, 255, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - 150, sy - 150, 300, 300);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(0.5);
  ctx.strokeStyle = '#7dd8ff';
  ctx.fillStyle = 'rgba(30, 60, 90, 0.95)';
  ctx.lineWidth = 2;
  ctx.fillRect(-34, -8, 68, 16);
  ctx.strokeRect(-34, -8, 68, 16);
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-44, 0);
  ctx.lineTo(-58, -14);
  ctx.moveTo(-44, 0);
  ctx.lineTo(-58, 14);
  ctx.moveTo(44, 0);
  ctx.lineTo(58, -14);
  ctx.moveTo(44, 0);
  ctx.lineTo(58, 14);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#bfeaff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('⌂ Port Meridian — dock to refuel', sx, sy - 46);
}

function drawAsteroid(ctx, rock, camX, camY) {
  const sx = rock.x - camX;
  const sy = rock.y - camY;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(rock.rot);
  ctx.fillStyle = '#6b6258';
  ctx.strokeStyle = '#9a8f80';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < rock.verts.length; i += 1) {
    const a = (i / rock.verts.length) * Math.PI * 2;
    const r = rock.r * rock.verts[i];
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 200, 140, 0.5)';
  ctx.beginPath();
  ctx.arc(-rock.r * 0.25, -rock.r * 0.2, rock.r * 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPickups(ctx, world, camX, camY) {
  for (const item of world.crystals) {
    if (!item.active) continue;
    const sx = item.x - camX;
    const sy = item.y - camY;
    const pulse = 1 + 0.15 * Math.sin(world.time * 3 + item.phase);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(world.time + item.phase);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = '#8ef7ff';
    ctx.strokeStyle = '#e8feff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(6, 0);
    ctx.lineTo(0, 9);
    ctx.lineTo(-6, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  for (const pod of world.fuelPods) {
    if (!pod.active) continue;
    const sx = pod.x - camX;
    const sy = pod.y - camY;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.fillStyle = '#2fae5f';
    ctx.strokeStyle = '#b8ffd0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-7, -10, 14, 20, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#eafff0';
    ctx.font = 'bold 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('F', 0, 3);
    ctx.restore();
  }
}

function drawShip(ctx, world, camX, camY) {
  const ship = world.ship;
  const sx = ship.x - camX;
  const sy = ship.y - camY;
  if (world.input && world.input.waypoint) {
    const wx = world.input.waypoint.x - camX;
    const wy = world.input.waypoint.y - camY;
    ctx.strokeStyle = 'rgba(140, 220, 255, 0.55)';
    ctx.setLineDash([4, 8]);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(wx, wy);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#8cdcff';
    ctx.beginPath();
    ctx.arc(wx, wy, 10, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  if (ship.invuln > 0 && Math.floor(world.time * 12) % 2 === 0) ctx.globalAlpha = 0.45;
  if (ship.thrusting) {
    const flick = 14 + Math.random() * 10;
    const flame = ctx.createLinearGradient(-12, 0, -12 - flick, 0);
    flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    flame.addColorStop(1, 'rgba(255, 90, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-12 - flick, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#dfe6f2';
  ctx.strokeStyle = '#8fa3c8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-10, -11);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-10, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#7dd8ff';
  ctx.beginPath();
  ctx.arc(6, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (world.scan.site) {
    const site = world.scan.site;
    const px = site.x - camX;
    const py = site.y - camY;
    ctx.strokeStyle = '#78ffaa';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(px, py, site.size + 14, -Math.PI / 2, -Math.PI / 2 + world.scan.progress * Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#78ffaa';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    // Fixed under the HUD so it never collides with a planet label or banner.
    ctx.fillText(`SCANNING ${site.name}… ${Math.floor(world.scan.progress * 100)}%`, VIEW.width / 2, 88);
  }
}

function drawMinimap(ctx, world) {
  const mw = 210;
  const mh = 150;
  const mx = VIEW.width - mw - 16;
  const my = 16;
  const kx = mw / WORLD.width;
  const ky = mh / WORLD.height;
  ctx.fillStyle = 'rgba(6, 10, 22, 0.78)';
  ctx.fillRect(mx, my, mw, mh);
  ctx.strokeStyle = 'rgba(160, 190, 255, 0.6)';
  ctx.lineWidth = 1;
  ctx.strokeRect(mx + 0.5, my + 0.5, mw, mh);
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(mx + SUN.x * kx, my + SUN.y * ky, 4, 0, Math.PI * 2);
  ctx.fill();
  for (const site of world.sites) {
    ctx.fillStyle = site.discovered ? '#78ffaa' : site.color;
    ctx.beginPath();
    ctx.arc(mx + site.x * kx, my + site.y * ky, site.discovered ? 3 : 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#7dd8ff';
  ctx.fillRect(mx + world.home.x * kx - 3, my + world.home.y * ky - 3, 6, 6);
  const ship = world.ship;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(mx + ship.x * kx, my + ship.y * ky, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath();
  ctx.arc(mx + ship.x * kx, my + ship.y * ky, 7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#dfe8ff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SYSTEM MAP', mx + 4, my + mh + 14);
}

function drawHud(ctx, world) {
  const ship = world.ship;
  ctx.fillStyle = 'rgba(6, 10, 22, 0.66)';
  ctx.fillRect(0, 0, VIEW.width, 64);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('✦ STARLIGHT CARTOGRAPHER', 16, 26);
  ctx.fillStyle = '#9fb4e8';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(objective(world), 16, 46);
  bar(ctx, 560, 12, 170, 18, ship.fuel / 100, ship.fuel < 25 ? '#ff5a4e' : '#ffb347', 'FUEL', `${Math.floor(ship.fuel)}%`);
  bar(ctx, 560, 36, 170, 18, ship.hull / 100, ship.hull < 30 ? '#ff5a4e' : '#5ad08a', 'HULL', `${Math.floor(ship.hull)}%`);
  ctx.fillStyle = '#dfe8ff';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`◈ ${world.credits} cr`, 748, 25);
  ctx.fillText(`✧ ${world.science} science`, 748, 47);
  ctx.textAlign = 'right';
  ctx.fillText(`Charted ${discoveredCount(world)}/${world.sites.length}`, VIEW.width - 244, 25);
  ctx.fillText(`⏱ ${fmtTime(world.time)}`, VIEW.width - 244, 47);
  ctx.fillText(`SCORE ${score(world)}`, VIEW.width - 16, 204);
  drawMinimap(ctx, world);
  // Survey log, bottom left.
  ctx.fillStyle = 'rgba(6, 10, 22, 0.72)';
  const logH = 24 + world.log.length * 18;
  ctx.fillRect(16, VIEW.height - logH - 16, 460, logH);
  ctx.fillStyle = '#8ef7ff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SURVEY LOG', 28, VIEW.height - logH - 16 + 17);
  ctx.font = '12px system-ui, sans-serif';
  world.log.forEach((entry, i) => {
    ctx.fillStyle = i === 0 ? '#ffffff' : 'rgba(200, 214, 240, 0.75)';
    ctx.fillText(`[${fmtTime(entry.time)}] ${entry.text}`, 28, VIEW.height - logH - 16 + 38 + i * 18);
  });
  // Controls hint, bottom right.
  ctx.fillStyle = 'rgba(200, 214, 240, 0.8)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('W/↑ thrust · A/D steer · S brake · Shift boost · E scan · click to set course', VIEW.width - 16, VIEW.height - 34);
  ctx.fillText('P pause · M mute · R restart', VIEW.width - 16, VIEW.height - 16);
  // Banner.
  if (world.banner && world.bannerTime > 0) {
    ctx.globalAlpha = Math.min(1, world.bannerTime);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(world.banner.text, VIEW.width / 2, 150);
    ctx.fillStyle = '#bfeaff';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(world.banner.sub, VIEW.width / 2, 176);
    ctx.globalAlpha = 1;
  }
  if (world.docked) {
    ctx.fillStyle = '#7dd8ff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('— DOCKED AT PORT MERIDIAN —', VIEW.width / 2, VIEW.height - 60);
  }
}

function panel(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(5, 8, 18, 0.82)';
  const w = 640;
  const h = 120 + lines.length * 26;
  const x = (VIEW.width - w) / 2;
  const y = (VIEW.height - h) / 2;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = accent || '#7dd8ff';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.fillStyle = accent || '#7dd8ff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, VIEW.width / 2, y + 52);
  ctx.fillStyle = '#dfe8ff';
  ctx.font = '15px system-ui, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, y + 92 + i * 26));
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(3, 5, 12, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('✦ STARLIGHT CARTOGRAPHER ✦', VIEW.width / 2, 130);
  ctx.fillStyle = '#bfeaff';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Survey vessel Kestrel · the Heliotrope system · one expedition, ten wonders', VIEW.width / 2, 165);
  panel(ctx, 'YOUR EXPEDITION', [
    'Chart all 10 sites — 7 planets, 3 derelicts — by flying close and holding E to scan.',
    'Gather star-crystals for credits, fuel pods to keep flying, and mind the asteroid belt.',
    'Dock at Port Meridian to refuel and repair. When every site is charted, dock to finish.',
    '',
    'W / ↑ thrust · A / D steer · S brake · Shift boost · E scan · click to set a course',
    'P pause · M mute · R restart',
    'Press ENTER to launch',
  ], '#ffb347');
}

function drawEnd(ctx, world, win) {
  ctx.fillStyle = 'rgba(3, 5, 12, 0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const lines = win
    ? [
        'Every site charted. The Kestrel comes home with a full atlas.',
        `Sites charted: ${discoveredCount(world)}/${world.sites.length} · Science: ${world.science} · Credits: ${world.credits} · Crystals: ${world.crystalsCollected}`,
        `Expedition time: ${fmtTime(world.time)}`,
        `FINAL SCORE: ${score(world)}`,
        '',
        'Press ENTER to fly again',
      ]
    : [
        world.overReason === 'stranded'
          ? 'Out of fuel, adrift in the dark between the stars.'
          : 'The Kestrel broke apart among the rocks.',
        `Sites charted: ${discoveredCount(world)}/${world.sites.length} · Science: ${world.science} · Credits: ${world.credits}`,
        `Expedition time: ${fmtTime(world.time)}`,
        `SCORE: ${score(world)}`,
        '',
        'Press ENTER to fly again',
      ];
  panel(ctx, win ? 'EXPEDITION COMPLETE' : 'EXPEDITION LOST', lines, win ? '#78ffaa' : '#ff5a4e');
}

/** Draw the whole game for the world's current screen. */
export function render(ctx, world) {
  const camX = Math.max(0, Math.min(WORLD.width - VIEW.width, world.camera.x - VIEW.width / 2));
  const camY = Math.max(0, Math.min(WORLD.height - VIEW.height, world.camera.y - VIEW.height / 2));
  drawBackground(ctx, world, camX, camY);
  drawSun(ctx, camX, camY);
  for (const site of world.sites) {
    if (site.kind === 'planet') drawPlanet(ctx, site, camX, camY);
    else drawDerelict(ctx, site, camX, camY, world.time);
  }
  drawStation(ctx, world.home, camX, camY);
  for (const rock of world.asteroids) drawAsteroid(ctx, rock, camX, camY);
  drawPickups(ctx, world, camX, camY);
  drawShip(ctx, world, camX, camY);
  if (world.screen === SCREEN_TITLE) drawTitle(ctx, world);
  else if (world.screen === SCREEN_OVER) { drawHud(ctx, world); drawEnd(ctx, world, false); }
  else if (world.screen === SCREEN_WIN) { drawHud(ctx, world); drawEnd(ctx, world, true); }
  else drawHud(ctx, world);
}
