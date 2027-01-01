// Distant scenery for the venues: hills, a coastal village, trees, clouds and a night city, from free Sketchfab
// models (CC BY 4.0) and real Poly Haven tree scans (CC0, see assets/CREDITS.md), placed far beyond the stands so
// they show through the fog haze: clay at sunset, grass on a sunny day (real trees and hazy hills, Tappa 8), indoor
// at night with the lit city outside the windows, cement at dusk with the city skyline ring beyond the oval bowl.
// Nothing is placed closer than ~60 m to the court centre.
import * as THREE from 'three';
import { bakedGeometry, gltfLoader } from './gltf.ts';
import type { SurfaceName } from '../sim/ball.ts';
import { addSea, SEA, setSeaMood, type SeaMood } from './sea.ts';
import { addParkland } from './parkland.ts';
import { addVillage, VILLAGE_CHURCH, VILLAGE_HOUSES, nearVillage } from './village.ts';

type G = { scene: THREE.Group } | null;

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function boxOf(o: THREE.Object3D): { box: THREE.Box3; size: THREE.Vector3; center: THREE.Vector3 } {
  o.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(o);
  return { box, size: box.getSize(new THREE.Vector3()), center: box.getCenter(new THREE.Vector3()) };
}

/** A hazy copy of a background model: normalised to `height` metres, feet at y = 0, centred on x/z, tinted, no emissive glow. */
function hazeCopy(gltf: G, height: number, color: number, opacity = 1, glow = false): THREE.Group | null {
  if (!gltf) return null;
  const o = gltf.scene.clone(true);
  const { box, size, center } = boxOf(o);
  const k = height / Math.max(0.001, size.y);
  const wrap = new THREE.Group();
  o.position.set(-center.x, -box.min.y, -center.z);
  wrap.add(o);
  wrap.scale.setScalar(k);
  wrap.traverse((n) => {
    const m = n as THREE.Mesh;
    if (!m.isMesh) return;
    const src = m.material as THREE.MeshStandardMaterial;
    if (!src || !src.isMeshStandardMaterial) return;
    if (opacity < 1) {
      // Soft hazy hills: still lit by the scene lights, so they darken at night instead of glowing as flat colour.
      m.material = new THREE.MeshStandardMaterial({ color, roughness: 1, metalness: 0, transparent: true, opacity, depthWrite: opacity > 0.9, fog: true });
      m.castShadow = false;
      m.receiveShadow = false;
      return;
    }
    const mat = src.clone();
    mat.color.setHex(color);
    if (glow && mat.emissiveMap) {
      mat.emissive.setHex(0xffffff); // lit windows of the night city stay on
      mat.emissiveIntensity = 1.1;
    } else {
      mat.emissive.setHex(0x000000);
      mat.emissiveMap = null;
      mat.emissiveIntensity = 0;
    }
    mat.roughness = 1;
    mat.metalness = 0;
    mat.fog = true;
    m.material = mat;
    m.castShadow = false;
    m.receiveShadow = false;
  });
  return wrap;
}

/** Vertex-coloured sky dome (no texture): colour by height from the horizon to the zenith. */
function skyDome(top: number, mid: number, horizon: number): THREE.Mesh {
  const geo = new THREE.SphereGeometry(520, 32, 16);
  const pos = geo.attributes.position!;
  const col = new Float32Array(pos.count * 3);
  const cTop = new THREE.Color(top);
  const cMid = new THREE.Color(mid);
  const cHor = new THREE.Color(horizon);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const h = Math.max(0, pos.getY(i) / 520); // 0 horizon .. 1 zenith
    if (h < 0.22) c.copy(cHor).lerp(cMid, h / 0.22);
    else c.copy(cMid).lerp(cTop, Math.min(1, (h - 0.22) / 0.5));
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  mesh.renderOrder = -10;
  return mesh;
}

/** Big flat plain under the far scenery so the ground never ends in a visible edge. */
function groundDisc(color: number, radius: number, y: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CircleGeometry(radius, 48), new THREE.MeshStandardMaterial({ color, roughness: 1 }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  m.receiveShadow = false;
  return m;
}

function disc(color: number, radius: number, pos: [number, number, number]): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(radius, 20, 12), new THREE.MeshBasicMaterial({ color, fog: false }));
  m.position.set(pos[0], pos[1], pos[2]);
  return m;
}

/** Soft painted cloud sprite texture: a row of overlapping round puffs with feathered edges and a faded flat base. */
function cloudTexture(rnd: () => number): THREE.CanvasTexture {
  const W = 256;
  const H = 128;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d')!;
  const puffs = 16;
  for (let i = 0; i < puffs; i++) {
    const u = (i + 0.5) / puffs; // across the cloud
    const bell = Math.sin(Math.PI * u); // low at the ends, high in the middle
    const cx = W * (0.08 + 0.84 * u);
    const r = H * (0.14 + 0.3 * bell * (0.7 + 0.5 * rnd()));
    const cy = H * (0.68 - 0.3 * bell * rnd());
    const grad = g.createRadialGradient(cx, cy, 0, cx, cy, r);
    grad.addColorStop(0, 'rgba(255,255,255,0.42)');
    grad.addColorStop(0.45, 'rgba(255,255,255,0.26)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fill();
  }
  // Feather the lower edge so the base is flat but soft, with no hard cut.
  g.globalCompositeOperation = 'destination-out';
  const fade = g.createLinearGradient(0, H * 0.66, 0, H * 0.98);
  fade.addColorStop(0, 'rgba(0,0,0,0)');
  fade.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = fade;
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'source-over';
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** A ring of soft sprite clouds high in the sky: hazy colour, no fog, so they stay visible far away. */
function softClouds(parent: THREE.Group, rnd: () => number, count: number, color: number, opacity: number, yMin: number, yMax: number, rMin: number, rMax: number, wMin: number, wMax: number): void {
  const maps = [cloudTexture(rnd), cloudTexture(rnd), cloudTexture(rnd)];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + 0.2 + (rnd() - 0.5) * 0.5;
    const r = rMin + rnd() * (rMax - rMin);
    const w = wMin + rnd() * (wMax - wMin);
    const mat = new THREE.SpriteMaterial({ map: maps[i % maps.length]!, color, opacity: opacity * (0.75 + 0.25 * rnd()), transparent: true, depthWrite: false, fog: false });
    const s = new THREE.Sprite(mat);
    s.position.set(Math.cos(a) * r, yMin + rnd() * (yMax - yMin), Math.sin(a) * r);
    s.scale.set(w, w * 0.5, 1);
    parent.add(s);
  }
}

type GroveSpot = { x: number; z: number; h: number; yaw: number };

/**
 * Real Poly Haven garden trees (Tappa 8, 29/12): a photo-scanned tree GLB (normalised to 1 m, feet at the origin)
 * placed on `spots` as one InstancedMesh per part, with its own photo materials (bark, leaf cards), natural colours.
 * `spread` widens or narrows the crown (firs are narrow, broadleaves wide).
 */
function grove(
  parent: THREE.Group, gltf: G, name: string, spots: GroveSpot[], spread: number,
  leafLook: { lift?: number; tint?: [number, number, number] } = {},
): void {
  if (!gltf || spots.length === 0) return;
  gltf.scene.updateMatrixWorld(true);
  const raw: { geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial }[] = [];
  gltf.scene.traverse((n) => {
    const m = n as THREE.Mesh;
    if (m.isMesh) raw.push({ geo: bakedGeometry(m.geometry, m.matrixWorld), mat: m.material as THREE.MeshStandardMaterial });
  });
  if (raw.length === 0) return;
  const box = new THREE.Box3();
  for (const r of raw) {
    r.geo.computeBoundingBox();
    box.union(r.geo.boundingBox!);
  }
  const size = box.getSize(new THREE.Vector3());
  const c = box.getCenter(new THREE.Vector3());
  const H = Math.max(0.01, size.y);
  const M = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const P = new THREE.Vector3();
  const S = new THREE.Vector3();
  const C = new THREE.Color();
  const UP = new THREE.Vector3(0, 1, 0);
  raw.forEach((r, k) => {
    r.geo.translate(-c.x, -box.min.y, -c.z);
    r.geo.scale(1 / H, 1 / H, 1 / H);
    const leaf = /twig|leaves/i.test(r.mat.name ?? '');
    const mat = r.mat.clone();
    mat.metalness = 0;
    mat.roughness = leaf ? 0.82 : 0.92;
    if (leaf) {
      mat.transparent = false;
      mat.alphaTest = 0.36; // crisp leaf cards, depth written, no sorting
      mat.depthWrite = true;
      mat.side = THREE.DoubleSide;
    } else {
      mat.side = THREE.FrontSide;
    }
    if (mat.map) mat.map.anisotropy = 4;
    const im = new THREE.InstancedMesh(r.geo, mat, spots.length);
    spots.forEach((s, i) => {
      Q.setFromAxisAngle(UP, s.yaw);
      const w = s.h * spread * (0.9 + 0.2 * ((i * 7 + k) % 5) / 5); // crown spread varies a little tree by tree
      M.compose(P.set(s.x, -0.05, s.z), Q, S.set(w, s.h, w));
      im.setMatrixAt(i, M);
      // Photo colours kept, a little brighter and greener on the leaves: the island-tree leaf cards are dark and at
      // midday read almost black without this lift (the clay trees get the same from the warm low sun).
      const lift = leafLook.lift ?? 1.16;
      const tint = leafLook.tint ?? [0.9, 1.1, 0.76];
      const t = leaf ? lift + 0.26 * ((i * 5 + k) % 7) / 7 : 0.94 + 0.12 * ((i * 5 + k) % 7) / 7;
      if (leaf) im.setColorAt(i, C.setRGB(t * tint[0], t * tint[1], t * tint[2]));
      else im.setColorAt(i, C.setRGB(t, t, t));
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.castShadow = false;
    im.receiveShadow = true;
    im.name = `grove-${name}-${leaf ? 'leaves' : 'wood'}-${k}`;
    im.computeBoundingSphere();
    parent.add(im);
  });
}

function addAt(parent: THREE.Group, o: THREE.Object3D | null, x: number, y: number, z: number, yaw: number, sx = 1, sy = 1, sz = 1): void {
  if (!o) return;
  const w = o.clone(true);
  w.position.set(x, y, z);
  w.rotation.y = yaw;
  w.scale.multiply(new THREE.Vector3(sx, sy, sz));
  parent.add(w);
}

/** Soft round glow used by the warm village and coastal lights that switch on at night. */
function nightGlowTexture(): THREE.CanvasTexture {
  const S = 64;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const g = cv.getContext('2d')!;
  const grad = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.18, 'rgba(255,244,214,0.95)');
  grad.addColorStop(0.46, 'rgba(255,214,150,0.42)');
  grad.addColorStop(1, 'rgba(255,190,110,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Warm/cool lights along the night horizon (distant towns, windows, city ring). Hidden in daylight. */
function addNightLights(group: THREE.Group, rnd: () => number, surface: SurfaceName): void {
  const lights = new THREE.Group();
  lights.name = 'night-horizon-lights';
  lights.visible = false;
  const tex = nightGlowTexture();
  const mats = [0xffd8a0, 0xffb766, 0xd7e6ff].map(
    (color) => new THREE.SpriteMaterial({ map: tex, color, transparent: true, opacity: 0.92, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false }),
  );
  const add = (x: number, y: number, z: number, size: number, kind = 0): void => {
    const s = new THREE.Sprite(mats[kind % mats.length]!);
    s.position.set(x, y, z);
    s.scale.set(size, size, 1);
    s.renderOrder = 1;
    lights.add(s);
  };
  const rad = Math.PI / 180;
  if (surface === 'clay') {
    // Distant harbour lights on the far headlands and boats (seen just above the far stand from the court): tiny
    // warm points low on the horizon line, never the old tall floating lights on the removed horizon wall. Plus the
    // mainland town on the west side.
    const bays = [-52, -36, -22, -8, 6].map((d) => d * rad);
    for (let i = 0; i < 22; i++) {
      const a = bays[i % bays.length]! + (rnd() - 0.5) * 0.12;
      const r = 520 + rnd() * 60;
      const h = 0.8 + rnd() * 2.2;
      add(Math.cos(a) * r, SEA.level + h, Math.sin(a) * r, 2.0 + rnd() * 1.6, rnd() < 0.75 ? 0 : 2);
    }
    for (let i = 0; i < 26; i++) {
      const a = (138 + rnd() * 84) * rad;
      const r = 102 + rnd() * 112;
      add(Math.cos(a) * r, 2 + rnd() * 7, Math.sin(a) * r, 1.8 + rnd() * 2.2, rnd() < 0.6 ? 1 : 0);
    }
  }
  if (surface === 'grass') {
    // Warm cottage and church windows round the village, plus a few far farm lights on the parkland edge.
    VILLAGE_HOUSES.forEach((h, i) => {
      if (i % 2 === 1) return;
      for (let k = 0; k < 2; k++) {
        const lx = (rnd() - 0.5) * h.w * 0.66;
        const lz = h.d / 2 + 0.15;
        const x = h.x + Math.cos(h.yaw) * lx + Math.sin(h.yaw) * lz;
        const z = h.z - Math.sin(h.yaw) * lx + Math.cos(h.yaw) * lz;
        add(x, h.storeys === 2 ? 4.5 : 2.2, z, 1.5 + rnd() * 1.1, k === 0 ? 0 : 1);
      }
    });
    add(VILLAGE_CHURCH.x, 7.5, VILLAGE_CHURCH.z, 2.4, 0);
    for (let i = 0; i < 16; i++) {
      const a = rnd() * Math.PI * 2;
      const r = 165 + rnd() * 130;
      add(Math.cos(a) * r, 1.6 + rnd() * 2.4, Math.sin(a) * r, 2.6 + rnd() * 2.2, rnd() < 0.7 ? 0 : 1);
    }
  }
  if (surface === 'hard') {
    // Warm and cool window glints along the city ring beyond the oval bowl; the city model already has lit panes.
    for (let i = 0; i < 46; i++) {
      const a = -1.75 + (i / 45) * 3.5 + (rnd() - 0.5) * 0.08;
      const r = 108 + rnd() * 30;
      add(Math.cos(a) * r, 7 + rnd() * 38, Math.sin(a) * r, 2.6 + rnd() * 3.8, rnd() < 0.68 ? 0 : 2);
    }
  }
  if (lights.children.length > 0) group.add(lights);
}

/** Apply the sky mood to the background: clay sea colours, night windows/lights, club-house windows. */
export function setBackdropMood(scene: THREE.Scene, mood: SeaMood): void {
  const back = scene.getObjectByName('backdrop');
  if (back) {
    const sea = back.getObjectByName('sea');
    if (sea) setSeaMood(sea, mood);
    const lights = back.getObjectByName('night-horizon-lights');
    if (lights) lights.visible = mood === 'night';
  }
  scene.traverse((o) => {
    if (o.name !== 'club-house-glass') return;
    const mat = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    if (mat && mat.emissive) {
      mat.emissive.setHex(mood === 'night' ? 0xffb55e : 0x000000);
      mat.emissiveIntensity = mood === 'night' ? 1.25 : 0;
    }
  });
}

export async function dressBackdrop(scene: THREE.Scene, base: string, surface: SurfaceName, sky: Promise<boolean> = Promise.resolve(false)): Promise<void> {
  // With the HDRI sky (sky.ts) the photo is the sky: the painted dome, the sun/moon discs and the soft cloud
  // sprites are only the offline fallback.
  const hasSky = await sky;
  const loader = gltfLoader();
  const load = (file: string) => loader.loadAsync(`${base}models/backdrop/${file}`).catch(() => null);
  const group = new THREE.Group();
  group.name = 'backdrop';
  const rnd = seeded(surface === 'clay' ? 4411 : surface === 'grass' ? 5522 : 6633);
  addNightLights(group, rnd, surface);

  if (surface === 'hard') {
    // Evening at the Grande catino: dusk sky with a warm horizon, dark ground and a ring of lit city blocks.
    const [city] = await Promise.all([load('city-night.glb')]);
    if (!hasSky) {
      scene.fog = new THREE.Fog(0x27395e, 80, 230);
      scene.background = new THREE.Color(0x27395e);
      group.add(skyDome(0x0b1634, 0x2c406e, 0xe0986a));
    }
    group.add(groundDisc(0x1e3a32, 420, -0.15));
    // Footprint of the city block model at 50 m height: the scale keeps every block inside 44 m,
    // so the ring (r 104..136 m) stays clear of the bowl (back wall ~35 m) and of the replay orbit (r 86 m, Tappa 12).
    const probe = boxOf(hazeCopy(city, 50, 0x7c90bc, 1, true) ?? new THREE.Group()).size;
    const dim = Math.max(probe.x, probe.z);
    for (let i = 0; i < 14; i++) {
      const a = -1.8 + (i / 13) * 3.6 + (rnd() - 0.5) * 0.1; // far half and both long sides
      const r = 104 + rnd() * 32;
      const h = 38 + rnd() * 28;
      const s = Math.min(0.9, 44 / (dim * (h / 50)));
      addAt(group, hazeCopy(city, h, 0x7c90bc, 1, true), Math.cos(a) * r, 0, Math.sin(a) * r, a + Math.PI / 2 + (rnd() - 0.5) * 0.3, s, 1, s);
    }
    // Tappa 12: four real Poly Haven trees (the light scans, 35-53k triangles each) frame the club house forecourt,
    // standing in the dusk with subdued, less green photo colours (floodlights on, environment 0.16).
    const nat = (f: string) => loader.loadAsync(`${base}models/nature/${f}`).catch(() => null);
    const [olive, t01] = await Promise.all([nat('olive-tree-lo.glb'), nat('tree-01-lo.glb')]);
    const dusk = { lift: 0.92, tint: [0.95, 1.0, 0.86] as [number, number, number] };
    grove(group, olive, 'olive', [
      { x: 58.5, z: -42.3, h: 7.4, yaw: 0.6 },
      { x: 62.5, z: -8.5, h: 7.0, yaw: 2.1 },
    ], 1.15, dusk);
    grove(group, t01, 'tree01', [
      { x: 67.5, z: -42.5, h: 8.0, yaw: 3.4 },
      { x: 70.5, z: -8.0, h: 8.4, yaw: 4.8 },
    ], 1.0, dusk);
  } else if (surface === 'clay') {
    // Circolo dei Pini (Tappa 5, owner's photos 01-02): the club sits on a green terrace above the sea. The sea
    // (sea.ts) wraps the terrace for 360 degrees, with white sailing boats and far hazy headlands; behind the near
    // stand the land goes on to the mainland with low hazy hills, a small coastal town and trees on the land apron.
    // No pointed mountains, no fake village right behind the bowl; then the HDRI sky (late afternoon).
    const [hills, tree, village] = await Promise.all([load('hills.glb'), load('tree.glb'), load('village.glb')]);
    if (!hasSky) {
      scene.fog = new THREE.Fog(0xe6c9a2, 60, 220);
      scene.background = new THREE.Color(0xe6c9a2);
      group.add(skyDome(0x6f8fbe, 0xc9b08e, 0xf1d3a8));
      group.add(disc(0xfff0cc, 15, [322, 132, 168]));
    }
    addSea(group);
    const rad = Math.PI / 180;
    // Mainland west (behind the near stand): low hazy hills, a small coastal town and a belt of trees, all on the
    // land apron (azimuth 138..222 degrees; left and right of it the coast is open sea).
    for (let i = 0; i < 9; i++) {
      const a = (140 + (i / 8) * 80) * rad;
      const r = 190 + rnd() * 90;
      addAt(group, hazeCopy(hills, 15 + rnd() * 8, 0xa9ad7c, 0.97), Math.cos(a) * r, -2, Math.sin(a) * r, a + Math.PI, 1.2 + rnd() * 0.4, 1, 1.2 + rnd() * 0.4);
    }
    for (let i = 0; i < 16; i++) {
      const a = (138 + (i / 15) * 84) * rad;
      const r = 95 + rnd() * 45;
      addAt(group, hazeCopy(tree, 9 + rnd() * 4, 0x5c7854), Math.cos(a) * r, -0.2, Math.sin(a) * r, rnd() * 6);
    }
    addAt(group, hazeCopy(village, 9, 0xf3e3c8), -92, 0, 46, 0.6);
    addAt(group, hazeCopy(village, 8, 0xefdfc4), -104, 0, -40, 2.2);
    if (!hasSky) softClouds(group, rnd, 9, 0xfff0dc, 0.85, 78, 118, 200, 270, 95, 160);
  } else if (surface === 'grass') {
    // Club del giardino, sunny day (Tappa 8, 29/12): no white low-poly trees, no pointed mountains, no fake villages.
    // Real photo-scanned Poly Haven trees (the light GLBs, CC0) stand behind the club house and the hedges in their
    // natural colours; the lawn is the photographed grass of nature.ts.
    // Tappa 11: the two flat haze rings of the old low-poly hill model (jagged pale cut-outs in front of the brown HDRI
    // ground when the replay camera looked down from above) are gone. One continuous parkland terrain (parkland.ts) now
    // runs flat under the village and rises to soft rolling hills all round the horizon, hiding the HDRI ground; round the
    // club stands a little British village (village.ts: photo-textured cottages, a church with spire, lanes).
    const nat = (f: string) => loader.loadAsync(`${base}models/nature/${f}`).catch(() => null);
    const [t01, t03, olive, firA, firB] = await Promise.all([
      nat('tree-01-lo.glb'),
      nat('tree-03-lo.glb'),
      nat('olive-tree-lo.glb'),
      nat('fir-tree-a-lo.glb'),
      nat('fir-tree-b-lo.glb'),
    ]);
    if (!hasSky) {
      scene.fog = new THREE.Fog(0xb4cde6, 75, 560);
      scene.background = new THREE.Color(0xb4cde6);
      group.add(skyDome(0x2f6fc4, 0x7db4e8, 0xc4dcf2));
    }
    await Promise.all([addParkland(group, base), addVillage(group, base)]);
    // Real garden trees: a belt right behind the club house, the hedges and the stands (ellipse rx x rz), plus a
    // sparser outer belt for depth and one tree in the front garden of every other cottage. Two windows stay clear:
    // the near camera axis (pi rad about +x, the Lontana / TV sight line) and the near-left corner (3.4..4.35 rad)
    // where the replay orbit camera flies.
    const spots: Record<'t01' | 't03' | 'olive' | 'firA' | 'firB', GroveSpot[]> = { t01: [], t03: [], olive: [], firA: [], firB: [] };
    const plant = (rx: number, rz: number, count: number, hMin: number, hMax: number, start: number) => {
      for (let i = 0; i < count; i++) {
        const a = start + (i / count) * Math.PI * 2 + (rnd() - 0.5) * 0.14;
        const an = ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        if ((an > 2.8 && an < 3.48) || (an > 3.4 && an < 4.35)) continue;
        const rj = 1 + (rnd() - 0.5) * 0.1;
        const x = Math.cos(a) * rx * rj;
        const z = Math.sin(a) * rz * rj;
        if (nearVillage(x, z, 1.5)) continue; // keep clear of houses, church, lanes and the driveway
        const h = hMin + rnd() * (hMax - hMin);
        const pick = rnd();
        const kind = pick < 0.34 ? 't01' : pick < 0.62 ? 't03' : pick < 0.82 ? 'olive' : pick < 0.88 ? 'firA' : 'firB';
        const tall = kind === 'firA' || kind === 'firB' ? 1.3 : kind === 'olive' ? 0.8 : 1;
        spots[kind].push({ x, z, h: h * tall, yaw: rnd() * Math.PI * 2 });
      }
    };
    plant(43, 38, 28, 5.6, 8.6, 0.2);
    plant(56, 50, 14, 4.8, 7.2, 0.1);
    // A few lone field trees out in the parkland (175-285 m). Tappa 12: three olive trees only (the lightest scan,
    // 35k triangles: eight mixed trees cost 352k and read as tiny specks from the stands); the frame budget went to
    // the 55 fps of the high tier.
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.55 + (rnd() - 0.5) * 0.3;
      const r = 175 + rnd() * 110;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (nearVillage(x, z, 2.5)) continue;
      spots.olive.push({ x, z, h: 6.6 + rnd() * 2.2, yaw: rnd() * Math.PI * 2 });
    }
    // A garden tree in front of every fifteenth cottage (three trees: olive or tree-01) and one in the churchyard.
    // Tappa 12: was every fifth cottage (nine trees, 387k triangles).
    VILLAGE_HOUSES.forEach((h, i) => {
      if (i % 15 !== 0) return;
      const lx = (i % 10 === 0 ? 1 : -1) * (h.w / 2 + 2.6);
      const lz = h.d / 2 + 3.6;
      const x = h.x + Math.cos(h.yaw) * lx + Math.sin(h.yaw) * lz;
      const z = h.z - Math.sin(h.yaw) * lx + Math.cos(h.yaw) * lz;
      spots[i % 2 === 0 ? 'olive' : 't01'].push({ x, z, h: 4.8 + rnd() * 1.8, yaw: rnd() * Math.PI * 2 });
    });
    spots.olive.push({ x: 84, z: 12, h: 6.8, yaw: 1.2 });
    grove(group, t01, 'tree01', spots.t01, 1.0);
    grove(group, t03, 'tree03', spots.t03, 1.12);
    grove(group, olive, 'olive', spots.olive, 1.2);
    grove(group, firA, 'firA', spots.firA, 0.62);
    grove(group, firB, 'firB', spots.firB, 0.62);
    if (!hasSky) softClouds(group, rnd, 11, 0xffffff, 0.95, 82, 130, 195, 280, 95, 170);
  } else {
    // Indoor, night: dark blue sky with a moon and a ring of lit city buildings seen through the hall's
    // glazed near wall. Tappa 13: the ring moved out to 88..112 m (was 54..66: the towers loomed right behind
    // the glass and read as blurry walls) and the footprints are capped at 30 m, so the windows show a skyline.
    const [city] = await Promise.all([load('city-night.glb')]);
    if (!hasSky) {
      scene.fog = new THREE.Fog(0x0a0f1c, 55, 220);
      scene.background = new THREE.Color(0x080c16);
      group.add(skyDome(0x04060d, 0x0a1226, 0x1c2848));
      group.add(disc(0xe8eefc, 9, [-180, 150, -210]));
    }
    group.add(groundDisc(0x0c1220, 320, -0.05));
    const probe = boxOf(hazeCopy(city, 50, 0xd8dcf0, 1, true) ?? new THREE.Group()).size;
    const dim = Math.max(probe.x, probe.z, 1);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + 0.2;
      const r = 88 + rnd() * 24;
      const h = 32 + rnd() * 26;
      const s = Math.min(0.62, 30 / (dim * (h / 50))); // footprint at most 30 m wide
      addAt(group, hazeCopy(city, h, 0xd8dcf0, 1, true), Math.cos(a) * r, 0, Math.sin(a) * r, a + Math.PI / 2 + (rnd() - 0.5) * 0.5, s, 1, s);
    }
  }
  scene.add(group);
}
