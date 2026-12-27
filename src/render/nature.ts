// Photographed clay and grass grounds, built only from free CC0 GLB assets (Poly Haven, Meshy, see assets/CREDITS.md):
// - ground-clay.glb: orange-red clay court photo mixed from three CC0 photos by tools/build_clay.py (Poly Haven
//   "Red Sand" + "Red Mud Stones", Meshy "Red Clay Soil") with normal and roughness maps, tiled every 2.6 m;
//   26/12: the old GLB carried a 16x texture transform from gltfpack, so the photo tiled every 15 cm and the court
//   read as flat hard court; the repeat is reset to one per tile and a second, 4x wider sample adds soft dry/damp
//   patches (clayPatches);
// - ground-lawn.glb / ground-worn.glb: real lawn photo texture and a worn mossy lawn for the outer ground;
// - grass-tufts.glb: four crossed-card grass tufts cut from "Grass Medium 01" (1.1 million blades photo atlas),
//   scattered by the thousand on the court and around it so the lawn is never a flat green plane;
// - drawMarkings() from court.ts adds mowing stripes on grass and the worn lines; nothing is painted on the clay
//   (streaks and smears come only from play: bounce and skid marks in effects.ts).
// Small 3D clay crumbs (flat-shaded clods) add a little relief near the camera.
import * as THREE from 'three';
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { gltfLoader } from './gltf.ts';
import { COURT, courtWorld } from '../config.ts';
import type { SurfaceName } from '../sim/ball.ts';
import { drawMarkings } from './court.ts';

export type NatureView = {
  dispose(): void;
  setTufts(on: boolean): void;
  setWear(w: number): void; // clay wear 0..1 over the match: 0 = freshly dragged, 1 = fully worn (no-op on other surfaces)
};

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Court half sizes (physical coordinates).
const HALF_L = COURT.length / 2;
const HALF_D = COURT.doublesWidth / 2;
const HALF_S = COURT.singlesWidth / 2;

/** Load a ground GLB and return its PBR material (base colour + normal + roughness photo maps, tiling). */
async function loadGround(loader: GLTFLoader, base: string, file: string): Promise<THREE.MeshStandardMaterial | null> {
  const gltf = await loader.loadAsync(`${base}models/nature/${file}`).catch(() => null);
  if (!gltf) return null;
  let found: THREE.MeshStandardMaterial | null = null;
  gltf.scene.traverse((n) => {
    const m = n as THREE.Mesh;
    if (!found && m.isMesh && (m.material as THREE.MeshStandardMaterial).isMeshStandardMaterial) found = m.material as THREE.MeshStandardMaterial;
  });
  if (!found) return null;
  const mat = (found as THREE.MeshStandardMaterial).clone();
  for (const t of [mat.map, mat.normalMap, mat.roughnessMap, mat.metalnessMap]) {
    if (t) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  }
  if (mat.map) mat.map.anisotropy = 8;
  mat.metalness = 0;
  mat.roughness = 1;
  mat.side = THREE.FrontSide;
  mat.transparent = false;
  return mat;
}

/** Hide the drawn placeholder floor and ground (court.ts) when a photographed ground takes over. */
function hideDrawnGround(court: THREE.Group): void {
  court.traverse((o) => {
    if (o.userData.groundLayer) o.visible = false;
  });
}

/**
 * A ground plane centered on the origin whose UVs are world metres / tile size, so every plane (outer ground,
 * surround, court) tiles the same photo continuously, whatever its size.
 */
function addPlane(court: THREE.Group, added: THREE.Mesh[], w: number, d: number, tile: number, y: number, mat: THREE.Material, uvShift = 0): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(w, d);
  const pos = geo.attributes.position!;
  const uv = geo.attributes.uv!;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / tile + uvShift, pos.getY(i) / tile + uvShift * 0.7);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  mesh.receiveShadow = true;
  court.add(mesh);
  added.push(mesh);
  return mesh;
}

/** Transparent marking layer (stripes / rake streaks, worn patches, white lines) over the photo ground. */
function addMarkings(court: THREE.Group, added: THREE.Mesh[], surface: 'clay' | 'grass'): THREE.Mesh {
  const { w: WORLD_W, d: WORLD_D } = courtWorld(surface); // A6: same court world as court.ts
  const tex = new THREE.CanvasTexture(drawMarkings(surface));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    roughness: 0.95,
    metalness: 0,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(WORLD_W, WORLD_D), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = surface === 'clay' ? 0.016 : 0.012;
  mesh.renderOrder = 2;
  court.add(mesh);
  added.push(mesh);
  return mesh;
}

// Linear mean luminance of the clay photo (printed by tools/build_clay.py): reference for the large-patch shading.
const CLAY_MEAN = 0.1944;
// Freshly dragged court (owner's review 26/12: at the start it must look much more even, no dark blotches): at wear 0
// the photo's local contrast is pulled toward the mean tone, the relief and the occlusion are damped and the roughness
// variation is evened out; all of it comes back as the wear grows, so wear 1 is the full photo look of before.
const CLAY_FLAT = { contrast: 0.72, normal: 0.65, ao: 0.75, rough: 0.6 };
// Owner's review 26/12 sera: the 2.6 m tile repeated on a straight grid and the same clods showed up at the same spots.
// The albedo blends the photo twice: the plain tile plus a copy rotated 62° and enlarged 1.33x, so the two lattices
// never line up. Values already in GLSL form (cos, sin of 62°, scale, offsets, weight of the second copy).
const CLAY_LAYERS = { c: 0.4695, s: 0.8829, scale: 1.33, ox: 0.37, oy: 0.71, mix: 0.5 };

/**
 * Large, soft dry/damp patches on the clay (owner's review 26/12: the court must not look flat like a hard court and
 * must not repeat its tile): the same clay photo is sampled a second time about four times wider (≈ 11 m) and its
 * brightness gently modulates the surface. No painted streaks, no hard edges.
 * Wear (owner's request 26/12): the swept court starts freshly dragged — contrast, relief, occlusion and roughness
 * flattened, slightly brighter, faint mat lanes along the court — and gains the photo look back as the match goes on
 * (setWear 0..1, driven by the points played). The surround has no lanes and no flattening.
 */
function clayPatches(mat: THREE.MeshStandardMaterial, mix: number, rake: number): { setWear(w: number): void } {
  const uniforms = { uClayMean: { value: CLAY_MEAN }, uClayMix: { value: 0 }, uClayFresh: { value: 1 } };
  const baseNS = mat.normalScale ? mat.normalScale.clone() : new THREE.Vector2(1, 1);
  const baseAO = mat.aoMapIntensity;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uClayMean;\nuniform float uClayMix;\nuniform float uClayFresh;\nfloat clayFresh;')
      .replace(
        '#include <map_fragment>',
        `{
          clayFresh = ${rake.toFixed(2)} * uClayFresh;
          // Same clay photo twice: the plain tile plus a rotated, slightly larger copy, so the 2.6 m repeat breaks up
          // and the same clods no longer sit at the same spots.
          vec4 clayA = texture2D(map, vMapUv);
          vec2 clayUvB = mat2(${CLAY_LAYERS.c.toFixed(4)}, ${CLAY_LAYERS.s.toFixed(4)}, ${(-CLAY_LAYERS.s).toFixed(4)}, ${CLAY_LAYERS.c.toFixed(4)}) * vMapUv * ${CLAY_LAYERS.scale.toFixed(2)} + vec2(${CLAY_LAYERS.ox.toFixed(2)}, ${CLAY_LAYERS.oy.toFixed(2)});
          vec4 clayB = texture2D(map, clayUvB);
          diffuseColor *= mix(clayA, clayB, ${CLAY_LAYERS.mix.toFixed(2)});
          // Freshly dragged court: pull the photo's local tone toward the mean, so cracks, dark clods and pale stones
          // almost disappear and the swept court reads flat and even (the hue variation stays). Fades out with wear.
          float lumTex = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
          diffuseColor.rgb *= pow(clamp(uClayMean / max(lumTex, 0.02), 0.3, 3.2), ${CLAY_FLAT.contrast.toFixed(2)} * clayFresh);
          vec3 big = texture2D(map, vMapUv * 0.23 + vec2(0.41, 0.63)).rgb;
          float lum = dot(big, vec3(0.2126, 0.7152, 0.0722));
          diffuseColor.rgb *= 1.0 + uClayMix * clamp(lum / uClayMean - 1.0, -0.55, 0.55);
          // Fresh court (wear 0): lanes left by the drag mat along the court (0.45 m, 0.15 m and 0.06 m apart),
          // on the swept area only. 26/12 sera: stronger and kept further away, so the TV Alta camera reads them
          // (they were almost invisible from the stands). The fine lanes fade first (no moire far away); all of
          // them go away as the wear grows and the patches above take over.
          float dist = length(vViewPosition);
          float phase = 0.9 * sin(vMapUv.x * 5.1) + 0.4 * sin(vMapUv.x * 13.7);
          float lanesBroad = sin(vMapUv.y * 36.3 + phase);
          float lanesMid = sin(vMapUv.y * 108.9 + 1.7 * phase);
          float lanesFine = sin(vMapUv.y * 272.3 + 1.3 * sin(vMapUv.x * 9.3));
          diffuseColor.rgb *= 1.0 + clayFresh * (0.020
            + 0.075 * lanesBroad * (1.0 - smoothstep(16.0, 58.0, dist))
            + 0.042 * lanesMid * (1.0 - smoothstep(10.0, 32.0, dist))
            + 0.026 * lanesFine * (1.0 - smoothstep(6.0, 15.0, dist)));
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.9, ${CLAY_FLAT.rough.toFixed(2)} * clayFresh);`,
      );
  };
  mat.customProgramCacheKey = () => `clay-patches-${rake.toFixed(2)}`;
  mat.needsUpdate = true;
  return {
    setWear(w: number) {
      const t = Math.min(1, Math.max(0, w));
      const fresh = 1 - t;
      uniforms.uClayMix.value = mix * t;
      uniforms.uClayFresh.value = fresh;
      if (rake > 0) {
        const ns = 1 - CLAY_FLAT.normal * fresh; // flat relief at the start, full photo relief once the court is worn
        if (mat.normalScale) mat.normalScale.set(baseNS.x * ns, baseNS.y * ns);
        mat.aoMapIntensity = baseAO * (1 - CLAY_FLAT.ao * fresh);
      }
    },
  };
}

async function dressClay(court: THREE.Group, base: string): Promise<NatureView> {
  const { w: WORLD_W, d: WORLD_D } = courtWorld('clay'); // A6: run-off of the Arena antica
  const loader = gltfLoader();
  const clay = await loadGround(loader, base, 'ground-clay.glb');
  if (!clay) return { dispose() {}, setTufts() {}, setWear() {} };
  hideDrawnGround(court);
  const added: THREE.Mesh[] = [];
  const disposed: (THREE.Material | THREE.BufferGeometry | THREE.Texture)[] = [clay];
  // 26/12 bug fix: the old GLB had a KHR_texture_transform scale 16 baked in by gltfpack, so the photo repeated
  // 16 times inside our world-metre UVs (a tile every 15 cm instead of 2.6 m) and the clay looked like a flat hard
  // court. Our planes carry their own UVs in metres: the photo must repeat once per tile.
  for (const t of [clay.map, clay.normalMap, clay.roughnessMap, clay.metalnessMap]) if (t) t.repeat.set(1, 1);

  // The mixed clay photo is already orange-red (mean 199, 87, 44 sRGB: Red Sand + Red Mud Stones + Red Clay Soil), so
  // the material colour now only sets the relative brightness: swept playing area brightest and cleanest, the
  // surround a little darker. Tuned on screen against photos 03-04 and 07-08.
  const swept = clay.clone();
  swept.color.setRGB(1.05, 1.0, 0.96);
  const surround = clay.clone();
  surround.color.setRGB(0.8, 0.76, 0.73);
  disposed.push(swept, surround);
  const wear = [clayPatches(swept, 0.85, 1), clayPatches(surround, 0.85, 0)]; // mat lanes on the swept court only
  const TILE = 2.6; // metres covered by one 2K tile of the mixed clay photo (sources are 3 m, 1.5 m and 0.8 m wide)
  // 29/12 (owner's photo): no clay dirt plain outside the club any more — the old 88 x 88 m square stuck out past the
  // stands as a red patch on the green. Beyond the run-off there is only the uniform green terrace of sea.ts (with the
  // pines, olives and garden on it) out to the cliff and the sea.
  addPlane(court, added, WORLD_W, WORLD_D, TILE, 0, surround);
  addPlane(court, added, COURT.length, COURT.doublesWidth, TILE, 0.006, swept, 0.31);
  addMarkings(court, added, 'clay');

  // ---- Loose clay crumbs: a few tiny flat-shaded clods near the edges and the surround (one instanced draw call).
  // 26/12: 560 crumbs over the court read as pebbles on a hard court from the game cameras; now 200 small ones,
  // almost all in the surround, coloured like the clay itself. ----
  const rnd = seeded(55119);
  const crumbGeo = new THREE.IcosahedronGeometry(0.5, 0);
  const crumbMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, flatShading: true });
  disposed.push(crumbGeo, crumbMat);
  const N = 200;
  const crumbs = new THREE.InstancedMesh(crumbGeo, crumbMat, N);
  const M = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const E = new THREE.Euler();
  const C = new THREE.Color();
  for (let i = 0; i < N; i++) {
    let x: number;
    let z: number;
    if (i % 8 === 0) {
      // on the playing area, denser near both baselines and along the sidelines
      const pick = rnd();
      if (pick < 0.45) {
        const side = rnd() < 0.5 ? 1 : -1;
        x = side * (HALF_L - 0.2 - rnd() * 2.6);
        z = (rnd() * 2 - 1) * (HALF_D - 0.1);
      } else if (pick < 0.8) {
        const side = rnd() < 0.5 ? 1 : -1;
        x = (rnd() * 2 - 1) * (HALF_L - 0.2);
        z = side * (HALF_S - 0.3 - rnd() * 1.6);
      } else {
        x = (rnd() * 2 - 1) * (HALF_L - 0.3);
        z = (rnd() * 2 - 1) * (HALF_D - 0.3);
      }
    } else {
      // in the surround
      const pick = rnd();
      if (pick < 0.6) {
        const side = rnd() < 0.5 ? 1 : -1;
        x = (rnd() * 2 - 1) * (WORLD_W / 2 - 0.2);
        z = side * (HALF_D + 0.15 + rnd() * (WORLD_D / 2 - HALF_D - 0.3));
      } else {
        const side = rnd() < 0.5 ? 1 : -1;
        x = side * (HALF_L + 0.15 + rnd() * (WORLD_W / 2 - HALF_L - 0.3));
        z = (rnd() * 2 - 1) * (WORLD_D / 2 - 0.2);
      }
    }
    const s = 0.012 + rnd() * 0.03;
    E.set(rnd() * 0.8, rnd() * Math.PI * 2, rnd() * 0.8);
    Q.setFromEuler(E);
    M.compose(new THREE.Vector3(x, 0.004 + rnd() * 0.012, z), Q, new THREE.Vector3(s, s * (0.45 + rnd() * 0.35), s * (0.7 + rnd() * 0.5)));
    crumbs.setMatrixAt(i, M);
    // Tiny crushed-clay clods: close to the clay colour, so they read as loose earth, not dark pebbles (26/12).
    const v = 0.8 + rnd() * 0.36;
    C.setRGB(0.72 * v, 0.31 * v * (0.9 + rnd() * 0.2), 0.17 * v * (0.85 + rnd() * 0.3));
    crumbs.setColorAt(i, C);
  }
  crumbs.instanceMatrix.needsUpdate = true;
  if (crumbs.instanceColor) crumbs.instanceColor.needsUpdate = true;
  crumbs.receiveShadow = true;
  crumbs.castShadow = false;
  crumbs.computeBoundingSphere();
  court.add(crumbs);

  const crumbsMesh = crumbs;
  return {
    dispose() {
      for (const m of added) court.remove(m);
      court.remove(crumbsMesh);
      crumbsMesh.dispose();
      for (const d of disposed) d.dispose();
    },
    setTufts() {},
    setWear(w: number) {
      for (const c of wear) c.setWear(w);
    },
  };
}

// Grass court wear (owner's request 26/12 sera, softened 27/12): the lawn starts lush and full; as the match goes on
// the grass at the baseline ends turns a paler yellow-green and thins out, with only a touch of bare earth in the
// strongest spots. Owner's review 27/12 with a real grass-court photo: the old wear (dark bare soil patches) was far
// too strong and made the venue ugly, so the look is now gentle — the baselines stay readable as slightly worn lawn.
// Owner's review 27/12 (same day): the lawn itself stays the old "Leafy Grass" photo with its old colours, more real
// and less saturated than the short-mown-photo trial (Grass005/Grass008, discarded). Much slower than clay and it
// never regrows during a match (GRASS_WEAR in config.ts); a new set does not reset it, only a new match starts from
// a lush lawn. The same photo is blended twice (plain tile + a copy rotated 58° and enlarged 1.27x), like the clay,
// so the 2 m tile repeat is broken up.
const GRASS_LAYERS = { c: 0.5299, s: 0.8480, scale: 1.27, ox: 0.19, oy: 0.43, mix: 0.45 };
const GRASS_LOOK = { dryR: 1.3, dryG: 1.1, dryB: 0.6, dryAdd: [0.045, 0.045, 0.015], soil: [0.22, 0.18, 0.11], earth: 0.22, rich: [0.94, 1.06, 0.94] };

/** GLSL for the wear mask at the baseline ends: p = metres from the court centre (along the court, across it). */
function grassWearGlsl(): string {
  return `
    float grassWearAt(vec2 p) {
      float dx = p.x - sign(p.x) * ${HALF_L.toFixed(3)}; // signed distance from the nearer baseline (negative = inside the court)
      float lz = abs(p.y);
      float along = dx > 0.0 ? exp(-dx * dx / 4.2) : exp(-dx * dx / 3.2); // about 1.8 m behind the line, 1.5 m in front
      float across = exp(-lz * lz / 6.5) + 0.15 * exp(-(lz - 2.8) * (lz - 2.8) / 1.6);
      float base = along * across;
      float mid = exp(-p.x * p.x / 12.25) * exp(-lz * lz / 2.0) * 0.3;
      float net = exp(-p.x * p.x / 0.81) * (1.0 - smoothstep(4.5, 6.2, lz)) * 0.2;
      float gn = 0.78 + 0.22 * sin(p.x * 2.9 + p.y * 1.9 + 0.7) * sin(p.x * 1.3 - p.y * 3.7);
      return clamp(uGrassWear * (base * 1.25 + mid + net) * gn, 0.0, 1.0);
    }`;
}

/** Lawn wear shader for the swept lawn plane (fragment) and the grass tufts (vertex: blades shrink where worn). */
function grassPatches(mat: THREE.MeshStandardMaterial, tile: number, wear: { value: number }): void {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uGrassWear = wear;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uGrassWear;\n${grassWearGlsl()}`)
      .replace(
        '#include <map_fragment>',
        `{
          // Same lawn photo twice (plain tile + rotated, slightly larger copy): the 2 m repeat breaks up.
          vec4 lawnA = texture2D(map, vMapUv);
          vec2 lawnUvB = mat2(${GRASS_LAYERS.c.toFixed(4)}, ${GRASS_LAYERS.s.toFixed(4)}, ${(-GRASS_LAYERS.s).toFixed(4)}, ${GRASS_LAYERS.c.toFixed(4)}) * vMapUv * ${GRASS_LAYERS.scale.toFixed(2)} + vec2(${GRASS_LAYERS.ox.toFixed(2)}, ${GRASS_LAYERS.oy.toFixed(2)});
          vec4 lawnB = texture2D(map, lawnUvB);
          diffuseColor *= mix(lawnA, lawnB, ${GRASS_LAYERS.mix.toFixed(2)});
          float wear = grassWearAt(vMapUv * ${tile.toFixed(2)});
          // Lush, rich lawn at the start (wear 0): deeper green that fades as the match goes on.
          diffuseColor.rgb *= mix(vec3(1.0), vec3(${GRASS_LOOK.rich.map((v) => v.toFixed(2)).join(', ')}), 1.0 - uGrassWear);
          // Worn grass, gently: thinner pale yellow-green blades first (the photo grain stays visible, so no flat
          // painted patch), then a touch of bare earth only where the wear is strongest.
          float lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
          vec3 dry = vec3(lum) * vec3(${GRASS_LOOK.dryR.toFixed(2)}, ${GRASS_LOOK.dryG.toFixed(2)}, ${GRASS_LOOK.dryB.toFixed(2)}) + vec3(${GRASS_LOOK.dryAdd.map((v) => v.toFixed(3)).join(', ')});
          diffuseColor.rgb = mix(diffuseColor.rgb, dry, smoothstep(0.08, 0.92, wear) * 0.85);
          float gn2 = 0.75 + 0.5 * sin(vMapUv.x * 9.0 + 1.3) * sin(vMapUv.y * 11.0 + 0.4);
          vec3 earth = vec3(${GRASS_LOOK.soil.map((v) => v.toFixed(2)).join(', ')}) * (0.65 + 0.55 * gn2) * (0.55 + 0.9 * lum);
          diffuseColor.rgb = mix(diffuseColor.rgb, earth, smoothstep(0.86, 1.0, wear) * ${GRASS_LOOK.earth.toFixed(2)});
        }`,
      );
  };
  mat.customProgramCacheKey = () => 'grass-patches';
  mat.needsUpdate = true;
}

/**
 * Big soft patches on the outer meadow (Tappa 8, 29/12): the lawn photo is read again about nine times wider (circa
 * 25 m per tile) and its brightness gently modulates the plain, so the far lawn shows sunlit and shaded grass from
 * the high cameras instead of one flat green sheet.
 */
function meadowPatches(mat: THREE.MeshStandardMaterial, scale: number): void {
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
      {
        vec3 lawnBig = texture2D(map, vMapUv * ${scale.toFixed(4)} + vec2(0.37, 0.61)).rgb;
        float lawnLum = dot(lawnBig, vec3(0.2126, 0.7152, 0.0722));
        diffuseColor.rgb *= 0.46 + 1.08 * clamp(lawnLum, 0.0, 1.0);
      }`,
    );
  };
  mat.customProgramCacheKey = () => 'lawn-meadow';
  mat.needsUpdate = true;
}

async function dressGrass(court: THREE.Group, base: string): Promise<NatureView> {
  const { w: WORLD_W, d: WORLD_D } = courtWorld('grass'); // A6: run-off of the Club del giardino
  const loader = gltfLoader();
  const [lawn, tuftsGltf] = await Promise.all([
    loadGround(loader, base, 'ground-lawn.glb'),
    loader.loadAsync(`${base}models/nature/grass-tufts.glb`).catch(() => null),
  ]);
  if (!lawn) return { dispose() {}, setTufts() {}, setWear() {} };
  hideDrawnGround(court);
  const added: THREE.Mesh[] = [];
  const disposed: (THREE.Material | THREE.BufferGeometry | THREE.Texture)[] = [lawn];
  // 26/12 sera bug fix: like the clay GLB, the lawn GLB carries a KHR_texture_transform scale 16 baked by gltfpack, so
  // the photo tiled every 12.5 cm (no visible grain) and the wear mask, read from the transformed UV, was scrambled.
  // Our planes carry their own UVs in metres: the photo must repeat once per 2 m tile.
  for (const t of [lawn.map, lawn.normalMap, lawn.roughnessMap, lawn.metalnessMap]) if (t) t.repeat.set(1, 1);

  // The leafy-grass photo is a sunny yellow-green lawn: push it toward the rich mown green of a grass court.
  const field = lawn.clone();
  field.color.setRGB(0.17, 0.6, 0.23); // 26/12 sera: deeper, richer lawn (was pale yellow-green); 27/12: kept (owner prefers it)
  const outer = lawn.clone();
  outer.color.setRGB(0.2, 0.5, 0.24); // 29/12 (Tappa 8): the photographed lawn, a little less dark than the court itself
  disposed.push(field, outer);
  const TILE = 2.0; // metres covered by one 2K tile of lawn photo
  const grassWear = { value: 0 }; // surface wear 0..1: drives the lawn colour and the tufts (setWear)
  grassPatches(field, TILE, grassWear);
  meadowPatches(outer, TILE * 1.4 / 25); // one big reading every 25 m on the far plain
  // Outer ground: a huge textured plain (520 x 520 m) that runs past the fog limit, so the lawn melts into the
  // horizon haze and no rectangle edge is visible (the far scenery sits on it).
  addPlane(court, added, 520, 520, TILE * 1.4, -0.02, outer);
  addPlane(court, added, WORLD_W, WORLD_D, TILE, 0, field);
  addMarkings(court, added, 'grass');

  // ---- Real grass tufts (crossed alpha cards cut from Poly Haven "Grass Medium 01"), instanced by the thousand. ----
  const rnd = seeded(77003);
  const inst: THREE.InstancedMesh[] = [];
  if (tuftsGltf) {
    const parts: { key: string; geo: THREE.BufferGeometry }[] = [];
    let mat: THREE.MeshStandardMaterial | null = null;
    tuftsGltf.scene.traverse((n) => {
      const m = n as THREE.Mesh;
      if (!m.isMesh) return;
      const src = m.material as THREE.MeshStandardMaterial;
      if (!mat) {
        mat = src.clone();
        mat.transparent = false;
        mat.alphaTest = 0.36;
        mat.depthWrite = true;
        mat.side = THREE.FrontSide; // every card has both windings with the up normal, so all faces are lit
        mat.roughness = 0.95;
        mat.metalness = 0;
        mat.normalMap = null;
        mat.roughnessMap = null;
        mat.metalnessMap = null;
        if (mat.map) mat.map.anisotropy = 4;
        // Worn baselines: the blades shrink and thin out as the grass wears (the lawn plane below turns dry/soil).
        mat.onBeforeCompile = (shader) => {
          shader.uniforms.uGrassWear = grassWear;
          shader.vertexShader = shader.vertexShader
            .replace('#include <common>', `#include <common>\nuniform float uGrassWear;\n${grassWearGlsl()}`)
            .replace(
              '#include <begin_vertex>',
              `#include <begin_vertex>
              {
                vec3 gp = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
                float gw = grassWearAt(vec2(gp.x, gp.z));
                transformed.y *= 1.0 - 0.85 * gw;
                transformed.x *= 1.0 - 0.35 * gw;
                transformed.z *= 1.0 - 0.35 * gw;
              }`,
            );
        };
        mat.customProgramCacheKey = () => 'grass-tufts-wear';
      }
      parts.push({ key: m.name || (n.parent?.name ?? ''), geo: m.geometry });
    });
    if (mat && parts.length > 0) {
      const tuftMat = mat as THREE.MeshStandardMaterial;
      disposed.push(tuftMat);
      // Lists of placements per card kind: a, b, c = tufts; d = tall long blades.
      type Spot = { x: number; z: number; yaw: number; w: number; h: number };
      const lists: Record<string, Spot[]> = { a: [], b: [], c: [], d: [] };
      const pickKind = (): 'a' | 'b' | 'c' => {
        const r = rnd();
        return r < 0.42 ? 'a' : r < 0.78 ? 'b' : 'c';
      };
      const ring = (): [number, number] => {
        if (rnd() < 0.6) {
          const side = rnd() < 0.5 ? 1 : -1;
          return [(rnd() * 2 - 1) * (WORLD_W / 2 - 0.05), side * (HALF_D + 0.12 + rnd() * (WORLD_D / 2 - HALF_D - 0.2))];
        }
        const side = rnd() < 0.5 ? 1 : -1;
        return [side * (HALF_L + 0.12 + rnd() * (WORLD_W / 2 - HALF_L - 0.2)), (rnd() * 2 - 1) * (WORLD_D / 2 - 0.05)];
      };
      // 1) Court: short fine mown blades all over (2-4 cm). 26/12 sera: full at the start (every tuft stands on a
      // lush lawn; the wear shader shrinks them at the baselines as the match goes on). Diet S4: fewer tufts
      // (each one costs 16 triangles), the photo lawn carries the rest of the green.
      for (let i = 0; i < 3000; i++) {
        const x = (rnd() * 2 - 1) * (HALF_L + 0.5);
        const z = (rnd() * 2 - 1) * (HALF_D + 0.5);
        const w = 0.055 + rnd() * 0.06;
        lists[pickKind()]!.push({ x, z, yaw: rnd() * Math.PI * 2, w, h: w * (0.32 + rnd() * 0.16) });
      }
      // 2) Along the lines (sidelines, baselines, service lines): slightly ragged edges where the mower leaves blades.
      for (let i = 0; i < 600; i++) {
        const pick = rnd();
        let x: number;
        let z: number;
        if (pick < 0.4) {
          const side = rnd() < 0.5 ? 1 : -1;
          x = (rnd() * 2 - 1) * (HALF_L + 0.3);
          z = side * (rnd() < 0.5 ? HALF_S : HALF_D) + (rnd() - 0.5) * 0.5;
        } else if (pick < 0.7) {
          const side = rnd() < 0.5 ? 1 : -1;
          x = side * HALF_L + (rnd() - 0.5) * 0.6;
          z = (rnd() * 2 - 1) * (HALF_D + 0.2);
        } else {
          x = (rnd() * 2 - 1) * COURT.serviceLine;
          z = (rnd() * 2 - 1) * (HALF_D + 0.15);
        }
        const w = 0.06 + rnd() * 0.06;
        lists[pickKind()]!.push({ x, z, yaw: rnd() * Math.PI * 2, w, h: w * (0.32 + rnd() * 0.16) });
      }
      // 3) Surround: fuller, slightly taller tufts.
      for (let i = 0; i < 1500; i++) {
        const [x, z] = ring();
        const w = 0.16 + rnd() * 0.18;
        lists[pickKind()]!.push({ x, z, yaw: rnd() * Math.PI * 2, w, h: w * (0.42 + rnd() * 0.24) });
      }
      // 4) Surround: tall long blades (rougher grass outside the court).
      for (let i = 0; i < 500; i++) {
        const [x, z] = ring();
        const w = 0.24 + rnd() * 0.22;
        lists.d!.push({ x, z, yaw: rnd() * Math.PI * 2, w, h: w * (0.6 + rnd() * 0.3) });
      }
      const M = new THREE.Matrix4();
      const Q = new THREE.Quaternion();
      const Y = new THREE.Vector3(0, 1, 0);
      const C = new THREE.Color();
      for (const part of parts) {
        const t = /-([abcd])$/.exec(part.key)?.[1] ?? (/tuft_?([abcd])$/i.exec(part.key)?.[1] ?? '').toLowerCase();
        const spots = lists[t];
        if (!spots || spots.length === 0) continue;
        const im = new THREE.InstancedMesh(part.geo, tuftMat, spots.length);
        spots.forEach((s, i) => {
          Q.setFromAxisAngle(Y, s.yaw);
          M.compose(new THREE.Vector3(s.x, 0.003 + rnd() * 0.004, s.z), Q, new THREE.Vector3(s.w, s.h, s.w));
          im.setMatrixAt(i, M);
          const v = 0.74 + rnd() * 0.26;
          C.setRGB(v * (0.86 + rnd() * 0.08), v * (0.97 + rnd() * 0.06), v * (0.7 + rnd() * 0.12));
          im.setColorAt(i, C);
        });
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.castShadow = false;
        im.receiveShadow = false;
        im.frustumCulled = true;
        im.computeBoundingSphere();
        court.add(im);
        inst.push(im);
      }
    }
  }

  return {
    dispose() {
      for (const m of added) court.remove(m);
      for (const im of inst) court.remove(im);
      for (const d of disposed) d.dispose();
    },
    setTufts(on: boolean) {
      for (const im of inst) im.visible = on;
    },
    setWear(w: number) {
      grassWear.value = Math.min(1, Math.max(0, w));
    },
  };
}

export async function dressNature(court: THREE.Group, base: string, surface: SurfaceName): Promise<NatureView> {
  if (surface === 'grass') return dressGrass(court, base);
  if (surface === 'clay') return dressClay(court, base);
  return { dispose() {}, setTufts() {}, setWear() {} };
}
