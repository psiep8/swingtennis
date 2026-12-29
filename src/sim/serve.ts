// M5 serve refactor: waiting bounce, toss, precision meter, serve types and placement in the diagonal service box.
// Pure TS, no DOM. Used by match.ts (serve phase), matchShots.ts (launch), the HUD (bar zones and cursor) and the
// mocap driver (toss clip timing). Times are seconds from the toss trigger (the key / click). */
import { BALL_RADIUS, type Vec3 } from './ball.ts';
import { PLAYER, REAL, SERVE } from '../config.ts';
import type { SwingType } from '../net/protocol.ts';
import { dirOf, serveGeometry } from './rules.ts';
import type { Player } from './scoring.ts';

export type ServeType = 'flat' | 'slice' | 'kick';
export type ServeStage = 'bounce' | 'toss';
export type PrecisionTone = 'perfect' | 'good' | 'weak' | 'bad';
export type ServePending = { shot: SwingType; power: number; aimX: number; aimY: number };

const G = 9.81;
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const T = SERVE.toss;

// Toss physics: the ball leaves the hand at releaseY with v0 so that it is at hitHeight, falling, `flight` s later.
const v0 = (SERVE.hitHeight - T.releaseY + 0.5 * G * T.flight * T.flight) / T.flight;
const sweet = T.releaseDelay + T.flight; // toss trigger -> ball at the contact height
const swingStart = sweet - PLAYER.swing.contactSweet; // the press that starts the swing exactly on time
const apex = T.releaseY + (v0 * v0) / (2 * G);
// The ball is caught again when, left alone, it falls back to the bounce top (no fault, like catching a bad toss).
const drop = T.releaseDelay + v0 / G + Math.sqrt(Math.max(0, (2 * (apex - T.bounceApex)) / G));
const PAD = 0.06; // s of dark bar shown on each side of the precision window

/** Serve timing (seconds from the toss trigger, unless noted). */
export const SERVE_T = {
  releaseDelay: T.releaseDelay,
  flight: T.flight,
  sweet, // sweet contact: ball at hitHeight, falling
  swingStart, // sweet press: the swing starts contactSweet before the sweet contact
  window: T.window, // |press - swingStart| where the precision falls to 0
  pressMin: swingStart - T.window,
  pressMax: swingStart + T.window,
  bar0: swingStart - T.window - PAD, // left end of the HUD precision bar
  bar1: swingStart + T.window + PAD, // right end of the HUD precision bar
  drop, // ball back at the bounce top: reset to the waiting bounce
  v0, // release speed of the tossed ball (m/s)
  apex, // highest point of the tossed ball (m)
  rate: (T.clipEnd - T.clipStart) / sweet, // serve clip speed during the toss (about 0.94: almost natural)
  bouncePeriod: 2 * Math.sqrt((2 * (T.bounceApex - BALL_RADIUS)) / G), // one full bounce (s)
} as const;

/** Precision of a press at `serveToss` seconds after the toss trigger: 1 on time, 0 at ±window, clamped. */
export function precisionAt(serveToss: number): number {
  return 1 - Math.min(1, Math.abs(serveToss - SERVE_T.swingStart) / SERVE_T.window);
}

/** Precision band of a q value: the same bands as the bar colours and the HUD. */
export function precisionTone(q: number): PrecisionTone {
  return q >= T.perfectAt ? 'perfect' : q >= T.goodAt ? 'good' : q >= T.weakAt ? 'weak' : 'bad';
}

/** Serve type from the pressed shot key: J slice, K flat, Space (topspin) kick; lob and drop count as kick. */
export function serveTypeOf(shot: SwingType): ServeType {
  return shot === 'slice' ? 'slice' : shot === 'flat' ? 'flat' : 'kick';
}
export const SERVE_TYPE_LABEL: Record<ServeType, string> = { flat: 'Piatto', slice: 'Slice', kick: 'Kick' };

/** Where the aim cursor (aimX side, aimY depth; -1..1) puts the serve inside the diagonal service box (world x, z). */
/** Serve target box: depth from the net at aimY 0 ± depthRange, side from the centre line at aimX 0 ± sideRange. */
export type ServeBox = {
  depth: number; depthRange: number; side: number; sideRange: number; minDepth: number; maxDepth: number; minSide: number; maxSide: number;
};

export function serveAimTarget(aimX: number, aimY: number, boxZSign: 1 | -1, dir: 1 | -1, box: ServeBox = SERVE.box): { x: number; z: number } {
  const B = box;
  const depth = clamp(B.depth + clamp(aimY, -1, 1) * B.depthRange, B.minDepth, B.maxDepth);
  const side = clamp(B.side + clamp(aimX, -1, 1) * B.sideRange, B.minSide, B.maxSide);
  return { x: dir * depth, z: boxZSign * side };
}

/** World point of the current serve aim of `server` (for the yellow ring on the court). Real mode uses REAL.box. */
export function serveAimPoint(aimX: number, aimY: number, server: Player, side: 0 | 1, real = false): { x: number; z: number } {
  const geo = serveGeometry(server, side);
  return serveAimTarget(aimX, aimY, geo.boxZSign, dirOf(server), real ? REAL.box : SERVE.box);
}

export type ServeBall = { p: Vec3; v: Vec3 };
const smooth = (u: number): number => u * u * (3 - 2 * u);

/** Ball while waiting: bounces between the ground and the left hand (apex at `clock` = 0, in the bounce period).
 *  The hand holds it at (handFront in front, handSide to the right): the serve clip lifts the left arm across. */
export function serveBounceBall(clock: number, sx: number, sz: number, dir: 1 | -1, out: ServeBall): void {
  const P = SERVE_T.bouncePeriod;
  const u = ((clock % P) + P) % P;
  const half = P / 2;
  const y = u < half ? T.bounceApex - 0.5 * G * u * u : T.bounceApex - 0.5 * G * (P - u) * (P - u);
  const vy = u < half ? -G * u : G * (P - u);
  out.p.x = sx + dir * T.handFront;
  out.p.y = y;
  out.p.z = sz + dir * T.handSide;
  out.v.x = 0;
  out.v.y = vy;
  out.v.z = 0;
}

/** Ball during the toss: in the left hand up to the release, then the parabola toward the sweet contact point. */
export function serveTossBall(t: number, sx: number, sz: number, dir: 1 | -1, out: ServeBall): void {
  const z0 = sz + dir * T.handSide;
  out.p.x = sx + dir * T.handFront;
  out.p.z = z0;
  out.v.x = 0;
  out.v.z = 0;
  if (t <= T.releaseDelay) {
    const u = clamp(t / T.releaseDelay, 0, 1);
    out.p.y = T.bounceApex + (T.releaseY - T.bounceApex) * smooth(u);
    out.v.y = ((T.releaseY - T.bounceApex) * 6 * u * (1 - u)) / T.releaseDelay;
    return;
  }
  const tau = t - T.releaseDelay;
  // Drift so that at the sweet contact the ball is contactFront in front of the server and back on his centre line.
  out.p.x = sx + dir * (T.handFront + ((T.contactFront - T.handFront) * tau) / T.flight);
  out.p.z = z0 - (dir * T.handSide * tau) / T.flight;
  out.v.x = dir * ((T.contactFront - T.handFront) / T.flight);
  out.v.z = -(dir * T.handSide / T.flight);
  out.p.y = T.releaseY + v0 * tau - 0.5 * G * tau * tau;
  out.v.y = v0 - G * tau;
}
