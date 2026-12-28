// M4 run: mocap gait clips (gait.json) blended by direction, phase driven by distance travelled
// (MOVIMENTI-E-STADI.md 1.7). M2 (MOVIMENTO-REALE.md 2.5): a clip is played only inside its playback band
// (RUN_MIN_CADENCE .. RUN_MAX_CADENCE times its captured speed); outside it the procedural stride engine of
// stride.ts/poses.ts takes over. Pure frame math, no three.js.
import { clipSeconds, mixFrames, sampleClip, sampleStroke, withArms, type ClipSet, type Frame } from './mocapClips.ts';
import { keepFeetApart } from './legs.ts';

export const RUN_MIN_SPEED = 0.3; // below this (m/s) the character stays in the ready stance
export const RUN_MAX_CADENCE = 1.3; // fastest playback of a clip relative to its captured speed (M2: 2 -> 1.3, doc 2.5)
export const RUN_MIN_CADENCE = 0.55; // slowest playback: played slower, the clip's stride no longer matches the ground
export const RUN_TURN_LO = 1.5; // rad/s of body yaw: below this the gait clip legs are used as they are
export const RUN_TURN_HI = 5; // rad/s: above this the clip legs fade out; the procedural stride pivots its feet in the world

type Dir = 'fwd' | 'right' | 'back' | 'left';
const DIRS: Dir[] = ['fwd', 'right', 'back', 'left']; // counter-clockwise from forward; +z (right) at +90 degrees

/** Shape of the clip playback band: 1 inside [RUN_MIN_CADENCE, RUN_MAX_CADENCE] times the captured speed,
 *  0 outside. M2 real measure (tools/bench/footSlip.mjs): the jog clips keep the planted foot within 4-6 cm
 *  per stance inside the band; the walk clips (10-28 cm) and the sprint clip below 1.1x (17-26 cm) were worse
 *  than the procedural stride (1.5-2.2 cm), so only the jog clips are used and everything else falls to the
 *  stride. Halfway blends of a clip with the stride slid 10-16 cm per stance, so the switch is on/off and
 *  only the short crossfade of player.ts (MIX) passes through a blend. */
export function cadenceWeight(speed: number, ns: number): number {
  const cad = speed / ns;
  return cad >= RUN_MIN_CADENCE && cad <= RUN_MAX_CADENCE ? 1 : 0;
}

/** Clip for one cardinal direction: only the forward jog clip is used. The backpedal clip slides 7-10 cm per
 *  stance (M2 real measure). The side clips (jogRight/jogLeft, mirrored) are no longer used either: their capture
 *  is a hopping shuffle (0.24 s of flight in a 0.76 s cycle, toes 7-10 cm above the floor) and the retargeter added
 *  its ankle rise on top of the clip's own hips: in the game the toes reached 10-17 cm and the body bounced
 *  0.94-1.11 m every step (M2 check at 0.25x, quality alta, vista lontana: it reads as a hop). Backpedal and side
 *  runs use the procedural stride steps (1.5-2.7 cm of slip per stance against 4.7-5.5 cm of the side clips). */
function pickClip(set: ClipSet, dir: Dir): string {
  if (dir !== 'fwd') return '';
  return set.clips.jogFwd ? 'jogFwd' : '';
}

/** Two nearest cardinal gait clips for a movement direction and speed (m/s, player's frame); null under RUN_MIN_SPEED. */
export type GaitBlend = { na: string; nb: string; u: number; ns: number; da: number; db: number; speed: number };
export function gaitBlend(set: ClipSet, forward: number, right: number): GaitBlend | null {
  const speed = Math.hypot(forward, right);
  if (speed < RUN_MIN_SPEED) return null;
  const quarter = Math.PI / 2;
  const a = ((Math.atan2(right, forward) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const sector = Math.floor(a / quarter) % 4;
  const u = a / quarter - Math.floor(a / quarter);
  const na = pickClip(set, DIRS[sector]!);
  let nb = pickClip(set, DIRS[(sector + 1) % 4]!);
  const ca = set.clips[na];
  // a missing neighbour clip (backpedal, side clips) only matters inside the blend: a pure cardinal run uses its own clip
  if (u < 1e-4) nb = na;
  const cb = set.clips[nb];
  if (!ca || !cb) return null;
  const da = clipSeconds(set, ca);
  const db = clipSeconds(set, cb);
  const sa = ca.speed ?? 1;
  const sb = cb.speed ?? 1;
  return { na, nb, u, ns: sa + (sb - sa) * u, da, db, speed };
}

/** Weight of a direction blend: a pure cardinal run (u = 0) is its own clip only; between two directions both
 *  clips must be inside their playback band (the blended legs are not a real gait if either one slides). */
function blendWeight(set: ClipSet, g: GaitBlend): number {
  const wa = cadenceWeight(g.speed, set.clips[g.na]?.speed ?? 1);
  if (g.u < 1e-4 || g.na === g.nb) return wa;
  return Math.min(wa, cadenceWeight(g.speed, set.clips[g.nb]?.speed ?? 1));
}

/**
 * How far the captured gait keeps up with the player at this movement (m/s, player's frame):
 * cover = top speed the feet can follow (RUN_MAX_CADENCE x captured speed); weight = how much the mocap
 * legs count over the procedural step (1 = all mocap, 0 = procedural only, both clips must agree).
 * Pure math for the bench and tests.
 */
export function gaitCoverage(set: ClipSet, forward: number, right: number): { speed: number; cover: number; weight: number } | null {
  const g = gaitBlend(set, forward, right);
  if (!g) return null;
  return { speed: g.speed, cover: RUN_MAX_CADENCE * g.ns, weight: blendWeight(set, g) };
}

export type RunRequest = { t: number; forward: number; right: number; turn?: number }; // speeds in the player's frame (m/s), turn = yaw rate (rad/s)
/** frame = mocap pose, weight = how much of it to use over the procedural step (1 = all mocap). */
export type RunResult = { frame: Frame; weight: number; moving: boolean };
export type RunDriver = { update(r: RunRequest): RunResult };

export function createRunDriver(gait: ClipSet, strokes: ClipSet): RunDriver {
  const ready = sampleStroke(strokes, 'volleyBh', -0.6); // racket in front, free hand on the throat
  let phase = 0; // 0..1 inside one gait cycle
  let prevT = -1;

  return {
    update(r) {
      const dt = prevT >= 0 ? Math.min(Math.max(r.t - prevT, 0), 0.1) : 0;
      prevT = r.t;
      const g = gaitBlend(gait, r.forward, r.right);
      if (!g) return { frame: ready, weight: 0, moving: false };
      const { na, nb, u, ns, da, db, speed } = g;

      // Phase advances with the distance covered; playback never exceeds RUN_MAX_CADENCE times the capture speed.
      const used = Math.min(speed, RUN_MAX_CADENCE * ns);
      phase = (phase + (used * dt) / (ns * (da + (db - da) * u))) % 1;
      const fa = sampleClip(gait, na, phase * da, true);
      const fb = u > 1e-4 ? sampleClip(gait, nb, phase * db, true) : fa;
      const frame = keepFeetApart(withArms(mixFrames(fa, fb, u), ready)); // M2: no crossing/touching feet
      // Out of the clip's playback band (too fast or too slow), or the body turning fast toward the ball (the clip's
      // feet would rotate planted): the procedural stride takes over.
      const turn = r.turn ?? 0;
      const calm = turn <= RUN_TURN_LO ? 1 : turn >= RUN_TURN_HI ? 0 : 1 - (turn - RUN_TURN_LO) / (RUN_TURN_HI - RUN_TURN_LO);
      const weight = blendWeight(gait, g) * calm;
      return { frame, weight, moving: true };
    },
  };
}
