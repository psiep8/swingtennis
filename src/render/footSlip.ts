// M2 real foot-slip measure (replaces the gait-coverage estimate of the first M2 run): the feet actually shown
// on screen, sampled at 60 Hz and tracked in WORLD space. Used by tools/bench/matches.mjs and tests/m2.test.ts.
// Legs are rebuilt with the same modules and rules as player.ts + poses.ts for the human player (facing +1):
// - stroke mocap frame: withLegs(stroke, running legs, u), u = speed ramp; running legs = run clip in its band
//   or the procedural stride legs (strideFrame + movePose), standing still the stroke keeps its own legs
// - free run: crossfade between the procedural pose (stride-engine feet + 2-bone IK) and the run mocap frame
// - otherwise: the procedural pose (stride-engine feet while moving, hop/idle legs while standing)
// A foot is planted when its ankle is within DOWN_TOL of the lower ankle of the last FLOOR_WIN samples (the
// lower foot is always planted by construction in every source: pose rootY, mocap frames, stride engine).
// While a foot stays planted from one sample to the next, its horizontal world displacement is slip.
// Out of play, after a jump of the body (new point, replay cut) and during a deliberate slide (F9, grass) the
// feet are not tracked. Pure math on the render modules.
import { BODY, HOP_LAND, HOP_TIME, ease, legPoints, rotTorso, type AnimInput, type Pose, type Vec3 } from './anim.ts';
import { movePose, poseFor } from './poses.ts';
import { createStrideDriver, strideFrame, urgencyOf } from './stride.ts';
import { createRunDriver, RUN_MIN_SPEED, RUN_TURN_LO, type RunDriver, type RunResult } from './mocapRun.ts';
import { withLegs, type ClipSet, type Frame } from './mocapClips.ts';
import { frameLegGap, keepFeetApart, MIN_GAP } from './legs.ts';
import { bodyVel, createLegMixer, faceTarget, stepYaw, yawed } from './bodyFrame.ts';
import type { SurfaceName } from '../sim/ball.ts';
import type { StrokeName } from '../sim/stroke.ts';

const DOWN_TOL = 0.02; // m: a foot is planted when its ankle is this close to the floor ankle height
const FLOOR_WIN = 30; // samples (0.5 s): the floor ankle height is the lowest ankle seen in this window
const MIX = 0.12; // s: same ramp as player.ts when the mocap run replaces the procedural pose
const SLIP_RATE = 0.05; // m/s: a planted foot moving faster than this counts as sliding in that sample

/** One 60 Hz sample of the human player, same data player.ts gets (velocities in the player's frame). */
export type FootSample = {
  t: number; x: number; z: number; vx: number; vz: number; dt: number; play: boolean;
  swingT: number; serveT: number; stroke: StrokeName; ballY: number; ballZ: number; incoming: boolean;
  slide: boolean; slideDir: number; surface: SurfaceName; frame: Frame | null;
  prep?: boolean; // the frame is the stroke preparation (ignored while running, as in player.ts)
  ballRelX?: number; // ball.x - playerX in the player's canonical frame (for the turn toward the ball)
};
type Ankles = { r: Vec3; l: Vec3 };
export type FootSource = 'pose' | 'blend' | 'mocap' | 'stroke';
export type FootTotals = {
  samples: number; runM: number; slipM: number; stances: number; stanceSlipSum: number; stanceSlipMax: number;
  stepsOver1cm: number; downSamples: number; slipSamples: number;
  // leg clearance of the displayed legs (frameLegGap on the frame shown: clip, stride-frame or blended legs)
  legSamples: number; legContacts: number; legCrosses: number; minShin: number; minFoot: number;
  src: Record<FootSource, { slip: number; down: number; st: number }>;
};

/** Canonical ankle of a procedural pose: the leg FK rotated by the torso (human.ts rotates the leg bones by
 *  the hips quaternion), plus the body drop rootY. Without the torso rotation a leaning body would read as slip. */
const anklesOfPose = (pose: Pose): Ankles => {
  const one = (leg: Pose['legR'], side: 1 | -1): Vec3 => {
    const a = legPoints(leg, side).ankle;
    const w = rotTorso({ x: a.x, y: a.y - BODY.hipY, z: a.z }, pose.torsoLean, pose.torsoTwist, pose.torsoRoll);
    return { x: w.x, y: w.y + BODY.hipY + pose.rootY, z: w.z };
  };
  return { r: one(pose.legR, 1), l: one(pose.legL, -1) };
};
const anklesOfFrame = (f: Frame): Ankles => ({
  r: { x: f.rAnkle![0], y: f.rAnkle![1], z: f.rAnkle![2] },
  l: { x: f.lAnkle![0], y: f.lAnkle![1], z: f.lAnkle![2] },
});
const lerpAnkles = (a: Ankles, b: Ankles, u: number): Ankles => {
  const m = (p: Vec3, q: Vec3): Vec3 => ({ x: p.x + (q.x - p.x) * u, y: p.y + (q.y - p.y) * u, z: p.z + (q.z - p.z) * u });
  return { r: m(a.r, b.r), l: m(a.l, b.l) };
};

export type FootWatcher = { tot: FootTotals; update(p: FootSample): void };

export function createFootWatcher({ gait, strokes, tol = DOWN_TOL }: { gait: ClipSet; strokes: ClipSet; tol?: number }): FootWatcher {
  const run: RunDriver = createRunDriver(gait, strokes);
  const stride = createStrideDriver();
  let turnRate = 0; // body yaw rate (rad/s): the gait clip legs fade out while the body turns fast
  const legMix = createLegMixer();
  let yaw = 0;
  let hop = 0;
  let land = 0;
  let prevIncoming = false;
  let prevSwingT = -1;
  let serveArmed = false;
  let swingKind: 'rally' | 'serve' = 'rally';
  let runEnter = 0;
  let runLeave = 0;
  let lastRunA: Ankles | null = null; // ankles of the last mocap run frame shown
  let prevX = 0;
  let prevZ = 0;
  let hasPrev = false;
  const down = [false, false];
  let inContact = false;
  let inCross = false;
  const at: [number, number][] = [[0, 0], [0, 0]]; // last world position while planted (left, right)
  const lows: number[] = []; // recent lowest-ankle heights: the floor reference follows the current gait
  const stance = [0, 0]; // slip collected in the current stance (m)
  const tot: FootTotals = {
    samples: 0, runM: 0, slipM: 0, stances: 0, stanceSlipSum: 0, stanceSlipMax: 0, stepsOver1cm: 0,
    downSamples: 0, slipSamples: 0,
    legSamples: 0, legContacts: 0, legCrosses: 0, minShin: Infinity, minFoot: Infinity,
    src: { pose: { slip: 0, down: 0, st: 0 }, blend: { slip: 0, down: 0, st: 0 }, mocap: { slip: 0, down: 0, st: 0 }, stroke: { slip: 0, down: 0, st: 0 } },
  };

  return {
    tot,
    update(p) {
      const dt = p.dt;
      // split-step hop and swing kind: same logic as player.ts
      if (p.incoming && !prevIncoming) {
        hop = HOP_TIME;
        land = 0;
      }
      prevIncoming = p.incoming;
      const hopBefore = hop;
      hop = Math.max(0, hop - dt);
      if (hopBefore > 0 && hop === 0) land = HOP_LAND;
      else if (land > 0) land = Math.max(0, land - dt);
      if (p.serveT >= 0) serveArmed = true;
      if (p.swingT >= 0 && prevSwingT < 0) {
        swingKind = serveArmed ? 'serve' : 'rally';
        serveArmed = false;
      }
      prevSwingT = p.swingT;

      const vx = p.vx;
      const vz = p.vz;
      const speed = Math.hypot(vx, vz);
      // facing toward the ball and body frame: same rules as player.ts
      const ballAng = p.ballRelX !== undefined ? Math.atan2(p.ballZ, p.ballRelX) : 0;
      const yawNew = stepYaw(yaw, faceTarget(ballAng, Math.abs(p.ballZ), p.incoming, p.swingT >= 0, p.serveT), dt);
      if (dt > 0) turnRate = Math.abs(yawNew - yaw) / dt; // same rule as player.ts
      yaw = yawNew;
      const bv = bodyVel(vx, vz, yaw);
      // M3: same urgency the view uses for the load before the first step (ball distance in the player's frame)
      const urgent = urgencyOf(Math.hypot(p.ballRelX ?? 0, p.ballZ));
      const feet = stride.update({ t: p.t, x: p.x, z: p.z, vx, vz, yaw, surface: p.surface, grass: p.surface === 'grass', hop, land, urg: urgent });
      const brx = p.ballRelX ?? 0;
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const anim: AnimInput = {
        t: p.t, vz: bv.right, vx: bv.forward, feet, swingT: p.swingT, swingKind, swingSide: 1, stroke: p.stroke,
        ballY: p.ballY, ballZ: p.ballZ, serveT: p.serveT, hop, land, mood: 'none', moodT: 0,
        slide: p.slide, slideDir: p.slideDir, surface: p.surface,
        ballRel: { x: brx * cy + p.ballZ * sy, z: -brx * sy + p.ballZ * cy },
      };
      const pose = poseFor(anim);
      const poseA = anklesOfPose(pose);
      let a = poseA;
      let src: FootSource = 'pose';
      let legF: Frame | null = null; // displayed legs as a frame, for the leg clearance
      let r: RunResult | null = null;
      const frame = p.frame && !(p.prep && speed >= RUN_MIN_SPEED) ? p.frame : null;
      if (frame) {
        let f = frame;
        if (p.serveT < 0 && !p.slide) {
          if (speed >= RUN_MIN_SPEED) {
            r = run.update({ t: p.t, forward: bv.forward, right: bv.right, turn: turnRate });
            const u = Math.min(1, (speed - RUN_MIN_SPEED) / 0.3);
            if (u > 0) {
              const clipLegs = r.moving && r.weight > 0.001;
              const legs = legMix.mix(clipLegs ? 'clip' : 'stride', clipLegs ? r.frame : strideFrame(movePose(anim)), dt);
              f = withLegs(f, legs, u);
            }
          } else {
            // same rule as player.ts: the clip stance takes the legs only when the stride is settled and the body
            // is not turning fast (recovery steps after the wide landing and pivot steps stay stride legs)
            const busy = !feet.settled || turnRate > RUN_TURN_LO;
            const legs = legMix.mix(busy ? 'stride' : 'stance', busy ? strideFrame(movePose(anim)) : frame, dt);
            f = withLegs(f, legs, 1);
          }
        } else {
          legMix.reset();
        }
        f = keepFeetApart(f); // same guard as player.ts: the legs shown never touch or cross
        a = anklesOfFrame(f);
        legF = f;
        src = 'stroke';
        runEnter = 0;
        runLeave = 0;
      } else {
        legMix.reset();
        const free = p.swingT < 0 && p.serveT < 0 && hop <= 0 && !p.slide;
        const rf = free ? run.update({ t: p.t, forward: bv.forward, right: bv.right, turn: turnRate }) : null;
        if (rf && rf.moving && rf.weight > 0.001) {
          runEnter = Math.min(1, runEnter + dt / MIX);
          runLeave = MIX;
          const w = rf.weight * ease(runEnter);
          lastRunA = anklesOfFrame(rf.frame);
          a = lerpAnkles(poseA, lastRunA, w);
          if (w > 0.995) legF = rf.frame;
          src = w > 0.995 ? 'mocap' : 'blend';
        } else if (runLeave > 0 && lastRunA) {
          // player.ts fades the procedural pose back over the last mocap frame after the clip stops
          const b = 1 - runLeave / MIX;
          runLeave = Math.max(0, runLeave - dt);
          runEnter = 0;
          a = lerpAnkles(lastRunA, poseA, b);
          src = 'blend';
        } else {
          runEnter = 0;
          legF = strideFrame(pose);
        }
      }

      // world foot positions (canonical ankles rotated by the body yaw)
      const wl = yawed(a.l, yaw);
      const wr = yawed(a.r, yaw);
      const w: [number, number][] = [[p.x + wl.x, p.z + wl.z], [p.x + wr.x, p.z + wr.z]];
      // out of play (serve stance, between points), a jump of the body (new point, replay cut) or a deliberate
      // slide on grass: the feet are not tracked, the next plant starts clean
      const jump = !hasPrev || dt <= 0 || dt > 0.1 || Math.hypot(p.x - prevX, p.z - prevZ) > 0.5;
      const live = p.play && !jump && !p.slide;
      if (!live) {
        down[0] = down[1] = false;
        stance[0] = stance[1] = 0;
        lows.length = 0;
      }
      const low = Math.min(a.l.y, a.r.y);
      if (live) {
        lows.push(low);
        if (lows.length > FLOOR_WIN) lows.shift();
      }
      const floorY = lows.length > 0 ? Math.min(...lows) : low;
      const dn = live ? [a.l.y <= floorY + tol, a.r.y <= floorY + tol] : [false, false];
      const bs = tot.src[src];
      for (let i = 0; i < 2; i++) {
        if (dn[i] && down[i]) {
          const d = Math.hypot(w[i]![0] - at[i]![0], w[i]![1] - at[i]![1]);
          tot.slipM += d;
          stance[i]! += d;
          tot.downSamples++;
          bs.slip += d;
          bs.down++;
          if (d / Math.max(dt, 1e-6) > SLIP_RATE) tot.slipSamples++;
        } else if (dn[i] && !down[i]) {
          stance[i] = 0; // stance begins
        } else if (!dn[i] && down[i]) {
          // stance ends: record its slip
          tot.stances++;
          bs.st++;
          const s = stance[i]!;
          tot.stanceSlipSum += s;
          tot.stanceSlipMax = Math.max(tot.stanceSlipMax, s);
          if (s > 0.01) tot.stepsOver1cm++;
          stance[i] = 0;
        }
        down[i] = dn[i]!;
        at[i] = w[i]!;
      }
      // leg clearance of the legs shown (shin-shin, foot-foot, crossing): only in play, not on resets/slides
      if (live && legF) {
        const lg = frameLegGap(legF);
        tot.legSamples++;
        tot.minShin = Math.min(tot.minShin, lg.shin);
        tot.minFoot = Math.min(tot.minFoot, lg.foot);
        if (lg.gap < MIN_GAP) {
          if (!inContact) {
            tot.legContacts++;
            inContact = true;
          }
        } else inContact = false;
        if (lg.crossed) {
          if (!inCross) {
            tot.legCrosses++;
            inCross = true;
          }
        } else inCross = false;
      } else {
        inContact = false;
        inCross = false;
      }
      if (live && hasPrev) tot.runM += Math.hypot(p.x - prevX, p.z - prevZ);
      prevX = p.x;
      prevZ = p.z;
      hasPrev = true;
      tot.samples++;
    },
  };
}
