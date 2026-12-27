// Real spectators on the stands (see assets/CREDITS.md): scanned Renderpeople people
// (idle woman, walking man, business woman, standing man, mother with child) and eleven photo-scanned
// people by restore50 (CC BY 4.0, Bonku "Body Scans" collection) with their real clothes and skin colours:
// old man with a cane, seated gentleman, man in a denim jacket, man in a checkered suit, man on the phone,
// two men together, and so on.
// Diet S4: the two animated scans stay cloned skinned figures; the 13 photo-scanned kinds are one InstancedMesh
// per kind (13 draw calls instead of 47 mesh clones). Tappa 3: the chair umpire moved to court.ts (seated scan
// on the umpire chair); the old low-poly standing figure was removed. Tappa 4: no more low-poly people drawn by
// code in the front rows: the near rows are real scans (128 people in the mix, front rows first) among photo cards.
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import type { QualityTier } from './quality.ts';
import { bakedGeometry, gltfLoader } from './gltf.ts';
import { ATLAS, createCrowd, type Spectators } from './crowd.ts';
import { reactionPose, type EventMood, type Pose } from './crowdReaction.ts';
import type { Slot } from './stands.ts';

export type StadiumView = {
  update(dt: number, ball?: { x: number; y: number; z: number }): void;
  setQuality(tier: QualityTier): void; // low: flat cards crowd; medium and up: real scanned people in the front rows
  /** Crowd reaction when a point ends: per-person mix of applause, roar, "ooh", hands on head, standing ovation. */
  cheer(strength: number, mood?: EventMood): void;
  /** The crowd gasps: "ooh" at a net-cord let. */
  ooh(strength: number): void;
};

export type SkinnedKind = 'sophia' | 'nathan';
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
export type Kind = SkinnedKind | StaticKind;

/** Rigged scans with a skeleton and one animation clip: file and target height (m). */
export const SKINNED: Record<SkinnedKind, { file: string; h: number }> = {
  sophia: { file: 'models/people/sophia.glb', h: 1.66 },
  nathan: { file: 'models/people/nathan.glb', h: 1.78 },
};

/** Static scans: file, target bounding-box height (m) and how far the feet drop below the slot (m). */
export const STATIC: Record<StaticKind, { file: string; h: number; drop: number }> = {
  fabienne: { file: 'models/people/fabienne.glb', h: 1.68, drop: 0 }, // mother carrying a child (scan includes the child)
  dennis: { file: 'models/people/dennis.glb', h: 1.8, drop: 0 },
  cane: { file: 'models/people/cane.glb', h: 1.72, drop: 0 }, // elderly man with a white walking cane
  seated: { file: 'models/people/seated.glb', h: 1.36, drop: 0.44 }, // gentleman in a suede jacket sitting, hands clasped
  burgundy: { file: 'models/people/burgundy.glb', h: 1.8, drop: 0 }, // hotel staff in a burgundy vest and trousers
  denim: { file: 'models/people/denim.glb', h: 1.78, drop: 0 }, // man in a denim jacket and plaid shirt
  windowpane: { file: 'models/people/windowpane.glb', h: 1.36, drop: 0.44 }, // man in a checkered suit sitting with crossed legs
  casual: { file: 'models/people/casual.glb', h: 1.74, drop: 0 }, // man in a black leather jacket and white tee
  phone: { file: 'models/people/phone.glb', h: 1.38, drop: 0.44 }, // man sitting with a knee up, looking at his phone
  stride: { file: 'models/people/stride.glb', h: 1.8, drop: 0 }, // man walking in shorts
  groom: { file: 'models/people/groom.glb', h: 1.82, drop: 0 }, // man in a grey suit with a boutonniere
  leather: { file: 'models/people/leather.glb', h: 1.36, drop: 0.44 }, // man in a brown leather jacket sitting with crossed legs
  hands: { file: 'models/people/hands.glb', h: 1.82, drop: 0 }, // two men standing together
};

/**
 * Spectator mix per venue (128 people, Tappa 4): mostly adults in the light scans, plus seated gentlemen, mothers with
 * a child, the two rigged scans and the detailed scans restored in Tappa 3 (seated, burgundy, groom, dennis).
 */
export const CROWD_PLAN: readonly Kind[] = [
  ...Array<Kind>(6).fill('sophia'),
  ...Array<Kind>(6).fill('nathan'),
  ...Array<Kind>(5).fill('fabienne'),
  ...Array<Kind>(4).fill('seated'),
  ...Array<Kind>(3).fill('burgundy'),
  ...Array<Kind>(3).fill('groom'),
  ...Array<Kind>(3).fill('dennis'),
  ...Array<Kind>(19).fill('cane'),
  ...Array<Kind>(17).fill('denim'),
  ...Array<Kind>(17).fill('casual'),
  ...Array<Kind>(14).fill('phone'),
  ...Array<Kind>(12).fill('hands'),
  ...Array<Kind>(8).fill('stride'),
  ...Array<Kind>(6).fill('windowpane'),
  ...Array<Kind>(5).fill('leather'),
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

/**
 * Seats of the standing scans (29/12): the highest rows first (back of the stands), where fans stand behind the seated
 * crowd against the sky, never among the seats (a standing 1.8 m scan on a front-row seat towered over the seated
 * people and read as a person past the seat, owner's review). Same slot interface as pickScanSlots.
 */
export function pickScanSlotsBack(slots: Slot[], rnd: () => number, max: number): Slot[] {
  const keyed = slots
    .filter((s) => !s.taken)
    .map((slot) => ({ slot, key: -(slot.y + rnd() * 0.55), corner: slot.piece.includes('c') ? 2 : slot.piece.endsWith('b') ? 1 : 0 }))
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

function setShadows(root: THREE.Object3D, cast: boolean, receive: boolean): void {
  root.traverse((n) => {
    const m = n as THREE.Mesh;
    if (m.isMesh) {
      m.castShadow = cast;
      m.receiveShadow = receive;
    }
  });
}

/** Bounding box of a loaded skinned figure in its own root space (uses the skeleton, not the bind pose). */
function skinnedBox(root: THREE.Object3D): THREE.Box3 {
  root.updateMatrixWorld(true);
  let box = new THREE.Box3().setFromObject(root);
  root.traverse((n) => {
    const sm = n as THREE.SkinnedMesh;
    if (sm.isSkinnedMesh) {
      sm.skeleton.update();
      sm.computeBoundingBox();
      if (sm.boundingBox) box = sm.boundingBox.clone().applyMatrix4(sm.matrixWorld);
    }
  });
  return box;
}

/** Give every clone its own slightly different brightness and tint so identical scans do not look copied. */
function tintClone(person: THREE.Object3D, rnd: () => number, dim = 1): void {
  const t = 0.92 + rnd() * 0.14;
  const r = t * (0.98 + rnd() * 0.04) * dim;
  const g = t * (0.95 + rnd() * 0.07) * dim;
  const b = t * (0.92 + rnd() * 0.1) * dim;
  person.traverse((n) => {
    const m = n as THREE.Mesh;
    if (m.isMesh) {
      const mat = (m.material as THREE.MeshStandardMaterial).clone();
      mat.color.multiply(new THREE.Color(r, g, b));
      m.material = mat;
    }
  });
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
  const staticIds = Object.keys(STATIC) as StaticKind[];
  const texLoader = new THREE.TextureLoader();
  const [sophiaGltf, nathanGltf, atlas, ...staticGltfs] = await Promise.all([
    load(SKINNED.sophia.file),
    load(SKINNED.nathan.file),
    texLoader.loadAsync(`${base}${ATLAS.file}`).catch(() => null), // photo crowd atlas (seated scans)
    ...staticIds.map((id) => load(STATIC[id].file)),
  ]);
  if (atlas) {
    atlas.colorSpace = THREE.SRGBColorSpace;
    atlas.anisotropy = 8;
  }
  const mixers: { mixer: THREE.AnimationMixer; rate: number }[] = [];
  const real = new THREE.Group(); // all real spectators: hidden on the low tier in favour of the cards
  real.name = 'audience-real';
  court.add(real);
  // animated scans, one clone each (yaw kept to rebuild the quaternion during reactions)
  const clones: { obj: THREE.Object3D; index: number; baseY: number; seat: string; yaw: number }[] = [];
  const seatKey = (x: number, z: number): string => `${Math.round(x * 100)},${Math.round(z * 100)}`;
  const shownSeats = new Set<string>(); // seats of the scanned people the current tier shows
  const kinds: Kind3D[] = []; // static scans, one InstancedMesh per kind
  let nextIndex = 0; // audience order: sophia, nathan, then the static kinds in STATIC order
  const rnd = seeded(4411 + slots.length * 17);
  const v3 = new THREE.Vector3();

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
  // Real scans: the seated ones (STATIC drop > 0) sit in the front rows where the cameras see them; the standing ones
  // (rigged sophia/nathan and the standing static scans) stand in the highest rows at the back of the stands, never
  // on a seat among the seated crowd (29/12). Their seats get no photo card while that person is shown (cards fill
  // them on the low tier and for the scans a quality tier hides).
  const sitsOnSeat = (k: Kind): boolean => k !== 'sophia' && k !== 'nathan' && STATIC[k].drop > 0;
  const nSeated = plan.filter(sitsOnSeat).length;
  const frontSeats = pickScanSlots(slots, rnd, nSeated);
  for (const s of frontSeats) s.taken = true;
  const backSeats = pickScanSlotsBack(slots, rnd, plan.length - nSeated);
  for (const s of backSeats) s.taken = true;
  const byKind: Record<Kind, Slot[]> = {} as Record<Kind, Slot[]>;
  for (const kind of ['sophia', 'nathan', ...staticIds] as Kind[]) byKind[kind] = [];
  let iFront = 0;
  let iBack = 0;
  for (const kind of plan) {
    const slot = sitsOnSeat(kind) ? frontSeats[iFront++] : backSeats[iBack++];
    if (slot) byKind[kind].push(slot);
  }

  // ---- Renderpeople scans that come with their own skeleton ----
  const skinned = (
    gltf: { scene: THREE.Group; animations: THREE.AnimationClip[] } | null,
    height: number,
    list: Slot[],
    animated: boolean,
  ): void => {
    if (!gltf || list.length === 0) return;
    const raw = gltf.scene;
    const box = skinnedBox(raw);
    const kSp = height / Math.max(0.01, box.getSize(v3).y);
    const feetDrop = box.min.y * kSp;
    const clip = gltf.animations[0] ?? null;
    for (const slot of list) {
      const person = cloneSkinned(raw);
      person.scale.setScalar(kSp);
      person.position.set(slot.x, slot.y - feetDrop, slot.z);
      const baseY = slot.y - feetDrop; // used by the reactions
      const yaw = slot.face + (rnd() - 0.5) * 0.4;
      person.rotation.y = yaw;
      tintClone(person, rnd, dim);
      setShadows(person, false, false);
      real.add(person);
      clones.push({ obj: person, index: nextIndex++, baseY, seat: seatKey(slot.x, slot.z), yaw });
      if (clip) {
        if (animated) {
          const mixer = new THREE.AnimationMixer(person);
          const action = mixer.clipAction(clip);
          action.play();
          action.time = rnd() * clip.duration;
          mixers.push({ mixer, rate: 0.85 + rnd() * 0.3 });
        } else {
          // Freeze each walker at a different moment of the walk cycle so every pose differs.
          const mixer = new THREE.AnimationMixer(person);
          const action = mixer.clipAction(clip);
          action.play();
          action.time = rnd() * clip.duration;
          mixer.update(0);
        }
      }
    }
  };
  skinned(sophiaGltf, SKINNED.sophia.h, byKind.sophia, true);
  skinned(nathanGltf, SKINNED.nathan.h, byKind.nathan, false);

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
      for (const c of clones) {
        c.obj.visible = c.index < max;
        if (c.index < max) shownSeats.add(c.seat);
      }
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
      // Cloned rigged scans: jump / lean / sway; they are all on their feet already, so a standing ovation only
      // gives them a light bounce and the clapping sway.
      for (const c of clones) {
        const p = reactionPose(c.index, rRound, rMood, rStrength, t, pose);
        c.obj.position.y = c.baseY + p.lift + 0.015 * p.rise;
        RQ.setFromAxisAngle(RUP, c.yaw);
        if (p.lean !== 0 || p.roll !== 0) RQ.multiply(RQ2.setFromAxisAngle(RX, p.lean)).multiply(RQ3.setFromAxisAngle(RZ, p.roll));
        c.obj.quaternion.copy(RQ);
      }
      // Static photo scans: one InstancedMesh per kind (128 people at ultra: cheap to rewrite while a reaction runs).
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
    cheer(strength, mood = 'point') {
      crowd.cheer(strength, mood);
    },
    ooh(strength) {
      crowd.cheer(strength, 'ooh');
    },
    update(dt: number, _ball) {
      if (real.visible) for (const m of mixers) m.mixer.update(dt * m.rate);
      crowd.update(dt);
    },
  };
}
