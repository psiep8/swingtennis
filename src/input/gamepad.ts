// Gamepad / joystick input (browser Gamepad API, standard mapping): works with any pad the browser exposes as a
// standard gamepad (PlayStation via DS4Windows or native, Xbox, Switch Pro, Logitech, 8BitDo...). The first connected
// pad drives everything: TV menu and character creator (D-pad or left stick + Cross = OK, Circle = back), match play
// (left stick or D-pad to move, face buttons held to charge and released to hit, like the keyboard), and the camera /
// replay shortcuts (Share/Select = next view, Options/Start = TV direction, R3 = replay, L3 = hide/show the interface).
// No DOM, no three.js: it only polls navigator.getGamepads() once per frame from main.ts.
import type { MenuKey, SwingType } from '../net/protocol.ts';

export type PadMode = 'game' | 'menu' | 'creator';
export type PadAction = 'camNext' | 'tv' | 'replay' | 'toggleUi';
export type PadEvent = { kind: 'menu'; key: MenuKey } | { kind: 'back' } | { kind: 'action'; action: PadAction };
export type PadSwing = { shot: SwingType; holdMs: number };

export type GamepadInput = {
  /** Poll the pad once per frame; returns the menu keys and shortcut actions that happened since the last poll. */
  poll(dtMs: number, mode: PadMode): PadEvent[];
  /** Name of the connected pad, or null. */
  name(): string | null;
  connected(): boolean;
  move(): -1 | 0 | 1; // sideways: -1 left, +1 right (+z)
  moveX(): -1 | 0 | 1; // along the court: +1 forward toward the net, -1 back
  heldShot(): SwingType | null; // shot button held down (charging)
  consumeSwing(): PadSwing | null; // shot button released since the last call
  consumeToss(): boolean; // M5 serve: stick / D-pad up (or RB / R1) pressed since the last call (toss the ball)
  dispose(): void;
};

// Standard mapping (https://w3c.github.io/gamepad/#remapping): 0 A/Cross, 1 B/Circle, 2 X/Square, 3 Y/Triangle,
// 4 LB/L1, 5 RB/R1, 8 Back/Share, 9 Start/Options, 10 L3, 11 R3, 12..15 D-pad up/right/down/left.
const SHOT_BUTTONS: readonly { button: number; shot: SwingType }[] = [
  { button: 0, shot: 'topspin' }, // Cross / A
  { button: 1, shot: 'slice' }, // Circle / B
  { button: 2, shot: 'flat' }, // Square / X
  { button: 3, shot: 'lob' }, // Triangle / Y
  { button: 4, shot: 'drop' }, // L1 / LB
];
const DEAD = 0.35; // left stick dead zone
const REPEAT_DELAY = 380; // ms before a held direction starts repeating
const REPEAT_EVERY = 140; // ms between repeats

type Dir = { x: -1 | 0 | 1; y: -1 | 0 | 1 };
type Repeat = { dir: { x: -1 | 0 | 1; y: -1 | 0 | 1 }; at: number };

function activePad(): Gamepad | null {
  if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return null;
  let fallback: Gamepad | null = null;
  for (const p of navigator.getGamepads()) {
    if (!p || !p.connected || p.buttons.length < 16 || p.axes.length < 2) continue;
    if (p.mapping === 'standard') return p;
    if (!fallback) fallback = p; // non-standard pad still exposes the same button order on most browsers
  }
  return fallback;
}

const digit = (v: number): -1 | 0 | 1 => (v > DEAD ? 1 : v < -DEAD ? -1 : 0);

export function createGamepad(): GamepadInput {
  let prevButtons: boolean[] = [];
  let held: { button: number; shot: SwingType; t0: number } | null = null;
  let swing: PadSwing | null = null;
  let toss = false;
  let prevUp = false; // stick / D-pad up was held on the previous poll (toss on the rising edge only)
  let stick: Dir = { x: 0, y: 0 };
  let repeat: Repeat = { dir: { x: 0, y: 0 }, at: 0 };
  let lastMode: PadMode | null = null;
  let padName: string | null = null;

  const now = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now());

  return {
    poll(dtMs: number, mode: PadMode) {
      const events: PadEvent[] = [];
      const pad = activePad();
      padName = pad ? pad.id : null;
      if (!pad) {
        prevButtons = [];
        held = null;
        toss = false;
        prevUp = false;
        stick = { x: 0, y: 0 };
        repeat = { dir: { x: 0, y: 0 }, at: 0 };
        lastMode = null;
        return events;
      }
      const t = now();
      const down = pad.buttons.map((b) => b.pressed || b.value > 0.5);
      const was = (i: number): boolean => prevButtons[i] === true;
      const hit = (i: number): boolean => down[i] === true && !was(i);
      const up = (i: number): boolean => down[i] !== true && was(i);

      // Left stick + D-pad as one digital direction (the game moves on -1/0/1 like the keyboard).
      const sx = digit(pad.axes[0] ?? 0);
      const sy = digit(pad.axes[1] ?? 0);
      const dpX = ((down[13] ? 1 : 0) - (down[15] ? 1 : 0)) as -1 | 0 | 1;
      const dpY = ((down[14] ? 1 : 0) - (down[12] ? 1 : 0)) as -1 | 0 | 1;
      const dir: Dir = {
        x: (dpX !== 0 ? dpX : sx) as -1 | 0 | 1,
        y: (dpY !== 0 ? dpY : sy) as -1 | 0 | 1,
      };
      stick = dir;

      if (mode !== lastMode) {
        // Mode changed (menu -> game): whatever is still pressed must be released before it counts again, so the
        // Cross that started the match never starts a charge and the stick that moved the menu does not run.
        prevButtons = down.slice();
        held = null;
        repeat = { dir: { x: 0, y: 0 }, at: 0 };
        prevUp = dir.y < 0; // stick / D-pad up = forward (negative y)
        lastMode = mode;
        if (mode === 'game') return events;
      }

      if (mode === 'game') {
        // Shot buttons: press = charge (one at a time, first one wins), release = swing with its hold time.
        for (const sb of SHOT_BUTTONS) {
          if (hit(sb.button) && !held) held = { button: sb.button, shot: sb.shot, t0: t };
        }
        if (held && up(held.button)) {
          swing = { shot: held.shot, holdMs: Math.max(0, t - held.t0) };
          held = null;
        }
        // Toss the ball for the serve (M5): stick / D-pad up (on the rising edge) or RB / R1.
        const upNow = dir.y < 0;
        if (hit(5) || (upNow && !prevUp)) toss = true;
        prevUp = upNow;
        // Shortcuts on the pad (same as the keyboard's C / 0 or T / R / H).
        if (hit(8)) events.push({ kind: 'action', action: 'camNext' });
        if (hit(9)) events.push({ kind: 'action', action: 'tv' });
        if (hit(11)) events.push({ kind: 'action', action: 'replay' });
        if (hit(10)) events.push({ kind: 'action', action: 'toggleUi' });
      } else {
        held = null; // no charging while a menu is open
        // Menu navigation: immediate on a new direction, then auto-repeat while it is held.
        const changed = dir.x !== repeat.dir.x || dir.y !== repeat.dir.y;
        if (dir.x !== 0 || dir.y !== 0) {
          if (changed) {
            if (dir.x !== 0) events.push({ kind: 'menu', key: dir.x > 0 ? 'right' : 'left' });
            if (dir.y !== 0) events.push({ kind: 'menu', key: dir.y > 0 ? 'down' : 'up' });
            repeat = { dir, at: t + REPEAT_DELAY };
          } else if (t >= repeat.at) {
            if (dir.x !== 0) events.push({ kind: 'menu', key: dir.x > 0 ? 'right' : 'left' });
            if (dir.y !== 0) events.push({ kind: 'menu', key: dir.y > 0 ? 'down' : 'up' });
            repeat.at = t + REPEAT_EVERY;
          }
        } else if (changed) {
          repeat = { dir, at: 0 };
        }
        if (hit(0)) events.push({ kind: 'menu', key: 'ok' }); // Cross / A
        if (hit(1)) events.push({ kind: 'back' }); // Circle / B
      }

      prevButtons = down;
      void dtMs;
      return events;
    },
    name: () => padName,
    connected: () => padName !== null,
    move: () => (lastMode === 'game' ? stick.x : 0),
    moveX: () => (lastMode === 'game' ? ((-stick.y) as -1 | 0 | 1) : 0), // stick up (-1) = forward (+1)
    heldShot: () => (lastMode === 'game' ? (held?.shot ?? null) : null),
    consumeSwing() {
      const s = swing;
      swing = null;
      return s;
    },
    consumeToss() {
      const t = toss;
      toss = false;
      return t;
    },
    dispose() {
      prevButtons = [];
      held = null;
      swing = null;
      toss = false;
      prevUp = false;
      stick = { x: 0, y: 0 };
    },
  };
}

/** True if any pad is connected right now (for the hint line / diagnostics). */
export function anyPadConnected(): boolean {
  return activePad() !== null;
}
