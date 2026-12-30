// V2 fase A (CONTINUAZIONE.md, Parte B §4): per-vertex cloth weights, pure and testable.
// Input: rest-pose vertices normalised by the model height (model local axes: +X left, +Y up, +Z forward),
// base-colour samples, skin weights and rest bone landmarks in the same normalised space.
// Output: aCloth (0..1) and aZone (0..5: hem front/back, sleeve right/left, leg right/left).
// Skin is separated from cloth with the base-colour texture: the hand/face colour is the skin reference of the model.
import { CLOTH } from '../config.ts';

export type Vec3 = { x: number; y: number; z: number };
export type ClothBones = {
  hips: Vec3; spine02: Vec3; spine: Vec3;
  armL: Vec3; foreL: Vec3; handL: Vec3; armR: Vec3; foreR: Vec3; handR: Vec3;
  upLegL: Vec3; legL: Vec3; footL: Vec3; upLegR: Vec3; legR: Vec3; footR: Vec3;
};
export type ClothWeightsInput = {
  pos: Float32Array; // 3 * count, normalised model local (x, y, z)
  colors: Uint8Array; // 3 * count, base-colour sRGB 0..255
  skinIndex: ArrayLike<number>; // 4 * count
  skinWeight: ArrayLike<number>; // 4 * count
  boneNames: readonly string[]; // joint index -> bone name
  bones: ClothBones;
};
export type ClothWeightsResult = { cloth: Float32Array; zone: Uint8Array; skin: [number, number, number] };

export const CLOTH_ZONE = { hemFront: 0, hemBack: 1, sleeveRight: 2, sleeveLeft: 3, legRight: 4, legLeft: 5 } as const;

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const smooth = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lum = (r: number, g: number, b: number): number => 0.299 * r + 0.587 * g + 0.114 * b;
// Projection of p on segment a->b, clamped to 0..1.
function along(p: Vec3, a: Vec3, b: Vec3): number {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
  const l2 = dx * dx + dy * dy + dz * dz;
  if (l2 < 1e-12) return 0;
  return clamp01(((p.x - a.x) * dx + (p.y - a.y) * dy + (p.z - a.z) * dz) / l2);
}
// Loose skin candidate used only to find the model's face/neck reference colour.
function looseSkin(r: number, g: number, b: number): boolean {
  return r > 75 && lum(r, g, b) > 75 && r - g > 8 && g - b > 5 && r - b > 18;
}
// Skin-like base colour: close to the model's reference in chromaticity, warm hue, plausible brightness.
// The red dominance check keeps low-saturation grey/olive clothes out even when they sit near the skin chromaticity.
function isSkin(r: number, g: number, b: number, ref: [number, number, number]): boolean {
  const sum = r + g + b;
  if (sum <= 0 || r < 50) return false;
  const rs = ref[0] + ref[1] + ref[2];
  if (rs <= 0) return false;
  const d = Math.hypot(r / sum - ref[0] / rs, g / sum - ref[1] / rs, b / sum - ref[2] / rs);
  const ratio = lum(r, g, b) / Math.max(1, lum(ref[0], ref[1], ref[2]));
  return d < 0.065 && ratio > 0.28 && ratio < 2.1 && (r - g) / r > 0.13 && g - b > 2;
}

export function clothWeights(inp: ClothWeightsInput): ClothWeightsResult {
  const { pos, colors, skinIndex, skinWeight, boneNames, bones } = inp;
  const count = pos.length / 3;
  const cloth = new Float32Array(count);
  const zone = new Uint8Array(count);
  const footCut = Math.min(bones.footL.y, bones.footR.y) + 0.06;

  // Pass 1: skin reference from the hand vertices (always skin, old hand triangles are stripped later);
  // hair highlights can pollute the head, so the face/neck are only the fallback.
  let sr = 0, sg = 0, sb = 0, sn = 0;
  const collect = (pick: (bone: string | undefined) => number): void => {
    for (let i = 0; i < count; i++) {
      let w = 0;
      for (let k = 0; k < 4; k++) w += pick(boneNames[skinIndex[i * 4 + k]! | 0]) * skinWeight[i * 4 + k]!;
      if (w <= 0.5) continue;
      const r = colors[i * 3]!, g = colors[i * 3 + 1]!, b = colors[i * 3 + 2]!;
      if (!looseSkin(r, g, b)) continue;
      sr += r; sg += g; sb += b; sn++;
    }
  };
  collect((bn) => (bn === 'LeftHand' || bn === 'RightHand' ? 1 : 0));
  if (sn === 0) {
    sr = 0; sg = 0; sb = 0; sn = 0;
    collect((bn) => (bn === 'Head' || bn === 'neck' ? 1 : 0));
  }
  const skin: [number, number, number] = sn > 0 ? [sr / sn, sg / sn, sb / sn] : [205, 155, 128];

  // Pass 2: zone and weight for every vertex.
  for (let i = 0; i < count; i++) {
    let head = 0, hand = 0, foot = 0, hips = 0, spine = 0, spine02 = 0, shoulder = 0;
    let armL = 0, foreL = 0, armR = 0, foreR = 0, upL = 0, legL = 0, upR = 0, legR = 0;
    for (let k = 0; k < 4; k++) {
      const w = skinWeight[i * 4 + k]!;
      if (w <= 0) continue;
      switch (boneNames[skinIndex[i * 4 + k]! | 0]) {
        case 'Head': case 'neck': head += w; break;
        case 'Hips': hips += w; break;
        case 'Spine': case 'Spine01': spine += w; break;
        case 'Spine02': spine02 += w; break;
        case 'LeftShoulder': case 'RightShoulder': shoulder += w; break;
        case 'LeftArm': armL += w; break;
        case 'LeftForeArm': foreL += w; break;
        case 'RightArm': armR += w; break;
        case 'RightForeArm': foreR += w; break;
        case 'LeftHand': case 'RightHand': hand += w; break;
        case 'LeftUpLeg': upL += w; break;
        case 'LeftLeg': legL += w; break;
        case 'RightUpLeg': upR += w; break;
        case 'RightLeg': legR += w; break;
        case 'LeftFoot': case 'RightFoot': case 'LeftToeBase': case 'RightToeBase': foot += w; break;
        default: break;
      }
    }
    const x = pos[i * 3]!, y = pos[i * 3 + 1]!, z = pos[i * 3 + 2]!;
    if (head > 0.5 || hand > 0.5 || foot > 0.5 || y < footCut) continue;
    const r = colors[i * 3]!, g = colors[i * 3 + 1]!, b = colors[i * 3 + 2]!;
    if (isSkin(r, g, b, skin)) continue;

    const p: Vec3 = { x, y, z };
    const armSumL = armL + foreL, armSumR = armR + foreR;
    const legSumL = upL + legL, legSumR = upR + legR;
    if (Math.max(armSumL, armSumR) > 0.5) {
      // Sleeves: upper arm (max 0.7), forearm cloth only for long sleeves (fades to the wrist).
      const left = armSumL >= armSumR;
      const wArm = left ? armL : armR, wFore = left ? foreL : foreR;
      let w: number;
      if (wArm >= wFore) {
        const t = along(p, left ? bones.armL : bones.armR, left ? bones.foreL : bones.foreR);
        w = CLOTH.weights.sleeve * smooth(0.02, 0.35, t) * (1 - 0.25 * smooth(0.75, 1, t));
      } else {
        const t = along(p, left ? bones.foreL : bones.foreR, left ? bones.handL : bones.handR);
        w = (CLOTH.weights.sleeve * 0.65) * (1 - smooth(0.15, 1, t)); // long sleeves only, fades to the wrist
      }
      cloth[i] = clamp01(w);
      zone[i] = left ? CLOTH_ZONE.sleeveLeft : CLOTH_ZONE.sleeveRight;
      continue;
    }
    if (Math.max(legSumL, legSumR) > 0.5) {
      // Shorts or trousers: anchored at the hip, max 1 toward the knee (fades to the ankle for long trousers).
      const left = legSumL >= legSumR;
      const up = left ? upL : upR, shin = left ? legL : legR;
      let w: number;
      if (up >= shin) {
        const t = along(p, left ? bones.upLegL : bones.upLegR, left ? bones.legL : bones.legR);
        w = smooth(0.05, 0.8, t);
      } else {
        const t = along(p, left ? bones.legL : bones.legR, left ? bones.footL : bones.footR);
        w = 1 - smooth(0.05, 0.9, t);
      }
      cloth[i] = clamp01(w);
      zone[i] = left ? CLOTH_ZONE.legLeft : CLOTH_ZONE.legRight;
      continue;
    }
    if (hips + spine + spine02 + shoulder > 0.5) {
      // Shirt hem: height band around the hips (max 1); torso and back 0.35. Front/back by z.
      const hemHi = bones.hips.y + 0.045;
      const hemLo = bones.hips.y - 0.035;
      const hem = (1 - smooth(hemHi, hemHi + 0.05, y)) * smooth(hemLo - 0.03, hemLo, y);
      cloth[i] = clamp01(Math.max(CLOTH.weights.torso, hem));
      zone[i] = z >= bones.hips.z ? CLOTH_ZONE.hemFront : CLOTH_ZONE.hemBack;
    }
  }
  return { cloth, zone, skin };
}

/** Local units (GLB mesh space) for a displacement in metres: local = metres / (world metres per local unit). */
export function clothLocalOffset(metres: number, worldMetresPerUnit: number): number {
  return metres / Math.max(1e-12, worldMetresPerUnit);
}

/** Debug colour of one vertex (zone colour, dimmed by weight; zero = dark grey). */
export function clothDebugColor(weight: number, zone: number): [number, number, number] {
  if (weight <= 0.001) return [0.08, 0.08, 0.1];
  const cols: [number, number, number][] = [
    [1, 0.15, 0.15], [1, 0.55, 0.15], [1, 0.9, 0.2], [0.45, 1, 0.3], [0.2, 0.85, 1], [0.35, 0.45, 1],
  ];
  const c = cols[zone] ?? cols[0]!;
  const k = mix(0.35, 1, clamp01(weight));
  return [c[0] * k, c[1] * k, c[2] * k];
}
