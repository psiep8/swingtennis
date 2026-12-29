import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DT } from '../src/sim/ball.ts';
import { PLAYER, REAL, SERVE } from '../src/config.ts';
import { awardPoint, drainMatchEvents, launchServe, newMatchState, stepMatch, type MatchState } from '../src/sim/match.ts';
import { dirOf, isServeBoxIn, serveGeometry } from '../src/sim/rules.ts';
import { serveAimPoint, serveAimTarget } from '../src/sim/serve.ts';
import { netAir, predictBounce, solveShot } from '../src/sim/shot.ts';

const NONE = { move: 0 as const, swing: false };
const TYPES = ['flat', 'slice', 'kick'] as const;

/** Fly the launched serve to its first bounce (or to a dead ball) and report whether the tape was touched. */
function flyServe(s: MatchState): { cord: boolean; bounced: boolean; inBox: boolean } {
  const id = s.bounceId;
  let cord = false;
  for (let n = 0; s.bounceId === id && s.phase !== 'dead' && n < 240 * 3; n++) {
    stepMatch(s, NONE, DT);
    if (s.cord) cord = true;
  }
  const bounced = s.bounceId !== id;
  const inBox = bounced && isServeBoxIn(s.score.server, s.serveSide, s.bounceX, s.bounceZ);
  drainMatchEvents(s);
  return { cord, bounced, inBox };
}

const airOf = (s: MatchState): number | null => netAir(s.prev.p, s.ball.v, s.ball.w, s.surface);

test('M6 fix Real serve: clean over the tape, in the box, never above the declared speed (q = 1, many aims)', () => {
  const aims: [number, number][] = [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1], [-0.6, 0.4], [0.6, -0.4], [-0.3, 0.75]];
  for (const type of TYPES) {
    const nominal = REAL.serve[type].speed; // m/s at q = 1, first serve (declared §5.3 value)
    for (let seed = 1; seed <= 24; seed++) {
      const [aimX, aimY] = aims[(seed + TYPES.indexOf(type)) % aims.length]!;
      const s = newMatchState(seed, 'normal', 1, 'hard', false, true);
      assert.equal(launchServe(s, 1, type, { aimX, aimY }), true, `${type} seed ${seed}: launched`);
      const v = s.ball.v;
      const speed = Math.hypot(v.x, v.y, v.z);
      assert.ok(speed <= nominal + 1e-9, `${type} seed ${seed}: ${(speed * 3.6).toFixed(1)} km/h above the declared ${(nominal * 3.6).toFixed(0)}`);
      const air = airOf(s);
      assert.ok(air !== null && air >= REAL.serveClear - 1e-12, `${type} seed ${seed}: air over the tape ${air}`);
      const r = flyServe(s);
      assert.equal(r.cord, false, `${type} seed ${seed} aim (${aimX}, ${aimY}): the ball touched the cord`);
      // Aimed inside the box the serve lands in, except the deepest aim where the base scatter can go long.
      if (aimY < 0.6) assert.ok(r.inBox, `${type} seed ${seed} aim (${aimX}, ${aimY}): bounce ${s.bounceX.toFixed(2)}, ${s.bounceZ.toFixed(2)}`);
      else if (!r.inBox) assert.ok(s.bounceX * -Math.sign(s.bounceX) < 0 && Math.abs(s.bounceX) > 6.4, 'a deep-aim miss is long only');
    }
  }
});

test('M6 fix Real serve: the declared §5.3 speed holds at q = 1 when the ball is aimed mid-box', () => {
  for (const type of TYPES) {
    const nominal = REAL.serve[type].speed;
    const kmh = Math.round(nominal * 3.6);
    for (const seed of [1, 7, 13]) {
      const s = newMatchState(seed, 'normal', 1, 'hard', false, true);
      assert.equal(launchServe(s, 1, type, { aimX: 0, aimY: 0 }), true);
      const v = s.ball.v;
      assert.ok(Math.abs(Math.hypot(v.x, v.y, v.z) - nominal) < 1e-9, `${type} seed ${seed}: full nominal speed`);
      assert.ok(Math.abs(Math.round(Math.hypot(v.x, v.z) * 3.6) - kmh) <= 4, `${type} seed ${seed}: ${Math.round(Math.hypot(v.x, v.z) * 3.6)} km/h vs ${kmh}`);
      const air = airOf(s);
      assert.ok(air !== null && air >= REAL.serveClear - 1e-12, `${type} seed ${seed}: air ${air}`);
      const r = flyServe(s);
      assert.equal(r.cord, false);
      assert.ok(r.inBox, `${type} seed ${seed}: lands in the box`);
    }
  }
});

test('M6 fix Real serve: a short aim never speeds the serve up (no ×1.12 retry) and the ball stays in the box', () => {
  for (const type of TYPES) {
    const nominal = REAL.serve[type].speed;
    for (const seed of [1, 2, 3]) {
      const s = newMatchState(seed, 'normal', 1, 'hard', false, true);
      assert.equal(launchServe(s, 1, type, { aimX: 0, aimY: -1 }), true);
      const speed = Math.hypot(s.ball.v.x, s.ball.v.y, s.ball.v.z);
      assert.ok(speed <= nominal + 1e-9, `${type} seed ${seed}: ${(speed * 3.6).toFixed(1)} km/h above the declared ${(nominal * 3.6).toFixed(0)}`);
      const r = flyServe(s);
      assert.equal(r.cord, false);
      assert.ok(r.inBox, `${type} seed ${seed}: the clean arc lands in the box`);
      assert.ok(Math.abs(s.bounceX) >= 5.6 - 0.3, `${type} seed ${seed}: landed deep (${Math.abs(s.bounceX).toFixed(2)} m), not at the short aim`);
    }
  }
});

test('M6 fix Real serve: never a cord at any precision and at any aim (q = 1 … 0.3), speed never above nominal', () => {
  const aims: [number, number][] = [[0, -1], [0, 0], [0.8, 0.6], [-0.8, -0.6], [1, 1], [-1, 1]];
  let n = 0;
  for (const type of TYPES) {
    for (const q of [1, 0.85, 0.6, 0.3]) {
      const nominal = REAL.serve[type].speed * (0.9 + 0.1 * q);
      for (const seed of [1, 2, 3, 4]) {
        const [aimX, aimY] = aims[(seed + n) % aims.length]!;
        const s = newMatchState(seed, 'normal', 1, 'hard', false, true);
        assert.equal(launchServe(s, q, type, { aimX, aimY }), true, `${type} q=${q} seed=${seed}: launched`);
        n++;
        const speed = Math.hypot(s.ball.v.x, s.ball.v.y, s.ball.v.z);
        assert.ok(speed <= nominal + 1e-9, `${type} q=${q} seed=${seed}: ${(speed * 3.6).toFixed(1)} km/h above the nominal ${(nominal * 3.6).toFixed(0)}`);
        const air = airOf(s);
        assert.ok(air !== null && air >= REAL.serveClear - 1e-12, `${type} q=${q} seed=${seed}: air ${air}`);
        const r = flyServe(s);
        assert.equal(r.cord, false, `${type} q=${q} seed=${seed} aim (${aimX}, ${aimY}): touched the cord`);
      }
    }
  }
  assert.equal(n, 48);
});

test('M6 fix Real match: the AI serves through the full serve phase with no cord and within the declared speed', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const s = newMatchState(seed, 'hard', 1, 'hard', false, true);
    // Let the AI win the first game, so the AI serves the next one.
    for (let p = 0; p < 4; p++) {
      awardPoint(s, 1, 'winner');
      for (let k = 0; s.phase !== 'serve' && k < 240 * 5; k++) stepMatch(s, NONE, DT);
      drainMatchEvents(s);
    }
    assert.equal(s.score.server, 1, `seed ${seed}: AI serves`);
    let n = 0;
    while (s.phase === 'serve' && n < 240 * 6) {
      stepMatch(s, NONE, DT);
      n++;
    }
    assert.equal(s.phase, 'serveFlight', `seed ${seed}: AI serve launched`);
    const nominal = REAL.serve[s.serveType].speed; // q ≤ 1: never above the declared first-serve speed
    assert.ok(s.lastSpeedKmh <= Math.round(nominal * 3.6), `seed ${seed}: AI ${s.serveType} ${s.lastSpeedKmh} km/h above ${Math.round(nominal * 3.6)}`);
    const air = airOf(s);
    assert.ok(air !== null && air >= REAL.serveClear - 1e-12, `seed ${seed}: AI serve air ${air}`);
    const r = flyServe(s);
    assert.equal(r.cord, false, `seed ${seed}: AI ${s.serveType} touched the cord`);
  }
});

test('M6 fix: the Real aim ring uses the deep Real box; the arcade box is untouched', () => {
  // Real: centre aim → near the service line; arcade: centre aim → 4.1 m (SERVE.box).
  const realCentre = serveAimPoint(0, 0, 0, 1, true);
  const arcadeCentre = serveAimPoint(0, 0, 0, 1);
  assert.ok(Math.abs(realCentre.x) - Math.abs(arcadeCentre.x) > 1.5, `real ${realCentre.x} vs arcade ${arcadeCentre.x}`);
  assert.ok(Math.abs(realCentre.x) <= 6.4 && Math.abs(realCentre.x) > 5.5);
  assert.ok(Math.abs(arcadeCentre.x) - 4.1 < 1e-9, 'arcade aim unchanged');
  // Same sides: the Real box keeps the diagonal service box limits.
  const realDeep = serveAimTarget(1, 1, 1, 1, REAL.box);
  const arcadeDeep = serveAimTarget(1, 1, 1, 1);
  assert.equal(realDeep.z, arcadeDeep.z, 'same side limit');
  assert.ok(realDeep.x > 6 && realDeep.x <= 6.3 && Math.abs(arcadeDeep.x - 5.7) < 1e-9);
});

test('M6 fix Real serve solver: lands on the target (no drift); a short aim lands on the shortest clean arc', () => {
  for (const type of TYPES) {
    const rk = REAL.serve[type];
    for (const side of [0, 1] as const) {
      const geo = serveGeometry(0, side);
      const dir = dirOf(0);
      const contact = { x: PLAYER.x + dir * 0.3, y: SERVE.hitHeight, z: geo.serverZ };
      for (const spinY of [-rk.spinY, 0, rk.spinY]) {
        const spin = { x: 0, y: spinY, z: -dir * rk.spinZ };
        for (const sidePos of [0.5, 3.6]) {
          const far = { x: dir * 6.3, z: geo.boxZSign * sidePos };
          const v = solveShot({ contact, target: far, speed: rk.speed, spin, surface: 'hard', minClear: REAL.serveClear });
          assert.ok(v, `${type}: deep target reachable`);
          const b = predictBounce(contact, v, spin, 'hard')!;
          const air = netAir(contact, v, spin, 'hard');
          assert.ok(air !== null && air >= REAL.serveClear - 1e-12, `${type}: air ${air}`);
          assert.ok(Math.abs(b.z - far.z) <= 0.1, `${type}: landing z ${b.z.toFixed(2)} off target ${far.z.toFixed(2)}`);
          // At most one bounce sampling step deeper (the bounce is read once per DT step), never short.
          assert.ok(Math.abs(b.x) >= 6.3 - 0.05 && Math.abs(b.x) <= 6.3 + 0.25, `${type}: deep landing ${b.x.toFixed(2)}`);
          const near = { x: dir * 3, z: geo.boxZSign * sidePos };
          const vn = solveShot({ contact, target: near, speed: rk.speed, spin, surface: 'hard', minClear: REAL.serveClear });
          assert.ok(vn, `${type}: short target goes to the shortest clean arc`);
          const bn = predictBounce(contact, vn, spin, 'hard')!;
          const airN = netAir(contact, vn, spin, 'hard');
          assert.ok(airN !== null && airN >= REAL.serveClear - 1e-12, `${type}: short-arc air ${airN}`);
          assert.ok(Math.abs(bn.x) > 4 && Math.abs(bn.x) <= 6.3, `${type}: short landing ${bn.x.toFixed(2)} in the box`);
          assert.ok(Math.abs(bn.z - near.z) <= 0.1, `${type}: short landing z ${bn.z.toFixed(2)} off target ${near.z.toFixed(2)}`);
        }
      }
    }
  }
});
