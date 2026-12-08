// Riverside Strikers — every tuning number, colour and piece of pitch geometry in one place.
// The game draws on a fixed 1280x720 logical field; the renderer scales it to the window,
// so no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 720 };

/** A full match lasts two minutes of play. */
export const MATCH_SECONDS = 120;

/** The fixed simulation step: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The pitch, inset from the window so the scoreboard bar fits above it. */
export const PITCH = {
  x: 64,
  y: 108,
  width: 1152,
  height: 532,
  /** Half-height of each goal mouth, in pixels. */
  goalHalf: 72,
  /** Depth of the painted goal box behind each goal line. */
  goalDepth: 26,
};

export const BALL = {
  radius: 9,
  /** Rolling friction: velocity kept each second. */
  friction: 0.4,
  /** Wall bounce keeps this much speed. */
  wallKeep: 0.62,
  /** A pass leaves the foot this fast. */
  passSpeed: 560,
  /** A shot leaves the foot between these speeds, by hold time. */
  shotMin: 640,
  shotMax: 1020,
  /** A tackle pops the ball this fast. */
  tacklePop: 260,
};

export const PLAYER = {
  radius: 17,
  /** Top running speed, pixels per second. */
  speed: 235,
  /** Sprint multiplies speed by this while stamina lasts. */
  sprintMult: 1.38,
  /** Stamina is 0..100: sprint drains, standing still refills fastest. */
  staminaMax: 100,
  sprintDrain: 34,
  regenMove: 11,
  regenIdle: 22,
  /** Below this stamina the legs will not sprint. */
  sprintFloor: 14,
  /** How close a foot must be to take the ball. */
  controlRadius: 30,
  /** How close an opponent must be to steal it. */
  tackleRadius: 26,
  /** Seconds between one player's tackles. */
  tackleCooldown: 0.9,
  /** A dribbled ball rides this far ahead of its carrier. */
  dribbleGap: 20,
};

/** Seconds a goal celebration holds the match before the next kickoff. */
export const GOAL_HOLD = 2.6;

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Riverside Strikers',
    short: 'RIV',
    kit: '#f5a623',
    kitDark: '#b97a08',
    trim: '#fff3d6',
    attacks: 1, // attacks the right-hand goal
  },
  away: {
    key: 'away',
    name: 'Dockside Rovers',
    short: 'DOC',
    kit: '#14b8a6',
    kitDark: '#0a7a6e',
    trim: '#d6fff8',
    attacks: -1, // attacks the left-hand goal
  },
};

/** Five-a-side line-ups: role, shirt number and kickoff anchor (0..1 across the pitch). */
export const LINEUP = [
  { role: 'GK', number: 1, x: 0.05, y: 0.5 },
  { role: 'DF', number: 2, x: 0.24, y: 0.24 },
  { role: 'DF', number: 3, x: 0.24, y: 0.76 },
  { role: 'FW', number: 9, x: 0.66, y: 0.32 },
  { role: 'FW', number: 10, x: 0.66, y: 0.68 },
];

export const PALETTE = {
  pitchA: '#3d9b4f',
  pitchB: '#359045',
  pitchEdge: '#e8f3e8',
  line: 'rgba(255,255,255,0.92)',
  net: 'rgba(255,255,255,0.85)',
  post: '#f8fafc',
  hud: '#101820',
  hudPanel: 'rgba(10,18,24,0.88)',
  text: '#f2f6f2',
  muted: '#9fb3a8',
  ball: '#f8fafc',
  shadow: 'rgba(0,0,0,0.28)',
  banner: '#ffd23f',
  danger: '#ff5a4e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'riverside-strikers.best';
