// G5 (CONTINUAZIONE.md, Parte A §6): how hard the incoming ball is, and how the preparation affects the error.
// Pure TS, no DOM, no randomness. Shared by the human and the AI (no hidden advantages).
import { SHOT } from '../config.ts';

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export type BallDifficulty = {
  p: number; // 0..1 overall difficulty of the incoming ball
  fast: number; // horizontal speed over the rally range (0 below 14 m/s, 1 at 28 m/s and above)
  top: number; // heavy topspin
  high: number; // ball above the shoulder
  lowSlice: number; // low backspin ball
  body: number; // ball close to the body line
};

/**
 * Difficulty of the incoming ball (v, w in ball axes; ballY at the contact; relZ = ball z − player z):
 *  - fast ball (narrower reaction time);
 *  - heavy topspin, high above the shoulder;
 *  - low slice;
 *  - ball on the body (small lateral distance).
 * A slow or still ball is never difficult (p = 0), so feeds and tests keep the base values.
 */
export function incomingDifficulty(v: { x: number; y: number; z: number }, w: { x?: number; y?: number; z: number }, ballY: number, relZ: number): BallDifficulty {
  const speed = Math.hypot(v.x, v.z);
  const fast = clamp((speed - 14) / 14, 0, 1);
  const wTop = -Math.sign(v.x || 1) * w.z; // positive = topspin for a ball flying toward the player
  const top = clamp((wTop - 80) / 200, 0, 1);
  const high = clamp((ballY - 1.35) / 0.8, 0, 1);
  const lowSlice = clamp((0.75 - ballY) / 0.55, 0, 1) * clamp((-wTop - 40) / 160, 0, 1);
  const body = 1 - clamp(Math.abs(relZ) / 0.55, 0, 1);
  const p = clamp(fast * (0.45 + 0.2 * top + 0.15 * high + 0.1 * lowSlice + 0.2 * body), 0, 1);
  return { p, fast, top, high, lowSlice, body };
}

/** G5 preparation factor on the aim error: prep 0 = hit at the last moment (×(1 + prepGain/2)), 1 = full charge (×(1 − prepGain/2)); 0.5 = 1. */
export function prepFactor(prep: number | undefined): number {
  if (prep === undefined) return 1;
  return 1 + SHOT.aim.prepGain * (0.5 - clamp(prep, 0, 1));
}
