// V3 (CONTINUAZIONE.md, Parte B §5.2-5.3): one cloud field shared by the sky shader and the sun-cover light
// sample. Pure TS: deterministic tileable noise texture, CPU bilinear sampling, drift and sun coverage.
// The cloud-shadow shader in src/render/cloudShadow.ts mirrors cloudUV + cloudOpacity on the GPU.
import { CLOUDS, CLOUD_SHADOWS, WEATHER } from '../config.ts';
import { weatherFor, type Weather, type WeatherMode } from './weather.ts';
import type { SurfaceName } from './ball.ts';

export type CloudDir = { x: number; y: number; z: number };
export type CloudDrift = { x: number; z: number };
export type CloudTextureData = { size: number; data: Uint8Array };

function mix32(x: number): number {
  let h = x >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return (h ^ (h >>> 16)) >>> 0;
}
function hash2(ix: number, iy: number, seed: number): number {
  return mix32((Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1274126177)) >>> 0) / 4294967296;
}
const fade = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

// Periodic value noise: x, y in [0, 1), period px × py lattice cells, so the tile wraps exactly.
function valueNoise(x: number, y: number, px: number, py: number, seed: number): number {
  const fx = x * px;
  const fy = y * py;
  const ix = Math.floor(fx);
  const iy = Math.floor(fy);
  const tx = fade(fx - ix);
  const ty = fade(fy - iy);
  const x0 = ((ix % px) + px) % px;
  const x1 = (x0 + 1) % px;
  const y0 = ((iy % py) + py) % py;
  const y1 = (y0 + 1) % py;
  const a = lerp(hash2(x0, y0, seed), hash2(x1, y0, seed), tx);
  const b = lerp(hash2(x0, y1, seed), hash2(x1, y1, seed), tx);
  return lerp(a, b, ty);
}

function fbm(x: number, y: number, px: number, py: number, octaves: number, seed: number, gain = 0.5): number {
  let sum = 0;
  let amp = 1;
  let norm = 0;
  let fx = px;
  let fy = py;
  for (let o = 0; o < octaves; o++) {
    sum += amp * valueNoise(x, y, Math.max(1, Math.round(fx)), Math.max(1, Math.round(fy)), seed + o * 101);
    norm += amp;
    amp *= gain;
    fx *= 2;
    fy *= 2;
  }
  return sum / norm;
}

/**
 * Deterministic tileable cloud noise (RGBA, 8 bit): R = slow cumulus layer, G = high stretched veils,
 * B = large cluster variation used for edge detail. Generate once and upload to the GPU.
 */
export function cloudNoiseTexture(size: number = CLOUDS.noiseSize): CloudTextureData {
  const data = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const u = (i + 0.5) / size;
      const v = (j + 0.5) / size;
      // Domain warp so the cumulus masses are billowy, not round blobs (the warp field is periodic too).
      const wx = fbm(u, v, 2, 3, 3, 11) - 0.5;
      const wy = fbm(u, v, 3, 2, 3, 23) - 0.5;
      const cu = fbm(u + wx * 0.22, v + wy * 0.22, 3, 3, 5, 31, 0.55) * 0.78 + fbm(u, v, 6, 6, 4, 57, 0.5) * 0.22;
      const veil = fbm(u, v, 2, 4, 4, 71, 0.55) * 0.7 + fbm(u, v, 5, 9, 3, 83, 0.5) * 0.3;
      const cluster = fbm(u, v, 2, 2, 3, 97, 0.5);
      const k = (j * size + i) * 4;
      data[k] = Math.round(clamp01((cu - 0.5) * 3.4 + 0.5) * 255);
      data[k + 1] = Math.round(clamp01((veil - 0.5) * 1.7 + 0.5) * 255);
      data[k + 2] = Math.round(clamp01((cluster - 0.5) * 1.5 + 0.5) * 255);
      data[k + 3] = 255;
    }
  }
  return { size, data };
}

let cachedBase: CloudTextureData | null = null;
/** Shared high-resolution noise texture (generated once); the CPU sun sample reads the same texels. */
export function baseCloudNoise(): CloudTextureData {
  if (!cachedBase) cachedBase = cloudNoiseTexture(CLOUDS.noiseSize);
  return cachedBase;
}

/** Half-resolution copy (2×2 block average), used on the low quality tier (half-res cloud texture). */
export function downsampleCloudTexture(tex: CloudTextureData): CloudTextureData {
  const s = Math.max(1, Math.floor(tex.size / 2));
  const data = new Uint8Array(s * s * 4);
  for (let j = 0; j < s; j++) {
    for (let i = 0; i < s; i++) {
      for (let c = 0; c < 4; c++) {
        let sum = 0;
        for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
          sum += tex.data[((j * 2 + dy) * tex.size + (i * 2 + dx)) * 4 + c]!;
        }
        data[(j * s + i) * 4 + c] = Math.round(sum / 4);
      }
    }
  }
  return { size: s, data };
}

/** GPU-style bilinear sample with wrap, matching a LinearFilter + RepeatWrapping DataTexture. */
export function sampleCloud(tex: CloudTextureData, u: number, v: number): [number, number, number] {
  const n = tex.size;
  const x = u * n - 0.5;
  const y = v * n - 0.5;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const tx = x - x0;
  const ty = y - y0;
  const wrap = (a: number): number => ((a % n) + n) % n;
  const i0 = wrap(x0);
  const i1 = wrap(x0 + 1);
  const j0 = wrap(y0);
  const j1 = wrap(y0 + 1);
  const out: [number, number, number] = [0, 0, 0];
  for (let c = 0; c < 3; c++) {
    const p00 = tex.data[(j0 * n + i0) * 4 + c]! / 255;
    const p10 = tex.data[(j0 * n + i1) * 4 + c]! / 255;
    const p01 = tex.data[(j1 * n + i0) * 4 + c]! / 255;
    const p11 = tex.data[(j1 * n + i1) * 4 + c]! / 255;
    out[c] = lerp(lerp(p00, p10, tx), lerp(p01, p11, tx), ty);
  }
  return out;
}

/** Cloud-plane UV for a sky direction; same formula as the shader (slope mapping, clamp near the horizon). */
export function cloudUV(dir: CloudDir, drift: CloudDrift, scale = 1): [number, number] {
  const y = Math.max(dir.y, CLOUDS.horizonClamp);
  const k = CLOUDS.slopeScale * scale;
  return [(dir.x / y) * k - drift.x, (dir.z / y) * k - drift.z];
}

/** Smooth 0 → 1 ramp: 0 at or below lo, 1 at or above lo + width. */
function ramp(n: number, lo: number, width: number): number {
  const u = clamp01((n - lo) / width);
  return u * u * (3 - 2 * u);
}

/** Cloud opacity from a noise sample and coverage (0..1); mirrors the cloud shadow mask in cloudShadow.ts. */
export function cloudOpacity(noise: number, coverage: number): number {
  const th = lerp(CLOUDS.thresholdClear, CLOUDS.thresholdCovered, clamp01(coverage));
  return ramp(noise, th, CLOUDS.softness);
}

/**
 * UV drift in tiles: cloud speed from the weather, faster than the wind on the ground. Heading is the seed's base
 * wind direction (V4 fix): the ground wind oscillates ±30° around it, so using the instant direction made the
 * whole accumulated drift swing sideways faster and faster as t grew.
 */
export function cloudDrift(weather: Weather, t: number): CloudDrift {
  const k = (weather.velocitaNubi * Math.max(0, t)) / CLOUDS.tileMeters;
  return { x: Math.cos(weather.direzioneNubiBase) * k, z: Math.sin(weather.direzioneNubiBase) * k };
}

/** Opacity of the base cumulus layer at one sky direction. */
export function baseCloudOpacity(tex: CloudTextureData, dir: CloudDir, drift: CloudDrift, coverage: number): number {
  if (coverage <= 0) return 0;
  const [u, v] = cloudUV(dir, drift, 1);
  const n = sampleCloud(tex, u, v)[0];
  return cloudOpacity(n, coverage);
}

function normalize(v: CloudDir): CloudDir {
  const l = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / l, y: v.y / l, z: v.z / l };
}
function cross(a: CloudDir, b: CloudDir): CloudDir {
  return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
}
function addScaled(base: CloudDir, a: CloudDir, ka: number, b: CloudDir, kb: number): CloudDir {
  return normalize({ x: base.x + a.x * ka + b.x * kb, y: base.y + a.y * ka + b.y * kb, z: base.z + a.z * ka + b.z * kb });
}

// Coarse copy of the same cloud field for the light only: averages the fine edges over 8×8 blocks (base 128 -> 16)
// so copertoSole follows the cloud mass crossing the sun instead of single texels. Cached per texture.
const lightTextures = new WeakMap<CloudTextureData, CloudTextureData>();
export function sunSampleTexture(tex: CloudTextureData): CloudTextureData {
  let out = lightTextures.get(tex);
  if (!out) {
    out = tex;
    while (out.size >= 32) out = downsampleCloudTexture(out);
    lightTextures.set(tex, out);
  }
  return out;
}

/** Instant cloud cover around the sun direction (how much the cloud hides the sun: 0..1). */
export function sunCoverNow(tex: CloudTextureData, weather: Weather, t: number, sunDir: CloudDir | null): number {
  if (!sunDir || weather.copertura <= 0) return 0;
  const coarse = sunSampleTexture(tex);
  const drift = cloudDrift(weather, t);
  const d = normalize(sunDir);
  const up = Math.abs(d.y) > 0.98 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 };
  const right = normalize(cross(up, d));
  const tangentUp = normalize(cross(d, right));
  const a = (CLOUDS.sunRegionDeg * Math.PI) / 180;
  // Centre + ring of 8 directions around the sun: averages the cloud mass that covers the sun.
  let sum = baseCloudOpacity(coarse, d, drift, weather.copertura);
  for (let k = 0; k < 8; k++) {
    const ang = (k * Math.PI) / 4;
    const dir = addScaled(d, right, Math.cos(ang) * a, tangentUp, Math.sin(ang) * a);
    sum += baseCloudOpacity(coarse, dir, drift, weather.copertura);
  }
  return clamp01(sum / 9);
}

/**
 * V4: cloud-shadow UV at a world point (x, z) on the ground. The cloud that shades it sits planeHeight along the sun
 * direction (same plane as the dome projection, so the cloud over the sun shades the court origin). Mirrors the
 * shader in src/render/cloudShadow.ts.
 */
export function cloudShadowUV(x: number, z: number, sunDir: CloudDir, drift: CloudDrift): [number, number] {
  const sy = Math.max(sunDir.y, CLOUD_SHADOWS.minSunY);
  const h = CLOUD_SHADOWS.planeHeight;
  return [(x + (sunDir.x / sy) * h) / CLOUDS.tileMeters - drift.x, (z + (sunDir.z / sy) * h) / CLOUDS.tileMeters - drift.z];
}

/**
 * V4: opacity of the cloud shadow for a noise sample and coverage. The ramp is centred on the dome cloud edge
 * (th + softness/2) and wider than in the sky (edgeSoftness): a soft penumbra that still reaches full shadow under
 * the thick cloud bodies. Mirrors the shader in src/render/cloudShadow.ts.
 */
export function cloudShadowOpacity(noise: number, coverage: number): number {
  const th = lerp(CLOUDS.thresholdClear, CLOUDS.thresholdCovered, clamp01(coverage));
  return ramp(noise, th + CLOUDS.softness * 0.5 - CLOUD_SHADOWS.edgeSoftness * 0.5, CLOUD_SHADOWS.edgeSoftness);
}

/**
 * V4: direct-light multiplier of the cloud shadow at world point (x, z): 1 in the sun, 1 - maxDark under a thick
 * cloud. Same noise, threshold and drift as the cloud dome base layer; deterministic in seed/time.
 */
export function cloudShade(tex: CloudTextureData, weather: Weather, t: number, sunDir: CloudDir | null, x: number, z: number): number {
  if (!sunDir || weather.copertura <= 0) return 1;
  const [u, v] = cloudShadowUV(x, z, sunDir, cloudDrift(weather, t));
  return 1 - CLOUD_SHADOWS.maxDark * cloudShadowOpacity(sampleCloud(tex, u, v)[0], weather.copertura);
}

/**
 * Sun cover used for the light: average over the last smoothSeconds (2-5 s) so light, colour, exposure and shadow
 * softness fade smoothly. Depends only on seed/time/sunDir: the same replay shows the same light.
 * Hard (floodlights) and indoor keep their light untouched (returns 0).
 */
export function sunCoverSmoothed(
  tex: CloudTextureData,
  surface: SurfaceName,
  seed: number,
  t: number,
  sunDir: CloudDir | null,
  mode: WeatherMode = 'variabile',
): number {
  if (!sunDir || surface === 'indoor' || surface === 'hard') return 0;
  const tt = Math.max(0, t);
  const n = WEATHER.light.smoothSamples;
  const win = WEATHER.light.smoothSeconds;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const ts = Math.max(0, tt - (win * i) / (n - 1));
    const w = weatherFor(surface, seed, ts, mode);
    sum += sunCoverNow(tex, w, ts, sunDir);
  }
  return clamp01(sum / n);
}

