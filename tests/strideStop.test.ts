// Regression for the human's stop after the recovery shuffle (M7 collaudo «scambio»; GIO-2 realistic movement:
// stop at t = 5.87 s): the stride used to snap the foot in the air back to the spot it was planted on (a wide lunge
// in one frame) and then drag it home 0.48 m; the autopilot's 2 cm arrival snap (stepAutoMove) also read as a 4.85 m/s
// sprint for one frame. The collaudo test runs the real sim and copies the view inputs of player.ts (speed, hop/land
// timers, yaw): it finds the recovery stop and pins the numbers (view speed about -0.74 m/s just before the snap).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DT } from '../src/sim/ball.ts';
import { PLAYER } from '../src/config.ts';
import { drainMatchEvents, newMatchState, stepMatch } from '../src/sim/match.ts';
import { createCheckRally } from '../src/sim/checkRally.ts';
import { faceTarget, stepYaw, trackSpeed, VEL_ACC } from '../src/render/bodyFrame.ts';
import { ANKLE_FLOOR, STRIDE, createStrideDriver, urgencyOf, type StrideFeet, type StrideSnapshot } from '../src/render/stride.ts';
import { HOP_LAND, HOP_TIME } from '../src/render/anim.ts';

test('view speed: the autopilot arrival snap is not a sprint; real accelerations pass; a reset gives 0', () => {
  const dt = DT;
  // 0.73 m/s left, then the autopilot snaps 2 cm to the target and sets v = 0 (stepAutoMove: 2 cm in 1/240 s = 4.8 m/s)
  let v = -0.73;
  v = trackSpeed(v, -0.02 / dt, dt);
  assert.ok(Math.abs(v + 0.73) <= VEL_ACC * dt + 1e-9, 'the change is capped at VEL_ACC');
  assert.ok(Math.abs(v) < 1.5, `snap frame: ${v.toFixed(2)} m/s instead of -4.8`);
  let n = 0;
  while (v !== 0 && n < 20) {
    v = trackSpeed(v, 0, dt);
    n++;
  }
  assert.equal(v, 0, 'stops');
  assert.ok(n <= 5, `at rest within ${n} steps after the snap`);
  // real accelerations pass unchanged: autopilot start 24 m/s² per sim step, and per 1/60 s frame
  for (const span of [dt, 1 / 60]) {
    let s = 0;
    for (let i = 0; i < 8; i++) {
      const raw = Math.min(PLAYER.speed, s + 24 * span);
      const next = trackSpeed(s, raw, span);
      assert.ok(Math.abs(next - raw) < 1e-9, `24 m/s² over ${span.toFixed(3)} s passes unchanged`);
      s = next;
    }
  }
  assert.equal(trackSpeed(3, 600, dt), 0, 'a jump too big to be a move (rewind, reset on a new point) gives 0');
  assert.equal(trackSpeed(0, 9, 0.5), PLAYER.speed, 'still capped at the top speed');
});

/** Per-step checks on the settle frames (from the stop on): no jump, no slide on the floor, feet at home, small box. */
function checkSettle(feet: StrideFeet[], axis: 'x' | 'z', homeTol = 0.02): void {
  let prev = feet[0]!;
  let floorMove = 0;
  let air = false;
  for (let k = 1; k < feet.length; k++) {
    const f = feet[k]!;
    const where = `settle frame ${k} of ${feet.length - 1}`;
    for (const side of ['l', 'r'] as const) {
      assert.ok(Math.abs(f[side][axis]) < 0.27, `${where}: foot ${side} at ${f[side][axis].toFixed(2)} m (no wide lunge out of the stop)`);
      assert.ok(Math.abs(f[side][axis] - prev[side][axis]) < 0.012, `${where}: foot ${side} jumped ${(f[side][axis] - prev[side][axis]).toFixed(3)} m in one step`);
      assert.ok(Math.abs(f[side].y - prev[side].y) < 0.012, `${where}: ankle ${side} height jumped ${(f[side].y - prev[side].y).toFixed(3)} m in one step`);
      if (f[side].y - ANKLE_FLOOR < 0.012) floorMove += Math.abs(f[side][axis] - prev[side][axis]);
      if (f[side].y - ANKLE_FLOOR > 0.012) air = true;
    }
    prev = f;
  }
  assert.ok(floorMove < 0.02, `a foot on the floor never slides (${(100 * floorMove).toFixed(1)} cm in total)`);
  assert.ok(air, 'the foot in the air lands with a step (it is lifted while it moves home)');
  const last = feet[feet.length - 1]!;
  assert.equal(last.settled, true, 'settled (feet home, no step running)');
  if (axis === 'z') assert.ok(Math.abs(last.r.z - STRIDE.width) <= homeTol && Math.abs(last.l.z + STRIDE.width) <= homeTol, 'feet beside the body again');
  else assert.ok(Math.abs(last.r.x) <= homeTol && Math.abs(last.l.x) <= homeTol, 'feet beside the body again');
}

test('stride stop mid-swing: the foot in the air lands at home with a step, no snap back and no slide', () => {
  // 1. shuffle left (−z) at 0.9 m/s until a foot is well in the air, then the body stops (the view speed falls
  // with trackSpeed over a few frames, as after the autopilot's 2 cm arrival snap)
  const drv = createStrideDriver();
  let t = 0;
  let z = 2.4;
  let f = drv.update({ t, x: 0, z, vx: 0, vz: 0 });
  for (let i = 0; i < 24; i++) f = drv.update({ t: (t += DT), x: 0, z, vx: 0, vz: 0 });
  let v = -0.9;
  let inAir = false;
  for (let i = 0; i < 240 && !inAir; i++) {
    z += v * DT;
    f = drv.update({ t: (t += DT), x: 0, z, vx: 0, vz: v });
    inAir = Math.max(f.l.y, f.r.y) - ANKLE_FLOOR > 0.035;
  }
  assert.ok(inAir, 'a foot is in the air when the body stops');
  const zBody = z;
  const out: StrideFeet[] = [];
  let prevF = f;
  let stopFrom: StrideFeet | null = null;
  let copy: ReturnType<typeof createStrideDriver> | null = null;
  for (let i = 0; i < 180; i++) {
    v = trackSpeed(v, 0, DT);
    f = drv.update({ t: (t += DT), x: 0, z: zBody, vx: 0, vz: v });
    if (i === 8) {
      // a snapshot taken mid-settle keeps the lift the landing step carries (the replay restarts from it)
      const snap: StrideSnapshot = drv.snapshot();
      assert.ok(snap.carry[0] > 0.005 || snap.carry[1] > 0.005, 'a landing step carries lift here');
      copy = createStrideDriver();
      copy.restore(snap);
    }
    if (copy) assert.deepEqual(copy.update({ t, x: 0, z: zBody, vx: 0, vz: 0 }), f, `restored driver follows the same steps (frame ${i})`);
    if (drv.snapshot().resting) {
      if (!stopFrom) stopFrom = prevF;
      out.push(f);
    }
    prevF = f;
  }
  // the first slow frame continues the swing target: no snap (the old code snapped the foot back to its planted
  // spot, ~0.3 m, with the ankle dropping 5 cm in one frame)
  assert.ok(stopFrom !== null, 'the stop frame was reached');
  assert.ok(Math.abs(out[0]!.r.z - stopFrom.r.z) < 0.01 && Math.abs(out[0]!.l.z - stopFrom.l.z) < 0.01, 'no snap at the stop');
  assert.ok(Math.abs(out[0]!.r.y - stopFrom.r.y) < 0.01 && Math.abs(out[0]!.l.y - stopFrom.l.y) < 0.01, 'no height jump at the stop');
  checkSettle(out, 'z');
  // 2. the same stop from a forward run: real brake (8 m/s² on hard) down to 0.5 m/s, then the autopilot snap
  const drv2 = createStrideDriver();
  t = 0;
  let x = 0;
  f = drv2.update({ t, x, z: 0, vx: 0, vz: 0 });
  for (let i = 0; i < 24; i++) f = drv2.update({ t: (t += DT), x, z: 0, vx: 0, vz: 0 });
  v = 5;
  inAir = false;
  for (let i = 0; i < 240 && !inAir; i++) {
    x += v * DT;
    f = drv2.update({ t: (t += DT), x, z: 0, vx: v, vz: 0 });
    inAir = Math.max(f.l.y, f.r.y) - ANKLE_FLOOR > 0.035;
  }
  assert.ok(inAir, 'a foot is in the air when the forward run brakes');
  while (v > 0.5) {
    v = Math.max(0.5, v - 8 * DT);
    x += v * DT;
    f = drv2.update({ t: (t += DT), x, z: 0, vx: v, vz: 0 });
  }
  const xStop = x + 0.015; // the autopilot's last 1.5 cm snap to the target
  const out2: StrideFeet[] = [];
  let raw: number = (xStop - x) / DT;
  x = xStop;
  prevF = f;
  stopFrom = null;
  for (let i = 0; i < 180; i++) {
    v = trackSpeed(v, raw, DT);
    raw = 0;
    f = drv2.update({ t: (t += DT), x, z: 0, vx: v, vz: 0 });
    if (drv2.snapshot().resting) {
      if (!stopFrom) stopFrom = prevF;
      out2.push(f);
    }
    prevF = f;
  }
  assert.ok(stopFrom !== null, 'forward stop: the stop frame was reached');
  assert.ok(Math.abs(out2[0]!.r.x - stopFrom.r.x) < 0.015 && Math.abs(out2[0]!.l.x - stopFrom.l.x) < 0.015, 'forward stop: no snap');
  assert.ok(Math.abs(out2[0]!.r.y - stopFrom.r.y) < 0.015 && Math.abs(out2[0]!.l.y - stopFrom.l.y) < 0.015, 'forward stop: no height jump');
  checkSettle(out2, 'x');
});

test('M7 collaudo «scambio»: the recovery stop at 5.87 s lands the swinging foot home, no pop and no 0.48 m slide', () => {
  const s = newMatchState(7, 'normal', 1, 'hard', false, false);
  const input = createCheckRally('scambio');
  const stride = createStrideDriver();
  let lastX = s.playerX;
  let lastZ = s.playerZ;
  let lastT = -1;
  let vx = 0;
  let vz = 0;
  let prevIncoming = false;
  let hop = 0;
  let land = 0;
  let yaw = 0;
  const feet: StrideFeet[] = [];
  let stopAt = -1;
  let vSnap = 0;
  let prevAutoVz = 0;
  for (let k = 0; k < 1600; k++) {
    stepMatch(s, input(s), DT);
    drainMatchEvents(s);
    const t = s.t;
    const nowX = s.playerX;
    const z = s.playerZ;
    const ball = s.ball.p;
    const dt = lastT >= 0 ? Math.min(Math.max(t - lastT, 0), 0.1) : 0;
    if (lastT >= 0 && t > lastT + 1e-4) {
      const span = t - lastT;
      vz = trackSpeed(vz, (z - lastZ) / span, span); // same as player.ts
      vx = trackSpeed(vx, (nowX - lastX) / span, span);
    }
    lastZ = z;
    lastX = nowX;
    lastT = t;
    const inPlay = s.phase === 'rally' || s.phase === 'serveFlight';
    const incoming = inPlay && s.lastHitBy === 1 && s.ball.v.x < 0;
    const swingT = s.swingT;
    const serveT = s.phase === 'serve' && s.score.server === 0 ? s.serveT : -1;
    if (incoming && !prevIncoming) {
      hop = HOP_TIME;
      land = 0;
    }
    prevIncoming = incoming;
    const hopBefore = hop;
    hop = Math.max(0, hop - dt);
    if (hopBefore > 0 && hop === 0) land = HOP_LAND;
    else if (land > 0) land = Math.max(0, land - dt);
    const relZ = ball.z - z;
    yaw = stepYaw(yaw, faceTarget(Math.atan2(relZ, ball.x - nowX), Math.abs(relZ), incoming, swingT >= 0, serveT), dt);
    const f = stride.update({
      t, x: nowX, z, vx, vz, yaw, surface: 'hard', grass: false, hop, land, urg: urgencyOf(Math.hypot(ball.x - nowX, ball.z - z)), calm: false,
    });
    // GIO-2: find the recovery stop (the autopilot's arrival snap to z = 0 after walking back from the first lob).
    if (stopAt < 0 && prevAutoVz < -0.5 && s.auto.vz === 0 && s.lastHitBy === 0 && s.phase === 'rally') {
      stopAt = k;
      vSnap = prevAutoVz;
    }
    if (stopAt >= 0 && k >= stopAt + 1 && k <= stopAt + 130) feet.push(f);
    prevAutoVz = s.auto.vz;
  }
  assert.ok(stopAt > 0, 'the recovery stop was reached in the scripted rally');
  assert.ok(Math.abs(vSnap + 0.74) < 0.05, `before the snap the view speed is about -0.74 m/s (got ${vSnap.toFixed(2)})`);
  assert.ok(feet.length >= 100, `settle frames collected: ${feet.length}`);
  checkSettle(feet, 'z', STRIDE.home); // the stride calls a foot home within STRIDE.home (0.06 m) of its spot
});
