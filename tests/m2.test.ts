import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { ClipSet, Frame } from '../src/render/mocapClips.ts';
import { HOP_LAND, HOP_LIFT, HOP_TIME, HOP_WIDE, legGap, legPoints, spreadLegs, type AnimInput } from '../src/render/anim.ts';
import { FACE, createLegMixer, faceTarget, mixLegs, stepYaw } from '../src/render/bodyFrame.ts';
import { stepManual, stepManual2D, type Box } from '../src/sim/footwork.ts';
import { keysRates } from '../src/sim/autoMove.ts';
import { FOOT_SLIP, PLAYER } from '../src/config.ts';
import { drainMatchEvents, newMatchState, stepMatch } from '../src/sim/match.ts';
import { backLostX } from '../src/sim/rules.ts';
import { poseFor } from '../src/render/poses.ts';
import { createRunDriver } from '../src/render/mocapRun.ts';
import { createFootWatcher } from '../src/render/footSlip.ts';
import { createStrideDriver, ANKLE_FLOOR } from '../src/render/stride.ts';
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

test('M2 real slip measure: the displayed planted foot stays still (procedural stride, every direction)', () => {
  // src/render/footSlip.ts rebuilds the legs shown on screen at 60 Hz and tracks the planted ankle in world space.
  const run = (vx: number, vz: number): ReturnType<typeof createFootWatcher>['tot'] => {
    const w = createFootWatcher({ gait, strokes });
    const dt = 1 / 60;
    let x = -10;
    let z = 0;
    for (let i = 0; i < 420; i++) {
      x += vx * dt;
      z += vz * dt;
      w.update({
        t: i * dt, x, z, vx, vz, dt, play: true, swingT: -1, serveT: -1, stroke: 'forehand', ballY: 1, ballZ: 0,
        incoming: false, slide: false, slideDir: 1, surface: 'hard', frame: null,
      });
    }
    return w.tot;
  };
  // lateral shuffle, backpedal, forward jog, diagonal run: speeds where the procedural stride is the leg source
  for (const [vx, vz] of [[0, 3.5], [0, -6], [2, 0], [-3, 0], [4.5, 4.5]] as const) {
    const t = run(vx, vz);
    const where = `vx ${vx} vz ${vz}`;
    assert.ok(t.stances >= 8, `${where}: ${t.stances} stances`);
    const cmPerStance = (100 * t.stanceSlipSum) / t.stances;
    assert.ok(cmPerStance < 4, `${where}: ${cmPerStance.toFixed(1)} cm of slip per stance (was 15-45 cm with the old legs)`);
    assert.ok(t.src.pose.st > 0, `${where}: the procedural stride is the source`);
  }
  // inside its playback band the jog clip is the source and stays under 8 cm per stance
  const jog = run(5, 0);
  assert.ok(jog.src.mocap.st > 0, 'forward 5 m/s uses the jog clip');
  assert.ok((100 * jog.stanceSlipSum) / jog.stances < 8, `forward 5 m/s: ${((100 * jog.stanceSlipSum) / jog.stances).toFixed(1)} cm per stance`);
});

test('M2 stride engine: feet plant in world space, never cross, and step at a human cadence', () => {
  for (const [vx, vz] of [[0, 6.5], [0, -6.5], [6.5, 0], [-6.5, 0], [4, 4], [0, 3], [-2, 0]] as const) {
    const drv = createStrideDriver();
    const dt = 1 / 60;
    let x = 0;
    let z = 0;
    let steps = 0;
    let wasSwing = [0, 0];
    let crossed = 0;
    let minHip = 9;
    for (let i = 0; i < 180; i++) {
      x += vx * dt;
      z += vz * dt;
      const f = drv.update({ t: i * dt, x, z, vx, vz });
      const ys = [f.l.y - ANKLE_FLOOR, f.r.y - ANKLE_FLOOR];
      for (let k = 0; k < 2; k++) {
        if (wasSwing[k]! > 0.005 && ys[k]! === 0) steps++;
        wasSwing[k] = ys[k]!;
      }
      if (ys[0]! === 0 && ys[1]! === 0 && Math.abs(f.r.z - f.l.z) < 0.06) crossed++;
      minHip = Math.min(minHip, f.hipY);
    }
    const where = `vx ${vx} vz ${vz}`;
    assert.equal(crossed, 0, `${where}: feet crossed while both planted`);
    assert.ok(steps / 3 >= 3 && steps / 3 <= 6.5, `${where}: ${(steps / 3).toFixed(1)} steps/s`);
    assert.ok(minHip > 0.6 && minHip <= 0.96, `${where}: hip height ${minHip.toFixed(2)} m`);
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

test('M2 keyboard diagonal: total speed capped at 7 m/s, straight keys unchanged', () => {
  const rates = keysRates('hard', 1);
  const lim: Box = { xLo: -30, xHi: 10, zLo: -30, zHi: 30 };
  const dt = 1 / 240;
  let x = -12;
  let vx = 0;
  let z = 0;
  let vz = 0;
  let maxSpeed = 0;
  for (let i = 0; i < 240; i++) {
    const s = stepManual2D(x, vx, z, vz, 1, 1, lim, PLAYER.speed, rates, dt);
    ({ x, vx, z, vz } = s);
    maxSpeed = Math.max(maxSpeed, Math.hypot(vx, vz));
  }
  assert.ok(maxSpeed <= PLAYER.speed + 1e-9, `diagonal speed ${maxSpeed.toFixed(2)} m/s never above ${PLAYER.speed}`);
  assert.ok(Math.abs(Math.hypot(vx, vz) - PLAYER.speed) < 0.05, `diagonal reaches ${PLAYER.speed} m/s`);
  assert.ok(Math.abs(x + 12 - z) < 0.02, 'same speed on both axes: the diagonal is 45 degrees');
  // one axis alone: the same steps as stepManual
  let a = { p: -10, v: 0 };
  let bx = -10;
  let bv = 0;
  for (let i = 0; i < 90; i++) {
    a = stepManual(a.p, a.v, 1, -20, 10, PLAYER.speed, rates, dt);
    const s = stepManual2D(bx, bv, 0, 0, 1, 0, { xLo: -20, xHi: 10, zLo: -6, zHi: 6 }, PLAYER.speed, rates, dt);
    bx = s.x;
    bv = s.vx;
    assert.equal(bx, a.p);
    assert.equal(bv, a.v);
  }
});

test('M2 facing: turns toward a far ball on the side, right around for a ball passed behind', () => {
  assert.equal(faceTarget(0.3, 0.6, true, false, -1), 0, 'ball in front: face the net');
  assert.equal(faceTarget(1.2, 1.8, true, false, -1), 0, 'short sideways move: shuffle facing the net');
  assert.ok(Math.abs(faceTarget(1.2, 3.5, true, false, -1) - 1.2) < 1e-9, 'far ball on the side: run toward it');
  assert.ok(Math.abs(faceTarget(1.55, 4, true, false, -1) - FACE.maxRun) < 1e-9, 'turn capped at 80 deg');
  assert.ok(Math.abs(faceTarget(-2.8, 0.4, true, false, -1) + 2.8) < 1e-9, 'passed behind: turn around to face the ball');
  assert.ok(Math.abs(faceTarget(2.8, 0.4, true, true, -1) - 2.8) < 1e-9, 'still facing the ball while swinging from behind');
  assert.equal(faceTarget(-2.8, 0.4, false, false, -1), 0, 'ball flying away after the hit: face the net');
  assert.equal(faceTarget(1.2, 4, true, true, -1), 0, 'swing: face the net');
  assert.equal(faceTarget(3, 4, true, false, 0.2), 0, 'serve: face the net');
  assert.equal(stepYaw(0, 3, 0.05), FACE.rate * 0.05, 'turn rate limits the turn');
  assert.equal(stepYaw(0, 2.9, 1), 2.9, 'reaches the target');
});

test('M2 split step with stride feet: feet leave the floor, land wide and stay wide, then come home with real steps', () => {
  const drv = createStrideDriver();
  const dt = 0.016;
  let t = 0;
  let feet = drv.update({ t, x: 0, z: 0, vx: 0, vz: 0 });
  for (let i = 1; i <= 10; i++) feet = drv.update({ t: (t = i * dt), x: 0, z: 0, vx: 0, vz: 0 });
  const rest = poseFor({ ...base, t: 1, feet });
  const ankleY = (p: ReturnType<typeof poseFor>): number => legPoints(p.legR, 1).ankle.y + p.rootY;
  const gap = (p: ReturnType<typeof poseFor>): number => legGap(p.legR, p.legL).foot;
  const restGap = gap(rest);
  // hop: the body lifts (pose) and the stride driver swings the feet out wide in the air
  for (let i = 0; i < 4; i++) feet = drv.update({ t: (t += dt), x: 0, z: 0, vx: 0, vz: 0, hop: HOP_TIME * (1 - (i + 1) / 10) });
  const air = poseFor({ ...base, t: 1, feet, hop: HOP_TIME - 4 * dt });
  assert.ok(ankleY(air) > ankleY(rest) + 0.03, 'feet off the floor in the air');
  assert.ok(air.rootY > rest.rootY + 0.03, 'body off the floor in the air');
  assert.ok(gap(air) > restGap + 0.06, `feet spread in the air: ${gap(air).toFixed(2)} m vs ${restGap.toFixed(2)} m`);
  for (let i = 4; i < 9; i++) feet = drv.update({ t: (t += dt), x: 0, z: 0, vx: 0, vz: 0, hop: HOP_TIME * (1 - (i + 1) / 10) });
  feet = drv.update({ t: (t += dt), x: 0, z: 0, vx: 0, vz: 0, land: HOP_LAND });
  const landed = poseFor({ ...base, t: 1, feet, land: HOP_LAND });
  const wide = feet.r.z - feet.l.z;
  assert.ok(HOP_WIDE > 0.1, 'wide landing');
  assert.ok(wide > restGap + 0.25, `feet land wide: ${wide.toFixed(2)} m apart`);
  assert.ok(landed.rootY < rest.rootY - 0.06, `hips sink on the landing: ${(100 * (landed.rootY - rest.rootY)).toFixed(1)} cm`);
  assert.ok(landed.legR.knee > rest.legR.knee + 0.15, 'knees bend on the landing');
  assert.ok(Math.abs(feet.r.y - ANKLE_FLOOR) < 1e-6 && Math.abs(feet.l.y - ANKLE_FLOOR) < 1e-6, 'feet on the floor on landing');
  // the wide stance stays: the feet hold their world spot while on the floor, and come home only in the air
  const pz = [feet.r.z, feet.l.z];
  let movedOnFloor = 0;
  let heldWide = wide;
  for (let i = 0; i < 90; i++) {
    const land = Math.max(0, HOP_LAND - (i + 1) * dt);
    feet = drv.update({ t: (t += dt), x: 0, z: 0, vx: 0, vz: 0, land });
    const zs = [feet.r.z, feet.l.z];
    const ys = [feet.r.y - ANKLE_FLOOR, feet.l.y - ANKLE_FLOOR];
    for (let k = 0; k < 2; k++) {
      if (Math.abs(zs[k]! - pz[k]!) > 0.002 && ys[k]! < 0.02) movedOnFloor += Math.abs(zs[k]! - pz[k]!);
      pz[k] = zs[k]!;
    }
    if (land > 0) heldWide = Math.min(heldWide, feet.r.z - feet.l.z);
  }
  assert.ok(movedOnFloor < 0.02, `${(100 * movedOnFloor).toFixed(1)} cm slid on the floor while coming home`);
  const home = restGap + 0.02;
  assert.ok(Math.abs(feet.r.z - feet.l.z - restGap) < home - restGap, `back home with steps: ${(feet.r.z - feet.l.z).toFixed(2)} m apart`);
  assert.ok(Math.abs(feet.r.z - 0.21) < 0.02 && Math.abs(feet.l.z + 0.21) < 0.02, 'feet beside the body again');
  assert.ok(heldWide > wide - 0.01, 'the wide stance holds during the landing');
});

test('M2 pivot: when the body turns toward the ball the planted feet stay put (pivot steps, no rotating feet)', () => {
  const w = createFootWatcher({ gait, strokes });
  const dt = 1 / 60;
  for (let i = 0; i < 180; i++) {
    const t = i * dt;
    // 1 s standing, then the ball is behind the player: the body turns right around (180 deg)
    const incoming = t >= 1.0;
    w.update({
      t, x: -2, z: 0, vx: 0, vz: 0, dt, play: true, swingT: -1, serveT: -1, stroke: 'forehand', ballY: 1.2,
      ballZ: 0, ballRelX: incoming ? -3 : 0, incoming, slide: false, slideDir: 1, surface: 'hard', frame: null,
    });
  }
  const tot = w.tot;
  assert.ok(tot.stances >= 2, `${tot.stances} pivot steps`);
  assert.ok(tot.slipM < 0.15, `${(100 * tot.slipM).toFixed(1)} cm of slip on a 180 deg turn in place (110.8 cm with rotating feet)`);
});

test('M2 grip depends on the surface: clay drags the most (and raises the most dust), then grass, hard and indoor', () => {
  type Surf = 'clay' | 'grass' | 'hard' | 'indoor';
  const dt = 1 / 60;
  // the same hard push (backpedal from rest at 14.4 m/s^2, the clay acceleration, for every surface): the stride
  // engine alone, so only the surface grip makes the difference
  const model = (surface: Surf): number => {
    const drv = createStrideDriver();
    let x = -10;
    let vx = 0;
    let slip = 0;
    for (let i = 0; i < 54; i++) {
      vx = Math.max(-7, vx - 14.4 * dt);
      x += vx * dt;
      slip += drv.update({ t: i * dt, x, z: 0, vx, vz: 0, surface }).slip?.m ?? 0;
    }
    return slip;
  };
  const mClay = model('clay');
  const mGrass = model('grass');
  const mHard = model('hard');
  const mIndoor = model('indoor');
  const f = (v: number): string => `${(100 * v).toFixed(1)} cm`;
  assert.ok(mClay > 0.08 && mClay > 3 * mGrass, `model: clay ${f(mClay)}, grass ${f(mGrass)}, hard ${f(mHard)}, indoor ${f(mIndoor)}`);
  assert.ok(mGrass > mHard && mHard > mIndoor && mHard < 0.02, `model: grass ${f(mGrass)} > hard ${f(mHard)} > indoor ${f(mIndoor)}`);
  // what the watcher measures on the displayed feet (procedural stride on every surface: backpedal has no clip)
  const watched = (surface: Surf): number => {
    const w = createFootWatcher({ gait, strokes });
    let x = -10;
    let vx = 0;
    for (let i = 0; i < 54; i++) {
      vx = Math.max(-7, vx - 14.4 * dt);
      x += vx * dt;
      w.update({
        t: i * dt, x, z: 0, vx, vz: 0, dt, play: true, swingT: -1, serveT: -1, stroke: 'forehand', ballY: 1, ballZ: 0,
        incoming: false, slide: false, slideDir: 1, surface, frame: null,
      });
    }
    assert.ok(w.tot.src.pose.st > 0, `${surface}: the procedural stride is the source`);
    return w.tot.slipM;
  };
  const clay = watched('clay');
  const grass = watched('grass');
  const hard = watched('hard');
  assert.ok(clay > 1.6 * hard && clay > grass, `measured: clay ${f(clay)}, grass ${f(grass)}, hard ${f(hard)}`);
  assert.ok(clay - hard > 0.06, `measured: clay ${f(clay)} vs hard ${f(hard)} on the same push`);
  assert.ok(FOOT_SLIP.clay.dust > FOOT_SLIP.grass.dust && FOOT_SLIP.grass.dust > FOOT_SLIP.hard.dust && FOOT_SLIP.hard.dust >= FOOT_SLIP.indoor.dust, 'dust strongest on clay');
});

test('M2 leg cross-fade: switching leg source blends from the old legs over 0.12 s', () => {
  const FA: Frame = { hips: [0, 0.9, 0], rAnkle: [0.1, 0.2, 0.1], lAnkle: [-0.1, 0.2, -0.1], rWrist: [0.3, 1.2, 0.3] };
  const FB: Frame = { hips: [0, 0.85, 0], rAnkle: [0.4, 0.2, 0.3], lAnkle: [-0.2, 0.2, -0.3], rWrist: [-0.3, 1.0, 0.1] };
  const m = createLegMixer();
  m.mix('clip', FA, 0.016);
  const first = m.mix('stride', FB, 0.016);
  assert.deepEqual(first.rAnkle, FA.rAnkle, 'the first stride frame still shows the clip legs');
  assert.deepEqual(first.rWrist, FB.rWrist, 'arms and torso stay those of the new frame');
  const mid = m.mix('stride', FB, 0.06);
  const k = (mid.rAnkle![0] - FA.rAnkle![0]) / (FB.rAnkle![0] - FA.rAnkle![0]);
  assert.ok(k > 0.05 && k < 0.95, `midway blend ${k.toFixed(2)}`);
  let last = mid;
  for (let i = 0; i < 10; i++) last = m.mix('stride', FB, 0.016);
  assert.deepEqual(last.rAnkle, FB.rAnkle, 'after 0.12 s the new legs are fully in');
  const mixed = mixLegs(FA, FB, 0.5);
  assert.ok(Math.abs(mixed.hips![1] - 0.875) < 1e-9, 'hips follow the blend too');
  m.reset();
  assert.deepEqual(m.mix('clip', FA, 0.016), FA, 'after reset there is no stale blend');
});

test('M2 back shot window: a lob that bounced 1,5-2 m behind the player is returned; lost only past the back box', () => {
  const setup = (behind: number): ReturnType<typeof newMatchState> => {
    const s = newMatchState(1, 'normal', 1, 'hard', false);
    s.phase = 'rally';
    s.isServe = false;
    s.lastHitBy = 1;
    s.bounces = 1;
    s.serveUnreturned = false;
    s.playerX = -12.35;
    s.playerZ = 0;
    s.auto.vx = 0;
    s.auto.vz = 0;
    s.ball.p = { x: s.playerX - behind, y: 0.7, z: 0.2 };
    s.ball.v = { x: -1.5, y: 1.5, z: 0 }; // rising after its bounce, like a lob
    s.ball.w = { x: 0, y: 0, z: 0 };
    s.prev = { p: { ...s.ball.p }, v: { ...s.ball.v }, w: { ...s.ball.w } };
    return s;
  };
  // swing now: contact 0.13 s later with the ball about 0.2 m farther behind (1.5 -> 1.7 m behind the feet)
  const s = setup(1.5);
  let hit = false;
  stepMatch(s, { move: 0, moveX: 0, swing: true, auto: false }, 1 / 240);
  for (let i = 0; i < 60 && !hit; i++) {
    stepMatch(s, { move: 0, moveX: 0, swing: false, auto: false }, 1 / 240);
    for (const e of drainMatchEvents(s)) if (e.type === 'hit' && e.by === 0) hit = true;
  }
  assert.ok(hit, 'back shot returned with the ball 1.7 m behind the player (old window ended at 1.1 m)');
  assert.equal(s.lastHitBy, 0);
  assert.ok(s.ball.v.x > 0, 'the ball goes back toward the far court');
  // no swing: the ball is lost only after it leaves the whole back box
  const k = setup(1.7);
  let behindAtLoss = 0;
  for (let i = 0; i < 240 && behindAtLoss === 0; i++) {
    stepMatch(k, { move: 0, moveX: 0, swing: false, auto: false }, 1 / 240);
    if (k.phase !== 'rally') behindAtLoss = k.playerX - k.ball.p.x;
  }
  assert.ok(behindAtLoss > backLostX && behindAtLoss < backLostX + 0.1, `lost ${behindAtLoss.toFixed(2)} m behind the player (box ${backLostX} m)`);
  assert.equal(backLostX, PLAYER.contactX + PLAYER.backReachX + PLAYER.backLost);
});
