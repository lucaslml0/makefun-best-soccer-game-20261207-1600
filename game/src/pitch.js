// Pitch geometry: where the lines are, where the goals sit, and what happens when the
// ball meets a wall, a post or a goal line. Street-soccer walls keep the ball in play
// everywhere except inside a goal mouth, where it counts.

import { PITCH } from './config.js';

export const GOAL_LEFT = 0;
export const GOAL_RIGHT = 1;

export function pitchCentre() {
  return { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 };
}

export function pitchLeft() {
  return PITCH.x;
}

export function pitchRight() {
  return PITCH.x + PITCH.width;
}

export function pitchTop() {
  return PITCH.y;
}

export function pitchBottom() {
  return PITCH.y + PITCH.height;
}

/** The centre of a goal mouth: 'left' is the away team's goal, 'right' the home team's. */
export function goalMouthCentre(side) {
  const y = PITCH.y + PITCH.height / 2;
  return side === 'left' ? { x: PITCH.x, y } : { x: PITCH.x + PITCH.width, y };
}

/** The x of a goal line: 'left' is the away team's line, 'right' the home team's. */
export function goalLineX(side) {
  return side === 'left' ? PITCH.x : PITCH.x + PITCH.width;
}

/** True when (x, y) is inside a goal mouth's vertical span. */
export function insideMouth(y) {
  const centre = PITCH.y + PITCH.height / 2;
  return Math.abs(y - centre) <= PITCH.goalHalf;
}

/** Clamp a player inside the pitch (players never leave the grass). */
export function clampToPitch(point, radius) {
  point.x = Math.min(PITCH.x + PITCH.width - radius, Math.max(PITCH.x + radius, point.x));
  point.y = Math.min(PITCH.y + PITCH.height - radius, Math.max(PITCH.y + radius, point.y));
}

/**
 * Move the ball one step and bounce it off the walls and posts.
 * Returns 'home-goal' when the ball crosses the right line inside the mouth,
 * 'away-goal' for the left line, otherwise null. The ball is left where the
 * goal was scored (inside the net) so the celebration can show it there.
 */
export function bounceBall(ball) {
  const r = ball.radius;
  const top = PITCH.y + r;
  const bottom = PITCH.y + PITCH.height - r;
  if (ball.y < top) {
    ball.y = top;
    ball.vy = Math.abs(ball.vy);
  } else if (ball.y > bottom) {
    ball.y = bottom;
    ball.vy = -Math.abs(ball.vy);
  }

  const centreY = PITCH.y + PITCH.height / 2;
  const mouthTop = centreY - PITCH.goalHalf;
  const mouthBottom = centreY + PITCH.goalHalf;
  const left = PITCH.x + r;
  const right = PITCH.x + PITCH.width - r;

  // Goal posts: small circles at each mouth corner that knock the ball away.
  for (const postY of [mouthTop, mouthBottom]) {
    for (const postX of [PITCH.x, PITCH.x + PITCH.width]) {
      const dx = ball.x - postX;
      const dy = ball.y - postY;
      const d = Math.hypot(dx, dy);
      const min = r + 4;
      if (d > 0 && d < min) {
        const push = min - d;
        ball.x += (dx / d) * push;
        ball.y += (dy / d) * push;
        const along = (ball.vx * dx + ball.vy * dy) / d;
        if (along < 0) {
          ball.vx -= 1.7 * along * (dx / d);
          ball.vy -= 1.7 * along * (dy / d);
        }
      }
    }
  }

  if (ball.x < PITCH.x - r) {
    if (insideMouth(ball.y)) return 'away-goal';
    ball.x = left;
    ball.vx = Math.abs(ball.vx);
  } else if (ball.x > PITCH.x + PITCH.width + r) {
    if (insideMouth(ball.y)) return 'home-goal';
    ball.x = right;
    ball.vx = -Math.abs(ball.vx);
  }
  return null;
}
