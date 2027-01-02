// Character view: owns a realistic human model and feeds the pure animation with sim state.
// Animation never drives the sim.
import type * as THREE from 'three';
import type { SurfaceName } from '../sim/ball.ts';
import type { SwingType } from '../net/protocol.ts';
import type { ContactFeel } from '../sim/matchTypes.ts';
import { chooseStroke, type StrokeName } from '../sim/stroke.ts';
import { HOP_LAND, HOP_TIME, ease, type Mood } from './anim.ts';
import { movePose, poseFor } from './poses.ts';
import { createHuman, type LegRigPose } from './human.ts';
import type { ClothRig } from './cloth.ts';
import { windToModel } from './clothSprings.ts';
import { createMocapDriver, loadStrokes, type MocapSnapshot } from './mocapPlayer.ts';
import { createRunDriver, RUN_MIN_SPEED, RUN_TURN_LO, type RunDriver } from './mocapRun.ts';
import { ANKLE_FLOOR, createStrideDriver, strideFrame, urgencyOf, type StrideSnapshot } from './stride.ts';
import { keepFeetApart } from './legs.ts';
import { withLegs } from './mocapClips.ts';
import { bodyVel, CLIP_ANKLE, createLegMixer, faceTarget, stepYaw, trackSpeed, type LegMixState } from './bodyFrame.ts';
import { gripFor, type GripName } from './grip.ts';

const MIX = 0.12; // cross-fade between the procedural pose and the mocap run (s)
export type PlayerViewOptions = { x: number; facing: 1 | -1; url: string; racket: number; racketUrl?: string; backhand?: 1 | 2; mocapUrl?: string; gaitUrl?: string; tint?: number; clothDebug?: boolean };

/** What the view needs from the sim / presentation each frame. */
export type PlayerInput = {
  t: number; // match time (s)
  x?: number; // depth position on the court (m); default: the fixed x given at creation
  z: number; // lateral position on the court (m)
  swingT: number; // -1 idle, else seconds since the swing started
  serveT: number; // >= 0 while this character is preparing to serve, else -1
  serveToss?: number; // M5: -1 (or missing) while bouncing the ball, else seconds since the toss started
  ball: { x: number; y: number; z: number }; // world ball position
  incoming: boolean; // the ball is flying toward this character
  mood: Mood;
  moodT: number; // seconds since the mood started
  shot?: SwingType; // shot type of the swing (rally; default topspin)
  bounces?: number; // bounces since the last hit (0 = volley, from Tappa 7)
  stroke?: StrokeName; // stroke latched by the sim (or recorded in the replay); overrides the lookup
  vx?: number; // forward speed (m/s), + = toward the net (from Tappa 7)
  slide?: boolean; // F9: sliding toward a far ball (lunge pose, no run)
  slideDir?: number; // F9: lateral slide direction (+ = toward +z)
  surface?: SurfaceName; // F9: court surface (grass = low stance, small steps)
  wind?: { x: number; z: number }; // V2: world horizontal wind speed (m/s)
  contact?: ContactFeel | null; // GIO-6: contact quality of the swing (timing and balance), from the sim
};

/** M2: surface slip of the feet this frame (m/s), world position and lateral sign for the dust at the feet. */
export type FootSlip = { speed: number; x: number; z: number; dir: number };
/** Complete presentation state of one player view: replay restarts from the snapshot shown live at the window start. */
export type PlayerSnapshot = {
  turnRate: number; slip: FootSlip | null; runEnter: number; runLeave: number; poseFade: number; freeFade: number;
  yaw: number; lastX: number; lastZ: number; lastT: number; vx: number; vz: number;
  prevSwingT: number; prevIncoming: boolean; hop: number; land: number;
  swingKind: 'rally' | 'serve'; swingSide: 1 | -1; stroke: StrokeName; serveArmed: boolean;
  prep: boolean; prepT: number; // G7 fase 2: shot preparation state and time since it changed (run arms return)
  stride: StrideSnapshot; mocap: MocapSnapshot | null; legMix: LegMixState;
};
export type PlayerView = {
  update(input: PlayerInput): void; readonly root: THREE.Group; readonly hands: THREE.Object3D; readonly stroke: StrokeName; readonly slip: FootSlip | null;
  reset(): void; snapshot(): PlayerSnapshot; restore(s: PlayerSnapshot): void;
  legs(): LegRigPose; setLegs(a: LegRigPose, b: LegRigPose, u: number): void; // shown legs (replay playback)
  readonly cloth: ClothRig; // V2: springs + uniforms (readable in dev probes)
};

export async function createPlayerView(scene: THREE.Scene, opts: PlayerViewOptions): Promise<PlayerView> {
  // Mocap strokes in the match; ?pose=vecchie (no mocapUrl) keeps the old three-point poses.
  const [human, strokes, gait] = await Promise.all([
    createHuman(scene, opts),
    opts.mocapUrl ? loadStrokes(opts.mocapUrl) : Promise.resolve(null),
    opts.gaitUrl ? loadStrokes(opts.gaitUrl) : Promise.resolve(null),
  ]);
  let driver = strokes ? createMocapDriver(strokes) : null;
  const run: RunDriver | null = strokes && gait ? createRunDriver(gait, strokes) : null;
  let stride = createStrideDriver(); // M2 step engine for the legs the mocap gait does not cover
  let turnRate = 0; // body yaw rate (rad/s): the gait clip legs fade out while the body turns fast
  let yawRate = 0; // signed yaw rate (rad/s, + = to the character's right): drives the cloth lag
  let prevTwist = 0; // previous procedural torso twist (rad)
  let twistRate = 0; // torso twist rate (rad/s, + = right): drives the cloth lag
  let slip: FootSlip | null = null; // surface slip of the feet this frame (for the dust)
  let legMix = createLegMixer(); // cross-fade between gait clip legs and stride legs
  let runEnter = 0; // 0..1 ramp when the mocap run replaces the procedural pose
  let runLeave = 0; // seconds left of the cross-fade back to the procedural pose
  let poseFade = MIX; // seconds since the stroke pose replaced the free run (fade in)
  let freeFade = 1; // 0..1: seconds since the free run/pose replaced a mocap frame (fade from the last frame shown)
  let yaw = 0; // body turn toward the ball (rad, + = to the character's right)

  const baseX = opts.x;
  let lastX = baseX;
  let lastZ = 0;
  let lastT = -1;
  let vx = 0;
  let vz = 0;
  let prevSwingT = -1;
  let prevIncoming = false;
  let hop = 0;
  let land = 0; // seconds left of the wide landing after the split-step hop
  let swingKind: 'rally' | 'serve' = 'rally';
  let swingSide: 1 | -1 = 1;
  let stroke: StrokeName = 'forehand';
  let serveArmed = false;
  let prep = false; // G7 fase 2: mocap preparation in progress
  let prepT = -1; // G7 fase 2: seconds since `prep` changed (negative = no transition)

  return {
    root: human.root,
    hands: human.hands.root,
    cloth: human.cloth,
    get stroke() {
      return stroke;
    },
    get slip() {
      return slip;
    },
    update(inp) {
      const dt = lastT >= 0 ? Math.min(Math.max(inp.t - lastT, 0), 0.1) : 0;
      const nowX = inp.x ?? baseX;
      if (lastT >= 0 && inp.t > lastT + 1e-4) {
        const span = inp.t - lastT;
        vz = trackSpeed(vz, (inp.z - lastZ) / span, span); // ignores rewind jumps and the autopilot's 2 cm arrival snap
        vx = trackSpeed(vx, (nowX - lastX) / span, span); // serve resets x in one step
      } else if (inp.t < lastT) {
        vz = 0;
        vx = 0;
      }
      lastZ = inp.z;
      lastX = nowX;
      lastT = inp.t;

      // Latch which swing this is (serve or rally), on which side, and the stroke, at its start.
      if (inp.serveT >= 0) serveArmed = true;
      if (inp.swingT >= 0 && prevSwingT < 0) {
        swingKind = serveArmed ? 'serve' : 'rally';
        serveArmed = false;
        swingSide = (inp.ball.z - inp.z) * opts.facing >= 0 ? 1 : -1;
        stroke = chooseStroke({
          serve: swingKind === 'serve',
          ballY: inp.ball.y,
          ballZ: (inp.ball.z - inp.z) * opts.facing,
          bounces: inp.bounces ?? 1,
          shot: inp.shot ?? 'topspin',
          backhand: opts.backhand ?? 2,
          behind: (inp.ball.x - nowX) * opts.facing <= 0, // GIO-5: ball already passed behind
        });
      }
      if (inp.stroke) stroke = inp.stroke; // the sim decided it (live) or the replay recorded it
      prevSwingT = inp.swingT;

      // Split-step hop when the ball starts coming toward this character, then the wide landing.
      if (inp.incoming && !prevIncoming) {
        hop = HOP_TIME;
        land = 0;
      }
      prevIncoming = inp.incoming;
      const hopBefore = hop;
      hop = Math.max(0, hop - dt);
      if (hopBefore > 0 && hop === 0) land = HOP_LAND;
      else if (land > 0) land = Math.max(0, land - dt);

      // Facing: run turned toward a ball far to the side, turn right around for a ball passed behind (canonical frame).
      const fx = opts.facing;
      const relX = (inp.ball.x - nowX) * fx;
      const relZ = (inp.ball.z - inp.z) * fx;
      const ballAng = Math.atan2(relZ, relX);
      const yawNew = stepYaw(yaw, faceTarget(ballAng, Math.abs(relZ), inp.incoming, inp.swingT >= 0, inp.serveT), dt);
      let dyaw = yawNew - yaw;
      if (dyaw > Math.PI) dyaw -= 2 * Math.PI; else if (dyaw < -Math.PI) dyaw += 2 * Math.PI;
      if (dt > 0) { turnRate = Math.abs(dyaw) / dt; yawRate = dyaw / dt; } // a repeated timestamp (slow motion) keeps the last rate
      yaw = yawNew;
      // M2: canonical world coordinates (forward = facing x world x, right = facing x world z)
      const wx = nowX * fx;
      const wz = inp.z * fx;
      const wvx = vx * fx;
      const wvz = vz * fx;
      const bv = bodyVel(wvx, wvz, yaw);
      const speed = Math.hypot(bv.forward, bv.right);
      // G7 fase 2: ball position relative to the body heading (forward, right), for the head look-at.
      const bc = Math.cos(yaw);
      const bs = Math.sin(yaw);
      const ballRel = { x: relX * bc + relZ * bs, z: -relX * bs + relZ * bc };
      const m = driver?.update({
        t: inp.t, x: nowX, z: inp.z, facing: opts.facing, backhand: opts.backhand ?? 2,
        swingT: inp.swingT, serveT: inp.serveT, serveToss: inp.serveToss, incoming: inp.incoming, stroke, ball: inp.ball,
        contact: inp.contact,
      });
      // G7 fase 2: the shot preparation starts when the mocap driver enters prep: the run arms return to the racket.
      const prepNow = m?.prep === true;
      if (prepNow !== prep) { prep = prepNow; prepT = 0; } else if (prepT >= 0) prepT += dt;
      // feet planted in the world: the body moves and turns over them; the surface sets the grip
      // M3: urgency of the move (ball distance) sets how deep the load before the first step is
      const urgent = urgencyOf(Math.hypot(inp.ball.x - nowX, inp.ball.z - inp.z));
      const feet = stride.update({ t: inp.t, x: wx, z: wz, vx: wvx, vz: wvz, yaw, surface: inp.surface, grass: inp.surface === 'grass', hop, land, urg: urgent, calm: inp.mood !== 'none' });
      slip = null;
      if (feet.slip && dt > 0) {
        const s = feet.slip;
        slip = { speed: s.m / dt, x: s.x * fx, z: s.z * fx, dir: (s.uz < 0 ? -1 : 1) * fx };
      }
      const anim = {
        t: inp.t,
        vz: bv.right,
        vx: bv.forward,
        feet,
        swingT: inp.swingT,
        swingKind,
        swingSide,
        stroke,
        ballY: inp.ball.y,
        ballZ: relZ,
        serveT: inp.serveT,
        hop,
        land,
        mood: inp.mood,
        moodT: inp.moodT,
        slide: inp.slide,
        slideDir: inp.slideDir,
        surface: inp.surface,
        ballRel,
        prep,
        prepT,
      };
      const pose = poseFor(anim);
      if (dt > 0) twistRate = Math.max(-25, Math.min(25, (pose.torsoTwist - prevTwist) / dt));
      prevTwist = pose.torsoTwist;
      human.root.position.x = nowX;
      human.root.position.z = inp.z;
      human.root.rotation.y = (fx * Math.PI) / 2 - yaw; // model faces +z: face the net, turned by yaw
      // V2: cloth springs. Body axes: model +Z forward, +X left (so left = -right). Rel. wind = wind - speed.
      const windLocal = inp.wind ? windToModel(inp.wind.x, inp.wind.z, human.root.rotation.y) : { left: 0, forward: 0 };
      human.cloth.update({
        dt, vLeft: -bv.right, vForward: bv.forward,
        windLeft: windLocal.left, windForward: windLocal.forward,
        yawRate, twistRate,
      });
      // Running to the ball the body keeps facing the run: the wind-up torso of the preparation clip (turned
      // ~90 deg to the side) is not shown until the player slows down or the swing itself starts.
      const mv = m && m.prep && speed >= RUN_MIN_SPEED ? null : m;
      // A1: grip of the stroke (changed in preparation: the mocap clip names the stroke before contact).
      const idleGrip: GripName = inp.serveT >= 0 && inp.swingT < 0 ? 'continental' : gripFor(stroke, inp.shot);
      const clipGrip: GripName = mv?.clip ? gripFor(mv.clip as StrokeName, inp.shot) : idleGrip;
      if (mv?.frame) {
        // Still moving while preparing or finishing the stroke: the legs keep running (never during the serve,
        // and only planted around contact), otherwise the character slides over the court in a frozen stance.
        let frame = mv.frame;
        let rest = CLIP_ANKLE;
        if (inp.serveT < 0 && !inp.slide) {
          if (run && speed >= RUN_MIN_SPEED) {
            const r = run.update({ t: inp.t, forward: bv.forward, right: bv.right, turn: turnRate });
            // M2: while moving, the stroke legs come from the same source as the free run (mocap clip in its band,
            // procedural stride otherwise), with a short cross-fade when the source changes
            const u = Math.min(1, (speed - RUN_MIN_SPEED) / 0.3);
            if (u > 0) {
              const clipLegs = r.moving && r.weight > 0.001;
              const key = clipLegs ? 'clip' : 'stride';
              const legs = legMix.mix(key, clipLegs ? r.frame : strideFrame(movePose(anim)), dt, clipLegs ? CLIP_ANKLE : ANKLE_FLOOR);
              frame = withLegs(frame, legs, u);
              rest = CLIP_ANKLE + (legMix.ankle - CLIP_ANKLE) * u; // u = withLegs weight: the stroke clip legs keep the clip rest
            }
          } else if (speed < RUN_MIN_SPEED) {
            // Standing still with a mocap stroke frame (prep, swing): the clip stance takes the legs only when the
            // stride feet are home and the body is not turning fast. After the wide split-step landing and while
            // the body turns around (ball passed behind) the stride legs stay: real recovery steps and pivot steps
            // planted in the world, then a short cross-fade to the clip stance.
            const busy = !feet.settled || turnRate > RUN_TURN_LO;
            // 'stance' is its own source: the stroke clip legs and the gait clip legs must not share the key,
            // or starting/stopping a run would swap the legs without the cross-fade (pelvis popping).
            const legs = legMix.mix(busy ? 'stride' : 'stance', busy ? strideFrame(movePose(anim)) : mv.frame, dt, busy ? ANKLE_FLOOR : CLIP_ANKLE);
            frame = withLegs(frame, legs, 1);
            rest = legMix.ankle;
          }
        } else {
          legMix.reset();
        }
        // M4: the legs shown (clip stance, stride legs, their blends) never touch or cross: feet moved apart
        frame = keepFeetApart(frame);
        if (poseFade < MIX) poseFade = Math.min(MIX, poseFade + dt);
        human.applyFrame(frame, Math.min(mv.blend, ease(poseFade / MIX)), { aim: mv.aim, grip: clipGrip, ankleRest: rest });
        runEnter = 0;
        runLeave = 0;
        freeFade = 0;
      } else {
        poseFade = 0;
        legMix.reset();
        // Back from a mocap frame (e.g. the prep hidden while running) the free pose fades in over MIX:
        // jumping straight to the procedural pose made the whole body pop.
        freeFade = Math.min(1, freeFade + dt / MIX);
        const ff = ease(freeFade);
        // M4: mocap run while the ball is not being played (no serve stance, split-step hop, slide or mood).
        const free = inp.swingT < 0 && inp.serveT < 0 && inp.mood === 'none' && hop <= 0 && !inp.slide && (!mv || mv.blend >= 1);
        const r = free && run ? run.update({ t: inp.t, forward: bv.forward, right: bv.right, turn: turnRate }) : null;
        if (r && r.moving && r.weight > 0.001) {
          runEnter = Math.min(1, runEnter + dt / MIX);
          runLeave = MIX;
          human.applyMix(pose, r.frame, r.weight * ease(runEnter), { grip: idleGrip }, ff);
        } else if (runLeave > 0) {
          const b = 1 - runLeave / MIX;
          runLeave = Math.max(0, runLeave - dt);
          runEnter = 0;
          human.apply(pose, Math.max(mv ? mv.blend : 1, b) * ff, idleGrip);
        } else {
          runEnter = 0;
          human.apply(pose, (mv ? mv.blend : 1) * ff, idleGrip);
        }
      }
    },
    reset() {
      driver = strokes ? createMocapDriver(strokes) : null;
      stride = createStrideDriver();
      legMix.reset();
      human.cloth.reset();
      turnRate = 0; yawRate = 0; prevTwist = 0; twistRate = 0; slip = null; runEnter = 0; runLeave = 0; poseFade = MIX; freeFade = 1;
      yaw = 0; lastX = baseX; lastZ = 0; lastT = -1; vx = 0; vz = 0; prevSwingT = -1; prevIncoming = false;
      hop = 0; land = 0; swingKind = 'rally'; swingSide = 1; stroke = 'forehand'; serveArmed = false; prep = false; prepT = -1;
    },
    snapshot(): PlayerSnapshot {
      return {
        turnRate, slip: slip ? { ...slip } : null, runEnter, runLeave, poseFade, freeFade, yaw, lastX, lastZ, lastT, vx, vz,
        prevSwingT, prevIncoming, hop, land, swingKind, swingSide, stroke, serveArmed, prep, prepT,
        stride: stride.snapshot(), mocap: driver ? driver.snapshot() : null, legMix: legMix.snapshot(),
      };
    },
    restore(s: PlayerSnapshot) {
      turnRate = s.turnRate; slip = s.slip ? { ...s.slip } : null; runEnter = s.runEnter; runLeave = s.runLeave; poseFade = s.poseFade; freeFade = s.freeFade ?? 1;
      yaw = s.yaw; lastX = s.lastX; lastZ = s.lastZ; lastT = s.lastT; vx = s.vx; vz = s.vz;
      prevSwingT = s.prevSwingT; prevIncoming = s.prevIncoming; hop = s.hop; land = s.land;
      swingKind = s.swingKind; swingSide = s.swingSide; stroke = s.stroke; serveArmed = s.serveArmed;
      prep = s.prep; prepT = s.prepT;
      stride.restore(s.stride);
      human.cloth.reset(); yawRate = 0; prevTwist = 0; twistRate = 0;
      if (!driver && strokes) driver = createMocapDriver(strokes);
      if (driver && s.mocap) driver.restore(s.mocap);
      legMix.restore(s.legMix);
    },
    legs() {
      return human.captureLegs();
    },
    setLegs(a, b, u) {
      human.applyLegs(a, b, u);
    },
  };
}
