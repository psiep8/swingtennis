// Leg geometry of the character in the canonical frame (+x forward, +y up, +z right): distance between shins and
// between feet, and the M2 anti-crossing guard (MOVIMENTO-REALE.md P2): if the legs touch or the feet cross,
// move the support aside. Pure math on mocap frames; no three.js. Same thresholds as tools/bench/probes.mjs.
import type { Frame } from './mocapClips.ts';

export type P3 = [number, number, number];

const sub = (a: P3, b: P3): P3 => [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
const dot = (a: P3, b: P3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const along = (a: P3, b: P3, k: number): P3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dist = (a: P3, b: P3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Closest distance between two 3D segments (clamped parameters). */
export function segGap(p1: P3, q1: P3, p2: P3, q2: P3): number {
  const d1 = sub(p1, q1);
  const d2 = sub(p2, q2);
  const r = sub(p1, p2);
  const a = dot(d1, d1);
  const e = dot(d2, d2);
  const f = dot(d2, r);
  let s: number;
  let t: number;
  if (a <= 1e-12 && e <= 1e-12) return dist(p1, p2);
  if (a <= 1e-12) {
    s = 0;
    t = Math.min(1, Math.max(0, f / e));
  } else {
    const c = dot(d1, r);
    if (e <= 1e-12) {
      t = 0;
      s = Math.min(1, Math.max(0, -c / a));
    } else {
      const b = dot(d1, d2);
      const den = a * e - b * b;
      s = den > 1e-12 ? Math.min(1, Math.max(0, (b * f - c * e) / den)) : 0;
      t = (b * s + f) / e;
      if (t < 0) {
        t = 0;
        s = Math.min(1, Math.max(0, -c / a));
      } else if (t > 1) {
        t = 1;
        s = Math.min(1, Math.max(0, (b - c) / a));
      }
    }
  }
  return dist(along(p1, d1, s), along(p2, d2, t));
}

export const MIN_GAP = 0.05; // shin-shin or foot-foot gap under this = legs touch
export const CROSS_GAP = 0.05; // left ankle more than this to the right of the right ankle = crossed feet

export type LegGap = { shin: number; foot: number; gap: number; crossed: boolean };

/** Shin and foot clearance of one mocap frame and whether the feet are crossed. */
export function frameLegGap(f: Frame): LegGap {
  const shin = segGap(f.lKnee, f.lAnkle, f.rKnee, f.rAnkle);
  const foot = segGap(f.lAnkle, f.lToe, f.rAnkle, f.rToe);
  const crossed = f.lAnkle[2] - f.rAnkle[2] > CROSS_GAP && Math.abs(f.lAnkle[0] - f.rAnkle[0]) < 0.45;
  return { shin, foot, gap: Math.min(shin, foot), crossed };
}

/**
 * M2/M4 anti-crossing guard: when shins or feet touch (gap < MIN_GAP) or the feet cross, move the support:
 * shift both feet apart along z (ankle and toe, knees stay) until the gap is MIN_GAP + 1 cm and the left foot is
 * at least MIN_GAP + 1 cm on its own side of the right one. The shift goes smoothly to zero as the legs
 * separate (no jump on the frames next to the threshold). The rig retargeter only copies bone directions, so
 * moving the ankle is a new shin direction (leg IK on the rig).
 */
export function keepFeetApart(f: Frame): Frame {
  let out = f;
  for (let i = 0; i < 8; i++) {
    const g = frameLegGap(out);
    const bySide = MIN_GAP + 0.01 - (out.rAnkle[2] - out.lAnkle[2]); // z order: left ankle on its own side
    const byGap = 2 * Math.max(0, MIN_GAP + 0.01 - g.gap); // shins/feet clearance
    const dz = Math.min(0.12, Math.max(bySide, byGap));
    if (dz <= 5e-4) break;
    const next: Frame = { ...out };
    const half = dz / 2;
    next.lAnkle = [out.lAnkle[0], out.lAnkle[1], out.lAnkle[2] - half];
    next.rAnkle = [out.rAnkle[0], out.rAnkle[1], out.rAnkle[2] + half];
    if (out.lToe) next.lToe = [out.lToe[0], out.lToe[1], out.lToe[2] - half];
    if (out.rToe) next.rToe = [out.rToe[0], out.rToe[1], out.rToe[2] + half];
    out = next;
  }
  return out;
}
