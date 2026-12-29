// Mocap stroke clips used in the game (public/mocap/strokes.json): 7 clips, 19 joints, and the peak order of the
// body chain (P4 in docs/MOVIMENTO-REALE.md): the power comes from the ground, pelvis then chest then hand then
// racket. Same probes as tools/bench/probes.mjs on the clips in millimetres at 50 fps.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { Clip, ClipSet } from '../src/render/mocapClips.ts';

const strokes = JSON.parse(readFileSync(new URL('../public/mocap/strokes.json', import.meta.url), 'utf8')) as ClipSet;

const deg = (rad: number): number => (rad * 180) / Math.PI;
const wrap = (a: number): number => {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
};

/** Names of pelvis, chest, hand and racket, in the order their peaks come (earliest first). */
export function peakOrder(set: ClipSet, clip: Clip): string {
  const fps = set.fps;
  const J = Object.fromEntries(set.joints.map((n, i) => [n, i]));
  const fr = clip.frames;
  const midT = (i: number): number => i / fps - 0.5 / fps - (clip.impact ?? 0);
  const yaw = (f: number[], ia: number, ib: number): number => Math.atan2(f[ib * 3 + 2] - f[ia * 3 + 2], f[ib * 3] - f[ia * 3]);
  const unwrap = (arr: number[]): number[] => {
    const r = [arr[0]];
    for (let i = 1; i < arr.length; i++) r.push(r[i - 1] + wrap(arr[i] - arr[i - 1]));
    return r;
  };
  const pel = unwrap(fr.map((f) => yaw(f, J.lHip, J.rHip)));
  const sho = unwrap(fr.map((f) => yaw(f, J.lShoulder, J.rShoulder)));
  const speed = (joint: number, i: number): number =>
    (Math.hypot(fr[i][joint * 3] - fr[i - 1][joint * 3], fr[i][joint * 3 + 1] - fr[i - 1][joint * 3 + 1], fr[i][joint * 3 + 2] - fr[i - 1][joint * 3 + 2]) / 1000) * fps;
  let pelvis = { v: -1, at: 0 };
  let chest = { v: -1, at: 0 };
  let hand = { v: -1, at: 0 };
  let tip = { v: -1, at: 0 };
  for (let i = 1; i < fr.length; i++) {
    const p = Math.abs(deg((pel[i] - pel[i - 1]) * fps));
    const c = Math.abs(deg((sho[i] - sho[i - 1]) * fps));
    const h = speed(J.rWrist, i);
    const tp = speed(J.rTip, i);
    if (p > pelvis.v) pelvis = { v: p, at: midT(i) };
    if (c > chest.v) chest = { v: c, at: midT(i) };
    if (h > hand.v) hand = { v: h, at: midT(i) };
    if (tp > tip.v) tip = { v: tp, at: midT(i) };
  }
  return [pelvis, chest, hand, tip]
    .map((x, i) => ({ name: ['pelvis', 'chest', 'hand', 'racket'][i], at: x.at }))
    .sort((a, b) => a.at - b.at)
    .map((o) => o.name)
    .join(' > ');
}

// Chosen on 29/12/2026 (M5): forehand, serve, smash and both volleys came from a recording whose peak order is
// cleaner than before; the two backhands stayed (backhand1 already clean, backhand2 arm before chest).
const ORDER: Record<string, string> = {
  forehand: 'pelvis > chest > hand > racket',
  backhand1: 'pelvis > chest > hand > racket',
  backhand2: 'pelvis > hand > chest > racket',
  serve: 'pelvis > chest > hand > racket',
  smash: 'pelvis > chest > hand > racket',
  volleyFh: 'pelvis > chest > hand > racket',
  volleyBh: 'pelvis > chest > hand > racket',
};

test('mocap stroke clips: seven strokes, 19 joints, 50 fps, impact inside the clip', () => {
  assert.equal(strokes.fps, 50);
  assert.equal(strokes.joints.length, 19);
  assert.deepEqual(Object.keys(strokes.clips).sort(), Object.keys(ORDER).sort());
  for (const [name, c] of Object.entries(strokes.clips)) {
    assert.ok(c.frames.length >= 50, `${name}: enough frames (${c.frames.length})`);
    const impact = c.impact ?? 0;
    assert.ok(impact > 0.5 && impact < (c.frames.length - 1) / strokes.fps, `${name}: impact ${impact} s inside the clip`);
    assert.ok(c.frames.every((f) => f.length === 19 * 3), `${name}: every frame has 19 joints`);
  }
});

test('mocap stroke clips: the power comes from the ground (pelvis > chest > hand > racket)', () => {
  for (const [name, want] of Object.entries(ORDER)) {
    const got = peakOrder(strokes, strokes.clips[name]);
    assert.equal(got, want, `${name}: peak order ${got}`);
  }
});
