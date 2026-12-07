// Harbour Lights — state.js: the match state and the two squads.
// Nothing here draws or reads input; it only owns the numbers the other
// modules move, so a screenshot stage or a play-test can build a state
// directly and the game will run from it.

import { PITCH, FORMATION, TEAMS, MATCH } from './config.js';

let nextPlayerId = 1;

export function makePlayer(team, slot, x, y) {
  return {
    id: nextPlayerId++,
    team: team.key,
    role: slot.role,
    number: slot.role === 'GK' ? 1 : 2 + (nextPlayerId % 9),
    x, y,
    homeX: x, homeY: y,       // formation anchor the player drifts back to
    vx: 0, vy: 0,
    face: team.attackRight ? 1 : -1, // -1 faces left, 1 faces right
    stamina: 100,
    sprinting: false,
    hasBall: false,
    aiTimer: Math.random() * 0.4,
    aiTarget: null,            // {x, y} the AI is steering toward
    dive: 0,                   // keeper dive animation, -1..1
    diveY: null,               // frozen dive target once a shot is struck
    flash: 0,                  // hit flash after a tackle
  };
}

export function makeTeam(teamDef, attackRight) {
  const players = FORMATION.map((slot) => {
    const px = attackRight
      ? PITCH.margin + slot.x * (PITCH.width - 2 * PITCH.margin)
      : PITCH.width - PITCH.margin - slot.x * (PITCH.width - 2 * PITCH.margin);
    const py = PITCH.margin + slot.y * (PITCH.height - 2 * PITCH.margin);
    return makePlayer(teamDef, slot, px, py);
  });
  return { ...teamDef, attackRight, players, score: 0 };
}

export function makeBall() {
  return {
    x: PITCH.width / 2, y: PITCH.height / 2,
    vx: 0, vy: 0, z: 0, vz: 0,   // z is height above the turf (shots rise)
    owner: null,                  // player currently dribbling, or null
    target: null,                 // intended receiver of a pass in flight
    lastTouch: 'home',            // team that last touched it (throw-ins)
    looseTimer: 0,
  };
}

/** A fresh match: squads on their formation spots, ball at the centre spot. */
export function makeMatch() {
  const home = makeTeam(TEAMS.home, true);
  const away = makeTeam(TEAMS.away, false);
  return {
    mode: 'title',            // title | playing | goal | fulltime
    clock: 0,                 // real seconds elapsed in the match
    home, away,
    ball: makeBall(),
    active: home.players[3],  // the player the human controls
    switchTimer: 0,
    goalBanner: 0,            // seconds left showing GOAL!
    lastGoalTeam: null,
    scorer: null,
    message: '',
    messageTimer: 0,
    crowdExcitement: 0,       // 0..1, decays; goals spike it
    events: [],               // short log: "12' GOAL — Harbour Lights"
    kickoffTeam: 'home',
    protectTimer: 0,          // after a kickoff, no tackles for a short beat
    stats: { homeShots: 0, awayShots: 0, homePasses: 0, awayPasses: 0 },
  };
}

/** Match minutes shown on the clock: 0' .. 90' over the real duration. */
export function matchMinute(match) {
  return Math.min(MATCH.matchMinutes,
    Math.floor((match.clock / MATCH.durationSeconds) * MATCH.matchMinutes));
}

export function clockText(match) {
  const m = matchMinute(match);
  return `${String(m).padStart(2, '0')}'`;
}

export function allPlayers(match) {
  return [...match.home.players, ...match.away.players];
}

export function teamOf(match, key) {
  return key === 'home' ? match.home : match.away;
}

export function opponentsOf(match, key) {
  return key === 'home' ? match.away : match.home;
}

/** Put both squads back on formation spots for a kickoff after a goal. */
export function resetForKickoff(match, kickingTeam) {
  const place = (team, attackRight) => {
    team.players.forEach((p, i) => {
      const slot = FORMATION[i];
      p.x = attackRight
        ? PITCH.margin + slot.x * (PITCH.width - 2 * PITCH.margin)
        : PITCH.width - PITCH.margin - slot.x * (PITCH.width - 2 * PITCH.margin);
      p.y = PITCH.margin + slot.y * (PITCH.height - 2 * PITCH.margin);
      p.vx = 0; p.vy = 0; p.hasBall = false; p.dive = 0;
      p.homeX = p.x; p.homeY = p.y;
    });
  };
  place(match.home, true);
  place(match.away, false);
  // Opponents must stay outside the centre circle at a kickoff: push the
  // non-kicking team's outfielders to their own half, clear of the spot.
  const notKicking = kickingTeam === 'home' ? match.away : match.home;
  const centre = PITCH.width / 2;
  for (const p of notKicking.players) {
    if (p.role === 'GK') continue;
    p.x = notKicking.attackRight
      ? Math.max(p.x, centre + 100)
      : Math.min(p.x, centre - 100);
  }
  const kicker = teamOf(match, kickingTeam).players[3];
  kicker.x = PITCH.width / 2 - (kickingTeam === 'home' ? 22 : -22);
  kicker.y = PITCH.height / 2;
  match.ball = makeBall();
  match.ball.owner = kicker;
  match.ball.lastTouch = kickingTeam;
  kicker.hasBall = true;
  match.kickoffTeam = kickingTeam;
  match.active = kickingTeam === 'home' ? kicker : match.home.players[3];
  match.goalBanner = 0;
  match.protectTimer = 1.5; // nobody tackles in the first beat after a kickoff
}
