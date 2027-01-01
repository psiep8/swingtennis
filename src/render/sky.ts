// Skies of the four venues from Poly Haven pure-sky HDRIs (CC0, see assets/CREDITS.md): 2K-4K Radiance photos in
// public/sky/. They are sky-only photographs (no baked ground): the sky is drawn by a small dome shader that samples
// the real photo, and the image-based light of every surface comes from the same photo (scene.environment, three.js
// PMREM-filters it on assignment). The shader clamps what lies below the horizon to the photo's own horizon haze:
// the old lower hemisphere (the mirrored sky of a pure-sky HDR) never shows as a fake band behind the stands.
//
// Sun/moon alignment: the key light sits where the photo's sun is. Positions were measured from the brightest pixels
// of each .hdr (equirect mapping of three.js; see .freebuff/hdr_sun.py in the work log):
//   day.hdr       Kloofendal 48d Partly Cloudy (2K, pure sky): sun elevation 48.0 deg, azimuth 34.2 deg (image)
//   afternoon.hdr Kloppenheim 06 (2K, pure sky):                sun elevation 6.0 deg,  azimuth 38.3 deg (image)
//   dusk.hdr      Table Mountain 1 (2K, pure sky):              sun break elevation 12.9 deg, azimuth 49.3 deg (image)
//   night.hdr     Kloppenheim 02 (4K, pure sky):               moon elevation 17.1 deg, azimuth 35.6 deg (image)
// World azimuth is measured from +x toward +z (the far camera at -x sees +x in the centre and +z on the right).
// Rotating the sky by an angle about +y moves the photo's sun azimuth in the world by minus that angle:
//   grass:  day.hdr rotated -23.8 deg  -> sun at azimuth 58.0 deg, elevation 48.0 deg; key = the photo sun.
//   clay:   afternoon.hdr rotated -16.7 deg -> sun at azimuth 55.0 deg; key azimuth = photo sun azimuth, elevation
//           raised from 6 to 32 deg (warm late-afternoon light, long shadows from the pines on the clay).
//   hard:   dusk.hdr rotated +34.3 deg -> sun break at azimuth 15.0 deg behind the far skyline; key = floodlights.
//   indoor: night.hdr unrotated; the key light is the single overhead hall light (closed hall, no visible sun).
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import type { SurfaceName } from '../sim/ball.ts';
import type { Stage } from './scene.ts';

export type ToneName = 'neutral' | 'aces' | 'agx';
export type KeySource = 'sun' | 'floodlights' | 'hall';
export type SkyMood = 'day' | 'dusk' | 'night';

export type SkySpec = {
  file: string; // file in public/sky/ (equirectangular Radiance .hdr)
  source: string; // Poly Haven asset id
  rotation: number; // radians about +y: turns the photo's sun to the world azimuth of the key light
  background: number; // how bright the visible sky is
  environment: number; // how much light the sky photo gives to the surfaces
  exposure: number; // tone mapping exposure of the venue
  toneMapping: ToneName; // tone mapping curve chosen for the venue (comparison with real photos in the docs)
  mood: SkyMood; // weather light mood: day, dusk or night
  fog: number; // haze colour at the horizon
  fogNear: number;
  fogFar: number;
  sun: { azimuth: number; elevation: number } | null; // photo sun in degrees, in the image before rotation (null: no sun)
  // Artificial floodlight fill for the whole venue at night (not only the court): sky/ground tints and strength
  // of the hemisphere fill, so stands, trees and outer walls stay readable under the lamps while the sky stays dark.
  fill?: { sky: number; ground: number; intensity: number };
  // Half extents (m) of the shadow camera in light space; wider for the clay club so the pines outside the wall
  // cast their shadows on the court (default 18 x 14, scene.ts).
  shadow?: { halfW: number; halfH: number };
  key: {
    source: KeySource; // 'sun': the photo sun; 'floodlights' / 'hall': the venue's own lamps
    azimuth: number; // world degrees, from +x toward +z
    elevation: number; // world degrees above the horizon
    color: number;
    intensity: number;
    distance: number; // metres from the origin along the direction (the light shines toward 0,0,0)
  };
};

const D2R = Math.PI / 180;

/** Unit vector of a direction given in degrees: azimuth from +x toward +z, elevation above the horizon. */
export function dirFromAzEl(azimuth: number, elevation: number): [number, number, number] {
  const az = azimuth * D2R;
  const el = elevation * D2R;
  const c = Math.cos(el);
  return [Math.cos(az) * c, Math.sin(el), Math.sin(az) * c];
}

/** Three.js tone mapping constant for a curve name. */
export function toneMappingFor(name: ToneName): THREE.ToneMapping {
  if (name === 'aces') return THREE.ACESFilmicToneMapping;
  if (name === 'agx') return THREE.AgXToneMapping;
  return THREE.NeutralToneMapping;
}

// Numbers below were tuned on the four venues at high quality with live sweeps (docs/REALISMO-TAPPE.md):
// environment/background as fractions of the HDRI photo, exposure and tone mapping from a Neutral / ACES / AgX
// comparison (ACES wins on all four: Neutral washes the clay and the hall, AgX flattens the grass and the stands).
export const SKIES: Record<SurfaceName, SkySpec> = {
  // Grande catino: floodlit evening under a real brooding dusk sky with the sun break at the horizon.
  hard: {
    file: 'dusk.hdr', source: 'table_mountain_1_puresky', rotation: 34.3 * D2R,
    background: 0.78, environment: 0.17, exposure: 1.0, toneMapping: 'aces', mood: 'dusk',
    fog: 0x9c5a4a, fogNear: 90, fogFar: 270,
    sun: null,
    key: { source: 'floodlights', azimuth: 50.2, elevation: 59.0, color: 0xf2f7ff, intensity: 3.3, distance: 60 },
  },
  // Circolo dei Pini: warm sunset over the sea (pure sky, 2K, Kloppenheim 06). Photo sun measured at azimuth
  // 38.3 deg, elevation 6 deg; the sky is turned -16.7 deg so the sun sits at world azimuth 55 deg. The key light
  // keeps that azimuth and lifts the sun to 32 deg: the low sun would leave half the clay in the shade.
  clay: {
    file: 'afternoon.hdr', source: 'kloppenheim_06_puresky', rotation: -16.7 * D2R,
    background: 0.70, environment: 0.42, exposure: 0.95, toneMapping: 'aces', mood: 'dusk',
    fog: 0xe2b48c, fogNear: 80, fogFar: 260,
    sun: { azimuth: 38.3, elevation: 6.0 },
    shadow: { halfW: 27, halfH: 38 },
    key: { source: 'sun', azimuth: 55.0, elevation: 32.0, color: 0xffd2a0, intensity: 3.2, distance: 60 },
  },
  // Club del giardino: real midday cumulus (pure sky, 2K, Kloofendal 48d Partly Cloudy). Sun high on the right
  // (measured 48.0 deg, azimuth 34.2 deg; rotated -23.8 deg -> world azimuth 58.0 deg).
  grass: {
    file: 'day.hdr', source: 'kloofendal_48d_partly_cloudy_puresky', rotation: -23.8 * D2R,
    background: 0.62, environment: 0.42, exposure: 0.92, toneMapping: 'aces', mood: 'day',
    fog: 0xb9d0e4, fogNear: 140, fogFar: 950,
    sun: { azimuth: 34.2, elevation: 48.0 },
    key: { source: 'sun', azimuth: 58.0, elevation: 48.0, color: 0xfff8e6, intensity: 2.6, distance: 60 },
  },
  // Palazzetto notturno: real moonlit starry night seen through the glazed near wall (pure sky, 4K).
  indoor: {
    file: 'night.hdr', source: 'kloppenheim_02_puresky', rotation: 0,
    background: 0.6, environment: 0.55, exposure: 1.02, toneMapping: 'aces', mood: 'night',
    fog: 0x0a0f1c, fogNear: 55, fogFar: 220,
    sun: null,
    // 28/12: softer, more spread hall light (more ambient from the night HDRI, lower key): the single overhead
    // light used to cut a harsh unreal highlight over the players.
    key: { source: 'hall', azimuth: 33.7, elevation: 80.0, color: 0xfff1e2, intensity: 1.8, distance: 30 },
  },
};

export type SkyTimeChoice = 'auto' | 'giorno' | 'tramonto' | 'notte';

// UI-2 / AMB-1: fixed skies for the time of day chosen in Gioca (auto = the venue's own sky above). They reuse the
// same real Poly Haven HDRIs and keep the venue shadow camera; the indoor hall keeps its own lamps as key light.
const TIME_SKIES: Record<Exclude<SkyTimeChoice, 'auto'>, SkySpec> = {
  giorno: {
    file: 'day.hdr', source: 'kloofendal_48d_partly_cloudy_puresky', rotation: -23.8 * D2R,
    background: 0.62, environment: 0.42, exposure: 0.92, toneMapping: 'aces', mood: 'day',
    fog: 0xb4cde6, fogNear: 120, fogFar: 900,
    sun: { azimuth: 34.2, elevation: 48.0 },
    key: { source: 'sun', azimuth: 58.0, elevation: 48.0, color: 0xfff8e6, intensity: 2.6, distance: 60 },
  },
  tramonto: {
    file: 'afternoon.hdr', source: 'kloppenheim_06_puresky', rotation: -16.7 * D2R,
    background: 0.66, environment: 0.36, exposure: 0.92, toneMapping: 'aces', mood: 'dusk',
    fog: 0xe2b48c, fogNear: 100, fogFar: 800,
    sun: { azimuth: 38.3, elevation: 6.0 },
    key: { source: 'sun', azimuth: 55.0, elevation: 14.0, color: 0xffad68, intensity: 2.6, distance: 60 },
  },
  // Notte vera: cielo profondo con stelle vere (HDRI 4K) e luce artificiale su TUTTO il campo, non solo un alone sul
  // rettangolo. I fari accesi (floodlights.ts) restano visibili su tutte le sedi all'aperto; in piu' una luce
  // d'ambiente fredda (fill) e la direzionale riempiono spalti, alberi, muri e strutture come sotto i riflettori.
  notte: {
    file: 'night.hdr', source: 'kloppenheim_02_puresky', rotation: 0,
    background: 0.55, environment: 0.14, exposure: 0.85, toneMapping: 'aces', mood: 'night',
    fog: 0x0a1220, fogNear: 90, fogFar: 600,
    sun: null,
    fill: { sky: 0xdce8ff, ground: 0x59665f, intensity: 0.58 },
    // Cool floodlit key with soft shadows; the tight beams on the court come from floodlights.ts SpotLights.
    key: { source: 'floodlights', azimuth: 50.2, elevation: 58.0, color: 0xeaf3ff, intensity: 0.45, distance: 60 },
  },
};

let skyTime: SkyTimeChoice = 'auto';

/** Choose the time of day for this load (call before skySunDir and dressSky). */
export function setSkyTime(t: SkyTimeChoice): void {
  skyTime = t;
}

export const skyFor = (surface: SurfaceName): SkySpec => {
  const base = SKIES[surface];
  if (skyTime === 'auto') return base;
  const t = TIME_SKIES[skyTime];
  if (surface === 'indoor') {
    // Closed hall: its ceiling lamps, exposure and fog never change; only the sky photo outside the glass does.
    return { ...base, file: t.file, source: t.source, rotation: t.rotation, sun: t.sun, mood: t.mood };
  }
  return { ...t, ...(base.shadow ? { shadow: base.shadow } : {}) };
};

/** Unit direction of the photo's sun in world space (after the sky rotation); null when the photo has no sun. */
export function skySunDir(spec: SkySpec): [number, number, number] | null {
  if (!spec.sun) return null;
  const az = spec.sun.azimuth - (spec.rotation * 180) / Math.PI;
  return dirFromAzEl(((az % 360) + 360) % 360, spec.sun.elevation);
}

/** Radius of the sky dome around the origin (m): inside the camera far plane and larger than the replay orbits. */
export const SKY_RADIUS = 600;

const SKY_VERT = `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

// Real photo sky: equirectangular lookup with the venue rotation; below the horizon the sample is clamped to the
// photo's own horizon haze, so the mirrored lower half of a pure-sky HDR never shows behind stands, hills or sea.
const SKY_FRAG = `
#include <common>
uniform sampler2D uMap;
uniform float uRot;
uniform float uIntensity;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float c = cos(uRot);
  float s = sin(uRot);
  vec3 p = vec3(d.x * c - d.z * s, d.y, d.x * s + d.z * c);
  float el = asin(clamp(p.y, -1.0, 1.0));
  float elH = 0.012;
  vec3 hd = vec3(p.x, 0.0, p.z);
  float hl = length(hd);
  hd = hl > 1e-5 ? hd / hl : vec3(1.0, 0.0, 0.0);
  vec2 uvH = equirectUv(hd * cos(elH) + vec3(0.0, sin(elH), 0.0));
  float w = smoothstep(-0.025, 0.015, el);
  vec3 col = mix(texture2D(uMap, uvH).rgb, texture2D(uMap, equirectUv(p)).rgb, w);
  gl_FragColor = vec4(col * uIntensity, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** GLSL of the sky dome (exported for the tests: horizon clamp, rotation, photo lookup). */
export const SKY_FRAGMENT = SKY_FRAG;

function skyMesh(scene: THREE.Scene, hdr: THREE.DataTexture, spec: SkySpec): THREE.Mesh {
  const old = scene.getObjectByName('sky-hdri') as THREE.Mesh | undefined;
  if (old) {
    const mat = old.material as THREE.ShaderMaterial;
    mat.uniforms.uMap!.value = hdr;
    mat.uniforms.uRot!.value = spec.rotation;
    mat.uniforms.uIntensity!.value = spec.background;
    return old;
  }
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: hdr },
      uRot: { value: spec.rotation },
      uIntensity: { value: spec.background },
    },
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    side: THREE.BackSide,
    depthTest: false,
    depthWrite: false,
    fog: false,
    toneMapped: true,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(SKY_RADIUS, 48, 24), mat);
  mesh.name = 'sky-hdri';
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.renderOrder = -100; // behind every backdrop object; drawn in the opaque pass
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  // Weather light changes scene.backgroundIntensity at runtime: the dome reads it every frame.
  mesh.onBeforeRender = (_renderer, scn) => {
    mat.uniforms.uIntensity!.value = scn.backgroundIntensity;
  };
  scene.add(mesh);
  return mesh;
}

/** Load the venue sky photo and use it as visible sky dome and image-based light for every surface. */
export async function dressSky(stage: Stage, base: string, surface: SurfaceName): Promise<boolean> {
  const spec = skyFor(surface);
  const hdr = await new HDRLoader().loadAsync(`${base}sky/${spec.file}`).catch(() => null);
  if (!hdr) return false;
  const { scene } = stage;
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  const old = scene.getObjectByName('sky-hdri') as THREE.Mesh | undefined;
  const prev = old ? ((old.material as THREE.ShaderMaterial).uniforms.uMap!.value as THREE.Texture | null) : null;
  skyMesh(scene, hdr, spec);
  if (prev && prev !== hdr) prev.dispose();
  scene.backgroundIntensity = spec.background;
  scene.environment = hdr;
  scene.environmentIntensity = spec.environment;
  scene.environmentRotation.set(0, spec.rotation, 0);
  scene.fog = new THREE.Fog(spec.fog, spec.fogNear, spec.fogFar);
  return true;
}
