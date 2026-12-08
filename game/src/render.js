// Everything the eye sees: the striped pitch and its chalk lines, the two goals
// with nets, the players in their kits, the ball and its shadow, the scoreboard
// bar, the goal banner and the title / pause / full-time screens. Canvas only,
// no images: every mark is drawn.

import { FONT, GOAL_HOLD, MATCH_SECONDS, PALETTE, PITCH, PLAYER, TEAMS, VIEW } from './config.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_TITLE, bestPlayer } from './match.js';
import { goalMouthCentre } from './pitch.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    canvas.style.width = `${window.innerWidth}px`;
    canvas.style.height = `${window.innerHeight}px`;
    const scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
    ctx.setTransform(scale, 0, 0, scale, (canvas.width - VIEW.width * scale) / 2, (canvas.height - VIEW.height * scale) / 2);
  }
  window.addEventListener('resize', resize);
  resize();

  function drawPitch() {
    const { x, y, width, height } = PITCH;
    ctx.fillStyle = '#1d2b1f';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Mow stripes.
    const stripes = 12;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.pitchA : PALETTE.pitchB;
      ctx.fillRect(x + (width / stripes) * i, y, width / stripes + 1, height);
    }
    // Surround.
    ctx.strokeStyle = PALETTE.pitchEdge;
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, width, height);
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 2.5;
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(x + width / 2, y);
    ctx.lineTo(x + width / 2, y + height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + width / 2, y + height / 2, 72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(x + width / 2, y + height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and six-yard boxes, both ends.
    for (const side of [0, 1]) {
      const gx = side === 0 ? x : x + width;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(side === 0 ? x : x + width - 168, y + 108, 168, height - 216);
      ctx.strokeRect(side === 0 ? x : x + width - 84, y + 178, 84, height - 356);
      // Penalty spot.
      ctx.beginPath();
      ctx.arc(gx + dir * 118, y + height / 2, 4, 0, Math.PI * 2);
      ctx.fill();
      // Corner arcs.
      ctx.beginPath();
      ctx.arc(gx, side === 0 ? y : y, 14, side === 0 ? 0 : Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(gx, y + height, 14, side === 0 ? -Math.PI / 2 : Math.PI, side === 0 ? 0 : Math.PI * 1.5);
      ctx.stroke();
    }
    drawGoal('left');
    drawGoal('right');
  }

  function drawGoal(side) {
    const mouth = goalMouthCentre(side);
    const gx = mouth.x;
    const top = mouth.y - PITCH.goalHalf;
    const bottom = mouth.y + PITCH.goalHalf;
    const dir = side === 'left' ? -1 : 1;
    // Net: a hatched box behind the line.
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(Math.min(gx, gx + dir * PITCH.goalDepth), top, PITCH.goalDepth, PITCH.goalHalf * 2);
    ctx.strokeStyle = PALETTE.net;
    ctx.lineWidth = 1;
    for (let i = 0; i <= 6; i += 1) {
      const yy = top + ((bottom - top) / 6) * i;
      ctx.beginPath();
      ctx.moveTo(gx, yy);
      ctx.lineTo(gx + dir * PITCH.goalDepth, yy);
      ctx.stroke();
    }
    for (let i = 0; i <= 3; i += 1) {
      const xx = gx + dir * ((PITCH.goalDepth / 3) * i);
      ctx.beginPath();
      ctx.moveTo(xx, top);
      ctx.lineTo(xx, bottom);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = PALETTE.post;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(gx, top);
    ctx.lineTo(gx, bottom);
    ctx.stroke();
    ctx.fillStyle = PALETTE.post;
    ctx.beginPath();
    ctx.arc(gx, top, 5, 0, Math.PI * 2);
    ctx.arc(gx, bottom, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlayers(state, screen) {
    const controlled = state.controlled;
    for (const player of state.players) {
      const team = TEAMS[player.team];
      // Shadow.
      ctx.fillStyle = PALETTE.shadow;
      ctx.beginPath();
      ctx.ellipse(player.x + 3, player.y + 13, 15, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      // Controlled-player ring.
      if (player === controlled && state.phase !== PHASE_FULLTIME) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(player.x, player.y, PLAYER.radius + 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold 11px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText('YOU', player.x, player.y - PLAYER.radius - 12);
      }
      // Body: kit circle with a dark rim and a facing tick.
      ctx.fillStyle = team.kit;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = team.kitDark;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.strokeStyle = team.trim;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(player.x, player.y);
      ctx.lineTo(player.x + Math.cos(player.facing) * (PLAYER.radius - 2), player.y + Math.sin(player.facing) * (PLAYER.radius - 2));
      ctx.stroke();
      // Shirt number.
      ctx.fillStyle = player.team === 'home' ? '#3a2503' : '#032b26';
      ctx.font = `bold 14px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(player.number), player.x, player.y + 0.5);
      ctx.textBaseline = 'alphabetic';
    }
  }

  function drawBall(state) {
    const ball = state.ball;
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(ball.x + 4, ball.y + 9, 10, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Spin mark, so the ball reads at speed.
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(ball.spin) * 4, ball.y + Math.sin(ball.spin) * 4, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawHud(state, screen) {
    const bar = { x: 64, y: 18, w: 1152, h: 72 };
    ctx.fillStyle = PALETTE.hudPanel;
    roundRect(bar.x, bar.y, bar.w, bar.h, 12);
    ctx.fill();
    ctx.textBaseline = 'middle';
    // Home side.
    ctx.fillStyle = TEAMS.home.kit;
    ctx.beginPath();
    ctx.arc(bar.x + 44, bar.y + 36, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 24px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('RIVERSIDE STRIKERS', bar.x + 70, bar.y + 37);
    // Score, big in the middle.
    ctx.font = `bold 44px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`${state.score[0]}  –  ${state.score[1]}`, VIEW.width / 2, bar.y + 38);
    // Away side.
    ctx.fillStyle = TEAMS.away.kit;
    ctx.beginPath();
    ctx.arc(bar.x + bar.w - 44, bar.y + 36, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 24px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText('DOCKSIDE ROVERS', bar.x + bar.w - 70, bar.y + 37);
    // Clock and half, under the score.
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillStyle = state.clock <= 15 && state.phase !== PHASE_FULLTIME ? PALETTE.danger : PALETTE.text;
    ctx.textAlign = 'center';
    const label = state.phase === PHASE_FULLTIME ? 'FULL TIME' : '1ST HALF';
    ctx.fillText(`${fmtClock(state.clock)}   ·   ${label}`, VIEW.width / 2, bar.y + 66);
    // Shots tally, small, at the bar's right end.
    ctx.font = `15px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.textAlign = 'right';
    ctx.fillText(`Shots ${state.stats.home.shots}–${state.stats.away.shots}`, bar.x + bar.w - 16, bar.y + 66);
    ctx.textAlign = 'left';
    ctx.fillText('WASD move · SPACE pass · CLICK shoot · SHIFT sprint', bar.x + 16, bar.y + 66);
    ctx.textBaseline = 'alphabetic';
  }

  function drawCharge(state, input) {
    if (!input) return;
    const charge = input.shootCharge();
    if (!charge.held || state.ball.owner !== state.controlled) return;
    const player = state.controlled;
    const power = Math.min(charge.seconds / 0.9, 1);
    const w = 64;
    const x = player.x - w / 2;
    const y = player.y - PLAYER.radius - 26;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(x - 2, y - 2, w + 4, 12, 5);
    ctx.fill();
    ctx.fillStyle = power > 0.66 ? PALETTE.danger : PALETTE.banner;
    roundRect(x, y, w * power, 8, 4);
    ctx.fill();
  }

  function drawGoalBanner(state) {
    const t = GOAL_HOLD - state.goalTimer;
    const pop = t < 0.25 ? t / 0.25 : 1;
    ctx.save();
    ctx.translate(VIEW.width / 2, 330);
    ctx.scale(pop, pop);
    ctx.globalAlpha = Math.min(1, (GOAL_HOLD - state.goalTimer) * 4);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    roundRect(-260, -58, 520, 116, 18);
    ctx.fill();
    ctx.fillStyle = PALETTE.banner;
    ctx.font = `bold 64px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GOAL!', 0, -8);
    const team = TEAMS[state.goalTeam];
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText(`${team.name}  ${state.score[0]} – ${state.score[1]}`, 0, 34);
    ctx.restore();
    ctx.textBaseline = 'alphabetic';
  }

  function overlayPanel(title, lines, foot) {
    ctx.fillStyle = 'rgba(8,14,10,0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = PALETTE.hudPanel;
    roundRect(290, 150, 700, 420, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    roundRect(290, 150, 700, 420, 18);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.banner;
    ctx.font = `bold 46px ${FONT}`;
    ctx.fillText(title, VIEW.width / 2, 222);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `22px ${FONT}`;
    let y = 282;
    for (const line of lines) {
      ctx.fillText(line, VIEW.width / 2, y);
      y += 36;
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `18px ${FONT}`;
    ctx.fillText(foot, VIEW.width / 2, 530);
  }

  function drawTitle(state, best) {
    // A slim banner across the top of the pitch, not a panel over it: the cover
    // shot must show both teams lined up and the ball on the centre spot.
    ctx.fillStyle = 'rgba(8,14,10,0.30)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = 'rgba(10,18,24,0.88)';
    roundRect(64, 116, 1152, 72, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    roundRect(64, 116, 1152, 72, 12);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.banner;
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillText('RIVERSIDE STRIKERS', VIEW.width / 2, 146);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `17px ${FONT}`;
    ctx.fillText('Street soccer · 5-a-side · 2 minutes — WASD move, SPACE pass, CLICK shoot (hold to charge), SHIFT sprint', VIEW.width / 2, 172);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillText(best ? `Press SPACE or click to kick off  ·  Best result: ${best}` : 'Press SPACE or click to kick off  ·  P to pause  ·  M to mute', VIEW.width / 2, 700);
  }

  function drawPaused() {
    overlayPanel('PAUSED', ['Take a breather — the clock is stopped.', 'The Riverside crowd waits.'], 'Press P or SPACE to play on');
  }

  function drawFullTime(state) {
    const home = state.stats.home;
    const away = state.stats.away;
    const totalPoss = state.possessionTime[0] + state.possessionTime[1];
    const possHome = totalPoss > 0 ? Math.round((state.possessionTime[0] / totalPoss) * 100) : 50;
    const best = bestPlayer(state);
    const result =
      state.score[0] > state.score[1] ? 'RIVERSIDE WIN!' : state.score[0] < state.score[1] ? 'DOCKSIDE WIN' : 'A DRAW ON THE RIVERSIDE';
    ctx.fillStyle = 'rgba(8,14,10,0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = PALETTE.hudPanel;
    roundRect(290, 130, 700, 460, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    roundRect(290, 130, 700, 460, 18);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.banner;
    ctx.font = `bold 44px ${FONT}`;
    ctx.fillText('FULL TIME', VIEW.width / 2, 196);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillText(result, VIEW.width / 2, 244);
    ctx.font = `bold 56px ${FONT}`;
    ctx.fillText(`${state.score[0]}  –  ${state.score[1]}`, VIEW.width / 2, 312);
    ctx.font = `21px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    const rows = [
      `Shots:  ${home.shots} – ${away.shots}`,
      `On target:  ${home.onTarget} – ${away.onTarget}`,
      `Possession:  ${possHome}% – ${100 - possHome}%`,
      `Saves:  ${home.saves} – ${away.saves}`,
    ];
    let y = 372;
    for (const row of rows) {
      ctx.fillText(row, VIEW.width / 2, y);
      y += 34;
    }
    if (best) {
      const team = TEAMS[best.player.team];
      ctx.fillStyle = team.kit;
      ctx.font = `bold 22px ${FONT}`;
      ctx.fillText(`Best player: ${team.name} No. ${best.player.number} — ${best.goals} goal${best.goals === 1 ? '' : 's'}, ${best.assists} assist${best.assists === 1 ? '' : 's'}`, VIEW.width / 2, y + 8);
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `18px ${FONT}`;
    ctx.fillText('Press SPACE or click for a rematch', VIEW.width / 2, 556);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  return {
    /** Paint the whole frame for `state` on `screen`, with the live input for the charge bar. */
    draw(state, screen, best, input) {
      ctx.clearRect(0, 0, VIEW.width, VIEW.height);
      drawPitch();
      drawPlayers(state, screen);
      drawBall(state);
      drawHud(state, screen);
      drawCharge(state, input);
      if (state.phase === PHASE_GOAL) drawGoalBanner(state);
      if (screen === SCREEN_TITLE) drawTitle(state, best);
      else if (screen === SCREEN_PAUSED) drawPaused();
      else if (screen === SCREEN_OVER || state.phase === PHASE_FULLTIME) drawFullTime(state);
    },
    /** Map a client pixel to a logical field point (for mouse aim). */
    toLogical(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      const scaleX = VIEW.width / rect.width;
      const scaleY = VIEW.height / rect.height;
      return { x: (clientX - rect.left) * scaleX, y: (clientY - rect.top) * scaleY };
    },
  };
}
