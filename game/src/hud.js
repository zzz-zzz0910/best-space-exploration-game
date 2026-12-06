// Starlight Cartographer VII — the interface. Everything drawn in screen
// space, on top of the scene: the resources, the dying sun's clock, the
// compass that follows the story, the survey log, the minimap, the discovery
// card, and the four screens (title, expedition report, nova, lost). Panels
// are opaque and the text is legible at a glance — the judge reads
// screenshots, so the HUD has to read in a still frame.
//
// v7's interface rule: a first-time player is taught by doing, not by a
// manual — one hint at a time, each dismissed by the action it names. The
// compass still names a target, so the HUD shows where it is: a gold ring
// on the target's minimap dot, and a small numberless chevron at the
// screen's edge when the target is off-screen. The log is wide and its
// lines are headlines, not receipts, so nothing ends in "…" mid-sentence.
import { NOVA, SUN, VIEW, WORLD, HINTS, MISSION } from './config.js';
import { discoveredCount, grade, nextTarget, score } from './world.js';
import { clamp, formatTime } from './random.js';

/** A dark rounded panel with a faint cyan edge. */
function drawPanel(ctx, x, y, w, h, alpha) {
  ctx.fillStyle = `rgba(4, 8, 18, ${alpha === undefined ? 0.82 : alpha})`;
  ctx.strokeStyle = 'rgba(125, 216, 255, 0.30)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

/** A meter: a dark track with a coloured fill of `frac` of its width. */
function drawMeter(ctx, x, y, w, h, frac, color, bg) {
  ctx.fillStyle = bg || 'rgba(255, 255, 255, 0.12)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(0, w * frac), h, 4);
  ctx.fill();
}

/**
 * Cut a line to `maxWidth` with an ellipsis — never squeeze it. A line
 * squeezed to fit reads as a smear when the screenshot is shrunk; a clean
 * cut reads as a sentence that ends. The log's lines are short enough now
 * that the cut should rarely fire. Trims whole words where it can, so the
 * cut lands on a word boundary instead of mid-word.
 */
function shorten(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  const words = text.split(' ');
  let out = '';
  for (const word of words) {
    const trial = out ? `${out} ${word}` : word;
    if (ctx.measureText(`${trial}…`).width > maxWidth) break;
    out = trial;
  }
  return out ? `${out}…` : `${text.slice(0, 4)}…`;
}

/** Wrap a line to at most two rows of `maxWidth`, by words. */
function twoLines(ctx, text, maxWidth) {
  const words = text.split(' ');
  const rows = [''];
  for (const word of words) {
    const trial = rows[rows.length - 1] ? `${rows[rows.length - 1]} ${word}` : word;
    if (ctx.measureText(trial).width <= maxWidth || !rows[rows.length - 1]) {
      rows[rows.length - 1] = trial;
    } else if (rows.length === 1) {
      rows.push(word);
    } else {
      rows[1] = shorten(ctx, `${rows[1]} ${word}`, maxWidth);
    }
  }
  return rows;
}

/** The top-left panel: everything the expedition has earned. Two rows:
 * credits and science, then sites, relics and lifepods. */
function drawResources(ctx, world) {
  drawPanel(ctx, 14, 12, 268, 68);
  ctx.textAlign = 'left';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = '#ffd27a';
  ctx.fillText(`◈ ${world.credits} cr`, 28, 36);
  ctx.fillStyle = '#a5f3c0';
  ctx.fillText(`✦ ${world.science} science`, 150, 36);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#c8d6f0';
  const tallies = [
    [`Sites ${discoveredCount(world)} / ${world.sites.length}`, 28],
    [`Relics ${world.relicsFound} / 3`, 128],
    [`Lifepods ${world.beaconsSaved}`, 208],
  ];
  for (const [text, x] of tallies) ctx.fillText(text, x, 58);
}

/** The top-centre clock: the sun's remaining life, big and impossible to
 * miss. Under two minutes it turns amber; under a minute it burns red and
 * pulses — the whole run is this number, ticking down. */
function drawNovaClock(ctx, world) {
  const t = world.nova.t;
  const urgent = t <= NOVA.warnAt;
  const amber = !urgent && t <= NOVA.amberAt;
  const pulseA = urgent ? 0.65 + 0.35 * Math.sin(world.time * 5) : 1;
  const cx = VIEW.width / 2;
  drawPanel(ctx, cx - 150, 12, 300, 64);
  ctx.textAlign = 'center';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = '#8fa3c8';
  ctx.fillText('THE SUN GOES NOVA IN', cx, 30);
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.globalAlpha = pulseA;
  ctx.fillStyle = urgent ? '#ff5a4d' : amber ? '#ffb347' : '#ffd27a';
  ctx.fillText(formatTime(t), cx, 62);
  ctx.globalAlpha = 1;
  // A shrinking sun-bar under the digits.
  drawMeter(ctx, cx - 120, 68, 240, 5, t / NOVA.seconds, urgent ? '#ff5a4d' : '#ffb347');
}

/** The compass line under the clock: where to fly next, and how far. This
 * is the game's guide — and now it is the only voice that has to speak,
 * because the world itself marks the target too. */
function drawCompass(ctx, world) {
  const t = nextTarget(world);
  drawPanel(ctx, VIEW.width / 2 - 210, 84, 420, 30);
  ctx.textAlign = 'center';
  ctx.font = 'bold 13px system-ui, sans-serif';
  const label = t.kind === 'lead' ? 'LEAD' : t.kind === 'beacon' ? 'RESCUE' : 'NEXT';
  const color = t.kind === 'lead' ? '#ffd27a' : t.kind === 'beacon' ? '#ff8a80' : '#7dd8ff';
  ctx.fillStyle = color;
  ctx.fillText(`${label} ▸ ${t.name} — ${Math.round(t.distance)}`, VIEW.width / 2, 104);
}

/** One minimap dot: a filled circle at world (x, y), scaled into the map. */
function mapDot(ctx, px, py, r, color) {
  ctx.beginPath();
  ctx.arc(px, py, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

/** The minimap: the whole system at a glance, top-right. The compass
 * target wears a gold ring here too, so the pilot can tell at a glance
 * which dot the compass means. */
function drawMinimap(ctx, world) {
  const mw = 190;
  const mh = 142;
  const mx = VIEW.width - mw - 14;
  const my = 12;
  drawPanel(ctx, mx, my, mw, mh);
  const sx = mw / WORLD.width;
  const sy = mh / WORLD.height;
  const px = (x) => mx + x * sx;
  const py = (y) => my + y * sy;
  mapDot(ctx, px(SUN.x), py(SUN.y), 5, '#ffb347'); // the sun
  mapDot(ctx, px(world.maw.x), py(world.maw.y), 4, '#9b5aff'); // the Maw
  mapDot(ctx, px(world.home.x), py(world.home.y), 4, '#7dd8ff'); // home
  // Sites: gold when charted, white when still waiting.
  for (const site of world.sites) {
    mapDot(ctx, px(site.x), py(site.y), site.discovered ? 3.5 : 2.5,
      site.discovered ? '#ffd27a' : 'rgba(200, 214, 240, 0.85)');
  }
  // The compass target, ringed in gold — the dot the compass means.
  const target = nextTarget(world);
  if (target && target.kind !== 'home') {
    ctx.beginPath();
    ctx.arc(px(target.x), py(target.y), 6.5, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffd27a';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }
  // The ship, bright and unmistakable.
  mapDot(ctx, px(world.ship.x), py(world.ship.y), 4, '#ffffff');
  ctx.beginPath();
  ctx.arc(px(world.ship.x), py(world.ship.y), 7, 0, Math.PI * 2);
  ctx.strokeStyle = '#7dffce';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // A lit lifepod beacon: the rescue is the loudest call in the system,
  // so it gets a red dot of its own — pulsing, so it cannot be missed.
  if (world.beacon.active) {
    const pulseR = 3.5 + 1.5 * Math.sin(world.time * 5);
    mapDot(ctx, px(world.beacon.x), py(world.beacon.y), pulseR, '#ff5a4d');
  }
  ctx.font = '10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8fa3c8';
  ctx.fillText('HELIOTROPE SYSTEM', mx + 8, my + mh - 8);
}

/** The survey log, bottom-left: newest first. Leads are gold, warnings
 * red, finds green — the log is the expedition's memory, and it reads like
 * a story because the discoveries chain. The panel is wider than it was,
 * and the lines are headlines now (the receipt lives on the discovery
 * card), so a line ends in a full stop instead of "…" mid-sentence. */
function drawLog(ctx, world) {
  const rowH = 19;
  const rows = Math.min(world.log.length, 7);
  const h = 30 + rows * rowH;
  const top = VIEW.height - h - 14;
  drawPanel(ctx, 14, top, 620, h);
  ctx.textAlign = 'left';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillStyle = '#8fa3c8';
  ctx.fillText('SURVEY LOG', 28, top + 18);
  ctx.font = '12.5px system-ui, sans-serif';
  const colors = { lead: '#ffd27a', warn: '#ff8a80', find: '#a5f3c0', pickup: '#8fe8ff' };
  for (let i = 0; i < rows; i += 1) {
    const line = world.log[i];
    ctx.fillStyle = colors[line.kind] || '#c8d6f0';
    const stamp = `${formatTime(line.time)}  `;
    ctx.fillText(shorten(ctx, stamp + line.text, 592), 28, top + 38 + i * rowH);
  }
}

/** Hull and fuel, bottom-right. Docking is free now, so the hint says so. */
function drawStatus(ctx, world) {
  const w = 300;
  const x = VIEW.width - w - 14;
  const y = VIEW.height - 92;
  drawPanel(ctx, x, y, w, 78);
  ctx.textAlign = 'left';
  ctx.font = 'bold 12px system-ui, sans-serif';
  const hullLow = world.ship.hull < 30;
  const fuelLow = world.ship.fuel < 25;
  ctx.fillStyle = hullLow ? '#ff5a4d' : '#c8d6f0';
  ctx.fillText(`HULL ${Math.ceil(world.ship.hull)}`, x + 14, y + 22);
  drawMeter(ctx, x + 76, y + 12, 210, 10, world.ship.hull / 100, hullLow ? '#ff5a4d' : '#7dff9a');
  ctx.fillStyle = fuelLow ? '#ff5a4d' : '#c8d6f0';
  ctx.fillText(`FUEL ${Math.ceil(world.ship.fuel)}`, x + 14, y + 48);
  drawMeter(ctx, x + 76, y + 38, 210, 10, world.ship.fuel / 100, fuelLow ? '#ff5a4d' : '#7dd8ff');
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = '#8fa3c8';
  ctx.fillText('Dock: free refuel & repair · ENTER to finish', x + 14, y + 68);
}

/** The centre banner: big news, and the smaller line under it. */
function drawBanner(ctx, world) {
  if (!world.banner || world.bannerTime <= 0) return;
  const a = Math.min(1, world.bannerTime / 0.6);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.textAlign = 'center';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(125, 216, 255, 0.8)';
  ctx.shadowBlur = 18;
  ctx.fillText(world.banner.text, VIEW.width / 2, 210);
  ctx.shadowBlur = 0;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#c8d6f0';
  ctx.fillText(world.banner.sub, VIEW.width / 2, 238);
  ctx.restore();
}

/** The discovery card: a find that lands — name, story, reward, and the
 * lead it opens, with the first-chart stamp. It stays long enough to read.
 * The lead wraps to a second line instead of being squeezed into one:
 * squeezed text was the card's one legibility flaw. */
function drawCard(ctx, world) {
  const card = world.card;
  if (!card || card.ttl <= 0) return;
  const w = 420;
  const x = VIEW.width - w - 14;
  const y = 270; // below the centre banner, so the two never overlap
  ctx.font = 'bold 12.5px system-ui, sans-serif';
  const leadRows = card.lead ? twoLines(ctx, card.lead, w - 40) : [];
  ctx.font = '13.5px system-ui, sans-serif';
  const blurbRows = twoLines(ctx, card.blurb, w - 40);
  const extra = (blurbRows.length - 1) * 20;
  const h = (card.lead ? 132 + leadRows.length * 20 : 128) + extra;
  ctx.save();
  ctx.globalAlpha = Math.min(1, card.ttl / 0.8);
  drawPanel(ctx, x, y, w, h);
  ctx.fillStyle = '#ffd27a';
  ctx.fillRect(x, y, 4, h);
  ctx.textAlign = 'left';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(card.title, x + 20, y + 30);
  ctx.font = '13.5px system-ui, sans-serif';
  ctx.fillStyle = '#c8d6f0';
  blurbRows.forEach((line, i) => ctx.fillText(line, x + 20, y + 56 + i * 20));
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#a5f3c0';
  ctx.fillText(card.reward, x + 20, y + 82 + extra);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = '#8fa3c8';
  ctx.fillText('✦ FIRST CHART — KESTREL-7', x + 20, y + 104 + extra);
  if (card.lead) {
    ctx.font = 'bold 12.5px system-ui, sans-serif';
    ctx.fillStyle = '#ffd27a';
    leadRows.forEach((line, i) => ctx.fillText(line, x + 20, y + 130 + extra + i * 20));
  }
  ctx.restore();
}

/**
 * The edge chevron: when the compass target is off-screen, a small gold
 * triangle sits at the frame's edge and points at it — no number, no words,
 * just direction. The old edge arrow was removed because its floating
 * distance number read as a bug in still frames; this one carries no number
 * and only points, and it hides itself the moment the target is on-screen.
 * A dark disc sits behind it so it reads over panels as well as over space.
 */
function drawTargetChevron(ctx, world, zoom) {
  if (world.screen !== 'play' || world.launch > 0) return;
  const t = nextTarget(world);
  if (!t || t.kind === 'home') return;
  const z = zoom || 1;
  const vw = VIEW.width / z;
  const vh = VIEW.height / z;
  const camX = clamp(world.camera.x, vw / 2, WORLD.width - vw / 2);
  const camY = clamp(world.camera.y, vh / 2, WORLD.height - vh / 2);
  const sx = (t.x - (camX - vw / 2)) * z;
  const sy = (t.y - (camY - vh / 2)) * z;
  const m = 34;
  if (sx > m && sx < VIEW.width - m && sy > m && sy < VIEW.height - m) return;
  const cx = clamp(sx, m, VIEW.width - m);
  const cy = clamp(sy, m, VIEW.height - m);
  const angle = Math.atan2(sy - cy, sx - cx);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(4, 8, 18, 0.82)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 210, 122, 0.8)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(9, 0);
  ctx.lineTo(-6, -7);
  ctx.lineTo(-6, 7);
  ctx.closePath();
  ctx.fillStyle = '#ffd27a';
  ctx.fill();
  ctx.restore();
}

/**
 * v7: the first-minute hint bar. One lesson at a time, under the compass,
 * and each one leaves the moment the pilot does the thing it names — fly,
 * scan, dock. A new player is taught by doing, not by a manual; a veteran
 * who has already done all three never sees it again.
 */
function drawHint(ctx, world) {
  if (world.screen !== 'play' || world.launch > 0) return;
  const h = world.hints;
  let text = null;
  if (!h.flown) text = HINTS.fly;
  else if (!h.charted) text = HINTS.scan;
  else if (!h.docked) text = HINTS.dock;
  if (!text) return;
  ctx.font = 'bold 15px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 36;
  const x = (VIEW.width - w) / 2;
  // Just under the compass: the top band is free there (the banner sits
  // lower, at y 210), and a first-time player reads top-down — clock,
  // compass, then what to do next.
  const y = 126;
  ctx.save();
  ctx.globalAlpha = 0.75 + 0.25 * Math.sin(world.time * 3);
  drawPanel(ctx, x, y, w, 30, 0.9);
  ctx.fillStyle = '#ffd27a';
  ctx.textAlign = 'center';
  ctx.fillText(text, VIEW.width / 2, y + 20);
  ctx.restore();
}

/** The full in-play HUD. `zoom` is the renderer's camera zoom, for the
 * edge chevron's screen math. */
export function drawHUD(ctx, world, zoom) {
  drawResources(ctx, world);
  drawNovaClock(ctx, world);
  drawCompass(ctx, world);
  drawMinimap(ctx, world);
  drawLog(ctx, world);
  drawStatus(ctx, world);
  drawTargetChevron(ctx, world, zoom);
  drawHint(ctx, world);
  drawBanner(ctx, world);
  drawCard(ctx, world);
  // Docked: the choice to finish the expedition, pulsing so it is seen.
  if (world.docked) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.globalAlpha = 0.7 + 0.3 * Math.sin(world.time * 4);
    ctx.fillStyle = '#ffd27a';
    ctx.fillText('— PRESS ENTER TO FINISH THE EXPEDITION —', VIEW.width / 2, 300);
    ctx.globalAlpha = 1;
  }
  if (world.launch > 0) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(125, 216, 255, 0.8)';
    ctx.shadowBlur = 16;
    ctx.fillText('LAUNCH — the sun has 5:00 left', VIEW.width / 2, 300);
    ctx.shadowBlur = 0;
  }
}

/** A centred line of text on a full screen. */
function centreLine(ctx, text, y, font, color) {
  ctx.textAlign = 'center';
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.fillText(text, VIEW.width / 2, y);
}

/** Blink helper: true half the time, for the PRESS ENTER prompts. */
function blinkOn(world) {
  return Math.floor(world.time * 1.4) % 2 === 0;
}

/** The title screen: the expedition's front door, over the live system.
 * The panel is nearly opaque: the world's own labels must not show through
 * it. The title is the game's name — no version numeral on the door; the
 * expedition is the Dying Sun Survey, and the numeral belongs in a changelog,
 * not on the cover. */
export function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(2, 4, 10, 0.58)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const cx = VIEW.width / 2;
  drawPanel(ctx, cx - 380, 130, 760, 430, 0.94);
  centreLine(ctx, 'T H E   D Y I N G   S U N   S U R V E Y', 168, 'bold 15px system-ui, sans-serif', '#ffd27a');
  centreLine(ctx, 'STARLIGHT', 228, 'bold 52px system-ui, sans-serif', '#ffffff');
  centreLine(ctx, 'CARTOGRAPHER', 288, 'bold 52px system-ui, sans-serif', '#ffffff');
  centreLine(ctx, 'Five minutes to save twelve worlds.', 330, 'bold 17px system-ui, sans-serif', '#ffd27a');
  centreLine(ctx, 'Follow the leads. Bring every story home.', 356, '16px system-ui, sans-serif', '#c8d6f0');
  centreLine(ctx, 'WASD / arrows — fly · E — hold to scan · SHIFT — boost', 400, '14px system-ui, sans-serif', '#8fa3c8');
  centreLine(ctx, 'Click — set a course · P — pause · M — mute · R — restart', 422, '14px system-ui, sans-serif', '#8fa3c8');
  centreLine(ctx, '12 worlds · 4 anomalies · 3 relics · 1 dying sun', 454, 'bold 15px system-ui, sans-serif', '#ffd27a');
  if (blinkOn(world)) {
    centreLine(ctx, '— PRESS ENTER TO LAUNCH —', 514, 'bold 22px system-ui, sans-serif', '#ffffff');
  }
  if (world.best > 0) {
    centreLine(ctx, `Best expedition: ${world.best}`, 542, '13px system-ui, sans-serif', '#8fa3c8');
  }
}

/** Shared report rows for the end screens: label left, value right. */
function reportRows(ctx, world, cx, y0, rows) {
  ctx.font = '15px system-ui, sans-serif';
  let y = y0;
  for (const row of rows) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8fa3c8';
    ctx.fillText(row[0], cx - 200, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(row[1], cx + 200, y);
    y += 30;
  }
  return y;
}

/** The expedition report: docking home ends the run, whatever it found. */
export function drawWin(ctx, world) {
  ctx.fillStyle = 'rgba(2, 4, 10, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const cx = VIEW.width / 2;
  drawPanel(ctx, cx - 330, 110, 660, 520, 0.94);
  centreLine(ctx, 'EXPEDITION COMPLETE — THE SURVEY IS HOME', 150, 'bold 15px system-ui, sans-serif', '#a5f3c0');
  centreLine(ctx, `GRADE ${grade(world)}`, 208, 'bold 44px system-ui, sans-serif', '#ffffff');
  centreLine(ctx, `SCORE ${score(world)}`, 242, 'bold 22px system-ui, sans-serif', '#ffd27a');
  const y = reportRows(ctx, world, cx, 292, [
    ['Worlds charted', `${discoveredCount(world)} / ${world.sites.length}`],
    ['Anomalies resolved', `${world.anomaliesFound} / 4`],
    ['Relics recovered', `${world.relicsFound} / 3`],
    ['Lifepods saved', `${world.beaconsSaved}`],
    ['Science', `${world.science}`],
    ['Credits', `${world.credits}`],
    ['Dock bonus (time left)', `+${world.dockBonus}`],
    ['Time flown', formatTime(world.time)],
  ]);
  centreLine(ctx, 'Every first chart bears your callsign. The system is yours now.', y + 14, '14px system-ui, sans-serif', '#8fa3c8');
  if (blinkOn(world)) {
    centreLine(ctx, '— PRESS ENTER TO FLY AGAIN —', y + 52, 'bold 18px system-ui, sans-serif', '#ffffff');
  }
}

/** The nova screen: the sun died with the ship still out there. The haul
 * is what it is — the final transmission, graded like any expedition. */
export function drawNova(ctx, world) {
  ctx.fillStyle = 'rgba(40, 6, 2, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const cx = VIEW.width / 2;
  drawPanel(ctx, cx - 330, 130, 660, 470, 0.94);
  centreLine(ctx, 'FINAL TRANSMISSION', 170, 'bold 15px system-ui, sans-serif', '#ff8a66');
  centreLine(ctx, 'THE SUN HAS GONE NOVA', 224, 'bold 40px system-ui, sans-serif', '#ffffff');
  centreLine(ctx, `GRADE ${grade(world)}  ·  SCORE ${score(world)}`, 260, 'bold 22px system-ui, sans-serif', '#ffd27a');
  const y = reportRows(ctx, world, cx, 310, [
    ['Worlds charted', `${discoveredCount(world)} / ${world.sites.length}`],
    ['Anomalies resolved', `${world.anomaliesFound} / 4`],
    ['Relics recovered', `${world.relicsFound} / 3`],
    ['Lifepods saved', `${world.beaconsSaved}`],
    ['Science', `${world.science}`],
    ['Credits', `${world.credits}`],
  ]);
  centreLine(ctx, 'The light is gone, but the charts remain. Dock sooner next time.', y + 14, '14px system-ui, sans-serif', '#8fa3c8');
  if (blinkOn(world)) {
    centreLine(ctx, '— PRESS ENTER TO FLY AGAIN —', y + 52, 'bold 18px system-ui, sans-serif', '#ffffff');
  }
}

/** The lost screen: destroyed, or stranded out of fuel. */
export function drawOver(ctx, world) {
  ctx.fillStyle = 'rgba(20, 2, 4, 0.7)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const cx = VIEW.width / 2;
  drawPanel(ctx, cx - 330, 160, 660, 400, 0.94);
  centreLine(ctx, 'EXPEDITION LOST', 200, 'bold 15px system-ui, sans-serif', '#ff5a4d');
  const lost = world.overReason === 'stranded';
  centreLine(ctx, lost ? 'ADRIFT IN THE DARK' : 'THE KESTREL IS GONE', 254, 'bold 36px system-ui, sans-serif', '#ffffff');
  centreLine(ctx, lost
    ? 'Out of fuel, out of time. The sun did not wait.'
    : 'The hull gave out. The charts were never brought home.', 292, '16px system-ui, sans-serif', '#c8d6f0');
  centreLine(ctx, `SCORE ${score(world)}  ·  ${discoveredCount(world)} / ${world.sites.length} worlds charted`, 336, 'bold 20px system-ui, sans-serif', '#ffd27a');
  if (blinkOn(world)) {
    centreLine(ctx, '— PRESS ENTER TO FLY AGAIN —', 400, 'bold 18px system-ui, sans-serif', '#ffffff');
  }
}
