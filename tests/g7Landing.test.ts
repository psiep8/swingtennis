// G7 fase 2: split-step landing in every running direction, with body and arms (poseFor over the stride engine).
// The descent during hop and landing and the rise during the recovery stay within STRIDE.sinkRate and STRIDE.riseRate
// also sideways (both sides) and backward at 3.2 and 6 m/s, so the live checks made by eye stay protected.
// The torso and the arms follow the landing smoothly as in the forward test (tests/g7Arms.test.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HOP_LAND, HOP_TIME, handPoint, racketPoint, type AnimInput } from '../src/render/anim.ts';
import { poseFor } from '../src/render/poses.ts';
import { createStrideDriver, STRIDE } from '../src/render/stride.ts';

const DT = 1 / 60;
const base: AnimInput = {
  t: 0, vz: 0, swingT: -1, swingKind: 'rally', swingSide: 1, ballY: 0.95, ballZ: 0.35,
  serveT: -1, hop: 0, mood: 'none', moodT: 0,
};
type P = { x: number; y: number; z: number };
const dist = (a: P, b: P): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
type Case = { name: string; vx: number; vz: number };
const CASES: Case[] = [
  { name: 'sideways right 3.2', vx: 0, vz: 3.2 },
  { name: 'sideways left 3.2', vx: 0, vz: -3.2 },
  { name: 'sideways right 6', vx: 0, vz: 6 },
  { name: 'sideways left 6', vx: 0, vz: -6 },
  { name: 'backward 3.2', vx: -3.2, vz: 0 },
  { name: 'backward 6', vx: -6, vz: 0 },
];

test('G7 landing: split-step descent, rise, body and arms stay smooth sideways and backward at 3.2 and 6 m/s', () => {
  for (const { name, vx, vz } of CASES) {
    const stride = createStrideDriver();
    let x = 0, z = 0, t = 0, hop = 0, land = 0;
    let prevHip = 0, preHipSum = 0, preRootSum = 0, preRSum = 0, preLSum = 0, preN = 0;
    let minHip = 9, maxHipAfterLand = -9;
    let minRoot = 9, minR = 9, minL = 9;
    let worstHipDrop = 0, worstHipRise = 0, worstBodyDrop = 0, worstRelStep = 0, landEnd = 0;
    let prevRoot = 0;
    let prevRelR: P | null = null, prevRelL: P | null = null;
    let relRMin = 9, relRMax = -9, relLMin = 9, relLMax = -9;
    // Run for 19 frames after the landing timer ends too, so a snap just after land cannot hide.
    for (let i = 0; i <= 100; i++) {
      t += DT;
      if (i === 60) hop = HOP_TIME;
      else if (hop > 0) {
        hop = Math.max(0, hop - DT);
        if (hop === 0) land = HOP_LAND;
      } else if (land > 0) {
        land = Math.max(0, land - DT);
        if (land === 0) landEnd = i;
      }
      x += vx * DT;
      z += vz * DT;
      const feet = stride.update({ t, x, z, vx, vz, hop, land });
      const hold = stride.snapshot().riseHold;
      const p = poseFor({ ...base, t, vx, vz, feet, hop, land });
      const R = racketPoint(p, 1);
      const L = handPoint(p, -1);
      // Arm points measured relative to the body (torso root), not to the ground.
      const relR: P = { x: R.x, y: R.y - p.rootY, z: R.z };
      const relL: P = { x: L.x, y: L.y - p.rootY, z: L.z };
      // Average over the 10 frames before the hop (not one frame: independent of the running phase).
      if (i >= 50 && i < 60) { preHipSum += feet.hipY; preRootSum += p.rootY; preRSum += R.y; preLSum += L.y; preN++; }
      if (i >= 60) {
        minHip = Math.min(minHip, feet.hipY);
        relRMin = Math.min(relRMin, relR.y); relRMax = Math.max(relRMax, relR.y);
        relLMin = Math.min(relLMin, relL.y); relLMax = Math.max(relLMax, relL.y);
        if (p.rootY < minRoot) { minRoot = p.rootY; minR = R.y; minL = L.y; }
        if (landEnd > 0) maxHipAfterLand = Math.max(maxHipAfterLand, feet.hipY);
        if (i > 60) {
          const dh = feet.hipY - prevHip;
          if (hop > 0 || land > 0) worstHipDrop = Math.max(worstHipDrop, -dh);
          // The rise belongs to the landing recovery (hop, landing and riseHold), not to the normal stride cycle.
          if (hop > 0 || land > 0 || hold) worstHipRise = Math.max(worstHipRise, dh);
          worstBodyDrop = Math.max(worstBodyDrop, prevRoot - p.rootY);
          worstRelStep = Math.max(worstRelStep, dist(relR, prevRelR!), dist(relL, prevRelL!));
        }
      }
      prevHip = feet.hipY; prevRoot = p.rootY; prevRelR = relR; prevRelL = relL;
    }
    const preHip = preHipSum / preN, preRoot = preRootSum / preN, preR = preRSum / preN, preL = preLSum / preN;
    assert.ok(preN === 10, `${name}: 10 reference frames before the hop`);
    assert.ok(landEnd > 0 && landEnd <= 95, `${name}: landing timer ended inside the checked window`);
    // The landing really sinks the hips and the body, and the recovery brings the hips back up to normal height.
    assert.ok(preHip - minHip > 0.10, `${name}: the landing really sinks the hips: ${(preHip - minHip).toFixed(3)} m`);
    assert.ok(minRoot < preRoot - 0.10, `${name}: the landing really sinks the body: ${(preRoot - minRoot).toFixed(3)} m`);
    assert.ok(maxHipAfterLand - minHip > 0.10, `${name}: the hips really rise again: ${(maxHipAfterLand - minHip).toFixed(3)} m`);
    assert.ok(maxHipAfterLand > preHip - 0.03, `${name}: normal height is back after the landing: ${maxHipAfterLand.toFixed(3)} vs ${preHip.toFixed(3)} m`);
    assert.ok(worstHipDrop <= STRIDE.sinkRate * DT + 0.002, `${name}: hip drop per frame ${worstHipDrop.toFixed(3)} m (limit ${(STRIDE.sinkRate * DT).toFixed(3)} m)`);
    assert.ok(worstHipRise <= STRIDE.riseRate * DT + 0.002, `${name}: hip rise per frame ${worstHipRise.toFixed(3)} m (limit ${(STRIDE.riseRate * DT).toFixed(3)} m)`);
    assert.ok(worstHipDrop > 0.005 && worstHipRise > 0.005, `${name}: hips really move through landing and recovery`);
    // Body: soft descent through hop and landing, also after the landing timer.
    assert.ok(worstBodyDrop < 0.06, `${name}: body drop per frame ${worstBodyDrop.toFixed(3)} m (with the hop fall, never a snap, also after land)`);
    // The arms follow the torso: relative to the body their height barely changes through landing and after it.
    assert.ok(relRMax - relRMin < 0.15, `${name}: racket stays with the torso: ${(relRMax - relRMin).toFixed(3)} m relative drift`);
    assert.ok(relLMax - relLMin < 0.15, `${name}: left hand stays with the torso: ${(relLMax - relLMin).toFixed(3)} m relative drift`);
    assert.ok(worstRelStep < 0.09, `${name}: arm step relative to the body ${worstRelStep.toFixed(3)} m`);
    // And they travel down with the body instead of staying anchored to the ground.
    assert.ok(preR - minR > 0.10, `${name}: racket drops with the body: ${(preR - minR).toFixed(3)} m`);
    assert.ok(preL - minL > 0.05, `${name}: left hand drops with the body: ${(preL - minL).toFixed(3)} m`);
  }
});
