// F9 — legs and surfaces (pure TS): surface grip, the slide toward a far ball and rare slips on grass.
// Clay: slow start, long brake, slide 0.5–1.5 m toward a far ball. Grass: small steps (render), slow direction
// changes, no slide, rare loss of footing. Hard/indoor: quick restart, sharp stop, short slide (0.2–0.5 m)
// only when stretching for a far ball. MD F9: a slide needs the ball to be far and speed above 4 m/s.
// M1 (MOVIMENTO-REALE): movement rates (start, brake, turn) and the 1D controller used by the autopilot and the AI:
// speed follows the brake curve toward the point where the player wants to stop, so he arrives in motion and brakes
// only beyond it (hit in motion, brake after, recover).
import type { SurfaceName } from './ball.ts';
import { FOOTWORK } from '../config.ts';

export type FootProfile = {
  accel: number; // start multiplier on PLAYER.auto.accel
  brake: number; // multiplier on PLAYER.auto.brake (low on clay = long brake)
  turn: number; // extra multiplier when reversing direction (low on grass = slow direction changes)
  slideMin: number; // shortest slide (m); 0 = this surface never slides
  slideMax: number; // longest slide (m)
  slideLead: number; // m: the slide may start when the spot is at most slideMax + this away
  stretchFar: number; // > 0: slide only for a real stretch (ball line farther than this many metres)
};

export function footOf(surface: SurfaceName): FootProfile {
  return FOOTWORK.surface[surface];
}

/** M1 movement rates (m/s^2) on a surface: start from rest, brake along the same direction, change direction. */
export type MoveRates = { start: number; brake: number; turn: number };

export function moveRates(surface: SurfaceName, accel: number, brake: number): MoveRates {
  const f = footOf(surface);
  return { start: accel * f.accel, brake: brake * f.brake, turn: accel * f.accel * f.turn };
}

/** Lateral acceleration toward `targetV` from `vz`: surface start grip, slow brake or slow direction change. */
export function lateralAccel(surface: SurfaceName, baseAccel: number, vz: number, targetV: number): number {
  const r = moveRates(surface, baseAccel, baseAccel);
  const reversing = targetV * vz < 0;
  const braking = !reversing && Math.abs(targetV) < Math.abs(vz);
  return reversing ? r.turn : braking ? r.brake : r.start;
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** M1: speed allowed `gap` metres before the point where the player wants to stop (brake curve), capped at maxV. */
export function brakeSpeed(gap: number, maxV: number, brake: number): number {
  return Math.sign(gap) * Math.min(maxV, Math.sqrt(2 * brake * Math.abs(gap)));
}

export type AxisStep = { p: number; v: number };

/** M1: one axis step at the wanted velocity `vDes` (m/s): start rate to speed up, brake rate to slow down, turn rate to reverse. */
export function stepSpeed(p: number, v: number, vDes: number, maxV: number, rates: MoveRates, dt: number): AxisStep {
  const reversing = vDes * v < 0;
  const speedingUp = !reversing && Math.abs(vDes) > Math.abs(v);
  const rate = reversing ? rates.turn : speedingUp ? rates.start : rates.brake;
  const nv = clamp(v + clamp(vDes - v, -rate * dt, rate * dt), -maxV, maxV);
  return { p: p + nv * dt, v: nv };
}

/**
 * M1: one axis step toward `aim` (stop there). The wanted speed is the brake curve (never too fast to stop at the
 * aim); inside the last 2 cm it settles exactly on the aim.
 */
export function stepAxis(p: number, v: number, aim: number, maxV: number, rates: MoveRates, dt: number): AxisStep {
  const s = stepSpeed(p, v, brakeSpeed(aim - p, maxV, rates.brake), maxV, rates, dt);
  if (Math.abs(aim - s.p) < 0.02 && Math.abs(s.v) < 0.8) return { p: aim, v: 0 };
  return s;
}

/**
 * M2 manual keys with the same footwork law as the autopilot: from rest the start rate up to maxV (brake curve
 * before the limit lo/hi), the brake rate to a stop when the key is released, the turn rate to reverse.
 */
export function stepManual(p: number, v: number, dir: -1 | 0 | 1, lo: number, hi: number, maxV: number, rates: MoveRates, dt: number): AxisStep {
  if (dir !== 0) {
    const s = stepAxis(p, v, dir > 0 ? hi : lo, maxV, rates, dt);
    return { p: clamp(s.p, lo, hi), v: s.v };
  }
  if (v === 0) return { p, v: 0 };
  if ((p <= lo && v < 0) || (p >= hi && v > 0)) return { p: clamp(p, lo, hi), v: 0 };
  // released: brake at the brake rate to a stop (v^2 / (2 * brake) metres) and stay there
  const s = stepSpeed(p, v, 0, maxV, rates, dt);
  const np = clamp(s.p, lo, hi);
  return { p: np, v: np === s.p ? s.v : 0 };
}

/**
 * M2 manual keys on both axes with the footwork law of stepManual, plus a cap on the TOTAL speed and acceleration:
 * a diagonal run is no faster than a straight one, and it does not accelerate faster either. One axis at a time
 * this is exactly stepManual.
 */
export type PlanarStep = { x: number; vx: number; z: number; vz: number };
export type Box = { xLo: number; xHi: number; zLo: number; zHi: number };

/** Value between a and b (the capped position must stay on the segment from the old spot to the raw step). */
const clampStep = (v: number, a: number, b: number): number => Math.min(Math.max(a, b), Math.max(Math.min(a, b), v));

/** Rate the axis used this step: start when speeding up, brake when slowing down, turn when reversing. */
function axisRate(v0: number, v1: number, rates: MoveRates): number {
  if (v1 === v0) return 0;
  if (v0 * v1 < 0) return rates.turn;
  return Math.abs(v1) > Math.abs(v0) ? rates.start : rates.brake;
}

/**
 * GIO-2 diagonal controller rates: while both axes move, their brake curves share the planar budget (1/sqrt(2)
 * each), so stopping on the aim matches the capped deceleration (8 m/s^2 total instead of 8 per axis). The start
 * stays at the full rate: the planar wall caps the vector and splits it in proportion to what each axis asks.
 */
export function planarRates(rates: MoveRates): MoveRates {
  return { start: rates.start, brake: rates.brake * Math.SQRT1_2, turn: rates.turn };
}

/**
 * GIO-2 wall: one acceleration budget for the whole plane in every step: starts, mixed moves (one axis pushing,
 * the other braking) and braking. On a diagonal the two axis controllers used to add their pushes (6 on x and
 * 6 on z = 8.5 m/s^2) or their brakes (8 on x and 8 on z = 11.3 m/s^2); here the change of the velocity vector
 * is capped at the strongest rate the moving axes used (6 normal, 7 during the split-step burst, 8 brake, the
 * turn rate when reversing), and the total speed at maxV. The arrival snap (an axis stopping from a small speed
 * on the aim) and the F9 slide (coast = true) keep their own stop curves and do not count as acceleration.
 * A capped step moves on each axis between the old spot and the raw step (which already respects the limits),
 * so the cap never pushes past a wall, and a snap on one axis never slows the other one.
 */
export function limitPlanarAccel(
  px0: number, pz0: number, vx0: number, vz0: number,
  step: PlanarStep, rates: MoveRates, maxV: number, dt: number, coast = false,
): PlanarStep {
  let vx = step.vx;
  let vz = step.vz;
  const topRate = Math.max(rates.start, rates.brake, rates.turn);
  // Arrival snap: the axis went from a small speed to rest in one step (more than any rate allows).
  const snapX = vx === 0 && vx0 !== 0 && Math.abs(vx0) > topRate * dt + 1e-12;
  const snapZ = vz === 0 && vz0 !== 0 && Math.abs(vz0) > topRate * dt + 1e-12;
  let capped = false;
  if (!coast) {
    const dvx = snapX ? 0 : vx - vx0;
    const dvz = snapZ ? 0 : vz - vz0;
    const lim = Math.max(axisRate(vx0, vx, rates), axisRate(vz0, vz, rates)) * dt;
    const dv = Math.hypot(dvx, dvz);
    if (lim > 0 && dv > lim + 1e-12) {
      const k = lim / dv;
      if (!snapX) vx = vx0 + dvx * k;
      if (!snapZ) vz = vz0 + dvz * k;
      capped = true;
    }
  }
  const sp = Math.hypot(vx, vz);
  if (sp > maxV + 1e-12) {
    const k = maxV / sp;
    vx *= k;
    vz *= k;
    capped = true;
  }
  if (!capped) return step;
  // Position follows the capped velocity, kept between the old spot and the raw step: the raw step already
  // respects the limits (and holds the snap), so a capped step can never cross one. A snapped axis keeps its
  // snap and is left out of the other axis's position and speed.
  const px = snapX ? step.x : clampStep(px0 + vx * dt, px0, step.x);
  const pz = snapZ ? step.z : clampStep(pz0 + vz * dt, pz0, step.z);
  return { x: px, vx, z: pz, vz };
}

export function stepManual2D(
  x: number, vx: number, z: number, vz: number, dirX: number, dirZ: number, lim: Box, maxV: number, rates: MoveRates, dt: number,
): PlanarStep {
  // G3: analog stick — |dir| < 1 asks for a proportional speed; -1 / 0 / 1 behaves exactly as before.
  const want = (p: number, dir: number, lo: number, hi: number): number =>
    dir === 0 ? 0 : Math.min(1, Math.abs(dir)) * brakeSpeed((dir > 0 ? hi : lo) - p, maxV, rates.brake);
  let wx = want(x, dirX, lim.xLo, lim.xHi);
  let wz = want(z, dirZ, lim.zLo, lim.zHi);
  const w = Math.hypot(wx, wz);
  if (w > maxV) {
    wx *= maxV / w;
    wz *= maxV / w;
  }
  const one = (p: number, v: number, vDes: number, dir: number, lo: number, hi: number): AxisStep => {
    if (dir === 0) {
      if (v === 0) return { p, v: 0 };
      if ((p <= lo && v < 0) || (p >= hi && v > 0)) return { p: clamp(p, lo, hi), v: 0 };
      const s = stepSpeed(p, v, 0, maxV, rates, dt);
      const np = clamp(s.p, lo, hi);
      return { p: np, v: np === s.p ? s.v : 0 };
    }
    const s = stepSpeed(p, v, vDes, maxV, rates, dt);
    if (Math.abs(dir) >= 0.999) {
      const aim = dir > 0 ? hi : lo;
      if (Math.abs(aim - s.p) < 0.02 && Math.abs(s.v) < 0.8) return { p: aim, v: 0 };
    }
    return { p: clamp(s.p, lo, hi), v: s.v };
  };
  const sx = one(x, vx, wx, dirX, lim.xLo, lim.xHi);
  const sz = one(z, vz, wz, dirZ, lim.zLo, lim.zHi);
  return limitPlanarAccel(x, z, vx, vz, { x: sx.p, vx: sx.v, z: sz.p, vz: sz.v }, rates, maxV, dt);
}

/**
 * M1 wide ball: wanted speed toward the hit spot `gap` metres ahead (gap > 0 = before the spot, gap < 0 = past it,
 * same direction of travel). The player comes in at `hit` m/s over the last `hold` metres before the spot, then
 * brakes at `brake` and stops hit^2 / (2 * brake) metres past it. Up to maxV before the hold zone.
 */
export function hitRunSpeed(gap: number, maxV: number, brake: number, hit: number, hold: number): number {
  const db = (hit * hit) / (2 * brake); // stop distance past the spot
  const run = (d: number): number => Math.min(maxV, Math.sqrt(hit * hit + 2 * brake * Math.max(0, d - hold)));
  if (gap >= 0) return run(gap);
  if (gap >= -db) return Math.sqrt(2 * brake * (db + gap)); // past the spot: keep braking to the stop point
  return -Math.min(hit, run(-gap - db)); // spot behind: come back, at most at hit speed
}

/** M1: seconds the same controller needs to be at rest at `aim` from (p, v); `limit` when it takes longer. */
export function settleTime(p: number, v: number, aim: number, maxV: number, rates: MoveRates, dt: number, limit = 4): number {
  let x = p;
  let vel = v;
  const steps = Math.ceil(limit / dt);
  for (let i = 1; i <= steps; i++) {
    const s = stepAxis(x, vel, aim, maxV, rates, dt);
    x = s.p;
    vel = s.v;
    if (vel === 0 && x === aim) return i * dt;
  }
  return limit;
}

/**
 * GIO-2: seconds the autopilot needs to be at rest at (aimX, aimZ) from the current position and speed (m), with
 * the two axes sharing the planar acceleration and speed budget exactly as in the match loop; `limit` when longer.
 * This is the planning twin of the capped controller: no per-axis 6/8 m/s^2 assumption on a diagonal move.
 */
export function settleTime2D(
  x: number, vx: number, z: number, vz: number, aimX: number, aimZ: number, maxV: number, rates: MoveRates, dt: number, limit = 4,
): number {
  const steps = Math.ceil(limit / dt);
  for (let i = 1; i <= steps; i++) {
    // GIO-2: the autopilot uses the shared (diagonal) axis rates while both axes move, then brakes on the axis alone.
    const both = (Math.abs(aimX - x) > 0.02 || vx !== 0) && (Math.abs(aimZ - z) > 0.02 || vz !== 0);
    const axis = both ? planarRates(rates) : rates;
    const sx = stepAxis(x, vx, aimX, maxV, axis, dt);
    const sz = stepAxis(z, vz, aimZ, maxV, axis, dt);
    const st = limitPlanarAccel(x, z, vx, vz, { x: sx.p, vx: sx.v, z: sz.p, vz: sz.v }, rates, maxV, dt);
    x = st.x;
    vx = st.vx;
    z = st.z;
    vz = st.vz;
    if (vx === 0 && vz === 0 && x === aimX && z === aimZ) return i * dt;
  }
  return limit;
}

/** How far the ball line must be from the player to count as a far (difficult) ball on this surface. */
export function farDistance(surface: SurfaceName): number {
  const f = footOf(surface);
  return f.stretchFar > 0 ? f.stretchFar : FOOTWORK.farBall;
}

export type SlidePlan = { glide: number; dur: number };

/**
 * F9 slide: while chasing a far ball faster than FOOTWORK.slideMinSpeed, start a slide when the gap to the
 * spot is between slideMin and slideMax + slideLead (per surface). The slide glides `glide` metres (linear braking to a
 * stop) over `dur` seconds. Returns null when the player should keep running normally.
 */
export function planSlide(surface: SurfaceName, gap: number, vz: number, farChase: boolean): SlidePlan | null {
  const f = footOf(surface);
  if (!farChase || f.slideMax <= 0) return null;
  const speed = Math.abs(vz);
  if (speed <= FOOTWORK.slideMinSpeed) return null; // MD: slides only above 4 m/s
  if (gap * vz <= 0) return null; // only toward the ball spot
  const g = Math.abs(gap);
  if (g < f.slideMin || g > f.slideMax + f.slideLead) return null;
  const glide = Math.min(g, f.slideMax);
  return { glide, dur: (2 * glide) / speed };
}

/** Grass: every `slipEvery`-th hard direction change above slipSpeed makes the player lose footing (rare). */
export function slipsOnCut(surface: SurfaceName, cutNumber: number, speed: number): boolean {
  if (surface !== 'grass') return false;
  if (speed <= FOOTWORK.slipSpeed) return false;
  return cutNumber > 0 && cutNumber % FOOTWORK.slipEvery === 0;
}
