// G7 fase 2 (PROMPT-G7): braccia in corsa. Pure poses only (render/anim.ts, render/poses.ts).
// Under 2 m/s the racket stays in front in the ready hold; in sprint the left hand leaves the racket and swings
// opposite the legs, the right hand carries the racket at the side with a smaller swing; when the preparation of
// the shot starts the hands come back to the racket in about 0.15 s. No jumps between poses, head toward the ball,
// elbows never bend backwards.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RUN_ARMS } from '../src/config.ts';
import { CROSS_STEP_SPEED, HOP_LAND, HOP_TIME, handPoint, racketPoint, type AnimInput, type Pose } from '../src/render/anim.ts';
import { poseFor } from '../src/render/poses.ts';
import { ANKLE_FLOOR, createStrideDriver, type StrideFeet } from '../src/render/stride.ts';

const DT = 1 / 60;
const base: AnimInput = {
  t: 0, vz: 0, swingT: -1, swingKind: 'rally', swingSide: 1, ballY: 0.95, ballZ: 0.35, ballX: 3,
  serveT: -1, hop: 0, mood: 'none', moodT: 0,
};
const at = (o: Partial<AnimInput>): Pose => poseFor({ ...base, ...o });
type P = { x: number; y: number; z: number };
const dist = (a: P, b: P): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const mean = (v: number[]): number => v.reduce((s, x) => s + x, 0) / v.length;

test('G7 arms: under 2 m/s the racket stays in front with the ready hold', () => {
  for (const [vx, vz] of [[0, 0], [0, 1.8], [-1.5, 0.5], [1.9, 0], [0, -1.9], [1.2, 1.2]]) {
    for (const t of [0.1, 0.27, 0.45]) {
      const p = at({ t, vx, vz });
      const r = racketPoint(p, 1);
      const l = handPoint(p, -1);
      assert.ok(r.x > 0.5 && r.y > 1.25 && r.y < 1.6 && r.z > 0.2, `racket in front at (${vx},${vz}) t=${t}: ${r.x.toFixed(2)},${r.y.toFixed(2)},${r.z.toFixed(2)}`);
      assert.ok(l.x > 0.15 && l.y > 0.85 && l.y < 1.25 && l.z < -0.15, `left hand at the front-left hip at (${vx},${vz}) t=${t}: ${l.x.toFixed(2)},${l.y.toFixed(2)},${l.z.toFixed(2)}`);
    }
  }
  // No sprint swing under the threshold: over a step cycle the hands barely move.
  let lmin = 9, lmax = -9, rmin = 9, rmax = -9;
  for (let i = 0; i < 60; i++) {
    const p = at({ t: i * DT, vz: 1.9 });
    const l = handPoint(p, -1).x;
    const r = racketPoint(p, 1).x;
    lmin = Math.min(lmin, l); lmax = Math.max(lmax, l);
    rmin = Math.min(rmin, r); rmax = Math.max(rmax, r);
  }
  assert.ok(lmax - lmin < 0.08, `left hand barely moves under 2 m/s: ${(lmax - lmin).toFixed(3)} m`);
  assert.ok(rmax - rmin < 0.08, `racket barely moves under 2 m/s: ${(rmax - rmin).toFixed(3)} m`);
});

test('G7 arms: in sprint the left hand swings opposite the legs, the racket stays at the side with a smaller swing', () => {
  for (const [vx, vz] of [[6, 0], [-6, 0], [0, 6], [0, -6], [4, 4], [-4, -4], [-2, -6]]) {
    const lx: number[] = [];
    const rx: number[] = [];
    const legs: number[] = [];
    const lpts: P[] = [];
    const rpts: P[] = [];
    for (let i = 0; i < 90; i++) {
      const p = at({ t: i * DT + 0.01, vx, vz });
      const l = handPoint(p, -1);
      const r = racketPoint(p, 1);
      lpts.push(l);
      rpts.push(r);
      lx.push(l.x);
      rx.push(r.x);
      legs.push(p.legR.hip - p.legL.hip);
    }
    const lAmp = Math.max(...lx) - Math.min(...lx);
    const rAmp = Math.max(...rx) - Math.min(...rx);
    assert.ok(lAmp > 0.38, `(${vx},${vz}) left hand swings wide: ${lAmp.toFixed(3)} m`);
    assert.ok(rAmp > 0.12 && rAmp < lAmp * 0.65, `(${vx},${vz}) racket swings less than the left hand: ${rAmp.toFixed(3)} vs ${lAmp.toFixed(3)} m`);
    // Left hand free: it goes back behind the hip (the racket does not follow it).
    assert.ok(Math.min(...lx) < -0.08, `(${vx},${vz}) left hand leaves the racket and goes behind: ${Math.min(...lx).toFixed(2)} m`);
    assert.ok(Math.min(...rpts.map((r) => r.x)) > 0.05, 'the racket stays in front of the body');
    // Racket carried at the right side, lower than the ready hold in front.
    for (const r of rpts) assert.ok(r.z > 0.45 && r.y > 0.95 && r.y < 1.3, `(${vx},${vz}) racket at the right side: z=${r.z.toFixed(2)} y=${r.y.toFixed(2)}`);
    // Forward/back stride: right leg forward (hip difference > 0) <-> left hand forward (x above its mean).
    // A sideways shuffle has no fore-aft leg swing, so the opposition is checked on the along runs only.
    if (Math.abs(vx) > Math.abs(vz)) {
      const ml = mean(lx);
      const mlg = mean(legs);
      let cov = 0, vl = 0, vg = 0;
      for (let i = 0; i < lx.length; i++) {
        cov += (lx[i]! - ml) * (legs[i]! - mlg);
        vl += (lx[i]! - ml) ** 2;
        vg += (legs[i]! - mlg) ** 2;
      }
      const corr = cov / Math.sqrt(vl * vg);
      assert.ok(corr > 0.85, `(${vx},${vz}) left arm opposite to the legs: correlation ${corr.toFixed(2)}`);
    }
  }
});

test('G7 arms: the sprint swing is tied to speed (blend from 2 to 5.5 m/s, no jump)', () => {
  const swingAt = (speed: number, t: number): { l: P; r: P } => {
    const p = at({ t, vx: speed });
    return { l: handPoint(p, -1), r: racketPoint(p, 1) };
  };
  const t = 0.45; // left hand at its back extreme
  const still = swingAt(1.9, t);
  const mid = swingAt((RUN_ARMS.sprintSpeed + RUN_ARMS.sprintFull) / 2, t);
  const fast = swingAt(RUN_ARMS.sprintFull + 0.1, t);
  assert.ok(dist(still.l, fast.l) > 0.3, 'the left hand leaves the ready hold in full sprint');
  const moved = dist(still.l, mid.l);
  const total = dist(still.l, fast.l);
  assert.ok(moved > total * 0.3 && moved < total * 0.7, `halfway speed is halfway: ${(moved / total).toFixed(2)}`);
  assert.ok(dist(mid.l, fast.l) > 0.05 && dist(mid.l, still.l) > 0.05, 'blend advances gradually with speed');
  // Speed ramp at 60 fps, late in the match (t = 12 s) and fast (24 m/s², like the autopilot): the hands never jump.
  // (A phase time * speed-dependent frequency used to flail 0.4 m per frame here: fixed arm cadence without feet.)
  let prev = swingAt(2, 12);
  for (let i = 1; i <= 180; i++) {
    const speed = Math.min(6, 2 + 24 * i * DT);
    const now = swingAt(speed, 12 + i * DT);
    assert.ok(dist(now.l, prev.l) < 0.14, `left hand step at 60 fps: ${dist(now.l, prev.l).toFixed(3)} m (frame ${i})`);
    assert.ok(dist(now.r, prev.r) < 0.14, `racket step at 60 fps: ${dist(now.r, prev.r).toFixed(3)} m (frame ${i})`);
    prev = now;
  }
});

test('G7 arms: when preparation starts the hands come back to the racket in about 0.15 s', () => {
  const speed = 6;
  const t = 0.45; // left hand at its back extreme, far from the ready hold
  const sprint = at({ t, vx: speed });
  const start = at({ t, vx: speed, prep: true, prepT: 0 });
  assert.deepEqual(start, sprint, 'prepT = 0 is still the sprint pose');
  const done = at({ t, vx: speed, prep: true, prepT: RUN_ARMS.prepTime });
  const r = racketPoint(done, 1);
  const l = handPoint(done, -1);
  // Ready hold (with its small sway with the step phase, up to ~7 cm at sprint speed).
  assert.ok(dist(r, RUN_ARMS.readyR) < 0.09, `racket back in front: ${dist(r, RUN_ARMS.readyR).toFixed(3)} m`);
  assert.ok(dist(l, RUN_ARMS.readyL) < 0.09, `left hand back at the racket: ${dist(l, RUN_ARMS.readyL).toFixed(3)} m`);
  assert.ok(r.x > 0.55 && r.y > 1.3 && l.x > 0.18 && l.z < -0.15, 'ready hold: racket up in front, left hand at the front-left hip');
  assert.ok(RUN_ARMS.prepTime >= 0.12 && RUN_ARMS.prepTime <= 0.18, 'transition about 0.15 s');
  // Halfway it is really in between (not a snap).
  const half = at({ t, vx: speed, prep: true, prepT: RUN_ARMS.prepTime / 2 });
  const hl = handPoint(half, -1);
  const sl = handPoint(sprint, -1);
  assert.ok(dist(hl, sl) > 0.05 && dist(hl, RUN_ARMS.readyL) > 0.05, 'halfway between sprint and ready');
  // Continuous return and release at 60 fps: the hands never jump.
  let prev = sprint;
  for (let i = 0; i <= 12; i++) {
    const p = at({ t, vx: speed, prep: true, prepT: i * DT });
    for (const side of [1, -1] as const) {
      const d = dist(handPoint(p, side), handPoint(prev, side));
      assert.ok(d < 0.14, `return frame ${i}: hand ${side} moved ${d.toFixed(3)} m`);
    }
    prev = p;
  }
  for (let i = 0; i <= 12; i++) {
    const p = at({ t, vx: speed, prep: false, prepT: i * DT });
    for (const side of [1, -1] as const) {
      const d = dist(handPoint(p, side), handPoint(prev, side));
      assert.ok(d < 0.14, `release frame ${i}: hand ${side} moved ${d.toFixed(3)} m`);
    }
    prev = p;
  }
  const after = at({ t, vx: speed, prep: false, prepT: 0.2 });
  assert.deepEqual(after, sprint, 'after the release transition the sprint pose is back');
});

test('G7 arms: the head stays toward the ball while the arms swing in sprint', () => {
  const cases: [number, number, number][] = [[2, 0.8, 1.1], [4, -1.2, 1.4], [1.5, 0.2, 1.2], [2.5, 1.5, 1.9]];
  for (const [x, z, y] of cases) {
    const wantYaw = Math.atan2(z, x);
    const wantPitch = Math.atan2(y - 1.65, Math.hypot(x, z));
    for (const t of [0.1, 0.23, 0.37, 0.51]) {
      const p = at({ t, vx: 6, ballRel: { x, z }, ballY: y });
      assert.ok(Math.abs(p.headYaw - wantYaw) < 1e-6, `head yaw toward ball: ${p.headYaw.toFixed(3)} vs ${wantYaw.toFixed(3)}`);
      assert.ok(Math.abs(p.headPitch - wantPitch) < 1e-6, `head pitch toward ball: ${p.headPitch.toFixed(3)} vs ${wantPitch.toFixed(3)}`);
    }
  }
  // The head does not follow the arm swing: same ball, different stride phase -> same look.
  assert.equal(at({ t: 0.1, vx: 6, ballRel: { x: 2, z: 0.8 }, ballY: 1.1 }).headYaw, at({ t: 0.3, vx: 6, ballRel: { x: 2, z: 0.8 }, ballY: 1.1 }).headYaw);
  assert.equal(at({ t: 0.1, vx: 6, ballRel: { x: 2, z: 0.8 }, ballY: 1.1 }).headPitch, at({ t: 0.3, vx: 6, ballRel: { x: 2, z: 0.8 }, ballY: 1.1 }).headPitch);
});

test('G7 arms: hands are continuous at 60 fps in the game poses (stride engine on, accelerate, turn)', () => {
  const stride = createStrideDriver();
  let x = 0, z = 0, t = 0;
  let prev = at({ t: 0, feet: stride.update({ t: 0, x: 0, z: 0, vx: 0, vz: 0 }) });
  let worst = 0;
  let worstAt = '';
  for (let i = 1; i <= 240; i++) {
    t = i * DT;
    // 0..1.5 s: accelerate forward to 6.5 m/s; 1.5..2.5 s: bend the run toward the right; 2.5..4 s: slow down.
    const vx = i <= 90 ? Math.min(6.5, (i / 90) * 6.5) : i <= 150 ? 6.5 * Math.max(0, 1 - (i - 90) / 120) : 0;
    const vz = i <= 90 ? 0 : i <= 150 ? 4 * Math.min(1, (i - 90) / 30) : Math.max(0, 4 - ((i - 150) / 60) * 4);
    x += vx * DT;
    z += vz * DT;
    const feet = stride.update({ t, x, z, vx, vz });
    const inp: AnimInput = {
      ...base, t, vx, vz, feet, ballRel: { x: 2.2, z: 0.6 }, ballY: 1.0,
      prep: i >= 100 && i < 150, prepT: i >= 100 && i < 150 ? (i - 100) * DT : i >= 150 ? (i - 150) * DT : -1,
    };
    const p = poseFor(inp);
    for (const side of [1, -1] as const) {
      const d = dist(handPoint(p, side), handPoint(prev, side));
      if (d > worst) { worst = d; worstAt = `frame ${i} side ${side}`; }
      assert.ok(d < 0.14, `hand ${side} jumped ${d.toFixed(3)} m at ${worstAt}`);
      assert.ok(Number.isFinite(d), 'finite hands');
    }
    assert.ok(dist(racketPoint(p, 1), racketPoint(prev, 1)) < 0.14, `racket jumped at frame ${i}`);
    prev = p;
  }
  assert.ok(worst > 0.005, 'the hands really move');
});

test('G7 arms: elbows never bend backwards in any run pose', () => {
  const speeds: [number, number][] = [[0, 0], [0, 1.2], [0, 1.9], [0, 2.1], [0, 3], [0, 6.9], [6.9, 0], [-6.9, 0], [-4, 4], [3, -5]];
  let n = 0;
  for (const [vx, vz] of speeds) {
    for (let i = 0; i < 30; i++) {
      const t = i * 0.047;
      const variants: Partial<AnimInput>[] = [
        {}, { prep: true, prepT: (i % 10) * 0.02 }, { prep: false, prepT: (i % 10) * 0.02 },
        { hop: HOP_TIME * 0.5 }, { land: HOP_LAND * 0.5 }, { surface: 'grass' }, { slide: true, slideDir: 1 },
        { vz: Math.abs(vz) > 2 ? Math.sign(vz) * CROSS_STEP_SPEED : vz, vx },
      ];
      for (const v of variants) {
        const p = at({ t, vx, vz, ...v });
        for (const arm of [p.armR, p.armL]) {
          assert.ok(Number.isFinite(arm.yaw) && Number.isFinite(arm.tilt) && Number.isFinite(arm.elbow), 'finite arm angles');
          assert.ok(arm.elbow >= -1e-9, `elbow bends backwards: ${arm.elbow}`);
          assert.ok(arm.elbow <= Math.PI + 1e-9, `elbow folded past the arm: ${arm.elbow}`);
        }
        n++;
      }
    }
  }
  assert.ok(n > 1000, `checked ${n} poses`);
});

test('G7 arms: feet without a step phase do not change the arm logic', () => {
  const feet = (zr: number, zl: number): StrideFeet => ({ r: { x: 0.1, y: ANKLE_FLOOR, z: zr }, l: { x: 0.05, y: ANKLE_FLOOR, z: zl }, hipY: 0.9, settled: true });
  for (const [vx, vz] of [[6, 0], [0, 5], [0, 1.5]]) {
    for (const t of [0.1, 0.3]) {
      const a = at({ t, vx, vz, feet: feet(0.2, -0.2) });
      const b = at({ t, vx, vz });
      assert.ok(dist(racketPoint(a, 1), racketPoint(b, 1)) < 0.02, 'racket target does not depend on the feet');
      assert.ok(dist(handPoint(a, -1), handPoint(b, -1)) < 0.02, 'left hand target does not depend on the feet');
    }
  }
});

test('G7 arms: the sprint swing follows the real step phase (left hand forward when the right foot is forward)', () => {
  const stride = createStrideDriver();
  let x = 0;
  const lx: number[] = [];
  const diff: number[] = [];
  for (let i = 0; i < 120; i++) {
    const t = 5 + i * DT;
    const vx = 5;
    x += vx * DT;
    const feet = stride.update({ t, x, z: 0, vx, vz: 0 });
    assert.ok(feet.phase !== undefined, 'the step engine exposes the step phase');
    const p = at({ t, vx, vz: 0, feet });
    lx.push(handPoint(p, -1).x);
    diff.push(feet.r.x - feet.l.x);
  }
  const ml = mean(lx), md = mean(diff);
  let cov = 0, vl = 0, vd = 0;
  for (let i = 0; i < lx.length; i++) {
    cov += (lx[i]! - ml) * (diff[i]! - md);
    vl += (lx[i]! - ml) ** 2;
    vd += (diff[i]! - md) ** 2;
  }
  const corr = cov / Math.sqrt(vl * vd);
  assert.ok(corr > 0.8, `left hand swings opposite the feet in the stride cycle: correlation ${corr.toFixed(2)}`);
  assert.ok(Math.max(...lx) - Math.min(...lx) > 0.35, 'full swing with the step engine');
  // Exactly the full sprint targets driven by the step phase (speed 6 m/s: full sprint swing).
  let x2 = 0;
  const stride2 = createStrideDriver();
  for (let i = 0; i < 40; i++) {
    const t = 5 + i * DT;
    x2 += 6 * DT;
    const feet = stride2.update({ t, x: x2, z: 0, vx: 6, vz: 0 });
    const p = at({ t, vx: 6, vz: 0, feet });
    const sw = Math.cos(2 * Math.PI * feet.phase!);
    const l = handPoint(p, -1);
    assert.ok(Math.hypot(l.x - (RUN_ARMS.sprintL.x + RUN_ARMS.sprintL.swingX * sw), l.y - (RUN_ARMS.sprintL.y + RUN_ARMS.sprintL.swingY * sw), l.z - (RUN_ARMS.sprintL.z + RUN_ARMS.sprintL.swingZ * sw)) < 0.01, 'left hand follows the step phase');
  }
});

test('G7 arms: accelerating hard late in the match (t = 12 s, 24 m/s²) with the step engine never makes the hands flail', () => {
  const stride = createStrideDriver();
  let x = 0;
  let vx = 2;
  let prev = null as Pose | null;
  let worst = 0;
  for (let i = 0; i <= 120; i++) {
    const t = 12 + i * DT;
    vx = Math.min(6.5, 2 + 24 * i * DT);
    x += vx * DT;
    const feet = stride.update({ t, x, z: 0, vx, vz: 0 });
    const p = at({ t, vx, vz: 0, feet });
    if (prev) {
      for (const side of [1, -1] as const) {
        const d = dist(handPoint(p, side), handPoint(prev, side));
        worst = Math.max(worst, d);
        assert.ok(d < 0.13, `hand ${side} jumped ${d.toFixed(3)} m at 60 fps (frame ${i}, speed ${vx.toFixed(1)})`);
      }
    }
    prev = p;
  }
  assert.ok(worst > 0.01, 'the hands swing while sprinting');
});

test('G7 arms: the split-step hop and wide landing do not kick the running arms', () => {
  const stride = createStrideDriver();
  let x = 0;
  let t = 2;
  let prev: Pose | null = null;
  let worst = 0;
  let hop = HOP_TIME;
  let land = 0;
  const steps = Math.round((HOP_TIME + HOP_LAND + 0.4) / DT);
  for (let i = 0; i <= steps; i++) {
    t += DT;
    const vx = 3.2; // partial sprint swing: the landing used to jump the racket wrist by ~0.23 m in one frame
    x += vx * DT;
    if (i > 20 && hop > 0) {
      hop = Math.max(0, hop - DT);
      if (hop === 0) land = HOP_LAND;
    } else if (land > 0) land = Math.max(0, land - DT);
    const feet = stride.update({ t, x, z: 0, vx, vz: 0, hop, land });
    const p = at({ t, vx, vz: 0, feet, hop, land });
    if (prev) {
      // The racket sweet spot and the free left hand follow the arm targets. (The right WRIST reorients when the whole
      // body sinks 20 cm on the wide landing: the step engine snaps the feet wide; the racket head stays put.)
      const dR = dist(racketPoint(p, 1), racketPoint(prev, 1));
      const dL = dist(handPoint(p, -1), handPoint(prev, -1));
      worst = Math.max(worst, dR, dL);
      assert.ok(dR < 0.05, `racket sweet spot jumped ${dR.toFixed(3)} m (frame ${i}, hop ${hop.toFixed(3)}, land ${land.toFixed(3)})`);
      assert.ok(dL < 0.05, `left hand jumped ${dL.toFixed(3)} m (frame ${i}, hop ${hop.toFixed(3)}, land ${land.toFixed(3)})`);
    }
    prev = p;
  }
  assert.ok(worst > 0.005, 'the arm targets keep moving');
});
