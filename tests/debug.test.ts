import { readApp } from './sorgenti.ts';
// P6 debug view math (footprints, steps, strides, swing samples, swing peaks) and M0 wiring (replay 0,25x, key G).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { angleDelta, createFootTracker, PLANT, stepSampler, swingPeaks, yawOf, type SwingSample } from '../src/render/debugMath.ts';

const root = new URL('../', import.meta.url);
const read = (p: string): string => readFileSync(new URL(p, root), 'utf8');

test('angleDelta takes the shortest turn and does not jump at the wrap-around', () => {
  assert.ok(Math.abs(angleDelta(0, 0.5) - 0.5) < 1e-12);
  assert.ok(Math.abs(angleDelta(3.1, -3.1) - (2 * Math.PI - 6.2)) < 1e-12);
  assert.ok(Math.abs(angleDelta(-0.01, 0.01) - 0.02) < 1e-12);
  assert.ok(Math.abs(Math.abs(angleDelta(0, Math.PI)) - Math.PI) < 1e-12);
  // The yaw of the hip line turns by the angle the body turns about the vertical axis.
  const deg = (r: number) => (r * 180) / Math.PI;
  const left = { x: 0, y: 0.9, z: -0.17 }, right = { x: 0, y: 0.9, z: 0.17 };
  assert.ok(Math.abs(deg(yawOf(left, right)) - 90) < 1e-9);
  const turn = Math.PI / 6; // 30 degrees
  const left2 = { x: Math.sin(turn) * 0.17, y: 0.9, z: -Math.cos(turn) * 0.17 };
  const right2 = { x: -Math.sin(turn) * 0.17, y: 0.9, z: Math.cos(turn) * 0.17 };
  assert.ok(Math.abs(Math.abs(deg(angleDelta(yawOf(left, right), yawOf(left2, right2)))) - 30) < 1e-9);
});

test('foot tracker: landing prints, step and stride lengths, drag prints, ignored teleports', () => {
  const ft = createFootTracker();
  const L = (x: number, z = 0, y = 0.06) => ({ x, y, z });
  const R = (x: number, z = 0, y = 0.06) => ({ x, y, z });
  const up = 0.2;
  let out = ft.update(1.0, L(0), R(0, 0, up));
  assert.equal(out.length, 1);
  assert.deepEqual([out[0]!.kind, out[0]!.side, out[0]!.step, out[0]!.stride], ['step', 0, null, null]);
  out = ft.update(1.1, L(0, 0, up), R(1.0, 0, 0.06)); // right foot lands 1 m ahead
  assert.equal(out.length, 1);
  assert.ok(Math.abs(out[0]!.step! - 1.0) < 1e-9);
  assert.equal(out[0]!.stride, null);
  out = ft.update(1.3, L(2.0, 0.0, 0.05), R(1.0, 0, 0.06)); // left foot lands 2 m from its own last print, 1 m from right
  assert.equal(out.length, 1);
  assert.ok(Math.abs(out[0]!.stride! - 2.0) < 1e-9);
  assert.ok(Math.abs(out[0]!.step! - 1.0) < 1e-9);
  // Low foot that stays still prints nothing; a low foot that slides 15 cm leaves a drag print, not a step.
  out = ft.update(1.4, L(2.0, 0, 0.05), R(1.0, 0, 0.06));
  assert.equal(out.length, 0);
  out = ft.update(1.5, L(2.0, 0, 0.05), R(1.15, 0.0, 0.05));
  assert.equal(out.length, 1);
  assert.deepEqual([out[0]!.kind, out[0]!.step, out[0]!.stride], ['drag', null, null]);
  // A foot above the threshold prints nothing.
  out = ft.update(1.6, L(2.0, 0, up), R(1.15, 0, up));
  assert.equal(out.length, 0);
  // Teleport: landing 8 m away gives a print with no step/stride link.
  out = ft.update(1.7, L(10.0, 0, 0.05), R(1.15, 0, up));
  assert.equal(out.length, 1);
  assert.deepEqual([out[0]!.step, out[0]!.stride], [null, null]);
  // The list stays bounded.
  for (let k = 0; k < PLANT.keep + 50; k++) ft.update(2 + k, L(10 + (k % 2) * 0.01, 0, up), R(0, 0, up));
  assert.ok(ft.plants.length <= PLANT.keep);
  ft.reset();
  assert.equal(ft.plants.length, 0);
});

test('stepSampler: deg/s from the yaw turn, m/s from hand and racket tip, rejects jumps', () => {
  const hand = { x: 0, y: 1, z: 0 }, racket = { x: 0.3, y: 1, z: 0 };
  let r = stepSampler(null, 0, 0, 0, hand, racket);
  assert.equal(r.sample, null);
  const d = 0.01;
  r = stepSampler(r.state, d, 0.02, 0.04, { x: 0.05, y: 1, z: 0 }, { x: 0.43, y: 1, z: 0 });
  assert.ok(r.sample);
  assert.ok(Math.abs(r.sample!.hip - (0.02 / d) * (180 / Math.PI)) < 1e-6);
  assert.ok(Math.abs(r.sample!.chest - (0.04 / d) * (180 / Math.PI)) < 1e-6);
  assert.ok(Math.abs(r.sample!.hand - 5) < 1e-6);
  assert.ok(Math.abs(r.sample!.racket - 13) < 1e-6);
  // Wrap-around: from +3.1 to -3.1 rad is a small turn, not a full one.
  const a = stepSampler({ t: 0, hipYaw: 3.1, chestYaw: 0, hand, racket }, 0.01, -3.1, 0, hand, racket);
  assert.ok(a.sample!.hip < (0.1 / 0.01) * (180 / Math.PI) + 1e-6);
  // dt = 0 (paused) and too long a gap give no sample.
  assert.equal(stepSampler({ t: 1, hipYaw: 0, chestYaw: 0, hand, racket }, 1, 0.1, 0.1, hand, racket).sample, null);
  assert.equal(stepSampler({ t: 1, hipYaw: 0, chestYaw: 0, hand, racket }, 1.5, 0.1, 0.1, hand, racket).sample, null);
  // Teleport: the hand jumps 3 m in one frame -> no sample, state restarts from the new position.
  const jump = stepSampler({ t: 0, hipYaw: 0, chestYaw: 0, hand, racket }, 0.01, 0, 0, { x: 3, y: 1, z: 0 }, racket);
  assert.equal(jump.sample, null);
  assert.equal(jump.state!.t, 0.01);
  // Slow-motion frames (4 ms): no sample yet, the previous state is kept so the next frames measure a longer span.
  const tiny = stepSampler({ t: 1, hipYaw: 0, chestYaw: 0, hand, racket }, 1.004, 0.001, 0, { x: 0.02, y: 1, z: 0 }, racket);
  assert.equal(tiny.sample, null);
  assert.equal(tiny.state!.t, 1);
  const next = stepSampler(tiny.state, 1.008, 0.002, 0, { x: 0.04, y: 1, z: 0 }, racket);
  assert.ok(next.sample);
  assert.ok(Math.abs(next.sample!.hand - 5) < 1e-6);
});

test('swingPeaks: maxima inside the window, times from impact, order earliest first', () => {
  const mk = (t: number, hip: number, chest: number, hand: number, racket: number): SwingSample => ({ t, hip, chest, hand, racket });
  const samples: SwingSample[] = [];
  for (let k = -40; k <= 35; k++) {
    const t = Math.round(k * 0.01 * 100) / 100; // -0.40 .. +0.35 s around impact at t = 0, peaks on the grid
    const bump = (c: number, w: number, a: number) => a * Math.exp(-((t - c) ** 2) / (2 * w * w));
    samples.push(mk(t, 50 + bump(-0.05, 0.02, 350), 60 + bump(-0.01, 0.02, 540), 2 + bump(0.02, 0.02, 18), 5 + bump(0.06, 0.02, 35)));
  }
  const pk = swingPeaks(samples, 0)!;
  assert.ok(pk);
  assert.equal(pk.hip.at, -0.05);
  assert.equal(pk.chest.at, -0.01);
  assert.equal(pk.hand.at, 0.02);
  assert.equal(pk.racket.at, 0.06);
  assert.ok(Math.abs(pk.hip.value - 400) < 1e-6);
  assert.ok(Math.abs(pk.chest.value - 600) < 1e-6);
  assert.ok(Math.abs(pk.hand.value - 20) < 1e-6);
  assert.ok(Math.abs(pk.racket.value - 40) < 1e-6);
  assert.deepEqual(pk.order, ['hip', 'chest', 'hand', 'racket']);
  // Samples outside the [-0.4, +0.35] window are ignored (a huge value at +0.5 must not win).
  samples.push(mk(0.5, 5000, 0, 0, 0));
  assert.deepEqual(swingPeaks(samples, 0)!.order, ['hip', 'chest', 'hand', 'racket']);
  assert.ok(Math.abs(swingPeaks(samples, 0)!.hip.value - 400) < 1e-6);
  // Too few samples: no table.
  assert.equal(swingPeaks(samples.slice(0, 2), 0), null);
});

test('M0 wiring: replay at 0,25x and debug view on key G / ?debug=1', () => {
  const main = readApp();
  assert.match(main, /const REPLAY_SPEED = 0\.25;/);
  assert.match(main, /const REPLAY_SPEED_NET = 0\.19;/);
  assert.match(main, /e\.code === 'KeyG'\) debug\.toggle\(\)/);
  assert.match(main, /query\.get\('debug'\) === '1'\) debug\.toggle\(\)/);
  assert.match(main, /debug\.update\(\{/);
  assert.match(read('index.html'), /id="replay-speed">×0,25</);
  assert.match(read('src/render/player.ts'), /hands: human\.hands\.root/);
});
