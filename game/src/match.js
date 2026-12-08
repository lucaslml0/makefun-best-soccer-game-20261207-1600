// The match: phases, the two-minute clock, kickoffs, goals, tackles, passing and
// shooting, and the stats the results screen shows. It owns no drawing and no
// browser: step() advances one fixed step and returns what happened as bit flags,
// so the caller can play sounds and announce without the match knowing about them.

import { BALL, GOAL_HOLD, MATCH_SECONDS, PLAYER, STEP, TEAMS } from './config.js';
import { createBall, ballSpeed, kick, placeCentre, stepBall, takeBall, canTake } from './ball.js';
import { createPlayers, closestTo, lineUp, movePlayer } from './players.js';
import { bestPassTarget, decide } from './ai.js';
import { goalLineX, goalMouthCentre } from './pitch.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_FULLTIME = 'fulltime';

export const EVENT_KICK = 1;
export const EVENT_GOAL = 2;
export const EVENT_SAVE = 4;
export const EVENT_FULLTIME = 8;
export const EVENT_TACKLE = 16;
export const EVENT_KICKOFF = 32;

export function createMatch(random) {
  const players = createPlayers();
  const ball = createBall();
  const state = {
    random,
    players,
    ball,
    phase: PHASE_TITLE,
    /** Seconds left on the match clock. */
    clock: MATCH_SECONDS,
    elapsed: 0,
    score: [0, 0],
    /** 'home' | 'away' | null: who has the ball. */
    possession: null,
    possessionTime: [0, 0],
    /** The player you steer (always a home outfield player). */
    controlled: null,
    /** Seconds the goal banner holds before the next kickoff. */
    goalTimer: 0,
    goalTeam: null,
    goalScorer: null,
    kickoffTeam: 'home',
    lastPasser: null,
    /** The player who last kicked the ball (pass or shot): the goal scorer. */
    lastKicker: null,
    stats: {
      home: { shots: 0, onTarget: 0, goals: 0, saves: 0, passes: 0 },
      away: { shots: 0, onTarget: 0, goals: 0, saves: 0, passes: 0 },
    },
    /** Goals and assists per player number, for the best-player pick. */
    scorers: {},
    assists: {},
  };
  lineUp(players, 'home');
  placeCentre(ball);
  state.controlled = players.find((p) => p.team === 'home' && p.role === 'FW' && p.number === 9);
  return state;
}

/** Reset for a fresh match: home kicks off, clock full, stats zeroed. */
export function resetMatch(state) {
  state.score = [0, 0];
  state.clock = MATCH_SECONDS;
  state.elapsed = 0;
  state.possessionTime = [0, 0];
  state.goalTimer = 0;
  state.goalTeam = null;
  state.goalScorer = null;
  state.lastPasser = null;
  state.stats = {
    home: { shots: 0, onTarget: 0, goals: 0, saves: 0, passes: 0 },
    away: { shots: 0, onTarget: 0, goals: 0, saves: 0, passes: 0 },
  };
  state.scorers = {};
  state.assists = {};
  kickoff(state, 'home');
}

/** Line up and restart play with `team` kicking off from the centre spot. */
export function kickoff(state, team) {
  const taker = lineUp(state.players, team);
  placeCentre(state.ball);
  takeBall(state.ball, taker);
  state.possession = team;
  state.kickoffTeam = team;
  state.phase = PHASE_PLAY;
  state.controlled = pickControlled(state);
}

/** The home outfield player you steer: the carrier when we have it, else the nearest to the ball. */
export function pickControlled(state) {
  const ball = state.ball;
  if (ball.owner && ball.owner.team === 'home' && ball.owner.role !== 'GK') return ball.owner;
  return closestTo(state.players, 'home', ball, true);
}

/** Pass from `passer` toward `dir` (a unit vector): the most open teammate that way. */
export function doPass(state, passer, dir) {
  const target = bestPassTarget(state.players, passer, dir);
  if (!target) return false;
  const lead = { x: target.x + target.vx * 0.15, y: target.y + target.vy * 0.15 };
  kick(state.ball, lead.x, lead.y, BALL.passSpeed);
  state.lastPasser = passer;
  state.lastKicker = passer;
  state.stats[passer.team].passes += 1;
  return true;
}

/** Shoot from `shooter` toward `aim` with hold power 0..1. */
export function doShoot(state, shooter, aim, power) {
  const team = TEAMS[shooter.team];
  const enemyGoal = goalMouthCentre(team.attacks === 1 ? 'right' : 'left');
  const target = aim ?? enemyGoal;
  const speed = BALL.shotMin + (BALL.shotMax - BALL.shotMin) * Math.max(0, Math.min(1, power));
  kick(state.ball, target.x, target.y, speed);
  state.lastKicker = shooter;
  const stats = state.stats[shooter.team];
  stats.shots += 1;
  // On target: the aim crosses the enemy goal line inside the mouth.
  const beyond = team.attacks === 1 ? target.x >= goalLineX('right') - 4 : target.x <= goalLineX('left') + 4;
  const centreY = 108 + 532 / 2;
  if (beyond && Math.abs(target.y - centreY) <= 72 + 12) stats.onTarget += 1;
  state.lastPasser = null;
  return true;
}

/** Gently push overlapping players apart so the pack never stacks. */
function separate(state) {
  const players = state.players;
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER.radius * 2 - 4;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

function onGoal(state, which) {
  const teamKey = which === 'home-goal' ? 'home' : 'away';
  const idx = teamKey === 'home' ? 0 : 1;
  state.score[idx] += 1;
  state.stats[teamKey].goals += 1;
  const scorer = state.lastKicker;
  const key = `${teamKey}-${scorer ? scorer.number : 9}`;
  state.scorers[key] = (state.scorers[key] ?? 0) + 1;
  if (state.lastPasser && state.lastPasser.team === teamKey && state.lastPasser !== scorer) {
    const aKey = `${teamKey}-${state.lastPasser.number}`;
    state.assists[aKey] = (state.assists[aKey] ?? 0) + 1;
  }
  state.goalTeam = teamKey;
  state.goalScorer = scorer;
  state.goalTimer = GOAL_HOLD;
  state.phase = PHASE_GOAL;
  state.ball.owner = null;
  // Park the ball visibly inside the net for the celebration.
  const mouth = goalMouthCentre(teamKey === 'home' ? 'right' : 'left');
  state.ball.x = mouth.x + (teamKey === 'home' ? 12 : -12);
  state.ball.y = Math.max(mouth.y - 56, Math.min(mouth.y + 56, state.ball.y));
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.lastPasser = null;
  return EVENT_GOAL;
}

/** The match's best player: most goals, then assists, then shots. */
export function bestPlayer(state) {
  let best = null;
  let bestScore = -1;
  for (const player of state.players) {
    const key = `${player.team}-${player.number}`;
    const goals = state.scorers[key] ?? 0;
    const assists = state.assists[key] ?? 0;
    const score = goals * 3 + assists * 2;
    if (score > bestScore) {
      bestScore = score;
      best = { player, goals, assists };
    }
  }
  return best;
}

/**
 * Advance the match one fixed step. `input` is the human input object (or null for
 * an autopilot-driven step) and `pilot` an optional autopilot for the home side.
 * Returns EVENT_* bit flags for sounds and announcements.
 */
export function stepMatch(state, input, pilot, dt) {
  let events = 0;
  if (state.phase === PHASE_GOAL) {
    state.goalTimer -= dt;
    stepBall(state.ball, dt, state.elapsed);
    if (state.goalTimer <= 0) {
      // The team that conceded kicks off.
      kickoff(state, state.goalTeam === 'home' ? 'away' : 'home');
      events |= EVENT_KICKOFF;
    }
    return events;
  }
  if (state.phase !== PHASE_PLAY) return events;

  state.elapsed += dt;
  state.clock -= dt;
  if (state.clock <= 0) {
    state.clock = 0;
    state.phase = PHASE_FULLTIME;
    return EVENT_FULLTIME;
  }
  if (state.ball.owner) {
    const idx = state.ball.owner.team === 'home' ? 0 : 1;
    state.possessionTime[idx] += dt;
    state.possession = state.ball.owner.team;
  } else {
    state.possession = null;
  }

  const snap = { players: state.players, ball: state.ball, possession: state.possession, elapsed: state.elapsed, random: state.random };
  const human = state.controlled;

  // --- Move every player. The human is steered below (input or autopilot), not here. ---
  for (const player of state.players) {
    if (player === human && (input || pilot)) continue;
    const decision = decide(player, snap);
    movePlayer(player, decision.move, decision.sprint === true, dt);
    if (decision.pass && state.ball.owner === player) {
      doPass(state, player, { x: decision.pass.x - player.x, y: decision.pass.y - player.y });
      events |= EVENT_KICK;
    } else if (decision.shoot && state.ball.owner === player) {
      doShoot(state, player, decision.shoot, decision.power ?? 0.7);
      events |= EVENT_KICK;
    }
  }
  // The human player: keyboard and mouse.
  if (human && input) {
    const move = input.move();
    movePlayer(human, move, input.sprinting(), dt);
  }
  // The autopilot (screenshots) steers the home side instead of a human.
  if (pilot && human) {
    const move = pilot.move(state);
    movePlayer(human, move.dir, move.sprint === true, dt);
    if (move.pass && state.ball.owner === human) {
      doPass(state, human, move.pass);
      events |= EVENT_KICK;
    } else if (move.shoot && state.ball.owner === human) {
      doShoot(state, human, move.shoot, move.power ?? 0.7);
      events |= EVENT_KICK;
    }
  }

  // --- Human actions: pass and shoot (confirm/pause are taken by the caller). ---
  if (input) {
    input.tickShoot(dt);
    const actions = input.takeActions(1 | 2);
    const carrier = state.ball.owner === human;
    if (carrier && actions & 1) {
      const aim = input.aim();
      const dir = aim
        ? { x: aim.x - human.x, y: aim.y - human.y }
        : { x: Math.cos(human.facing), y: Math.sin(human.facing) };
      const len = Math.hypot(dir.x, dir.y) || 1;
      if (doPass(state, human, { x: dir.x / len, y: dir.y / len })) events |= EVENT_KICK;
    }
    if (carrier && actions & 2) {
      const aim = input.aim();
      const charge = input.shootCharge().seconds;
      doShoot(state, human, aim, charge / 0.9);
      events |= EVENT_KICK;
    }
  }

  // --- Tackles: an opponent close to the carrier steals it. ---
  if (state.ball.owner) {
    const carrier = state.ball.owner;
    for (const player of state.players) {
      if (player.team === carrier.team) continue;
      if (state.elapsed - player.tackleAt < PLAYER.tackleCooldown) continue;
      const d = Math.hypot(player.x - carrier.x, player.y - carrier.y);
      if (d < PLAYER.tackleRadius) {
        player.tackleAt = state.elapsed;
        takeBall(state.ball, player);
        state.lastKicker = player;
        events |= EVENT_TACKLE;
        break;
      }
    }
  }

  // --- Loose ball pickups, with a save counted when the keeper smothers a shot. ---
  const speed = ballSpeed(state.ball);
  for (const player of state.players) {
    if (canTake(state.ball, player)) {
      if (player.role === 'GK' && speed > 480) {
        // A fast ball is parried, never caught clean: the keeper knocks it back
        // upfield and the play stays alive for the rebound.
        state.stats[player.team].saves += 1;
        events |= EVENT_SAVE;
        const team = TEAMS[player.team];
        state.ball.vx = team.attacks * (220 + state.random() * 160);
        state.ball.vy = (state.random() - 0.5) * 420;
        state.ball.owner = null;
        state.ball.freeAt = 0.3;
        break;
      }
      takeBall(state.ball, player);
      break;
    }
  }

  separate(state);
  state.controlled = pickControlled(state);

  // --- The ball, and the goal line. ---
  const goal = stepBall(state.ball, dt, state.elapsed);
  if (goal) events |= onGoal(state, goal);
  return events;
}
