// Small waving flags (two-colour bands, not real flags) on poles along the top of the bowl; one InstancedMesh per
// colour cell, one atlas. V5 (CONTINUAZIONE.md §6): the vertex shader points every flag downwind with the shared
// wind field, waves it (amplitude and frequency from the speed) and lets it hang down along the pole when it is calm.
import * as THREE from 'three';
import { loop, type E } from './bowlPlan.ts';
import { box, type Pts } from './bowlSweep.ts';
import type { VenueSpec } from './venues/types.ts';
import { applyPropWind, flagWindGlsl } from './windProps.ts';

function hex(c: number): string {
  return `#${c.toString(16).padStart(6, '0')}`;
}

const FW = 1.7; // flag width (m)
const FH = 1.05; // flag height (m)

/** Flag grid: local origin on the pole top, x 0..FW along the cloth, y 0..-FH down; uv inside atlas cell `cell`. */
function flagGeometry(cell: number, cells: number): THREE.BufferGeometry {
  const nx = 10;
  const ny = 2;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= ny; j++) {
    for (let i = 0; i <= nx; i++) {
      const u = i / nx;
      const v = j / ny;
      pos.push(u * FW, -v * FH, 0);
      uv.push((cell + u) / cells, 1 - v);
    }
  }
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i;
      const b = a + 1;
      const c = a + nx + 1;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  // Generous bounds: the shader waves the cloth up to ~2 m away from the resting grid.
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(FW * 0.5, -FH * 0.5, 0), FW * 2.2 + FH);
  return geo;
}

export function addFlags(court: THREE.Group, spec: VenueSpec, backOff: number, yBase: number): void {
  const colors = spec.style.flags;
  if (colors.length === 0) return;
  const n = colors.length;
  const cv = document.createElement('canvas');
  cv.width = 64 * n;
  cv.height = 40;
  const g = cv.getContext('2d')!;
  for (let i = 0; i < n; i++) {
    g.fillStyle = hex(colors[i]!);
    g.fillRect(i * 64, 0, 64, 40);
    g.fillStyle = hex(colors[(i + 1) % n]!);
    g.fillRect(i * 64, 13, 64, 14);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const es = loop(spec.plan, backOff + 0.15);
  const spots: { x: number; z: number }[] = [];
  const screen = spec.landmarks.includes('screen');
  const push = (e: E, t: number) => {
    const x = e.ax + (e.bx - e.ax) * t;
    const z = e.az + (e.bz - e.az) * t;
    if (screen && spec.plan === 'oval' && x > 0 && Math.abs(z) < 7.0) return; // keep the big screen clear
    spots.push({ x, z });
  };
  if (spec.plan === 'oval') {
    // One pole every ~7.5 m on the tall arc only: none between the cameras and the court.
    let next = 4.5;
    for (const e of es) {
      if (e.side === 'near') {
        next = Math.max(next, e.at + e.len + 4.5);
        continue;
      }
      while (next < e.at + e.len) {
        push(e, (next - e.at) / e.len);
        next += 7.5;
      }
    }
  } else {
    for (const idx of [0, 2, 6]) {
      const e = es[idx]!;
      const count = Math.max(3, Math.round(e.len / 7));
      for (let i = 0; i < count; i++) push(e, (i + 0.5) / count);
    }
  }
  const poles: Pts = [];
  for (const s of spots) box(poles, 0.07, 4.0, 0.07, s.x, yBase + 2.0, s.z);
  // One shared material: the wind shader (applyPropWind) rotates, waves and droops every instance.
  const mat = new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.85 });
  applyPropWind(mat, 'flag', flagWindGlsl(FW, FH));
  const M = new THREE.Matrix4();
  for (let cell = 0; cell < n; cell++) {
    const mine = spots.filter((_, k) => k % n === cell);
    if (mine.length === 0) continue;
    const im = new THREE.InstancedMesh(flagGeometry(cell, n), mat, mine.length);
    mine.forEach((s, i) => im.setMatrixAt(i, M.makeTranslation(s.x, yBase + 3.7, s.z)));
    im.instanceMatrix.needsUpdate = true;
    im.castShadow = false;
    im.receiveShadow = true;
    im.name = 'bowl-flags';
    im.computeBoundingSphere();
    court.add(im);
  }
  addPoles(court, poles);
}

function addPoles(court: THREE.Group, pts: Pts): void {
  if (pts.length === 0) return;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xbfc8d0, roughness: 0.35, metalness: 0.75 }));
  m.name = 'bowl-flagpoles';
  court.add(m);
}
