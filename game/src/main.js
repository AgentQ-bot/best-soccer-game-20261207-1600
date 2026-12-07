// Harbour Lights — main.js: the game loop.
// Owns the frame: reads input intents, moves the controlled player, lets
// the AI move the other nine, steps the physics, and runs the clock from
// kickoff to the final whistle.

import { PITCH, PLAYER, MATCH } from './config.js';
import { makeMatch, resetForKickoff, matchMinute, teamOf, opponentsOf, allPlayers } from './state.js';
import { makeInput } from './input.js';
import { stepBall, trapBall, choosePassTarget, kickBall, clampPlayerToPitch, separatePlayers, restartSpot, pitchLeft, pitchRight, pitchTop, pitchBottom, goalTop, goalBottom } from './physics.js';
import { updateAiPlayer, updateKeeper, updateStamina, speedFactor, steerToward, attackGoalX } from './ai.js';
import { drawWorld } from './render.js';
import { sounds } from './audio.js';

const canvas = document.getElementById('pitch');
const ctx = canvas.getContext('2d');

const match = makeMatch();
const input = makeInput(canvas);
window.__harbourLights = match; // play-test hook: the test driver reads state here

let lastTime = performance.now();
let time = 0;

function flashMessage(text, seconds = 2.2) {
  match.message = text;
  match.messageTimer = seconds;
}

function nearestTeammateToBall(team, except = null) {
  let best = null, bestD = Infinity;
  for (const p of team.players) {
    if (p === except || p.role === 'GK') continue;
    const d = Math.hypot(p.x - match.ball.x, p.y - match.ball.y);
    if (d < bestD) { best = p; bestD = d; }
  }
  return best;
}

/** Auto-switch control to the home player best placed to play the ball:
 *  the carrier when we have it, the nearest defender when they have it,
 *  the nearest outfielder when it is loose. */
function autoSwitch() {
  if (match.ball.owner && match.ball.owner.team === 'home') {
    match.active = match.ball.owner;
    return;
  }
  const next = nearestTeammateToBall(match.home);
  if (next && next !== match.active) match.active = next;
}

function doPass() {
  const carrier = match.ball.owner;
  if (!carrier || carrier.team !== 'home') return;
  const edges = input._lastEdges;
  let tx, ty;
  if (edges && edges.click) { tx = edges.clickX; ty = edges.clickY; }
  else { tx = carrier.x + carrier.face * 200; ty = carrier.y; }
  const target = choosePassTarget(match, carrier, tx, ty);
  if (!target) {
    // No teammate in that direction: knock it forward into space.
    kickBall(match, carrier, tx, ty, PLAYER.kickPower * 0.8);
  } else {
    kickBall(match, carrier, target.x, target.y, PLAYER.kickPower, 0, target);
    match.stats.homePasses++;
  }
  sounds.pass();
}

function doShoot(aimX, aimY) {
  const carrier = match.ball.owner;
  if (!carrier || carrier.team !== 'home') return;
  const goalX = pitchRight();
  const gx = aimX !== undefined ? aimX : goalX;
  const gy = aimY !== undefined ? aimY : PITCH.height / 2 + (Math.random() - 0.5) * 90;
  kickBall(match, carrier, gx, gy, PLAYER.shotPower, 170 + Math.random() * 130);
  match.stats.homeShots++;
  sounds.kick();
}

/** A goal has been scored: banner, cheer, log it, then kick off again. */
function onGoal(scoringTeam) {
  const team = teamOf(match, scoringTeam);
  team.score++;
  match.lastGoalTeam = scoringTeam;
  match.scorer = team.name;
  match.goalBanner = MATCH.goalFreezeSeconds;
  match.mode = 'goal';
  match.crowdExcitement = 1;
  match.events.push(`${matchMinute(match)}'  GOAL — ${team.name} (${match.home.score}–${match.away.score})`);
  sounds.goalCheer();
  sounds.whistle(1);
}

function onRestart(kind, teamKey) {
  // kind: throw | corner | goalkick — ball placed, nearest player takes it.
  const spot = restartSpot(kind, teamKey);
  match.ball.x = spot.x; match.ball.y = spot.y;
  match.ball.vx = 0; match.ball.vy = 0; match.ball.vz = 0; match.ball.z = 0;
  match.ball.owner = null;
  const taker = nearestTeammateToBall(teamOf(match, teamKey)) ||
    teamOf(match, teamKey).players[3];
  taker.x = spot.x + (teamKey === 'home' ? -20 : 20);
  taker.y = spot.y;
  trapBall(match, taker);
  if (match.ball.owner !== taker) {
    match.ball.owner = taker; taker.hasBall = true;
  }
  const label = kind === 'throw' ? 'Throw-in' : kind === 'corner' ? 'Corner' : 'Goal kick';
  flashMessage(`${label} — ${teamOf(match, teamKey).name}`);
}

function handleBallEvent(event) {
  if (event === 'goal-home') onGoal('home');
  else if (event === 'goal-away') onGoal('away');
  else if (event === 'throw-home') onRestart('throw', 'home');
  else if (event === 'throw-away') onRestart('throw', 'away');
  else if (event === 'goalkick-home') onRestart('goalkick', 'home');
  else if (event === 'goalkick-away') onRestart('goalkick', 'away');
  else if (event === 'corner-home') onRestart('corner', 'home');
  else if (event === 'corner-away') onRestart('corner', 'away');
}

function endMatch() {
  match.mode = 'fulltime';
  match.crowdExcitement = match.home.score > match.away.score ? 1 : 0.4;
  sounds.whistle(3);
}

function startMatch() {
  sounds.unlock();
  resetForKickoff(match, 'home');
  match.mode = 'playing';
  match.clock = 0;
  match.events.length = 0;
  match.home.score = 0; match.away.score = 0;
  match.stats = { homeShots: 0, awayShots: 0, homePasses: 0, awayPasses: 0 };
  flashMessage('Kickoff — Harbour Lights to get us going');
  sounds.whistle(1);
}

function moveControlledPlayer(dt) {
  const p = match.active;
  if (!p || p.role === 'GK') return;
  const wantSprint = input.sprint && p.stamina > PLAYER.staminaMinSprint;
  const top = (wantSprint ? PLAYER.sprintSpeed : PLAYER.baseSpeed) * speedFactor(p);
  const wantX = input.moveX * top, wantY = input.moveY * top;
  p.vx += Math.max(-PLAYER.accel * dt, Math.min(PLAYER.accel * dt, wantX - p.vx));
  p.vy += Math.max(-PLAYER.accel * dt, Math.min(PLAYER.accel * dt, wantY - p.vy));
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  if (Math.abs(p.vx) > 8) p.face = p.vx > 0 ? 1 : -1;
  p.sprinting = wantSprint && Math.hypot(p.vx, p.vy) > 60;
  updateStamina(p, dt);
  clampPlayerToPitch(p);
}

/** Mouse click: pass toward the cursor, or shoot if the click is in the goal. */
function handleClick(edges) {
  if (!edges.click || match.mode !== 'playing') return;
  const carrier = match.ball.owner;
  if (!carrier || carrier.team !== 'home') return;
  const inGoal = edges.clickX > pitchRight() - 40 && edges.clickY > goalTop() && edges.clickY < goalBottom();
  if (inGoal) doShoot(edges.clickX, edges.clickY);
  else doPass();
}

function step(dt) {
  const edges = input.consumeEdges();
  input._lastEdges = edges;

  if (match.mode === 'title') {
    if (edges.start || edges.click) startMatch();
    return;
  }
  if (match.mode === 'fulltime') {
    if (edges.restart || edges.click) {
      match.mode = 'title';
      resetForKickoff(match, 'home');
    }
    return;
  }

  // Goal celebration: freeze play, then kick off to the conceding team.
  if (match.mode === 'goal') {
    match.goalBanner -= dt;
    if (match.goalBanner <= 0) {
      resetForKickoff(match, match.lastGoalTeam === 'home' ? 'away' : 'home');
      match.mode = 'playing';
    }
    return;
  }

  // Playing.
  match.clock += dt;
  if (match.protectTimer > 0) match.protectTimer -= dt;
  if (match.clock >= MATCH.durationSeconds) { endMatch(); return; }
  match.crowdExcitement = Math.max(0, match.crowdExcitement - dt * 0.12);
  if (match.messageTimer > 0) match.messageTimer -= dt;

  if (edges.switchPlayer) {
    const next = nearestTeammateToBall(match.home, match.active);
    if (next) match.active = next;
  }
  match.switchTimer -= dt;
  if (match.switchTimer <= 0) { autoSwitch(); match.switchTimer = PLAYER.switchCooldown; }

  if (edges.pass) doPass();
  if (edges.shoot) doShoot();
  handleClick(edges);

  moveControlledPlayer(dt);

  // The other nine players think.
  for (const p of allPlayers(match)) {
    if (p === match.active) continue;
    if (p.role === 'GK') updateKeeper(match, p, dt);
    else updateAiPlayer(match, p, dt);
    updateStamina(p, dt);
    clampPlayerToPitch(p);
  }

  const event = stepBall(match, dt);
  if (event) handleBallEvent(event);
  // A loose ball is trapped by whoever reaches it first.
  if (!match.ball.owner) {
    for (const p of allPlayers(match)) {
      if (trapBall(match, p)) {
        // The keeper never becomes the controlled player: they distribute.
        if (p.team === 'home' && p.role !== 'GK') match.active = p;
        break;
      }
    }
  }
  separatePlayers(match);
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  time += dt;
  step(dt);
  drawWorld(ctx, match, time);
  requestAnimationFrame(frame);
}

// Staged states for the maker's screenshots (?shot=start|play|goal|fulltime).
// They are the same states a player reaches by playing, frozen mid-moment.
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  import('./shots.js').then(({ applyShot }) => {
    applyShot(match, shot);
    drawWorld(ctx, match, 1.2);
  });
}
requestAnimationFrame(frame);
