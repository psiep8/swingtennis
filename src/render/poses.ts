// Character poses: strokes (data in strokes.ts), serve stance, idle/run/hop and moods. Pure math on anim.ts.
import { PLAYER, RUN_ARMS, SERVE } from '../config.ts';
import { strokeSide, type StrokeName } from '../sim/stroke.ts';
import {
  CROSS_STEP_SPEED,
  HOP_LAND,
  HOP_LIFT,
  HOP_TIME,
  aim,
  armPoint,
  clamp,
  contactTarget,
  ease,
  groundOffset,
  lerp,
  lerp3,
  mixPose,
  runArms,
  spreadLegs,
  type AnimInput,
  type ArmPose,
  type LegPose,
  type Pose,
  type Torso,
  type Vec3,
} from './anim.ts';
import { STROKES, TROPHY_AT } from './strokes.ts';
import { strideLegs } from './stride.ts';

// Ready stance: the racket head is held up in front (chest height), the free hand in front of the hip.
const READY_R: Vec3 = { ...RUN_ARMS.readyR };
const READY_L: Vec3 = { ...RUN_ARMS.readyL };
const SRV_IMPACT: Vec3 = { x: 0.3, y: SERVE.hitHeight, z: 0.02 };

/** Rally or serve swing. The impact frame is exactly at swingT = contactSweet (sim contact time). */
function swingPose(inp: AnimInput): Pose {
  const sw = PLAYER.swing;
  const t1 = sw.contactSweet;
  const t2 = t1 + 0.13; // follow-through ends here
  const t3 = sw.duration; // back to ready
  const t = inp.swingT;
  const serveKind = inp.swingKind === 'serve';
  const stroke: StrokeName = inp.stroke ?? (serveKind ? 'serve' : inp.swingSide > 0 ? 'forehand' : 'backhand2');
  const def = STROKES[stroke];
  const side = strokeSide(stroke, inp.ballZ);
  const m = def.mirror ? side : 1; // recover mirrors its keypoints with the ball side
  const prep: Vec3 = { x: def.prep.x, y: def.prep.y, z: def.prep.z * m };
  const finish: Vec3 = { x: def.finish.x, y: def.finish.y, z: def.finish.z * m };
  const impact: Vec3 = stroke === 'serve' ? SRV_IMPACT : contactTarget(side, inp.ballY, inp.ballZ);
  const low = stroke === 'serve' ? 0 : clamp((1.0 - impact.y) / 0.45, 0, 1); // bend the knees for low balls
  const lunge = def.lunge ?? 0;
  const liftMax = def.lift ?? 0;

  let rTarget: Vec3;
  let lTarget: Vec3;
  let twist: number;
  let lean: number;
  let roll: number;
  let hip: number;
  let knee: number;
  let lift = 0;
  let headPitch = stroke === 'serve' ? 0 : -0.08;

  if (t < t1) {
    if (def.trophy) {
      // Serve: trophy pose (racket behind the head, left hand high, knees bent) before the rise.
      const tr = def.trophy;
      const tt = t1 * TROPHY_AT;
      if (t < tt) {
        const e = ease(t / tt);
        rTarget = lerp3(prep, tr.racket, e);
        lTarget = lerp3(def.leftStart, tr.left, e);
        twist = lerp(def.twistStart, tr.twist, e);
        lean = lerp(0.14, tr.lean, e);
        roll = 0;
        hip = lerp(0.3, tr.hip, e);
        knee = lerp(0.55, tr.knee, e);
        headPitch = lerp(0.2, 0.3, e);
      } else {
        const e = ease((t - tt) / (t1 - tt));
        rTarget = lerp3(tr.racket, impact, e);
        lTarget = lerp3(tr.left, def.leftContact, e);
        twist = lerp(tr.twist, def.twistContact, e);
        lean = lerp(tr.lean, 0.26, e);
        roll = 0;
        hip = lerp(tr.hip, 0.08, e);
        knee = lerp(tr.knee, 0.1, e);
        lift = liftMax * e;
        headPitch = lerp(0.3, 0, e);
      }
    } else {
      // Wind-up to impact: the racket accelerates toward the contact point.
      const e = ease(t / t1);
      rTarget = lerp3(prep, impact, e);
      lTarget = lerp3(def.leftStart, def.leftContact, e);
      twist = lerp(def.twistStart, def.twistContact, e);
      lean = lerp(0.14, 0.26, e);
      roll = side * 0.08 * (1 - e) * (1 - lunge);
      hip = 0.3 + (0.15 * low + 0.3 * lunge) * e;
      knee = lerp(0.6, 0.52 + 0.55 * low + 0.45 * lunge, e);
      lift = liftMax * e;
    }
  } else if (t < t2) {
    // Follow-through after the impact.
    const u = ease((t - t1) / (t2 - t1));
    rTarget = lerp3(impact, finish, u);
    lTarget = lerp3(def.leftContact, def.leftFinish, u);
    twist = lerp(def.twistContact, def.twistFinish, u);
    lean = lerp(0.26, 0.14, u);
    roll = -side * 0.05 * u * (1 - lunge);
    hip = stroke === 'serve' ? 0.22 : 0.3 + (0.15 * low + 0.3 * lunge) * (1 - u);
    knee = stroke === 'serve' ? 0.35 : lerp(0.52 + 0.55 * low + 0.45 * lunge, 0.55, u);
    lift = liftMax * (1 - u);
  } else {
    // Relax back to the ready position.
    const v = ease((t - t2) / (t3 - t2));
    rTarget = lerp3(finish, READY_R, v);
    lTarget = lerp3(def.leftFinish, READY_L, v);
    twist = def.twistFinish * (1 - v);
    lean = lerp(0.14, 0.16, v);
    roll = 0;
    hip = 0.3;
    knee = 0.55;
  }
  const legR: LegPose = { hip, roll: 0, knee };
  const legL: LegPose = { hip, roll: 0, knee };
  const rootY = groundOffset(legR, legL, lift);
  const torso: Torso = { lean, twist, roll };
  const armR = aim(1, rTarget, torso, rootY);
  let armL: ArmPose;
  if (def.grip) {
    // Two-handed backhand: the left hand stays on the grip (right wrist), then releases to ready.
    const grip = armPoint(armR, 1, torso, rootY, 0);
    const target = t < t2 ? grip : lerp3(grip, READY_L, ease((t - t2) / (t3 - t2)));
    armL = aim(-1, target, torso, rootY);
  } else {
    armL = aim(-1, lTarget, torso, rootY);
  }
  return {
    rootY,
    torsoLean: lean,
    torsoTwist: twist,
    torsoRoll: roll,
    headPitch,
    headYaw: clamp(-twist * 0.6, -0.45, 0.45),
    armR,
    armL,
    legR,
    legL,
  };
}

/** Waiting to serve: the left hand holds the ball out in front, the racket rests at the side. */
function servePose(inp: AnimInput): Pose {
  const sway = Math.sin(inp.t * 2.6) * 0.015;
  const twist = 0.08 * Math.sin(inp.t * 2.2);
  const torso: Torso = { lean: 0.1, twist, roll: 0 };
  const legR: LegPose = { hip: 0.22, roll: 0, knee: 0.42 };
  const legL: LegPose = { hip: 0.22, roll: 0, knee: 0.42 };
  const rootY = groundOffset(legR, legL);
  return {
    rootY,
    torsoLean: torso.lean,
    torsoTwist: twist,
    torsoRoll: 0,
    headPitch: 0.05,
    headYaw: -twist * 0.5,
    armR: aim(1, { x: 0.6, y: 1.3 + sway, z: 0.4 }, torso, rootY),
    armL: aim(-1, { x: 0.3, y: clamp(inp.ballY, 1.2, 2.1), z: clamp(inp.ballZ, -0.1, 0.1) }, torso, rootY),
    legR,
    legL,
  };
}

/**
 * Idle ready stance and locomotion: side shuffle under 4 m/s, a faster wider shuffle above it (feet never cross),
 * sprint toward the net (vx > 0), back pedal (vx < 0) and the split-step hop (takeoff, flight, wide landing).
 */
export function movePose(inp: AnimInput): Pose {
  const vz = inp.vz;
  const vx = inp.vx ?? 0;
  const grass = inp.surface === 'grass'; // F9: small steps, low centre of gravity
  const small = grass ? 0.6 : 1;
  const kz = clamp(Math.abs(vz) / PLAYER.speed, 0, 1);
  const kx = clamp(Math.abs(vx) / PLAYER.speed, 0, 1);
  const dirZ = vz >= 0 ? 1 : -1;
  const dirX = vx >= 0 ? 1 : -1;
  const hopU = inp.hop > 0 ? clamp(1 - inp.hop / HOP_TIME, 0, 1) : 0;
  const wave = inp.hop > 0 ? Math.sin(Math.PI * hopU) : 0;
  const lateral = kz > 0.05 && kz >= kx;
  const along = kx > 0.05 && kx > kz;

  let legR: LegPose;
  let legL: LegPose;
  let lean = 0.16 + 0.05 * wave;
  let torsoRoll = 0;
  let twist = 0.06 * Math.sin(inp.t * 2.6);
  let step = 0; // lateral phase of the steps (-1..1), sways the ready arms
  let stepPhase = 0; // G7: -1..1 fallback step phase without the step engine (sin of the arm cadence)
  // G7: the procedural leg phase uses a fixed cadence (time * speed-dependent frequency jumped when the speed changed:
  // at t = 12 s a 24 m/s² acceleration moved the sprint arms 0.4 m in one frame). In game the legs and the stride
  // phase come from the step engine; the arms follow feet.phase (right foot forward at phase 0, left half a cycle later).
  const cadence = RUN_ARMS.cadence;
  const lift = HOP_LIFT * wave; // M2: 3-5 cm off the floor
  const landU = inp.land && inp.land > 0 ? clamp(inp.land / HOP_LAND, 0, 1) : 0; // wide landing after the hop
  // G7 fase 2: smooth bump (0 at touchdown, peak midway, 0 at the end). ease(landU) jumped from 0 to 1 on the landing
  // frame and kicked the running arms (up to 0.23 m on the racket wrist).
  const landK = landU > 0 ? Math.sin(Math.PI * landU) : 0;
  // the split-step spread, the wide landing and the loaded stance (hip sink) are done by the stride driver
  // (src/render/stride.ts): here only the hop lift and the arms

  if (along) {
    // Running forward or pedalling backwards: alternating stride, the recovery knee bends.
    const k = kx;
    const sprint = dirX > 0 ? Math.max(0, (k - 0.7) / 0.3) : 0; // M2 true sprint above 4.5 m/s: longer, faster, lower
    const ph = inp.t * cadence * dirX;
    const sp = Math.sin(ph);
    const stride = (dirX > 0 ? 0.55 + 0.2 * sprint : 0.36) * small; // shorter stride going backwards, smaller on grass
    legR = { hip: 0.3 + stride * sp * k, roll: 0, knee: 0.55 + (0.14 + (0.6 + 0.3 * sprint) * Math.max(0, -sp)) * k };
    legL = { hip: 0.3 - stride * sp * k, roll: 0, knee: 0.55 + (0.14 + (0.6 + 0.3 * sprint) * Math.max(0, sp)) * k };
    lean += (dirX > 0 ? 0.16 + 0.08 * sprint : 0.02) * k;
    twist = 0;
    step = 0.8 * sp * k;
    stepPhase = sp;
  } else {
    const k = lateral ? kz : 0;
    const ph = inp.t * cadence;
    const sp = Math.sin(ph);
    const cross = lateral && Math.abs(vz) > CROSS_STEP_SPEED;
    // Side shuffle: small steps under 4 m/s; above, wider and faster. The legs stay on their own side
    // (anti-crossing guard below) so the feet never intertwine.
    const spread = (cross ? 0.34 : 0.16) * k * small;
    const alt = (cross ? 0.12 : 0.2) * k * small;
    const lead = cross ? 0.25 * dirZ * k * small : 0;
    legR = {
      hip: 0.3 + lead * Math.max(0, sp),
      roll: -dirZ * (spread + alt * sp) - 0.1 * wave,
      knee: 0.55 + k * (0.1 + (cross ? 0.32 : 0.2) * Math.max(0, sp)),
    };
    legL = {
      hip: 0.3 + lead * Math.max(0, -sp),
      roll: -dirZ * (spread - alt * sp) + 0.1 * wave,
      knee: 0.55 + k * (0.1 + (cross ? 0.32 : 0.2) * Math.max(0, -sp)),
    };
    lean += 0.06 * k + 0.04 * k * (cross ? 1 : 0);
    torsoRoll = dirZ * (0.1 + (cross ? 0.04 : 0)) * k;
    twist = 0.06 * Math.sin(inp.t * 2.6) * (1 - k);
    step = sp * k;
    stepPhase = sp;
  }
  // G7: the sprint arm swing follows the real step cycle when the step engine phase is known (game): right foot
  // forward (phase 0) -> left hand forward (+1); otherwise the fallback step phase of the procedural legs.
  const swing = inp.feet && inp.feet.phase !== undefined ? Math.cos(2 * Math.PI * inp.feet.phase) : stepPhase;
  if (landK > 0) lean += 0.1 * landK;
  let rootY: number;
  const torso: Torso = { lean, twist, roll: torsoRoll };
  if (inp.feet) {
    // M2 step engine: feet planted in the world (wide in the air and on the landing: see stride.ts), knees by
    // two-bone IK. Split step: the hop lifts the whole body, the hips sink on the landing (knees bend through the
    // IK) and come back up while the feet return under the hips with real steps.
    const feet = {
      hipY: inp.feet.hipY,
      r: inp.feet.r,
      l: inp.feet.l,
    };
    const st = strideLegs(feet, torso, lift);
    legR = st.legR;
    legL = st.legL;
    rootY = st.rootY;
  } else {
    if (grass) {
      // F9: knees more bent and a forward lean: the centre of gravity is low on grass.
      legR = { ...legR, hip: legR.hip + 0.12, knee: legR.knee + 0.28 };
      legL = { ...legL, hip: legL.hip + 0.12, knee: legL.knee + 0.28 };
      lean += 0.03;
    }
    // M2 anti-crossing guard: if shins or feet would touch or cross, move the support aside.
    const sep = spreadLegs(legR, legL);
    legR = sep.legR;
    legL = sep.legL;
    rootY = groundOffset(legR, legL, lift);
    torso.lean = lean;
  }
  // G7 fase 2: arms follow step phase and speed (ready hold under 2 m/s, sprint swing above, back to the racket
  // when the preparation starts). The head keeps looking at the ball (body-relative position when known).
  const arms = runArms({ vx, vz, swing, step, wave, landK, prep: inp.prep, prepT: inp.prepT }, torso, rootY);
  const b = inp.ballRel ?? { x: inp.ballX ?? 3, z: inp.ballZ };
  const bf = Math.max(b.x, 0.25);
  const headYaw = clamp(Math.atan2(b.z, bf) - twist, -0.7, 0.7);
  const headPitch = clamp(Math.atan2(inp.ballY - 1.65, Math.hypot(bf, b.z)), -0.35, 0.45);
  const pose: Pose = {
    rootY,
    torsoLean: lean,
    torsoTwist: twist,
    torsoRoll,
    headPitch,
    headYaw,
    armR: arms.armR,
    armL: arms.armL,
    legR,
    legL,
  };
  // F9: while sliding, blend into the low lunge pose (the swing pose still wins in poseFor).
  return inp.slide ? mixPose(pose, slideLungePose(inp), 0.88) : pose;
}

/** F9 slide pose: low lunge, the leg on the slide side stretched out, racket arm out for balance. */
function slideLungePose(inp: AnimInput): Pose {
  const lead = (inp.slideDir ?? (inp.vz >= 0 ? 1 : -1)) >= 0 ? 1 : -1; // +1 = sliding toward +z (the right side)
  const wob = Math.sin(inp.t * 15) * 0.02;
  // Canonical +z is the right side; dirLeg z = -cos(hip) * sin(roll): negative roll reaches toward +z.
  const stretched: LegPose = { hip: 0.22, roll: -lead * 0.58, knee: 0.28 + wob };
  const bent: LegPose = { hip: 0.44, roll: lead * 0.1, knee: 1.25 };
  const legR = lead > 0 ? stretched : bent;
  const legL = lead > 0 ? bent : stretched;
  const rootY = groundOffset(legR, legL);
  const torso: Torso = { lean: 0.36, twist: -lead * 0.22, roll: lead * 0.24 };
  return {
    rootY,
    torsoLean: torso.lean,
    torsoTwist: torso.twist,
    torsoRoll: torso.roll,
    headPitch: -0.05,
    headYaw: lead * 0.18,
    armR: aim(1, { x: 0.46, y: 1.2 + 0.04 * wob, z: 0.66 + 0.1 * lead }, torso, rootY),
    armL: aim(-1, { x: 0.34, y: 1.04, z: -0.66 + 0.12 * lead }, torso, rootY),
    legR,
    legL,
  };
}

/** Celebrate (arms up, little jumps), disappointment (head down, slumped) or tired (F8: bent over, breathing). */
function moodPose(inp: AnimInput): Pose {
  if (inp.mood === 'tired') {
    // F8: under 30 stamina between points the player bends over with hands near the knees, chest heaving.
    const b = Math.sin(inp.moodT * 3.4);
    const torso: Torso = { lean: 0.72 + 0.05 * b, twist: 0, roll: 0.03 * Math.sin(inp.moodT * 1.7) };
    const legR: LegPose = { hip: 0.34, roll: 0.03, knee: 0.55 };
    const legL: LegPose = { hip: 0.34, roll: -0.03, knee: 0.55 };
    const rootY = groundOffset(legR, legL);
    return {
      rootY,
      torsoLean: torso.lean,
      torsoTwist: 0,
      torsoRoll: torso.roll,
      headPitch: -0.42 + 0.06 * b,
      headYaw: 0,
      armR: aim(1, { x: 0.3, y: 0.86 + 0.03 * b, z: 0.26 }, torso, rootY),
      armL: aim(-1, { x: 0.3, y: 0.86 + 0.03 * b, z: -0.26 }, torso, rootY),
      legR,
      legL,
    };
  }
  if (inp.mood === 'celebrate') {
    const s = Math.sin(inp.moodT * 6.5);
    const torso: Torso = { lean: -0.06, twist: 0.12 * s, roll: 0.05 * s };
    const legR: LegPose = { hip: 0.14, roll: 0.02, knee: 0.22 };
    const legL: LegPose = { hip: 0.14, roll: -0.02, knee: 0.22 };
    const rootY = groundOffset(legR, legL, Math.abs(s) * 0.09);
    return {
      rootY,
      torsoLean: torso.lean,
      torsoTwist: torso.twist,
      torsoRoll: torso.roll,
      headPitch: 0.22,
      headYaw: 0,
      armR: aim(1, { x: 0.25, y: 2.12, z: 0.5 }, torso, rootY),
      armL: aim(-1, { x: 0.18, y: 1.98, z: -0.28 }, torso, rootY),
      legR,
      legL,
    };
  }
  const torso: Torso = { lean: 0.32, twist: 0, roll: 0.04 * Math.sin(inp.moodT * 2) };
  const legR: LegPose = { hip: 0.2, roll: 0, knee: 0.35 };
  const legL: LegPose = { hip: 0.2, roll: 0, knee: 0.35 };
  const rootY = groundOffset(legR, legL);
  return {
    rootY,
    torsoLean: torso.lean,
    torsoTwist: 0,
    torsoRoll: torso.roll,
    headPitch: -0.35,
    headYaw: 0,
    armR: aim(1, { x: 0.14, y: 0.72, z: 0.3 }, torso, rootY),
    armL: aim(-1, { x: 0.14, y: 0.72, z: -0.3 }, torso, rootY),
    legR,
    legL,
  };
}

/** Pose for one frame. Swings win over serve stance, which wins over mood and locomotion. */
export function poseFor(inp: AnimInput): Pose {
  if (inp.swingT >= 0) return swingPose(inp);
  if (inp.serveT >= 0) return servePose(inp);
  const base = movePose(inp);
  if (inp.mood === 'none') return base;
  const pose = mixPose(base, moodPose(inp), ease(inp.moodT / 0.2));
  if (inp.feet) {
    // M2: the mood takes over the upper body (head, torso, arms); the legs stay on the step engine, so the feet
    // stay planted in the world and pivot with real steps (e.g. turning back to the net after a lost point).
    const st = strideLegs(
      { hipY: inp.feet.hipY, r: inp.feet.r, l: inp.feet.l },
      { lean: pose.torsoLean, twist: pose.torsoTwist, roll: pose.torsoRoll },
    );
    pose.legR = st.legR;
    pose.legL = st.legL;
    pose.rootY = st.rootY;
  }
  return pose;
}
