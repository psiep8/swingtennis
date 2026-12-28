// M4 run driver. No mocap gait clip is played any more (M2 checks at 0.25x, quality alta, vista lontana: see
// clipFor): the run, in every direction and at every speed, is the procedural stride of stride.ts/poses.ts.
// The driver stays as a thin source of the ready upper body for player.ts and footSlip.ts: weight is always 0,
// so those files take the stride legs (pose) and never the clip frame.
import { sampleStroke, type ClipSet, type Frame } from './mocapClips.ts';

export const RUN_MIN_SPEED = 0.3; // below this (m/s) the character stays in the ready stance
export const RUN_MAX_CADENCE = 1.3; // fastest playback of a clip relative to its captured speed (M2: 2 -> 1.3, doc 2.5)
export const RUN_MIN_CADENCE = 0.55; // slowest playback: played slower, the clip's stride no longer matches the ground
export const RUN_TURN_LO = 1.5; // rad/s of body yaw: below this the stride stance is used as it is
export const RUN_TURN_HI = 5; // rad/s: above this the stride pivots its feet in the world

/** Shape of the clip playback band: 1 inside [RUN_MIN_CADENCE, RUN_MAX_CADENCE] times the captured speed,
 *  0 outside (M2 band math, kept for the bench and tests). No clip is played today: see clipFor. */
export function cadenceWeight(speed: number, ns: number): number {
  const cad = speed / ns;
  return cad >= RUN_MIN_CADENCE && cad <= RUN_MAX_CADENCE ? 1 : 0;
}

export type RunDir = 'fwd' | 'right' | 'back' | 'left';
const DIRS: RunDir[] = ['fwd', 'right', 'back', 'left']; // counter-clockwise from forward; +z (right) at +90 degrees

/** Clip for one cardinal run direction: none. M2 checks at 0.25x in quality alta, vista lontana:
 *  - side clips (0.84-1.98 m/s): a hopping shuffle, toes 10-17 cm above the court, body bouncing 0.94-1.11 m;
 *  - jogFwd (3.14-7.41 m/s): a leaping jog. In the clip: stance ankle 0.18-0.25 m, toe 0.04-0.06 m; flight frames
 *    10-23: ankles 0.46-0.70 m, toes 0.29-0.43 m, hips 0.897-1.168 m, about 0.30 s of flight in a 0.92 s cycle;
 *    two corrupted frames (3: right ankle 1.56 m, 24: left knee 1.10 m). In the game with the clip: toes up to
 *    0.37-0.38 m, ankles 0.45-0.60 m in flight, hips 0.89-1.09 m, and on frames 3 and 24 the body popped to 2.14 m
 *    twice per cycle. Lowering the ankles does not fix it: the clip is a jump, and with the ankle held low the
 *    planted toe sinks 6 cm and the hips still bounce 16-20 cm.
 *  - backpedal clip: slides 7-10 cm per stance.
 *  Every direction uses the stride steps: in the game the stance foot stays on the court (toe 0.01-0.05 m), never
 *  both feet in the air, and the slip is 1.5-2.7 cm per stance against 4.7-5.5 cm of the side clips and 5.0-5.5 cm
 *  of jogFwd (bench M2). The clips stay in gait.json (data not touched). */
export function clipFor(_dir: RunDir): string {
  return '';
}

/** Nearest cardinal directions of a movement (m/s, player's frame), counter-clockwise from forward. */
export function runSector(forward: number, right: number): { na: RunDir; nb: RunDir; u: number; speed: number } {
  const speed = Math.hypot(forward, right);
  const quarter = Math.PI / 2;
  const a = ((Math.atan2(right, forward) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const sector = Math.floor(a / quarter) % 4;
  const u = a / quarter - Math.floor(a / quarter);
  const na = DIRS[sector]!;
  const nb = u < 1e-4 ? na : DIRS[(sector + 1) % 4]!;
  return { na, nb, u, speed };
}

export type RunRequest = { t: number; forward: number; right: number; turn?: number }; // speeds in the player's frame (m/s), turn = yaw rate (rad/s)
/** frame = mocap pose, weight = how much of it to use over the procedural step (1 = all mocap). */
export type RunResult = { frame: Frame; weight: number; moving: boolean };
export type RunDriver = { update(r: RunRequest): RunResult };

export function createRunDriver(_gait: ClipSet, strokes: ClipSet): RunDriver {
  const ready = sampleStroke(strokes, 'volleyBh', -0.6); // racket in front, free hand on the throat
  return { update: () => ({ frame: ready, weight: 0, moving: false }) };
}
