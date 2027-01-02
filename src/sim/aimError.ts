// GIO-4: aim error model (pure TS, no randomness). One scalar sigma times an error ellipse on the ground:
// depth (x) and lateral (z) semi-axes. The error grows with running, lunge, power, difficult incoming ball and
// fatigue. Shared by the real hit (matchShots.ts) and the ground reticle (indicators.ts): same formula, no draw.
import { PLAYER, SHOT } from '../config.ts';
import { prepFactor } from './ballDifficulty.ts';
import type { MatchState } from './matchTypes.ts';
import type { Quality } from './rules.ts';
import type { Player } from './scoring.ts';
import { errorMul } from './stamina.ts';

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export type AimExtra = { ballDiff?: number; prep?: number };

/** GIO-4 lunge 0..1: contact past the comfortable offset (PLAYER.auto.offset) sideways, or off the ideal plane in depth. */
export function aimStretch(q: Quality): number {
  const lateral = clamp(((1 - q.qLateral) * PLAYER.reachZ - PLAYER.auto.offset) / (PLAYER.reachZ - PLAYER.auto.offset), 0, 1);
  const qDepth = q.qPosition !== undefined ? 2 * q.qPosition - q.qLateral : 1;
  const depth = clamp(2 * (1 - qDepth), 0, 1);
  return clamp(lateral + depth, 0, 1);
}

/** GIO-4 running 0..1 at contact: the same mapping as qBalance (1 − 0.6 × speed / PLAYER.speed). */
export function aimRun(q: Quality): number {
  return clamp((1 - (q.qBalance ?? 1)) / 0.6, 0, 1);
}

/**
 * Error sigma (m) of a human shot: base(difficoltà) × (1 + tempismo² × 3) × (1 + potenza² × 0.8) × stanchezza ×
 * scomodità × impatto × palla difficile × preparazione × corsa × allungo. Scalar size of the error ellipse.
 */
export function aimSigma(
  s: MatchState, by: Player, q: Quality, power: number, dev: number, impErrMul: number, extra: AimExtra = {},
): number {
  const t = Math.abs(clamp(dev, -1, 1));
  const p = clamp(power, 0, 1);
  const discomfort = 1 + SHOT.aim.discomfortHeight * (1 - q.qHeight) + SHOT.aim.discomfortLateral * (1 - q.qLateral);
  // G5: a difficult incoming ball widens the error; an early preparation narrows it, a last-moment hit widens it.
  const hard = 1 + SHOT.aim.ballHard * clamp(extra.ballDiff ?? 0, 0, 1);
  // GIO-4: running at contact and a stretched reach (lunge) widen the error ellipse.
  const run = aimRun(q);
  const stretch = aimStretch(q);
  return (
    SHOT.aim.baseError * SHOT.aim.difficulty[s.difficulty] * (1 + t * t * 3) * (1 + p * p * 0.8) * errorMul(s.stamina[by]) *
    discomfort * impErrMul * hard * prepFactor(extra.prep) * (1 + SHOT.aim.runGain * run * run) * (1 + SHOT.aim.stretchGain * stretch)
  );
}

export type AimEllipse = { sigma: number; sx: number; sz: number };

/** GIO-4: error ellipse semi-axes (m): sigma times the depth (x) and lateral (z) shares in SHOT.aim.ellipse. */
export function aimEllipse(
  s: MatchState, by: Player, q: Quality, power: number, dev: number, impErrMul: number, extra: AimExtra = {},
): AimEllipse {
  const sigma = aimSigma(s, by, q, power, dev, impErrMul, extra);
  return { sigma, sx: sigma * SHOT.aim.ellipse.depth, sz: sigma * SHOT.aim.ellipse.lateral };
}
