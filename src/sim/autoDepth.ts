// Depth of the automatic player (A6 + M1), pure TS: where to stand along x for the incoming ball and how to get
// there. Short rally ball: step in to the most forward point behind the bounce reachable in time. Deep, skidding
// or kick ball: stay on the baseline when the ball arrives in the racket zone there, otherwise back up step by step
// inside the run-off (xMin per venue). After the shot: brake to a natural stop, then walk back home accelerating.
import { DT } from './ball.ts';
import { AI, NET_SPEC, PLAYER, type PlayerSpace } from '../config.ts';
import { AI_X, predictArrival, predictLanding } from './ai.ts';
import { moveRates, settleTime, stepAxis, stepManual, stepSpeed, type MoveRates } from './footwork.ts';
import type { Player } from './scoring.ts';
import type { AutoMoveState, AutoMoveView } from './autoMove.ts';

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export const homeXOf = (side: Player): number => (side === 0 ? PLAYER.x : AI_X);
/** Racket contact point ahead of the player along x (toward the net). */
export const planeOffsetOf = (side: Player): number => (side === 0 ? PLAYER.contactX : -PLAYER.contactX);

/**
 * Pick the depth stance for the incoming ball (A6):
 * - short rally ball: the most forward point behind the bounce the player can meet in time (steps in);
 * - anything else (deep drive, skidding slice, kick serve): stay on the baseline when the ball arrives in the
 *   racket zone there, otherwise back up step by step inside the run-off until it does.
 */
export function planStance(auto: AutoMoveState, playerX: number, v: AutoMoveView, side: Player, homeX: number, planeOff: number, space: PlayerSpace): void {
  const cfg = PLAYER.auto;
  auto.stanceX = homeX;
  const landing = predictLanding(v.ball, v, NET_SPEC, 5, v.surface, side, v.wind, v.windT);
  if (!landing) return; // out or into the net: let it go
  if (side === 0 ? landing.x >= 0 : landing.x <= 0) return; // bounces on the other side
  const sgn = side === 0 ? -1 : 1; // the incoming ball travels along this x sign after the bounce
  const rates = moveRates(v.surface, cfg.accel, cfg.brake);
  const fwd = side === 0 ? PLAYER.xMax : AI.net.minX;
  const back = side === 0 ? space.xMin : -space.xMin; // far human may retreat as far as the near one
  const box = Math.sqrt((2 * PLAYER.reachX) / rates.brake); // time on the brake curve over the racket box
  // Where the ball crosses the racket plane at `stance`, if it is playable and he gets inside the racket box in time.
  const arrivalAt = (stance: number): { y: number } | null => {
    const hp = predictArrival(v.ball, v, NET_SPEC, 3, v.surface, side, stance + planeOff, false, v.wind, v.windT);
    if (!hp || hp.y < PLAYER.minHeight || hp.y > PLAYER.maxHeight || Math.abs(hp.z) > space.zLimit + cfg.offset) return null;
    return settleTime(playerX, auto.vx, stance, cfg.speed, rates, DT) - box <= hp.t + 0.05 ? hp : null;
  };
  const comfy = (y: number): boolean => y >= cfg.comfortMin && y <= cfg.comfortMax;
  const short = side === 0 ? -landing.x < cfg.shortX : landing.x < cfg.shortX;
  if (short && !v.isServe) {
    for (let m = cfg.shortMarginMin; m <= cfg.shortMarginMax + 1e-9; m += cfg.shortMarginStep) {
      const raw = landing.x + sgn * m - planeOff; // stance so the racket meets the ball m metres after the bounce
      const stance = side === 0 ? clamp(raw, homeX, fwd) : clamp(raw, fwd, homeX);
      if (arrivalAt(stance)) {
        auto.stanceX = stance;
        return;
      }
    }
    return;
  }
  const home = arrivalAt(homeX);
  if (home && comfy(home.y)) return; // comfortable on the baseline: stay home in depth
  // Deep, skidding or kick ball: back up in small steps. Take the first comfortable stance, or the first playable
  // one when the ball never gets comfortable (the baseline would not be playable at all).
  let fallback = 0;
  for (let d = cfg.stanceStep; d <= Math.abs(back - homeX) + 1e-9; d += cfg.stanceStep) {
    const stance = clamp(homeX + sgn * d, Math.min(back, homeX), Math.max(back, homeX));
    const hp = arrivalAt(stance);
    if (!hp) continue;
    if (comfy(hp.y)) {
      auto.stanceX = stance;
      return;
    }
    if (!home && !fallback) fallback = stance;
  }
  if (!home && fallback) auto.stanceX = fallback;
}

export type DepthStep = { side: Player; space: PlayerSpace; active: boolean; scale: number; rates: MoveRates; maxV: number; dt: number };

/** One depth step toward `wantX` (stance or home); arrow keys win; after a shot brake first, then walk home. */
export function stepDepth(auto: AutoMoveState, playerX: number, moveX: -1 | 0 | 1, wantX: number, homeX: number, c: DepthStep): number {
  const lo = c.side === 0 ? c.space.xMin : AI.net.minX;
  const hi = c.side === 0 ? PLAYER.xMax : -c.space.xMin; // A6: the far human may also retreat into the run-off
  if (moveX !== 0) {
    // M2: the keys use the footwork law too (start from rest, run at PLAYER.speed, brake near the limit)
    const s = stepManual(playerX, auto.vx, moveX, lo, hi, PLAYER.speed * c.scale, c.rates, c.dt);
    auto.vx = s.v;
    return s.p;
  }
  if (c.active) {
    const s = stepAxis(playerX, auto.vx, wantX, c.maxV, c.rates, c.dt);
    auto.vx = s.v;
    return clamp(s.p, lo, hi);
  }
  const dir = Math.sign(homeX - playerX);
  if (dir === 0) {
    auto.vx = 0;
    return homeX;
  }
  if (auto.vx * dir < 0) {
    // Still moving away from home after the shot: brake to the natural stop point first, then walk home.
    const stopX = clamp(playerX + (Math.sign(auto.vx) * auto.vx * auto.vx) / (2 * c.rates.brake), lo, hi);
    const s = stepAxis(playerX, auto.vx, stopX, c.maxV, c.rates, c.dt);
    auto.vx = s.v;
    return clamp(s.p, lo, hi);
  }
  // No ball to play (after the shot, or a new point): accelerate toward home and stop there (walking speed).
  const top = PLAYER.speed * c.scale;
  const s = stepSpeed(playerX, auto.vx, dir * top, top, c.rates, c.dt);
  if ((homeX - s.p) * dir <= 0) {
    auto.vx = 0;
    return homeX;
  }
  auto.vx = s.v;
  return clamp(s.p, lo, hi);
}
