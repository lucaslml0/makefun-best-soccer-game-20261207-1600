// The ball: plain physics — velocity, rolling friction, kicks — plus the rules for
// who owns it. A loose ball is free for anyone to take; a carried ball rides at
// its owner's feet until a pass, a shot or a tackle sends it away.

import { BALL, PLAYER } from './config.js';
import { bounceBall } from './pitch.js';

export function createBall() {
  return {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    radius: BALL.radius,
    /** The player carrying it, or null when it is loose. */
    owner: null,
    /** Seconds since the last kick, so a fresh pass cannot be re-taken instantly. */
    freeAt: 0,
    /** Spin, for the little mark the renderer draws on the ball. */
    spin: 0,
  };
}

/** The ball's current speed, pixels per second. */
export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

/** Put the ball on the centre spot, still. */
export function placeCentre(ball) {
  ball.x = 64 + 1152 / 2;
  ball.y = 108 + 532 / 2;
  ball.vx = 0;
  ball.vy = 0;
  ball.owner = null;
  ball.freeAt = 0;
}

/** Kick the ball toward (tx, ty) at `speed`. */
export function kick(ball, tx, ty, speed) {
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const len = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / len) * speed;
  ball.vy = (dy / len) * speed;
  ball.owner = null;
  ball.freeAt = 0.35;
  ball.spin = speed / 60;
}

/**
 * Advance the ball one step. A carried ball follows its owner; a loose ball rolls,
 * slows and bounces. Returns 'home-goal' / 'away-goal' when it crosses a goal line.
 */
export function stepBall(ball, dt, elapsed) {
  if (ball.owner) {
    const owner = ball.owner;
    ball.x = owner.x + Math.cos(owner.facing) * PLAYER.dribbleGap;
    ball.y = owner.y + Math.sin(owner.facing) * PLAYER.dribbleGap;
    ball.vx = 0;
    ball.vy = 0;
    return null;
  }
  if (ball.freeAt > 0) ball.freeAt -= dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const keep = Math.pow(BALL.friction, dt);
  ball.vx *= keep;
  ball.vy *= keep;
  if (Math.hypot(ball.vx, ball.vy) < 6) {
    ball.vx = 0;
    ball.vy = 0;
  }
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.02;
  return bounceBall(ball);
}

/** True when `player` can take a loose ball right now. */
export function canTake(ball, player) {
  if (ball.owner) return false;
  if (ball.freeAt > 0) return false;
  return Math.hypot(ball.x - player.x, ball.y - player.y) <= PLAYER.controlRadius;
}

/** Give the ball to `player`. */
export function takeBall(ball, player) {
  ball.owner = player;
  ball.vx = 0;
  ball.vy = 0;
}
