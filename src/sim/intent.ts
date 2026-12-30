// G1 shot intent (docs/CONTINUAZIONE.md, PARTE A §2–§3): the hold-release cycle for keyboard and pad.
// Pure TS: no DOM, no three.js, no randomness. The cycle is the same for every ball:
//   idle → PREPARAZIONE (key held) → ARMATO (released early: the command waits in memory) → SWING (starts by
//   itself at the ideal release time t*) → IMPATTO → RECUPERO.
// The module also holds the prediction of the ideal release time and the «hook»: when the predicted hit spot is
// within the difficulty radius, the autopilot's own feet (autoMove.ts / footwork.ts) take the last steps.
// Timing is judged on the RELEASE error around t*, not on the swing start: the swing always starts at t*.
import { ASSIST, INTENT, NET_SPEC, PLAYER, SHOT, spaceOf } from '../config.ts';
import { predictArrival, type Difficulty } from './ai.ts';
import { newAutoMove, type AutoMoveView } from './autoMove.ts';
import { planStance } from './autoDepth.ts';
import type { SwingType } from '../net/protocol.ts';

export type IntentState = {
  shot: SwingType; // shot type latched at the early release (armed) for the coming swing
  armed: boolean; // released early: the command waits in memory and swings by itself at relT
  armedAt: number; // s: match clock at the early release (memory limit INTENT.memory from here)
  targetId: number; // ball flight the preparation / hook refers to (-1 = none)
  relT: number; // s: ideal release time on the match clock (NaN = no playable ball predicted)
  predAt: number; // s: next prediction refresh
  relErr: number; // s: release error latched at release (negative = early)
  power: number; // 0..1: power latched at the early release
  hookId: number; // ball flight the auto-steps are hooked to (-1 = none)
  hookAt: number; // s: next hook check
  swBall: number; // ball flight of the last swing started by this cycle (-1 = none)
  swErr: number; // s: release error of that swing (0 = released at the ideal moment or held through)
  swHeld: boolean; // that swing started while the key was still held (at most «Buono»)
};

export function newIntent(): IntentState {
  return {
    shot: 'topspin', armed: false, armedAt: 0, targetId: -1, relT: NaN, predAt: 0, relErr: 0, power: 0,
    hookId: -1, hookAt: 0, swBall: -1, swErr: 0, swHeld: false,
  };
}

export function resetIntent(v: IntentState): void {
  Object.assign(v, newIntent());
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export type HitSpot = { x: number; z: number };

/** Predicted crossing of the racket plane at `planeX`, or null when the ball is not playable there (no prediction,
 *  height outside PLAYER.minHeight..maxHeight, or too far to the side for the court space). */
function planeArrival(view: AutoMoveView, planeX: number, volley: boolean): { t: number; y: number; z: number } | null {
  const hp = predictArrival(view.ball, view, NET_SPEC, 5, view.surface, 0, planeX, volley);
  if (!hp || hp.y < PLAYER.minHeight || hp.y > PLAYER.maxHeight) return null;
  if (Math.abs(hp.z) > spaceOf(view.surface).zLimit + PLAYER.auto.offset) return null;
  return hp;
}

/**
 * Where the assist would meet the ball, when it is playable: the autopilot's own stance (planStance: step in for a
 * short ball, back up for a deep one) and the point where the ball crosses that racket plane, leaving the ball
 * PLAYER.auto.offset to the side (never on the body). Returns null for an out ball or an unplayable height.
 */
export function hitSpot(view: AutoMoveView, playerX: number, volley: boolean): HitSpot | null {
  const space = spaceOf(view.surface);
  const tmp = newAutoMove();
  planStance(tmp, playerX, view, 0, PLAYER.x, PLAYER.contactX, space);
  const hp = planeArrival(view, tmp.stanceX + PLAYER.contactX, volley);
  if (!hp) return null;
  const side = hp.z >= 0 ? 1 : -1;
  return { x: tmp.stanceX, z: clamp(hp.z - side * PLAYER.auto.offset, -space.zLimit, space.zLimit) };
}

/** Distance (m) from the player to the spot where he would meet the ball. */
export function spotDistance(spot: HitSpot, playerX: number, playerZ: number): number {
  return Math.hypot(spot.x - playerX, spot.z - playerZ);
}

/** G7: is the incoming ball predicted to cross the racket plane inside the lateral reach of the player, at the
 *  `restZ` where he will be once he stops (his current z plus the braking slide)? Height and court limits are
 *  checked by planeArrival. */
export function inRacketBoxNow(view: AutoMoveView, playerX: number, restZ: number, volley: boolean): boolean {
  const hp = planeArrival(view, playerX + PLAYER.contactX, volley);
  return hp !== null && Math.abs(hp.z - restZ) <= PLAYER.reachZ;
}

/**
 * Ideal release time on the match clock: the moment the swing must start so that the impact lands on the sweet
 * spot (contactSweet before the ball crosses the player's racket plane). NaN when the ball will not cross that
 * plane at playable height (out, net, double bounce, too low or too high).
 */
export function idealRelease(view: AutoMoveView, playerX: number, now: number, volley: boolean): number {
  const hp = planeArrival(view, playerX + PLAYER.contactX, volley);
  return hp ? now + hp.t - PLAYER.swing.contactSweet : NaN;
}

/**
 * Signed timing error (-1..1) of a release, from the distance to the ideal release time:
 *   |err| ≤ perfectMs → «Perfetto» (|dev| ≤ perfectDev); ≤ goodMs → «Buono» (≤ labelDev); then «Debole»,
 *   early (negative) or late (positive).
 * Held through the ideal moment (no release): the swing is the auto swing, at most «Buono» (no side pull).
 */
export function releaseDev(errS: number, difficulty: Difficulty, held: boolean): number {
  const A = ASSIST[difficulty];
  const T = SHOT.timing;
  const W = A.perfectMs / 1000;
  const G = A.goodMs / 1000;
  const a = Math.abs(errS);
  let t: number;
  if (a <= W) t = T.perfectDev * (a / W);
  else if (a <= G) t = T.perfectDev + (T.labelDev - T.perfectDev) * ((a - W) / (G - W));
  else t = T.labelDev + (1 - T.labelDev) * Math.min(1, (a - G) / G);
  if (held) t = Math.max(t, T.perfectDev + 0.01);
  return (errS < 0 ? -1 : 1) * Math.min(1, t);
}

/** Is the released command still inside the memory time? */
export function inMemory(armedAt: number, now: number): boolean {
  return now <= armedAt + INTENT.memory;
}
