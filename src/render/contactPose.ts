// GIO-6: contact quality (timing and balance) shown on the stroke animation.
// Pure frame math on mocap joint positions (character space: +x forward, +y up, +z right).
import { CONTACT_FEEL as C } from '../config.ts';
import type { ContactFeel } from '../sim/matchTypes.ts';
import type { Frame } from './mocapClips.ts';

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const ease = (u: number): number => {
  const c = clamp(u, 0, 1);
  return c * c * (3 - 2 * c);
};

/** How much the contact strain shows at `fromImpact` (s from the visual sweet impact): 0 = clean, 1 = full. */
export type ContactStrain = { weight: number; late: number; early: number; off: number; lateral: number };

/** GIO-6: strain of a contact from its feel; null when the contact is clean or the follow-through has faded it. */
export function contactStrain(fromImpact: number, contact?: ContactFeel | null): ContactStrain | null {
  if (!contact) return null;
  const timing = clamp(contact.timing, -1, 1);
  const off = clamp((1 - clamp(contact.balance, 0, 1)) / 0.6, 0, 1); // qBalance 1..0.4 → 0..1
  if (Math.abs(timing) < 1e-6 && off < 1e-6) return null;
  const weight = 1 - ease(clamp((fromImpact - C.fadeStart) / (C.fadeEnd - C.fadeStart), 0, 1));
  if (weight <= 1e-6) return null;
  return { weight, late: Math.max(timing, 0), early: Math.max(-timing, 0), off, lateral: clamp(contact.lateral, -1, 1) };
}

/**
 * GIO-6: shows the contact quality on a stroke frame. Late timing: body already open, racket and free arm left
 * behind and low; early: racket reaches too soon and high, torso leans back; off balance: torso rolls with the run
 * and the free arm flares out to the other side, racket loses reach. A clean contact leaves the frame unchanged.
 * Run before the contact aim: inside the aim window the racket still goes to the ball.
 */
export function contactTweak(f: Frame, fromImpact: number, contact?: ContactFeel | null): Frame {
  const s = contactStrain(fromImpact, contact);
  if (!s) return f;
  const g: Frame = { ...f };
  const add = (j: string, dx: number, dy: number, dz: number): void => {
    const p = g[j];
    if (p) g[j] = [p[0] + dx, p[1] + dy, p[2] + dz];
  };
  const w = s.weight;
  const T = C.timing;
  const late = s.late * w;
  if (late > 0) {
    add('rElbow', -T.elbowX * late, -T.racketY * 0.4 * late, 0);
    add('rWrist', -T.wristX * late, -T.racketY * 0.6 * late, 0);
    add('rTip', -T.racketX * late, -T.racketY * late, 0);
    add('chest', T.torsoX * late, 0, 0);
    add('neck', T.torsoX * 0.7 * late, 0, 0);
    add('head', T.headX * late, -0.03 * late, 0);
    add('lElbow', -T.freeX * 0.5 * late, T.freeY * 0.5 * late, 0);
    add('lWrist', -T.freeX * late, T.freeY * late, 0);
  }
  const early = s.early * w;
  if (early > 0) {
    add('rElbow', T.elbowX * early, T.racketY * 0.4 * early, 0);
    add('rWrist', T.wristX * early, T.racketY * 0.6 * early, 0);
    add('rTip', T.racketX * early, T.racketY * early, 0);
    add('chest', -T.torsoX * early, 0, 0);
    add('neck', -T.torsoX * 0.7 * early, 0, 0);
    add('head', -T.headX * early, 0.02 * early, 0);
    add('lElbow', T.freeX * 0.5 * early, 0, -T.freeZ * 0.5 * early);
    add('lWrist', T.freeX * early, 0, -T.freeZ * early);
  }
  const off = s.off * w;
  if (off > 0) {
    const B = C.balance;
    const roll = s.lateral * off;
    add('chest', 0, 0, roll * B.chestZ);
    add('neck', 0, 0, roll * B.neckZ);
    add('head', 0, 0, roll * B.headZ);
    add('lShoulder', 0, 0, roll * B.shoulderZ);
    add('rShoulder', 0, 0, roll * B.shoulderZ);
    add('lElbow', 0, 0, -roll * B.elbowZ);
    add('lWrist', 0, B.freeY * off, -roll * B.wristZ);
    add('rElbow', -B.racketX * 0.5 * off, -B.racketY * 0.5 * off, 0);
    add('rWrist', -B.racketX * 0.6 * off, -B.racketY * 0.6 * off, 0);
    add('rTip', -B.racketX * off, -B.racketY * off, 0);
  }
  return g;
}
