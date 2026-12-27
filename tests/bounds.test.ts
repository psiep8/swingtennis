import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BALL_RADIUS, DT, SURFACES, stepWithNet, type Ball, type SurfaceName } from '../src/sim/ball.ts';
import { BOUNDS, COURT, NET_SPEC, boundsFor } from '../src/config.ts';
import { newMatchState, stepMatch } from '../src/sim/match.ts';

const ALL: SurfaceName[] = ['hard', 'clay', 'grass', 'indoor'];
const zero = { x: 0, y: 0, z: 0 };

function ballAt(x: number, y: number, z: number, vx: number, vy: number, vz: number): Ball {
  return { p: { x, y, z }, v: { x: vx, y: vy, z: vz }, w: { ...zero } };
}

test('bounds: tarp line sits COURT.tarpGap inside the front wall, the wall matches the court run-off', () => {
  for (const s of ALL) {
    const b = boundsFor(s);
    assert.ok(Math.abs(b.wx - (COURT.length / 2 + COURT.runBack[s])) < 1e-9, `${s}: wall x from runBack`);
    assert.ok(Math.abs(b.wz - (COURT.doublesWidth / 2 + COURT.runSide[s])) < 1e-9, `${s}: wall z from runSide`);
    assert.ok(Math.abs(b.tx - (b.wx - COURT.tarpGap)) < 1e-9, `${s}: tarp x a tarpGap inside the wall`);
    assert.ok(Math.abs(b.tz - (b.wz - COURT.tarpGap)) < 1e-9, `${s}: tarp z a tarpGap inside the wall`);
    assert.ok(b.tarpHeight > 1.15 && b.tarpHeight < 1.3, `${s}: tarp rail just above the 1.15 m cloth`);
    assert.ok(BOUNDS.tarpRestitution < BOUNDS.wallRestitution && BOUNDS.wallRestitution < 1, `${s}: soft cloth, damped wall`);
    assert.ok(b.tx > COURT.length / 2 && b.tz > COURT.doublesWidth / 2, `${s}: bounds outside the playing rectangle`);
  }
});

test('ball vs tarp: a low ball hits the cloth, drops dead and bounces back inside', () => {
  const b = boundsFor('hard');
  // 0.8 m high ball flying at the +z tarpaulin at 14 m/s.
  const ball = ballAt(2, 0.8, b.tz - 1.0, 2, 0, 14);
  let hit: string = 'none';
  let vAfter = { ...zero };
  let speedBefore = 0;
  for (let i = 0; i < 240 * 3; i++) {
    const v0 = { ...ball.v };
    const r = stepWithNet(ball, SURFACES.hard, NET_SPEC, () => 0.5, DT, b);
    if (r.bounds !== 'none' && hit === 'none') {
      hit = r.bounds;
      vAfter = { ...ball.v };
      speedBefore = Math.hypot(v0.x, v0.y, v0.z);
    }
    assert.ok(Math.abs(ball.p.z) <= b.tz - BALL_RADIUS + 1e-6, 'the ball never crosses the tarp line');
    assert.ok(ball.p.y >= BALL_RADIUS - 1e-6, 'never below the floor');
  }
  assert.equal(hit, 'tarp');
  assert.ok(vAfter.z < 0, 'the cloth sends the ball back toward the court');
  assert.ok(Math.abs(vAfter.z) < 0.25 * 14, `normal speed soaked by the cloth: ${vAfter.z.toFixed(2)} m/s`);
  assert.ok(vAfter.y <= 0, 'the ball drops instead of popping up');
  const speedAfter = Math.hypot(vAfter.x, vAfter.y, vAfter.z);
  assert.ok(speedAfter < speedBefore * 0.3, `most of the energy is lost: ${speedBefore.toFixed(1)} -> ${speedAfter.toFixed(1)} m/s`);
  const end = Math.hypot(ball.v.x, ball.v.y, ball.v.z);
  assert.ok(end < 2.5, `after 3 s the ball rolls slowly on the floor (${end.toFixed(2)} m/s)`);
  assert.ok(ball.p.y < 0.5, 'the ball stays low after the cloth hit');
});

test('ball vs wall: a ball above the tarpaulin crosses it in the air and bounces off the wall behind, damped', () => {
  const b = boundsFor('hard');
  const ball = ballAt(b.wx - 1.2, 3.2, -1.5, 12, 0, 3);
  let hit: string = 'none';
  let vAfter = { ...zero };
  let maxX = 0;
  for (let i = 0; i < 240 * 3; i++) {
    const r = stepWithNet(ball, SURFACES.hard, NET_SPEC, () => 0.5, DT, b);
    if (r.bounds !== 'none' && hit === 'none') {
      hit = r.bounds;
      vAfter = { ...ball.v };
    }
    maxX = Math.max(maxX, Math.abs(ball.p.x));
    assert.ok(Math.abs(ball.p.x) <= b.wx - BALL_RADIUS + 1e-6, 'the ball never crosses the front wall');
  }
  assert.equal(hit, 'wall');
  assert.ok(maxX > b.tx - BALL_RADIUS, 'the high ball crossed the tarp line in the air before hitting the wall');
  assert.ok(vAfter.x < 0 && Math.abs(vAfter.x) < 0.45 * 12, `wall rebound damped: ${vAfter.x.toFixed(2)} m/s`);
  const speedAfter = Math.hypot(vAfter.x, vAfter.y, vAfter.z);
  assert.ok(speedAfter < 0.5 * Math.hypot(12, 0, 3), `wall soaks part of the speed: ${speedAfter.toFixed(1)} m/s`);
});

test('bounds on all four venues: balls thrown at every side and corner stay inside the court world', () => {
  for (const s of ALL) {
    const b = boundsFor(s);
    const shots: Ball[] = [
      ballAt(0, 0.6, b.tz - 2, 0, 0, 18), // low at the +z tarp
      ballAt(0, 2.6, -(b.tz - 2), 0, 0, -18), // high at the -z wall
      ballAt(b.tx - 2, 0.9, 0, 18, 0, 0), // low at the +x tarp
      ballAt(-(b.tx - 2), 4.0, 0, -16, 0, 0), // high at the -x wall
      ballAt(b.tx - 4, 1.5, b.tz - 4, 15, 2, 15), // high-ish corner
      ballAt(-(b.tx - 3), 0.7, b.tz - 3, -12, -1, 16), // low corner
    ];
    let hits = 0;
    for (const ball of shots) {
      for (let i = 0; i < 240 * 4; i++) {
        const r = stepWithNet(ball, SURFACES[s], NET_SPEC, () => 0.5, DT, b);
        if (r.bounds !== 'none') hits++;
        assert.ok(Math.abs(ball.p.x) <= b.wx - BALL_RADIUS + 1e-6, `${s}: x inside the wall (${ball.p.x.toFixed(2)})`);
        assert.ok(Math.abs(ball.p.z) <= b.wz - BALL_RADIUS + 1e-6, `${s}: z inside the wall (${ball.p.z.toFixed(2)})`);
        assert.ok(Number.isFinite(ball.p.x + ball.p.y + ball.p.z + ball.v.x + ball.v.y + ball.v.z), `${s}: finite state`);
      }
    }
    assert.ok(hits >= shots.length, `${s}: every thrown ball hit a tarp or a wall at least once (${hits})`);
  }
});

test('match: after an out call the dead ball bounces off the tarp or the wall and never leaves the court', () => {
  for (const s of ALL) {
    const b = boundsFor(s);
    const st = newMatchState(3, 'normal', 1, s);
    st.phase = 'dead';
    st.deadT = 5; // keep the dead phase running for the whole probe
    // A ball sailing long past the far baseline, high enough to reach the wall.
    st.ball = ballAt(8, 1.6, 1, 26, 3, 2);
    st.prev = { p: { ...st.ball.p }, v: { ...st.ball.v }, w: { ...st.ball.w } };
    let maxX = 0;
    for (let i = 0; i < 240 * 4; i++) {
      stepMatch(st, { move: 0, swing: false }, DT);
      maxX = Math.max(maxX, Math.abs(st.ball.p.x));
      assert.ok(Math.abs(st.ball.p.x) <= b.wx - BALL_RADIUS + 1e-6, `${s}: ball stays inside the wall (${st.ball.p.x.toFixed(2)})`);
      assert.ok(Math.abs(st.ball.p.z) <= b.wz - BALL_RADIUS + 1e-6, `${s}: ball stays inside the side walls`);
    }
    assert.ok(maxX > b.tx - 1.0, `${s}: the ball reached the tarp / wall line (${maxX.toFixed(2)} m, line ${b.tx.toFixed(2)} m)`);
  }
});
