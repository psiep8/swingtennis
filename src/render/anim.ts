// Character animation math: pure functions (no three.js). The sim decides, the character follows.
// Canonical frame: origin at the feet, +x forward (toward the net), +y up, +z to the character's right.
import { PLAYER, RUN_ARMS } from '../config.ts';
import type { SurfaceName } from '../sim/ball.ts';
import type { StrokeName } from '../sim/stroke.ts';
import { segGap } from './legs.ts';

export type Vec3 = { x: number; y: number; z: number };
// Measurements of the realistic 1.80 m human rig (see human.ts), so the IK reaches real joints.
export const BODY = { hipY: 0.984, shoulderUp: 0.413, shoulderZ: 0.212 };
export const ARM = { upper: 0.252, lower: 0.256, racket: 0.42 }; // elbow to racket sweet spot = lower + racket
export const LEG = { thigh: 0.381, shin: 0.392, hipZ: 0.096 };
export const HOP_TIME = 0.15; // split-step hop (s): takeoff and landing (MOVIMENTO-REALE.md 2.1)
export const HOP_LIFT = 0.04; // m: split-step height (feet off the floor, 3-5 cm)
export const HOP_LAND = 0.18; // s: wide landing after the hop (the body sinks, knees bent, the feet come back in)
export const HOP_WIDE = 0.16; // m: each foot moves this far out in the air: the feet land wide apart
export const CROSS_STEP_SPEED = 4; // m/s: above this lateral speed the shuffle gets wider and faster

export type ArmPose = { yaw: number; tilt: number; elbow: number };
export type LegPose = { hip: number; roll: number; knee: number };
export type Torso = { lean: number; twist: number; roll: number };
export type Pose = {
  rootY: number; // vertical offset of the body so the feet stay on the ground
  torsoLean: number; // + = lean forward
  torsoTwist: number; // + = turn to the right side
  torsoRoll: number; // + = lean to the right side
  headPitch: number; // + = look up
  headYaw: number; // + = look right
  armR: ArmPose; // racket arm
  armL: ArmPose;
  legR: LegPose;
  legL: LegPose;
};
export type Mood = 'none' | 'celebrate' | 'down' | 'tired'; // 'tired' (F8): bent over, breathing between points

export type AnimInput = {
  t: number; // match time (s)
  vz: number; // lateral speed (m/s), + = moving to +z
  swingT: number; // -1 idle, else seconds since the swing started (sim time)
  swingKind: 'rally' | 'serve'; // valid while swingT >= 0
  swingSide: 1 | -1; // +1 forehand (ball on the right), -1 backhand
  stroke?: StrokeName; // latched stroke from the sim; fallback: serve or forehand/backhand2 from swingKind/swingSide
  vx?: number; // forward speed (m/s), + = toward the net (from Tappa 7)
  ballY: number; // ball height in character space (m)
  ballZ: number; // ball lateral offset in character space (m)
  serveT: number; // >= 0 while preparing the serve, else -1
  hop: number; // seconds left of the split-step hop
  land?: number; // seconds left of the wide split-step landing (after the hop)
  mood: Mood;
  moodT: number; // seconds since the mood started
  slide?: boolean; // F9: the player is sliding toward a far ball (lunge pose)
  slideDir?: number; // F9: lateral slide direction (+ = toward +z), valid while slide
  surface?: SurfaceName; // F9: court surface (grass = low stance, small steps)
  feet?: { r: Vec3; l: Vec3; hipY: number; phase: number; armPhase?: number }; // M2 step engine: ankle targets (feet frame), hip height, G7 step cycle phase 0..1 and arm swing phase
  ballRel?: { x: number; z: number }; // G7: ball relative to the body heading (x forward, z right, m): the head looks at it
  prep?: boolean; // G7: the shot preparation is in progress (the hands return to the racket)
  prepT?: number; // G7: seconds since `prep` last changed (transition time); negative/absent = no transition
};

export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, u: number): number => a + (b - a) * u;
export const ease = (u: number): number => {
  const c = clamp(u, 0, 1);
  return c * c * (3 - 2 * c);
};
export const lerp3 = (a: Vec3, b: Vec3, u: number): Vec3 => ({ x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), z: lerp(a.z, b.z, u) });

// --- Torso rotation, same order as the rig: Euler 'YXZ' = Ry(-twist) * Rx(roll) * Rz(-lean) ---
export function rotTorso(v: Vec3, lean: number, twist: number, roll: number): Vec3 {
  const cl = Math.cos(-lean);
  const sl = Math.sin(-lean);
  const x1 = v.x * cl - v.y * sl;
  const y1 = v.x * sl + v.y * cl;
  const cr = Math.cos(roll);
  const sr = Math.sin(roll);
  const y2 = y1 * cr - v.z * sr;
  const z2 = y1 * sr + v.z * cr;
  const cy = Math.cos(-twist);
  const sy = Math.sin(-twist);
  return { x: x1 * cy + z2 * sy, y: y2, z: -x1 * sy + z2 * cy };
}

/** Inverse of rotTorso (its transpose, since it is a rotation). */
export function rotTorsoInv(v: Vec3, lean: number, twist: number, roll: number): Vec3 {
  const cy = Math.cos(twist);
  const sy = Math.sin(twist);
  const x1 = v.x * cy + v.z * sy;
  const z1 = -v.x * sy + v.z * cy;
  const cr = Math.cos(-roll);
  const sr = Math.sin(-roll);
  const y2 = v.y * cr - z1 * sr;
  const z2 = v.y * sr + z1 * cr;
  const cl = Math.cos(lean);
  const sl = Math.sin(lean);
  return { x: x1 * cl - y2 * sl, y: x1 * sl + y2 * cl, z: z2 };
}

/**
 * Two-bone arm IK in torso space: shoulder yaw (about y), tilt (about x) and elbow bend (about x).
 * The end of the chain is the hand, or the racket sweet spot when `ext` is the racket length.
 */
export function solveArm(side: 1 | -1, target: Vec3, ext: number): ArmPose {
  const dx = target.x;
  const dy = target.y - BODY.shoulderUp;
  const dz = target.z - side * BODY.shoulderZ;
  const len = Math.hypot(dx, dy, dz) || 1e-6;
  const L1 = ARM.upper;
  const L2 = ARM.lower + ext;
  const d = clamp(len, Math.abs(L2 - L1) + 0.02, L1 + L2 - 0.003);
  const k = d / len;
  const nx = dx * k;
  const ny = dy * k;
  const nz = dz * k;
  const tilt0 = Math.acos(clamp(-ny / d, -1, 1));
  const sinT = Math.sin(tilt0);
  const yaw = sinT > 1e-4 ? Math.atan2(-nx, -nz) : 0;
  const alpha = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
  const inner = Math.acos(clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1));
  return { yaw, tilt: tilt0 - alpha, elbow: Math.PI - inner };
}

/** Aim an arm at a point in upright character space, compensating body drop and torso rotation. */
export function aim(side: 1 | -1, target: Vec3, torso: Torso, rootY: number): ArmPose {
  const local = rotTorsoInv({ x: target.x, y: target.y - rootY - BODY.hipY, z: target.z }, torso.lean, torso.twist, torso.roll);
  return solveArm(side, local, side === 1 ? ARM.racket : 0);
}

function chainPoint(arm: ArmPose, side: 1 | -1, torso: Torso, rootY: number, ext: number): Vec3 {
  const dir = (a: number, yaw: number): Vec3 => ({ x: -Math.sin(a) * Math.sin(yaw), y: -Math.cos(a), z: -Math.sin(a) * Math.cos(yaw) });
  const d1 = dir(arm.tilt, arm.yaw);
  const d2 = dir(arm.tilt + arm.elbow, arm.yaw);
  const L1 = ARM.upper;
  const L2 = ARM.lower + ext;
  const local = {
    x: L1 * d1.x + L2 * d2.x,
    y: BODY.shoulderUp + L1 * d1.y + L2 * d2.y,
    z: side * BODY.shoulderZ + L1 * d1.z + L2 * d2.z,
  };
  const r = rotTorso(local, torso.lean, torso.twist, torso.roll);
  return { x: r.x, y: r.y + BODY.hipY + rootY, z: r.z };
}

/** Forward kinematics for one arm pose: end of the chain (hand, or sweet spot with ext = racket length). */
export function armPoint(arm: ArmPose, side: 1 | -1, torso: Torso, rootY: number, ext = 0): Vec3 {
  return chainPoint(arm, side, torso, rootY, ext);
}

/** Forward kinematics: where the racket sweet spot is (upright character space) for a pose. */
export function racketPoint(pose: Pose, side: 1 | -1): Vec3 {
  const arm = side === 1 ? pose.armR : pose.armL;
  const torso: Torso = { lean: pose.torsoLean, twist: pose.torsoTwist, roll: pose.torsoRoll };
  return chainPoint(arm, side, torso, pose.rootY, side === 1 ? ARM.racket : 0);
}

/** Wrist / hand point of one arm (no racket extension), upright character space. */
export function handPoint(pose: Pose, side: 1 | -1): Vec3 {
  const arm = side === 1 ? pose.armR : pose.armL;
  const torso: Torso = { lean: pose.torsoLean, twist: pose.torsoTwist, roll: pose.torsoRoll };
  return chainPoint(arm, side, torso, pose.rootY, 0);
}

/** Where the racket should meet the ball (upright character space), kept inside the arm's reach. */
export function contactTarget(side: 1 | -1, ballY: number, ballZ: number): Vec3 {
  return {
    x: PLAYER.contactX,
    y: clamp(ballY, 0.55, 2.1),
    z: side * clamp(side * ballZ, 0.1, 0.55),
  };
}

const legDrop = (l: LegPose): number => LEG.thigh * Math.cos(l.hip) + LEG.shin * Math.cos(l.hip - l.knee);

/** Body height so that the lowest foot touches the ground (+ an optional hop). */
export function groundOffset(r: LegPose, l: LegPose, extra = 0): number {
  return Math.min(legDrop(r), legDrop(l)) - (LEG.thigh + LEG.shin) + extra;
}

/** Knee and ankle of one leg in the upright feet frame (+x forward, +y up, +z right), same angles as human.ts. */
export function legPoints(leg: LegPose, side: 1 | -1): { knee: Vec3; ankle: Vec3 } {
  const dir = (a: number): Vec3 => ({ x: Math.sin(a), y: -Math.cos(a) * Math.cos(leg.roll), z: -Math.cos(a) * Math.sin(leg.roll) });
  const d1 = dir(leg.hip);
  const d2 = dir(leg.hip - leg.knee);
  const knee = { x: LEG.thigh * d1.x, y: BODY.hipY + LEG.thigh * d1.y, z: side * LEG.hipZ + LEG.thigh * d1.z };
  return { knee, ankle: { x: knee.x + LEG.shin * d2.x, y: knee.y + LEG.shin * d2.y, z: knee.z + LEG.shin * d2.z } };
}

/** Clearance between the legs of a pose: shin-to-shin and foot (ankle) gap (m) and crossed feet. */
export function legGap(legR: LegPose, legL: LegPose): { shin: number; foot: number; gap: number; crossed: boolean } {
  const R = legPoints(legR, 1);
  const L = legPoints(legL, -1);
  const shin = segGap([L.knee.x, L.knee.y, L.knee.z], [L.ankle.x, L.ankle.y, L.ankle.z], [R.knee.x, R.knee.y, R.knee.z], [R.ankle.x, R.ankle.y, R.ankle.z]);
  const foot = Math.hypot(L.ankle.x - R.ankle.x, L.ankle.y - R.ankle.y, L.ankle.z - R.ankle.z);
  return { shin, foot, gap: Math.min(shin, foot), crossed: L.ankle.z - R.ankle.z > 0.05 };
}

/**
 * M2 anti-crossing control: if the feet would touch (gap < minGap) or cross, move the support: roll both legs
 * outward until the feet stay at least minGap + 1 cm apart with the left foot on the left.
 */
export function spreadLegs(legR: LegPose, legL: LegPose, minGap = 0.06): { legR: LegPose; legL: LegPose } {
  let r = legR;
  let l = legL;
  for (let i = 0; i < 6; i++) {
    const g = legGap(r, l);
    if (g.gap >= minGap && !g.crossed) break;
    const zR = legPoints(r, 1).ankle.z;
    const zL = legPoints(l, -1).ankle.z;
    const d = Math.max(0.02, minGap + 0.01 - (zR - zL)) / (2 * (LEG.thigh + LEG.shin));
    r = { ...r, roll: r.roll - d };
    l = { ...l, roll: l.roll + d };
  }
  return { legR: r, legL: l };
}

/** G7 fase 2: arms while running, tied to the step phase (`swing` -1..1) and the speed. */
type RunArmInput = {
  vz: number; vx: number; swing: number; step: number; wave: number; landK: number; prep?: boolean; prepT?: number;
  followBody: boolean; // G7: with stride feet the arms follow the torso (up/down with rootY)
};
/**
 * Pure arm targets -> IK arms for the locomotion pose. Under RUN_ARMS.sprintSpeed the ready hold is unchanged; above
 * it the arms blend to the sprint swing (left free hand opposite the legs, racket at the right side with a smaller
 * swing). While the shot preparation runs (and for RUN_ARMS.prepTime s after it starts or ends) the hands come back
 * to the racket, so the sprint swing never jumps into the ready hold or back.
 */
export function runArms(inp: RunArmInput, torso: Torso, rootY: number): { armR: ArmPose; armL: ArmPose } {
  const A = RUN_ARMS;
  const { step, wave, landK } = inp;
  // Ready hold (as before): racket head up in front, free hand in front of the left hip.
  const readyR: Vec3 = { x: A.readyR.x - 0.06 * step, y: A.readyR.y + 0.04 * wave - 0.06 * landK, z: A.readyR.z + 0.04 * step + 0.08 * landK };
  const readyL: Vec3 = { x: A.readyL.x + 0.1 * step, y: A.readyL.y + 0.05 * wave - 0.06 * landK, z: A.readyL.z - 0.06 * step - 0.08 * landK };
  // Sprint: the free left hand swings opposite the legs, the racket stays at the right side with a smaller swing.
  const sw = clamp(inp.swing, -1, 1);
  const L = A.sprintL;
  const R = A.sprintR;
  const sprintL: Vec3 = { x: L.x + L.swingX * sw, y: L.y + L.swingY * sw, z: L.z + L.swingZ * sw };
  const sprintR: Vec3 = { x: R.x + R.swingX * sw, y: R.y + R.swingY * sw, z: R.z + R.swingZ * sw };
  const speed = Math.hypot(inp.vx, inp.vz);
  const sprintW = ease((speed - A.sprintSpeed) / (A.sprintFull - A.sprintSpeed));
  // Preparation blend: rises from 0 to 1 in prepTime s when prep starts, falls 1 to 0 when it ends.
  const prepW = inp.prepT === undefined || inp.prepT < 0 ? 0 : inp.prep ? ease(inp.prepT / A.prepTime) : 1 - ease(inp.prepT / A.prepTime);
  const k = sprintW * (1 - prepW);
  // The arms follow the torso: targets move vertically with the body from its normal standing height (rootY =
  // -standDrop), so a body sink or rise carries the arms instead of leaving them anchored to the ground.
  const bodyY = inp.followBody ? rootY + A.standDrop : 0;
  const follow = (p: Vec3): Vec3 => ({ x: p.x, y: p.y + bodyY, z: p.z });
  return {
    armR: aim(1, follow(lerp3(readyR, sprintR, k)), torso, rootY),
    armL: aim(-1, follow(lerp3(readyL, sprintL, k)), torso, rootY),
  };
}

export function mixPose(a: Pose, b: Pose, u: number): Pose {
  const mixArm = (x: ArmPose, y: ArmPose): ArmPose => ({ yaw: lerp(x.yaw, y.yaw, u), tilt: lerp(x.tilt, y.tilt, u), elbow: lerp(x.elbow, y.elbow, u) });
  const mixLeg = (x: LegPose, y: LegPose): LegPose => ({ hip: lerp(x.hip, y.hip, u), roll: lerp(x.roll, y.roll, u), knee: lerp(x.knee, y.knee, u) });
  return {
    rootY: lerp(a.rootY, b.rootY, u),
    torsoLean: lerp(a.torsoLean, b.torsoLean, u),
    torsoTwist: lerp(a.torsoTwist, b.torsoTwist, u),
    torsoRoll: lerp(a.torsoRoll, b.torsoRoll, u),
    headPitch: lerp(a.headPitch, b.headPitch, u),
    headYaw: lerp(a.headYaw, b.headYaw, u),
    armR: mixArm(a.armR, b.armR),
    armL: mixArm(a.armL, b.armL),
    legR: mixLeg(a.legR, b.legR),
    legL: mixLeg(a.legL, b.legL),
  };
}
