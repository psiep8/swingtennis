// V4 (CONTINUAZIONE.md, Parte B §5.4 + §8): ombre delle nuvole sul campo.
// Un solo helper aggiunge l'ombra a ogni materiale standard illuminato (terra, erba, cemento, spalti, alberi,
// giocatori, palla): dopo la luce di three.js moltiplica SOLO la luce diretta (diffusa e speculare) per il campo
// nuvole alla posizione nel mondo. Lo stesso rumore, la stessa deriva e la stessa soglia della cupola (formule
// rispecchiate da src/sim/cloudField.ts). Gli onBeforeCompile già presenti (usura erba, chiazze terra, stoffa, vento)
// restano e vengono concatenati. Spenta su bassa (resta la luce globale V3), su cemento (fari) e indoor.
import * as THREE from 'three';
import { CLOUDS, CLOUD_SHADOWS } from '../config.ts';
import { baseCloudNoise, cloudDrift, downsampleCloudTexture, type CloudTextureData } from '../sim/cloudField.ts';
import type { SurfaceName } from '../sim/ball.ts';
import type { QualityTier } from './quality.ts';
import type { Weather } from '../sim/weather.ts';

// GLSL float literal: always keeps a decimal point (vec2 / 950 is invalid, vec2 / 950.0 is valid).
const f = (v: number): string => {
  const s = (Math.round(v * 10000) / 10000).toString();
  return s.includes('.') ? s : `${s}.0`;
};

export type CloudShadowView = {
  attach(root: THREE.Object3D): number; // patch every lit standard material under root; returns how many are new
  setQuality(tier: QualityTier): void;
  update(weather: Weather, time: number, sunDir: { x: number; y: number; z: number } | null): void;
  readonly active: boolean;
  readonly level: number; // 0 off, 1 half-res texture, 2 full texture
  readonly textureSize: number;
  readonly strength: number; // 0 off, 1 on (shared uniform, for dev probes)
  readonly coverage: number; // cloud coverage used by the shadow shader (for dev probes)
  readonly patched: number;
};

const UNIFORMS_DECL = [
  'uniform sampler2D uCloudShTex;',
  'uniform vec2 uCloudShDrift;',
  'uniform vec3 uCloudShSun;',
  'uniform float uCloudShCoverage;',
  'uniform float uCloudShStrength;',
].join('\n');

export const CLOUD_SHADOW_VERT_DECL = `varying vec3 vCloudWPos;`;

/** Vertex code added after `#include <worldpos_vertex>`: world position after skinning, instancing and batching. */
export function cloudShadowVertexGlsl(): string {
  return `vec4 cwCloud = vec4(transformed, 1.0);
#ifdef USE_BATCHING
  cwCloud = batchingMatrix * cwCloud;
#endif
#ifdef USE_INSTANCING
  cwCloud = instanceMatrix * cwCloud;
#endif
vCloudWPos = (modelMatrix * cwCloud).xyz;`;
}

/** Fragment declarations + the shadow function; mirrors cloudShadowUV/cloudOpacity in src/sim/cloudField.ts. */
export function cloudShadowFragmentDecl(): string {
  return `varying vec3 vCloudWPos;
${UNIFORMS_DECL}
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
}

/** Fragment code added after `#include <lights_fragment_end>`: scale ONLY direct light (diffuse + specular). */
export const CLOUD_SHADOW_APPLY = `if (uCloudShStrength > 0.001) {
  float cloudSh = cloudShadeAt(vCloudWPos);
  reflectedLight.directDiffuse *= cloudSh;
  reflectedLight.directSpecular *= cloudSh;
}`;

/** One shared set of uniforms for every material; main.ts updates it once per frame (like the wind uniforms). */
export const cloudShadowUniforms = {
  uCloudShTex: { value: null as THREE.Texture | null },
  uCloudShDrift: { value: new THREE.Vector2() },
  uCloudShSun: { value: new THREE.Vector3(0, 1, 0) },
  uCloudShCoverage: { value: 0 },
  uCloudShStrength: { value: 0 },
};

const patched = new WeakSet<THREE.Material>();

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
  if ((!m.isMeshStandardMaterial && !m.isMeshPhysicalMaterial) || patched.has(mat)) return false;
  patched.add(mat);
  const prev = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey(); // read before replacing onBeforeCompile (three's default prints it)
  mat.onBeforeCompile = (shader, renderer) => {
    Object.assign(shader.uniforms, cloudShadowUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${CLOUD_SHADOW_VERT_DECL}`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>\n${cloudShadowVertexGlsl()}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${cloudShadowFragmentDecl()}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${CLOUD_SHADOW_APPLY}`);
    if (prev) prev.call(mat, shader, renderer);
  };
  mat.customProgramCacheKey = () => `${prevKey}|cloud-shadow-1`;
  mat.needsUpdate = true;
  return true;
}

function dataTexture(tex: CloudTextureData): THREE.DataTexture {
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

/**
 * Cloud shadow controller of the stage: attaches materials, picks the texture of the quality tier (bassa off,
 * media 64 px, alta/ultra 128 px) and updates the shared uniforms from the match weather once per frame.
 * Hard (floodlights) and indoor are never shaded: the sun direction is null and the strength stays 0.
 */
export function createCloudShadows(surface: SurfaceName, initialTier: QualityTier): CloudShadowView {
  const base = baseCloudNoise();
  const high = dataTexture(base);
  const low = dataTexture(downsampleCloudTexture(base));
  const sunVenue = surface === 'grass' || surface === 'clay';
  let tier: QualityTier = initialTier;
  let patchedCount = 0;
  let active = false;

  const view: CloudShadowView = {
    attach(root) {
      let added = 0;
      root.traverse((o) => {
        const m = (o as THREE.Mesh).material;
        if (Array.isArray(m)) {
          for (const x of m) if (applyCloudShadow(x)) added++;
        } else if (m && applyCloudShadow(m)) added++;
      });
      patchedCount += added;
      return added;
    },
    setQuality(next) {
      tier = next;
    },
    update(weather, time, sunDir) {
      const level = sunVenue ? CLOUD_SHADOWS.tiers[tier] : 0;
      active = level > 0 && sunDir !== null;
      cloudShadowUniforms.uCloudShStrength.value = active ? 1 : 0;
      if (!active || !sunDir) return;
      cloudShadowUniforms.uCloudShTex.value = level >= 2 ? high : low;
      const d = cloudDrift(weather, time);
      cloudShadowUniforms.uCloudShDrift.value.set(d.x, d.z);
      cloudShadowUniforms.uCloudShSun.value.set(sunDir.x, sunDir.y, sunDir.z);
      cloudShadowUniforms.uCloudShCoverage.value = weather.copertura;
    },
    get active() {
      return active;
    },
    get level() {
      return sunVenue ? CLOUD_SHADOWS.tiers[tier] : 0;
    },
    get textureSize() {
      return (cloudShadowUniforms.uCloudShTex.value as THREE.DataTexture | null)?.image?.width ?? 0;
    },
    get strength() {
      return cloudShadowUniforms.uCloudShStrength.value;
    },
    get coverage() {
      return cloudShadowUniforms.uCloudShCoverage.value;
    },
    get patched() {
      return patchedCount;
    },
  };
  return view;
}
