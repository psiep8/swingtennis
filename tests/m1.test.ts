import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DT } from '../src/sim/ball.ts';
import { NET_SPEC, PLAYER } from '../src/config.ts';
import { hitRunSpeed, moveRates, settleTime, stepAxis } from '../src/sim/footwork.ts';
import { predictArrival } from '../src/sim/ai.ts';
import { newAutoMove, stepAutoMoveAll, type AutoMoveView } from '../src/sim/autoMove.ts';

// M1 (MOVIMENTO-REALE): hit the ball in motion, brake after, recover. Comfortable balls are met planted.
const cfg = PLAYER.auto;
const hard = moveRates('hard', cfg.accel, cfg.brake);
const brakeDist = (cfg.hitSpeed * cfg.hitSpeed) / (2 * hard.brake);

test('M1: the brake curve stops exactly on the aim, never faster than the curve at the gap left', () => {
  let p = 0;
  let v = 0;
  let i = 0;
  for (; i < 240 * 3 && !(v === 0 && p === 2.5); i++) {
    const s = stepAxis(p, v, 2.5, cfg.speed, hard, DT);
    if (s.v === 0) assert.equal(s.p, 2.5, 'the stop is on the aim');
    assert.ok(s.p <= 2.5 && s.v <= cfg.speed + 1e-9, 'never past the aim, never above the top speed');
    p = s.p;
    v = s.v;
  }
  assert.equal(p, 2.5, 'stops on the aim');
  assert.equal(v, 0, 'at rest');
  assert.equal(settleTime(0, 0, 2.5, cfg.speed, hard, DT), i * DT, 'settleTime matches the controller');
});

test('M1: a wide ball is met at hitSpeed over the hit zone, then brake past the spot to rest', () => {
  const hit = cfg.hitSpeed;
  assert.equal(hitRunSpeed(cfg.hitZone, cfg.speed, hard.brake, hit, cfg.hitZone), hit, 'hitSpeed at the zone edge');
  assert.equal(hitRunSpeed(cfg.hitZone / 2, cfg.speed, hard.brake, hit, cfg.hitZone), hit, 'still hitSpeed on the spot');
  assert.ok(hitRunSpeed(2.0, cfg.speed, hard.brake, hit, cfg.hitZone) > hit, 'faster farther out');
  assert.ok(Math.abs(hitRunSpeed(1.5, cfg.speed, hard.brake, hit, cfg.hitZone) - Math.sqrt(hit * hit + 2 * hard.brake * (1.5 - cfg.hitZone))) < 1e-9, 'brake curve up to the hit zone');
  assert.equal(hitRunSpeed(40, cfg.speed, hard.brake, hit, cfg.hitZone), cfg.speed, 'capped at the top speed');
  assert.ok(hitRunSpeed(-brakeDist / 2, cfg.speed, hard.brake, hit, cfg.hitZone) < hit && hitRunSpeed(-brakeDist / 2, cfg.speed, hard.brake, hit, cfg.hitZone) > 0, 'braking past it');
  assert.equal(hitRunSpeed(-brakeDist, cfg.speed, hard.brake, hit, cfg.hitZone), 0, 'at rest at hitSpeed^2 / (2 * brake) past the spot');
});

test('M1: phone player, wide ball met in motion and stopped past the spot; comfortable ball met planted', () => {
  // Wide ball on grass (never slides): far to the side, no time to stop on the spot before it arrives.
  const wide = { p: { x: 8, y: 1.2, z: 0.4 }, v: { x: -22, y: 3.0, z: 4.6 }, w: { x: 0, y: 0, z: 0 } };
  const view: AutoMoveView = { ball: wide, ballId: 1, incoming: true, isServe: false, server: 0, serveSide: 0, bounces: 0, surface: 'grass' };
  const grass = moveRates('grass', cfg.accel, cfg.brake);
  const stop = (cfg.hitSpeed * cfg.hitSpeed) / (2 * grass.brake);
  const hp = predictArrival(wide, view, NET_SPEC, 5, 'grass', 0, PLAYER.x + PLAYER.contactX, false);
  assert.ok(hp && hp.y >= PLAYER.minHeight && hp.y <= PLAYER.maxHeight, 'the wide ball is playable at the plane');
  const spot = hp.z - cfg.offset;
  assert.ok(settleTime(0, 0, spot, cfg.speed, grass, DT) > hp.t - cfg.settle, 'no time to stop on the spot: wide');
  const auto = newAutoMove();
  let x: number = PLAYER.x;
  let z = 0;
  let speedAtSpot = 0;
  // 3 s: with the realistic start (6 m/s^2) the run to the spot is longer, then the brake to rest must finish.
  for (let i = 0; i < 240 * 3; i++) {
    const prev = z;
    ({ x, z } = stepAutoMoveAll(auto, x, z, 0, 0, view, DT));
    if (speedAtSpot === 0 && prev < spot && z >= spot) speedAtSpot = (z - prev) / DT;
  }
  assert.equal(auto.wide, true, 'wide ball');
  assert.ok(Math.abs(speedAtSpot - cfg.hitSpeed) < 0.2, `crosses the spot at hitSpeed: ${speedAtSpot.toFixed(2)} m/s`);
  assert.ok(Math.abs(z - (spot + stop)) < 0.03, `stops hitSpeed^2/(2*brake) past the spot: z ${z.toFixed(2)} vs ${(spot + stop).toFixed(2)}`);
  assert.equal(auto.vz, 0, 'at rest after the brake');
  // After the shot he recovers toward the middle (3 s: turn around from the stop point and accelerate home).
  for (let i = 0; i < 240 * 3; i++) ({ x, z } = stepAutoMoveAll(auto, x, z, 0, 0, { ...view, incoming: false }, DT));
  assert.ok(Math.abs(z) < 0.05, `back toward the middle after the shot: z ${z.toFixed(2)}`);

  // Comfortable ball on hard: enough time to stop on the spot before contact.
  const easy = { p: { x: 8, y: 1.2, z: 0.4 }, v: { x: -22, y: 2.2, z: 1.4 }, w: { x: 0, y: 0, z: 0 } };
  const v2: AutoMoveView = { ...view, ball: easy, ballId: 2, surface: 'hard' };
  const hp2 = predictArrival(easy, v2, NET_SPEC, 5, 'hard', 0, PLAYER.x + PLAYER.contactX, false);
  assert.ok(hp2, 'the easy ball arrives');
  const auto2 = newAutoMove();
  x = PLAYER.x;
  z = 0;
  for (let i = 0; i < 240 * 2; i++) ({ x, z } = stepAutoMoveAll(auto2, x, z, 0, 0, v2, DT));
  assert.equal(auto2.wide, false, 'comfortable ball');
  assert.ok(Math.abs(z - (hp2.z - cfg.offset)) < 0.03, `planted on the spot: z ${z.toFixed(2)} vs ${(hp2.z - cfg.offset).toFixed(2)}`);
  assert.equal(auto2.vz, 0, 'planted: no speed left');
});
