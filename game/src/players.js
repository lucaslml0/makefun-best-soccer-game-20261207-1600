// Players: who they are, how they run, how stamina works, and how the ball sticks
// to a carrier's feet. A player is plain data; the match owns the list.

import { LINEUP, PLAYER, TEAMS } from './config.js';
import { clampToPitch } from './pitch.js';

export function createPlayers() {
  const players = [];
  for (const teamKey of ['home', 'away']) {
    const team = TEAMS[teamKey];
    for (const slot of LINEUP) {
      players.push({
        team: teamKey,
        role: slot.role,
        number: slot.number,
        name: `${team.short} ${slot.number}`,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        /** Facing angle, radians; 0 is east. */
        facing: team.attacks === 1 ? 0 : Math.PI,
        stamina: PLAYER.staminaMax,
        tackleAt: -10,
        /** Seconds of the little speed burst after a kickoff. */
        burst: 0,
        /** Anchor the player drifts back toward when the play is elsewhere. */
        anchorX: 0,
        anchorY: 0,
      });
    }
  }
  return players;
}

/** Line both teams up for a kickoff. `kickingOff` owns the ball at the centre spot. */
export function lineUp(players, kickingOff) {
  const centreX = 64 + 1152 / 2;
  const centreY = 108 + 532 / 2;
  for (const player of players) {
    const slot = LINEUP.find((s) => s.number === player.number && s.role === player.role);
    const team = TEAMS[player.team];
    // Home anchors read left-to-right; away mirrors them.
    const fx = team.attacks === 1 ? slot.x : 1 - slot.x;
    player.anchorX = 64 + 1152 * fx;
    player.anchorY = 108 + 532 * slot.y;
    player.x = player.anchorX;
    player.y = player.anchorY;
    player.vx = 0;
    player.vy = 0;
    player.facing = team.attacks === 1 ? 0 : Math.PI;
    player.stamina = PLAYER.staminaMax;
    player.tackleAt = -10;
    player.burst = 0.4;
  }
  // The kickoff taker stands beside the ball, on their own half.
  const taker = players.find((p) => p.team === kickingOff && p.role === 'FW' && p.number === 9);
  const team = TEAMS[kickingOff];
  taker.x = centreX - team.attacks * 26;
  taker.y = centreY;
  return taker;
}

/**
 * Run one player for a step in direction `move` (unit vector, or {x:0,y:0}).
 * Sprinting costs stamina; standing still refills it fastest.
 */
export function movePlayer(player, move, wantSprint, dt) {
  const canSprint = wantSprint && player.stamina > PLAYER.sprintFloor;
  // A short burst after kickoff: fresh legs off the mark.
  const burstMult = player.burst > 0 ? 1.15 : 1;
  const speed = PLAYER.speed * (canSprint ? PLAYER.sprintMult : 1) * burstMult;
  const moving = move.x !== 0 || move.y !== 0;
  if (moving) {
    player.x += move.x * speed * dt;
    player.y += move.y * speed * dt;
    player.facing = Math.atan2(move.y, move.x);
    if (canSprint) player.stamina = Math.max(0, player.stamina - PLAYER.sprintDrain * dt);
    else player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.regenMove * dt);
  } else {
    player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.regenIdle * dt);
  }
  if (player.burst > 0) player.burst -= dt;
  clampToPitch(player, PLAYER.radius);
}

/** Distance between two points. */
export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** The closest player of `team` to `point`, optionally skipping goalkeepers. */
export function closestTo(players, team, point, skipKeeper) {
  let best = null;
  let bestD = Infinity;
  for (const player of players) {
    if (player.team !== team) continue;
    if (skipKeeper && player.role === 'GK') continue;
    const d = distance(player, point);
    if (d < bestD) {
      bestD = d;
      best = player;
    }
  }
  return best;
}
