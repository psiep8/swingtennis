// Shared tennis rules helpers: serve geometry, service box and court bounds, hit quality.
// Pure TS, no DOM. Both players use the same functions.
import { BALL_RADIUS } from './ball.ts';
import { COURT, PLAYER, SERVE, SHOT } from '../config.ts';
import type { Player } from './scoring.ts';

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export const halfLength = COURT.length / 2;
export const singlesHalf = COURT.singlesWidth / 2;

/** Direction the ball travels in x when `p` hits it: player 0 (human) hits +x, player 1 (AI) hits -x. */
export const dirOf = (p: Player): 1 | -1 => (p === 0 ? 1 : -1);

export const other = (p: Player): Player => (p === 0 ? 1 : 0);

export type ServeGeometry = {
  serverZ: number;
  receiverZ: number;
  boxZSign: 1 | -1; // the serve must bounce on this z half of the receiver's side
};

/** Where server and receiver stand, and on which z half the diagonal serve must bounce. */
export function serveGeometry(server: Player, side: 0 | 1): ServeGeometry {
  const sign = dirOf(server); // +1 for player 0 (right side is +z), -1 for player 1 (right side is -z)
  const courtSign = side === 0 ? 1 : -1; // deuce = right half, ad = left half
  const serverZ = sign * courtSign * SERVE.z;
  const receiverZ = -sign * courtSign * SERVE.receiveZ;
  const boxZSign = (-sign * courtSign) as 1 | -1; // diagonal: opposite half on the receiver's side
  return { serverZ, receiverZ, boxZSign };
}

/** Is a bounce at (x, z) inside the diagonal service box? Lines are in (contact patch touches the line). */
export function isServeBoxIn(server: Player, side: 0 | 1, x: number, z: number): boolean {
  const dir = dirOf(server);
  const boxZ = serveGeometry(server, side).boxZSign;
  const depth = x * dir; // positive on the receiver's side
  if (depth < -BALL_RADIUS || depth > COURT.serviceLine + BALL_RADIUS) return false;
  if (z * boxZ < -BALL_RADIUS) return false;
  return Math.abs(z) <= singlesHalf + BALL_RADIUS;
}

/** Is a bounce at (x, z) inside the opponent's singles court for a ball hit by `hitter`? Lines are in. */
export function isInOpponentCourt(hitter: Player, x: number, z: number): boolean {
  const dir = dirOf(hitter);
  const depth = x * dir;
  return depth >= -BALL_RADIUS && depth <= halfLength + BALL_RADIUS && Math.abs(z) <= singlesHalf + BALL_RADIUS;
}

export type Quality = {
  q: number; qTime: number; qHeight: number; qLateral: number;
  qBalance?: number; // G5: balance at contact (1 = still, 0 = full-speed run)
  qPosition?: number; // G5: position score (lateral + depth from the ideal contact point)
};

/** G5 extras of a hit: ball position (depth in the racket box), player speed and incoming ball difficulty (0..1). */
export type QualityExtra = { ballX?: number; playerX?: number; planeX?: number; speed?: number; ballDiff?: number };

/**
 * Hit quality from four factors (CONTINUAZIONE.md §6): time 0.40, position 0.35 (lateral + depth from the ideal
 * contact point), balance 0.15 (speed at contact), height 0.10; a difficult incoming ball lowers it by ballPenalty.
 * Without extras (old callers, tests): depth 1 and balance 1. Same formula for both players.
 */
export function hitQuality(swingT: number, ballY: number, ballZ: number, playerZ: number, extra: QualityExtra = {}): Quality {
  const sw = PLAYER.swing;
  const qTime = 1 - clamp(Math.abs(swingT - sw.contactSweet) / (sw.contactSweet - sw.contactStart), 0, 1);
  const qHeight = 1 - clamp(Math.abs(ballY - PLAYER.sweetHeight) / PLAYER.heightRange, 0, 1);
  const qLateral = 1 - clamp(Math.abs(ballZ - playerZ) / PLAYER.reachZ, 0, 1);
  const plane = extra.planeX ?? (extra.playerX !== undefined ? extra.playerX + PLAYER.contactX : undefined);
  // Depth in the racket box: 1 at the ideal plane (contactX), 0.5 at the front/back edge (never a zero: the racket
  // reaches the whole box). Lateral reach keeps the old score.
  const qDepth = extra.ballX !== undefined && plane !== undefined
    ? 1 - 0.5 * clamp(Math.abs(extra.ballX - plane) / PLAYER.reachX, 0, 1)
    : 1;
  const qPosition = (qLateral + qDepth) / 2;
  const qBalance = extra.speed !== undefined ? 1 - 0.6 * clamp(extra.speed / PLAYER.speed, 0, 1) : 1;
  const ballDiff = clamp(extra.ballDiff ?? 0, 0, 1);
  const w = SHOT.quality;
  const base = w.time * qTime + w.position * qPosition + w.balance * qBalance + w.height * qHeight;
  const q = clamp(base * (1 - w.ballPenalty * ballDiff), 0, 1);
  return { q, qTime, qHeight, qLateral, qBalance, qPosition };
}

/** Signed timing error of a swing: 0 at the sweet contact point, -1 at the earliest contact, +1 at the latest. */
export function timingDev(swingT: number): number {
  const sw = PLAYER.swing;
  return clamp((swingT - sw.contactSweet) / (sw.contactSweet - sw.contactStart), -1, 1);
}

/** Can this racket position reach the ball? Contact box in front of the player. */
export function inReach(x: number, y: number, z: number, playerX: number, contactX: number, playerZ: number): boolean {
  return (
    Math.abs(x - (playerX + contactX)) <= PLAYER.reachX &&
    Math.abs(z - playerZ) <= PLAYER.reachZ &&
    y >= PLAYER.minHeight &&
    y <= PLAYER.maxHeight
  );
}

/** Contact box behind the player, after the ball already bounced past him: the player turned around to hit it
 *  back (tweener / back lob). Same heights as the front box. */
export function inBackReach(x: number, y: number, z: number, playerX: number, playerZ: number): boolean {
  return (
    Math.abs(x - (playerX - PLAYER.contactX)) <= PLAYER.backReachX &&
    Math.abs(z - playerZ) <= PLAYER.backReachZ &&
    y >= PLAYER.minHeight &&
    y <= PLAYER.maxHeight
  );
}

/** How far behind the player a ball that bounced in can go before it is lost (just past the back contact box). */
export const backLostX = PLAYER.contactX + PLAYER.backReachX + PLAYER.backLost;
