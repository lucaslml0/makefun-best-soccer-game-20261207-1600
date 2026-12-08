// Keyboard and mouse input. Held keys give a movement direction; one-shot presses
// (pass, shoot, confirm, pause) are queued as bit flags and taken once by the loop,
// so a press between two frames is never lost and never counted twice. The mouse
// aims: the last pointer position, in logical field coordinates, is where a shot goes.

export const ACTION_PASS = 1;
export const ACTION_SHOOT = 2;
export const ACTION_CONFIRM = 4;
export const ACTION_PAUSE = 8;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const SPRINT = new Set(['ShiftLeft', 'ShiftRight']);
const PASS = new Set(['Space', 'KeyJ']);
const PAUSE = new Set(['KeyP', 'Escape']);
const CONFIRM = new Set(['Enter']);

export function createInput(canvas, toLogical) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let sprint = false;
  let actions = 0;
  /** Seconds the shoot button has been held, for shot power. */
  let shootHeld = 0;
  let shootDown = false;
  /** Last pointer position in logical coordinates; null until the mouse moves. */
  let aim = null;
  let aimSeen = false;

  function press(code) {
    if (UP.has(code)) up = true;
    else if (DOWN.has(code)) down = true;
    else if (LEFT.has(code)) left = true;
    else if (RIGHT.has(code)) right = true;
    else if (SPRINT.has(code)) sprint = true;
    else if (PASS.has(code)) actions |= ACTION_PASS;
    else if (PAUSE.has(code)) actions |= ACTION_PAUSE;
    else if (CONFIRM.has(code)) actions |= ACTION_CONFIRM;
    else return false;
    return true;
  }

  window.addEventListener('keydown', (event) => {
    if (press(event.code)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (SPRINT.has(event.code)) sprint = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    up = down = left = right = sprint = false;
    shootDown = false;
    shootHeld = 0;
  });

  canvas.addEventListener('pointermove', (event) => {
    aim = toLogical(event.clientX, event.clientY);
    aimSeen = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    aim = toLogical(event.clientX, event.clientY);
    aimSeen = true;
    if (event.button === 0) {
      shootDown = true;
      shootHeld = 0;
    }
    event.preventDefault();
  });
  window.addEventListener('pointerup', (event) => {
    if (event.button === 0 && shootDown) {
      shootDown = false;
      actions |= ACTION_SHOOT;
    }
  });

  return {
    /** Normalised movement direction, {x, y}, each in -1..1. */
    move() {
      const x = (right ? 1 : 0) - (left ? 1 : 0);
      const y = (down ? 1 : 0) - (up ? 1 : 0);
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len };
    },
    sprinting() {
      return sprint;
    },
    /** True while the shoot button is held, with seconds held for power. */
    shootCharge() {
      return { held: shootDown, seconds: shootHeld };
    },
    /** Advance the held-shoot timer by one step; called by the loop. */
    tickShoot(dt) {
      if (shootDown) shootHeld = Math.min(shootHeld + dt, 0.9);
    },
    /** The aim point, or null when the mouse has never moved. */
    aim() {
      return aimSeen ? aim : null;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. Only the
        flags in `mask` are taken; the rest stay queued for another consumer. */
    takeActions(mask = 0xffff) {
      const taken = actions & mask;
      actions &= ~mask;
      return taken;
    },
    /** Test and autopilot hooks: pretend a key was pressed, or set the aim. */
    inject(code) {
      press(code);
    },
    setAim(point) {
      aim = point;
      aimSeen = true;
    },
  };
}
