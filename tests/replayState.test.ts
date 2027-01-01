import { readApp } from './sorgenti.ts';
// Replay at 0.25x: the player view restarts from the state shown live at the window start, and the replay
// feeds the views the same inputs as live (mood, slide, recorded ball). Pure state snapshots + wiring checks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createLegMixer } from '../src/render/bodyFrame.ts';
import type { ClipSet } from '../src/render/mocapClips.ts';
import { createMocapDriver } from '../src/render/mocapPlayer.ts';
import { poseFor } from '../src/render/poses.ts';
import { createStrideDriver, strideFrame, type StrideDriver, type StrideFeet, type StrideInput } from '../src/render/stride.ts';

const dt = 1 / 60;
const load = (f: string): ClipSet => JSON.parse(readFileSync(new URL(`../public/mocap/${f}`, import.meta.url), 'utf8')) as ClipSet;
const read = (f: string): string => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('replay state: stride driver snapshot/restore continues exactly like the same driver', () => {
  const move = (d: StrideDriver, t0: number, dir: number): { out: StrideFeet[]; t: number } => {
    let t = t0;
    let z = 0;
    const out: StrideFeet[] = [];
    const inp = (o: Partial<StrideInput>): StrideInput => ({ t, x: 0, z, vx: 0, vz: 0, urg: 0.8, ...o });
    out.push(d.update(inp({}))); // start
    for (let i = 0; i < 9; i++) out.push(d.update(inp({ t: (t += dt), hop: 0.15 * (1 - (i + 1) / 10) })));
    out.push(d.update(inp({ t: (t += dt), land: 0.18 })));
    for (let i = 0; i < 8; i++) out.push(d.update(inp({ t: (t += dt), land: Math.max(0, 0.18 - (i + 1) * dt) })));
    for (let i = 0; i < 30; i++) {
      const v = dir * Math.min(4.5, 20 * (i + 1) * dt);
      z += v * dt;
      out.push(d.update(inp({ t: (t += dt), vz: v })));
    }
    return { out, t };
  };
  const a = createStrideDriver();
  const b = createStrideDriver();
  const first = move(a, 0, 1);
  const snap = a.snapshot();
  const second = move(a, first.t, 1);
  move(b, 0, -1); // a different history must not matter after restore
  b.restore(snap);
  const again = move(b, first.t, 1);
  assert.deepEqual(again.out, second.out, 'restored stride driver follows the exact same steps');
  assert.notDeepEqual(second.out, first.out, 'the continuation is not trivially constant');
});

test('replay state: leg mixer snapshot/restore keeps the cross-fade (key, previous frame, progress)', () => {
  const feet = (zr: number, zl: number): StrideFeet => ({ r: { x: 0.1, y: 0.1, z: zr }, l: { x: 0.05, y: 0.1, z: zl }, hipY: 0.9, settled: true, phase: 0 });
  const base = { t: 0, vz: 0, swingT: -1, swingKind: 'rally' as const, swingSide: 1 as const, ballY: 0.95, ballZ: 0.2, serveT: -1, hop: 0, mood: 'none' as const, moodT: 0 };
  const f1 = strideFrame(poseFor({ ...base, feet: feet(0.2, -0.2) }));
  const f2 = strideFrame(poseFor({ ...base, vz: 3, feet: feet(0.35, -0.15) }));
  const a = createLegMixer();
  const b = createLegMixer();
  for (let i = 0; i < 4; i++) a.mix('stride', f1, dt);
  a.mix('clip', f2, dt); // start the cross-fade
  a.mix('clip', f2, dt);
  const snap = a.snapshot();
  const rest: unknown[] = [];
  for (let i = 0; i < 8; i++) rest.push(a.mix('clip', f2, dt));
  for (let i = 0; i < 3; i++) b.mix('clip', f1, dt);
  b.restore(snap);
  const again: unknown[] = [];
  for (let i = 0; i < 8; i++) again.push(b.mix('clip', f2, dt));
  assert.deepEqual(again, rest, 'restored mixer blends exactly from the saved frame and progress');
});

test('replay state: mocap driver snapshot/restore keeps the stroke frame and the ball history', () => {
  const strokes = load('strokes.json');
  const X = -12.35;
  const req = (t: number, bx: number, over: Record<string, unknown> = {}) => ({
    t, x: X, z: 0, facing: 1 as const, backhand: 2 as const, swingT: -1, serveT: -1, incoming: true,
    stroke: 'forehand' as const, ball: { x: bx, y: 1.0, z: -0.4 }, ...over,
  });
  const a = createMocapDriver(strokes);
  const b = createMocapDriver(strokes);
  let t = 0;
  let bx = -7.4;
  for (let i = 0; i < 10; i++) { a.update(req(t, bx)); t += 0.02; bx -= 0.4; }
  a.update(req(t, bx, { swingT: 0.1 }));
  const snap = a.snapshot();
  const tSnap = t;
  const bxSnap = bx;
  const rest: unknown[] = [];
  for (let i = 0; i < 8; i++) { t += 0.02; bx -= 0.4; rest.push(a.update(req(t, bx, { swingT: 0.1 + i * 0.04 }))); }
  // different history: serve near the net, different ball speed
  let t2 = 5;
  for (let i = 0; i < 8; i++) b.update(req(t2, 2 + i, { serveT: 0.3, incoming: false }));
  b.update(req(t2 + 0.02, 2.2, { serveT: 0.02 }));
  b.restore(snap);
  const again: unknown[] = [];
  let tx = tSnap;
  let bxx = bxSnap;
  for (let i = 0; i < 8; i++) { tx += 0.02; bxx -= 0.4; again.push(b.update(req(tx, bxx, { swingT: 0.1 + i * 0.04 }))); }
  assert.deepEqual(again, rest, 'restored mocap driver shows the same stroke frames and blends');
});

test('replay state wiring: replay starts from the recorded live snapshot and gets the live inputs', () => {
  const main = readApp();
  const player = read('src/render/player.ts');
  assert.match(main, /playerView\.restore\(sn\.p\)/);
  assert.match(main, /aiView\.restore\(sn\.a\)/);
  assert.match(main, /replayLiveSnap = \{ p: playerView\.snapshot\(\), a: aiView\.snapshot\(\) \}/);
  assert.match(main, /playerView\.restore\(replayLiveSnap\.p\)/);
  assert.match(main, /recordViewSnap\(\);/);
  assert.match(main, /applyRecordedLegs\(rt\)/);
  assert.match(main, /playerView\.setLegs\(a\.lp, b\.lp, u\)/);
  assert.match(main, /mood: r0\.pMood, moodT: rMoodT, slide: r0\.pSlide === 1/);
  assert.match(main, /incoming: rPlay && r0\.hitBy === 1 && r0\.bvx < 0/);
  assert.match(player, /snapshot\(\): PlayerSnapshot/);
  assert.match(player, /restore\(s: PlayerSnapshot\)/);
});
