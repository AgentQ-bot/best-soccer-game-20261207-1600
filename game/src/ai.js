// Harbour Lights — ai.js: the other nine players.
// The away team presses, passes and shoots; the home team's off-ball
// players make runs; both keepers guard their goal line and dive at shots.

import { PITCH, PLAYER, AI } from './config.js';
import { teamOf, opponentsOf, allPlayers } from './state.js';
import { choosePassTarget, kickBall, trapBall, stealBall, pitchLeft, pitchRight, pitchTop, pitchBottom, goalTop, goalBottom } from './physics.js';

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function dist(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); }

/** The goal a team attacks: home attacks the right-hand goal. */
export function attackGoalX(match, teamKey) {
  return teamKey === 'home' ? pitchRight() : pitchLeft();
}

/** The goal a team defends. */
export function defendGoalX(match, teamKey) {
  return teamKey === 'home' ? pitchLeft() : pitchRight();
}

/** Steer a player toward a point at a fraction of top speed. */
export function steerToward(player, tx, ty, dt, speedFraction = 1, sprint = false) {
  const dx = tx - player.x, dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) { player.vx *= 0.8; player.vy *= 0.8; return; }
  const top = (sprint ? PLAYER.sprintSpeed : PLAYER.baseSpeed) * speedFraction;
  const wantX = (dx / d) * top, wantY = (dy / d) * top;
  player.vx += clamp(wantX - player.vx, -PLAYER.accel * dt, PLAYER.accel * dt);
  player.vy += clamp(wantY - player.vy, -PLAYER.accel * dt, PLAYER.accel * dt);
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  if (Math.abs(player.vx) > 8) player.face = player.vx > 0 ? 1 : -1;
  player.sprinting = sprint;
}

/** Drain or recover stamina for a sprinting / resting player. */
export function updateStamina(player, dt) {
  if (player.sprinting && Math.hypot(player.vx, player.vy) > 60) {
    player.stamina = Math.max(0, player.stamina - PLAYER.sprintDrain * dt);
  } else {
    player.stamina = Math.min(100, player.stamina + PLAYER.staminaRegen * dt);
  }
  if (player.stamina <= 0) player.sprinting = false;
}

/** Effective top speed: tired legs are slower. */
export function speedFactor(player) {
  return 0.72 + 0.28 * (player.stamina / 100);
}

/** Keeper positioning: shuffle along the line between the posts, biased
 *  toward the ball, and dive when a fast ball heads for the goal. */
export function updateKeeper(match, keeper, dt) {
  const gx = defendGoalX(match, keeper.team);
  const ball = match.ball;
  // A keeper who collects the ball distributes it upfield, like a real one.
  if (ball.owner === keeper) {
    keeper.aiTimer -= dt;
    if (keeper.aiTimer <= 0) {
      keeper.aiTimer = 1;
      const mate = choosePassTarget(match, keeper, attackGoalX(match, keeper.team), PITCH.height / 2);
      if (mate) kickBall(match, keeper, mate.x, mate.y, PLAYER.kickPower * 0.9, 0, mate);
      else kickBall(match, keeper, attackGoalX(match, keeper.team), PITCH.height / 2, PLAYER.kickPower * 0.8);
    }
    return;
  }
  const ballComing = ball.owner === null && Math.hypot(ball.vx, ball.vy) > 260;
  const towardGoal = ballComing &&
    ((keeper.team === 'home' && ball.vx < -80) || (keeper.team === 'away' && ball.vx > 80));
  const anchorX = keeper.team === 'home' ? gx + 16 : gx - 16;
  if (towardGoal && Math.abs(ball.x - gx) < 210) {
    // A shot is coming: commit to a dive line, with a little error, and
    // lunge for it — a well-placed shot beats the keeper.
    if (keeper.diveY === null) {
      keeper.diveY = clamp(ball.y + (Math.random() - 0.5) * 56, goalTop() + 14, goalBottom() - 14);
    }
    keeper.dive = keeper.diveY > keeper.y ? 1 : -1;
    keeper.x = anchorX;
    keeper.y += keeper.dive * 150 * dt;
    keeper.y = clamp(keeper.y, goalTop() + 8, goalBottom() - 8);
    if (ball.z < 36 && dist(keeper.x, keeper.y, ball.x, ball.y) < PLAYER.radius + 22) {
      // Saved! Parry the ball away from goal, back into play.
      const dir = keeper.team === 'home' ? 1 : -1;
      ball.vx = dir * 380; ball.vy = (Math.random() - 0.5) * 320; ball.vz = 120;
      ball.target = null;
      ball.lastTouch = keeper.team;
      keeper.dive = 0;
      keeper.diveY = null;
    }
  } else {
    // No immediate threat: shuffle along the line, tracking the ball.
    const targetY = clamp(ball.y, goalTop() + 14, goalBottom() - 14);
    steerToward(keeper, anchorX, targetY, dt, 0.85);
    keeper.x = anchorX;
    keeper.dive *= Math.max(0, 1 - dt * 4);
    keeper.diveY = null;
  }
}

/** One AI-controlled outfield player, called every frame while playing. */
export function updateAiPlayer(match, player, dt) {
  const ball = match.ball;
  const team = teamOf(match, player.team);
  const foes = opponentsOf(match, player.team);
  const carrier = ball.owner;
  const myTeamHasBall = carrier && carrier.team === player.team;
  const iHaveBall = carrier === player;
  player.aiTimer -= dt;

  if (iHaveBall) {
    // With the ball: dribble upfield, pass sideways when pressed, shoot in range.
    const goalX = attackGoalX(match, player.team);
    const goalY = PITCH.height / 2;
    const goalDist = dist(player.x, player.y, goalX, goalY);
    const nearestFoe = foes.players.reduce((best, f) =>
      dist(player.x, player.y, f.x, f.y) < dist(player.x, player.y, best.x, best.y) ? f : best, foes.players[0]);
    const pressed = dist(player.x, player.y, nearestFoe.x, nearestFoe.y) < 60;
    if (player.aiTimer <= 0) {
      player.aiTimer = AI.decideEvery;
      if (goalDist < 230 && Math.random() < 0.5) {
        const aimY = goalY + (Math.random() - 0.5) * (goalBottom() - goalTop()) * 0.8;
        kickBall(match, player, goalX, aimY, PLAYER.shotPower, 160 + Math.random() * 120);
        match.stats[player.team === 'home' ? 'homeShots' : 'awayShots']++;
        return;
      }
      if (pressed && Math.random() < AI.passChance) {
        const mate = choosePassTarget(match, player, goalX, goalY);
        if (mate) {
          kickBall(match, player, mate.x, mate.y, PLAYER.kickPower, 0, mate);
          match.stats[player.team === 'home' ? 'homePasses' : 'awayPasses']++;
          return;
        }
      }
    }
    // Dribble toward goal, veering away from the nearest opponent.
    const awayX = player.x - nearestFoe.x, awayY = player.y - nearestFoe.y;
    const tx = goalX + awayX * 0.4;
    const ty = clamp(goalY + (player.y - goalY) * 0.6 + awayY * 0.4, pitchTop() + 20, pitchBottom() - 20);
    steerToward(player, tx, ty, dt, 0.9 * speedFactor(player));
    return;
  }

  if (myTeamHasBall) {
    // Off the ball, same team: make a run — push upfield into space.
    const goalX = attackGoalX(match, player.team);
    const lane = player.role === 'DF' ? 0.35 : 0.75;
    const tx = PITCH.width / 2 + (goalX - PITCH.width / 2) * lane;
    const ty = clamp(player.homeY + (carrier.y - PITCH.height / 2) * 0.3,
      pitchTop() + 24, pitchBottom() - 24);
    steerToward(player, tx, ty, dt, AI.supportRunSpeed * speedFactor(player));
    return;
  }

  // Defending: the closest outfielder presses the carrier, the rest goal-side.
  const carrierPos = carrier ? { x: carrier.x, y: carrier.y } : { x: ball.x, y: ball.y };
  const outfield = team.players.filter((p) => p.role !== 'GK');
  const closest = outfield.reduce((best, p) =>
    dist(p.x, p.y, carrierPos.x, carrierPos.y) < dist(best.x, best.y, carrierPos.x, carrierPos.y) ? p : best, outfield[0]);
  if (player === closest && dist(player.x, player.y, carrierPos.x, carrierPos.y) < 320) {
    steerToward(player, carrierPos.x, carrierPos.y, dt, 1.05 * speedFactor(player), true);
    // A press that reaches the carrier wins the ball back.
    if (carrier && stealBall(match, player)) {
      player.flash = 0.4;
    }
    return;
  }
  // Goal-side shape: between the ball and our own goal, near our anchor.
  const gx = defendGoalX(match, player.team);
  const tx = player.homeX * 0.55 + carrierPos.x * 0.45;
  const ty = clamp(player.homeY * 0.6 + carrierPos.y * 0.4, pitchTop() + 20, pitchBottom() - 20);
  steerToward(player, tx, ty, dt, 0.8 * speedFactor(player));
}

/** Any loose ball near a player is trapped; called after physics each frame. */
export function trapLooseBalls(match) {
  for (const p of allPlayers(match)) {
    if (!match.ball.owner && trapBall(match, p)) break;
  }
}
