// Venue look per surface: tone mapping, fog and the light rig, read from the sky description (sky.ts).
// - Colour flow: the scene is lit and drawn in linear HDR; the venue's tone mapping curve and exposure are
//   applied by OutputPass (post.ts) or, on the plain low tier, by the renderer itself.
// - Ambient light comes from the HDRI photo (scene.environment, set by dressSky). Day and dusk keep the
//   hemisphere light at almost zero strength (only a fallback before the HDRI is ready); at night the sky spec's
//   `fill` drives the hemisphere light so the floodlights illuminate the whole venue, not just the court.
// - One key light per venue: the sun of the photo (grass, clay), the floodlights (Grande catino) or the single
//   overhead hall light (Palazzetto). Its direction, colour and intensity come from sky.ts.
import * as THREE from 'three';
import type { Stage } from './scene.ts';
import type { SurfaceName } from '../sim/ball.ts';
import { dirFromAzEl, skyFor, toneMappingFor } from './sky.ts';

/** Hemisphere strength before/without the HDRI: just enough to avoid pitch-black surfaces if the file is missing. */
const FALLBACK_HEMI = 0.08;

export function applyVenue(stage: Stage, _court: THREE.Group, surface: SurfaceName): void {
  const { scene, key, hemi, renderer } = stage;
  const sky = skyFor(surface);
  renderer.toneMapping = toneMappingFor(sky.toneMapping);
  renderer.toneMappingExposure = sky.exposure;

  // While the HDRI photo is loading (or missing) show a fog-coloured backdrop; once loaded, keep the sky photo
  // (the live Gioca preview switches sky/time without rebuilding the venue).
  if (!(scene.background instanceof THREE.Texture)) scene.background = new THREE.Color(sky.fog);
  scene.fog = new THREE.Fog(sky.fog, sky.fogNear, sky.fogFar);
  // Night floodlights fill the whole venue: sky/ground tints and strength come from the sky spec. Day and dusk keep
  // the near-zero fallback because the HDRI photo provides the ambient light.
  hemi.color.setHex(sky.fill?.sky ?? 0xdff0ff);
  hemi.groundColor.setHex(sky.fill?.ground ?? 0x4a5a44);
  hemi.intensity = sky.fill?.intensity ?? FALLBACK_HEMI;

  const dir = dirFromAzEl(sky.key.azimuth, sky.key.elevation);
  key.color.setHex(sky.key.color);
  key.intensity = sky.key.intensity;
  key.position.set(dir[0] * sky.key.distance, dir[1] * sky.key.distance, dir[2] * sky.key.distance);
  // Shadow frustum per venue (default 18 x 14 m round the court; the clay club widens it to reach the pines).
  const halfW = sky.shadow?.halfW ?? 18;
  const halfH = sky.shadow?.halfH ?? 14;
  const sc = key.shadow.camera;
  if (sc.right !== halfW || sc.top !== halfH) {
    sc.left = -halfW;
    sc.right = halfW;
    sc.top = halfH;
    sc.bottom = -halfH;
    sc.updateProjectionMatrix();
  }
}
