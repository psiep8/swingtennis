// Visual spin of the ball (A4): the simulation gives the true angular velocity w (rad/s, court axes: x along the court,
// y up, z across). On screen the ball turns at a fraction of it (15-25 %, here 20 %) about the SAME axis, at most
// 8 turns per second, so topspin rolls forward, slice rolls backward and the seam can be read in slow-motion replays.
// Pure numbers (a quaternion as a plain object): no three.js, tested in tests/ballSpin.test.ts.
export type V3 = { x: number; y: number; z: number };
export type Q4 = { x: number; y: number; z: number; w: number };

export const SPIN_VISUAL_SCALE = 0.2; // shows 20 % of the true spin (A4: "0.15-0.25 di quella vera, al massimo 8 giri al secondo")
export const SPIN_VISUAL_MAX_TURNS = 8; // turns per second on screen
const TAU = Math.PI * 2;

/** Screen angular velocity: same axis as w, scaled down; magnitude capped at SPIN_VISUAL_MAX_TURNS turns/s. */
export function visualSpin(w: V3, scale = SPIN_VISUAL_SCALE): V3 {
  const mag = Math.hypot(w.x, w.y, w.z);
  if (mag < 1e-6) return { x: 0, y: 0, z: 0 };
  const k = Math.min(scale, (SPIN_VISUAL_MAX_TURNS * TAU) / mag);
  return { x: w.x * k, y: w.y * k, z: w.z * k };
}

/** Turns per second the ball shows on screen for a true spin w (for tests and readouts). */
export function visualTurns(w: V3, scale = SPIN_VISUAL_SCALE): number {
  const v = visualSpin(w, scale);
  return Math.hypot(v.x, v.y, v.z) / TAU;
}

export function identityQ(): Q4 {
  return { x: 0, y: 0, z: 0, w: 1 };
}

/** Rotate q in world space about the axis of wVis by |wVis| * dt (left multiplication: the axis stays the court's). */
export function stepQuat(q: Q4, wVis: V3, dt: number): Q4 {
  const mag = Math.hypot(wVis.x, wVis.y, wVis.z);
  if (mag < 1e-9 || dt <= 0) return q;
  const half = (mag * dt) / 2;
  const s = Math.sin(half) / mag;
  const d = { x: wVis.x * s, y: wVis.y * s, z: wVis.z * s, w: Math.cos(half) };
  const out = {
    x: d.w * q.x + d.x * q.w + d.y * q.z - d.z * q.y,
    y: d.w * q.y - d.x * q.z + d.y * q.w + d.z * q.x,
    z: d.w * q.z + d.x * q.y - d.y * q.x + d.z * q.w,
    w: d.w * q.w - d.x * q.x - d.y * q.y - d.z * q.z,
  };
  const n = Math.hypot(out.x, out.y, out.z, out.w) || 1;
  return { x: out.x / n, y: out.y / n, z: out.z / n, w: out.w / n };
}

/** Rotate a vector v by q (for tests: where a point on the ball surface travels). */
export function rotateVec(q: Q4, v: V3): V3 {
  const tx = 2 * (q.y * v.z - q.z * v.y);
  const ty = 2 * (q.z * v.x - q.x * v.z);
  const tz = 2 * (q.x * v.y - q.y * v.x);
  return {
    x: v.x + q.w * tx + (q.y * tz - q.z * ty),
    y: v.y + q.w * ty + (q.z * tx - q.x * tz),
    z: v.z + q.w * tz + (q.x * ty - q.y * tx),
  };
}
