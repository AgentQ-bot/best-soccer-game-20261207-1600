// Harbour Lights — physics.js: the ball, the goals, the restarts.
// Pure movement and collision: given a match and a time step it advances
// the ball, decides goals and throw-ins, and reports what happened.

import { PITCH, BALL, PLAYER } from './config.js';
import { teamOf, opponentsOf } from './state.js';

export function pitchLeft() { return PITCH.margin; }
export function pitchRight() { return PITCH.width - PITCH.margin; }
export function pitchTop() { return PITCH.margin; }
export function pitchBottom() { return PITCH.height - PITCH.margin; }
export function goalTop() { return PITCH.height / 2 - PITCH.goalWidth / 2; }
export function goalBottom() { return PITCH.height / 2 + PITCH.goalWidth / 2; }

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

/** A pass from `from` toward (`tx`,`ty`): pick the best teammate in that cone. */
export function choosePassTarget(match, from, tx, ty) {
  const team = teamOf(match, from.team);
  const dx = tx - from.x, dy = ty - from.y;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist, uy = dy / dist;
  let best = null, bestScore = -Infinity;
  for (const mate of team.players) {
    if (mate === from || mate.role === 'GK') continue;
    const mx = mate.x - from.x, my = mate.y - from.y;
    const d = Math.hypot(mx, my);
    if (d < 30) continue;
    const align = (mx * ux + my * uy) / (d || 1); // 1 = straight at them
    const score = align * 2 - d / 400;
    if (align > 0.25 && score > bestScore) { best = mate; bestScore = score; }
  }
  return best;
}

/** Send the ball from a player toward a point, with the given power.
 *  `target` names the intended receiver of a pass: only they can trap a
 *  ball still travelling fast; a shot has no target and nobody traps it
 *  cleanly at full speed. */
export function kickBall(match, from, tx, ty, power, lift = 0, target = null) {
  const ball = match.ball;
  const dx = tx - from.x, dy = ty - from.y;
  const dist = Math.hypot(dx, dy) || 1;
  ball.owner = null;
  from.hasBall = false;
  ball.x = from.x + (dx / dist) * (PLAYER.radius + BALL.radius + 2);
  ball.y = from.y + (dy / dist) * (PLAYER.radius + BALL.radius + 2);
  ball.vx = (dx / dist) * power;
  ball.vy = (dy / dist) * power;
  ball.vz = lift;
  ball.z = 0;
  ball.lastTouch = from.team;
  ball.looseTimer = 0;
  ball.target = target;
}

/** A tackle: `taker` wins an owned ball off its carrier at close range. */
export function stealBall(match, taker) {
  const ball = match.ball;
  const carrier = ball.owner;
  if (!carrier || carrier === taker) return false;
  if (match.protectTimer > 0) return false; // no tackles just after a kickoff
  const d = Math.hypot(ball.x - taker.x, ball.y - taker.y);
  if (d > PLAYER.trapRadius + 6) return false;
  carrier.hasBall = false;
  ball.owner = taker;
  taker.hasBall = true;
  ball.vx = 0; ball.vy = 0; ball.vz = 0; ball.z = 0;
  ball.lastTouch = taker.team;
  return true;
}

/** A player takes clean possession of a loose ball. A ball still flying
 *  fast can only be taken by the pass's intended receiver; everyone else
 *  waits for it to slow down. */
export function trapBall(match, player) {
  const ball = match.ball;
  if (ball.owner) return false;
  if (ball.z > 30) return false; // a rising shot cannot be trapped
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 300 && ball.target !== player) return false;
  const d = Math.hypot(ball.x - player.x, ball.y - player.y);
  if (d > PLAYER.trapRadius) return false;
  ball.owner = player;
  player.hasBall = true;
  ball.vx = 0; ball.vy = 0; ball.vz = 0; ball.z = 0;
  ball.target = null;
  ball.lastTouch = player.team;
  return true;
}

/**
 * Advance the ball one step. Returns 'goal-home' | 'goal-away' |
 * 'throw-home' | 'throw-away' | 'goalkick-home' | 'goalkick-away' |
 * 'corner-home' | 'corner-away' | null.
 */
export function stepBall(match, dt) {
  const ball = match.ball;
  if (ball.owner) {
    // Dribbled ball: glued a touch ahead of the carrier, in facing direction.
    const o = ball.owner;
    ball.x = o.x + o.face * (PLAYER.radius + 4);
    ball.y = o.y;
    ball.vx = 0; ball.vy = 0;
    return null;
  }
  ball.looseTimer += dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  // Height: a lifted ball rises and falls back to the turf.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= BALL.zGravity * dt;
    if (ball.z <= 0) { ball.z = 0; ball.vz = 0; }
  }
  const drag = Math.pow(BALL.friction, dt * 2);
  ball.vx *= drag; ball.vy *= drag;
  if (Math.hypot(ball.vx, ball.vy) < BALL.stopSpeed) { ball.vx = 0; ball.vy = 0; }

  const inMouth = ball.y > goalTop() && ball.y < goalBottom();
  // Goal line crossings, inside the mouth: a goal.
  if (ball.x < pitchLeft() && inMouth && ball.z < 46) return 'goal-away';
  if (ball.x > pitchRight() && inMouth && ball.z < 46) return 'goal-home';
  // Past the goal line outside the mouth: goal kick or corner.
  if (ball.x < pitchLeft()) {
    return ball.lastTouch === 'away' ? 'goalkick-home' : 'corner-away';
  }
  if (ball.x > pitchRight()) {
    return ball.lastTouch === 'home' ? 'goalkick-away' : 'corner-home';
  }
  // Touchlines: throw-in to the team that did not touch it last.
  if (ball.y < pitchTop() || ball.y > pitchBottom()) {
    ball.y = clamp(ball.y, pitchTop() + 4, pitchBottom() - 4);
    ball.vx = 0; ball.vy = 0;
    return ball.lastTouch === 'home' ? 'throw-away' : 'throw-home';
  }
  // The posts and the net frame: the ball bounces off the goal frame.
  if (ball.x < pitchLeft() - 2 && !inMouth) {
    ball.x = pitchLeft() - 2; ball.vx = Math.abs(ball.vx) * 0.5;
  }
  if (ball.x > pitchRight() + 2 && !inMouth) {
    ball.x = pitchRight() + 2; ball.vx = -Math.abs(ball.vx) * 0.5;
  }
  return null;
}

/** Keep outfield players inside the pitch (keepers stay near their goal). */
export function clampPlayerToPitch(player) {
  player.x = clamp(player.x, pitchLeft() - 8, pitchRight() + 8);
  player.y = clamp(player.y, pitchTop() - 8, pitchBottom() + 8);
}

/** Soft separation so players do not stand inside each other. */
export function separatePlayers(match) {
  const ps = [...match.home.players, ...match.away.players];
  for (let i = 0; i < ps.length; i++) {
    for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i], b = ps[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER.radius * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const ux = dx / d, uy = dy / d;
        a.x -= ux * push; a.y -= uy * push;
        b.x += ux * push; b.y += uy * push;
      }
    }
  }
}

/** Where a restart puts the ball: throw-in, corner, goal kick. */
export function restartSpot(kind, teamKey) {
  const left = pitchLeft(), right = pitchRight();
  const top = pitchTop(), bottom = pitchBottom();
  if (kind === 'throw') {
    return { x: teamKey === 'home' ? left + 60 : right - 60, y: top + 90 };
  }
  if (kind === 'corner') {
    const x = teamKey === 'home' ? right - 14 : left + 14;
    return { x, y: teamKey === 'home' ? top + 14 : bottom - 14 };
  }
  // goal kick: just outside the six-yard box
  return { x: teamKey === 'home' ? left + 110 : right - 110, y: PITCH.height / 2 };
}
