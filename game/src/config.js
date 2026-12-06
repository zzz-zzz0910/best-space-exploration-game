// Starlight Cartographer VII — The Dying Sun Survey. Every number the
// simulation, the hazards and the renderer agree on lives in this one file,
// so balancing the game means editing here and nowhere else.
//
// The system is the Heliotrope: a sun with five minutes left to live,
// twelve places worth reaching, and a story that runs in a circle — every
// find points at the next one, the way a good mystery does. v7 is the
// readability pass: the numbers are v6's, the changes are about the first
// ten seconds — a mission line a stranger can repeat, hints that teach by
// doing, and a scan prompt you cannot miss.
export const VIEW = { width: 1280, height: 800 };
export const WORLD = { width: 4000, height: 3000 };
export const STEP = 1 / 60;
export const SUN = { x: 2000, y: 1500, radius: 150, flare: 260, flareMax: 400 };
export const SHIP = {
  radius: 15,
  turn: 3.9,
  thrust: 310,
  boost: 1.9,
  brake: 2.6,
  drag: 0.10,
  maxSpeed: 490,
  fuelDrain: 1.0,
  boostDrain: 2.4,
  hull: 100,
  fuel: 100,
  // The speed the launch settles to: fast enough to feel like flying, slow
  // enough to steer. The launch only adds speed for its first half; the
  // second half bleeds it down to this cruise before the pilot takes over.
  cruiseSpeed: 230,
};
export const SCAN = { range: 180, seconds: 2.0 };
// Docking is free: Port Meridian is home. The price of docking is the time
// it costs to fly back, not credits — a refuel charge was a fake economy
// (free when broke), so it is gone, not repriced.
export const DOCK = { range: 190, repairAmount: 30 };
export const PICKUP = { radius: 26, crystalCredits: 25, fuelAmount: 35 };
export const ASTEROID_HIT = 8;
export const FLARE_HIT = 6;
export const PLANET_BOUNCE = 8;
export const ANOMALY = { science: 60, yield: 90, count: 4 };
export const COMET = { science: 100, yield: 150, period: 95, orbitA: 1650, orbitB: 1050 };
export const RELIC = { science: 150, yield: 200, score: 250 };

// The Maw: a black hole off the shipping lanes, in the system's quiet
// south-west corner, away from the main survey routes. It drags ships in
// and shreds hulls that come too close — but the star-crystals caught in
// its orbit are the richest in the system, and one relic sleeps in its
// shadow. The pull is strong, but plain thrust can always fight free of
// it: the Maw is a hazard, not a trap.
export const MAW = { x: 600, y: 2400, radius: 46, pullRadius: 560, killRadius: 170, pull: 260, burn: 10 };
// Solar flares run on a cycle: a warning, then the sun's danger ring swells
// and burns three times as hard, then calm returns.
export const FLARE = { cycle: 55, warn: 6, erupt: 10, burn: 18 };
// A lifepod beacon: a timed rescue. Reach it and scan it before its light
// dies, or the log records a loss instead of a save.
export const BEACON = { science: 150, yield: 200, lifetime: 45, interval: 75, firstIn: 40 };
// The Dying Sun: the whole expedition runs against this clock. At zero the
// sun goes nova and the run ends in a final transmission. Dock home before
// then to bank your haul — every second left is worth credits, three per
// second, so cutting a run short to come home is a real choice against
// risking the nova for one more site.
export const NOVA = { seconds: 300, warnAt: 60, amberAt: 120, dockBonusPerSecond: 3 };

// The twelve places worth reaching: seven planets and five derelicts. Each
// one carries its own fiction, colour and surface — and a lead, a hint that
// points at the next find, so the survey reads like one story told in
// twelve chapters. The last lead points back to the first: the system is a
// circle, and the circle is the mystery.
export const SITES = [
  { id: 'aurelia', kind: 'planet', name: 'Aurelia', orbit: 540, angle: 0.5, size: 60, surface: 'craters', color: '#e8b34b', deep: '#8a5f16', glow: '#f7d774', blurb: 'Dune seas of gold glass, singing in the wind.', lead: 'The glass sings one note, over and over — the old charts call it the Thistledown chord.', leadTo: 'thistledown', science: 40, yield: 60 },
  { id: 'thistledown', kind: 'planet', name: 'Thistledown', orbit: 660, angle: 1.6, size: 72, surface: 'clouds', color: '#3fb8a6', deep: '#14584e', glow: '#7fe0d2', blurb: 'A shallow ocean world, warm rain, no shore in sight.', lead: 'The rain falls upward when Vesper’s storm turns. The storm is listening.', leadTo: 'vesper', science: 50, yield: 80 },
  { id: 'vesper', kind: 'planet', name: 'Vesper', orbit: 900, angle: 2.7, size: 66, surface: 'bands', color: '#9b6ee8', deep: '#3d2378', glow: '#c4a5f5', blurb: 'Storm bands that never stop turning.', lead: 'The storm’s eye holds a signal, steady as a heartbeat. Kargol’s volcanoes answer it.', leadTo: 'kargol', science: 60, yield: 90 },
  { id: 'kargol', kind: 'planet', name: 'Kargol', orbit: 1140, angle: 3.6, size: 58, surface: 'storm', color: '#e05a3a', deep: '#6e1f0e', glow: '#ff8a66', blurb: 'Volcanoes light the night side like a furnace.', lead: 'The furnace-light spells a name in old survey code: MIRE.', leadTo: 'mire', science: 55, yield: 85 },
  { id: 'mire', kind: 'planet', name: 'Mire', orbit: 1380, angle: 4.5, size: 78, surface: 'clouds', color: '#7fb84a', deep: '#33501a', glow: '#a8d97a', blurb: 'Mangrove continents under a low green sun.', lead: 'The mangroves grow in the shape of a frozen wave — the same shape as the Shroud’s ice.', leadTo: 'shroud', science: 45, yield: 70 },
  { id: 'shroud', kind: 'planet', name: 'The Shroud', orbit: 1620, angle: 5.3, size: 64, surface: 'cracks', color: '#a8c8e8', deep: '#33506e', glow: '#d4e6f7', blurb: 'Ice plains that remember every footstep.', lead: 'Beneath the ice, a warmth. Emberline’s ring was forged in it.', leadTo: 'emberline', science: 65, yield: 95 },
  { id: 'emberline', kind: 'planet', name: 'Emberline', orbit: 1860, angle: 6.0, size: 54, surface: 'bands', color: '#ff9a3d', deep: '#7a3200', glow: '#ffc27a', ringed: true, blurb: 'A ringed ember, shepherd moons in tow.', lead: 'The shepherd moons guard a wreck — the Albatross, silent forty years.', leadTo: 'albatross', science: 70, yield: 110 },
  { id: 'albatross', kind: 'derelict', name: 'Wreck of the Albatross', orbit: 520, angle: 2.5, size: 26, surface: 'wreck', color: '#b8bcc4', deep: '#4a4e56', glow: '#e8eaee', blurb: 'A colony ship, silent for forty years.', lead: 'Her log’s last entry names the Spire: it is still listening.', leadTo: 'spire', science: 80, yield: 120 },
  { id: 'spire', kind: 'derelict', name: 'Relay Spire', orbit: 1030, angle: 5.0, size: 24, surface: 'wreck', color: '#8fd0ff', deep: '#2a4a66', glow: '#bfe4ff', blurb: 'A listening post still broadcasting static.', lead: 'The static hides a voice, counting. Old Mine K-9 kept the count.', leadTo: 'mine', science: 75, yield: 100 },
  { id: 'mine', kind: 'derelict', name: 'Old Mine K-9', orbit: 1510, angle: 1.0, size: 28, surface: 'wreck', color: '#d8a05a', deep: '#6e4a1e', glow: '#f0c98a', blurb: 'Tunnels full of uncut star-crystal.', lead: 'The miners left their lamps burning for the Pale Lantern.', leadTo: 'lantern', science: 85, yield: 130 },
  { id: 'lantern', kind: 'derelict', name: 'The Pale Lantern', orbit: 1270, angle: 4.0, size: 28, surface: 'wreck', color: '#e8e0b8', deep: '#5e5636', glow: '#f7efc8', blurb: 'A lighthouse that outlived its crew. Its lamp still turns.', lead: 'The lamp turns toward a sound no one can place — the Hollow Choir.', leadTo: 'choir', science: 90, yield: 140 },
  { id: 'choir', kind: 'derelict', name: 'The Hollow Choir', orbit: 1750, angle: 0.7, size: 30, surface: 'wreck', color: '#c9a5f5', deep: '#4a2a78', glow: '#e0c8ff', blurb: 'A derelict that hums in four-part harmony. No crew, no power, no explanation.', lead: 'The Choir’s last note is the first note of the glass on Aurelia. The system is a circle.', leadTo: 'aurelia', science: 95, yield: 150 },
];
export const HOME = { name: 'Port Meridian', orbit: 540, angle: 4.2, size: 36 };
// Fewer, better things: fewer scattered dots, so each pickup and each rock
// is worth noticing instead of wallpaper.
export const COUNTS = { asteroids: 36, crystals: 32, fuelPods: 10, stars: 340, nebulae: 9 };
export const SCORE = { perScience: 40, perSite: 150, perBeacon: 200, perRelic: 250 };

// Four deep-space anomalies drift off the beaten path — a second kind of
// discovery for pilots who wander. Each one scans like a site and pays
// like one, but the real reward is the line it adds to the log.
export const ANOMALIES = [
  { id: 'whisper', name: 'The Whisper', blurb: 'Something out here is answering back.' },
  { id: 'veil', name: 'Veil Anomaly', blurb: 'A fold in the dark that was not there yesterday.' },
  { id: 'quiet', name: 'The Quiet Signal', blurb: 'A beacon with no sender, counting down from nothing.' },
  { id: 'echo', name: 'The Long Echo', blurb: 'Your own engine note, coming back a minute late.' },
];
// The mission line: the whole game in one sentence, short enough to
// repeat. It is the title screen's lead line and the README's first line.
export const MISSION = 'FIVE MINUTES TO SAVE TWELVE WORLDS.';

// The first-minute hints: three short lessons, each taught by doing. The
// first appears at launch and leaves once the pilot flies; the second
// appears near the first world and leaves once something is charted; the
// third appears after the first chart and leaves once the pilot docks.
export const HINTS = {
  fly: 'WASD to fly — follow the gold ring',
  scan: 'Hold E near a world to scan it',
  dock: 'Dock at Port Meridian to refuel — ENTER to finish when docked',
};

// Three relics, the rarest finds in the Heliotrope. Each one is parked near
// a hazard on purpose: the best stories are always told in dangerous places.
// One sleeps in the Maw's shadow, one rides the asteroid belt, one hugs the
// edge of the sun's flare zone.
export const RELICS = [
  { id: 'firstmap', name: 'The First Map', x: 600, y: 1950, blurb: 'A chart of this system, drawn before anyone lived here.' },
  { id: 'compass', name: 'A Captain’s Compass', x: 2900, y: 2350, blurb: 'It still points at home. Home is a long way from here.' },
  { id: 'tooth', name: 'The Sun’s Tooth', x: 2450, y: 1150, blurb: 'A shard of the sun itself, cool to the touch.' },
];
