// Audience extras (tennis-stadiums skill): photo impostor crowd cards (one InstancedMesh whose texture cells
// are real seated scans baked into an atlas) filling the seats, Tappa 4 reactions (crowdReaction.ts: applause,
// roar, "ooh", hands on head, standing ovation; every card with its own timing and, for some, its own atlas cell)
// and optional camera flashes twinkling in the dark stands (Palazzetto notturno). If the atlas is not available
// the cards fall back to plain coloured silhouettes.
import * as THREE from 'three';
import { QUALITY } from '../config.ts';
import type { QualityTier } from './quality.ts';
import type { Slot } from './stands.ts';
import { REACTION, reactionPose, restPose, type CellPose, type EventMood, type Pose } from './crowdReaction.ts';

/**
 * Photo atlas baked from 14 scans of public/models/people: 10 x 9 cells of 192 x 240 px (tools/crowd-atlas.mjs,
 * tools/crowd-atlas.html). Cells 0..52 are the seated cards: four seated scans x 5 angles, then ten standing scans
 * cut at the hip (busts) x 3 or 4 angles. Cells 53..62 are posed arm cells of the two rigged scans (nathan, sophia):
 * hands on head, arms up cheer, nathan clapping. Cells 70..89 are the standing-ovation cells (ten standing scans,
 * full body from the knee up, 2 angles). Cells 63..69 are empty.
 */
export const ATLAS = { file: 'models/crowd/atlas.webp', cols: 10, rows: 9, cells: 90, base: 53, cellW: 192, cellH: 240 };
/**
 * Card size in metres, matched to the molded seat shell (seat pan 0.44 m above the step, backrest top at 0.85 m,
 * shell 0.44 m wide, pitch 0.52 m). The card is 1.30 m tall with its top 1.22 m above the step (local range
 * -0.08..+1.22, so only 8 cm sink into the step; the old card was 1.36 m with 0.44 m below the step and 0.8 m wide,
 * so people hung past the seats and overlapped their neighbours, owner's review 29/12):
 * - seated cells (person 0.64 of the cell wide, full height): 0.46 m wide, head 1.19 m above the step, hips on the pan;
 * - bust cells (0.52 wide, top 0.72 of the cell): 0.37 m wide; the torso is cut at the hip, lifted by `bustLift` so
 *   the cut edge sits at 0.38 m above the step (just below the seat pan 0.44 m and hidden behind the backrest of the
 *   row ahead, whose top is 0.43 m above this step) and the head at 1.29 m, level with the seated people. Before the
 *   lift the hip sat at 0.28 m and the torso looked like a person standing behind the seats (owner's review 29/12);
 * - standing-ovation cells (knee up): the card rises by `rise`, so the head lands 0.86 m above the seated head.
 */
export const CARD = { w: 0.72, h: 1.30, drop: 0.08, rise: 0.86 };
/** Bust cards only (atlas cells 20..69, scanned at the hip) are raised this much so they sit on the seat pan. */
export const BUST_LIFT = 0.1;

/** Standing scans in atlas order: first bust cell and number of angles of each (13 angles of seated scans come first). */
const STAND_KINDS: readonly { start: number; n: number }[] = [
  { start: 20, n: 3 }, // cane
  { start: 23, n: 3 }, // burgundy
  { start: 26, n: 3 }, // denim
  { start: 29, n: 3 }, // casual
  { start: 32, n: 3 }, // stride
  { start: 35, n: 3 }, // groom
  { start: 38, n: 4 }, // dennis
  { start: 42, n: 4 }, // nathan
  { start: 46, n: 4 }, // sophia
  { start: 50, n: 3 }, // fabienne
];
/** First standing-ovation cell (10 kinds x 2 angles = cells 70..89). */
export const STAND_START = 70;
/** Extra atlas cells of one card: standing ovation, hands on head, arms-up cheer, clap. A cell equal to the base
 * cell means "no such pose for this person": the card keeps its base photo. */
export type CardAlts = { stand: number; head: number; cheer: number; clap: number };

/** Half of the angles of a card map to the first angle of a 2-angle extra cell, the other half to the second. */
const half = (angle: number, n: number): number => (angle < n / 2 ? 0 : 1);

/** Atlas cells a base card can switch to for reactions (tools/crowd-atlas.html, sections 3 and 5). */
export function cardAlts(cell: number): CardAlts {
  const same: CardAlts = { stand: cell, head: cell, cheer: cell, clap: cell };
  for (let k = 0; k < STAND_KINDS.length; k++) {
    const id = STAND_KINDS[k]!;
    if (cell < id.start || cell >= id.start + id.n) continue;
    const a = cell - id.start;
    const h = half(a, id.n);
    same.stand = STAND_START + k * 2 + h;
    if (id.start === 42) {
      // nathan: hands on head 53..54, arms up 57..58, clap 61..62
      same.head = 53 + h;
      same.cheer = 57 + h;
      same.clap = 61 + h;
    } else if (id.start === 46) {
      // sophia: hands on head 55..56, arms up 59..60 (no clap cell)
      same.head = 55 + h;
      same.cheer = 59 + h;
    }
    break;
  }
  return same;
}

/** True 3D spectators (cloned animated scans and instanced photo scans) driven by the quality tier and the reactions. */
export type Spectators = {
  count: number;
  /** Show only the first `max` people; the others are hidden. */
  setVisible(max: number): void;
  /** True while the scanned person on the seat at (x, z) is shown: that seat then needs no photo card. */
  showsAt?(x: number, z: number): boolean;
  /** Start a reaction: `round` grows at every event, so next time the same person reacts differently. */
  react(round: number, mood: EventMood, strength: number): void;
  /** t < 0: everyone back at rest; else advance the running reaction to t seconds after its start. */
  advance(t: number): void;
};

/**
 * Atlas cell of every card: a shuffled bag that holds each of the `cells` cells the same number of times, so every
 * scan and angle is spread evenly across the stands. Two cards in a row never get the same cell.
 */
export function pickCells(n: number, cells: number, rnd: () => number): Float32Array {
  const out = new Float32Array(n);
  let bag: number[] = [];
  let prev = -1;
  for (let i = 0; i < n; i++) {
    if (bag.length === 0) {
      bag = Array.from({ length: cells }, (_, c) => c);
      for (let k = cells - 1; k > 0; k--) {
        const j = Math.floor(rnd() * (k + 1));
        const tmp = bag[k]!;
        bag[k] = bag[j]!;
        bag[j] = tmp;
      }
      if (bag[cells - 1] === prev) {
        const tmp = bag[cells - 1]!;
        bag[cells - 1] = bag[0]!;
        bag[0] = tmp;
      }
    }
    const c = bag.pop()!;
    out[i] = c;
    prev = c;
  }
  return out;
}

function cardTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d')!;
  // Seated spectator silhouette: head, shoulders, torso and lap. White, tinted per instance.
  g.fillStyle = '#fff';
  g.beginPath();
  g.ellipse(32, 12, 8.5, 9.5, 0, 0, Math.PI * 2); // head
  g.fill();
  g.beginPath();
  g.moveTo(8, 64);
  g.quadraticCurveTo(9, 26, 32, 23);
  g.quadraticCurveTo(55, 26, 56, 64);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(0,0,0,0.16)'; // shaded center fold so the crowd is not a flat block of colour
  g.fillRect(30, 30, 4, 34);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Mostly everyday clothes (white, navy, denim, grey, beige, burgundy, olive) with a few brighter spots.
const CARD_COLORS = [
  0xe6e1d5, 0x26364d, 0x3d5f8f, 0x8a9bb0, 0x8f2f36, 0x4f6b4a, 0xcdb993, 0x2f3a45,
  0x5b7fa8, 0xa64a3a, 0xd9d2c3, 0x3c6e6a, 0x7a5a86, 0xc98a36, 0x1f2a3a, 0x6d7b5c,
  0xb7c4d2, 0x9c3f58, 0xefe9dc, 0x2f6f8f,
];

// A seated silhouette's head sits about 0.2 m above the step (the card base is lifted in the geometry).
const CARD_LIFT = 0.2;
const FLASH_DUR = 0.14; // one camera flash lasts this long (s)

export type CrowdLook = { dim?: number; flashes?: boolean };
export type Crowd = {
  mesh: THREE.InstancedMesh; // crowd cards
  flashes: THREE.InstancedMesh | null; // camera flashes (null unless the venue asks for them)
  setQuality(tier: QualityTier): void;
  /** Night floodlights: unlit crowd cards are tinted down like the lit stands around them. */
  setNight(on: boolean): void;
  /** Start a crowd reaction: mood picks the mix (point, big, error, ooh), strength 0.4..1.4. */
  cheer(strength: number, mood?: EventMood): void;
  update(dt: number): void;
};

/** Soft four-point camera flash sprite (white core, warm halo). */
function flashTexture(): THREE.CanvasTexture {
  const S = 64;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const g = cv.getContext('2d')!;
  const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.22, 'rgba(255,250,235,0.95)');
  gr.addColorStop(0.5, 'rgba(255,235,190,0.35)');
  gr.addColorStop(1, 'rgba(255,220,160,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = 'rgba(255,255,255,0.55)';
  g.fillRect(S / 2 - 1.5, 4, 3, S - 8);
  g.fillRect(4, S / 2 - 1.5, S - 8, 3);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createCrowd(
  real: THREE.Group,
  people: Spectators,
  slots: Slot[],
  rnd: () => number,
  tier: QualityTier,
  photo: THREE.Texture | null = null,
  look: CrowdLook = {},
): Crowd {
  const dim = look.dim ?? 1; // < 1: dark-dressed crowd in the shadow of the stands
  // Every seat gets a card spectator. Seats of scanned 3D people keep their card hidden while that person is shown
  // (real.showsAt): on the low tier, where the scans are hidden, the cards fill those seats too, with no holes.
  const free = slots.slice();
  // Fixed-seed shuffle: when a quality tier shows fewer cards than free seats, the empty ones stay spread all
  // round the bowl instead of leaving a solid block at the end of the slot list.
  let mix = 0x9e3779b9;
  for (let i = free.length - 1; i > 0; i--) {
    mix = (Math.imul(mix, 1664525) + 1013904223) >>> 0;
    const j = mix % (i + 1);
    const tmp = free[i]!;
    free[i] = free[j]!;
    free[j] = tmp;
  }
  const maxCards = Math.max(...Object.values(QUALITY).map((q) => q.crowdCount));
  const n = Math.min(free.length, maxCards);
  const usePhoto = photo !== null;
  let geo: THREE.BufferGeometry;
  let mat: THREE.MeshBasicMaterial;
  const cells = usePhoto ? pickCells(n, ATLAS.base, rnd) : null;
  if (usePhoto) {
    geo = new THREE.PlaneGeometry(CARD.w, CARD.h);
    geo.translate(0, CARD.h / 2 - CARD.drop, 0);
    mat = new THREE.MeshBasicMaterial({ map: photo, alphaTest: 0.35, side: THREE.DoubleSide });
    const cols = ATLAS.cols.toFixed(1);
    const rows = ATLAS.rows.toFixed(1);
    const lastRow = (ATLAS.rows - 1).toFixed(1);
    // Each instance picks one atlas cell: patch the map UV once for all cards (one draw call). aAlt holds the four
    // reaction cells of the card (standing ovation, hands on head, arms-up cheer, clap) and aMode picks between
    // the base photo (0) and them (1 head, 2 cheer, 3 clap, 4 stand); a cell equal to the base changes nothing.
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aCell;\nattribute vec4 aAlt;\nattribute float aMode;')
        .replace(
          '#include <uv_vertex>',
          `#include <uv_vertex>
          float crowdCell = aMode < 0.5 ? aCell : aMode < 1.5 ? aAlt.y : aMode < 2.5 ? aAlt.z : aMode < 3.5 ? aAlt.w : aAlt.x;
          float crowdCol = mod( crowdCell, ${cols} );
          float crowdRow = floor( crowdCell / ${cols} );
          vMapUv = vec2( ( crowdCol + uv.x ) / ${cols}, ( ${lastRow} - crowdRow + uv.y ) / ${rows} );`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          // Bust cells (standing scans cut at the hip) sit on the seat pan; full seated cells already do.
          if ( crowdCell >= 20.0 && crowdCell < 70.0 ) transformed.y += ${BUST_LIFT.toFixed(3)};`,
        );
    };
    mat.customProgramCacheKey = () => 'crowd-photo-atlas';
  } else {
    geo = new THREE.PlaneGeometry(0.5, 0.76);
    geo.translate(0, 0.38 + CARD_LIFT, 0);
    mat = new THREE.MeshBasicMaterial({ map: cardTexture(), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide });
  }
  const cards = new THREE.InstancedMesh(geo, mat, Math.max(1, n));
  // Basic-material cards bypass the scene lights: keep the day photo colours and dim them under the night lamps.
  const dayCardColor = mat.color.clone();
  const nightCardColor = new THREE.Color().setRGB(0.29, 0.33, 0.41);
  const base: { x: number; y: number; z: number; face: number; k: number; scan: boolean }[] = [];
  const M = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const P = new THREE.Vector3();
  const S = new THREE.Vector3();
  const C = new THREE.Color();
  const Y = new THREE.Vector3(0, 1, 0);
  const step = free.length / Math.max(1, n);
  for (let i = 0; i < n; i++) {
    const s = free[Math.floor(i * step) % free.length]!;
    const child = usePhoto && rnd() < 0.055; // a few children between the adults
    const k = child ? 0.68 + rnd() * 0.06 : 0.9 + rnd() * 0.14;
    base.push({ x: s.x, y: s.y, z: s.z, face: s.face + (rnd() - 0.5) * 0.16, k, scan: s.taken === true });
    if (usePhoto) {
      const b = (0.8 + rnd() * 0.2) * dim;
      cards.setColorAt(i, C.setRGB(b * (0.97 + rnd() * 0.06), b * (0.97 + rnd() * 0.06), b * (0.94 + rnd() * 0.08)));
    } else {
      cards.setColorAt(i, C.setHex(CARD_COLORS[Math.floor(rnd() * CARD_COLORS.length)]!).multiplyScalar(dim));
    }
  }
  if (cells) geo.setAttribute('aCell', new THREE.InstancedBufferAttribute(cells, 1));
  const modes = cells ? new Float32Array(n) : null; // current reaction cell mode per card (0 base)
  const canStand = cells ? new Uint8Array(n) : null; // 1: this card has a standing-ovation photo cell
  let modeAttr: THREE.InstancedBufferAttribute | null = null;
  if (cells && modes && canStand) {
    const alt = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const a = cardAlts(cells[i]!);
      alt[i * 4] = a.stand;
      alt[i * 4 + 1] = a.head;
      alt[i * 4 + 2] = a.cheer;
      alt[i * 4 + 3] = a.clap;
      if (a.stand !== cells[i]) canStand[i] = 1;
    }
    geo.setAttribute('aAlt', new THREE.InstancedBufferAttribute(alt, 4));
    modeAttr = new THREE.InstancedBufferAttribute(modes, 1);
    geo.setAttribute('aMode', modeAttr);
  }
  cards.count = n;
  if (cards.instanceColor) cards.instanceColor.needsUpdate = true;
  cards.castShadow = false;
  cards.receiveShadow = false;
  cards.name = 'audience-cards';

  // ---- Reactions: state of the running event (t < 0: nobody is reacting) ----
  let cheerT = -1;
  let strength = 1;
  let mood: EventMood = 'point';
  let round = 0; // grows at every cheer: the same person gets a new reaction mix each time
  const pose: Pose = { lift: 0, lean: 0, roll: 0, rise: 0, clap: 0, cell: 'base', active: false };
  const AX = new THREE.Vector3(1, 0, 0);
  const AZ = new THREE.Vector3(0, 0, 1);
  const QA = new THREE.Quaternion();
  const QB = new THREE.Quaternion();
  const MODE: Record<CellPose, number> = { base: 0, head: 1, cheer: 2, clap: 3, stand: 4 };

  const writeCards = (t: number): void => {
    const visual = real.visible; // scanned people are shown: their seats stay empty behind them
    let modeDirty = false;
    for (let i = 0; i < n; i++) {
      const b = base[i]!;
      const p = t < 0 ? restPose(pose) : reactionPose(i, round, mood, strength, t, pose);
      // Standing ovation: the whole card rises on the standing photo cell. A card with only a seated photo cannot
      // stand: it stays on its seat and keeps its base cell (no photo floating in the air).
      const stand = canStand?.[i] === 1;
      const rise = stand ? p.rise : 0;
      const cell = stand ? p.cell : p.cell === 'stand' ? 'base' : p.cell;
      // Lift: jumps, bobbing, or the rise of the standing ovation.
      P.set(b.x, b.y + p.lift + CARD.rise * rise, b.z);
      Q.setFromAxisAngle(Y, b.face);
      if (p.lean !== 0 || p.roll !== 0) Q.multiply(QA.setFromAxisAngle(AX, p.lean)).multiply(QB.setFromAxisAngle(AZ, p.roll));
      const k = b.scan && visual && people.showsAt?.(b.x, b.z) ? 0 : b.k;
      S.set(k, k, k);
      M.compose(P, Q, S);
      cards.setMatrixAt(i, M);
      if (modes) {
        const m = MODE[cell];
        if (modes[i] !== m) {
          modes[i] = m;
          modeDirty = true;
        }
      }
    }
    cards.instanceMatrix.needsUpdate = true;
    if (modeDirty && modeAttr) modeAttr.needsUpdate = true;
  };
  writeCards(-1);
  cards.computeBoundingSphere(); // over the placed instances, so the whole crowd culls as one sphere

  // ---- Camera flashes twinkling in the stands (one instanced draw call) ----
  let flashes: THREE.InstancedMesh | null = null;
  const flashPos: { x: number; y: number; z: number; yaw: number; size: number }[] = [];
  const flashNext: number[] = [];
  const flashLife: number[] = [];
  const FM = new THREE.Matrix4();
  const FQ = new THREE.Quaternion();
  const FP = new THREE.Vector3();
  const FS = new THREE.Vector3();
  const FC = new THREE.Color();
  const writeFlash = (i: number, k: number, bright: number): void => {
    const f = flashPos[i]!;
    FP.set(f.x, f.y, f.z);
    FQ.setFromAxisAngle(Y, f.yaw);
    FS.set(k, k, k);
    FM.compose(FP, FQ, FS);
    flashes!.setMatrixAt(i, FM);
    flashes!.setColorAt(i, FC.setRGB(bright, bright * 0.97, bright * 0.9));
  };
  if (look.flashes && n > 0) {
    const count = Math.max(8, Math.min(32, Math.round(n * 0.011)));
    flashes = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: flashTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(1.9, 1.75, 1.45) }),
      count,
    );
    for (let i = 0; i < count; i++) {
      const s = free[Math.floor(rnd() * free.length)]!;
      flashPos.push({ x: s.x + Math.sin(s.face) * 0.42, y: s.y + 1.08 + rnd() * 0.32, z: s.z + Math.cos(s.face) * 0.42, yaw: s.face, size: 0.5 + rnd() * 0.55 });
      flashNext.push(0.2 + rnd() * 2.6);
      flashLife.push(-1);
      writeFlash(i, 0, 0);
    }
    flashes.instanceMatrix.needsUpdate = true;
    if (flashes.instanceColor) flashes.instanceColor.needsUpdate = true;
    flashes.castShadow = false;
    flashes.frustumCulled = false;
    flashes.name = 'audience-flashes';
  }
  const stepFlashes = (dt: number): void => {
    if (!flashes) return;
    let dirty = false;
    for (let i = 0; i < flashPos.length; i++) {
      const life = flashLife[i]!;
      if (life >= 0) {
        const t = life + dt;
        if (t >= FLASH_DUR) {
          flashLife[i] = -1;
          flashNext[i] = 0.35 + rnd() * rnd() * 3.2;
          writeFlash(i, 0, 0);
        } else {
          flashLife[i] = t;
          const u = t / FLASH_DUR;
          writeFlash(i, flashPos[i]!.size * (0.55 + 0.8 * u), 0.35 + 1.6 * Math.sin(Math.PI * u));
        }
        dirty = true;
      } else {
        const tn = flashNext[i]! - dt;
        if (tn <= 0) {
          flashLife[i] = 0;
          writeFlash(i, flashPos[i]!.size * 0.55, 0.4);
          dirty = true;
        } else {
          flashNext[i] = tn;
        }
      }
    }
    if (dirty) {
      flashes.instanceMatrix.needsUpdate = true;
      if (flashes.instanceColor) flashes.instanceColor.needsUpdate = true;
    }
  };

  const applyTier = (t: QualityTier): void => {
    // Cards fill the stands on every tier; scanned people join the front rows on medium and high.
    cards.count = Math.min(n, QUALITY[t].crowdCount);
    cards.visible = cards.count > 0;
    real.visible = QUALITY[t].realCrowd > 0;
    people.setVisible(QUALITY[t].realCrowd);
    writeCards(cheerT); // hide the cards of the seats whose scanned person is shown (or bring them back)
  };
  applyTier(tier);

  return {
    mesh: cards,
    flashes,
    setQuality: applyTier,
    setNight(on) {
      mat.color.copy(on ? nightCardColor : dayCardColor);
    },
    cheer(strengthArg, moodArg = 'point') {
      strength = Math.max(0.4, Math.min(1.4, strengthArg));
      mood = moodArg;
      round++;
      cheerT = 0;
      people.react(round, mood, strength);
      if (flashes) {
        for (let k = 0; k < 6; k++) flashLife[Math.floor(rnd() * flashPos.length)] = 0; // a burst of flashes
      }
    },
    update(dt) {
      stepFlashes(dt);
      if (cheerT < 0) return;
      cheerT += dt;
      people.advance(cheerT);
      if (cards.visible) writeCards(cheerT);
      if (cheerT >= REACTION.maxTime) {
        people.advance(-1);
        writeCards(-1);
        cheerT = -1;
      }
    },
  };
}
