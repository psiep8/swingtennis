// Facing toward the ball, frontal run and leg cross-fade: helpers shared by player.ts and footSlip.ts (pure math).
// Canonical frame: +x forward (toward the net), +y up, +z right. yaw = turn toward the character's right (+z).
import { clamp, ease, type Vec3 } from './anim.ts';
import { PLAYER } from '../config.ts';
import { ANKLE_FLOOR } from './stride.ts';
import { mixFrames, type Frame } from './mocapClips.ts';

export const CLIP_ANKLE = 0.08; // standing ankle height the retargeter assumes for the mocap clips (m)

export const FACE = {
  behind: 1.75, // rad (~100 deg): the ball is behind the player: turn right around to face it (tweener / back lob)
  farSide: 2.2, // m: ball farther than this to the side while coming: turn and run toward it (frontal run)
  maxRun: 1.4, // rad (~80 deg): widest turn of the run toward a ball on the side
  rate: 9, // rad/s: how fast the body turns
};

/**
 * Yaw target (rad, + = toward the character's right) so that the player faces the ball:
 * - ball passed behind the player: turn right around and face it (tweener / backward lob);
 * - ball coming far to one side: turn toward it and run frontally (the long run along the baseline);
 * - otherwise: face the net (short sideways moves stay a shuffle facing the net, strokes face the net).
 * ballAng = atan2(ball.z - z, ball.x - x) in the character's canonical frame; sideDist = |ball.z - z|.
 */
export function faceTarget(ballAng: number, sideDist: number, incoming: boolean, swinging: boolean, serveT: number): number {
  if (serveT >= 0) return 0;
  if (incoming && Math.abs(ballAng) > FACE.behind) return ballAng;
  if (swinging) return 0;
  if (incoming && sideDist > FACE.farSide) return clamp(ballAng, -FACE.maxRun, FACE.maxRun);
  return 0;
}

/** Turn `yaw` toward `target` by at most FACE.rate * dt radians this frame. */
export function stepYaw(yaw: number, target: number, dt: number): number {
  const d = target - yaw;
  const m = FACE.rate * dt;
  return Math.abs(d) <= m ? target : yaw + Math.sign(d) * m;
}

// m/s²: the view's speed changes at most this fast. The autopilot's 2 cm arrival snap reads as 4.85 m/s in one
// step (1160 m/s²); real moves are far below (start and turn 24 m/s², a slide v²/(2·glide), 18 in the collaudo
// slides), except a hard direction change on the run (0.5 m/s in one step), which is trimmed by half for that one step.
export const VEL_ACC = 60;
/** Speed of one axis from the position step (raw, m/s). A jump too big to be a move (rewind, a reset on a new point)
 *  gives 0; otherwise the change from the previous speed is capped at VEL_ACC, so the autopilot's 2 cm arrival snap
 *  (stepAutoMove: 2 cm in one 1/240 s step = 4.85 m/s) does not read as a sprint for one frame. */
export function trackSpeed(prev: number, raw: number, span: number): number {
  if (Math.abs(raw) > PLAYER.speed * 2) return 0;
  const m = VEL_ACC * span;
  return prev + clamp(clamp(raw, -PLAYER.speed, PLAYER.speed) - prev, -m, m);
}

/** Canonical court velocities -> body frame (rotated by yaw): forward and right speeds (m/s) for the gait clips.
 *  The stride engine works in world coordinates (x, z, yaw), so the planted feet stay in the world. */
export function bodyVel(vx: number, vz: number, yaw: number): { forward: number; right: number } {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return { forward: vx * c + vz * s, right: -vx * s + vz * c };
}

const LEG_KEYS = /^(hips|[lr](Hip|Knee|Ankle|Heel|Toe))/;

/** Legs (hips and leg joints) from `a` to `b` by u; the other joints stay those of `b`. */
export function mixLegs(a: Frame, b: Frame, u: number): Frame {
  const out: Frame = { ...b };
  for (const j of Object.keys(a)) {
    if (!LEG_KEYS.test(j) || !a[j] || !b[j]) continue;
    out[j] = mixFrames({ p: a[j]! }, { p: b[j]! }, u).p;
  }
  return out;
}

/**
 * Root-height calibration (ankleRest for the retargeter) of the legs under a mocap stroke frame, so the lowest foot
 * stays on the floor: the frame's legs are a mix of the stroke clip legs (weight 1 - u, clip rest CLIP_ANKLE) and the
 * run legs (weight u: mocap run clip or stride legs; during their cross-fade w = LegMixer.w, 0 = clip run, 1 = stride).
 * The retargeter lifts the body by (ankle - ankleRest) * k: ignoring the mix weight u left the clip foot sunk into
 * the court while a slow run (0.3-0.6 m/s, u < 1) blended the stroke clip with stride legs.
 */
export function legAnkleRest(cur: 'clip' | 'stride', w: number, u: number): number {
  const run = cur === 'stride' ? CLIP_ANKLE + (ANKLE_FLOOR - CLIP_ANKLE) * w : ANKLE_FLOOR + (CLIP_ANKLE - ANKLE_FLOOR) * w;
  return CLIP_ANKLE + (run - CLIP_ANKLE) * u;
}

export const LEG_MIX = 0.12; // s: cross-fade between two leg sources (mocap gait clip <-> procedural stride)
export type LegMixState = {
  lastKey: string | null; last: Frame | null; prev: Frame | null; t: number; w: number;
  lastAnkle: number; prevAnkle: number;
};
export type LegMixer = {
  /** `ankle` = standing ankle height of this leg source (CLIP_ANKLE for mocap clips, ANKLE_FLOOR for the stride). */
  mix(key: string | null, legs: Frame, dt: number, ankle?: number): Frame; reset(): void;
  readonly w: number; readonly ankle: number; snapshot(): LegMixState; restore(s: LegMixState): void;
};

/** Cross-fade between leg sources: when `key` (the source name) changes, blend from the last frame of the old
 *  source to the new one over LEG_MIX. reset() forgets the old source (outside the stroke branch).
 *  The source key must name the source (e.g. 'stance' for the stroke clip legs, 'clip' for the gait clip legs):
 *  two different sources under the same key would swap without any cross-fade (pelvis popping). */
export function createLegMixer(): LegMixer {
  let lastKey: string | null = null;
  let last: Frame | null = null;
  let prev: Frame | null = null;
  let t = LEG_MIX;
  let w = 1; // 0..1 weight of the current source: rises over LEG_MIX when the source changes
  let lastAnkle = CLIP_ANKLE;
  let prevAnkle = CLIP_ANKLE;
  const curAnkle = (): number => (prev && t < LEG_MIX ? prevAnkle + (lastAnkle - prevAnkle) * w : lastAnkle);
  return {
    get w() {
      return w;
    },
    get ankle() {
      return curAnkle();
    },
    reset() {
      lastKey = null;
      last = null;
      prev = null;
      t = LEG_MIX;
      w = 1;
      lastAnkle = CLIP_ANKLE;
      prevAnkle = CLIP_ANKLE;
    },
    mix(key, legs, dt, ankle = key === 'stride' ? ANKLE_FLOOR : CLIP_ANKLE) {
      if (key !== lastKey) {
        prevAnkle = lastAnkle;
        prev = lastKey !== null ? last : null;
        t = 0;
        lastKey = key;
      } else if (t < LEG_MIX) t += dt;
      last = legs;
      lastAnkle = ankle;
      w = prev && t < LEG_MIX ? ease(t / LEG_MIX) : 1;
      if (w < 1) return mixLegs(prev!, legs, w);
      prev = null;
      return legs;
    },
    snapshot(): LegMixState {
      return { lastKey, last, prev, t, w, lastAnkle, prevAnkle };
    },
    restore(s: LegMixState): void {
      lastKey = s.lastKey; last = s.last; prev = s.prev; t = s.t; w = s.w;
      lastAnkle = s.lastAnkle ?? CLIP_ANKLE; prevAnkle = s.prevAnkle ?? CLIP_ANKLE;
    },
  };
}

/** World-canonical horizontal offset of a body-frame point (ankle) after the body turned by yaw. */
export function yawed(a: Vec3, yaw: number): { x: number; z: number } {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return { x: a.x * c - a.z * s, z: a.x * s + a.z * c };
}
