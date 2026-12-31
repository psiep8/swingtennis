// G7 fase 2: split-step landing in every running direction (stride engine only, no pose).
// The descent during hop and landing and the rise during the recovery stay within STRIDE.sinkRate and STRIDE.riseRate
// also sideways (both sides) and backward at 3.2 and 6 m/s, so the live checks made by eye stay protected.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HOP_LAND, HOP_TIME } from '../src/render/anim.ts';
import { createStrideDriver, STRIDE } from '../src/render/stride.ts';

const DT = 1 / 60;
const CASES: { name: string; vx: number; vz: number }[] = [
  { name: 'sideways right 3.2', vx: 0, vz: 3.2 },
  { name: 'sideways left 3.2', vx: 0, vz: -3.2 },
  { name: 'sideways right 6', vx: 0, vz: 6 },
  { name: 'sideways left 6', vx: 0, vz: -6 },
  { name: 'backward 3.2', vx: -3.2, vz: 0 },
  { name: 'backward 6', vx: -6, vz: 0 },
];

test('G7 landing: split-step descent and rise stay smooth sideways and backward at 3.2 and 6 m/s', () => {
  for (const { name, vx, vz } of CASES) {
    const stride = createStrideDriver();
    let x = 0, z = 0, t = 0, hop = 0, land = 0;
    let prevHip = 0, preHipSum = 0, preN = 0;
    let minHip = 9, maxHipAfterLand = -9;
    let worstHipDrop = 0, worstHipRise = 0, landEnd = 0;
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
      // Average over the 10 frames before the hop (not one frame: independent of the running phase).
      if (i >= 50 && i < 60) { preHipSum += feet.hipY; preN++; }
      if (i >= 60) {
        minHip = Math.min(minHip, feet.hipY);
        if (landEnd > 0) maxHipAfterLand = Math.max(maxHipAfterLand, feet.hipY);
        if (i > 60) {
          const dh = feet.hipY - prevHip;
          if (hop > 0 || land > 0) worstHipDrop = Math.max(worstHipDrop, -dh);
          // The rise belongs to the landing recovery (hop, landing and riseHold), not to the normal stride cycle.
          if (hop > 0 || land > 0 || hold) worstHipRise = Math.max(worstHipRise, dh);
        }
      }
      prevHip = feet.hipY;
    }
    const preHip = preHipSum / preN;
    assert.ok(preN === 10, `${name}: 10 reference frames before the hop`);
    assert.ok(landEnd > 0 && landEnd <= 95, `${name}: landing timer ended inside the checked window`);
    // The landing really sinks the hips and the recovery brings them back up to normal height.
    assert.ok(preHip - minHip > 0.10, `${name}: the landing really sinks the hips: ${(preHip - minHip).toFixed(3)} m`);
    assert.ok(maxHipAfterLand - minHip > 0.10, `${name}: the hips really rise again: ${(maxHipAfterLand - minHip).toFixed(3)} m`);
    assert.ok(maxHipAfterLand > preHip - 0.03, `${name}: normal height is back after the landing: ${maxHipAfterLand.toFixed(3)} vs ${preHip.toFixed(3)} m`);
    assert.ok(worstHipDrop <= STRIDE.sinkRate * DT + 0.002, `${name}: hip drop per frame ${worstHipDrop.toFixed(3)} m (limit ${(STRIDE.sinkRate * DT).toFixed(3)} m)`);
    assert.ok(worstHipRise <= STRIDE.riseRate * DT + 0.002, `${name}: hip rise per frame ${worstHipRise.toFixed(3)} m (limit ${(STRIDE.riseRate * DT).toFixed(3)} m)`);
    assert.ok(worstHipDrop > 0.005 && worstHipRise > 0.005, `${name}: hips really move through landing and recovery`);
  }
});
