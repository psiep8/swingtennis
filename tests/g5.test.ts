import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PLAYER, SHOT } from '../src/config.ts';
import { incomingDifficulty, prepFactor } from '../src/sim/ballDifficulty.ts';
import { newMatchState } from '../src/sim/match.ts';
import { aimSigma, humanAimError, type HumanShot } from '../src/sim/matchShots.ts';
import { hitQuality, type Quality } from '../src/sim/rules.ts';

const SW = PLAYER.swing;
const PERFECT_Q: Quality = { q: 1, qTime: 1, qHeight: 1, qLateral: 1 };

test('G5 incoming ball difficulty: fast, heavy, high, low slice and on the body', () => {
  // A slow or still ball is never difficult (feeds and tests keep the base values).
  assert.equal(incomingDifficulty({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, 1.0, 1.0).p, 0);
  assert.equal(incomingDifficulty({ x: -0.2, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, 1.0, 1.0).p, 0);
  assert.equal(incomingDifficulty({ x: -5, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, 1.0, 1.0).p, 0);
  const plain = incomingDifficulty({ x: -25, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, 1.0, 1.2);
  const heavy = incomingDifficulty({ x: -25, y: 0, z: 0 }, { x: 0, y: 0, z: 280 }, 1.0, 1.2);
  const high = incomingDifficulty({ x: -25, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, 1.95, 1.2);
  const body = incomingDifficulty({ x: -25, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, 1.0, 0.05);
  assert.ok(plain.p > 0.3 && plain.p <= 1, `fast ball difficulty ${plain.p.toFixed(2)}`);
  assert.ok(heavy.p > plain.p, 'heavy topspin is harder');
  assert.ok(high.p > plain.p, 'ball above the shoulder is harder');
  assert.ok(body.p > plain.p, 'ball on the body is harder');
  const slice = incomingDifficulty({ x: -22, y: 0, z: 0 }, { x: 0, y: 0, z: -220 }, 0.4, 1.2);
  assert.ok(slice.lowSlice > 0.2 && slice.p > 0, 'low backspin slice is harder');
  // Same speed: difficulty grows with speed.
  const mid = incomingDifficulty({ x: -18, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, 1.0, 1.2);
  assert.ok(mid.p > 0 && mid.p < plain.p && plain.p > mid.p, 'faster ball, higher difficulty');
});

test('G5 preparation factor: early preparation lowers the error, a last-moment hit raises it', () => {
  assert.equal(prepFactor(undefined), 1);
  assert.equal(prepFactor(0.5), 1);
  assert.ok(Math.abs(prepFactor(0) - (1 + SHOT.aim.prepGain * 0.5)) < 1e-12, 'prep 0 (tap) widens the error');
  assert.ok(Math.abs(prepFactor(1) - (1 - SHOT.aim.prepGain * 0.5)) < 1e-12, 'prep 1 (full charge) narrows the error');
  assert.ok(prepFactor(0) > prepFactor(0.25) && prepFactor(0.25) > prepFactor(0.5) && prepFactor(0.5) > prepFactor(1), 'monotonic');
  assert.equal(prepFactor(-1), prepFactor(0), 'clamped low');
  assert.equal(prepFactor(2), prepFactor(1), 'clamped high');
  assert.ok(prepFactor(0) > 1 && prepFactor(1) < 1, 'prep 0 > 1 > prep 1');
});

test('G5 hit quality: four weighted factors (time, position, balance, height) and the incoming ball penalty', () => {
  const w = SHOT.quality;
  assert.equal(w.time + w.position + w.balance + w.height, 1, 'the four weights sum to 1');
  const sweet = SW.contactSweet;
  // Ideal hit: perfect timing, ball centred at the ideal plane and sweet height, player still.
  const ideal = hitQuality(sweet, PLAYER.sweetHeight, 0, 0, { ballX: PLAYER.contactX, playerX: 0, speed: 0, ballDiff: 0 });
  assert.equal(ideal.q, 1);
  assert.equal(ideal.qTime, 1);
  assert.equal(ideal.qHeight, 1);
  assert.equal(ideal.qPosition, 1);
  assert.equal(ideal.qBalance, 1);
  // Time factor: off-sweet timing lowers qTime and q.
  const early = hitQuality(SW.contactSweet - (SW.contactSweet - SW.contactStart) * 0.5, PLAYER.sweetHeight, 0, 0);
  assert.ok(Math.abs(early.qTime - 0.5) < 1e-12);
  assert.ok(early.q < ideal.q);
  // Balance: at full running speed the balance score drops (not to zero) and lowers q.
  const running = hitQuality(sweet, PLAYER.sweetHeight, 0, 0, { ballX: PLAYER.contactX, playerX: 0, speed: PLAYER.speed, ballDiff: 0 });
  assert.ok(running.qBalance! < 0.5 && running.qBalance! > 0, `balance at full speed ${running.qBalance}`);
  assert.ok(running.q < ideal.q);
  const still = hitQuality(sweet, PLAYER.sweetHeight, 0, 0, { ballX: PLAYER.contactX, playerX: 0, speed: 0, ballDiff: 0 });
  assert.ok(Math.abs(ideal.q - running.q - w.balance * (1 - running.qBalance!)) < 1e-12, 'balance enters with weight 0.15');
  // Position: lateral + depth from the ideal plane. At the box edge depth is 0.5, never 0.
  const edge = hitQuality(sweet, PLAYER.sweetHeight, 0, 0, { ballX: PLAYER.contactX + PLAYER.reachX, playerX: 0, speed: 0, ballDiff: 0 });
  const edgeLat = hitQuality(sweet, PLAYER.sweetHeight, PLAYER.reachZ, 0, { ballX: PLAYER.contactX + PLAYER.reachX, playerX: 0, speed: 0 });
  assert.ok(edge.qPosition! < 1 && edge.qPosition! >= 0.5, `edge depth keeps a floor: ${edge.qPosition}`);
  assert.ok(edgeLat.qPosition! < edge.qPosition!, 'lateral reach lowers the position score');
  assert.ok(edge.q < still.q, 'off-plane contact lowers q');
  // Incoming ball penalty multiplies q by (1 − ballPenalty × p).
  const hard = hitQuality(sweet, PLAYER.sweetHeight, 0, 0, { ballX: PLAYER.contactX, playerX: 0, speed: 0, ballDiff: 0.8 });
  assert.ok(Math.abs(hard.q - (1 - w.ballPenalty * 0.8)) < 1e-12, `ball penalty: ${hard.q}`);
  assert.ok(hard.q < still.q);
  // Old 4-argument callers keep working: depth and balance neutral, ball difficulty 0.
  const plain = hitQuality(sweet, PLAYER.sweetHeight, 0, 0);
  assert.equal(plain.qBalance, 1);
  assert.equal(plain.q, 1);
});

test('G5 error model: hard incoming ball widens the error, early preparation narrows it', () => {
  const s = newMatchState(1, 'normal');
  const base = aimSigma(s, 0, PERFECT_Q, 0.5, 0, 1);
  const hard = aimSigma(s, 0, PERFECT_Q, 0.5, 0, 1, { ballDiff: 0.8 });
  assert.ok(Math.abs(hard / base - (1 + SHOT.aim.ballHard * 0.8)) < 1e-12, 'ball difficulty multiplier');
  const tap = aimSigma(s, 0, PERFECT_Q, 0.5, 0, 1, { prep: 0 });
  const full = aimSigma(s, 0, PERFECT_Q, 0.5, 0, 1, { prep: 1 });
  assert.ok(tap > base && base > full, 'prep 0 (tap) > neutral > prep 1 (full charge)');
  assert.ok(Math.abs(tap / base - prepFactor(0)) < 1e-12);
  assert.ok(Math.abs(full / base - prepFactor(1)) < 1e-12);
  // humanAimError forwards the HumanShot extras (ball difficulty and preparation) to the same formula.
  const hs: HumanShot = { power: 0.5, aimX: 0, aimY: 0, dev: 0, ballDiff: 0.8, prep: 0 };
  const hErr = humanAimError(s, 0, PERFECT_Q, hs);
  assert.ok(Math.abs(hErr - base * (1 + SHOT.aim.ballHard * 0.8) * prepFactor(0)) < 1e-12, 'humanAimError uses ballDiff and prep');
  const hsPlain: HumanShot = { power: 0.5, aimX: 0, aimY: 0, dev: 0 };
  assert.ok(Math.abs(humanAimError(s, 0, PERFECT_Q, hsPlain) - base) < 1e-12, 'no extras → base sigma');
});
