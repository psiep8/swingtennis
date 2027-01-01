// Real spectators on the stands (see assets/CREDITS.md): the four seated photo scans (seated gentleman, checkered
// suit, man on the phone, brown leather jacket; restore50, CC BY 4.0, Bonku "Body Scans" collection).
// 29/12 review (owner): only the SEATED scans go on the seats. The standing scans (sophia, nathan, cane, denim,
// casual, stride, groom, hands, fabienne, burgundy) are 1.7-1.8 m people on their feet: even in the highest rows
// they towered over the seated crowd and overlapped the seats. They stay alive as atlas cards (crowd.ts, busts cut
// at the hip, seated on the pan) and some as line judges / umpire.
// Also 29/12: the seated scans were sunk 0.44 m below the seat pan (drop 0.44) and read as lying across the seats;
// now they sit on the pan (drop 0, h 1.3) like the seated cards and the chair umpire in court.ts.
import * as THREE from 'three';
import type { QualityTier } from './quality.ts';
import { bakedGeometry, gltfLoader } from './gltf.ts';
import { ATLAS, createCrowd, type Spectators } from './crowd.ts';
import { reactionPose, type EventMood, type Pose } from './crowdReaction.ts';
import type { Slot } from './stands.ts';

export type StadiumView = {
  update(dt: number, ball?: { x: number; y: number; z: number }): void;
  setQuality(tier: QualityTier): void; // low: flat cards crowd; medium and up: real scanned people in the front rows
  /** Match the unlit crowd cards to the night floodlights. */
  setNight(on: boolean): void;
  /** Crowd reaction when a point ends: per-person mix of applause, roar, "ooh", hands on head, standing ovation. */
  cheer(strength: number, mood?: EventMood): void;
  /** The crowd gasps: "ooh" at a net-cord let. */
  ooh(strength: number): void;
};

export type StaticKind =
  | 'fabienne'
  | 'dennis'
  | 'cane'
  | 'seated'
  | 'burgundy'
  | 'denim'
  | 'windowpane'
  | 'casual'
  | 'phone'
  | 'stride'
  | 'groom'
  | 'leather'
  | 'hands';
export type Kind = StaticKind;

/** Static scans: file, target bounding-box height (m) and how far the feet drop below the slot (m).
 * Only the four seated scans (seated, windowpane, phone, leather) have a place in the stands: drop 0, pelvis on the
 * seat pan 0.44 m above the step as in court.ts; the old drop 0.44 sank them onto the step. */
export const STATIC: Record<StaticKind, { file: string; h: number; drop: number }> = {
  fabienne: { file: 'models/people/fabienne.glb', h: 1.68, drop: 0 }, // mother carrying a child (scan includes the child)
  dennis: { file: 'models/people/dennis.glb', h: 1.8, drop: 0 },
  cane: { file: 'models/people/cane.glb', h: 1.72, drop: 0 }, // elderly man with a white walking cane
  seated: { file: 'models/people/seated.glb', h: 1.3, drop: 0 }, // gentleman in a suede jacket sitting, hands clasped
  burgundy: { file: 'models/people/burgundy.glb', h: 1.8, drop: 0 }, // hotel staff in a burgundy vest and trousers
  denim: { file: 'models/people/denim.glb', h: 1.78, drop: 0 }, // man in a denim jacket and plaid shirt
  windowpane: { file: 'models/people/windowpane.glb', h: 1.3, drop: 0 }, // man in a checkered suit sitting with crossed legs
  casual: { file: 'models/people/casual.glb', h: 1.74, drop: 0 }, // man in a black leather jacket and white tee
  phone: { file: 'models/people/phone.glb', h: 1.3, drop: 0 }, // man sitting with a knee up, looking at his phone
  stride: { file: 'models/people/stride.glb', h: 1.8, drop: 0 }, // man walking in shorts
  groom: { file: 'models/people/groom.glb', h: 1.82, drop: 0 }, // man in a grey suit with a boutonniere
  leather: { file: 'models/people/leather.glb', h: 1.3, drop: 0 }, // man in a brown leather jacket sitting with crossed legs
  hands: { file: 'models/people/hands.glb', h: 1.82, drop: 0 }, // two men standing together
};

/** Kinds whose scan is a seated person (pelvis on the chair): the only ones placed on the stand seats. */
export const SEATED_KINDS: readonly StaticKind[] = ['seated', 'windowpane', 'phone', 'leather'];

/**
 * Spectator mix on the seats (29/12): only seated scans (29 people), front rows first. No standing scan here: they
 * towered over the seats; the photo atlas already carries all the people as seated cards.
 */
export const CROWD_PLAN: readonly Kind[] = [
  ...Array<Kind>(8).fill('seated'),
  ...Array<Kind>(8).fill('windowpane'),
  ...Array<Kind>(7).fill('phone'),
  ...Array<Kind>(6).fill('leather'),
];

/**
 * Pick the seats of the scanned people (at most `max`): the lowest steps first all round the lower tier (with a little
 * jitter so rows are not filled in a rigid order), and on the same height the straights before the stand behind the
 * cameras ('b') and the corners ('c'). The seats are not marked here: the caller sets `taken`, and the photo cards
 * skip them only while that person is shown.
 */
export function pickScanSlots(slots: Slot[], rnd: () => number, max: number): Slot[] {
  const keyed = slots
    .filter((s) => !s.taken)
    .map((slot) => ({ slot, key: slot.y + rnd() * 0.55, corner: slot.piece.includes('c') ? 2 : slot.piece.endsWith('b') ? 1 : 0 }))
    .sort((a, b) => a.key - b.key || a.corner - b.corner);
  return keyed.slice(0, Math.min(max, keyed.length)).map((k) => k.slot);
}

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** One instanced photo-scanned kind: the shared mesh plus where each of its people sits, faces and starts. */
type Kind3D = {
  mesh: THREE.InstancedMesh;
  start: number; // index of its first person in the audience order
  n: number;
  x: Float32Array;
  y: Float32Array;
  z: Float32Array;
  yaw: Float32Array;
};

export async function dressAudience(
  court: THREE.Group,
  base: string,
  slots: Slot[],
  tier: QualityTier = 'media',
  look: { dim?: number; flashes?: boolean } = {},
): Promise<StadiumView> {
  const dim = look.dim ?? 1;
  const loader = gltfLoader();
  const load = (file: string) => loader.loadAsync(`${base}${file}`).catch(() => null);
  const staticIds = [...new Set(CROWD_PLAN)] as StaticKind[];
  const texLoader = new THREE.TextureLoader();
  const [atlas, ...staticGltfs] = await Promise.all([
    texLoader.loadAsync(`${base}${ATLAS.file}`).catch(() => null), // photo crowd atlas
    ...staticIds.map((id) => load(STATIC[id].file)),
  ]);
  if (atlas) {
    atlas.colorSpace = THREE.SRGBColorSpace;
    atlas.anisotropy = 8;
  }
  const real = new THREE.Group(); // all real spectators: hidden on the low tier in favour of the cards
  real.name = 'audience-real';
  court.add(real);
  const seatKey = (x: number, z: number): string => `${Math.round(x * 100)},${Math.round(z * 100)}`;
  const shownSeats = new Set<string>(); // seats of the scanned people the current tier shows
  const kinds: Kind3D[] = []; // static scans, one InstancedMesh per kind
  let nextIndex = 0; // audience order
  const rnd = seeded(4411 + slots.length * 17);

  // Shuffle a copy of the spectator mix and give out one kind per seat (people left over when seats run out are not placed).
  const plan = CROWD_PLAN.slice();
  for (let i = plan.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [plan[i], plan[j]] = [plan[j]!, plan[i]!];
  }
  // The chosen seats lie side by side along the front rows: pull apart neighbours of the same kind, so identical
  // scans never sit next to each other (three 'hands' clusters in a row read as copied).
  for (let i = 1; i < plan.length; i++) {
    if (plan[i] !== plan[i - 1]) continue;
    for (let j = i + 1; j < plan.length; j++) {
      if (plan[j] !== plan[i] && (j + 1 >= plan.length || plan[j + 1] !== plan[i])) {
        [plan[i], plan[j]] = [plan[j]!, plan[i]!];
        break;
      }
    }
  }
  // Real scans: only seated scans, in the lowest rows (where the cameras see them). Their seats get no photo card
  // while that person is shown (cards fill them on the low tier and for the scans a quality tier hides).
  const seats = pickScanSlots(slots, rnd, plan.length);
  for (const s of seats) s.taken = true;
  const byKind = {} as Record<StaticKind, Slot[]>;
  for (const kind of staticIds) byKind[kind] = [];
  for (let i = 0; i < plan.length; i++) {
    const slot = seats[i];
    if (slot) byKind[plan[i]!].push(slot);
  }
  // ---- Static photo scans: one InstancedMesh per kind, geometry baked with its scale and centred on the feet ----
  const staticKind = (gltf: { scene: THREE.Group } | null, height: number, drop: number, id: StaticKind, list: Slot[]): void => {
    if (!gltf || list.length === 0) return;
    const raw = gltf.scene;
    raw.updateMatrixWorld(true);
    let found: THREE.Mesh | null = null;
    raw.traverse((n) => {
      const m = n as THREE.Mesh;
      if (!found && m.isMesh) found = m;
    });
    if (!found) return;
    const src: THREE.Mesh = found;
    // Inner node transforms of the scan baked into float positions (the raw root is at identity).
    const geo = bakedGeometry(src.geometry, src.matrixWorld);
    geo.computeBoundingBox();
    // Scale to the target height and keep the feet on the slot (seated scans sink by `drop` so they sit on the row).
    const box = geo.boundingBox!;
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const k = height / Math.max(0.01, size.y);
    geo.translate(-center.x, -box.min.y, -center.z);
    geo.scale(k, k, k);
    const im = new THREE.InstancedMesh(geo, src.material as THREE.Material, list.length);
    im.name = `audience-scan-${id}`;
    im.castShadow = false;
    im.receiveShadow = false;
    const X = new Float32Array(list.length), Y = new Float32Array(list.length), Z = new Float32Array(list.length);
    const W = new Float32Array(list.length);
    const P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1);
    const M = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), C = new THREE.Color();
    const start = nextIndex;
    for (let i = 0; i < list.length; i++) {
      const slot = list[i]!;
      X[i] = slot.x;
      Y[i] = slot.y - drop;
      Z[i] = slot.z;
      W[i] = slot.face + (rnd() - 0.5) * 0.4;
      Q.setFromAxisAngle(UP, W[i]!);
      M.compose(P.set(X[i]!, Y[i]!, Z[i]!), Q, S);
      im.setMatrixAt(i, M);
      // Same slight brightness/tint variation the cloned scans had, now as per-instance colour.
      const t = 0.92 + rnd() * 0.14;
      im.setColorAt(i, C.setRGB(t * (0.98 + rnd() * 0.04) * dim, t * (0.95 + rnd() * 0.07) * dim, t * (0.92 + rnd() * 0.1) * dim));
      nextIndex++;
    }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere(); // over all the instances, before the tier trims `count`
    real.add(im);
    kinds.push({ mesh: im, start, n: list.length, x: X, y: Y, z: Z, yaw: W });
  };
  staticIds.forEach((id, i) => {
    const s = STATIC[id];
    staticKind(staticGltfs[i] ?? null, s.h, s.drop, id, byKind[id]);
  });

  // ---- The real spectators seen by the quality tiers and the reactions ----
  const pose: Pose = { lift: 0, lean: 0, roll: 0, rise: 0, clap: 0, cell: 'base', active: false };
  const RP = new THREE.Vector3();
  const RQ = new THREE.Quaternion();
  const RQ2 = new THREE.Quaternion();
  const RQ3 = new THREE.Quaternion();
  const RM = new THREE.Matrix4();
  const RS = new THREE.Vector3(1, 1, 1);
  const RUP = new THREE.Vector3(0, 1, 0);
  const RX = new THREE.Vector3(1, 0, 0);
  const RZ = new THREE.Vector3(0, 0, 1);
  let rRound = 0;
  let rMood: EventMood = 'point';
  let rStrength = 1;
  let atRest = true;
  const spectators: Spectators = {
    count: nextIndex,
    setVisible(max) {
      shownSeats.clear();
      for (const k of kinds) {
        const shown = Math.max(0, Math.min(k.n, max - k.start));
        k.mesh.count = shown;
        k.mesh.visible = shown > 0;
        for (let i = 0; i < shown; i++) shownSeats.add(seatKey(k.x[i]!, k.z[i]!));
      }
    },
    showsAt(x, z) {
      return shownSeats.has(seatKey(x, z));
    },
    react(round, mood, strength) {
      rRound = round;
      rMood = mood;
      rStrength = strength;
    },
    advance(t) {
      if (t < 0 && atRest) return;
      atRest = t < 0;
      // Static photo scans: one InstancedMesh per kind (29 people at ultra: cheap to rewrite while a reaction runs).
      for (const k of kinds) {
        for (let i = 0; i < k.n; i++) {
          const p = reactionPose(k.start + i, rRound, rMood, rStrength, t, pose);
          RQ.setFromAxisAngle(RUP, k.yaw[i]!);
          if (p.lean !== 0 || p.roll !== 0) RQ.multiply(RQ2.setFromAxisAngle(RX, p.lean)).multiply(RQ3.setFromAxisAngle(RZ, p.roll));
          RM.compose(RP.set(k.x[i]!, k.y[i]! + p.lift + 0.015 * p.rise, k.z[i]!), RQ, RS);
          k.mesh.setMatrixAt(i, RM);
        }
        k.mesh.instanceMatrix.needsUpdate = true;
      }
    },
  };

  // ---- Low tier card crowd + cheer reaction ----
  const crowd = createCrowd(real, spectators, slots, rnd, tier, atlas, look);
  court.add(crowd.mesh);
  if (crowd.flashes) court.add(crowd.flashes);

  return {
    setQuality: crowd.setQuality,
    setNight: crowd.setNight,
    cheer(strength, mood = 'point') {
      crowd.cheer(strength, mood);
    },
    ooh(strength) {
      crowd.cheer(strength, 'ooh');
    },
    update: (dt: number, _ball) => crowd.update(dt),
  };
}
