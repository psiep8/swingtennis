import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BODY, HOP_LAND, HOP_TIME, type AnimInput } from '../src/render/anim.ts';
import { poseFor } from '../src/render/poses.ts';
import { ANKLE_FLOOR, LOAD, STRIDE, createStrideDriver, urgencyOf } from '../src/render/stride.ts';

const dt = 1 / 60;
const PLAYER_SPEED = 4.5; // below the sprint threshold; the sim lateral top speed is 5 m/s
const base: AnimInput = {
  t: 0, vz: 0, swingT: -1, swingKind: 'rally', swingSide: 1, ballY: 0.95, ballZ: 0.35, serveT: -1, hop: 0, mood: 'none', moodT: 0,
};

interface LoadRun {
  hip0: number; // hips height standing before the split step
  restH: number; // hips height in the loaded stance while waiting for the ball
  restKnee: number; // most bent knee (rad) in the loaded stance
  foot: number; // which foot lifts first: 0 = left, 1 = right
  liftT: number; // s from the move start to the first foot leaving the floor
  pushH: number; // highest hips in the 0.3 s after the move start (the push-off)
  relZ: number; // first landing foot z relative to the body at the plant (m, + = toward +z)
  relX: number;
  restZ: number; // first foot z relative to the body before the move
  wide: number; // right foot z minus left foot z before the move (m)
}

/** Stand, optional split step (hop, wide landing, 0.3 s wait for the ball), then move along z (start accel 20 m/s^2). */
const loadRun = (urg: number, split: boolean, dir = 1): LoadRun => {
  const drv = createStrideDriver();
  const sign = dir >= 0 ? 1 : -1;
  let t = 0;
  let z = 0;
  let f = drv.update({ t, x: 0, z, vx: 0, vz: 0, urg });
  for (let i = 0; i < 10; i++) f = drv.update({ t: (t += dt), x: 0, z, vx: 0, vz: 0, urg });
  const hip0 = BODY.hipY + poseFor({ ...base, t, feet: f }).rootY;
  if (split) {
    for (let i = 0; i < 9; i++) f = drv.update({ t: (t += dt), x: 0, z, vx: 0, vz: 0, hop: HOP_TIME * (1 - (i + 1) / 10), urg });
    f = drv.update({ t: (t += dt), x: 0, z, vx: 0, vz: 0, land: HOP_LAND, urg });
    for (let i = 0; i < 12; i++) f = drv.update({ t: (t += dt), x: 0, z, vx: 0, vz: 0, land: Math.max(0, HOP_LAND - (i + 1) * dt), urg });
    for (let i = 0; i < 18; i++) f = drv.update({ t: (t += dt), x: 0, z, vx: 0, vz: 0, urg }); // 0.3 s waiting for the ball
  }
  const restPose = poseFor({ ...base, t, feet: f });
  const restH = BODY.hipY + restPose.rootY;
  const restKnee = Math.max(restPose.legR.knee, restPose.legL.knee);
  const rest = [f.l.z, f.r.z];
  const restX = [f.l.x, f.r.x];
  const wide = f.r.z - f.l.z;
  let liftT = -1;
  let foot = -1;
  let relZ = 0;
  let relX = 0;
  let landed = false;
  let pushH = 0;
  for (let i = 0; i < 30; i++) {
    const v = sign * Math.min(PLAYER_SPEED, 20 * (i + 1) * dt);
    z += v * dt;
    f = drv.update({ t: (t += dt), x: 0, z, vx: 0, vz: v, urg });
    const p = poseFor({ ...base, t, vz: v, feet: f });
    pushH = Math.max(pushH, BODY.hipY + p.rootY);
    const yAir = [f.l.y - ANKLE_FLOOR, f.r.y - ANKLE_FLOOR];
    if (liftT < 0) {
      for (let k = 0; k < 2; k++) {
        if (yAir[k]! > 0.04 && foot < 0) {
          liftT = (i + 1) * dt;
          foot = k;
        }
      }
    } else if (!landed && yAir[foot]! <= 0.006) {
      landed = true;
      relZ = foot === 0 ? f.l.z : f.r.z; // already in the body frame
      relX = foot === 0 ? f.l.x : f.r.x;
    }
  }
  assert.ok(liftT > 0 && foot >= 0 && landed, 'the move lifts and lands a first foot within 0.5 s');
  assert.ok(Math.abs(restX[foot]!) < 0.05, `first foot starts on the centre line in x (x ${restX[foot]!.toFixed(2)})`);
  return { hip0, restH, restKnee, foot, liftT, pushH, relZ, relX, restZ: rest[foot]!, wide };
};

test('M3 urgency grows with the ball distance: 0 under 0.8 m, 1 from 5.3 m', () => {
  assert.equal(urgencyOf(0.2), 0);
  assert.equal(urgencyOf(0.8), 0);
  assert.equal(urgencyOf(5.3), 1);
  assert.equal(urgencyOf(9), 1);
  assert.ok(Math.abs(urgencyOf(3.05) - 0.5) < 1e-9);
});

test('M3 loaded stance after the split step: knees bend to about 80-95 deg, hips down 15-20+ cm, depth by urgency', () => {
  const calm = loadRun(0, true);
  const urgent = loadRun(1, true);
  const deg = (r: number): number => (r * 180) / Math.PI;
  // the feet wait planted on their own side in the loaded stance (no step before the ball)
  assert.ok(Math.abs(calm.restZ) >= STRIDE.width - 0.05, `loaded stance: foot planted at z ${calm.restZ.toFixed(2)} m`);
  assert.ok(calm.wide >= 2 * STRIDE.width - 0.1, `loaded stance feet ${calm.wide.toFixed(2)} m apart`);
  // hips sink and knees bend: depth proportional to the urgency of the ball
  const dropCalm = calm.hip0 - calm.restH;
  const dropUrgent = urgent.hip0 - urgent.restH;
  assert.ok(dropCalm >= 0.14 && dropCalm <= 0.22, `calm loaded stance: hips down ${(dropCalm * 100).toFixed(0)} cm (15-20 cm)`);
  assert.ok(dropUrgent >= dropCalm + 0.03 && dropUrgent <= 0.24, `urgent loaded stance deeper: ${(dropUrgent * 100).toFixed(0)} cm vs ${(dropCalm * 100).toFixed(0)} cm`);
  assert.ok(deg(calm.restKnee) >= 76 && deg(calm.restKnee) <= 86, `calm loaded stance knee ${deg(calm.restKnee).toFixed(0)} deg (around 80-95)`);
  assert.ok(deg(urgent.restKnee) >= 84 && deg(urgent.restKnee) <= 94, `urgent loaded stance knee ${deg(urgent.restKnee).toFixed(0)} deg (80-95)`);
  // without a split step there is no loaded stance: the hips stay up and the first foot lifts at once
  const plain = loadRun(1, false);
  assert.ok(Math.abs(plain.hip0 - plain.restH) < 0.02, `no split step: hips stay up (${((plain.hip0 - plain.restH) * 100).toFixed(0)} cm)`);
  assert.ok(plain.liftT < 0.05, `no split step: first lift at ${plain.liftT.toFixed(3)} s`);
  // the move starts at once from the loaded stance: the first foot leaves the floor in the first frames (no wait)
  assert.ok(calm.liftT < 0.1 && urgent.liftT < 0.1, `first step starts at once: lift at ${calm.liftT.toFixed(3)} / ${urgent.liftT.toFixed(3)} s`);
  assert.ok(LOAD.time <= 0.12 && LOAD.push > 0.1, 'load reaches the stance quickly and the push lasts a few frames');
});

test('M3 push after the loaded stance: opposite leg first, long first step toward the travel side, hips come up', () => {
  const calm = loadRun(0, true);
  const urgent = loadRun(1, true);
  // after the split step the first foot is the leg opposite to the lateral direction
  assert.equal(urgent.foot, 0, 'moving toward +z: left foot first');
  const left = loadRun(1, true, -1);
  assert.equal(left.foot, 1, 'moving toward -z: right foot first');
  // the hips come back up from the loaded stance (the push-off) during the first step
  assert.ok(urgent.pushH >= urgent.restH + 0.12, `push-off raises the hips: ${(urgent.pushH - urgent.restH).toFixed(2)} m up from the loaded stance`);
  // the first step lands ahead of the body toward the travel side and is longer at higher urgency
  assert.ok(calm.relZ > 0.0, `calm first step lands ahead of the body: rel z ${calm.relZ.toFixed(3)} m`);
  assert.ok(urgent.relZ >= calm.relZ + 0.02, `urgent first step longer: ${urgent.relZ.toFixed(3)} vs ${calm.relZ.toFixed(3)} m`);
  assert.ok(Math.abs(urgent.relX) < 0.05, `lateral first step stays on the centre line in x: rel x ${urgent.relX.toFixed(3)} m`);
  assert.ok(left.relZ < -0.0, `moving toward -z the first step lands ahead toward -z: rel z ${left.relZ.toFixed(3)} m`);
  assert.ok(left.relZ <= -calm.relZ - 0.02, `moving toward -z the urgent first step is longer too: ${left.relZ.toFixed(3)} vs ${calm.relZ.toFixed(3)} m`);
});
