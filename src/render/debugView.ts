// Debug view (MOVIMENTO-REALE.md, P6): owns the overlay canvas and the per-player state (footprint trackers, swing
// samples, peak timing); the drawings are in debugDraw.ts. It only reads the character rigs and the court state: it
// never changes the game. Toggle: key G or ?debug=1.
import * as THREE from 'three';
import {
  createFootTracker, stepSampler, swingPeaks, yawOf,
  type SamplerState, type SwingPeaks, type SwingSample,
} from './debugMath.ts';
import { drawOverlay } from './debugDraw.ts';
import { BONE_NAMES, type Rig, type SideView } from './debugTheme.ts';

export type DebugPlayer = { root: THREE.Object3D; hands: THREE.Object3D };
export type DebugFrame = {
  camera: THREE.PerspectiveCamera; w: number; h: number;
  live: boolean; t: number; speed: number; phase: string;
  players: [DebugPlayer, DebugPlayer];
  ball: { x: number; y: number; z: number };
  hit?: { by: number; t: number; stroke: string } | null;
};
/** Snapshot for development checks (window.debug.stats()). */
export type DebugStats = {
  speed: number; plants: number; steps: number; lastStep: number | null; lastStride: number | null;
  sample: SwingSample | null; peaks: SwingPeaks | null;
};
export type DebugView = { toggle(): boolean; readonly visible: boolean; update(f: DebugFrame): void; stats(): [DebugStats, DebugStats]; dispose(): void };

const L_TOE = BONE_NAMES.indexOf('LeftToeBase'), R_TOE = BONE_NAMES.indexOf('RightToeBase');
const HIP_L = 10, HIP_R = 13, SH_L = 4, SH_R = 7, HAND = 9;

type SideState = SideView & { sampler: SamplerState; pending: { t: number; stroke: string } | null; t: number; live: boolean };

export function createDebugView(): DebugView {
  const canvas = document.createElement('canvas');
  canvas.id = 'debug-overlay';
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:36;display:none;';
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d')!;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let visible = false;
  const rigs = new WeakMap<THREE.Object3D, Rig>();
  const newSide = (): SideState => ({
    tracker: createFootTracker(), sampler: null, samples: [], sample: null, hits: [], peaks: null,
    x: NaN, z: NaN, t: NaN, speed: 0, live: true, pending: null,
  });
  const sides: SideState[] = [newSide(), newSide()];
  const A = new THREE.Vector3(), B = new THREE.Vector3();

  const rigOf = (p: DebugPlayer): Rig => {
    let rig = rigs.get(p.root);
    if (!rig) {
      rig = { bones: BONE_NAMES.map((n) => p.root.getObjectByName(n) ?? null), racket: null };
      rigs.set(p.root, rig);
    }
    // The grip socket hangs from the palm bone inside the rig; the racket is its only child (hands.root holds the meshes).
    if (!rig.racket) rig.racket = (p.root.getObjectByName('gripSocketR') ?? p.hands.getObjectByName('gripSocketR'))?.children[0] ?? null;
    return rig;
  };
  const world = (o: THREE.Object3D): { x: number; y: number; z: number } => {
    o.getWorldPosition(A);
    return { x: A.x, y: A.y, z: A.z };
  };

  /** One frame: refresh the state of both players, then draw the overlay. */
  const update = (f: DebugFrame): void => {
    if (f.w * dpr !== canvas.width || f.h * dpr !== canvas.height) {
      canvas.width = Math.round(f.w * dpr);
      canvas.height = Math.round(f.h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, f.w, f.h);
    const now: Rig[] = [rigOf(f.players[0]), rigOf(f.players[1])];
    for (let i = 0; i < 2; i++) {
      const s = sides[i]!, p = f.players[i]!, rig = now[i]!;
      const dt = f.t - s.t;
      const jump = Math.hypot(p.root.position.x - s.x, p.root.position.z - s.z);
      // New point, replay start, pause or lag: forget the previous motion.
      const fresh = !(dt > 1e-4 && dt < 0.25) || jump > 1.5 || f.live !== s.live;
      if (f.live !== s.live) {
        s.hits.length = 0;
        s.peaks = null;
        s.pending = null;
      }
      s.live = f.live;
      if (fresh) {
        s.tracker.reset();
        s.sampler = null;
        s.samples.length = 0;
        s.speed = 0;
      } else s.speed = s.speed * 0.6 + (jump / dt) * 0.4;
      s.x = p.root.position.x;
      s.z = p.root.position.z;
      s.t = f.t;
      const b = rig.bones;
      const lf = b[L_TOE], rf = b[R_TOE];
      if (lf && rf) s.tracker.update(f.t, world(lf), world(rf));
      const hipL = b[HIP_L], hipR = b[HIP_R], shL = b[SH_L], shR = b[SH_R], hand = b[HAND];
      if (hipL && hipR && shL && shR && hand) {
        const hl = world(hipL), hr = world(hipR), sl = world(shL), sr = world(shR), hd = world(hand);
        let tip = hd;
        if (rig.racket) {
          rig.racket.localToWorld(B.set(0, 0.605, 0)); // socket -> racket tip
          tip = { x: B.x, y: B.y, z: B.z };
        }
        const r = stepSampler(s.sampler, f.t, yawOf(hl, hr), yawOf(sl, sr), hd, tip);
        s.sampler = r.state;
        s.sample = r.sample;
        if (r.sample) s.samples.push(r.sample);
      }
      while (s.samples.length > 0 && s.samples[0]!.t < f.t - 2.2) s.samples.shift();
      if (f.live && f.hit && f.hit.by === i) {
        s.hits.push({ t: f.hit.t, stroke: f.hit.stroke });
        s.pending = { t: f.hit.t, stroke: f.hit.stroke };
      }
      while (s.hits.length > 0 && s.hits[0]!.t < f.t - 4) s.hits.shift();
      if (s.pending && f.t >= s.pending.t + 0.35) {
        const pk = swingPeaks(s.samples, s.pending.t);
        if (pk) s.peaks = { peaks: pk, t: s.pending.t, stroke: s.pending.stroke };
        s.pending = null;
      }
    }
    drawOverlay(ctx, f, now, sides);
  };

  const stats = (): [DebugStats, DebugStats] => {
    const one = (s: SideState): DebugStats => {
      const steps = s.tracker.plants.filter((p) => p.kind === 'step');
      let lastStep: number | null = null, lastStride: number | null = null;
      for (let k = steps.length - 1; k >= 0 && (lastStep === null || lastStride === null); k--) {
        if (lastStep === null && steps[k]!.step !== null) lastStep = steps[k]!.step;
        if (lastStride === null && steps[k]!.stride !== null) lastStride = steps[k]!.stride;
      }
      return { speed: s.speed, plants: s.tracker.plants.length, steps: steps.length, lastStep, lastStride, sample: s.sample, peaks: s.peaks?.peaks ?? null };
    };
    return [one(sides[0]!), one(sides[1]!)];
  };

  return {
    get visible() {
      return visible;
    },
    toggle() {
      visible = !visible;
      canvas.style.display = visible ? 'block' : 'none';
      // Hidden and shown again: start from clean trackers (old footprints would be stale).
      for (const s of sides) {
        s.tracker.reset();
        s.sampler = null;
        s.samples.length = 0;
        s.sample = null;
        s.hits.length = 0;
        s.pending = null;
        s.peaks = null;
        s.t = NaN;
        s.x = NaN;
        s.z = NaN;
      }
      return visible;
    },
    update,
    stats,
    dispose() {
      canvas.remove();
    },
  };
}
