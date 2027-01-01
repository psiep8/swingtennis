// V4 (CONTINUAZIONE.md, Parte B §5.4 + §8): cloud shadows on the court.
// One helper adds the shadow to every lit standard material (ground, grass, clay, stands, trees, crowd, players, ball):
// after three.js lighting it scales ONLY direct light (diffuse + specular) by the cloud field at the world position.
// Same noise, drift and threshold as the weather forecast (formulas mirrored by src/sim/cloudField.ts); existing
// onBeforeCompile hooks (grass/clay wear, cloth, wind) are kept. Off on bassa (V3 global light stays), hard and indoor.
// The sky itself is the real HDRI photo (sky.ts): no procedural cloud dome is drawn over it.
import * as THREE from 'three';
import { CLOUDS, CLOUD_SHADOWS } from '../config.ts';
import { baseCloudNoise, cloudDrift, downsampleCloudTexture, type CloudDir, type CloudTextureData } from '../sim/cloudField.ts';
import type { SurfaceName } from '../sim/ball.ts';
import type { QualityTier } from './quality.ts';
import type { Weather } from '../sim/weather.ts';

/** Linear, repeat-wrapped RGBA data texture of a cloud field (shared by the cloud shadows). */
export function cloudTexture(tex: CloudTextureData): THREE.DataTexture {
  const t = new THREE.DataTexture(tex.data, tex.size, tex.size, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

// GLSL float literal: keeps a decimal point (vec2 / 950 is invalid, vec2 / 950.0 is valid).
const f = (v: number): string => {
  const s = (Math.round(v * 10000) / 10000).toString();
  return s.includes('.') ? s : `${s}.0`;
};

export type CloudShadowView = {
  attach(root: THREE.Object3D): number; // patch every lit standard material under root; returns how many are new
  setQuality(tier: QualityTier): void;
  update(weather: Weather, time: number, sunDir: CloudDir | null): void;
  readonly level: number; // 0 off, 1 half-res texture (media), 2 full texture (alta/ultra)
  readonly patched: number; // materials patched by attach() so far
};

/** One shared set of uniforms for every material; main.ts updates it once per frame (like the wind uniforms). */
export const cloudShadowUniforms = {
  uCloudShTex: { value: null as THREE.Texture | null },
  uCloudShDrift: { value: new THREE.Vector2() },
  uCloudShSun: { value: new THREE.Vector3(0, 1, 0) },
  uCloudShCoverage: { value: 0 },
  uCloudShStrength: { value: 0 },
};

const VERT_DECL = 'varying vec3 vCloudWPos;';
// World position after skinning, instancing and batching; written after `#include <worldpos_vertex>`.
const VERT_GLSL = `vec4 cwCloud = vec4(transformed, 1.0);
#ifdef USE_BATCHING
  cwCloud = batchingMatrix * cwCloud;
#endif
#ifdef USE_INSTANCING
  cwCloud = instanceMatrix * cwCloud;
#endif
vCloudWPos = (modelMatrix * cwCloud).xyz;`;

// Mirrors cloudShadowUV / cloudShadowOpacity in src/sim/cloudField.ts; inserted after `#include <common>`.
const FRAGMENT_DECL = `varying vec3 vCloudWPos;
uniform sampler2D uCloudShTex;
uniform vec2 uCloudShDrift;
uniform vec3 uCloudShSun;
uniform float uCloudShCoverage;
uniform float uCloudShStrength;
float cloudShadeAt(vec3 wp) {
  float sy = max(uCloudShSun.y, ${f(CLOUD_SHADOWS.minSunY)});
  vec2 shOff = (uCloudShSun.xz / sy) * ${f(CLOUD_SHADOWS.planeHeight)};
  vec2 shUv = (wp.xz + shOff) / ${f(CLOUDS.tileMeters)} - uCloudShDrift;
  float shN = texture2D(uCloudShTex, shUv).r;
  float shTh = mix(${f(CLOUDS.thresholdClear)}, ${f(CLOUDS.thresholdCovered)}, clamp(uCloudShCoverage, 0.0, 1.0));
  float shLo = shTh + ${f(CLOUDS.softness * 0.5)} - ${f(CLOUD_SHADOWS.edgeSoftness * 0.5)};
  float shU = clamp((shN - shLo) / ${f(CLOUD_SHADOWS.edgeSoftness)}, 0.0, 1.0);
  float shOp = shU * shU * (3.0 - 2.0 * shU);
  return 1.0 - ${f(CLOUD_SHADOWS.maxDark)} * uCloudShStrength * shOp;
}`;

// After `#include <lights_fragment_end>`: scale ONLY direct light (diffuse + specular); ambient is untouched.
const FRAGMENT_APPLY = `if (uCloudShStrength > 0.001) {
  float cloudSh = cloudShadeAt(vCloudWPos);
  reflectedLight.directDiffuse *= cloudSh;
  reflectedLight.directSpecular *= cloudSh;
}`;

const patchedMaterials = new WeakSet<THREE.Material>();

/** True when the active tier shades direct light per pixel (so the key light must not dim globally too). */
export function cloudShadowActive(): boolean {
  return cloudShadowUniforms.uCloudShStrength.value > 0.5;
}

/**
 * Patch one standard/physical material. Existing onBeforeCompile hooks are kept (same pattern as applyWind):
 * the old cache key is read before replacing the hook, then combined. Returns false if the material does not
 * receive direct light or was already patched.
 */
export function applyCloudShadow(mat: THREE.Material): boolean {
  const m = mat as THREE.MeshStandardMaterial & { isMeshPhysicalMaterial?: boolean };
  if ((!m.isMeshStandardMaterial && !m.isMeshPhysicalMaterial) || patchedMaterials.has(mat)) return false;
  patchedMaterials.add(mat);
  const prev = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey(); // read before replacing onBeforeCompile (three's default prints it)
  mat.onBeforeCompile = (shader, renderer) => {
    Object.assign(shader.uniforms, cloudShadowUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_DECL}`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>\n${VERT_GLSL}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAGMENT_DECL}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${FRAGMENT_APPLY}`);
    if (prev) prev.call(mat, shader, renderer);
  };
  mat.customProgramCacheKey = () => `${prevKey}|cloud-shadow-1`;
  mat.needsUpdate = true;
  return true;
}

/**
 * Cloud shadow controller of the stage: attaches materials, picks the texture of the quality tier (bassa off,
 * media 64 px, alta/ultra 128 px) and updates the shared uniforms from the match weather once per frame.
 * Hard (floodlights) and indoor have level 0: sunDir is null and no texture is built.
 */
export function createCloudShadows(surface: SurfaceName, initialTier: QualityTier): CloudShadowView {
  const sunVenue = surface === 'grass' || surface === 'clay';
  const levelOf = (t: QualityTier): number => (sunVenue ? CLOUD_SHADOWS.tiers[t] : 0);
  let level = levelOf(initialTier);
  let patched = 0;
  const textures: Partial<Record<'low' | 'high', THREE.DataTexture>> = {};
  const textureFor = (lvl: number): THREE.DataTexture =>
    lvl >= 2 ? (textures.high ??= cloudTexture(baseCloudNoise())) : (textures.low ??= cloudTexture(downsampleCloudTexture(baseCloudNoise())));

  return {
    attach(root) {
      let added = 0;
      root.traverse((o) => {
        const m = (o as THREE.Mesh).material;
        for (const x of Array.isArray(m) ? m : m ? [m] : []) if (applyCloudShadow(x)) added++;
      });
      patched += added;
      return added;
    },
    setQuality(next) {
      level = levelOf(next);
    },
    update(weather, time, sunDir) {
      const on = level > 0 && sunDir !== null;
      cloudShadowUniforms.uCloudShStrength.value = on ? 1 : 0;
      if (!on || !sunDir) return;
      cloudShadowUniforms.uCloudShTex.value = textureFor(level);
      const d = cloudDrift(weather, time);
      cloudShadowUniforms.uCloudShDrift.value.set(d.x, d.z);
      cloudShadowUniforms.uCloudShSun.value.set(sunDir.x, sunDir.y, sunDir.z);
      cloudShadowUniforms.uCloudShCoverage.value = weather.copertura;
    },
    get level() {
      return level;
    },
    get patched() {
      return patched;
    },
  };
}
