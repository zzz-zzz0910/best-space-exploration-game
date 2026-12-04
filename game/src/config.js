// Starlight Cartographer — tuning constants. One clear job: every number the
// world, the ship and the renderer agree on lives here, so balancing the game
// means editing this file and nothing else.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 4400, height: 3200 };
export const STEP = 1 / 60;
export const SUN = { x: 2200, y: 1600, radius: 150, flare: 260 };
export const SHIP = {
  radius: 14,
  turn: 3.4,
  thrust: 260,
  boost: 1.8,
  brake: 2.2,
  drag: 0.12,
  maxSpeed: 430,
  fuelDrain: 1.1,
  boostDrain: 2.4,
  hull: 100,
  fuel: 100,
};
export const SCAN = { range: 150, seconds: 2.5 };
export const DOCK = { range: 170, refuelCost: 20, repairCost: 30, repairAmount: 25 };
export const PICKUP = { radius: 26, crystalCredits: 25, fuelAmount: 30 };
export const ASTEROID_HIT = 12;
export const FLARE_HIT = 6;
export const PLANET_BOUNCE = 8;
// The ten places worth reaching: seven planets and three derelicts. Each one
// carries its own fiction, colour and reward for the survey log.
export const SITES = [
  { id: 'aurelia', kind: 'planet', name: 'Aurelia', orbit: 600, size: 46, color: '#e8b34b', glow: '#f7d774', blurb: 'Dune seas of gold glass, singing in the wind.', science: 40, yield: 60 },
  { id: 'thistledown', kind: 'planet', name: 'Thistledown', orbit: 720, size: 58, color: '#3fb8a6', glow: '#7fe0d2', blurb: 'A shallow ocean world, warm rain, no shore in sight.', science: 50, yield: 80 },
  { id: 'vesper', kind: 'planet', name: 'Vesper', orbit: 990, size: 52, color: '#9b6ee8', glow: '#c4a5f5', blurb: 'Storm bands that never stop turning.', science: 60, yield: 90 },
  { id: 'kargol', kind: 'planet', name: 'Kargol', orbit: 1250, size: 44, color: '#e05a3a', glow: '#ff8a66', blurb: 'Volcanoes light the night side like a furnace.', science: 55, yield: 85 },
  { id: 'mire', kind: 'planet', name: 'Mire', orbit: 1520, size: 62, color: '#7fb84a', glow: '#a8d97a', blurb: 'Mangrove continents under a low green sun.', science: 45, yield: 70 },
  { id: 'shroud', kind: 'planet', name: 'The Shroud', orbit: 1790, size: 50, color: '#a8c8e8', glow: '#d4e6f7', blurb: 'Ice plains that remember every footstep.', science: 65, yield: 95 },
  { id: 'emberline', kind: 'planet', name: 'Emberline', orbit: 2060, size: 40, color: '#ff9a3d', glow: '#ffc27a', ringed: true, blurb: 'A ringed ember, shepherd moons in tow.', science: 70, yield: 110 },
  { id: 'albatross', kind: 'derelict', name: 'Wreck of the Albatross', orbit: 560, angle: 2.4, size: 20, color: '#b8bcc4', glow: '#e8eaee', blurb: 'A colony ship, silent for forty years.', science: 80, yield: 120 },
  { id: 'spire', kind: 'derelict', name: 'Relay Spire', orbit: 1130, angle: 5.1, size: 18, color: '#8fd0ff', glow: '#bfe4ff', blurb: 'A listening post still broadcasting static.', science: 75, yield: 100 },
  { id: 'mine', kind: 'derelict', name: 'Old Mine K-9', orbit: 1660, angle: 0.9, size: 22, color: '#d8a05a', glow: '#f0c98a', blurb: 'Tunnels full of uncut star-crystal.', science: 85, yield: 130 },
];
export const HOME = { name: 'Port Meridian', orbit: 520, angle: 4.2, size: 34 };
export const COUNTS = { asteroids: 64, crystals: 42, fuelPods: 14, stars: 260 };
export const SCORE = { perScience: 40, perSite: 150, timeBonus: 600, perSecond: 2 };
// Fuel pods and crystals are the lifeline between planets: never fly dry.
export const RESCUE = { minFuelPodsNearHome: 2 };
