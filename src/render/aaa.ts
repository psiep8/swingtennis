// Pure helpers of the AAA finish (MD permanent rule): sub-pixel jitter for the temporal antialiasing,
// detection of camera cuts (history reset) and the tuning constants of occlusion and motion blur.
// No three.js here, so the tests cover the math.

export const JITTER_SAMPLES = 8;

/** Van der Corput / Halton sequence: deterministic low-discrepancy numbers in [0, 1). */
export function halton(index: number, base: number): number {
  let f = 1;
  let r = 0;
  let i = Math.floor(index);
  while (i > 0) {
    f /= base;
    r += f * (i % base);
    i = Math.floor(i / base);
  }
  return r;
}

/** Jitter of one frame in pixels, inside [-0.5, 0.5] on both axes (Halton bases 2 and 3, period 8 frames). */
export function jitterFor(frame: number): [number, number] {
  const i = (((frame % JITTER_SAMPLES) + JITTER_SAMPLES) % JITTER_SAMPLES) + 1;
  return [halton(i, 2) - 0.5, halton(i, 3) - 0.5];
}

export type CamPose = { x: number; y: number; z: number; fx: number; fy: number; fz: number };

/** A camera jump bigger than this between two frames (metres) is a cut: forget the history. */
export const CAM_CUT_DIST = 2.5;
/** A turn bigger than about 10 degrees between two frames is a cut as well (dot of the forward vectors). */
export const CAM_CUT_DOT = 0.985;

export function isCameraCut(prev: CamPose | null, cur: CamPose): boolean {
  if (!prev) return true;
  const dx = cur.x - prev.x;
  const dy = cur.y - prev.y;
  const dz = cur.z - prev.z;
  if (dx * dx + dy * dy + dz * dz > CAM_CUT_DIST * CAM_CUT_DIST) return true;
  return cur.fx * prev.fx + cur.fy * prev.fy + cur.fz * prev.fz < CAM_CUT_DOT;
}

/** Screen-space contact occlusion, in view-space metres: short reach around feet, seats, walls and props.
 *  Used by the fallback AoPass (postAaa.ts); the active chain uses N8AO (post.ts). */
export const AO = { samples: 12, radius: 0.55, strength: 0.9, bias: 0.02, far: 60, fadeFrom: 32 } as const;

/** N8AO ambient occlusion look (post.ts): world-space radius in metres, distance falloff and artistic intensity.
 *  Per-tier quality presets (Low/Medium/High, half or full resolution) live in QUALITY.ao (config.ts). */
export const AO_N8 = { radius: 1.5, distanceFalloff: 1.0, intensity: 2.0 } as const;

/** Temporal antialiasing and light motion blur (camera movement only): history weight, clamp, blur reach. */
export const TAA = { history: 0.85, clamp: 0.03, blurStrength: 0.4, maxBlurPx: 12, motionMinPx: 0.75 } as const;

/** G8 Fase 0: TAA spento finché non ci sono i vettori di movimento delle mesh animate (lascia scie su alta/ultra).
 *  Al suo posto SMAA su tutti i livelli con N8AO. Da riaccendere (true) nella Fase 4, quando le clip sono vere. */
export const TAA_MOTION_VECTORS_READY = false;

/** Broadcast colour grade (postGrade.ts GradePass), applied in linear HDR before the venue tone mapping:
 *  saturation: chroma gain (1 = unchanged); contrast: power curve around the pivot (linear mid grey);
 *  split: strength of the cool-shadow / warm-highlight tint (0 = off). Subtle on purpose: the venues were tuned
 *  against real photos, so the grade only adds the slightly richer, contrastier look of a TV sports feed. */
export const GRADE = { saturation: 1.06, contrast: 1.05, pivot: 0.18, split: 1 } as const;

/** Light broadcast depth of field (postGrade.ts DofPass, high and ultra only): metres from the camera where the blur
 *  starts and where it reaches maxBlurPx (pixels at 1080p, scaled by the render height). Everything under focusNear
 *  stays perfectly sharp: court, players (the far one is at most ~60 m in the Lontana view), net, near stands and the
 *  far run-off. Only the far background beyond ~64 m (top of the far stands, far trees, hills, sky) softens a little. */
export const DOF = { focusNear: 62, focusFar: 85, maxBlurPx: 3, samples: 12 } as const;

/** Blur radius in pixels (at 1080p) of a point at `distance` metres from the camera: smoothstep 0 -> maxBlurPx
 *  between focusNear and focusFar. Mirrors the GLSL of DofPass. */
export function dofCoc(distance: number, dof: { focusNear: number; focusFar: number; maxBlurPx: number } = DOF): number {
  const t = Math.min(1, Math.max(0, (distance - dof.focusNear) / (dof.focusFar - dof.focusNear)));
  return t * t * (3 - 2 * t) * dof.maxBlurPx;
}
