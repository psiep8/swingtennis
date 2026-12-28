// M4 run: mocap gait clips (gait.json) blended by direction, phase driven by distance travelled
// (MOVIMENTI-E-STADI.md 1.7). M2 (MOVIMENTO-REALE.md 2.5): a clip never plays faster than RUN_MAX_CADENCE (1.3x)
// its captured speed; above that the procedural gait of poses.ts takes over, so the captured feet never slide.
// Pure frame math, no three.js.
import { clipSeconds, mixFrames, sampleClip, sampleStroke, withArms, type ClipSet, type Frame } from './mocapClips.ts';
import { keepFeetApart } from './legs.ts';

export const RUN_MIN_SPEED = 0.3; // below this (m/s) the character stays in the ready stance
export const RUN_MAX_CADENCE = 1.3; // fastest playback of a clip relative to its captured speed (M2: 2 -> 1.3, doc 2.5)
const FADE_OUT = RUN_MAX_CADENCE; // cadence where the procedural gait takes over completely (feet cannot follow faster)
const FADE_SPAN = 0.3; // cadence span of that crossfade (from the capture speed to FADE_OUT)

type Dir = 'fwd' | 'right' | 'back' | 'left';
const DIRS: Dir[] = ['fwd', 'right', 'back', 'left']; // counter-clockwise from forward; +z (right) at +90 degrees

/** Clip for one cardinal direction at a given speed (m/s): slow walk, jog or sprint. */
function pickClip(set: ClipSet, dir: Dir, speed: number): string {
  const has = (n: string): boolean => !!set.clips[n];
  const first = (names: string[]): string => names.find(has) ?? '';
  if (dir === 'fwd') return speed < 1.6 ? first(['walkFwd', 'jogFwd']) : speed < 6.3 ? first(['jogFwd', 'sprintFwd']) : first(['sprintFwd', 'jogFwd']);
  if (dir === 'back') return speed < 0.8 ? first(['walkBack', 'jogBack']) : first(['jogBack', 'walkBack']);
  const side = dir === 'right' ? ['Right', 'Left'] : ['Left', 'Right']; // jogLeft/walkLeft come mirrored from the right ones
  return speed < 0.8 ? first([`walk${side[0]}`, `jog${side[0]}`, `walk${side[1]}`]) : first([`jog${side[0]}`, `walk${side[0]}`, `jog${side[1]}`]);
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
  const na = pickClip(set, DIRS[sector]!, speed);
  const nb = pickClip(set, DIRS[(sector + 1) % 4]!, speed);
  const ca = set.clips[na];
  const cb = set.clips[nb];
  if (!ca || !cb) return null;
  const da = clipSeconds(set, ca);
  const db = clipSeconds(set, cb);
  const sa = ca.speed ?? 1;
  const sb = cb.speed ?? 1;
  return { na, nb, u, ns: sa + (sb - sa) * u, da, db, speed };
}

/**
 * How far the captured gait keeps up with the player at this movement (m/s, player's frame):
 * cover = top speed the feet can follow (RUN_MAX_CADENCE x captured speed); weight = how much the mocap
 * legs count over the procedural step (1 = all mocap, 0 = procedural only). Pure math for the bench and tests.
 */
export function gaitCoverage(set: ClipSet, forward: number, right: number): { speed: number; cover: number; weight: number } | null {
  const g = gaitBlend(set, forward, right);
  if (!g) return null;
  return {
    speed: g.speed,
    cover: RUN_MAX_CADENCE * g.ns,
    weight: Math.min(1, Math.max(0, (FADE_OUT * g.ns - g.speed) / (FADE_SPAN * g.ns))),
  };
}

export type RunRequest = { t: number; forward: number; right: number }; // speeds in the player's frame (m/s)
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
      // Faster than the clip can cover: the procedural gait takes over (weight fades to 0 at FADE_OUT).
      const weight = Math.min(1, Math.max(0, (FADE_OUT * ns - speed) / (FADE_SPAN * ns)));
      return { frame, weight, moving: true };
    },
  };
}
