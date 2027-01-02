// GIO-2 realistic movement wall (docs/MOVIMENTO-REALE.md §2.2): reaction 0.20 s, acceleration 6 m/s^2 (peak 7
// for 0.25 s after the split step), top speed 5.5 m/s (diagonal included), braking 8 m/s^2. Some wide balls are
// now out of reach. Numbers are measured on the real match loop, not only read from the config.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DT } from '../src/sim/ball.ts';
import { PAD, PLAYER, spaceOf } from '../src/config.ts';
import { newMatchState, stepMatch, type MatchState } from '../src/sim/match.ts';

function setBall(s: MatchState, p: [number, number, number], v: [number, number, number]): void {
  s.ball = { p: { x: p[0], y: p[1], z: p[2] }, v: { x: v[0], y: v[1], z: v[2] }, w: { x: 0, y: 0, z: 0 } };
  s.prev = { p: { ...s.ball.p }, v: { ...s.ball.v }, w: { ...s.ball.w } };
}

/** Rally with the ball parked high above the court: it never comes down, so the point stays live. */
function parkedRally(): MatchState {
  const s = newMatchState(1);
  s.phase = 'rally';
  s.isServe = false;
  s.lastHitBy = 0;
  s.bounces = 0;
  s.playerZ = 0;
  setBall(s, [0, 1000, 3], [0, 0, 0]);
  return s;
}

const MANUAL = { move: 0, moveX: 0, auto: false, moveHelp: 'manual', swing: false } as const;
const EPS = 1e-6;

test('GIO-2: the wall values are 5.5 m/s, 6/7 m/s^2, 0.20 s reaction, 8 m/s^2 brake; sprint stays under 6 m/s', () => {
  assert.equal(PLAYER.speed, 5.5);
  assert.equal(PLAYER.auto.speed, 5.5);
  assert.equal(PLAYER.auto.accel, 6);
  assert.equal(PLAYER.auto.accelPeak, 7);
  assert.equal(PLAYER.auto.splitBurst, 0.25);
  assert.equal(PLAYER.auto.brake, 8);
  assert.equal(PLAYER.auto.reaction, 0.2);
  assert.ok(PLAYER.speed * PAD.sprintMul <= 6 + EPS, 'sprint top speed stays under 6 m/s');
  assert.ok(Math.abs(PLAYER.speed * PAD.sprintMul - 5.94) < 0.005, 'sprint top speed is 5.94 m/s');
});

test('GIO-2: the autopilot waits 0.20 s for a new ball, then pushes at 7 m/s^2 for the split-step burst', () => {
  const s = parkedRally();
  s.lastHitBy = 1;
  s.bounces = 0;
  s.playerZ = 0;
  setBall(s, [8, 1.6, 3], [-16, 3, 0]); // incoming ball toward z = 3
  let z = s.playerZ;
  let firstMove = -1;
  let firstMoveT = NaN;
  let prevVx = 0;
  let prevVz = 0;
  let burstPeak = 0;
  let latePeak = 0;
  let lateSteps = 0;
  let peakSpeed = 0;
  for (let k = 1; k <= 240; k++) {
    stepMatch(s, { move: 0, swing: false }, DT);
    const t = k * DT;
    if (s.playerZ !== z && firstMove < 0) {
      firstMove = k;
      firstMoveT = t;
      assert.ok(t >= PLAYER.auto.reaction - EPS, `no movement before the reaction: first at ${t.toFixed(3)} s`);
      assert.ok(t <= PLAYER.auto.reaction + 2 * DT, `starts right after the reaction: first at ${t.toFixed(3)} s`);
    }
    const ax = (s.auto.vx - prevVx) / DT;
    const az = (s.auto.vz - prevVz) / DT;
    const dv = Math.hypot(ax, az);
    if (ax > 0.01 && az > 0.01) {
      assert.ok(dv <= PLAYER.auto.accelPeak + EPS, `push acceleration ${dv.toFixed(2)} never above 7 m/s^2`);
      if (t <= PLAYER.auto.reaction + PLAYER.auto.splitBurst) burstPeak = Math.max(burstPeak, dv);
      else if (t > PLAYER.auto.reaction + PLAYER.auto.splitBurst + 2 * DT) {
        latePeak = Math.max(latePeak, dv);
        lateSteps++;
      }
    }
    peakSpeed = Math.max(peakSpeed, Math.hypot(s.auto.vx, s.auto.vz));
    prevVx = s.auto.vx;
    prevVz = s.auto.vz;
    z = s.playerZ;
  }
  assert.ok(firstMove > 0, 'the autopilot moves after the reaction delay');
  assert.ok(Math.abs(firstMoveT - (Math.round(PLAYER.auto.reaction / DT) + 1) * DT) < 1e-9, 'first move is the step after 0.20 s');
  assert.ok(Math.abs(burstPeak - PLAYER.auto.accelPeak) < 0.02, `split-step push is 7 m/s^2 (got ${burstPeak.toFixed(2)})`);
  assert.ok(lateSteps >= 10, 'still speeding up normally after the burst');
  assert.ok(Math.abs(latePeak - PLAYER.auto.accel) < 0.02, `normal push is 6 m/s^2 (got ${latePeak.toFixed(2)})`);
  assert.ok(peakSpeed <= PLAYER.speed + EPS, `speed ${peakSpeed.toFixed(2)} m/s never above 5.5`);
});

test('GIO-2: autopilot from rest accelerates at 6 m/s^2 and tops out at 5.5 m/s walking home from the side limit', () => {
  const s = parkedRally();
  s.playerZ = 8.2;
  let prev = 0;
  let maxAcc = 0;
  let peak = 0;
  let topT = -1;
  for (let k = 1; k <= 720; k++) {
    stepMatch(s, { move: 0, swing: false }, DT);
    const speed = Math.abs(s.auto.vz);
    assert.ok(speed <= PLAYER.speed + EPS, `autopilot speed ${speed.toFixed(2)} never above 5.5 m/s`);
    if (speed > prev + 1e-9) maxAcc = Math.max(maxAcc, (speed - prev) / DT);
    if (speed >= PLAYER.speed - EPS && topT < 0) topT = k * DT;
    peak = Math.max(peak, speed);
    prev = speed;
  }
  assert.ok(Math.abs(maxAcc - PLAYER.auto.accel) < 0.02, `autopilot starts at 6 m/s^2 (got ${maxAcc.toFixed(2)})`);
  assert.ok(Math.abs(peak - PLAYER.speed) < EPS, `autopilot reaches 5.5 m/s (got ${peak.toFixed(3)})`);
  assert.ok(Math.abs(topT - PLAYER.speed / PLAYER.auto.accel) < 2 * DT, `ramp takes 5.5/6 = 0.92 s (got ${topT.toFixed(3)})`);
  assert.ok(Math.abs(s.playerZ) < 0.02, 'back home after the run');
});

test('GIO-2: manual keys ramp at 6 m/s^2, top out at 5.5 m/s and brake to a stop at 8 m/s^2', () => {
  const s = parkedRally();
  let prev = 0;
  let maxAcc = 0;
  let peak = 0;
  let topT = -1;
  for (let k = 1; k <= 240; k++) {
    stepMatch(s, { ...MANUAL, move: 1 }, DT);
    const v = s.auto.vz;
    assert.ok(v <= PLAYER.speed + EPS, `manual speed ${v.toFixed(2)} never above 5.5 m/s`);
    if (v > prev + 1e-9) maxAcc = Math.max(maxAcc, (v - prev) / DT);
    if (k === Math.round(0.5 / DT)) assert.ok(Math.abs(v - 3.0) < 0.02, `at 0.5 s the speed is 3.0 m/s (got ${v.toFixed(2)})`);
    if (k === Math.round(0.8 / DT)) assert.ok(Math.abs(v - 4.8) < 0.02, `at 0.8 s the speed is 4.8 m/s (got ${v.toFixed(2)})`);
    if (v >= PLAYER.speed - EPS && topT < 0) topT = k * DT;
    peak = Math.max(peak, v);
    prev = v;
  }
  assert.ok(Math.abs(maxAcc - PLAYER.auto.accel) < 0.02, `manual start is 6 m/s^2 (got ${maxAcc.toFixed(2)})`);
  assert.ok(Math.abs(peak - PLAYER.speed) < EPS, `manual reaches 5.5 m/s (got ${peak.toFixed(3)})`);
  assert.ok(Math.abs(topT - PLAYER.speed / PLAYER.auto.accel) < 2 * DT, `ramp takes 0.92 s (got ${topT.toFixed(3)})`);
  const zTop = s.playerZ;
  let prevV = s.auto.vz;
  let decMax = 0;
  let stopT = -1;
  for (let k = 1; k <= 240; k++) {
    stepMatch(s, MANUAL, DT);
    const v = s.auto.vz;
    if (prevV - v > 1e-9) decMax = Math.max(decMax, (prevV - v) / DT);
    if (v === 0 && stopT < 0) stopT = k * DT;
    prevV = v;
  }
  const stopDist = s.playerZ - zTop;
  assert.ok(Math.abs(decMax - PLAYER.auto.brake) < 0.02, `brake is 8 m/s^2 (got ${decMax.toFixed(2)})`);
  assert.ok(Math.abs(stopDist - (PLAYER.speed * PLAYER.speed) / (2 * PLAYER.auto.brake)) < 0.04, `stop distance ${stopDist.toFixed(2)} m`);
  assert.ok(Math.abs(stopT - PLAYER.speed / PLAYER.auto.brake) < 0.03, `stop time ${stopT.toFixed(2)} s`);
});

test('GIO-2: a diagonal run shares the 5.5 m/s budget in manual, partial and full help', () => {
  for (const help of ['manual', 'partial', 'full'] as const) {
    const s = parkedRally();
    const x0 = s.playerX;
    const z0 = s.playerZ;
    let px = x0;
    let pz = z0;
    let peakStep = 0;
    let peakState = 0;
    for (let k = 1; k <= 360; k++) {
      stepMatch(s, { move: 1, moveX: -1, auto: help !== 'manual', moveHelp: help, swing: false }, DT);
      const speed = Math.hypot(s.playerX - px, s.playerZ - pz) / DT;
      assert.ok(speed <= PLAYER.speed + EPS, `${help}: diagonal step speed ${speed.toFixed(2)} never above 5.5 m/s`);
      assert.ok(Math.hypot(s.auto.vx, s.auto.vz) <= PLAYER.speed + EPS, `${help}: state speed never above 5.5 m/s`);
      peakStep = Math.max(peakStep, speed);
      peakState = Math.max(peakState, Math.hypot(s.auto.vx, s.auto.vz));
      px = s.playerX;
      pz = s.playerZ;
    }
    assert.ok(Math.abs(peakStep - PLAYER.speed) < 0.05, `${help}: diagonal reaches the cap (${peakStep.toFixed(2)} m/s)`);
    assert.ok(Math.abs(peakState - PLAYER.speed) < 0.05, `${help}: velocity state reaches the cap (${peakState.toFixed(2)} m/s)`);
    assert.ok(Math.abs(s.playerZ - z0) > 1 && Math.abs(s.playerX - x0) > 0.5, `${help}: both axes moved`);
  }
});

test('GIO-2: a diagonal start grows the total speed at 6 m/s² in manual, partial and full help', () => {
  for (const help of ['manual', 'partial', 'full'] as const) {
    const s = parkedRally();
    let vx = s.auto.vx;
    let vz = s.auto.vz;
    let maxAccel = 0;
    for (let k = 1; k <= 120; k++) {
      stepMatch(s, { move: 1, moveX: -1, auto: help !== 'manual', moveHelp: help, swing: false }, DT);
      const accel = Math.hypot(s.auto.vx - vx, s.auto.vz - vz) / DT;
      assert.ok(accel <= PLAYER.auto.accel + 0.02, `${help}: total acceleration ${accel.toFixed(2)} m/s² never above 6`);
      maxAccel = Math.max(maxAccel, accel);
      vx = s.auto.vx;
      vz = s.auto.vz;
    }
    assert.ok(Math.abs(maxAccel - PLAYER.auto.accel) < 0.02, `${help}: diagonal push is 6 m/s² (got ${maxAccel.toFixed(2)})`);
    const speed = Math.hypot(s.auto.vx, s.auto.vz);
    assert.ok(Math.abs(speed - 3.0) < 0.05, `${help}: after 0.5 s total speed is 3.0 m/s (got ${speed.toFixed(2)})`);
  }
});

test('GIO-2: a diagonal split-step push is 7 m/s² after the reaction and 6 m/s² after the burst', () => {
  for (const help of ['partial', 'full'] as const) {
    const s = parkedRally();
    s.lastHitBy = 1;
    s.bounces = 0;
    s.playerZ = 0;
    setBall(s, [8, 1.6, 3], [-16, 3, 0]);
    let vx = s.auto.vx;
    let vz = s.auto.vz;
    let early = 0;
    let burst = 0;
    let late = 0;
    for (let k = 1; k <= 180; k++) {
      const t = k * DT;
      const input = help === 'full'
        ? { move: 1, moveX: -1, auto: true, moveHelp: help, swing: false }
        : { move: 0, moveX: -1, auto: true, moveHelp: help, swing: false };
      stepMatch(s, input, DT);
      const accel = Math.hypot(s.auto.vx - vx, s.auto.vz - vz) / DT;
      if (accel > 0.05) {
        assert.ok(accel <= PLAYER.auto.accelPeak + 0.02, `${help}: total acceleration ${accel.toFixed(2)} m/s² never above 7`);
        if (t < PLAYER.auto.reaction) early = Math.max(early, accel);
        else if (t <= PLAYER.auto.reaction + PLAYER.auto.splitBurst) burst = Math.max(burst, accel);
        else if (t > PLAYER.auto.reaction + PLAYER.auto.splitBurst + 2 * DT) late = Math.max(late, accel);
      }
      vx = s.auto.vx;
      vz = s.auto.vz;
    }
    assert.ok(Math.abs(early - PLAYER.auto.accel) < 0.02, `${help}: before the reaction the keys push at 6 m/s² (got ${early.toFixed(2)})`);
    assert.ok(Math.abs(burst - PLAYER.auto.accelPeak) < 0.02, `${help}: split-step diagonal push is 7 m/s² (got ${burst.toFixed(2)})`);
    assert.ok(Math.abs(late - PLAYER.auto.accel) < 0.02, `${help}: after the burst the push is 6 m/s² (got ${late.toFixed(2)})`);
  }
});

test('GIO-2: a mixed move (one axis pushing, the other braking) keeps total acceleration within 8 m/s² in all helps', () => {
  for (const help of ['manual', 'partial', 'full'] as const) {
    const s = parkedRally();
    // Build a diagonal run up to 5.5 m/s, then release the sideways key and keep pushing forward: x speeds up
    // while z brakes (or turns back), a mixed move the old per-axis limit let reach 10 m/s².
    for (let k = 1; k <= 360; k++) {
      stepMatch(s, { move: 1, moveX: 1, auto: help !== 'manual', moveHelp: help, swing: false }, DT);
    }
    assert.ok(Math.abs(Math.hypot(s.auto.vx, s.auto.vz) - PLAYER.speed) < 0.05, `${help}: diagonal run reaches 5.5 m/s`);
    let prevVx = s.auto.vx;
    let prevVz = s.auto.vz;
    let mixedSteps = 0;
    let mixedMax = 0;
    for (let k = 1; k <= 90; k++) {
      stepMatch(s, { move: 0, moveX: 1, auto: help !== 'manual', moveHelp: help, swing: false }, DT);
      const ax = (s.auto.vx - prevVx) / DT;
      const az = (s.auto.vz - prevVz) / DT;
      const accel = Math.hypot(ax, az);
      assert.ok(accel <= PLAYER.auto.brake + 0.02, `${help}: mixed total acceleration ${accel.toFixed(2)} never above 8 m/s²`);
      if ((ax > 0.01 && az < -0.01) || (az > 0.01 && ax < -0.01)) {
        mixedSteps++;
        mixedMax = Math.max(mixedMax, accel);
      }
      prevVx = s.auto.vx;
      prevVz = s.auto.vz;
    }
    assert.ok(mixedSteps >= 10, `${help}: the mixed phase pushed one axis and braked the other (${mixedSteps} steps)`);
    assert.ok(Math.abs(mixedMax - PLAYER.auto.brake) < 0.02, `${help}: mixed acceleration is capped at 8 m/s² (got ${mixedMax.toFixed(2)})`);
  }
});

test('GIO-2: diagonal braking caps total deceleration at 8 m/s² and stops in v²/(2·8) m in all helps', () => {
  for (const help of ['manual', 'partial', 'full'] as const) {
    const s = parkedRally();
    for (let k = 1; k <= 360; k++) {
      stepMatch(s, { move: 1, moveX: 1, auto: help !== 'manual', moveHelp: help, swing: false }, DT);
    }
    const x0 = s.playerX;
    const z0 = s.playerZ;
    const v0 = Math.hypot(s.auto.vx, s.auto.vz);
    assert.ok(Math.abs(v0 - PLAYER.speed) < 0.05, `${help}: starts the brake from 5.5 m/s (got ${v0.toFixed(2)})`);
    let prevVx = s.auto.vx;
    let prevVz = s.auto.vz;
    let decelSteps = 0;
    let maxDecel = 0;
    let stopT = -1;
    for (let k = 1; k <= 240; k++) {
      stepMatch(s, { move: 0, moveX: 0, auto: help !== 'manual', moveHelp: help, swing: false }, DT);
      const ax = (s.auto.vx - prevVx) / DT;
      const az = (s.auto.vz - prevVz) / DT;
      const accel = Math.hypot(ax, az);
      assert.ok(accel <= PLAYER.auto.brake + 0.02, `${help}: diagonal brake ${accel.toFixed(2)} never above 8 m/s²`);
      if (Math.hypot(s.auto.vx, s.auto.vz) < Math.hypot(prevVx, prevVz) - 1e-6) {
        decelSteps++;
        maxDecel = Math.max(maxDecel, accel);
      }
      if (s.auto.vx === 0 && s.auto.vz === 0 && stopT < 0) stopT = k * DT;
      prevVx = s.auto.vx;
      prevVz = s.auto.vz;
    }
    assert.ok(decelSteps > 0, `${help}: there were braking steps`);
    assert.ok(maxDecel >= 7.3 && maxDecel <= PLAYER.auto.brake + 0.02, `${help}: diagonal brake is 8 m/s² (7.5 with the hard turn), got ${maxDecel.toFixed(2)}`);
    if (help === 'manual') {
      // Both keys released in manual help: pure stop along the diagonal, no autopilot pull home.
      const stopDist = Math.hypot(s.playerX - x0, s.playerZ - z0);
      assert.ok(Math.abs(stopDist - (PLAYER.speed * PLAYER.speed) / (2 * PLAYER.auto.brake)) < 0.04, `diagonal stop distance ${stopDist.toFixed(2)} m`);
      assert.ok(Math.abs(stopT - PLAYER.speed / PLAYER.auto.brake) < 0.03, `diagonal stop time ${stopT.toFixed(2)} s`);
    }
  }
});

test('GIO-2: the full-help autopilot keeps mixed pushes and braking within 8 m/s² on a diagonal incoming ball', () => {
  const s = parkedRally();
  s.lastHitBy = 1;
  s.bounces = 0;
  s.playerZ = 0;
  setBall(s, [8, 1.6, 3], [-16, 3, 0]);
  const x0 = s.playerX;
  let prevVx = 0;
  let prevVz = 0;
  let maxAccel = 0;
  let mixedSteps = 0;
  let maxXMove = 0;
  let maxZMove = 0;
  for (let k = 1; k <= 400; k++) {
    stepMatch(s, { move: 0, swing: false }, DT);
    // An arrival snap (small speed zeroed on the aim) is not acceleration, on that axis only: the other axis
    // keeps its own acceleration and is still checked (a snap must not brake it).
    const snapX = s.auto.vx === 0 && Math.abs(prevVx) > 1e-6 && Math.abs(prevVx) < 0.85;
    const snapZ = s.auto.vz === 0 && Math.abs(prevVz) > 1e-6 && Math.abs(prevVz) < 0.85;
    const ax = snapX ? 0 : (s.auto.vx - prevVx) / DT;
    const az = snapZ ? 0 : (s.auto.vz - prevVz) / DT;
    const accel = Math.hypot(ax, az);
    assert.ok(accel <= PLAYER.auto.brake + 0.02, `autopilot total acceleration ${accel.toFixed(2)} never above 8 m/s²`);
    maxAccel = Math.max(maxAccel, accel);
    if ((ax > 0.01 && az < -0.01) || (az > 0.01 && ax < -0.01)) mixedSteps++;
    assert.ok(Math.hypot(s.auto.vx, s.auto.vz) <= PLAYER.speed + EPS, 'autopilot speed never above 5.5 m/s');
    maxXMove = Math.max(maxXMove, Math.abs(s.playerX - x0));
    maxZMove = Math.max(maxZMove, Math.abs(s.playerZ));
    prevVx = s.auto.vx;
    prevVz = s.auto.vz;
  }
  assert.ok(mixedSteps >= 5, `the incoming ball made the autopilot mix push and brake (${mixedSteps} steps)`);
  assert.ok(maxAccel <= PLAYER.auto.brake + 0.02, `autopilot peak ${maxAccel.toFixed(2)} m/s²`);
  assert.ok(maxXMove > 0.5 && maxZMove > 0.5, `autopilot moved on both axes (x ${maxXMove.toFixed(2)} m, z ${maxZMove.toFixed(2)} m)`);
});

test('GIO-2: a diagonal key run holds the sideline and depth limits in manual, partial and full help', () => {
  const space = spaceOf('hard');
  for (const help of ['manual', 'partial', 'full'] as const) {
    const s = parkedRally();
    let maxZ = 0;
    for (let k = 1; k <= 1200; k++) {
      stepMatch(s, { move: 1, moveX: 1, auto: help !== 'manual', moveHelp: help, swing: false }, DT);
      assert.ok(s.playerZ <= space.zLimit + EPS, `${help}: z ${s.playerZ.toFixed(4)} never above the limit ${space.zLimit}`);
      assert.ok(s.playerZ >= -space.zLimit - EPS, `${help}: z ${s.playerZ.toFixed(4)} never below -${space.zLimit}`);
      assert.ok(s.playerX <= PLAYER.xMax + EPS && s.playerX >= space.xMin - EPS, `${help}: x ${s.playerX.toFixed(4)} stays inside the depth limits`);
      maxZ = Math.max(maxZ, s.playerZ);
    }
    assert.ok(Math.abs(maxZ - space.zLimit) < 0.01, `${help}: the run reaches the sideline limit (${maxZ.toFixed(3)} m)`);
    assert.ok(Math.abs(s.playerZ - space.zLimit) < 0.01, `${help}: the player stays on the sideline limit (z ${s.playerZ.toFixed(3)} m)`);
    assert.ok(Math.abs(s.playerX - PLAYER.xMax) < 0.01, `${help}: the forward run stops on the net limit (x ${s.playerX.toFixed(3)} m)`);
  }
});

test('GIO-2: the arrival snap of one axis never brakes the other axis in manual, partial and full help', () => {
  const space = spaceOf('hard');
  for (const help of ['manual', 'partial', 'full'] as const) {
    const s = parkedRally();
    let prevVx = 0;
    let prevVz = 0;
    let snaps = 0;
    for (let k = 1; k <= 1200; k++) {
      stepMatch(s, { move: 1, moveX: 1, auto: help !== 'manual', moveHelp: help, swing: false }, DT);
      // The arrival snap lands an axis exactly on its limit from a small speed; the other axis is still running.
      const snapZ = s.auto.vz === 0 && prevVz !== 0 && s.playerZ === space.zLimit;
      const snapX = s.auto.vx === 0 && prevVx !== 0 && s.playerX === PLAYER.xMax;
      if (snapZ) {
        snaps++;
        const decelX = Math.abs(s.auto.vx - prevVx) / DT;
        assert.ok(decelX <= PLAYER.auto.brake + 0.02, `${help}: z snap at z=${space.zLimit} brakes x at ${decelX.toFixed(1)} m/s² (vx ${prevVx.toFixed(2)} -> ${s.auto.vx.toFixed(2)})`);
      }
      if (snapX) {
        snaps++;
        const decelZ = Math.abs(s.auto.vz - prevVz) / DT;
        assert.ok(decelZ <= PLAYER.auto.brake + 0.02, `${help}: x snap at x=${PLAYER.xMax} brakes z at ${decelZ.toFixed(1)} m/s² (vz ${prevVz.toFixed(2)} -> ${s.auto.vz.toFixed(2)})`);
      }
      prevVx = s.auto.vx;
      prevVz = s.auto.vz;
    }
    assert.ok(snaps >= 2, `${help}: both axes snapped on their limit during the run (${snaps} snaps)`);
  }
});

test('GIO-2: a wide ball near the sideline is out of reach from the middle (not every ball is chaseable)', () => {
  const s = parkedRally();
  s.lastHitBy = 1;
  s.bounces = 0;
  s.playerZ = 0;
  s.playerX = PLAYER.x;
  setBall(s, [-2, 1.2, 3.8], [-16, 1, 0]); // crosses the racket plane about 0.7 s after it starts
  const planeX = PLAYER.x + PLAYER.contactX;
  let plane: { t: number; z: number; pz: number } | null = null;
  for (let k = 1; k <= 180 && !plane; k++) {
    stepMatch(s, { move: 0, swing: false }, DT);
    if (s.ball.p.x <= planeX) plane = { t: s.t, z: s.ball.p.z, pz: s.playerZ };
  }
  assert.ok(plane, 'the ball crossed the racket plane');
  const gap = Math.abs(plane.z - plane.pz);
  assert.ok(gap > PLAYER.reachZ + 1, `at the plane the ball is ${gap.toFixed(2)} m away (reach ${PLAYER.reachZ} m): out of reach`);
  assert.ok(Math.abs(plane.pz) < 1.2, 'the player moved toward it but only covered part of the gap');
  assert.ok(plane.t < 0.8, 'the ball arrived before the player could cover 3.8 m from a 0.20 s reaction');
});
