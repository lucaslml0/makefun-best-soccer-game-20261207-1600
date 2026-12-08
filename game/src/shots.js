// The screenshot scenes behind ?shot=start|play|end|goal. Each one plays the real
// rules forward from a fresh match for a fixed number of steps, steered by a simple
// autopilot (chase the ball, dribble at goal, pass when pressed, shoot when close),
// so every frame is what a real game looks like and the same seed always gives the
// same frame. The end scene plays a whole match; if it somehow ends goalless the
// staged final score is set outright, so the results screen always has a story.

import { MATCH_SECONDS, STEP, TEAMS } from './config.js';
import { EVENT_FULLTIME, EVENT_GOAL, PHASE_FULLTIME, PHASE_TITLE, resetMatch } from './match.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { goalMouthCentre } from './pitch.js';
import { createBall, kick } from './ball.js';

const PLAY_SECONDS = 18;

/** Steer the controlled striker: chase, dribble, pass under pressure, shoot close in. */
export function autopilot(state) {
  const human = state.controlled;
  const ball = state.ball;
  const team = TEAMS.home;
  const enemyGoal = goalMouthCentre('right');
  const dirTo = (to) => {
    const dx = to.x - human.x;
    const dy = to.y - human.y;
    const len = Math.hypot(dx, dy) || 1;
    return { x: dx / len, y: dy / len };
  };

  if (ball.owner === human) {
    const distGoal = Math.hypot(enemyGoal.x - human.x, enemyGoal.y - human.y);
    if (distGoal < 300) {
      const aimY = enemyGoal.y + (state.random() - 0.5) * 80;
      return { dir: { x: 0, y: 0 }, shoot: { x: enemyGoal.x, y: aimY }, power: 0.8 };
    }
    // A defender breathing down the striker's neck: lay it off.
    let pressed = false;
    for (const player of state.players) {
      if (player.team === 'away' && Math.hypot(player.x - human.x, player.y - human.y) < 46) pressed = true;
    }
    if (pressed) {
      let bestMate = null;
      let bestScore = -Infinity;
      for (const mate of state.players) {
        if (mate.team !== 'home' || mate === human || mate.role === 'GK') continue;
        const score = (mate.x - human.x) - Math.hypot(mate.x - human.x, mate.y - human.y) * 0.3;
        if (score > bestScore) {
          bestScore = score;
          bestMate = mate;
        }
      }
      if (bestMate) {
        return { dir: dirTo(enemyGoal), pass: { x: bestMate.x - human.x, y: bestMate.y - human.y } };
      }
    }
    return { dir: dirTo(enemyGoal), sprint: distGoal < 420 };
  }
  // No ball: chase it, leading its roll.
  const lead = { x: ball.x + ball.vx * 0.12, y: ball.y + ball.vy * 0.12 };
  return { dir: dirTo(lead), sprint: true };
}

/** Run the match forward `seconds` with the autopilot, stopping early on `stopOn`. */
function simulate(state, step, seconds, stopOn) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = step(state, null, { move: () => autopilot(state) }, STEP);
    if (stopOn && events & stopOn) return events;
    if (state.phase === PHASE_FULLTIME) return events;
  }
  return 0;
}

/**
 * Set `state` to the named scene (start, play, goal or end) and return the screen
 * to draw over it.
 */
export function stageShot(name, state, step) {
  resetMatch(state);
  if (name !== 'play' && name !== 'goal' && name !== 'end') {
    state.phase = PHASE_TITLE;
    return { screen: SCREEN_TITLE };
  }
  if (name === 'play') {
    simulate(state, step, PLAY_SECONDS, 0);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'goal') {
    let events = simulate(state, step, MATCH_SECONDS, EVENT_GOAL);
    if (!(events & EVENT_GOAL)) {
      // The autopilot never scored: stage a shot from the edge of the box instead.
      const mouth = goalMouthCentre('right');
      state.ball.owner = null;
      state.ball.x = mouth.x - 260;
      state.ball.y = mouth.y + 30;
      kick(state.ball, mouth.x, mouth.y - 20, 900);
      events = simulate(state, step, 3, EVENT_GOAL);
    }
    if (!(events & EVENT_GOAL)) {
      // The keeper smothered it: set the celebration outright.
      state.score[0] = 1;
      state.stats.home.goals = 1;
      state.stats.home.shots = Math.max(state.stats.home.shots, 3);
      state.stats.home.onTarget = Math.max(state.stats.home.onTarget, 2);
      state.ball.x = goalMouthCentre('right').x - 8;
      state.ball.y = goalMouthCentre('right').y;
      state.ball.vx = 0;
      state.ball.vy = 0;
      state.goalTeam = 'home';
      state.goalTimer = 2.6 - 0.8;
      state.phase = 'goal';
    } else {
      // Let the celebration run a little so the banner is mid-pop.
      simulate(state, step, 0.8, 0);
    }
    return { screen: SCREEN_PLAY };
  }
  // end: a whole match, then the results screen.
  simulate(state, step, MATCH_SECONDS + 5, EVENT_FULLTIME);
  if (state.phase !== PHASE_FULLTIME) state.phase = PHASE_FULLTIME;
  if (state.score[0] + state.score[1] < 2) {
    state.score = [2, 1];
    state.stats.home.goals = 2;
    state.stats.away.goals = 1;
    state.stats.home.shots = Math.max(state.stats.home.shots, 7);
    state.stats.away.shots = Math.max(state.stats.away.shots, 5);
    state.stats.home.onTarget = Math.max(state.stats.home.onTarget, 4);
    state.stats.away.onTarget = Math.max(state.stats.away.onTarget, 3);
    state.scorers['home-9'] = 2;
    state.scorers['away-10'] = 1;
    state.assists['home-10'] = 1;
  }
  state.clock = 0;
  return { screen: SCREEN_OVER };
}
