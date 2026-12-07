// Harbour Lights — render.js: everything the eye sees, drawn on one canvas.
// The pitch, the goals, the crowd, the players, the ball and the scoreboard;
// the title and full-time screens are overlays on the same picture.

import { PITCH } from './config.js';
import { matchMinute, clockText, teamOf } from './state.js';
import { pitchLeft, pitchRight, pitchTop, pitchBottom, goalTop, goalBottom } from './physics.js';

const STRIPES = 8;

// A deterministic crowd: the same faces in the same seats every frame,
// so the stands read as a crowd and not as noise.
const CROWD = [];
for (let side = 0; side < 2; side++) {
  for (let i = 0; i < 150; i++) {
    CROWD.push({
      side,
      x: 14 + ((i * 67.3) % 932),
      y: side === 0 ? 8 + ((i * 13.7) % 26) : PITCH.height - 34 + ((i * 13.7) % 26),
      hue: (i * 47) % 360,
      phase: (i * 0.61) % (Math.PI * 2),
      lift: 2 + ((i * 7) % 5),
    });
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawCrowd(ctx, excitement, time) {
  for (const fan of CROWD) {
    const bounce = excitement > 0.25
      ? Math.abs(Math.sin(time * 9 + fan.phase)) * fan.lift * excitement * 3
      : Math.sin(time * 1.4 + fan.phase) * 0.8;
    ctx.fillStyle = `hsl(${fan.hue} 55% ${52 + (fan.x % 18)}%)`;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - bounce, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Stand boards behind the crowd.
  ctx.fillStyle = '#274b63';
  ctx.fillRect(0, 0, PITCH.width, 6);
  ctx.fillRect(0, PITCH.height - 6, PITCH.width, 6);
}

export function drawPitch(ctx) {
  const l = pitchLeft(), r = pitchRight(), t = pitchTop(), b = pitchBottom();
  // Mown stripes.
  for (let i = 0; i < STRIPES; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8f3e';
    ctx.fillRect(l + (i * (r - l)) / STRIPES, t, (r - l) / STRIPES + 1, b - t);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = PITCH.lineWidth;
  // Touchlines and halfway line.
  ctx.strokeRect(l, t, r - l, b - t);
  ctx.beginPath();
  ctx.moveTo(PITCH.width / 2, t);
  ctx.lineTo(PITCH.width / 2, b);
  ctx.stroke();
  // Centre circle and spot.
  ctx.beginPath();
  ctx.arc(PITCH.width / 2, PITCH.height / 2, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(PITCH.width / 2, PITCH.height / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes and penalty spots, both ends.
  for (const [gx, dir] of [[l, 1], [r, -1]]) {
    ctx.strokeRect(dir === 1 ? gx : gx - 132, PITCH.height / 2 - 108, 132, 216);
    ctx.strokeRect(dir === 1 ? gx : gx - 52, PITCH.height / 2 - 62, 52, 124);
    ctx.beginPath();
    ctx.arc(gx + dir * 92, PITCH.height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(gx + dir * 132, PITCH.height / 2, 26, dir === 1 ? -Math.PI / 3 : Math.PI * 2 / 3, dir === 1 ? Math.PI / 3 : Math.PI * 4 / 3);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy, a0, a1] of [
    [l, t, 0, Math.PI / 2], [r, t, Math.PI / 2, Math.PI],
    [r, b, Math.PI, Math.PI * 1.5], [l, b, Math.PI * 1.5, Math.PI * 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 14, a0, a1);
    ctx.stroke();
  }
}

export function drawGoals(ctx) {
  for (const [gx, dir] of [[pitchLeft(), -1], [pitchRight(), 1]]) {
    const x0 = gx + dir * 0; // goal line
    // Net: a pale mesh box behind the line.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(Math.min(x0, x0 + dir * PITCH.goalDepth), goalTop(), PITCH.goalDepth, goalBottom() - goalTop());
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let y = goalTop(); y <= goalBottom(); y += 12) {
      ctx.beginPath();
      ctx.moveTo(Math.min(x0, x0 + dir * PITCH.goalDepth), y);
      ctx.lineTo(Math.max(x0, x0 + dir * PITCH.goalDepth), y);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x0, goalTop());
    ctx.lineTo(x0 + dir * PITCH.goalDepth, goalTop());
    ctx.lineTo(x0 + dir * PITCH.goalDepth, goalBottom());
    ctx.lineTo(x0, goalBottom());
    ctx.stroke();
  }
}

function drawPlayer(ctx, player, team, isActive, time) {
  const bob = player.hasBall ? Math.sin(time * 6) * 1.5 : 0;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 12, 12, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Kit: shirt circle, shorts arc, number.
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(player.x, player.y + bob, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = isActive ? 3.5 : 2;
  ctx.strokeStyle = isActive ? '#ffd166' : team.trim;
  ctx.stroke();
  ctx.fillStyle = team.shorts;
  ctx.beginPath();
  ctx.arc(player.x, player.y + 8 + bob, 7, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y + bob);
  // Facing tick: a short nose showing which way the player runs.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(player.x + player.face * 12, player.y + bob);
  ctx.lineTo(player.x + player.face * 19, player.y + bob);
  ctx.stroke();
  // Keeper dive stretch.
  if (player.dive !== 0) {
    ctx.strokeStyle = team.shirt;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.lineTo(player.x, player.y + player.dive * 18);
    ctx.stroke();
  }
  // Stamina bar under the controlled player; a thin one under tired AI.
  if (isActive) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    roundRect(ctx, player.x - 16, player.y + 18, 32, 5, 2);
    ctx.fill();
    ctx.fillStyle = player.stamina > 30 ? '#7CFC9A' : '#ffcf3f';
    roundRect(ctx, player.x - 15, player.y + 19, 30 * (player.stamina / 100), 3, 1.5);
    ctx.fill();
    // Control ring, pulsing gently.
    ctx.strokeStyle = `rgba(255,209,102,${0.55 + 0.3 * Math.sin(time * 4)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(player.x, player.y + bob, 19, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function drawBall(ctx, ball, time) {
  const shadowY = ball.y + 10;
  const scale = 1 - Math.min(0.35, ball.z / 260);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x, shadowY, 8 * scale, 3.5 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - ball.z * 0.55;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, by, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // Patches that spin with the ball's travel, so it reads at speed.
  const spin = (ball.vx + ball.vy) * 0.004 + time * 0.4;
  ctx.fillStyle = '#222222';
  for (let i = 0; i < 3; i++) {
    const a = spin + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * 4.5, by + Math.sin(a) * 4.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  // Pass trail: a fading line behind a fast ball.
  if (Math.hypot(ball.vx, ball.vy) > 240) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ball.x, by);
    ctx.lineTo(ball.x - ball.vx * 0.07, by - ball.vy * 0.07);
    ctx.stroke();
  }
}

export function drawScoreboard(ctx, match) {
  const w = 430, h = 52, x = (PITCH.width - w) / 2, y = 8;
  ctx.fillStyle = 'rgba(8,24,32,0.88)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(match.home.short, x + 118, y + 19);
  ctx.textAlign = 'left';
  ctx.fillText(match.away.short, x + w - 118, y + 19);
  // Kit dots beside the names.
  ctx.fillStyle = match.home.shirt;
  ctx.beginPath(); ctx.arc(x + 132, y + 19, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = match.away.shirt;
  ctx.beginPath(); ctx.arc(x + w - 132, y + 19, 7, 0, Math.PI * 2); ctx.fill();
  // Score, big in the middle.
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(`${match.home.score} – ${match.away.score}`, PITCH.width / 2, y + 20);
  // Clock and minute, under the score.
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#cfe8ef';
  ctx.fillText(`${clockText(match)}   •   ${matchMinute(match) < 45 ? '1st half' : '2nd half'}`, PITCH.width / 2, y + 42);
}

function drawBanner(ctx, title, sub) {
  ctx.fillStyle = 'rgba(8,24,32,0.72)';
  ctx.fillRect(0, PITCH.height / 2 - 74, PITCH.width, 148);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText(title, PITCH.width / 2, PITCH.height / 2 - 22);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(sub, PITCH.width / 2, PITCH.height / 2 + 34);
}

export function drawTitle(ctx, time) {
  ctx.fillStyle = 'rgba(6,20,28,0.62)';
  ctx.fillRect(0, 0, PITCH.width, PITCH.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText('HARBOUR LIGHTS', PITCH.width / 2, 168);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('Street Cup Final', PITCH.width / 2, 214);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = '#cfe8ef';
  ctx.fillText('Harbour Lights  vs  Riverside Rovers  •  5-a-side  •  90 minutes in 150 seconds', PITCH.width / 2, 258);
  ctx.fillText('WASD / arrows — move      J — pass      K — shoot      Shift — sprint      Q — switch player', PITCH.width / 2, 296);
  ctx.fillText('Click — pass toward the cursor      Click inside the goal — shoot at it', PITCH.width / 2, 324);
  const pulse = 0.65 + 0.35 * Math.sin(time * 4);
  ctx.fillStyle = `rgba(255,209,102,${pulse})`;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to kick off', PITCH.width / 2, 392);
  ctx.fillStyle = '#9fc3cf';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('First to the final whistle wins. A draw goes to the team with more shots on target.', PITCH.width / 2, 436);
}

export function drawFullTime(ctx, match) {
  ctx.fillStyle = 'rgba(6,20,28,0.66)';
  ctx.fillRect(0, 0, PITCH.width, PITCH.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const homeWon = match.home.score > match.away.score;
  const draw = match.home.score === match.away.score;
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillText('FULL TIME', PITCH.width / 2, 150);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(`${match.home.name}  ${match.home.score} – ${match.away.score}  ${match.away.name}`, PITCH.width / 2, 216);
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillStyle = '#cfe8ef';
  const result = draw
    ? 'A draw — honours shared at the Street Cup.'
    : `${homeWon ? match.home.name : match.away.name} lift the Street Cup!`;
  ctx.fillText(result, PITCH.width / 2, 262);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText(`Shots: ${match.stats.homeShots} – ${match.stats.awayShots}      Passes: ${match.stats.homePasses} – ${match.stats.awayPasses}`, PITCH.width / 2, 306);
  // The match events, latest first.
  ctx.font = '16px system-ui, sans-serif';
  match.events.slice(-4).reverse().forEach((line, i) => {
    ctx.fillText(line, PITCH.width / 2, 348 + i * 26);
  });
  const pulse = 0.65 + 0.35 * Math.sin(performance.now() / 280);
  ctx.fillStyle = `rgba(255,209,102,${pulse})`;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Press R to play again', PITCH.width / 2, 486);
}

export function drawWorld(ctx, match, time) {
  ctx.clearRect(0, 0, PITCH.width, PITCH.height);
  ctx.fillStyle = '#123f2a';
  ctx.fillRect(0, 0, PITCH.width, PITCH.height);
  drawCrowd(ctx, match.crowdExcitement, time);
  drawPitch(ctx);
  drawGoals(ctx);
  const active = match.active;
  for (const p of match.home.players) drawPlayer(ctx, p, match.home, p === active, time);
  for (const p of match.away.players) drawPlayer(ctx, p, match.away, false, time);
  drawBall(ctx, match.ball, time);
  drawScoreboard(ctx, match);
  if (match.mode === 'goal' && match.goalBanner > 0) {
    const team = teamOf(match, match.lastGoalTeam);
    drawBanner(ctx, 'GOAL!', `${team.name} score — ${match.home.score}–${match.away.score}`);
  }
  if (match.messageTimer > 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText(match.message, PITCH.width / 2, PITCH.height - 66);
  }
  if (match.mode === 'title') drawTitle(ctx, time);
  if (match.mode === 'fulltime') drawFullTime(ctx, match);
}
