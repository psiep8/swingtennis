// Mocap stroke playback in the match (MOVIMENTI-E-STADI.md, M3): timing, blending and contact IK.
// Reads public/mocap/strokes.json (built by tools/mocap/build_clips.py). Pure frame math, no three.js.
import { PLAYER, SERVE } from '../config.ts';
import { SERVE_T } from '../sim/serve.ts';
import type { StrokeName } from '../sim/stroke.ts';
import { strokeSide } from '../sim/stroke.ts';
import type { ContactFeel } from '../sim/matchTypes.ts';
import { contactTarget, ease } from './anim.ts';
import { contactTweak } from './contactPose.ts';
import { mixFrames, sampleStroke, type ClipSet, type Frame } from './mocapClips.ts';
import { aimArm, twoHands, twoHandsAim } from './mocapArm.ts';
import type { AimTarget } from './retarget.ts';

const MIX = 0.12; // cross-fade between states (s)
const PREP_START = 0.7; // start the preparation when the ball is closer than this (s)
const PREP_WAIT = 0.3; // hold the racket back at this distance from impact (s)
const BOUNCE_CLIP = -1.46; // serve clip time while waiting: left hand low, racket in front (ball bouncing)

// Stroke -> clip in strokes.json. Slice uses the base clip with a small arm correction (see sliceTweak).
const CLIPS: Record<StrokeName, string | null> = {
  serve: 'serve', forehand: 'forehand', forehandSlice: 'forehand', backhand1: 'backhand1', backhand2: 'backhand2',
  backhandSlice: 'backhand1', smash: 'smash', volleyFh: 'volleyFh', volleyBh: 'volleyBh', recover: null,
  // GIO-5: placeholder clips until captured stroke clips for every action (GIC-2): forehand clip for the stretched
  // forehand, low compact volley clip for the between-the-legs recovery, both corrected below.
  forehandStretch: 'forehand', tweener: 'volleyBh',
};
const AFTER: Record<string, number> = { forehand: 0.7, backhand1: 0.7, backhand2: 0.7, serve: 0.7, smash: 0.7, volleyFh: 0.5, volleyBh: 0.5 };
const BEFORE: Record<string, number> = { forehand: 0.9, backhand1: 0.9, backhand2: 0.9, serve: 1.5, smash: 1.1, volleyFh: 0.6, volleyBh: 0.6 };

export type MocapRequest = {
  t: number; x: number; z: number; facing: 1 | -1; backhand: 1 | 2;
  swingT: number; serveT: number; incoming: boolean; stroke: StrokeName;
  serveToss?: number; // M5: -1 while bouncing the ball, else seconds since the toss started
  ball: { x: number; y: number; z: number };
  contact?: ContactFeel | null; // GIO-6: contact quality (timing and balance) shown on the stroke
};
// A1: `aim` è la mira di contatto in spazio personaggio (x avanti, y su, z destra, metri), tipo AimTarget di retarget.ts.
export type MocapResult = { frame: Frame | null; blend: number; aim?: AimTarget; clip?: string; prep?: boolean };
/** Complete driver state, for the replay to restart from the state shown live at the replay window start. */
export type MocapSnapshot = {
  mode: 'idle' | 'prep' | 'swing' | 'serve' | 'bounce' | 'toss'; clip: string; lastFrame: Frame | null; mixFrom: Frame | null;
  mixT0: number; fromImpact: number; prepFrom: number; enterT: number; exitT: number; prevT: number;
  prevBall: { x: number; y: number; z: number } | null; bvx: number; twoHandFadeT: number;
};
export type MocapDriver = { update(req: MocapRequest): MocapResult; snapshot(): MocapSnapshot; restore(s: MocapSnapshot): void };

export async function loadStrokes(url: string): Promise<ClipSet | null> {
  try {
    const r = await fetch(url);
    if (!r.ok) return null;
    return (await r.json()) as ClipSet;
  } catch {
    return null;
  }
}

// Aim the right arm so the racket HEAD (rTip) points at `target` (upright character space: x forward, y up, z right).
// The capture and our model differ in proportions, so only the direction from the shoulder is copied: the tip
// keeps the captured reach from the shoulder. The wrist is then moved toward the point that puts the tip there.
const SHOULDER_R: [number, number, number] = [0, 1.45, 0.2]; // upright right shoulder in character space (m)
function aimTip(f: Frame, target: [number, number, number], w: number, maxMove: number): void {
  const S = f.rShoulder, W = f.rWrist, T = f.rTip;
  if (!S || !W || !T || w <= 0 || !f.rElbow) return;
  const ax = target[0] - SHOULDER_R[0], ay = target[1] - SHOULDER_R[1], az = target[2] - SHOULDER_R[2];
  const al = Math.hypot(ax, ay, az) || 1;
  const reach = Math.hypot(T[0] - S[0], T[1] - S[1], T[2] - S[2]);
  const tx = S[0] + (ax / al) * reach, ty = S[1] + (ay / al) * reach, tz = S[2] + (az / al) * reach;
  // Racket direction (wrist -> tip) is kept, so moving the wrist by D moves the tip by the same D.
  // Full aim on a copy, then blend rElbow/rWrist/rTip by w: at w = 1 it is the same aim as before, while at small w
  // the elbow stays near the captured pose (aimArm's elbow carries a constant natural-side pull, not scaled by w:
  // applying it at w = 0.03 snapped the elbow a few cm when the aim window opened or closed on the new clips).
  const g: Frame = { ...f };
  aimArm(g, 'r', [tx - (T[0] - W[0]), ty - (T[1] - W[1]), tz - (T[2] - W[2])], 1, maxMove);
  for (const j of ['rElbow', 'rWrist', 'rTip'] as const) {
    const a = f[j], b = g[j];
    if (a && b) f[j] = [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w, a[2] + (b[2] - a[2]) * w];
  }
}

// Slice adaptation (doc 1.3): high preparation, low and forward exit, same base clip.
function sliceTweak(f: Frame, fromImpact: number): Frame {
  const g: Frame = { ...f };
  const up = Math.min(Math.max(-fromImpact / 0.5, 0), 1) * 0.28;
  const down = Math.min(Math.max((fromImpact - 0.12) / 0.35, 0), 1);
  for (const j of ['rElbow', 'rWrist', 'rTip']) {
    const p = g[j];
    if (p) g[j] = [p[0] + 0.22 * down, p[1] + up - 0.45 * down, p[2]];
  }
  return g;
}

// GIO-5: stretched forehand adaptation (placeholder for the captured clip, GIC-2): lower lunge and a wider reach.
function stretchTweak(f: Frame, fromImpact: number): Frame {
  const g: Frame = { ...f };
  const reach = Math.min(Math.max(1 - Math.abs(fromImpact) / 0.45, 0), 1);
  const low = Math.min(Math.max((fromImpact - 0.1) / 0.35, 0), 1);
  for (const j of ['rElbow', 'rWrist', 'rTip'] as const) {
    const p = g[j];
    if (p) g[j] = [p[0] + 0.12 * reach, p[1] - 0.22 * low - 0.05 * reach, p[2] + 0.06 * reach];
  }
  return g;
}

// GIO-5: between-the-legs adaptation (placeholder for the captured clip, GIC-2): racket dropped low until the end.
function tweenerTweak(f: Frame, fromImpact: number): Frame {
  const g: Frame = { ...f };
  const low = Math.min(Math.max(1 - Math.max(fromImpact, 0) / 0.4, 0), 1);
  for (const j of ['rElbow', 'rWrist', 'rTip'] as const) {
    const p = g[j];
    if (p) g[j] = [p[0], p[1] - 0.35 * low, p[2] - 0.05 * low];
  }
  return g;
}

export function createMocapDriver(set: ClipSet): MocapDriver {
  let mode: 'idle' | 'prep' | 'swing' | 'serve' | 'bounce' | 'toss' = 'idle';
  let clip = '';
  let lastFrame: Frame | null = null;
  let mixFrom: Frame | null = null;
  let mixT0 = -1;
  let fromImpact = 0;
  let prepFrom = -PREP_WAIT;
  let enterT = -1;
  let exitT = -1;
  let prevT = -1;
  let prevBall: { x: number; y: number; z: number } | null = null;
  let bvx = 0;
  // M5 fix: una preparazione a due mani (backhand2) che passa a uno swing a una mano (volleyBh, forehand, smash...)
  // lascia la presa a due mani in modo graduale lungo lo stesso cross-fade, invece di lasciarla di colpo al primo
  // frame di swing (il gomito sinistro sul rig saltava ~20 cm).
  let twoHandFadeT = -1;

  const toIdle = (t: number): void => {
    if (mode !== 'idle') {
      mode = 'idle';
      clip = '';
      mixFrom = null;
      mixT0 = -1;
      lastFrame = null;
      exitT = t;
      twoHandFadeT = -1;
    }
  };
  const start = (next: typeof mode, name: string, t: number): void => {
    if (mode !== next || clip !== name) {
      if (lastFrame) {
        mixFrom = lastFrame;
        mixT0 = t;
      }
      if (mode === 'prep' && clip === 'backhand2' && next === 'swing' && name !== 'backhand2') twoHandFadeT = t;
      mode = next;
      clip = name;
    }
  };
  const predict = (r: MocapRequest): string => {
    const bz = (r.ball.z - r.z) * r.facing;
    if (r.ball.y > 1.8) return 'smash';
    if (bz >= 0) return 'forehand';
    return r.backhand === 1 ? 'backhand1' : 'backhand2';
  };

  return {
    update(r: MocapRequest): MocapResult {
      const dt = prevT >= 0 ? Math.min(Math.max(r.t - prevT, 0), 0.1) : 0;
      if (prevBall && dt > 1e-4 && dt < 0.2) bvx = (r.ball.x - prevBall.x) / dt;
      else if (!prevBall) bvx = 0;
      prevT = r.t;
      prevBall = { ...r.ball };

      const contactX = r.x + r.facing * PLAYER.contactX;
      const tc = bvx !== 0 ? (contactX - r.ball.x) / bvx : -1;

      if (r.swingT >= 0) {
        const name = CLIPS[r.stroke];
        if (!name) toIdle(r.t);
        else {
          start('swing', name, r.t);
          fromImpact = r.swingT - PLAYER.swing.contactSweet;
        }
      } else if (mode === 'swing' && clip) {
        fromImpact += dt;
        if (fromImpact >= (AFTER[clip] ?? 0.7)) toIdle(r.t);
      } else if (r.serveT >= 0) {
        // M5: waiting serve is a bounce (ball in the left hand), then the toss when serveToss >= 0.
        if ((r.serveToss ?? -1) >= 0) start('toss', 'serve', r.t);
        else start('bounce', 'serve', r.t);
      } else if (r.incoming && tc > 0 && tc < PREP_START) {
        start('prep', predict(r), r.t);
        prepFrom = -Math.max(tc, PREP_WAIT);
      } else {
        toIdle(r.t);
      }

      let frame: Frame | null = null;
      let aim: AimTarget | undefined;
      if (mode === 'swing' && clip) {
        frame = sampleStroke(set, clip, fromImpact);
        if (r.stroke === 'forehandSlice' || r.stroke === 'backhandSlice') frame = sliceTweak(frame, fromImpact);
        if (r.stroke === 'forehandStretch') frame = stretchTweak(frame, fromImpact);
        if (r.stroke === 'tweener') frame = tweenerTweak(frame, fromImpact);
        // GIO-6: time and balance show on the pose; the serve keeps its own precision bar and never bends here.
        if (r.contact && r.stroke !== 'serve') frame = contactTweak(frame, fromImpact, r.contact);
        if (Math.abs(fromImpact) < 0.1) {
          const bz = (r.ball.z - r.z) * r.facing;
          const w = 1 - Math.abs(fromImpact) / 0.1;
          if (r.stroke === 'serve') {
            // M5: the racket meets the tossed ball where it is (on time at SERVE.hitHeight, higher if early, lower if late).
            const target: [number, number, number] = [(r.ball.x - r.x) * r.facing, r.ball.y, (r.ball.z - r.z) * r.facing];
            aimTip(frame, target, w, 0.35);
            aim = { target, w, twoHand: false };
          } else {
            const side = strokeSide(r.stroke, bz);
            const ct = contactTarget(side, r.ball.y, bz);
            // contactTarget caps the height at 2.1 m (old rig reach); the smash is played above that.
            if (r.stroke === 'smash') ct.y = Math.max(ct.y, Math.min(r.ball.y, 2.35));
            if (r.stroke === 'backhand2') twoHandsAim(frame, [ct.x, ct.y, ct.z], w);
            else aimTip(frame, [ct.x, ct.y, ct.z], w, 0.35);
            aim = { target: [ct.x, ct.y, ct.z], w, twoHand: r.stroke === 'backhand2' };
          }
        }
        // Inside the aim window twoHandsAim already puts the left hand on the handle (or as close as it reaches,
        // for a ball too high for the left arm): twoHands would pull the racket head off the ball there.
        if (r.stroke === 'backhand2' && Math.abs(fromImpact) >= 0.1) {
          twoHands(frame);
          aim = { target: null, w: 0, twoHand: true };
        }
        // M5 fix: also outside the aim window the aimer gets an empty aim, so it closes the window (open = false)
        // and the next stroke opens it clean instead of carrying the elbow direction of the stroke before.
        if (!aim) aim = { target: null, w: 0, twoHand: false };
        if (twoHandFadeT >= 0) {
          const u = ease(Math.min(Math.max((r.t - twoHandFadeT) / MIX, 0), 1));
          if (u >= 1) twoHandFadeT = -1;
          else aim = { ...aim, twoHand: true, twoHandW: 1 - u };
        }
      } else if (mode === 'prep' && clip) {
        frame = sampleStroke(set, clip, Math.max(prepFrom, -BEFORE[clip]));
        aim = { target: null, w: 0, twoHand: clip === 'backhand2' };
        if (clip === 'backhand2') twoHands(frame);
      } else if (mode === 'bounce' && clip) {
        // Waiting serve: serve clip start pose and the left palm on the bouncing ball (aimer IK in rig space, hold).
        // At the top of the bounce the ball is in the palm; the hand follows it 4 cm down (the push) and then stays
        // while the ball drops and rises: the hand really lets the ball go.
        frame = sampleStroke(set, 'serve', BOUNCE_CLIP);
        const bx = (r.ball.x - r.x) * r.facing, bz = (r.ball.z - r.z) * r.facing;
        const handY = Math.max(r.ball.y, SERVE.toss.bounceApex - 0.04);
        aim = { target: null, w: 0, twoHand: false, hold: [bx, handY, bz], holdW: 1 };
      } else if (mode === 'toss' && clip) {
        // Toss: the serve clip runs from the arm lift up to just before the hit (SERVE_T.rate keeps the ball in sync).
        const tToss = r.serveToss ?? 0;
        const ct = Math.min(SERVE.toss.clipEnd, SERVE.toss.clipStart + tToss * SERVE_T.rate);
        frame = sampleStroke(set, 'serve', ct);
        // M5 fix: while the ball is in the hand the palm lifts it; in the last 8 cm before the release the hand opens
        // (holdW fades to 0) and the captured arm goes on alone, so the ball rolls off the fingers with no jump.
        const R = SERVE.toss.releaseDelay;
        aim = { target: null, w: 0, twoHand: false };
        if (tToss <= R) {
          const w = tToss <= R - 0.08 ? 1 : Math.max(0, (R - tToss) / 0.08);
          aim = { ...aim, hold: [(r.ball.x - r.x) * r.facing, r.ball.y, (r.ball.z - r.z) * r.facing], holdW: w };
        }
      }

      if (frame) {
        if (mixFrom) {
          const u = ease((r.t - mixT0) / MIX);
          if (u >= 1) {
            mixFrom = null;
            mixT0 = -1;
          } else frame = mixFrames(mixFrom, frame, u);
        }
        if (enterT < 0) enterT = r.t;
        exitT = -1;
        lastFrame = frame;
        const shown = mode === 'swing' || mode === 'prep' || mode === 'serve' || mode === 'bounce' || mode === 'toss';
        return { frame, blend: Math.min(Math.max((r.t - enterT) / MIX, 0), 1), aim, clip: shown ? clip : undefined, prep: mode === 'prep' };
      }
      if (enterT >= 0 && exitT < 0) exitT = r.t;
      return { frame: null, blend: exitT >= 0 ? Math.min(Math.max((r.t - exitT) / MIX, 0), 1) : 1 };
    },
    snapshot(): MocapSnapshot {
      return { mode, clip, lastFrame, mixFrom, mixT0, fromImpact, prepFrom, enterT, exitT, prevT, prevBall: prevBall ? { ...prevBall } : null, bvx, twoHandFadeT };
    },
    restore(s: MocapSnapshot): void {
      mode = s.mode; clip = s.clip; lastFrame = s.lastFrame; mixFrom = s.mixFrom; mixT0 = s.mixT0;
      fromImpact = s.fromImpact; prepFrom = s.prepFrom; enterT = s.enterT; exitT = s.exitT; prevT = s.prevT;
      prevBall = s.prevBall ? { ...s.prevBall } : null; bvx = s.bvx; twoHandFadeT = s.twoHandFadeT ?? -1;
    },
  };
}
