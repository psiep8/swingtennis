// Pure math for the debug view (MOVIMENTO-REALE.md, P6): foot plants with step and stride lengths, body and racket
// speed samples, swing peaks. No DOM, no three.js: it can be tested in Node.

export type Vec3 = { x: number; y: number; z: number };
export type Foot = Vec3;
/** A footprint: 'step' = the foot lands (or first stands), 'drag' = the foot slides on the ground while low. */
export type Plant = { x: number; z: number; t: number; side: 0 | 1; kind: 'step' | 'drag'; step: number | null; stride: number | null };
export type FootTracker = { plants: Plant[]; update(t: number, left: Foot, right: Foot): Plant[]; reset(): void };

/** Plant thresholds (metres, seconds). */
export const PLANT = {
  footY: 0.075, // a toe below this height is on the ground (ankle bones sit at ~0.15 m even when planted)
  moveOff: 0.1, // a low foot that slides this far leaves a drag print
  maxGapS: 4, // a step older than this is not linked to the previous one
  maxStep: 3, // longer "steps" are teleports or poses: ignored
  maxStride: 6,
  keep: 240,
};

export function createFootTracker(): FootTracker {
  const plants: Plant[] = [];
  const low: ({ x: number; z: number } | null)[] = [null, null]; // where each foot is while it stays on the ground
  const lastTouch: (Plant | null)[] = [null, null]; // last step print of each foot
  const touch = (side: 0 | 1, x: number, z: number, t: number, kind: Plant['kind']): Plant => {
    let step: number | null = null;
    let stride: number | null = null;
    if (kind === 'step') {
      const own = lastTouch[side];
      const opp = lastTouch[side === 0 ? 1 : 0];
      if (opp && t - opp.t <= PLANT.maxGapS) {
        const d = Math.hypot(x - opp.x, z - opp.z);
        step = d <= PLANT.maxStep ? d : null;
      }
      if (own && t - own.t <= PLANT.maxGapS) {
        const d = Math.hypot(x - own.x, z - own.z);
        stride = d <= PLANT.maxStride ? d : null;
      }
    }
    const p: Plant = { x, z, t, side, kind, step, stride };
    plants.push(p);
    if (plants.length > PLANT.keep) plants.shift();
    if (kind === 'step') lastTouch[side] = p;
    return p;
  };
  const foot = (side: 0 | 1, f: Foot, t: number, out: Plant[]): void => {
    if (f.y > PLANT.footY) {
      low[side] = null; // lifted: the next landing is a new step
      return;
    }
    const cur = low[side];
    if (!cur) {
      low[side] = { x: f.x, z: f.z };
      out.push(touch(side, f.x, f.z, t, 'step'));
      return;
    }
    if (Math.hypot(f.x - cur.x, f.z - cur.z) > PLANT.moveOff) {
      low[side] = { x: f.x, z: f.z };
      out.push(touch(side, f.x, f.z, t, 'drag'));
    }
  };
  return {
    plants,
    update(t, left, right) {
      const out: Plant[] = [];
      foot(0, left, t, out);
      foot(1, right, t, out);
      return out;
    },
    reset() {
      plants.length = 0;
      low[0] = low[1] = null;
      lastTouch[0] = lastTouch[1] = null;
    },
  };
}

/** Shortest signed turn from one yaw to the next (radians, -PI..PI): no jump at the wrap-around. */
export function angleDelta(prev: number, next: number): number {
  let d = next - prev;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d <= -Math.PI) d += 2 * Math.PI;
  return d;
}

/** Yaw (radians) of the line a -> b on the horizontal plane: turns about the vertical axis change it. */
export function yawOf(a: Vec3, b: Vec3): number {
  return Math.atan2(b.z - a.z, b.x - a.x);
}

/** One frame of the swing readout: hip and chest turn (deg/s), hand and racket tip speed (m/s). */
export type SwingSample = { t: number; hip: number; chest: number; hand: number; racket: number };
export type PeakName = 'hip' | 'chest' | 'hand' | 'racket';
/** Peak value and its time relative to impact (s, negative = before impact). */
export type Peak = { value: number; at: number };
export type SwingPeaks = { hip: Peak; chest: Peak; hand: Peak; racket: Peak; order: PeakName[] };

export type SamplerState = { t: number; hipYaw: number; chestYaw: number; hand: Vec3; racket: Vec3 } | null;

/** Turn the previous and current joint data into a speed sample; null when the gap is unusable or a teleport. */
export function stepSampler(prev: SamplerState, t: number, hipYaw: number, chestYaw: number, hand: Vec3, racket: Vec3): { sample: SwingSample | null; state: SamplerState } {
  const cur = { t, hipYaw, chestYaw, hand: { x: hand.x, y: hand.y, z: hand.z }, racket: { x: racket.x, y: racket.y, z: racket.z } };
  if (!prev) return { sample: null, state: cur };
  const dt = t - prev.t;
  if (dt <= 1e-4 || dt > 0.25) return { sample: null, state: cur };
  // Slow-motion replays advance 4 ms per frame: wait for at least 6 ms so tiny pose blends are not read as speed.
  if (dt < 0.006) return { sample: null, state: prev };
  const dh = Math.hypot(hand.x - prev.hand.x, hand.y - prev.hand.y, hand.z - prev.hand.z);
  const dr = Math.hypot(racket.x - prev.racket.x, racket.y - prev.racket.y, racket.z - prev.racket.z);
  // Too fast for a human swing: a cut, a new point or a replay jump. Skip the sample and restart from here.
  if (dh > 30 * dt + 0.4 || dr > 45 * dt + 0.4) return { sample: null, state: cur };
  const deg = 180 / Math.PI;
  return {
    sample: {
      t,
      hip: (Math.abs(angleDelta(prev.hipYaw, hipYaw)) * deg) / dt,
      chest: (Math.abs(angleDelta(prev.chestYaw, chestYaw)) * deg) / dt,
      hand: dh / dt,
      racket: dr / dt,
    },
    state: cur,
  };
}

/** Peaks of the four quantities in [impactT - before, impactT + after], in time order (earliest first). */
export function swingPeaks(samples: SwingSample[], impactT: number, before = 0.4, after = 0.35): SwingPeaks | null {
  const win = samples.filter((s) => s.t >= impactT - before && s.t <= impactT + after);
  if (win.length < 3) return null;
  const pick = (k: PeakName): Peak => {
    let best = win[0]!;
    for (const s of win) if (Math.abs(s[k]) > Math.abs(best[k])) best = s;
    return { value: Math.abs(best[k]), at: Math.round((best.t - impactT) * 1000) / 1000 };
  };
  const hip = pick('hip');
  const chest = pick('chest');
  const hand = pick('hand');
  const racket = pick('racket');
  const list: [PeakName, Peak][] = [['hip', hip], ['chest', chest], ['hand', hand], ['racket', racket]];
  const order = list.slice().sort((a, b) => a[1].at - b[1].at).map(([n]) => n);
  return { hip, chest, hand, racket, order };
}
