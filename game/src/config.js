// Harbour Lights — config.js: every tunable number of the match lives here,
// so the pitch, the teams, the clock and the feel can be tuned in one place.

export const PITCH = {
  width: 960,          // logical pitch width in canvas units
  height: 600,         // logical pitch height
  margin: 46,          // touchline-to-canvas-edge gap (room for the crowd)
  goalWidth: 150,      // mouth of each goal
  goalDepth: 26,       // how far the net sticks out past the goal line
  lineWidth: 3,
};

export const MATCH = {
  durationSeconds: 150,  // one 90-minute match compressed into 150 real seconds
  matchMinutes: 90,      // the clock shows 00' .. 90'
  goalFreezeSeconds: 2.6, // celebration pause after a goal before kickoff
  kickoffCountdown: 0,    // kickoff is immediate once play starts
};

export const PLAYER = {
  radius: 13,
  baseSpeed: 168,        // canvas units per second at full stamina
  sprintSpeed: 228,
  sprintDrain: 26,       // stamina points per second while sprinting
  staminaRegen: 15,      // per second while not sprinting
  staminaMinSprint: 12,  // below this, sprint will not engage
  accel: 1500,           // how fast a player reaches top speed
  kickPower: 520,        // pass speed
  shotPower: 640,        // shot speed
  trapRadius: 26,        // a loose ball inside this is controlled
  switchCooldown: 0.45,  // seconds between automatic player switches
};

export const BALL = {
  radius: 8,
  friction: 0.62,        // velocity retained per second of rolling
  stopSpeed: 6,
  maxSpeed: 780,
  zGravity: 900,         // shots rise and fall; z is drawn as a shadow offset
};

export const AI = {
  pressDistance: 150,    // an opponent closer than this chases the carrier
  shootRange: 250,       // opponent shoots when inside this of your goal
  passChance: 0.55,      // AI carrier passes instead of dribbling, per decision
  decideEvery: 0.45,     // seconds between AI decisions
  keeperReaction: 0.22,  // seconds before the keeper reacts to a shot
  supportRunSpeed: 0.8,  // teammates move at this fraction of top speed
};

// Original clubs invented for this game — no real club, player or kit is used.
export const TEAMS = {
  home: {
    key: 'home',
    name: 'Harbour Lights',
    short: 'HAR',
    shirt: '#0fb5a6',
    shorts: '#0b3d3a',
    socks: '#0fb5a6',
    trim: '#ffffff',
    attackRight: true,
  },
  away: {
    key: 'away',
    name: 'Riverside Rovers',
    short: 'RIV',
    shirt: '#e4572e',
    shorts: '#3a1c12',
    socks: '#e4572e',
    trim: '#ffd166',
    attackRight: false,
  },
};

// Five-a-side formations: [x, y] fractions of the pitch, x measured from the
// team's own goal line towards the goal it attacks.
export const FORMATION = [
  { role: 'GK', x: 0.045, y: 0.5 },
  { role: 'DF', x: 0.26, y: 0.28 },
  { role: 'DF', x: 0.26, y: 0.72 },
  { role: 'FW', x: 0.55, y: 0.32 },
  { role: 'FW', x: 0.55, y: 0.68 },
];

export const CONTROLS = {
  moveUp: ['KeyW', 'ArrowUp'],
  moveDown: ['KeyS', 'ArrowDown'],
  moveLeft: ['KeyA', 'ArrowLeft'],
  moveRight: ['KeyD', 'ArrowRight'],
  pass: ['KeyJ', 'KeyZ'],
  shoot: ['KeyK', 'KeyX'],
  sprint: ['ShiftLeft', 'ShiftRight', 'KeyL'],
  switchPlayer: ['KeyQ', 'Tab'],
  start: ['Enter', 'Space'],
  restart: ['KeyR'],
};
