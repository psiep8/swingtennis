import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  identityQ,
  rotateVec,
  SPIN_VISUAL_MAX_TURNS,
  SPIN_VISUAL_SCALE,
  stepQuat,
  visualSpin,
  visualTurns,
} from '../src/render/ballSpin.ts';

test('A4 ball spin: the visible rotation keeps the true axis at a fraction of the true spin', () => {
  // Topspin of a ball travelling toward +x: the sim uses w.z = -spin (matchShots.ts); slice is the opposite sign.
  const top = visualSpin({ x: 0, y: 0, z: -240 });
  const slice = visualSpin({ x: 0, y: 0, z: 180 });
  assert.ok(Math.abs(SPIN_VISUAL_SCALE - 0.2) < 1e-9, 'scale inside the A4 range 0.15-0.25');
  assert.ok(top.z < 0, 'topspin keeps the negative z axis');
  assert.ok(slice.z > 0, 'slice keeps the positive z axis');
  assert.ok(Math.abs(top.z + 240 * SPIN_VISUAL_SCALE) < 1e-9, 'topspin magnitude is 20 % of the true spin');
  assert.ok(Math.abs(slice.z - 180 * SPIN_VISUAL_SCALE) < 1e-9, 'slice magnitude is 20 % of the true spin');
  // Side spin about the vertical axis keeps its axis too.
  const side = visualSpin({ x: 0, y: 90, z: -30 });
  assert.ok(side.y > 0 && side.z < 0 && Math.abs(side.x) < 1e-12);
  assert.ok(Math.abs(side.z / side.y - -30 / 90) < 1e-9, 'axis direction unchanged');
  assert.deepEqual(visualSpin({ x: 0, y: 0, z: 0 }), { x: 0, y: 0, z: 0 }, 'no spin, no rotation');
});

test('A4 ball spin: on screen the ball never turns faster than 8 turns per second', () => {
  // 2000 rad/s is about 318 turns/s: way above the cap.
  const fast = visualSpin({ x: 0, y: 0, z: -2000 });
  const turns = Math.hypot(fast.x, fast.y, fast.z) / (Math.PI * 2);
  assert.ok(Math.abs(turns - SPIN_VISUAL_MAX_TURNS) < 1e-9, `cap at ${SPIN_VISUAL_MAX_TURNS} turns/s, got ${turns}`);
  assert.ok(fast.z < 0, 'the axis is still the true one when capped');
  // Below the cap the scale wins (240 rad/s * 0.2 = 48 rad/s = 7.64 turns/s < 8).
  assert.ok(Math.abs(visualTurns({ x: 0, y: 0, z: -240 }) - 48 / (Math.PI * 2)) < 1e-9);
  // Above the cap (600 rad/s * 0.2 = 120 rad/s = 19 turns/s) the cap wins.
  assert.ok(Math.abs(visualTurns({ x: 0, y: 0, z: -600 }) - 8) < 1e-9);
});

test('A4 ball spin: topspin rolls the top of the ball forward (+x), slice backward (-x)', () => {
  const topW = visualSpin({ x: 0, y: 0, z: -240 });
  const qTop = stepQuat(identityQ(), topW, 0.02);
  const topPoint = rotateVec(qTop, { x: 0, y: 1, z: 0 }); // point on top of the ball
  assert.ok(topPoint.x > 0.01, `top of the ball moves toward +x on topspin, got ${topPoint.x}`);
  assert.ok(Math.abs(topPoint.y - Math.cos(Math.hypot(topW.x, topW.y, topW.z) * 0.02)) < 1e-6);
  const sliceW = visualSpin({ x: 0, y: 0, z: 180 });
  const qSlice = stepQuat(identityQ(), sliceW, 0.02);
  const slicePoint = rotateVec(qSlice, { x: 0, y: 1, z: 0 });
  assert.ok(slicePoint.x < -0.01, `top of the ball moves toward -x on slice, got ${slicePoint.x}`);
  // A flat hit with little spin turns slowly; the quaternion stays a unit quaternion after many steps.
  let q = identityQ();
  for (let i = 0; i < 600; i++) q = stepQuat(q, { x: 3, y: 40, z: -25 }, 1 / 60);
  assert.ok(Math.abs(Math.hypot(q.x, q.y, q.z, q.w) - 1) < 1e-9, 'unit quaternion');
  // Zero spin or zero dt leaves the ball as it was.
  assert.deepEqual(stepQuat(q, { x: 0, y: 0, z: 0 }, 0.1), q);
  assert.deepEqual(stepQuat(q, { x: 0, y: 0, z: -50 }, 0), q);
});

test('A4 ball spin: one full turn brings the ball back to the same pose', () => {
  // Visual spin of 2 rad/s for a full turn (PI seconds): the point returns to where it started.
  let q = identityQ();
  const w = { x: 0, y: 0, z: -2 };
  for (let i = 0; i < 100; i++) q = stepQuat(q, w, Math.PI / 100);
  const p = rotateVec(q, { x: 0.4, y: 0.8, z: -0.2 });
  assert.ok(Math.abs(p.x - 0.4) < 1e-6 && Math.abs(p.y - 0.8) < 1e-6 && Math.abs(p.z + 0.2) < 1e-6, 'same pose after 2*PI');
});
