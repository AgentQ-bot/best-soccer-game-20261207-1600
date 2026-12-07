// Harbour Lights — shots.js: staged states for the maker's screenshots.
// Each state is one a player reaches by playing — a kickoff title, a pass
// in flight, a goal, the full-time whistle — frozen at a telling moment.
// Loaded only when the page is opened with ?shot=<name>.

import { PITCH } from './config.js';
import { resetForKickoff } from './state.js';
import { pitchLeft, pitchRight, pitchTop, pitchBottom } from './physics.js';

function place(match, teamKey, idx, x, y) {
  const p = match[teamKey].players[idx];
  p.x = x; p.y = y; p.vx = 0; p.vy = 0;
  return p;
}

export function applyShot(match, shot) {
  if (shot === 'start') {
    // Title over a pitch already set for kickoff.
    resetForKickoff(match, 'home');
    match.mode = 'title';
    return;
  }

  if (shot === 'play') {
    // Mid-match, 34 minutes in: Harbour lead 1–0, a pass travelling upfield.
    resetForKickoff(match, 'home');
    match.mode = 'playing';
    match.clock = (34 / 90) * 150;
    match.home.score = 1;
    match.events.push(`12'  GOAL — Harbour Lights (1–0)`);
    match.stats.homePasses = 14; match.stats.awayPasses = 11;
    match.stats.homeShots = 5; match.stats.awayShots = 3;
    const carrier = place(match, 'home', 3, 430, 300);
    place(match, 'home', 4, 640, 190);
    place(match, 'home', 2, 330, 430);
    place(match, 'home', 1, 300, 170);
    place(match, 'away', 3, 500, 330);
    place(match, 'away', 4, 610, 300);
    place(match, 'away', 1, 560, 420);
    place(match, 'away', 2, 420, 210);
    // The pass is in the air: ball loose, travelling to the forward.
    carrier.hasBall = false;
    match.ball.owner = null;
    match.ball.x = 470; match.ball.y = 280;
    match.ball.vx = 300; match.ball.vy = -70;
    match.ball.lastTouch = 'home';
    match.active = carrier;
    match.message = 'No. 9 slips it through to the winger…';
    match.messageTimer = 99;
    return;
  }

  if (shot === 'goal') {
    // The ball has just crossed the line: GOAL! banner, crowd on its feet.
    resetForKickoff(match, 'home');
    match.mode = 'goal';
    match.clock = (67 / 90) * 150;
    match.home.score = 2; match.away.score = 1;
    match.lastGoalTeam = 'home';
    match.goalBanner = 2.6;
    match.crowdExcitement = 1;
    match.events.push(`12'  GOAL — Harbour Lights (1–0)`);
    match.events.push(`58'  GOAL — Riverside Rovers (1–1)`);
    match.events.push(`67'  GOAL — Harbour Lights (2–1)`);
    match.stats.homeShots = 9; match.stats.awayShots = 6;
    const scorer = place(match, 'home', 4, pitchRight() - 90, PITCH.height / 2 - 10);
    scorer.face = 1;
    place(match, 'home', 3, pitchRight() - 210, PITCH.height / 2 + 60);
    place(match, 'away', 0, pitchRight() - 40, PITCH.height / 2 + 30); // beaten keeper
    match.away.players[0].dive = 1;
    place(match, 'away', 2, pitchRight() - 150, PITCH.height / 2 - 90);
    match.ball.owner = null;
    match.ball.x = pitchRight() + 8; match.ball.y = PITCH.height / 2 - 6;
    match.ball.vx = 120; match.ball.vy = 0;
    match.ball.lastTouch = 'home';
    return;
  }

  if (shot === 'fulltime') {
    // The whistle has gone: 2–1 to Harbour Lights, events listed.
    resetForKickoff(match, 'home');
    match.mode = 'fulltime';
    match.clock = 150;
    match.home.score = 2; match.away.score = 1;
    match.events.push(`12'  GOAL — Harbour Lights (1–0)`);
    match.events.push(`58'  GOAL — Riverside Rovers (1–1)`);
    match.events.push(`67'  GOAL — Harbour Lights (2–1)`);
    match.stats.homeShots = 11; match.stats.awayShots = 8;
    match.stats.homePasses = 46; match.stats.awayPasses = 39;
    match.crowdExcitement = 0.9;
    return;
  }

  // Unknown name: stay on the title screen.
  resetForKickoff(match, 'home');
  match.mode = 'title';
}
