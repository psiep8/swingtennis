// AI shot choice: which shot type to hit when the human attacks the net, and where to aim it on the player's side.
// Same RNG draws as before (no extra calls). Pure TS, seeded RNG.
import { AI } from '../config.ts';
import { next, range, type Rng } from './rng.ts';
import type { SwingType } from '../net/protocol.ts';
import type { AiTuning } from './ai.ts';

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export type AiShotContext = {
  humanAtNet?: boolean; // the human is near the net: pass him or lob over him
  playerZ?: number; // human lateral position (m)
  shot?: SwingType; // shot type chosen for this swing ('lob' = lob)
};

/** Pick the AI shot type for a new swing: a lob or a passing shot when the human attacks the net. No extra RNG draws otherwise. */
export function chooseAiShot(rng: Rng, humanAtNet: boolean): SwingType {
  if (!humanAtNet) return 'topspin';
  return next(rng) < AI.net.lobChance ? 'lob' : 'topspin';
}

/** Choose where the AI will aim its next shot (landing spot on the player's side, x negative). */
export function planAiShot(cfg: AiTuning, rng: Rng, hitZ: number, ctx?: AiShotContext): { x: number; z: number } {
  const P = AI.plan;
  const side = hitZ >= 0 ? 1 : -1;
  if (ctx?.humanAtNet) {
    // The human is at the net: pass him on the open side, or throw a lob over his head.
    const N = AI.net;
    const pz = ctx.playerZ ?? 0;
    const away = Math.abs(pz) > 0.6 ? (pz > 0 ? -1 : 1) : -side; // cross-court when the human is in the middle
    if (ctx.shot === 'lob') {
      return { x: -range(rng, N.lobDepthMin, N.lobDepthMax), z: clamp(away * range(rng, N.lobZMin, N.lobZMax), -5.2, 5.2) };
    }
    return { x: -range(rng, N.passDepthMin, N.passDepthMax), z: clamp(away * range(rng, N.passZMin, N.passZMax), -5.2, 5.2) };
  }
  let depth: number;
  let z: number;
  if (next(rng) < cfg.risk) {
    // Go for the lines: close to the sideline and the baseline (error can take it out).
    depth = range(rng, P.riskDepth - P.zSpread, P.riskDepth + 0.3 * P.zSpread);
    z = (next(rng) < 0.5 ? -1 : 1) * range(rng, P.riskZ - 0.6 * P.zSpread, P.riskZ + 0.2 * P.zSpread);
  } else {
    const d = next(rng);
    if (d < 0.15) depth = range(rng, P.depthShort - P.zSpread, P.depthShort + P.zSpread);
    else if (d < 0.55) depth = range(rng, P.depthMid - P.depthSpread, P.depthMid + P.depthSpread);
    else depth = range(rng, P.depthDeep - P.zSpread, P.depthDeep + 0.5 * P.zSpread);
    const lat = next(rng);
    if (lat < 0.45) z = -side * range(rng, P.crossZ - P.zSpread, P.crossZ + P.zSpread); // cross-court
    else if (lat < 0.8) z = side * range(rng, P.lineZ - P.zSpread, P.lineZ + P.zSpread); // down the line
    else z = range(rng, -P.middleZ, P.middleZ);
  }
  return { x: -depth, z: clamp(z, -5.2, 5.2) };
}
