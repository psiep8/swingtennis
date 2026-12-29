import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { gltfLoader } from '../src/render/gltf.ts';
import { attachHands } from '../src/render/hands.ts';
import type { ClipSet } from '../src/render/mocapClips.ts';
import { createMocapDriver } from '../src/render/mocapPlayer.ts';
import { createRetargeter } from '../src/render/retarget.ts';
import type { StrokeName } from '../src/sim/stroke.ts';

const load = (f: string): ClipSet => JSON.parse(readFileSync(new URL(`../public/mocap/${f}`, import.meta.url), 'utf8')) as ClipSet;
const strokes = load('strokes.json');

// GLB senza texture: in Node bastano scheletro e ossa.
function strippedGlb(path: string): ArrayBuffer {
  const buf = readFileSync(path);
  const jl = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jl).toString('utf8')) as {
    images?: unknown[]; textures?: unknown[]; samplers?: unknown[];
    materials?: { pbrMetallicRoughness?: { baseColorTexture?: unknown; metallicRoughnessTexture?: unknown }; normalTexture?: unknown; emissiveTexture?: unknown; occlusionTexture?: unknown }[];
  };
  delete json.images; delete json.textures; delete json.samplers;
  for (const m of json.materials ?? []) {
    if (m.pbrMetallicRoughness) {
      delete m.pbrMetallicRoughness.baseColorTexture;
      delete m.pbrMetallicRoughness.metallicRoughnessTexture;
    }
    delete m.normalTexture; delete m.emissiveTexture; delete m.occlusionTexture;
  }
  const js0 = Buffer.from(JSON.stringify(json));
  const js = Buffer.concat([js0, Buffer.alloc((4 - (js0.length % 4)) % 4, 0x20)]);
  const tail = buf.subarray(20 + jl);
  const header = Buffer.alloc(20);
  header.write('glTF', 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(20 + js.length + tail.length, 8); header.writeUInt32LE(js.length, 12); header.write('JSON', 16);
  const ab = Buffer.concat([header, js, tail]);
  return ab.buffer.slice(ab.byteOffset, ab.byteOffset + ab.byteLength) as ArrayBuffer;
}

async function withRig(fn: (rig: ReturnType<typeof createRetargeter>, model: THREE.Object3D, toModel: (x: number, y: number, z: number) => [number, number, number]) => void): Promise<void> {
  const base = 'http://local.test/';
  const files: Record<string, ArrayBuffer> = {
    'models/characters/hands.glb': strippedGlb('public/models/characters/hands.glb'),
    'models/player.glb': strippedGlb('public/models/player.glb'),
  };
  const g = globalThis as unknown as { fetch: unknown; Request: unknown; ProgressEvent: unknown };
  const realFetch = g.fetch, RealRequest = g.Request, RealProgress = g.ProgressEvent;
  g.fetch = async (u: unknown): Promise<Response> => {
    const url = typeof u === 'string' ? u : (u as { url: string }).url;
    const key = Object.keys(files).find((k) => url.endsWith(k));
    if (!key) throw new Error(`fetch inattesa: ${url}`);
    return new Response(files[key]!.slice(0));
  };
  g.Request = class extends (RealRequest as new (input: string | Request, init?: RequestInit) => Request) {
    constructor(input: string | Request, init?: RequestInit) {
      super(typeof input === 'string' && !/^[a-z]+:/i.test(input) ? base + input : input, init);
    }
  };
  g.ProgressEvent = class extends Event {
    constructor(type: string, init?: Record<string, unknown>) { super(type); Object.assign(this, init); }
  };
  try {
    const model = (await gltfLoader().loadAsync(`${base}models/player.glb`)).scene;
    model.updateMatrixWorld(true);
    const rig = createRetargeter(model);
    const box = new THREE.Box3().setFromObject(model);
    const mw = (box.max.y - box.min.y) / 1.8;
    const hands = await attachHands(model, { scale: 1 / mw });
    rig.setHands(hands.rest);
    const toModel = (x: number, y: number, z: number): [number, number, number] => [-z * mw, y * mw, x * mw];
    fn(rig, model, toModel);
  } finally {
    g.fetch = realFetch; g.Request = RealRequest; g.ProgressEvent = RealProgress;
  }
}

/** Elbow position (LeftForeArm / RightForeArm bone) in metres. */
function elbowPos(model: THREE.Object3D, side: 'Left' | 'Right'): THREE.Vector3 {
  let b: THREE.Object3D | undefined;
  model.traverse((o) => { if ((o as THREE.Bone).isBone && o.name === `${side}ForeArm`) b = o; });
  return b!.getWorldPosition(new THREE.Vector3());
}

const DT = 1 / 240;
const X = -12.35;

// M5 fix: la preparazione della volée di rovescio è il rovescio a due mani (left hand on the handle); lo swing è
// volleyBh (una mano). Prima la sinistra lasciava il manico di colpo al primo frame di swing (gomito sinistro sul
// rig: 20 cm in un passo da 1/240 s). Ora la presa sfuma lungo lo stesso cross-fade (12 cm): misurato 3,1-3,4 cm.
test('volleyBh: hand-over from the two-handed preparation to the one-hand swing without a left elbow jump', async () => {
  await withRig((rig, model, toModel) => {
    for (const [y, z] of [[0.9, -0.15], [1.2, -0.3], [1.5, -0.4]] as const) {
      const d = createMocapDriver(strokes);
      let t = 0, bx = X + 8;
      const apply = (r: ReturnType<typeof d.update>): void => {
        if (!r.frame) return;
        const aim = r.aim && { ...r.aim, target: r.aim.target ? toModel(r.aim.target[0], r.aim.target[1], r.aim.target[2]) : null };
        rig.apply(r.frame, { travel: false, aim });
        model.updateMatrixWorld(true);
      };
      // Preparation: incoming ball at 9 m/s; the driver uses the two-handed backhand clip on the left side.
      for (let i = 0; i < 80; i++) {
        t += DT;
        const r = d.update({ t, x: X, z: 0, facing: 1, backhand: 2, swingT: -1, serveT: -1, incoming: true, stroke: 'volleyBh' as StrokeName, ball: { x: (bx -= 9 * DT), y, z } });
        apply(r);
        if ((bx - (X + 0.55)) / 9 < 0.35) break;
      }
      let pL = elbowPos(model, 'Left'), pR = elbowPos(model, 'Right');
      let maxL = 0, maxR = 0, atL = 0;
      for (let i = 0; i <= Math.round(0.4 * 240); i++) {
        t += DT;
        const r = d.update({ t, x: X, z: 0, facing: 1, backhand: 2, swingT: i * DT, serveT: -1, incoming: false, stroke: 'volleyBh' as StrokeName, ball: { x: X + 1, y, z } });
        apply(r);
        if (!r.frame) continue;
        const cL = elbowPos(model, 'Left'), cR = elbowPos(model, 'Right');
        const l = cL.distanceTo(pL), rr = cR.distanceTo(pR);
        if (l > maxL) { maxL = l; atL = i * DT; }
        maxR = Math.max(maxR, rr);
        pL = cL; pR = cR;
      }
      assert.ok(maxL < 0.05, `left elbow at most 5 cm per step through the hand-over, ball y ${y} z ${z} (worst ${(maxL * 100).toFixed(1)} cm at swingT ${atL.toFixed(3)})`);
      assert.ok(maxR < 0.1, `right elbow at most 10 cm per step, ball y ${y} z ${z} (worst ${(maxR * 100).toFixed(1)} cm)`);
    }
    // Two smash swings one after the other on the same rig: the aim window must open clean the second time too
    // (before, the aimer kept «open» between strokes and the right elbow jumped 28 cm at the second opening).
    const y = 2.0, z = 0.3;
    const d = createMocapDriver(strokes);
    let t = 0;
    const apply = (r: ReturnType<typeof d.update>): void => {
      if (!r.frame) return;
      const aim = r.aim && { ...r.aim, target: r.aim.target ? toModel(r.aim.target[0], r.aim.target[1], r.aim.target[2]) : null };
      rig.apply(r.frame, { travel: false, aim });
      model.updateMatrixWorld(true);
    };
    for (let rep = 0; rep < 2; rep++) {
      let bx = X + 8, pR: THREE.Vector3 | null = null, maxOpen = 0;
      for (let i = 0; i < 60; i++) {
        t += DT;
        apply(d.update({ t, x: X, z: 0, facing: 1, backhand: 2, swingT: -1, serveT: -1, incoming: true, stroke: 'smash' as StrokeName, ball: { x: (bx -= 9 * DT), y, z } }));
        if ((bx - (X + 0.55)) / 9 < 0.35) break;
      }
      for (let i = 0; i <= Math.round(0.45 * 240); i++) {
        t += DT;
        apply(d.update({ t, x: X, z: 0, facing: 1, backhand: 2, swingT: i * DT, serveT: -1, incoming: false, stroke: 'smash' as StrokeName, ball: { x: X + 1, y, z } }));
        const cR = elbowPos(model, 'Right');
        if (pR) maxOpen = Math.max(maxOpen, cR.distanceTo(pR));
        pR = cR;
      }
      assert.ok(maxOpen < 0.08, `smash ${rep + 1}: right elbow at most 8 cm per step (worst ${(maxOpen * 100).toFixed(1)} cm)`);
    }
  });
});
