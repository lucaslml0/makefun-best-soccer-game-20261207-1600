// Off-the-ball brains: what every player who is not yours does. Teammates spread
// into space and call for the ball; opponents press the carrier and mark the nearest
// danger; the goalkeeper holds the line and dives at shots. The AI only ever returns
// a movement direction and, for the carrier, a pass or shoot decision — the match
// applies them, so the same code steers the screenshot autopilot too.

import { BALL, PLAYER, TEAMS } from './config.js';
import { closestTo, distance } from './players.js';
import { goalMouthCentre } from './pitch.js';
import { chance } from './random.js';

function toward(from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy);
  if (len < 1) return { x: 0, y: 0 };
  return { x: dx / len, y: dy / len };
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

/** Where a player stands when the play is elsewhere: anchor shifted toward the ball. */
function homeBase(player, ball) {
  const shift = (ball.x - player.anchorX) * 0.28;
  const yShift = (ball.y - player.anchorY) * 0.18;
  return { x: player.anchorX + shift, y: player.anchorY + yShift };
}

/**
 * Decide one AI player's movement for this step, given the match snapshot:
 * `{ players, ball, possession, elapsed, random }`. Returns `{ move, pass, shoot }`
 * where pass/shoot are targets ({x, y}) or null.
 */
export function decide(player, snap) {
  const { players, ball, random } = snap;
  const team = TEAMS[player.team];
  const enemyGoal = goalMouthCentre(team.attacks === 1 ? 'right' : 'left');
  const ownGoal = goalMouthCentre(team.attacks === 1 ? 'left' : 'right');
  const carrier = ball.owner;
  const weHaveIt = carrier && carrier.team === player.team;
  const theyHaveIt = carrier && carrier.team !== player.team;

  // --- The goalkeeper: hold the line, track the ball, dive at shots. ---
  if (player.role === 'GK') {
    const shot = !carrier && Math.hypot(ball.vx, ball.vy) > 480;
    const nearGoal = Math.abs(ball.x - ownGoal.x) < 380;
    const headingToGoal =
      shot && nearGoal &&
      ((team.attacks === 1 && ball.vx < 0) || (team.attacks === -1 && ball.vx > 0));
    if (headingToGoal) {
      // Dive: race the ball's line to the goal line — but a keeper guesses,
      // so the dive lands well off the true intercept on a placed shot.
      const t = Math.abs((ownGoal.x - ball.x) / (ball.vx || 1));
      const interceptY = ball.y + ball.vy * t + (random() - 0.5) * 240;
      const target = { x: ownGoal.x + team.attacks * 26, y: interceptY };
      return { move: toward(player, target), pass: null, shoot: null, sprint: false };
    }
    const guardX = ownGoal.x + team.attacks * 30;
    const guardY = ownGoal.y + (ball.y - ownGoal.y) * 0.45;
    return { move: toward(player, { x: guardX, y: guardY }), pass: null, shoot: null, sprint: false };
  }

  // --- The carrier: drive at goal, pass when pressed, shoot when close. ---
  if (carrier === player) {
    const distGoal = distance(player, enemyGoal);
    const presser = closestTo(players, player.team === 'home' ? 'away' : 'home', player, false);
    const pressed = presser && distance(presser, player) < 52;
    if (distGoal < 300 && chance(random, 0.06)) {
      const aimY = enemyGoal.y + (random() - 0.5) * 90;
      return { move: { x: 0, y: 0 }, pass: null, shoot: { x: enemyGoal.x, y: aimY }, power: 0.7 + random() * 0.3 };
    }
    if (pressed && chance(random, 0.1)) {
      // Slip it to the teammate furthest upfield with the clearest lane.
      let bestMate = null;
      let bestScore = -Infinity;
      for (const mate of players) {
        if (mate.team !== player.team || mate === player || mate.role === 'GK') continue;
        const forward = (mate.x - player.x) * team.attacks;
        const score = forward - distance(mate, player) * 0.4 + random() * 40;
        if (score > bestScore) {
          bestScore = score;
          bestMate = mate;
        }
      }
      if (bestMate) {
        return { move: toward(player, enemyGoal), pass: { x: bestMate.x, y: bestMate.y }, shoot: null };
      }
    }
    // Dribble at the goal, arcing away from the nearest defender.
    let dir = toward(player, enemyGoal);
    if (presser) {
      const away = toward(presser, player);
      dir = { x: dir.x + away.x * 0.5, y: dir.y + away.y * 0.5 };
      const len = Math.hypot(dir.x, dir.y) || 1;
      dir = { x: dir.x / len, y: dir.y / len };
    }
    return { move: dir, pass: null, shoot: null, sprint: distGoal < 420 };
  }

  // --- A teammate of the carrier: spread out and offer a lane. ---
  if (weHaveIt) {
    const forward = carrier.x + team.attacks * 170;
    const laneY = player.anchorY + (carrier.y - player.anchorY) * 0.3;
    const spot = { x: Math.max(90, Math.min(1190, forward)), y: laneY };
    const toSpot = toward(player, spot);
    if (distance(player, spot) < 24) return { move: { x: 0, y: 0 }, pass: null, shoot: null };
    return { move: toSpot, pass: null, shoot: null };
  }

  // --- They have it: the nearest outfield player presses, the rest mark goal-side. ---
  if (theyHaveIt) {
    const presser = closestTo(players, player.team, carrier, true);
    if (presser === player) {
      return { move: toward(player, carrier), pass: null, shoot: null, sprint: true };
    }
    const mark = closestTo(players, player.team === 'home' ? 'away' : 'home', player, true);
    if (mark) {
      // Stand goal-side of the mark, halfway to our own goal.
      const spot = {
        x: mark.x + (ownGoal.x - mark.x) * 0.35,
        y: mark.y + (ownGoal.y - mark.y) * 0.35,
      };
      return { move: toward(player, spot), pass: null, shoot: null };
    }
    return { move: toward(player, homeBase(player, ball)), pass: null, shoot: null };
  }

  // --- Loose ball: the nearest of each side chases it; the rest hold shape. ---
  const chaser = closestTo(players, player.team, ball, true);
  if (chaser === player) {
    const lead = { x: ball.x + ball.vx * 0.12, y: ball.y + ball.vy * 0.12 };
    return { move: toward(player, lead), pass: null, shoot: null, sprint: true };
  }
  const base = homeBase(player, ball);
  if (distance(player, base) < 20) return { move: { x: 0, y: 0 }, pass: null, shoot: null };
  return { move: toward(player, base), pass: null, shoot: null };
}

/** The best pass target for `passer`: the teammate most open in direction `dir`. */
export function bestPassTarget(players, passer, dir) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of players) {
    if (mate.team !== passer.team || mate === passer || mate.role === 'GK') continue;
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const len = Math.hypot(dx, dy);
    if (len < 10) continue;
    const align = (dx * dir.x + dy * dir.y) / len;
    const score = align * 2 - len / 400;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}
