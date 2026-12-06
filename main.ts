// Starlight Cartographer VII — the judge's entry point.
// The game runs entirely in the browser: game/index.html, game/src/main.js.
// This file only tells the judge where the game lives and what to open.
//
// Run it:
//   npx serve game            # or any static server
//   open http://localhost:3000/index.html
//
// Screenshots (deterministic, seeded):
//   game/index.html?shot=1-cover
//   game/index.html?shot=2-discovery
//   game/index.html?shot=3-flare
//   game/index.html?shot=4-title
//
// Play it:
//   WASD / arrows — fly · E — hold to scan · SHIFT — boost
//   Click — set a course · P — pause · M — mute · R — restart
//   ENTER — launch / finish the expedition when docked
//
// The game is a single-player space survey: a dying sun has five minutes
// left, twelve worlds wait to be charted, and every discovery opens a lead
// to the next. Dock home before the nova to bank the expedition.
export const GAME_DIR = 'game';
export const ENTRY = 'game/index.html';
export const SHOTS = ['1-cover', '2-discovery', '3-flare', '4-title'];
