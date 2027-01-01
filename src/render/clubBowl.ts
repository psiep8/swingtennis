// Circolo dei Pini (plan 'club'): the green rectangular club bowl round the clay court, built on the low green
// front wall. Four straight stands meet square at the corners: far end and both long sides have the same rows,
// the near end (behind the cameras) is lower. 1/1/2027: every side now has TWO tiers (the second ring duplicates
// the first: two tiers of 9 rows behind the far end and on both long sides, two tiers of 5 rows behind the
// cameras). Steps are solid painted blocks (riser + tread in one), the seats are the same light molded shells as the
// other bowls in deep club green, and every seat is a spectator slot (the photo crowd of crowd.ts and the scanned
// people of stadium.ts fill them). The outer walls close the bowl: outside them stand the pines (pines.ts), the
// garden trees (olives.ts) and the oleanders (mediterranean.ts). The floor, the run-off and the front wall line
// (INNERS.club) are unchanged, so the clay surface and the players' space stay exactly where they were.
import * as THREE from 'three';
import { innerOf } from './bowlPlan.ts';
import { box, type Pts } from './bowlSweep.ts';
import { seatGeometry } from './seat.ts';
import { boxUV, pbrMaterial, PBR_TILES, type PbrLibrary } from './pbr.ts';
import type { Slot } from './bowl.ts';
import type { SideName, VenueSpec } from './venues/types.ts';

export const CLUB_BOWL = {
  tread: 0.85, // step depth (m)
  pitch: 0.52, // seat pitch along a row (m)
  fill: 0.97, // share of seat positions that get a spectator slot (same as the other bowls)
  aisleEvery: 13, // seats between two aisles
  aisleGap: 0.72, // aisle width (m)
  seatIn: 0.62, // seat centre inside its tread (m)
  rowEnd: 0.45, // first and last seat stay this far from the row end (m)
  parapet: 0.7, // back wall above the last row (m)
  wallT: 0.3, // outer back wall thickness (m)
  fascia: 1.5, // wall height between the two tiers (m)
  setback: 1.8, // concourse depth between the two tiers (m)
} as const;

export type ClubSize = {
  backX: number; // outer face of the far and near stands (m, +x / -x)
  backZ: number; // outer face of the left and right stands (m, +-z)
  nearX: number; // outer face of the near stand (m, -x)
  wallTopFar: number;
  wallTopSide: number;
  wallTopNear: number;
};

const SIDES: SideName[] = ['near', 'far', 'left', 'right'];
/** Yaw so a seat (local +z) faces the court, per side. */
const FACE: Record<SideName, number> = { far: -Math.PI / 2, left: Math.PI, right: 0, near: Math.PI / 2 };

type Tier = { base: number; y: number; rows: number; rise: number; top: number };

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Tiers of one side: the first ring of rows, then the identical second ring above the concourse. */
function sideTiers(spec: VenueSpec, side: SideName): Tier[] {
  const S = spec[side];
  const { tread, fascia, setback } = CLUB_BOWL;
  const list: Tier[] = [];
  let base = 0;
  let y = spec.wall.height;
  for (let t = 0; t < S.tiers; t++) {
    const rows = t === 0 ? S.rows : S.upperRows ?? S.rows;
    const top = y + Math.max(0, rows - 1) * S.rise;
    list.push({ base, y, rows, rise: S.rise, top });
    base += rows * tread + setback;
    y = top + fascia;
  }
  return list;
}

const outerOf = (tiers: Tier[]): number => {
  const L = tiers[tiers.length - 1]!;
  return L.base + L.rows * CLUB_BOWL.tread;
};

/** Footprint and back wall heights of the club bowl from the venue description (pure numbers: tested in node). */
export function clubSize(spec: VenueSpec): ClubSize {
  const I = innerOf('club');
  const { parapet, wallT } = CLUB_BOWL;
  const tiers: Record<SideName, Tier[]> = {
    near: sideTiers(spec, 'near'), far: sideTiers(spec, 'far'), left: sideTiers(spec, 'left'), right: sideTiers(spec, 'right'),
  };
  const top = (s: SideName): number => tiers[s][tiers[s].length - 1]?.top ?? spec.wall.height;
  const outerFar = outerOf(tiers.far);
  const outerLeft = outerOf(tiers.left);
  const outerRight = outerOf(tiers.right);
  const backX = I.x + Math.max(outerFar, outerLeft, outerRight);
  const backZ = I.z + Math.max(outerLeft, outerRight);
  const nearX = I.x + outerOf(tiers.near);
  return {
    backX,
    backZ,
    nearX,
    wallTopFar: top('far') + parapet + wallT,
    wallTopSide: top(tiers.left.length >= tiers.right.length ? 'left' : 'right') + parapet + wallT,
    wallTopNear: top('near') + parapet + wallT,
  };
}

/** Build the club bowl: two-tier steps, green seats, spectator slots and outer walls. Returns the bowl result of bowl.ts. */
export function buildClubBowl(court: THREE.Group, spec: VenueSpec, lib: PbrLibrary = {}): {
  slots: Slot[];
  topY: number;
  wallTop: number;
  outer: { x: number; z: number };
  outerOff: number;
  towers: [number, number][];
  screen: null;
} {
  const I = innerOf('club');
  const { tread, pitch, fill, aisleEvery, aisleGap, seatIn, rowEnd, parapet, wallT } = CLUB_BOWL;
  const size = clubSize(spec);
  const { backX, backZ, nearX } = size;
  const tiers: Record<SideName, Tier[]> = {
    near: sideTiers(spec, 'near'), far: sideTiers(spec, 'far'), left: sideTiers(spec, 'left'), right: sideTiers(spec, 'right'),
  };
  const rnd = seeded(1201 + spec.name.length * 53);
  const steps: Pts = [];
  const walls: Pts = [];

  // ---- Stepped stands as solid blocks: the front face of row 0 is the green front wall round the court. ----
  for (const side of SIDES) {
    for (let t = 0; t < tiers[side].length; t++) {
      const T = tiers[side][t]!;
      const prevTop = t > 0 ? tiers[side][t - 1]!.top : 0;
      // Concourse slab between the two rings: closes the gap behind the lower ring.
      if (t > 0) {
        const len = side === 'far' || side === 'near' ? 2 * backZ : 2 * I.x - 0.02;
        const prevEnd = tiers[side][t - 1]!.base + tiers[side][t - 1]!.rows * tread;
        const gap = T.base - prevEnd;
        const mid = (prevEnd + T.base) / 2;
        const yc = prevTop - 0.09;
        if (side === 'far') box(steps, gap + 0.06, 0.18, len, I.x + mid, yc, 0);
        else if (side === 'near') box(steps, gap + 0.06, 0.18, len, -(I.x + mid), yc, 0);
        else box(steps, len, 0.18, gap + 0.06, 0, yc, (side === 'left' ? 1 : -1) * (I.z + mid));
      }
      for (let r = 0; r < T.rows; r++) {
        const d = T.base + (r + 0.5) * tread;
        const top = T.y + r * T.rise;
        if (side === 'far') box(steps, tread, top, 2 * backZ, I.x + d, top / 2, 0);
        else if (side === 'near') box(steps, tread, top, 2 * backZ, -(I.x + d), top / 2, 0);
        else box(steps, 2 * I.x - 0.02, top, tread, 0, top / 2, (side === 'left' ? 1 : -1) * (I.z + d));
      }
    }
  }

  // ---- Outer walls: far, both long sides and the lower near end, painted the same club green. ----
  const farLen = 2 * (backZ + wallT);
  box(walls, wallT, size.wallTopFar, farLen, backX + wallT / 2, size.wallTopFar / 2, 0);
  box(walls, wallT, size.wallTopNear, farLen, -(nearX + wallT / 2), size.wallTopNear / 2, 0);
  const sideLen = backX + nearX + 2 * wallT;
  for (const sz of [1, -1]) {
    box(walls, sideLen, size.wallTopSide, wallT, (backX - nearX) / 2, size.wallTopSide / 2, sz * (backZ + wallT / 2));
  }

  // ---- Seats and spectator slots along every row of both rings ----
  const seats: { x: number; y: number; z: number; face: number }[] = [];
  const slots: Slot[] = [];
  const put = (x: number, y: number, z: number, face: number, piece: string, row: number): void => {
    seats.push({ x, y, z, face: face + (rnd() - 0.5) * 0.08 });
    if (rnd() < fill) slots.push({ x, y, z, face, piece, row });
  };
  const rowAlong = (side: SideName, t: number, r: number, T: Tier, top: number, half: number): void => {
    const d = T.base + (r + seatIn) * tread;
    const len = 2 * half;
    const piece = (t === 0 ? 'lower' : 'upper') + (side === 'near' ? '-b' : '-s');
    let cursor = rowEnd;
    let inSection = 0;
    while (cursor < len - rowEnd) {
      // Along the row, measured from its -axis end (z for far/near, x for left/right).
      const q = cursor - half;
      let x: number;
      let z: number;
      if (side === 'far') {
        x = I.x + d;
        z = q;
      } else if (side === 'near') {
        x = -(I.x + d);
        z = q;
      } else if (side === 'left') {
        x = q;
        z = I.z + d;
      } else {
        x = q;
        z = -(I.z + d);
      }
      put(x, top, z, FACE[side], piece, r);
      cursor += pitch;
      inSection++;
      if (inSection === aisleEvery) {
        cursor += aisleGap;
        inSection = 0;
      }
    }
  };
  for (const side of SIDES) {
    const half = side === 'far' || side === 'near' ? backZ - 0.1 : I.x - 0.1;
    for (let t = 0; t < tiers[side].length; t++) {
      const T = tiers[side][t]!;
      for (let r = 0; r < T.rows; r++) rowAlong(side, t, r, T, T.y + r * T.rise, half);
    }
  }

  const addMesh = (pts: Pts, mat: THREE.Material, name: string): void => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(boxUV(pts, PBR_TILES.concrete), 2)); // concrete photo in tiles
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.name = name;
    m.receiveShadow = true;
    court.add(m);
  };
  const green = new THREE.Color(spec.wall.material);
  addMesh(
    steps,
    pbrMaterial(lib, 'concrete', { color: green.clone().lerp(new THREE.Color(0xffffff), 0.12), roughness: 0.9, gain: 1.55, side: THREE.DoubleSide }),
    'club-bowl-steps',
  );
  addMesh(
    walls,
    pbrMaterial(lib, 'concrete', { color: green.clone().lerp(new THREE.Color(0xffffff), 0.04), roughness: 0.9, gain: 1.45, side: THREE.DoubleSide }),
    'club-bowl-walls',
  );

  // ---- Seat shells: one InstancedMesh, deep green with small brightness variation ----
  if (seats.length > 0) {
    const totalWeight = spec.style.seats.reduce((s, [, w]) => s + w, 0);
    const pickSeat = (): number => {
      let r = rnd() * totalWeight;
      for (const [c, w] of spec.style.seats) {
        r -= w;
        if (r <= 0) return c;
      }
      return spec.style.seats[0]![0];
    };
    const im = new THREE.InstancedMesh(
      seatGeometry(),
      // Matte molded plastic (roughness 0.64): at 0.42 the pans caught the low sun as blown-out pale tiles (29/12).
      new THREE.MeshStandardMaterial({ roughness: 0.64, metalness: 0, side: THREE.DoubleSide }),
      seats.length,
    );
    const M = new THREE.Matrix4();
    const Q = new THREE.Quaternion();
    const Y = new THREE.Vector3(0, 1, 0);
    const P = new THREE.Vector3();
    const S = new THREE.Vector3(1, 1, 1);
    const C = new THREE.Color();
    seats.forEach((s, i) => {
      Q.setFromAxisAngle(Y, s.face);
      P.set(s.x, s.y, s.z);
      M.compose(P, Q, S);
      im.setMatrixAt(i, M);
      im.setColorAt(i, C.setHex(pickSeat()).multiplyScalar(0.88 + rnd() * 0.2));
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.castShadow = false;
    im.receiveShadow = true;
    im.name = 'club-seats';
    im.computeBoundingSphere();
    court.add(im);
  }

  const farTiers = tiers.far;
  const topY = farTiers[farTiers.length - 1]!.top;
  const outerOff = Math.max(backX - I.x, backZ - I.z);
  // Four light towers just outside the green bowl (same rig as every outdoor venue).
  const tx = backX + 2.2;
  const tz = backZ + 2.2;
  return {
    slots,
    topY,
    wallTop: topY + parapet,
    outer: { x: backX, z: backZ },
    outerOff,
    towers: [[-tx, -tz], [-tx, tz], [tx, -tz], [tx, tz]],
    screen: null,
  };
}
