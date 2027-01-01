// V3 (CONTINUAZIONE.md, Parte B §5.2 + §8): cloud dome over the clean HDRI. Two layers on alta/ultra
// (slow cumulus + faster high veils), one layer on media; bassa has one layer with half-resolution texture and
// half the mesh segments. The noise texture and the UV/threshold formulas match src/sim/cloudField.ts, so the
// sun-cover light samples the same cloud the sky draws. The dome follows the camera (clouds at infinity) and
// fades out at the horizon so the landscape HDRI stays visible below.
import * as THREE from 'three';
import { CLOUDS } from '../config.ts';
import type { Stage } from './scene.ts';
import type { QualityTier } from './quality.ts';
import type { SurfaceName } from '../sim/ball.ts';
import type { Weather } from '../sim/weather.ts';
import { baseCloudNoise, cloudDrift, downsampleCloudTexture, type CloudTextureData } from '../sim/cloudField.ts';
import { dirFromAzEl, skyFor, skySunDir, type SkyMood } from './sky.ts';

export type WeatherView = {
  mesh: THREE.Mesh;
  setQuality(tier: QualityTier): void;
  update(weather: Weather, time: number, sunCover: number): void;
};

/** Linear, repeat-wrapped RGBA data texture of a cloud field (shared by the cloud dome and the cloud shadows). */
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

const f = (v: number): string => (Math.round(v * 10000) / 10000).toString();

const FRAGMENT = `
uniform sampler2D uNoise;
uniform vec3 uSunDir;
uniform vec2 uDrift;
uniform float uCoverage;
uniform float uVeil;
uniform float uOpacity;
uniform vec3 uLit;
uniform vec3 uShadow;
varying vec3 vDir;

const float HORIZON_CLAMP = ${f(CLOUDS.horizonClamp)};
const float SLOPE_SCALE = ${f(CLOUDS.slopeScale)};
const float THRESHOLD_CLEAR = ${f(CLOUDS.thresholdClear)};
const float THRESHOLD_COVERED = ${f(CLOUDS.thresholdCovered)};
const float SOFTNESS = ${f(CLOUDS.softness)};
const float HORIZON_FADE_MIN = ${f(CLOUDS.horizonFadeMin)};
const float HORIZON_FADE_MAX = ${f(CLOUDS.horizonFadeMax)};
const float VEIL_SCALE = ${f(CLOUDS.veilScale)};
const float VEIL_OPACITY = ${f(CLOUDS.veilOpacity)};
const float VEIL_SOFTNESS = ${f(CLOUDS.veilSoftness)};
const vec2 VEIL_OFFSET = vec2(${f(CLOUDS.veilOffset[0])}, ${f(CLOUDS.veilOffset[1])});

vec2 cloudUV(vec3 d, float scale) {
  float y = max(d.y, HORIZON_CLAMP);
  float k = SLOPE_SCALE * scale;
  return vec2(d.x / y, d.z / y) * k - uDrift * scale;
}

float coverAlpha(float n, float cov) {
  float th = mix(THRESHOLD_CLEAR, THRESHOLD_COVERED, clamp(cov, 0.0, 1.0));
  return smoothstep(th, th + SOFTNESS, n);
}

void main() {
  vec3 d = normalize(vDir);
  float hf = smoothstep(HORIZON_FADE_MIN, HORIZON_FADE_MAX, d.y);
  if (hf <= 0.001) discard;

  vec2 uv = cloudUV(d, 1.0);
  vec3 nt = texture2D(uNoise, uv).rgb;
  float n0 = nt.r;
  float c0 = coverAlpha(n0, uCoverage);

  vec2 sunXZ = uSunDir.xz;
  float sl = length(sunXZ);
  vec2 sunStep = sl > 1e-4 ? (sunXZ / sl) * 0.022 : vec2(0.0);
  float nSun = texture2D(uNoise, uv + sunStep).r;
  float edge = clamp((n0 - nSun) * 2.4 + 0.15 * (nt.b - 0.5), 0.0, 1.0);
  float sunNear = pow(max(dot(d, normalize(uSunDir)), 0.0), 6.0);
  float lit = clamp(0.34 + edge * 1.15 + sunNear * 0.5 + (1.0 - uCoverage) * 0.2, 0.0, 1.0);
  float shade = mix(0.88, 1.04, 1.0 - n0);
  vec3 col = mix(uShadow, uLit, lit) * shade;
  float alpha = c0;

  if (uVeil > 0.5) {
    vec2 uvv = cloudUV(d, VEIL_SCALE) + VEIL_OFFSET;
    float vg = texture2D(uNoise, uvv).g;
    float vcov = clamp((uCoverage - 0.04) / 0.72, 0.0, 1.0);
    float vth = 1.0 - 0.86 * vcov;
    float va = smoothstep(vth, vth + VEIL_SOFTNESS, vg) * VEIL_OPACITY * (0.3 + 0.7 * vcov);
    float vSun = texture2D(uNoise, uvv + sunStep * 0.5).g;
    float vEdge = clamp((vg - vSun) * 2.0, 0.0, 1.0);
    float vLit = clamp(0.42 + vEdge * 0.6 + sunNear * 0.5, 0.0, 1.0);
    vec3 vcol = mix(uShadow, uLit, vLit) * 1.04;
    float outA = alpha + va * (1.0 - alpha);
    col = (col * alpha + vcol * va * (1.0 - alpha)) / max(outA, 1e-4);
    alpha = outA;
  }

  gl_FragColor = vec4(col, clamp(alpha * uOpacity * hf, 0.0, 1.0));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const VERTEX = `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Cloud mood from the chosen sky: day, warm dusk or dark moonlit night (sky.ts SkyMood). */
export type CloudMood = SkyMood;

/** Cloud colours in linear working space: heavier coverage greys the clouds; night is dark moonlit blue-grey. */
function cloudColors(surface: SurfaceName, weather: Weather, sunCover: number, mood: CloudMood = 'day'): { lit: [number, number, number]; shadow: [number, number, number] } {
  const over = clamp01((weather.copertura - 0.2) / 0.55);
  const dim = 1 - 0.14 * sunCover; // covered sun: slightly dimmer cloud tops
  if (mood === 'night') {
    // Moonlit clouds: dark blue-grey, never white daylight cumulus. Thinner than daytime clouds (uOpacity 0.55),
    // so the stars behind them stay visible even on a cloudy night.
    const k = lerp(1, 0.72, over);
    return { lit: [0.08 * k, 0.105 * k, 0.17 * k], shadow: [0.006, 0.01, 0.024] };
  }
  if (mood === 'dusk') {
    // Tramonto: warm peach/gold cloud tops with mauve shadows (the Grande catino keeps its orange-red evening).
    return {
      lit: [lerp(1.5, 0.96, over) * dim, lerp(0.9, 0.72, over) * dim, lerp(0.56, 0.62, over) * dim],
      shadow: [lerp(0.46, 0.29, over) * dim, lerp(0.27, 0.21, over) * dim, lerp(0.26, 0.25, over) * dim],
    };
  }
  if (surface === 'clay') {
    return {
      lit: [lerp(1.72, 1.08, over) * dim, lerp(1.36, 1.04, over) * dim, lerp(0.97, 0.99, over) * dim],
      shadow: [lerp(0.46, 0.29, over) * dim, lerp(0.37, 0.29, over) * dim, lerp(0.33, 0.32, over) * dim],
    };
  }
  // grass and hard by day: white cumulus in sun, grey-blue deck when overcast
  return {
    lit: [lerp(1.46, 1.02, over) * dim, lerp(1.43, 1.06, over) * dim, lerp(1.35, 1.13, over) * dim],
    shadow: [lerp(0.38, 0.27, over) * dim, lerp(0.44, 0.31, over) * dim, lerp(0.55, 0.38, over) * dim],
  };
}

export function createWeatherView(stage: Stage, surface: SurfaceName, initialTier: QualityTier): WeatherView {
  const base = baseCloudNoise();
  const lowData = downsampleCloudTexture(base);
  const highTex = cloudTexture(base);
  const lowTex = cloudTexture(lowData);

  const geo = (seg: readonly [number, number]): THREE.SphereGeometry =>
    new THREE.SphereGeometry(CLOUDS.domeRadius, seg[0], seg[1], 0, Math.PI * 2, 0, Math.PI * CLOUDS.thetaLength);
  const fullGeo = geo(CLOUDS.segmentsFull);
  const lowGeo = geo(CLOUDS.segmentsLow);

  const uniforms = {
    uNoise: { value: highTex as THREE.Texture },
    uSunDir: { value: new THREE.Vector3(0.3, 0.5, 0.8) },
    uDrift: { value: new THREE.Vector2(0, 0) },
    uCoverage: { value: 0 },
    uVeil: { value: 0 },
    uOpacity: { value: 1 },
    uLit: { value: new THREE.Color(1.46, 1.43, 1.35) },
    uShadow: { value: new THREE.Color(0.38, 0.44, 0.55) },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    fog: false,
    toneMapped: true,
  });
  const mesh = new THREE.Mesh(fullGeo, material);
  mesh.name = 'weather-cloud-dome';
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  mesh.matrixAutoUpdate = true;
  mesh.visible = surface !== 'indoor';
  stage.scene.add(mesh);

  const sunVec = new THREE.Vector3(0.3, 0.5, 0.8);

  const setQuality = (tier: QualityTier): void => {
    const q = CLOUDS.tiers[tier];
    uniforms.uNoise.value = q.halfRes ? lowTex : highTex;
    uniforms.uVeil.value = q.layers >= 2 ? 1 : 0;
    mesh.geometry = q.halfRes ? lowGeo : fullGeo;
  };
  setQuality(initialTier);

  return {
    mesh,
    setQuality,
    update(weather: Weather, time: number, sunCover: number): void {
      if (surface === 'indoor') {
        mesh.visible = false;
        return;
      }
      mesh.visible = true;
      mesh.position.copy(stage.camera.position);
      const spec = skyFor(surface);
      const mood: CloudMood = spec.mood;
      // Sun, sunset glow or moon: direction of the light that rims the clouds.
      const dir = spec.sun ? skySunDir(spec) : spec.veil ? dirFromAzEl(spec.veil.azimuth, 9) : mood === 'night' ? dirFromAzEl(36.1, 13.9) : null;
      sunVec.set(dir?.[0] ?? 0.3, dir?.[1] ?? 0.5, dir?.[2] ?? 0.8);
      const drift = cloudDrift(weather, time);
      uniforms.uDrift.value.set(drift.x, drift.z);
      uniforms.uCoverage.value = weather.copertura;
      // Night clouds are thin so the stars behind them always show; hard keeps its light evening clouds by day/dusk.
      uniforms.uOpacity.value = mood === 'night' ? 0.55 : surface === 'hard' ? CLOUDS.hardOpacity : 1;
      uniforms.uSunDir.value.copy(sunVec);
      const c = cloudColors(surface, weather, sunCover, mood);
      uniforms.uLit.value.setRGB(c.lit[0], c.lit[1], c.lit[2]);
      uniforms.uShadow.value.setRGB(c.shadow[0], c.shadow[1], c.shadow[2]);
    },
  };
}
