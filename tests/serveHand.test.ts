import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { createMocapDriver } from '../src/render/mocapPlayer.ts';
import type { ClipSet } from '../src/render/mocapClips.ts';
import { createRetargeter } from '../src/render/retarget.ts';
import { attachHands } from '../src/render/hands.ts';
import { gltfLoader } from '../src/render/gltf.ts';
import { createKeyboard } from '../src/input/keyboard.ts';
import { createGamepad } from '../src/input/gamepad.ts';
import { SERVE_T, serveBounceBall, serveTossBall, type ServeBall } from '../src/sim/serve.ts';
import { BALL_RADIUS } from '../src/sim/ball.ts';
import { PLAYER, SERVE } from '../src/config.ts';
import { newMatchState } from '../src/sim/match.ts';
import { dirOf, serveGeometry } from '../src/sim/rules.ts';

const strokes = JSON.parse(readFileSync(new URL('../public/mocap/strokes.json', import.meta.url), 'utf8')) as ClipSet;
const T = SERVE.toss;
const G = 9.81;
const bounceY = (u: number): number => {
  const P = SERVE_T.bouncePeriod;
  return Math.max(BALL_RADIUS, u <= P / 2 ? T.bounceApex - 0.5 * G * u * u : T.bounceApex - 0.5 * G * (P - u) * (P - u));
};
const serveReq = (t: number, serveToss: number, y: number) => ({
  t, x: -12.35, z: 1.6, facing: 1 as const, backhand: 2 as const, swingT: -1, serveT: 0, incoming: false, stroke: 'serve' as const,
  serveToss, ball: { x: -12.35 + T.handFront, y, z: 1.6 + T.handSide },
});
const liftY = (tt: number): number => {
  const uu = Math.min(1, Math.max(0, tt / T.releaseDelay));
  return T.bounceApex + (T.releaseY - T.bounceApex) * uu * uu * (3 - 2 * uu);
};

test('M5 fix keyboard: ArrowUp (or W) tosses the ball like E / Enter; key repeat does not toss again', () => {
  const mk = () => {
    const h: Record<string, (e: unknown) => void> = {};
    const target = { addEventListener: (n: string, f: (e: unknown) => void) => { h[n] = f; }, removeEventListener: () => {} };
    const k = createKeyboard(target as unknown as Window);
    return { k, fire: (code: string, repeat = false) => h.keydown?.({ code, repeat, preventDefault() {} }), up: (code: string) => h.keyup?.({ code, preventDefault() {} }) };
  };
  const a = mk();
  assert.equal(a.k.consumeToss(), false);
  a.fire('ArrowUp');
  assert.equal(a.k.consumeToss(), true, 'ArrowUp starts the toss');
  assert.equal(a.k.consumeToss(), false, 'one toss per press');
  a.fire('ArrowUp', true);
  assert.equal(a.k.consumeToss(), false, 'auto-repeat while held does not toss again');
  a.up('ArrowUp');
  a.fire('ArrowUp');
  assert.equal(a.k.consumeToss(), true, 'a second press tosses again');
  for (const key of ['KeyW', 'KeyE', 'Enter']) {
    const b = mk();
    b.fire(key);
    assert.equal(b.k.consumeToss(), true, `${key} tosses`);
  }
  const c = mk();
  c.fire('ArrowDown');
  assert.equal(c.k.consumeToss(), false, 'other arrows do not toss');
});

test('M5 fix joystick: stick (or D-pad) up tosses once; RB still tosses; a stick held from the menu does not toss', () => {
  const pad = { id: 'fake pad', connected: true, mapping: 'standard', axes: [0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })) };
  const desc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [pad] }, configurable: true });
  try {
    const g = createGamepad();
    g.poll(16, 'menu');
    pad.axes[1] = -1; // stick up in the menu (entry that comes before game mode)
    g.poll(16, 'menu');
    g.poll(16, 'game'); // menu -> game with the stick still up: must not toss
    assert.equal(g.consumeToss(), false, 'stick held from the menu does not toss');
    g.poll(16, 'game');
    assert.equal(g.consumeToss(), false, 'held stick does not repeat the toss');
    pad.axes[1] = 0;
    g.poll(16, 'game');
    pad.axes[1] = -1; // fresh push up in game
    g.poll(16, 'game');
    assert.equal(g.consumeToss(), true, 'stick up tosses the ball');
    g.poll(16, 'game');
    assert.equal(g.consumeToss(), false);
    pad.axes[1] = 0;
    g.poll(16, 'game');
    pad.buttons[12].pressed = true; // D-pad up
    g.poll(16, 'game');
    assert.equal(g.consumeToss(), true, 'D-pad up tosses the ball');
    pad.buttons[12].pressed = false;
    g.poll(16, 'game');
    pad.axes[1] = 1; // stick down: no toss
    g.poll(16, 'game');
    assert.equal(g.consumeToss(), false);
    pad.axes[1] = 0;
    g.poll(16, 'game');
    pad.buttons[5].pressed = true; // RB / R1
    g.poll(16, 'game');
    assert.equal(g.consumeToss(), true, 'RB still tosses');
  } finally {
    if (desc) Object.defineProperty(globalThis, 'navigator', desc);
  }
});

test('M5 fix ball in hand: the bounce position is where the serve clip holds the ball, and the hand can reach it', () => {
  assert.ok(T.handFront > 0.2 && T.handFront < 0.5, `handFront ${T.handFront}`);
  assert.ok(T.handSide > 0.02 && T.handSide < 0.3, `handSide ${T.handSide} (slightly across the body, as in the clip)`);
  assert.ok(T.bounceApex > 0.85 && T.bounceApex < 1.05, `bounce apex ${T.bounceApex}`);
  // the waiting ball, the toss start and the point reset all put the ball at the same spot
  const out: ServeBall = { p: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 } };
  const geo = serveGeometry(0, 0);
  const sx = PLAYER.x, dir = dirOf(0), sz = geo.serverZ;
  serveBounceBall(0, sx, sz, dir, out);
  const bounce0 = { ...out.p };
  const s = newMatchState(1, 'normal');
  assert.ok(Math.abs(s.ball.p.x - bounce0.x) < 1e-9 && Math.abs(s.ball.p.y - bounce0.y) < 1e-9 && Math.abs(s.ball.p.z - bounce0.z) < 1e-9, 'the point starts where the bounce starts');
  serveTossBall(0, sx, sz, dir, out);
  assert.ok(Math.abs(out.p.x - bounce0.x) < 1e-9 && Math.abs(out.p.y - bounce0.y) < 1e-9 && Math.abs(out.p.z - bounce0.z) < 1e-9, 'toss starts from the bounce top');
  // the clip's left arm reaches the ball at the bounce and at the release (shoulder -> elbow -> wrist length)
  const clip = strokes.clips.serve;
  const J = strokes.joints;
  const at = (t: number) => {
    const i = Math.max(0, Math.min(clip.frames.length - 1, Math.round((clip.impact! + t) * strokes.fps)));
    const g = (name: string): [number, number, number] => { const k = J.indexOf(name) * 3; return [clip.frames[i][k] / 1000, clip.frames[i][k + 1] / 1000, clip.frames[i][k + 2] / 1000]; };
    return { hips: g('hips'), S: g('lShoulder'), E: g('lElbow'), W: g('lWrist') };
  };
  const reach = (f: { S: number[]; E: number[]; W: number[] }): number => Math.hypot(f.E[0] - f.S[0], f.E[1] - f.S[1], f.E[2] - f.S[2]) + Math.hypot(f.W[0] - f.E[0], f.W[1] - f.E[1], f.W[2] - f.E[2]);
  // bounce: hand holds the ball at the top of the bounce (clip pose at clipStart)
  let f = at(T.clipStart);
  let target = [T.handFront + f.hips[0], T.bounceApex, T.handSide + f.hips[2]];
  assert.ok(Math.hypot(target[0] - f.S[0], target[1] - f.S[1], target[2] - f.S[2]) < reach(f), 'bounce: the left arm reaches the ball');
  // release: the ball at releaseY is still within reach of the popped-up toss arm (clip at the release time)
  const ctRel = T.clipStart + T.releaseDelay * SERVE_T.rate;
  f = at(ctRel);
  target = [T.handFront + f.hips[0], T.releaseY, T.handSide + f.hips[2]];
  const dRel = Math.hypot(target[0] - f.S[0], target[1] - f.S[1], target[2] - f.S[2]);
  // reach is shoulder -> wrist; the palm sits 8 cm further along the hand (see palmOnBall in mocapPlayer.ts)
  assert.ok(dRel < reach(f) + 0.08, `release: arm + palm ${(reach(f) + 0.08).toFixed(2)} m vs ball ${dRel.toFixed(2)} m from the shoulder`);
});

test('M5 fix hand on ball: the driver asks the rig for the left palm on the ball (bounce top, push, drop; toss lift)', () => {
  const d = createMocapDriver(strokes);
  let u = 0;
  for (const step of [0, 0.06, 0.14, 0.3, 0.43]) {
    u = step;
    const y = bounceY(u);
    const r = d.update(serveReq(1 + u, -1, y));
    const h = r.aim?.hold;
    assert.ok(h, 'bounce: the hand is asked to hold the ball');
    assert.ok(Math.abs(h![0] - T.handFront) < 1e-9 && Math.abs(h![2] - T.handSide) < 1e-9, 'under the hand, in front and slightly across');
    assert.ok(Math.abs(h![1] - Math.max(y, T.bounceApex - 0.04)) < 1e-9, 'palm on the ball at the top, 4 cm push while it drops');
    assert.equal(r.aim?.holdW, 1);
    assert.equal(r.aim?.target, null, 'no racket aim during the bounce');
  }
  assert.ok(u > 0, 'bounce samples run');
  // toss: the palm lifts the ball to the release, then the hand opens (holdW fades) and lets the ball go
  const d2 = createMocapDriver(strokes);
  for (const tt of [0, 0.1, 0.2, 0.3, 0.4, 0.5]) {
    const y = liftY(tt);
    const r = d2.update(serveReq(2 + tt, tt, y));
    const h = r.aim?.hold;
    assert.ok(h && r.aim?.holdW === 1, `t = ${tt}: palm on the ball`);
    assert.ok(Math.abs(h![0] - T.handFront) < 1e-9 && Math.abs(h![1] - y) < 1e-9 && Math.abs(h![2] - T.handSide) < 1e-9, 'hold follows the lifted ball');
  }
  const mid = d2.update(serveReq(2.56, T.releaseDelay - 0.04, liftY(T.releaseDelay - 0.04)));
  assert.ok(mid.aim?.holdW !== undefined && mid.aim.holdW > 0.3 && mid.aim.holdW < 0.7, `last 8 cm: the hand opens (holdW ${mid.aim?.holdW})`);
  const rel = d2.update(serveReq(2.65, T.releaseDelay + 0.05, T.releaseY + 0.1));
  assert.equal(rel.aim?.hold ?? null, null, 'after the release the hand is free');
  assert.ok(rel.aim !== undefined, 'the aim object still reaches the rig (so the hand pose stays open)');
});

// GLB senza texture: in Node bastano scheletro e ossa (come in tests/mocapVolley.test.ts).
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

async function withRig(fn: (rig: ReturnType<typeof createRetargeter>, model: THREE.Object3D, toModel: (x: number, y: number, z: number) => [number, number, number], mw: number) => void): Promise<void> {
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
    fn(rig, model, toModel, mw);
  } finally {
    g.fetch = realFetch; g.Request = RealRequest; g.ProgressEvent = RealProgress;
  }
}

test('M5 fix hand on ball: on the real rig the left palm reaches the ball at the bounce top and through the toss lift', async () => {
  await withRig((rig, model, toModel, mw) => {
    const palm = model.getObjectByName('hand_L');
    assert.ok(palm, 'palm bone found (hands.glb)');
    const want = new THREE.Vector3();
    const got = new THREE.Vector3();
    const apply = (frame: Parameters<typeof rig.apply>[0], bx: number, by: number, bz: number): void => {
      rig.apply(frame, { travel: false, aim: { target: null, w: 0, twoHand: false, hold: toModel(bx, by, bz), holdW: 1 } });
      model.updateMatrixWorld(true);
    };
    const errM = (bx: number, by: number, bz: number): number => {
      palm!.getWorldPosition(got);
      want.set(...toModel(bx, by, bz));
      return got.distanceTo(want) / mw;
    };
    const d = createMocapDriver(strokes);
    // bounce top
    apply(d.update(serveReq(1, -1, T.bounceApex)).frame!, T.handFront, T.bounceApex, T.handSide);
    const eTop = errM(T.handFront, T.bounceApex, T.handSide);
    assert.ok(eTop < 0.05, `bounce top: palm on the ball (error ${(eTop * 100).toFixed(1)} cm)`);
    // low ball: the palm stays near the bounce top (it lets the ball drop)
    apply(d.update(serveReq(1.4, -1, 0.1)).frame!, T.handFront, T.bounceApex - 0.04, T.handSide);
    palm!.getWorldPosition(got);
    const palmY = got.y / mw;
    assert.ok(palmY > T.bounceApex - 0.12 && palmY < T.bounceApex + 0.12, `while the ball is low the hand stays up (palm y ${palmY.toFixed(2)} m)`);
    // toss lift
    const d2 = createMocapDriver(strokes);
    let worst = 0;
    for (const tt of [0, 0.1, 0.2, 0.3, 0.4, 0.5]) {
      const y = liftY(tt);
      apply(d2.update(serveReq(2 + tt, tt, y)).frame!, T.handFront, y, T.handSide);
      const e = errM(T.handFront, y, T.handSide);
      if (e > worst) worst = e;
    }
    assert.ok(worst < 0.06, `toss lift: palm on the ball for the whole lift (worst error ${(worst * 100).toFixed(1)} cm)`);
  });
});
