import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PACE, PLAYER, SHOT, SPEED } from '../src/config.ts';
import { newMatchState } from '../src/sim/match.ts';
import { hitBall, type HumanShot } from '../src/sim/matchShots.ts';
import type { Quality } from '../src/sim/rules.ts';

const PERFECT: Quality = { q: 1, qTime: 1, qHeight: 1, qLateral: 1 };

/** Human swing from the baseline on a ball sitting at the sweet spot. Returns the state and launch speed (m/s). */
function shoot(
  seed: number, hs: HumanShot, shot: 'topspin' | 'flat' | 'slice' | 'lob' | 'drop' = 'topspin',
  incoming = -0.2, real = false, q: Quality = PERFECT,
) {
  const s = newMatchState(seed, 'normal', 1, 'hard', false, real);
  s.phase = 'rally';
  s.isServe = false;
  s.lastHitBy = 1;
  s.bounces = 1;
  s.playerX = PLAYER.x;
  s.playerZ = 0;
  s.ball = { p: { x: PLAYER.x + PLAYER.contactX, y: PLAYER.sweetHeight, z: 0 }, v: { x: incoming, y: 0, z: 0 }, w: { x: 0, y: 0, z: 0 } };
  s.prev = { p: { ...s.ball.p }, v: { ...s.ball.v }, w: { ...s.ball.w } };
  hitBall(s, 0, q, shot, hs);
  return { s, speed: Math.hypot(s.ball.v.x, s.ball.v.y, s.ball.v.z), kmh: s.lastSpeedKmh };
}

const powerF = (p: number) => SPEED.powerMin + (SPEED.powerMax - SPEED.powerMin) * Math.min(1, Math.max(0, p));
const precF = (q: number) => SPEED.precisionMin + (1 - SPEED.precisionMin) * q;
const heightF = (qH: number) => SPEED.heightMin + (1 - SPEED.heightMin) * qH;

test('G4 constants: realistic Arcade speeds, pace per difficulty', () => {
  const b = SPEED.baseKmh;
  assert.ok(b.flat > b.topspin && b.topspin > b.slice && b.slice > b.lob && b.lob > b.drop, 'flat > topspin > slice > lob > drop');
  assert.ok(b.topspin >= 90 && b.topspin <= 115, 'topspin base in the realistic drive range');
  assert.ok(SPEED.powerMin < 1 && SPEED.powerMax > 1, 'power swings both ways around 1');
  assert.ok(SPEED.powerMax - SPEED.powerMin >= 0.2, 'power range is visible on the meter');
  assert.ok(SPEED.precisionMin > 0.5 && SPEED.precisionMin < 1, 'precision only reduces the speed');
  assert.ok(SPEED.heightMin > 0.5 && SPEED.heightMin < 1, 'height only reduces the speed');
  assert.ok(SPEED.incoming > 0 && SPEED.incoming < 0.3, 'incoming ball adds a share of its speed');
  assert.equal(PACE.easy, 0.75);
  assert.equal(PACE.normal, 0.85);
  assert.equal(PACE.hard, 1);
  assert.ok(PACE.easy < PACE.normal && PACE.normal < PACE.hard, 'slower clock on easier difficulties');
});

test('G4 Arcade speed: base × power × precision × height + incoming share', () => {
  // Topspin, perfect timing (+4%), ball almost still: exact model check.
  for (const power of [0, 0.3, 0.5, 0.8, 1]) {
    const { speed } = shoot(1, { power, aimX: 0, aimY: 0, dev: 0 });
    const expected = (SPEED.baseKmh.topspin / 3.6) * powerF(power) * 1 * 1 * (1 + SHOT.timing.perfectSpeed) + SPEED.incoming * 0.2;
    assert.ok(Math.abs(speed - expected) < 0.01, `power ${power}: speed ${speed.toFixed(2)} m/s, expected ${expected.toFixed(2)}`);
  }
  // Power range: more than 25 km/h between power 0 and 1 (visible on the meter).
  const lo = shoot(1, { power: 0, aimX: 0, aimY: 0, dev: 0 }).kmh;
  const hi = shoot(1, { power: 1, aimX: 0, aimY: 0, dev: 0 }).kmh;
  assert.ok(hi - lo > 25, `power range ${lo}..${hi} km/h`);
  // Precision and height scale the speed: lower q → slower ball; qHeight 1 is the reference.
  const qMid: Quality = { q: 0.5, qTime: 0.5, qHeight: 1, qLateral: 1 };
  const half = shoot(2, { power: 0.5, aimX: 0, aimY: 0, dev: 0 }, 'topspin', -0.2, false, qMid);
  const expHalf = (SPEED.baseKmh.topspin / 3.6) * powerF(0.5) * precF(0.5) * heightF(1) * (1 + SHOT.timing.perfectSpeed) + SPEED.incoming * 0.2;
  assert.ok(Math.abs(half.speed - expHalf) < 0.01, `q 0.5 precision: ${half.speed.toFixed(2)} vs ${expHalf.toFixed(2)}`);
  const low: Quality = { q: 1, qTime: 1, qHeight: 0.2, qLateral: 1 };
  const lowBall = shoot(2, { power: 0.5, aimX: 0, aimY: 0, dev: 0 }, 'topspin', -0.2, false, low);
  const expLow = (SPEED.baseKmh.topspin / 3.6) * powerF(0.5) * precF(1) * heightF(0.2) * (1 + SHOT.timing.perfectSpeed) + SPEED.incoming * 0.2;
  assert.ok(Math.abs(lowBall.speed - expLow) < 0.01, `low contact height: ${lowBall.speed.toFixed(2)} vs ${expLow.toFixed(2)}`);
});

test('G4 Arcade speed: perfect timing bonus, incoming ball and shot types', () => {
  const perfect = shoot(3, { power: 0.5, aimX: 0, aimY: 0, dev: 0 }).speed;
  const good = shoot(3, { power: 0.5, aimX: 0, aimY: 0, dev: 0.5 }).speed;
  assert.ok(Math.abs(perfect / good - (1 + SHOT.timing.perfectSpeed)) < 0.01, `perfect +4%: ${perfect.toFixed(2)} vs ${good.toFixed(2)}`);
  // Incoming ball share: +0.12 × horizontal speed (m/s).
  const slow = shoot(4, { power: 0.5, aimX: 0, aimY: 0, dev: 0 }, 'topspin', -0.2).speed;
  const fast = shoot(4, { power: 0.5, aimX: 0, aimY: 0, dev: 0 }, 'topspin', -20).speed;
  assert.ok(Math.abs(fast - slow - SPEED.incoming * (20 - 0.2)) < 0.01, `incoming adds ${(fast - slow).toFixed(2)} m/s`);
  // Shot types keep their order: flat > topspin > slice.
  const flat = shoot(5, { power: 0.5, aimX: 0, aimY: 0, dev: 0 }, 'flat').speed;
  const top = shoot(5, { power: 0.5, aimX: 0, aimY: 0, dev: 0 }, 'topspin').speed;
  const slice = shoot(5, { power: 0.5, aimX: 0, aimY: 0, dev: 0 }, 'slice').speed;
  assert.ok(flat > top && top > slice, `flat ${flat.toFixed(1)} > topspin ${top.toFixed(1)} > slice ${slice.toFixed(1)} m/s`);
});

test('G4 Arcade vs Real: same shot stays a little slower than Real, Real keeps the racket impact', () => {
  const shot: HumanShot = { power: 0.5, aimX: 0, aimY: 0, dev: 0 };
  const arcade = shoot(6, shot, 'topspin', -16, false);
  const real = shoot(6, shot, 'topspin', -16, true);
  assert.ok(real.speed > arcade.speed, `Real ${real.speed.toFixed(2)} m/s > Arcade ${arcade.speed.toFixed(2)} m/s`);
  assert.ok(real.speed - arcade.speed < 3, 'Real and Arcade stay close at the same power');
  assert.ok(arcade.kmh >= 95 && arcade.kmh <= 120, `Arcade topspin at power 0.5: ${arcade.kmh} km/h`);
  // Real at full power is faster than Arcade at full power (both go up with power).
  const arcade1 = shoot(6, { ...shot, power: 1 }, 'topspin', -16, false);
  const real1 = shoot(6, { ...shot, power: 1 }, 'topspin', -16, true);
  assert.ok(arcade1.speed > arcade.speed && real1.speed > real.speed, 'both rise with power');
  assert.ok(real1.speed > arcade1.speed, `Real ${real1.speed.toFixed(2)} > Arcade ${arcade1.speed.toFixed(2)} m/s at power 1`);
});
