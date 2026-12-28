// M2 step engine: procedural legs for the movement that no mocap clip covers (lateral above the jog clip,
// backpedal above the walk/jog clips, braking and restarting). Feet are planted in WORLD space: the body moves
// over them; a foot lifts when it lags too far behind and lands ahead along the movement direction.
// The stride is driven by distance (phase), so a slower speed gives shorter steps and never slides.
// Two-bone leg IK turns the ankle targets into hip/knee angles (the same angles as human.ts).
// Feet stay on their own side (never cross). Pure math, no three.js.
// Canonical frame: +x forward (toward the net), +y up, +z right.
import { BODY, LEG, legPoints, rotTorso, rotTorsoInv, type LegPose, type Torso, type Vec3 } from './anim.ts';
import type { Frame } from './mocapClips.ts';

/** Ankle height above the floor when the foot is planted: same value the procedural poses give (m). */
export const ANKLE_FLOOR = BODY.hipY - (LEG.thigh + LEG.shin);

export const STRIDE = {
  minSpeed: 0.3, // m/s: below this the feet come back under the body with small adjusting steps
  width: 0.21, // m: half distance between the feet at rest (wide ready stance)
  lead: 0.12, // m: a foot lands this far ahead of the body along the movement
  leadK: 0.035, // m per (m/s)
  maxLead: 0.36,
  trail: 0.16, // m: ground travel of a planted foot before it is passed by the body
  trailK: 0.04,
  maxTrail: 0.42,
  stance: 0.6, // share of the stride in which a foot is planted (walking: double support; running: flight)
  stanceK: 0.04, // less stance with speed
  minStance: 0.33,
  lift: 0.05, // m: foot lift during swing
  liftK: 0.025,
  home: 0.06, // m: slower than minSpeed, a foot farther than this from home takes an adjusting step
  homeTime: 0.16, // s: duration of an adjusting step
  reach: 0.97, // share of the leg length used (the knee never locks)
};

/**
 * Two-bone leg IK: ankle target relative to the hip joint (leg frame, before the torso rotation) -> LegPose.
 * Same convention as dirLeg() in human.ts: x forward, y up, z right; knee bends forward.
 */
export function solveLeg(dx: number, dy: number, dz: number): LegPose {
  const L = LEG.thigh + LEG.shin;
  const dist = Math.hypot(dx, dy, dz);
  const r = Math.min(Math.max(dist, Math.abs(LEG.thigh - LEG.shin) + 0.02), L * 0.995);
  const k = dist > 1e-9 ? r / dist : 0;
  const x = dx * k;
  const y = dy * k;
  const z = dz * k;
  const rho = Math.hypot(y, z); // in-plane distance from the hip line
  const alpha = Math.acos(Math.min(1, Math.max(-1, (LEG.thigh * LEG.thigh + r * r - LEG.shin * LEG.shin) / (2 * LEG.thigh * r))));
  const inner = Math.acos(Math.min(1, Math.max(-1, (LEG.thigh * LEG.thigh + LEG.shin * LEG.shin - r * r) / (2 * LEG.thigh * LEG.shin))));
  return {
    hip: Math.atan2(x, rho) + alpha,
    roll: Math.atan2(-z, -y),
    knee: Math.PI - inner,
  };
}

/** Ankle targets in the feet frame (relative to the root on the floor) and the hip height (m). */
export type StrideInput = { t: number; x: number; z: number; vx: number; vz: number; grass?: boolean };
export type StrideFeet = { r: Vec3; l: Vec3; hipY: number };
export type StrideDriver = { update(r: StrideInput): StrideFeet };

const ease = (u: number): number => u * u * (3 - 2 * u);
const mod1 = (v: number): number => v - Math.floor(v);

export function createStrideDriver(): StrideDriver {
  // feet in world coordinates: 0 = left (side -1), 1 = right (side +1)
  const wx = [0, 0];
  const wz = [0, 0];
  // adjusting steps to home when slow: progress 0..1 (0 = none) and start position
  const st = [0, 0];
  const sx = [0, 0];
  const sz = [0, 0];
  let phase = 0; // right foot: stance at 0..stance, swing after; left foot is half a cycle later
  let prevT = -1;
  let prevX = 0;
  let prevZ = 0;
  let started = false;
  let resting = true;
  let lastStart = 1; // right foot steps first when moving forward/back from rest
  let hipY = BODY.hipY - 0.03;

  return {
    update(r) {
      const dt = prevT >= 0 ? r.t - prevT : 0;
      const jump = !started || dt <= 0 || dt > 0.2 || Math.hypot(r.x - prevX, r.z - prevZ) > 0.8;
      if (jump) {
        // first frame, new point or replay jump: feet under the body, wide ready stance
        wx[0] = r.x;
        wz[0] = r.z - STRIDE.width;
        wx[1] = r.x;
        wz[1] = r.z + STRIDE.width;
        st[0] = st[1] = 0;
        started = true;
        resting = true;
      }
      prevT = r.t;
      prevX = r.x;
      prevZ = r.z;

      const speed = Math.hypot(r.vx, r.vz);
      const dirx = speed > 1e-6 ? r.vx / speed : 0;
      const dirz = speed > 1e-6 ? r.vz / speed : 0;
      const small = r.grass ? 0.8 : 1; // F9: smaller steps on grass
      const lead = Math.min(STRIDE.maxLead, STRIDE.lead + STRIDE.leadK * speed) * small;
      const trail = Math.min(STRIDE.maxTrail, STRIDE.trail + STRIDE.trailK * speed) * small;
      const stance = Math.max(STRIDE.minStance, STRIDE.stance - STRIDE.stanceK * speed);
      const step = lead + trail;
      const strideLen = step / stance; // metres per full cycle (two steps)
      const lift = STRIDE.lift + (STRIDE.liftK * Math.min(speed, 6.5)) / 6.5;
      // share of the swing after which the foot waits on its landing spot (fixed in the world): as early as
      // possible, but the overshoot beyond the landing offset stays at most 7 cm so the leg can always reach it
      const ahead = Math.max(0.8, 1 - 0.07 / Math.max(0.1, (1 - stance) * strideLen));

      const homeX = r.x;
      const homeZ = (i: number): number => r.z + (i === 1 ? 1 : -1) * STRIDE.width;

      if (speed < STRIDE.minSpeed) {
        // slow or stopped: feet stay where they are; one at a time, a foot too far from home takes a small step
        if (!resting) {
          resting = true;
          st[0] = st[1] = 0;
        }
        for (let i = 0; i < 2; i++) {
          if (st[i]! > 0) {
            st[i] = Math.min(1, st[i]! + dt / STRIDE.homeTime);
            const u = ease(st[i]!);
            wx[i] = sx[i]! + (homeX - sx[i]!) * u;
            wz[i] = sz[i]! + (homeZ(i) - sz[i]!) * u;
            if (st[i]! >= 1) st[i] = 0;
          }
        }
        if (st[0]! === 0 && st[1]! === 0) {
          const off = [0, 1].map((i) => Math.hypot(wx[i]! - homeX, wz[i]! - homeZ(i)));
          const far = off[0]! > STRIDE.home || off[1]! > STRIDE.home ? (off[0]! >= off[1]! ? 0 : 1) : -1;
          if (far >= 0) {
            st[far] = 1e-6;
            sx[far] = wx[far]!;
            sz[far] = wz[far]!;
          }
        }
      } else {
        if (resting) {
          // start of a movement: the first step is from the lead leg for a lateral run, right leg otherwise
          resting = false;
          st[0] = st[1] = 0;
          if (Math.abs(dirz) > 0.3) lastStart = dirz > 0 ? 1 : 0;
          // the lead foot is already in mid-swing: it lands first, the other foot lifts right after it lands
          phase = mod1((lastStart === 1 ? 0 : 0.5) + stance + 0.45 * (1 - stance));
        } else {
          const dphi = (speed * dt) / strideLen;
          const old = phase;
          const next = phase + dphi;
          for (let i = 0; i < 2; i++) {
            const shift = i === 0 ? 0.5 : 0;
            const qOld = mod1(old + shift);
            const qNew = mod1(next + shift);
            // the foot plants again when its local phase wraps to 0 inside this frame
            if (qNew < qOld || qOld === 0) {
              const side = i === 1 ? 1 : -1;
              // the plant happens where the body was at the exact crossing (inside the frame), the same point
              // the swing was aiming at, so the foot does not jump forward on landing
              const frac = dphi > 1e-9 ? qNew / dphi : 0;
              const cx = r.x - r.vx * dt * frac;
              const cz = r.z - r.vz * dt * frac;
              // ahead along the movement, and always on the foot's own side (z = right): feet never cross,
              // forward, backward or sideways (a side shuffle keeps the feet side by side)
              const px = cx + dirx * lead;
              const pz = cz + dirz * lead + side * STRIDE.width;
              wx[i] = px;
              wz[i] = pz;
            }
          }
          phase = mod1(next);
        }
      }

      // ankle targets: planted feet at their world spot, swinging feet on the way to the predicted landing spot
      const at = [0, 1].map((i): Vec3 => {
        const side = i === 1 ? 1 : -1;
        const shift = i === 0 ? 0.5 : 0;
        const q = mod1(phase + shift);
        let fx = wx[i]!;
        let fz = wz[i]!;
        let fy = 0;
        if (!resting && speed >= STRIDE.minSpeed) {
          if (q >= stance) {
            const sw = (q - stance) / (1 - stance);
            const tRem = ((1 - q) * strideLen) / speed;
            // landing spot relative to the body at the landing time: ahead along the movement, on its own side
            const relLandX = dirx * lead;
            const relLandZ = dirz * lead + side * STRIDE.width;
            // world-space landing point: the foot reaches it before the end of the swing (swingAhead) and then
            // waits for the body to pass over it, so it touches down with no horizontal speed (no skid on landing)
            const lx = r.x + r.vx * tRem + relLandX;
            const lz = r.z + r.vz * tRem + relLandZ;
            const ex = ease(Math.min(1, sw / ahead));
            fx = wx[i]! + (lx - wx[i]!) * ex;
            fz = wz[i]! + (lz - wz[i]!) * ex;
            fy = lift * Math.sin(Math.PI * sw);
          }
        } else if (st[i]! > 0) {
          fy = 0.03 * Math.sin(Math.PI * Math.min(1, st[i]!));
        }
        return { x: fx - r.x, y: ANKLE_FLOOR + fy, z: fz - r.z };
      });

      // body height: the hips stay as high as both legs can reach (natural dip when a foot is far away)
      const L = (LEG.thigh + LEG.shin) * STRIDE.reach;
      let hy = BODY.hipY - 0.03;
      at.forEach((a, i) => {
        const d = Math.min(L - 0.02, Math.hypot(a.x, a.z - (i === 1 ? 1 : -1) * LEG.hipZ));
        hy = Math.min(hy, a.y + Math.sqrt(Math.max(0.0004, L * L - d * d)));
      });
      hipY = Math.max(hy - (r.grass ? 0.06 : 0), BODY.hipY - 0.3);
      return { r: at[1]!, l: at[0]!, hipY };
    },
  };
}

/** Legs from stride feet: 2-bone IK with the torso rotation, and the body drop (rootY) for the pose. */
export function strideLegs(feet: StrideFeet, torso: Torso, extraLift = 0): { legR: LegPose; legL: LegPose; rootY: number } {
  const rootY = feet.hipY + extraLift - BODY.hipY;
  const hy = BODY.hipY + rootY;
  const solve = (a: Vec3, side: 1 | -1): LegPose => {
    const loc = rotTorsoInv({ x: a.x, y: a.y + extraLift - hy, z: a.z }, torso.lean, torso.twist, torso.roll);
    return solveLeg(loc.x, loc.y, loc.z - side * LEG.hipZ);
  };
  return { legR: solve(feet.r, 1), legL: solve(feet.l, -1), rootY };
}

/** Legs of a procedural pose as a mocap-style leg frame (pelvis, hips, knees, ankles, toes), so the procedural
 *  stride can be put under a mocap stroke upper body with withLegs() in mocapClips.ts. Canonical frame. */
export function strideFrame(pose: { legR: LegPose; legL: LegPose; rootY: number; torsoLean: number; torsoTwist: number; torsoRoll: number }): Frame {
  const hy = BODY.hipY + pose.rootY;
  const abs = (x: number, y: number, z: number): [number, number, number] => {
    const r = rotTorso({ x, y: y - BODY.hipY, z }, pose.torsoLean, pose.torsoTwist, pose.torsoRoll);
    return [r.x, hy + r.y, r.z];
  };
  const out: Frame = { hips: [0, hy, 0] };
  for (const c of ['l', 'r'] as const) {
    const side = c === 'r' ? 1 : -1;
    const { knee, ankle } = legPoints(c === 'r' ? pose.legR : pose.legL, side);
    out[`${c}Hip`] = abs(0, BODY.hipY, side * LEG.hipZ);
    out[`${c}Knee`] = abs(knee.x, knee.y, knee.z);
    out[`${c}Ankle`] = abs(ankle.x, ankle.y, ankle.z);
    // the sole stays flat in the procedural pose: the foot keeps its rest direction (toe 16 degrees down)
    out[`${c}Toe`] = [out[`${c}Ankle`]![0] + 0.163, out[`${c}Ankle`]![1] - 0.047, out[`${c}Ankle`]![2]];
  }
  return out;
}
