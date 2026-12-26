// Mediterranean garden around the green club bowl of the Circolo dei Pini: Italian cypresses, fan palms and
// flowering oleanders (owner's reference terra/01-02). Everything here is ours, nothing is downloaded: the
// foliage lives in canvas-painted alpha cards with both faces drawn explicitly (no back-face darkness), the
// palms have a small curved trunk mesh and bent frond strips. One InstancedMesh per kind (crossed cards for
// cypresses and oleanders, trunks and crowns for palms): 4 draw calls in total, no shadows.
import * as THREE from 'three';

export type PlantKind = 'cypress' | 'palm' | 'oleander';
export type PlantSpot = { kind: PlantKind; x: number; z: number; h: number };
const cyp = (x: number, z: number, h: number): PlantSpot => ({ kind: 'cypress', x, z, h });
const palm = (x: number, z: number, h: number): PlantSpot => ({ kind: 'palm', x, z, h });
const olea = (x: number, z: number, h: number): PlantSpot => ({ kind: 'oleander', x, z, h });

/**
 * Every plant stands outside the club bowl (outer walls at x +29.55 / -26.15, z +-19.85): a belt behind the far
 * stand with a gap in the middle, rows behind both long side walls and the lower near stand, bushes further out.
 * No plant stands in the narrow sight corridor of the Lontana and TV alta cameras (near end, |z| < 7).
 */
export const PLANTS: PlantSpot[] = [
  // ---- Cypresses (tall, slim, dark) ----
  cyp(31.6, 8.2, 14.6), cyp(33.4, 12.2, 12.4), cyp(31.4, 16.2, 13.8), cyp(36.8, 9.6, 15.8),
  cyp(31.8, -8.4, 15.2), cyp(33.8, -12.0, 12.8), cyp(31.5, -16.4, 13.4), cyp(37.0, -9.4, 15.4),
  cyp(25.0, 21.6, 12.8), cyp(19.6, 22.0, 13.6), cyp(-7.0, 21.8, 12.4), cyp(-17.0, 22.2, 13.8), cyp(-22.6, 21.8, 11.6),
  cyp(25.5, -21.8, 13.0), cyp(20.0, -22.1, 12.2), cyp(-7.8, -21.9, 13.4), cyp(-16.8, -22.2, 12.0),
  cyp(-28.4, 8.4, 12.6), cyp(-29.0, -7.6, 13.6), cyp(-28.8, 17.6, 12.2),
  // ---- Fan palms ----
  palm(32.2, 6.9, 9.6), palm(32.4, -7.2, 9.0), palm(36.6, 15.8, 10.4), palm(36.0, -17.2, 9.6),
  palm(26.4, 22.2, 8.8), palm(1.6, 24.0, 9.2), palm(24.6, -22.8, 9.0), palm(-6.0, -24.0, 8.4),
  palm(-24.8, 22.8, 8.6), palm(-25.6, -22.6, 9.0),
  // ---- Oleanders: tall ones just behind the walls (pink heads over the parapets), lower bushes further out ----
  olea(30.9, 19.0, 6.0), olea(31.0, 6.9, 6.4), olea(31.0, -7.2, 6.5), olea(30.9, -18.4, 5.9), olea(31.4, 14.4, 5.6), olea(31.2, -13.8, 5.8),
  olea(22.4, 20.5, 5.8), olea(10.2, 20.4, 6.2), olea(-6.8, 20.5, 5.6), olea(-15.0, 20.4, 6.4), olea(-24.0, 20.6, 5.8),
  olea(22.6, -20.6, 6.0), olea(9.4, -20.5, 6.3), olea(-6.6, -20.5, 5.7), olea(-14.6, -20.6, 6.1), olea(-23.6, -20.8, 5.6),
  olea(-26.7, 14.0, 5.0), olea(-26.9, 3.0, 5.2), olea(-26.8, -8.4, 4.9), olea(-26.7, -16.2, 5.0),
  olea(32.6, 21.2, 2.8), olea(29.0, 23.2, 2.6), olea(34.2, -20.6, 2.9), olea(28.6, -23.0, 2.6),
  olea(-27.2, 21.6, 2.7), olea(-28.8, -20.6, 2.6), olea(23.0, 24.6, 2.9), olea(4.0, 25.6, 2.8), olea(-10.0, 25.2, 2.7),
  olea(17.0, -24.2, 2.8), olea(2.0, -25.2, 2.9), olea(-15.0, -24.6, 2.7), olea(-30.4, 12.6, 2.6), olea(-30.8, -12.0, 2.8),
  olea(37.4, 21.4, 3.0), olea(37.8, -20.8, 2.9),
];

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Interpolate a [t, value] profile table. */
function profile(table: [number, number][], t: number): number {
  if (t <= table[0]![0]) return table[0]![1];
  for (let i = 1; i < table.length; i++) {
    const [t1, v1] = table[i]!;
    if (t <= t1) {
      const [t0, v0] = table[i - 1]!;
      return lerp(v0, v1, (t - t0) / Math.max(1e-6, t1 - t0));
    }
  }
  return table[table.length - 1]![1];
}

function dab(g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, rot: number, fill: string): void {
  g.fillStyle = fill;
  g.beginPath();
  g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  g.fill();
}

/** Italian cypress: slim dark column of foliage, widest at 40% of its height, ragged edge, tiny trunk at the foot. */
function cypressTexture(rnd: () => number): THREE.CanvasTexture {
  const W = 256;
  const H = 512;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d')!;
  const PROF: [number, number][] = [[0, 8], [0.06, 24], [0.16, 56], [0.3, 80], [0.45, 88], [0.6, 78], [0.75, 58], [0.88, 34], [0.96, 16], [1, 2]];
  const cols = ['#152812', '#1c3417', '#25421c', '#2f5222', '#3a6429', '#4b7733'];
  g.fillStyle = '#4e4033';
  g.fillRect(W / 2 - 6, H - 30, 12, 30);
  for (let y = H - 4; y >= 2; y -= 2.6) {
    const t = 1 - y / H;
    const hw = profile(PROF, t);
    const cx = W / 2 + Math.sin(t * 3.1 + 0.6) * 7 * t;
    const n = 3 + Math.floor(rnd() * 3);
    for (let k = 0; k < n; k++) {
      const u = (rnd() * 2 - 1) * Math.max(2, hw - 4);
      const edge = Math.abs(u) / Math.max(1, hw);
      const ci = Math.max(0, Math.min(cols.length - 1, Math.floor((0.12 + 0.62 * edge + (rnd() - 0.5) * 0.55) * cols.length)));
      const r = (hw > 34 ? 5 : 3.5) + rnd() * 5;
      dab(g, cx + u, y + (rnd() - 0.5) * 4, r * 0.8, r * (1.15 + rnd() * 0.3), (rnd() - 0.5) * 1.2, cols[ci]!);
    }
  }
  // Ragged shoots breaking the outline, then a few lighter sprays on the sunlit side.
  for (let i = 0; i < 280; i++) {
    const t = 0.05 + rnd() * 0.9;
    const hw = profile(PROF, t);
    if (hw < 9) continue;
    const side = rnd() < 0.5 ? -1 : 1;
    const cx = W / 2 + Math.sin(t * 3.1 + 0.6) * 7 * t;
    const r = 3.5 + rnd() * 4.5;
    dab(g, cx + side * (hw + rnd() * 7), H * (1 - t), r * 0.8, r * 1.2, (rnd() - 0.5) * 1.4, cols[1 + Math.floor(rnd() * 3)]!);
  }
  for (let i = 0; i < 170; i++) {
    const t = 0.12 + rnd() * 0.8;
    const hw = profile(PROF, t);
    const cx = W / 2 + Math.sin(t * 3.1 + 0.6) * 7 * t;
    dab(g, cx + hw * (0.2 + rnd() * 0.6), H * (1 - t), 3 + rnd() * 3, 5 + rnd() * 4, rnd() * 0.8 - 0.4, cols[4 + Math.floor(rnd() * 2)]!);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Oleander in bloom: rounded green bush with clusters of pink blossoms over the upper two thirds. */
function oleanderTexture(rnd: () => number): THREE.CanvasTexture {
  const S = 256;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const g = cv.getContext('2d')!;
  const ccx = S / 2;
  const ccy = S * 0.56;
  const cols = ['#1d3317', '#26421c', '#315323', '#3d642b', '#4b7433', '#5d863c'];
  for (let i = 0; i < 1300; i++) {
    const a = rnd() * Math.PI * 2;
    const rad = Math.sqrt(rnd());
    const x = ccx + Math.cos(a) * rad * 122;
    const y = ccy + Math.sin(a) * rad * 108;
    if (y > 252) continue;
    const ci = Math.max(0, Math.min(cols.length - 1, Math.floor((0.15 + 0.55 * rad + (rnd() - 0.5) * 0.6) * cols.length)));
    const r = 4 + rnd() * 6;
    dab(g, x, y, r, r * (0.6 + rnd() * 0.3), rnd() * Math.PI, cols[ci]!);
  }
  const pinks = ['#d85c8a', '#e77ea6', '#f09ab9', '#f6bfd4', '#c94b7c'];
  for (let c = 0; c < 34; c++) {
    const a = rnd() * Math.PI * 2;
    const rad = Math.sqrt(rnd()) * 0.92;
    const px = ccx + Math.cos(a) * rad * 112;
    const py = ccy - 12 + Math.sin(a) * rad * 92;
    if (py < 14) continue;
    const n = 8 + Math.floor(rnd() * 8);
    for (let k = 0; k < n; k++) {
      const fa = rnd() * Math.PI * 2;
      const fr = rnd() * 15;
      const r = 3 + rnd() * 3.2;
      dab(g, px + Math.cos(fa) * fr, py + Math.sin(fa) * fr * 0.8, r, r * 0.85, fa, pinks[Math.floor(rnd() * pinks.length)]!);
      if (rnd() < 0.4) dab(g, px + Math.cos(fa) * fr, py + Math.sin(fa) * fr * 0.8, r * 0.35, r * 0.35, 0, '#fbe2ec');
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** One fan-palm frond: petiole at the bottom centre, a dense green fan whose pointed leaflet tips notch the rim. */
function frondTexture(rnd: () => number): THREE.CanvasTexture {
  const S = 256;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const g = cv.getContext('2d')!;
  const ox = S / 2;
  const oy = S - 14;
  g.strokeStyle = '#77743f';
  g.lineWidth = 12;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(ox, S);
  g.lineTo(ox, oy);
  g.stroke();
  const fan = (scale: number, fill: string | CanvasGradient): void => {
    g.fillStyle = fill;
    g.beginPath();
    const N = 34;
    for (let i = 0; i <= N; i++) {
      const a = (-78 + (i / N) * 156) * (Math.PI / 180);
      // Leaflet tips on a stretched half-ellipse; odd tips reach a little further (notched rim).
      const k = (0.8 + 0.06 * ((i * 7) % 3)) * scale;
      const x = ox + (Math.sin(a) / Math.sin((78 * Math.PI) / 180)) * 118 * k;
      const y = oy - Math.cos(a) * 226 * k;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
    g.fill();
  };
  // Solid fan with a soft gradient (stays opaque at a distance, where thin leaflets would vanish in the mipmaps),
  // then darker rib lines and a few deeper notches on the rim.
  fan(1, '#2f5222');
  const grad = g.createRadialGradient(ox, oy, 10, ox, oy, 225);
  grad.addColorStop(0, '#223d1a');
  grad.addColorStop(0.45, '#37602a');
  grad.addColorStop(0.85, '#4f7d33');
  grad.addColorStop(1, '#69943f');
  fan(0.97, grad);
  const N = 25;
  for (let i = 0; i < N; i++) {
    const a = (-74 + (i / (N - 1)) * 148 + (rnd() - 0.5) * 4) * (Math.PI / 180);
    const s = Math.sin(a);
    const c = Math.cos(a);
    const tipX = ox + (s / Math.sin((78 * Math.PI) / 180)) * 114;
    const tipY = oy - c * 218;
    g.strokeStyle = i % 2 === 0 ? 'rgba(20,40,15,0.55)' : 'rgba(120,160,76,0.35)';
    g.lineWidth = i % 2 === 0 ? 3.2 : 2.2;
    g.beginPath();
    g.moveTo(ox, oy);
    g.lineTo(tipX, tipY);
    g.stroke();
    if (i % 3 === 1) {
      // Split between two leaflets: a transparent wedge cut into the rim.
      g.save();
      g.globalCompositeOperation = 'destination-out';
      g.fillStyle = '#000';
      g.beginPath();
      g.moveTo(ox + s * 34, oy - c * 40);
      g.lineTo(ox + (s / Math.sin((78 * Math.PI) / 180)) * 126, oy - c * 232);
      g.lineTo(ox + ((s + 0.03) / Math.sin((78 * Math.PI) / 180)) * 126, oy - (c + 0.05) * 232);
      g.closePath();
      g.fill();
      g.restore();
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** n crossed vertical cards on a unit square (x -0.5..0.5, y 0..1), both faces with the same sky-ish normal. */
function crossedGeometry(n: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const corners: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const vert = (k: number, c: number, flipped: boolean): void => {
    const a = (k / n) * Math.PI;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    const [u, v] = corners[c]!;
    const sx = (u - 0.5) * (flipped ? -1 : 1);
    pos.push(sx * dx, v, sx * dz);
    const nl = Math.hypot(0.5, 1, 0.5);
    nor.push((-dz * 0.5) / nl, 1 / nl, (dx * 0.5) / nl);
    uv.push(u, v);
  };
  for (let k = 0; k < n; k++) {
    for (const flipped of [false, true]) {
      for (const i of flipped ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) vert(k, i, flipped);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

/** Curved, ringed palm trunk on a unit height (radius and bend scale with the tree height). */
function palmTrunkGeometry(): THREE.BufferGeometry {
  const sides = 6;
  const rings = 9;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const c = new THREE.Color();
  const bend = 0.045;
  for (let j = 0; j < rings; j++) {
    const t = j / (rings - 1);
    const rad = lerp(0.024, 0.015, t);
    const x0 = bend * t * t;
    const shade = j % 2 === 0 ? 0.86 : 1.08;
    c.setHex(0x7d6f5e).multiplyScalar(shade);
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      pos.push(x0 + Math.cos(a) * rad, t, Math.sin(a) * rad);
      col.push(c.r, c.g, c.b);
    }
  }
  for (let j = 0; j < rings - 1; j++) {
    for (let i = 0; i < sides; i++) {
      const a = j * sides + i;
      const b = j * sides + ((i + 1) % sides);
      const d = a + sides;
      const e = b + sides;
      idx.push(a, b, e, a, e, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Crown of 14 bent fan fronds on top of the unit palm trunk (card UV, both faces explicit). */
function palmCrownGeometry(rnd: () => number): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const top = [0.045, 1.0, 0];
  const pitches = [66, 60, 52, 44, 36, 28, 20, 12, 4, -5, -14, -24, -34, -44, 48, 30];
  for (let f = 0; f < pitches.length; f++) {
    const yaw = (f / pitches.length) * Math.PI * 2 + 0.4 + (rnd() - 0.5) * 0.3;
    const pitch = (pitches[f]! + (rnd() - 0.5) * 8) * (Math.PI / 180);
    const L = 0.36 + rnd() * 0.06;
    const W = 0.32 + rnd() * 0.05;
    const droop = 0.12 + rnd() * 0.08;
    const dx = Math.cos(pitch) * Math.cos(yaw);
    const dy = Math.sin(pitch);
    const dz = Math.cos(pitch) * Math.sin(yaw);
    const ax = -Math.sin(yaw);
    const az = Math.cos(yaw);
    const nl = Math.hypot(dx * 0.3, 1, dz * 0.3);
    const P = (s: number, side: number): [number[], number, number] => {
      const half = 0.5 * W * (0.1 + 0.9 * Math.pow(s, 1.25));
      const cx = top[0]! + dx * L * s;
      const cy = top[1]! + dy * L * s - droop * s * s;
      const cz = top[2]! + dz * L * s;
      return [[cx + ax * half * side, cy, cz + az * half * side], side < 0 ? 0 : 1, s];
    };
    const segs = [0, 0.55, 1];
    for (let k = 0; k < segs.length - 1; k++) {
      const s0 = segs[k]!;
      const s1 = segs[k + 1]!;
      const a = P(s0, -1);
      const b = P(s0, 1);
      const c = P(s1, 1);
      const d = P(s1, -1);
      const quadPts = [a, b, c, a, c, d];
      for (const flipped of [false, true]) {
        const order = flipped ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
        for (const i of order) {
          const q = quadPts[i]!;
          pos.push(q[0]![0]!, q[0]![1]!, q[0]![2]!);
          nor.push((dx * 0.3) / nl, 1 / nl, (dz * 0.3) / nl);
          uv.push(q[1]!, q[2]!);
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

/** Add the Mediterranean garden of the Circolo dei Pini to `court`. */
export function addMediterranean(court: THREE.Group): void {
  const rnd = seeded(9157);
  const group = new THREE.Group();
  group.name = 'club-garden';
  const M = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const P = new THREE.Vector3();
  const S = new THREE.Vector3();
  const Y = new THREE.Vector3(0, 1, 0);
  const C = new THREE.Color();

  const cards = (kind: 'cypress' | 'oleander', spots: PlantSpot[], tex: THREE.Texture, aspect: number): void => {
    const im = new THREE.InstancedMesh(
      crossedGeometry(3),
      new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.42, roughness: 0.88, metalness: 0 }),
      spots.length,
    );
    spots.forEach((s, i) => {
      Q.setFromAxisAngle(Y, rnd() * Math.PI * 2);
      M.compose(P.set(s.x, 0, s.z), Q, S.set(s.h * aspect, s.h, s.h * aspect));
      im.setMatrixAt(i, M);
      const t = 0.84 + rnd() * 0.3;
      im.setColorAt(i, C.setRGB(t * (0.93 + rnd() * 0.12), t, t * 0.88));
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.castShadow = false;
    im.receiveShadow = false;
    im.name = `med-${kind}`;
    im.computeBoundingSphere();
    group.add(im);
  };

  const cypress = PLANTS.filter((p) => p.kind === 'cypress');
  const oleander = PLANTS.filter((p) => p.kind === 'oleander');
  const palms = PLANTS.filter((p) => p.kind === 'palm');
  cards('cypress', cypress, cypressTexture(rnd), 0.23);
  cards('oleander', oleander, oleanderTexture(rnd), 0.86);

  if (palms.length > 0) {
    const trunks = new THREE.InstancedMesh(palmTrunkGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }), palms.length);
    const crowns = new THREE.InstancedMesh(palmCrownGeometry(rnd), new THREE.MeshStandardMaterial({ map: frondTexture(rnd), alphaTest: 0.3, roughness: 0.86, metalness: 0 }), palms.length);
    palms.forEach((s, i) => {
      Q.setFromAxisAngle(Y, (i * 2.4) % (Math.PI * 2));
      M.compose(P.set(s.x, 0, s.z), Q, S.set(s.h, s.h, s.h));
      trunks.setMatrixAt(i, M);
      crowns.setMatrixAt(i, M);
      const t = 0.86 + rnd() * 0.24;
      crowns.setColorAt(i, C.setRGB(t * (0.94 + rnd() * 0.1), t, t * 0.86));
    });
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    for (const m of [trunks, crowns]) {
      m.castShadow = false;
      m.receiveShadow = false;
      m.computeBoundingSphere();
      group.add(m);
    }
    trunks.name = 'med-palm-trunk';
    crowns.name = 'med-palm-crown';
  }
  court.add(group);
}
