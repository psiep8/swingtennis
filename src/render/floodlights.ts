// Floodlight lamp banks at the top of the venue light towers (AMB-1). One rig for every outdoor venue:
// dark housings stay visible by day, at night the white lamp banks and their soft halos switch on together with
// the strong cool key light of sky.ts TIME_SKIES.notte. No per-frame work: setNight only toggles visibility.
import * as THREE from 'three';

export type FloodlightRig = {
  group: THREE.Group;
  setNight(on: boolean): void;
  readonly on: boolean;
};

const LAMP_W = 4.6;
const LAMP_H = 2.2;
// Night court light: each tower throws a soft-edged cone on the court (decay 0: same strength as a directional light).
const SPOT_INTENSITY = 2.4;
const SPOT_ANGLE = 0.24; // narrow cone: lights the court, leaves the stands and the sky dark
const SPOT_PENUMBRA = 0.72;

function glowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  if (g) {
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.22, 'rgba(226,240,255,0.72)');
    grad.addColorStop(0.55, 'rgba(180,210,255,0.2)');
    grad.addColorStop(1, 'rgba(160,200,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Build lamp banks for the given tower positions (x, z); `height` is the tower height in metres. */
export function createFloodlightRig(court: THREE.Group, spots: readonly [number, number][], height: number): FloodlightRig {
  const group = new THREE.Group();
  group.name = 'floodlight-banks';
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x1c2229, roughness: 0.55, metalness: 0.55 });
  const plateMat = new THREE.MeshBasicMaterial({ color: 0x2a323b });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xf6faff, toneMapped: false });
  const glowMat = new THREE.SpriteMaterial({
    map: glowTexture(), color: 0xd6e6ff, transparent: true, opacity: 0.82,
    depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false,
  });
  const housingGeo = new THREE.BoxGeometry(LAMP_W, LAMP_H, 0.4);
  const plateGeo = new THREE.PlaneGeometry(LAMP_W - 0.2, LAMP_H - 0.2);
  const lit: THREE.Object3D[] = [];

  for (const [x, z] of spots) {
    // The tower GLB carries its own dark top panel; move the lamp bank 1.8 m toward the court so it sits in front of it.
    const len = Math.hypot(x, z) || 1;
    const hx = x - (x / len) * 1.8;
    const hz = z - (z / len) * 1.8;
    const head = new THREE.Group();
    head.position.set(hx, height - 1.5, hz);
    head.lookAt(0, 0, 0); // local +z faces the court
    const housing = new THREE.Mesh(housingGeo, housingMat);
    housing.name = 'floodlight-housing';
    head.add(housing);
    // Dark closing plates by day (both faces); at night two white luminous panels sit just in front of them,
    // so the lamp bank reads as a bright rectangle from the court and from the stands.
    for (const side of [1, -1]) {
      const plate = new THREE.Mesh(plateGeo, plateMat);
      plate.position.z = side * 0.205;
      plate.rotation.y = side > 0 ? 0 : Math.PI;
      head.add(plate);
      const panel = new THREE.Mesh(plateGeo, lampMat);
      panel.position.z = side * 0.225;
      panel.rotation.y = side > 0 ? 0 : Math.PI;
      panel.visible = false;
      head.add(panel);
      lit.push(panel);
    }
    const halo = new THREE.Sprite(glowMat);
    halo.position.set(0, 0, 0);
    halo.scale.set(11, 7, 1);
    halo.visible = false;
    head.add(halo);
    lit.push(halo);
    group.add(head);
    // The floodlight beam itself: aimed at the middle of the court, outside the cone the venue stays dark.
    const spot = new THREE.SpotLight(0xe9f2ff, SPOT_INTENSITY, 0, SPOT_ANGLE, SPOT_PENUMBRA, 0);
    spot.name = 'floodlight-spot';
    spot.position.set(hx, height - 1.2, hz);
    spot.target.position.set(0, 0.7, 0);
    spot.castShadow = false;
    spot.visible = false;
    court.add(spot.target);
    group.add(spot);
    lit.push(spot);
  }
  court.add(group);
  let on = false;
  return {
    group,
    get on() { return on; },
    setNight(v: boolean) {
      on = v;
      for (const o of lit) o.visible = v;
    },
  };
}
