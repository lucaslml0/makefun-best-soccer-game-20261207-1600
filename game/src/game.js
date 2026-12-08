// Boot and the one loop: input is read every frame, the match advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play, paused
// and full time.
//
// ?seed=N fixes the match. ?shot=start|play|end|goal (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot. ?test=1 exposes window.__test helpers for headless play-tests.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createMatch, EVENT_FULLTIME, EVENT_GOAL, EVENT_KICK, EVENT_KICKOFF, EVENT_SAVE, EVENT_TACKLE, PHASE_FULLTIME, resetMatch, stepMatch } from './match.js';
import { ACTION_CONFIRM, ACTION_PASS, ACTION_PAUSE, ACTION_SHOOT, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const testMode = params.get('test') === '1';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const state = createMatch(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return window.localStorage.getItem(BEST_KEY) ?? '';
  } catch {
    return '';
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, value);
  } catch {
    // Storage can be off (private windows): the best result then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, state, (s, i, p, dt) => stepMatch(s, i, p, dt));
  let painted = 0;
  function paint() {
    renderer.draw(state, scene.screen, readBest(), null);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (x, y) => renderer.toLogical(x, y));
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyM') audio.toggleMute();
  });
  window.addEventListener('pointerdown', () => audio.unlock(), { once: true });
  window.addEventListener('keydown', () => audio.unlock(), { once: true });

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    resetMatch(state);
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.startCrowd();
    audio.whistle(1);
    announce('Kickoff. Riverside Strikers against Dockside Rovers.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    audio.whistle(3);
    const result = state.score[0] > state.score[1] ? 'W' : state.score[0] < state.score[1] ? 'L' : 'D';
    const line = `${result} ${state.score[0]}-${state.score[1]}`;
    if (line !== best) {
      best = line;
      saveBest(best);
    }
    announce(`Full time. Riverside ${state.score[0]}, Dockside ${state.score[1]}.`);
  }

  function handleEvents(events) {
    if (events & EVENT_KICK) audio.kick(0.5);
    if (events & EVENT_TACKLE) audio.kick(0.3);
    if (events & EVENT_SAVE) audio.click();
    if (events & EVENT_GOAL) {
      audio.cheer();
      audio.horn();
      const team = state.goalTeam === 'home' ? 'Riverside' : 'Dockside';
      announce(`Goal! ${team} score. ${state.score[0]}-${state.score[1]}.`);
    }
    if (events & EVENT_KICKOFF) audio.whistle(1);
    if (events & EVENT_FULLTIME) endGame();
  }

  function handleActions() {
    // On the title and full-time screens any of Space (pass), click (shoot) or
    // Enter starts the match — Space is the pass key in play, but it is also the
    // key the title screen tells the player to press. In play, pass and shoot
    // stay queued for the match step below; only confirm and pause are taken here.
    const starting = screen === SCREEN_TITLE || screen === SCREEN_OVER;
    const mask = ACTION_CONFIRM | ACTION_PAUSE | (starting ? ACTION_PASS | ACTION_SHOOT : 0);
    const actions = input.takeActions(mask);
    if (actions & (ACTION_CONFIRM | ACTION_PASS | ACTION_SHOOT) && starting) {
      audio.click();
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    if (screen !== SCREEN_PLAY) return;
    const events = stepMatch(state, input, null, STEP);
    handleEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(state, screen, best, input);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // Headless play-test hooks (only with ?test=1): drive the match from outside.
  if (testMode) {
    window.__test = {
      state,
      setClock(seconds) {
        state.clock = seconds;
      },
      scoreGoal(team) {
        state.score[team === 'home' ? 0 : 1] += 1;
        state.stats[team].goals += 1;
      },
      screen() {
        return screen;
      },
    };
  }
  window.__game = { state, input };

  announce('Riverside Strikers. Press Space or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
