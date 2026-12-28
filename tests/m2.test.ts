import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { ClipSet, Frame } from '../src/render/mocapClips.ts';
import { HOP_LIFT, HOP_TIME, legGap, spreadLegs, type AnimInput } from '../src/render/anim.ts';
import { poseFor } from '../src/render/poses.ts';
import { createRunDriver, gaitCoverage, RUN_MAX_CADENCE, RUN_MIN_SPEED } from '../src/render/mocapRun.ts';
import { frameLegGap, keepFeetApart, MIN_GAP } from '../src/render/legs.ts';

const load = (f: string): ClipSet => JSON.parse(readFileSync(new URL(`../public/mocap/${f}`, import.meta.url), 'utf8')) as ClipSet;
const gait = load('gait.json');
const strokes = load('strokes.json');

const base: AnimInput = {
  t: 0, vz: 0, swingT: -1, swingKind: 'rally', swingSide: 1, ballY: 0.95, ballZ: 0.35, serveT: -1, hop: 0, mood: 'none', moodT: 0,
};

test('M2 split step: 0.15 s, 3-5 cm off the floor, wide landing', () => {
  assert.equal(HOP_TIME, 0.15, 'split step lasts 0.15 s (MOVIMENTO-REALE.md 2.1)');
  assert.ok(HOP_LIFT >= 0.03 && HOP_LIFT <= 0.05, `hop height ${HOP_LIFT} m in 3-5 cm`);
  const idle = poseFor({ ...base, t: 0.1 });
  const mid = poseFor({ ...base, t: 0.1, hop: HOP_TIME / 2 });
  const rise = mid.rootY - idle.rootY;
  assert.ok(rise > 0.03 && rise < 0.05, `hop raises the body by ${(rise * 100).toFixed(1)} cm`);
  const gapIdle = legGap(idle.legR, idle.legL).foot;
  const gapMid = legGap(mid.legR, mid.legL).foot;
  assert.ok(gapMid > gapIdle + 0.1, `wide landing: feet ${gapMid.toFixed(2)} m apart vs ${gapIdle.toFixed(2)} m standing`);
  const landed = poseFor({ ...base, t: 0.1, hop: 0 });
  assert.equal(landed.rootY, idle.rootY, 'after the hop the feet are back on the floor');
});

test('M2 gaits: procedural run, sprint, shuffle and hop never cross or touch the legs', () => {
  const moves: [number, number][] = [[0, 0], [6.5, 0], [-6.5, 0], [0, 1], [0, 3.9], [0, 4.1], [0, 6.5], [0, -3.9], [0, -6.5], [5, 4], [-4, -5]];
  for (const surface of ['hard', 'grass', 'clay'] as const) {
    for (const [vx, vz] of moves) {
      for (const hop of [0, HOP_TIME / 2]) {
        for (let t = 0; t < 0.8; t += 0.013) {
          const p = poseFor({ ...base, t, vx, vz, hop, surface });
          const g = legGap(p.legR, p.legL);
          const where = `${surface} vx ${vx} vz ${vz} hop ${hop} t ${t.toFixed(3)}`;
          assert.ok(g.shin >= MIN_GAP - 1e-9, `${where}: shin gap ${g.shin.toFixed(3)} m`);
          assert.ok(g.foot >= MIN_GAP - 1e-9, `${where}: foot gap ${g.foot.toFixed(3)} m`);
          assert.ok(!g.crossed, `${where}: feet crossed`);
        }
      }
    }
  }
});

test('M2 anti-crossing: spreadLegs moves the support apart when the feet cross', () => {
  const crossed = { legR: { hip: 0.3, roll: 0.1, knee: 0.55 }, legL: { hip: 0.3, roll: -0.5, knee: 0.55 } };
  assert.ok(legGap(crossed.legR, crossed.legL).crossed, 'the test pose starts with crossed feet');
  const after = spreadLegs(crossed.legR, crossed.legL);
  const g = legGap(after.legR, after.legL);
  assert.ok(!g.crossed && g.gap >= 0.06 - 1e-9, `after the guard: gap ${g.gap.toFixed(3)} m, crossed ${g.crossed}`);
});

test('M2 anti-crossing guard on a mocap frame: crossing feet are moved apart', () => {
  const f: Frame = {
    hips: [0, 0.9, 0], lKnee: [0, 0.5, -0.02], lAnkle: [0.1, 0.1, 0.12], lToe: [0.25, 0.05, 0.12],
    rKnee: [0, 0.5, 0.02], rAnkle: [0.08, 0.1, 0.02], rToe: [0.23, 0.05, 0.02],
  };
  assert.ok(frameLegGap(f).crossed && frameLegGap(f).gap < MIN_GAP, 'the test frame starts crossed and touching');
  const g = frameLegGap(keepFeetApart(f));
  assert.ok(!g.crossed && g.gap >= MIN_GAP - 1e-9, `after the guard: gap ${g.gap.toFixed(3)} m, crossed ${g.crossed}`);
  assert.deepEqual(keepFeetApart(f).hips, f.hips, 'only the feet move');
});

test('M2 mocap run: a clip never plays faster than 1.3x its captured speed, so the estimated slip is zero', () => {
  assert.equal(RUN_MAX_CADENCE, 1.3);
  for (const [df, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.6, 0.8], [1, 0.3]]) {
    const n = Math.hypot(df, dr);
    const f = df / n;
    const r = dr / n;
    for (let speed = RUN_MIN_SPEED; speed <= 8; speed += 0.1) {
      const cov = gaitCoverage(gait, f * speed, r * speed);
      assert.ok(cov);
      const slip = Math.max(0, cov.speed - cov.cover) * cov.weight; // same formula as tools/bench/matches.mjs
      assert.ok(slip < 1e-9, `direction ${f},${r} at ${speed.toFixed(1)} m/s: slip ${slip.toFixed(4)} m/s`);
    }
  }
});

test('M2 run frames: no leg contacts or crossed feet where the mocap gait is used', () => {
  for (const [f, r] of [[1, 0], [0, 1], [0, -1], [-1, 0], [0.6, 0.8], [-0.5, -0.9]]) {
    for (const speed of [0.5, 1, 2.5, 4, 6]) {
      const run = createRunDriver(gait, strokes);
      for (let i = 0; i <= 60; i++) {
        const res = run.update({ t: i / 60, forward: f * speed, right: r * speed });
        if (!res.moving || res.weight <= 0.25) continue;
        const g = frameLegGap(res.frame);
        const where = `direction ${f},${r} at ${speed} m/s, t ${(i / 60).toFixed(2)}`;
        assert.ok(g.gap >= MIN_GAP - 1e-9, `${where}: leg gap ${g.gap.toFixed(3)} m`);
        assert.ok(!g.crossed, `${where}: feet crossed`);
      }
    }
  }
});
