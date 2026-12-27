// Tree detail by quality tier (29/12 sera, owner's request): the fuller Poly Haven tree GLBs (Tappa 7: 1,6 volte i
// triangoli, chiome più piene) only on "alta" and "ultra"; "media" and "bassa" keep the light GLBs (same trees, fewer
// triangles: fps back to ~52 on media instead of ~40). Pure helpers (no three.js) so they can be tested; the tree
// builders (pines.ts, olives.ts) register their two groups here and main.ts calls setTreeDetail when quality changes.
import type { QualityTier } from './quality.ts';

export type TreeDetail = 'light' | 'full';

/** 'full' on alta/ultra, 'light' on bassa/media. */
export function treeDetailFor(tier: QualityTier): TreeDetail {
  return tier === 'alta' || tier === 'ultra' ? 'full' : 'light';
}

/** Anything that can be shown or hidden (a THREE.Group in the game, a plain stub in tests). */
export type TreeVisibility = { visible: boolean };
export type TreeSet = { full: TreeVisibility; light: TreeVisibility };

const sets: TreeSet[] = [];
let detail: TreeDetail = 'light';

function show(s: TreeSet): void {
  s.full.visible = detail === 'full';
  s.light.visible = detail === 'light';
}

/** Register the two versions of a tree group: the light one starts visible (the game starts at media). */
export function registerTreeSet(set: TreeSet): void {
  sets.push(set);
  show(set);
}

/** Show the full trees on alta/ultra and the light ones on bassa/media. */
export function setTreeDetail(tier: QualityTier): void {
  detail = treeDetailFor(tier);
  for (const s of sets) show(s);
}
