// Facing toward the ball, frontal run and leg cross-fade: helpers shared by player.ts and footSlip.ts (pure math).
// Canonical frame: +x forward (toward the net), +y up, +z right. yaw = turn toward the character's right (+z).
import { clamp, ease, type Vec3 } from './anim.ts';
import { mixFrames, type Frame } from './mocapClips.ts';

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

/** Running position and velocities in the yawed body frame: the stride engine and the gait clips work in it. */
export type LocoFrame = { x: number; z: number; forward: number; right: number };
export type LocoTracker = { update(x: number, z: number, vx: number, vz: number, yaw: number, dt: number): LocoFrame };

/** Canonical court positions and velocities -> body frame (rotated by yaw). A teleport of the body (new point,
 *  serve reset) leaves the running position where it is, so the planted feet stay continuous. */
export function createLocoTracker(): LocoTracker {
  let px = 0;
  let pz = 0;
  let prevX = 0;
  let prevZ = 0;
  let has = false;
  return {
    update(x, z, vx, vz, yaw, dt) {
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const forward = vx * c + vz * s;
      const right = -vx * s + vz * c;
      if (!has) {
        px = x;
        pz = z;
      } else if (dt > 0 && Math.hypot(x - prevX, z - prevZ) <= 0.5) {
        px += forward * dt;
        pz += right * dt;
      }
      has = true;
      prevX = x;
      prevZ = z;
      return { x: px, z: pz, forward, right };
    },
  };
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

export const LEG_MIX = 0.12; // s: cross-fade between two leg sources (mocap gait clip <-> procedural stride)
export type LegMixer = { mix(key: string | null, legs: Frame, dt: number): Frame; reset(): void };

/** Cross-fade between leg sources: when `key` (the source name) changes, blend from the last frame of the old
 *  source to the new one over LEG_MIX. reset() forgets the old source (outside the stroke branch). */
export function createLegMixer(): LegMixer {
  let lastKey: string | null = null;
  let last: Frame | null = null;
  let prev: Frame | null = null;
  let t = LEG_MIX;
  return {
    reset() {
      lastKey = null;
      last = null;
      prev = null;
      t = LEG_MIX;
    },
    mix(key, legs, dt) {
      if (key !== lastKey) {
        prev = lastKey !== null ? last : null;
        t = 0;
        lastKey = key;
      } else if (t < LEG_MIX) t += dt;
      last = legs;
      if (prev && t < LEG_MIX) return mixLegs(prev, legs, ease(t / LEG_MIX));
      prev = null;
      return legs;
    },
  };
}

/** World-canonical horizontal offset of a body-frame point (ankle) after the body turned by yaw. */
export function yawed(a: Vec3, yaw: number): { x: number; z: number } {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return { x: a.x * c - a.z * s, z: a.x * s + a.z * c };
}
