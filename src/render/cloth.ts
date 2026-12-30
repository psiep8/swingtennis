// V2 (CONTINUAZIONE.md, Parte B §4, fase A): runtime cloth setup on the real character GLBs.
// At load it samples the base-colour texture, computes aCloth / aClothZone with the pure clothWeights, patches the
// skinned material after `#include <skinning_vertex>` and drives six CPU springs per character as uniforms.
import * as THREE from 'three';
import { clothWeights, clothDebugColor, type ClothBones, type Vec3 } from './clothWeights.ts';
import { createClothSprings, resetClothSprings, stepClothSprings, type ClothSpringsState, type ClothStepInput } from './clothSprings.ts';
import { CLOTH_CACHE_KEY, CLOTH_GLSL_DECL, clothVertexGlsl } from './clothShader.ts';
import { CLOTH } from '../config.ts';

export type ClothSetupOptions = { debug?: boolean };
export type ClothRig = {
  meshes: THREE.SkinnedMesh[];
  vertices: number;
  weighted: number;
  uniforms: {
    uClothSpring: { value: THREE.Vector3[] };
    uClothTime: { value: number };
    uClothWave: { value: number };
  };
  state: ClothSpringsState;
  update(inp: ClothStepInput): void;
  reset(): void;
};

type TexPixels = { w: number; h: number; data: Uint8ClampedArray };

const attr = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => (i: number, k: number): number =>
  k === 0 ? a.getX(i) : k === 1 ? a.getY(i) : k === 2 ? a.getZ(i) : a.getW(i);

/** Sample the base-colour texture (sRGB 0..255) at each vertex UV. GLB textures have flipY = false. */
function sampleColors(mesh: THREE.SkinnedMesh, texCache: Map<THREE.Texture, TexPixels | null>): Uint8Array {
  const geo = mesh.geometry;
  const uv = geo.attributes.uv;
  const count = geo.attributes.position!.count;
  const colors = new Uint8Array(count * 3);
  const mat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshStandardMaterial | undefined;
  const map = mat?.map ?? null;
  if (!uv || !map || !map.image) return colors;
  let tex = texCache.get(map);
  if (tex === undefined) {
    try {
      const img = map.image as { width: number; height: number };
      const cv = document.createElement('canvas');
      cv.width = img.width; cv.height = img.height;
      const ctx = cv.getContext('2d', { willReadFrequently: true });
      if (!ctx) tex = null;
      else {
        ctx.drawImage(map.image as CanvasImageSource, 0, 0);
        tex = { w: cv.width, h: cv.height, data: ctx.getImageData(0, 0, cv.width, cv.height).data };
      }
    } catch {
      tex = null;
    }
    texCache.set(map, tex ?? null);
  }
  if (!tex) return colors;
  map.updateMatrix();
  const u = new THREE.Vector2();
  for (let i = 0; i < count; i++) {
    u.x = uv.getX(i); u.y = uv.getY(i);
    map.transformUv(u);
    const tx = Math.max(0, Math.min(tex.w - 1, Math.floor(u.x * tex.w)));
    const ty = Math.max(0, Math.min(tex.h - 1, Math.floor((map.flipY ? 1 - u.y : u.y) * tex.h)));
    const o = (ty * tex.w + tx) * 4;
    colors[i * 3] = tex.data[o]!; colors[i * 3 + 1] = tex.data[o + 1]!; colors[i * 3 + 2] = tex.data[o + 2]!;
  }
  return colors;
}

function patchMaterial(mat: THREE.Material, uniforms: ClothRig['uniforms']): void {
  const prev = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey(); // read before replacing onBeforeCompile
  const decl = CLOTH_GLSL_DECL;
  const code = clothVertexGlsl();
  mat.onBeforeCompile = (shader, renderer) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${decl}`)
      .replace('#include <skinning_vertex>', `#include <skinning_vertex>\n${code}`);
    if (prev) prev.call(mat, shader, renderer);
  };
  mat.customProgramCacheKey = () => `${prevKey}|${CLOTH_CACHE_KEY}`;
  mat.needsUpdate = true;
}

/** Add cloth attributes, shader hook and debug colours to every skinned mesh of the character GLB. */
export function setupCloth(model: THREE.Object3D, opts: ClothSetupOptions = {}): ClothRig {
  const uniforms: ClothRig['uniforms'] = {
    uClothSpring: { value: Array.from({ length: CLOTH.zones.length }, () => new THREE.Vector3()) },
    uClothTime: { value: 0 },
    uClothWave: { value: 0 },
  };
  const state = createClothSprings();
  const meshes: THREE.SkinnedMesh[] = [];
  model.updateWorldMatrix(true, true);
  model.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh;
    if (mesh.isSkinnedMesh && mesh.geometry?.attributes?.skinIndex && mesh.geometry?.attributes?.skinWeight) meshes.push(mesh);
  });
  const rig: ClothRig = {
    meshes, vertices: 0, weighted: 0, uniforms, state,
    update(inp) {
      const dt = Number.isFinite(inp.dt) ? Math.max(0, Math.min(inp.dt, 0.1)) : 0;
      const wave = stepClothSprings(state, inp);
      uniforms.uClothTime.value += dt;
      uniforms.uClothWave.value = wave;
      for (let i = 0; i < CLOTH.zones.length; i++) {
        uniforms.uClothSpring.value[i]!.set(state.p[i * 2]!, 0, state.p[i * 2 + 1]!);
      }
    },
    reset() {
      resetClothSprings(state);
      uniforms.uClothTime.value = 0;
      uniforms.uClothWave.value = 0;
      for (const v of uniforms.uClothSpring.value) v.set(0, 0, 0);
    },
  };
  if (meshes.length === 0) return rig;

  // Rest vertices in model space (before the root facing rotation/scale): the weights use model axes.
  const modelInv = new THREE.Matrix4().copy(model.matrixWorld).invert();
  const tmp = new THREE.Vector3();
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  const rest = meshes.map((mesh) => {
    const count = mesh.geometry.attributes.position!.count;
    const world = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      mesh.getVertexPosition(i, tmp);
      tmp.applyMatrix4(mesh.matrixWorld).applyMatrix4(modelInv);
      world[i * 3] = tmp.x; world[i * 3 + 1] = tmp.y; world[i * 3 + 2] = tmp.z;
      minX = Math.min(minX, tmp.x); maxX = Math.max(maxX, tmp.x);
      minY = Math.min(minY, tmp.y); maxY = Math.max(maxY, tmp.y);
      minZ = Math.min(minZ, tmp.z); maxZ = Math.max(maxZ, tmp.z);
    }
    return { world, count };
  });
  const H = maxY - minY;
  if (!(H > 1e-9)) return rig;
  const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;

  // Rest bone landmarks in the same normalised model space.
  const mark = (name: string, fallback: Vec3): Vec3 => {
    const b = model.getObjectByName(name);
    if (!b) return fallback;
    b.getWorldPosition(tmp).applyMatrix4(modelInv);
    return { x: (tmp.x - cx) / H, y: (tmp.y - minY) / H, z: (tmp.z - cz) / H };
  };
  const zero: Vec3 = { x: 0, y: 0, z: 0 };
  const hips = mark('Hips', { x: 0, y: 0.5, z: 0 });
  const bones: ClothBones = {
    hips,
    spine02: mark('Spine02', hips), spine: mark('Spine', hips),
    armL: mark('LeftArm', hips), foreL: mark('LeftForeArm', hips), handL: mark('LeftHand', hips),
    armR: mark('RightArm', hips), foreR: mark('RightForeArm', hips), handR: mark('RightHand', hips),
    upLegL: mark('LeftUpLeg', hips), legL: mark('LeftLeg', hips), footL: mark('LeftFoot', zero),
    upLegR: mark('RightUpLeg', hips), legR: mark('RightLeg', hips), footR: mark('RightFoot', zero),
  };
  const debugMat = opts.debug
    ? new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide })
    : null;
  const patched = new Set<THREE.Material>();
  const texCache = new Map<THREE.Texture, TexPixels | null>();

  meshes.forEach((mesh, mi) => {
    const geo = mesh.geometry;
    const part = rest[mi]!;
    const { count } = part;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (part.world[i * 3]! - cx) / H;
      pos[i * 3 + 1] = (part.world[i * 3 + 1]! - minY) / H;
      pos[i * 3 + 2] = (part.world[i * 3 + 2]! - cz) / H;
    }
    const colors = sampleColors(mesh, texCache);
    const si = geo.attributes.skinIndex!, sw = geo.attributes.skinWeight!;
    const rs = attr(si), rw = attr(sw);
    const skinIndex = new Uint16Array(count * 4);
    const skinWeight = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      for (let k = 0; k < 4; k++) {
        skinIndex[i * 4 + k] = Math.round(rs(i, k));
        skinWeight[i * 4 + k] = rw(i, k);
      }
    }
    const boneNames = mesh.skeleton.bones.map((b) => b.name);
    const res = clothWeights({ pos, colors, skinIndex, skinWeight, boneNames, bones });
    const zones = new Float32Array(count);
    for (let i = 0; i < count; i++) if (res.cloth[i]! > 0.001) { zones[i] = res.zone[i]!; rig.weighted++; }
    geo.setAttribute('aCloth', new THREE.BufferAttribute(res.cloth, 1));
    geo.setAttribute('aClothZone', new THREE.BufferAttribute(zones, 1));
    geo.setAttribute('aClothPos', new THREE.BufferAttribute(pos, 3));
    rig.vertices += count;

    if (debugMat) {
      const cols = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        const c = clothDebugColor(res.cloth[i]!, res.zone[i]!);
        cols[i * 3] = c[0]; cols[i * 3 + 1] = c[1]; cols[i * 3 + 2] = c[2];
      }
      geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      mesh.material = debugMat;
      return;
    }
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (!m || patched.has(m)) continue;
      patched.add(m);
      patchMaterial(m, uniforms);
    }
  });
  return rig;
}
