// GIO-3 (docs/PIANO-G9.md §3): charge by holding the shot key while running, aim during the charge, release on
// time. Numbers are measured on the real match loop: holding never slows the feet (GIO-2 wall), with full help the
// arrows aim for the whole charge while the assist runs, and the release is judged around the ideal release time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DT } from '../src/sim/ball.ts';
import { PLAYER, SHOT } from '../src/config.ts';
import { AI_X } from '../src/sim/ai.ts';
import { aimCue } from '../src/sim/indicators.ts';
import { drainMatchEvents, newMatchState, stepMatch, type MatchInput, type MatchState } from '../src/sim/match.ts';
import { solveShot } from '../src/sim/shot.ts';
import type { Difficulty } from '../src/sim/ai.ts';

const NO_INPUT: MatchInput = { move: 0, moveX: 0, auto: false, moveHelp: 'full', swing: false };
const HOLD: MatchInput = { ...NO_INPUT, hold: true, shot: 'topspin' };
const EPS = 1e-6;

function setBall(s: MatchState, p: [number, number, number], v: [number, number, number]): void {
  s.ball = { p: { x: p[0], y: p[1], z: p[2] }, v: { x: v[0], y: v[1], z: v[2] }, w: { x: 0, y: 0, z: 0 } };
  s.prev = { p: { ...s.ball.p }, v: { ...s.ball.v }, w: { ...s.ball.w } };
}

/** Rally with the ball parked high: nobody is coming, the point stays live. */
function parked(): MatchState {
  const s = newMatchState(1);
  s.phase = 'rally';
  s.isServe = false;
  s.lastHitBy = 0;
  s.bounces = 0;
  s.playerZ = 0;
  setBall(s, [0, 1000, 3], [0, 0, 0]);
  return s;
}

/** Incoming topspin ball from the far baseline at `speed` m/s, bouncing at (x = -10.4, z = zTarget). */
function incoming(speed: number, zTarget: number, difficulty: Difficulty = 'normal'): MatchState {
  const s = newMatchState(1, difficulty, 1, 'hard', false, false);
  const contact = { x: AI_X - 0.3, y: 0.95, z: 0 };
  const spin = { x: 0, y: 0, z: SHOT.topspin };
  const v = solveShot({ contact, target: { x: -10.4, z: zTarget }, speed, spin, surface: 'hard' });
  assert.ok(v, `solver: ball at ${speed} m/s reaches z = ${zTarget}`);
  s.phase = 'rally';
  s.isServe = false;
  s.lastHitBy = 1;
  s.bounces = 0;
  s.playerX = PLAYER.x;
  s.playerZ = 0;
  s.ball = { p: { ...contact }, v, w: { ...spin } };
  s.prev = { p: { ...contact }, v: { ...v }, w: { ...spin } };
  return s;
}

type Hit = { label: string; timing?: string; swingAt: number; relT: number; releaseAt: number };

/** Full-help keyboard charge: hold from the start with `charge` input, release at `release`, hit the ball. */
function chargeRun(s0: MatchState, charge: MatchInput, release: (s: MatchState) => boolean): { s: MatchState; hit: Hit | null } {
  const s = structuredClone(s0);
  let released = false;
  let swingAt = -1;
  let swingRelT = NaN;
  let releaseAt = NaN;
  for (let k = 1; k <= 240 * 3; k++) {
    const relT = s.intent.relT;
    const input: MatchInput = !released
      ? (release(s) ? { ...NO_INPUT, swing: true, shot: 'topspin', aimX: charge.aimX } : charge)
      : { ...NO_INPUT, aimX: charge.aimX };
    if (!released && input.swing) {
      released = true;
      releaseAt = s.t;
    }
    const sw0 = s.swingT;
    stepMatch(s, input, DT);
    if (sw0 < 0 && s.swingT >= 0 && swingAt < 0) {
      swingAt = s.t;
      swingRelT = relT;
    }
    for (const e of drainMatchEvents(s)) {
      if (e.type === 'hit' && e.by === 0 && !e.serve) {
        return { s, hit: { label: e.label, timing: e.timing, swingAt, relT: swingRelT, releaseAt } };
      }
      if (e.type === 'point') return { s, hit: null };
    }
  }
  return { s, hit: null };
}

/** Ideal release time (match clock) predicted in the first steps of a full-help charge with no arrows. */
function idealT(s0: MatchState): number {
  const p = structuredClone(s0);
  for (let k = 1; k <= 10; k++) {
    stepMatch(p, HOLD, DT);
    if (Number.isFinite(p.intent.relT)) return p.intent.relT;
  }
  return NaN;
}

test('GIO-3: charging while running never slows the player: same feet at 5.5 m/s in full, partial and manual help', () => {
  assert.equal(PLAYER.chargeSlow, 1, 'GIO-3: no speed loss while a shot key is held');
  /** Run from the side limit for 1.5 s with or without the shot key held; return end spot and peak speed. */
  const run = (help: 'full' | 'partial' | 'manual', hold: boolean, move: -1 | 0) => {
    const s = parked();
    s.playerZ = 8.2;
    let peak = 0;
    for (let k = 1; k <= 360; k++) {
      stepMatch(s, { move, moveX: 0, auto: false, moveHelp: help, hold, shot: 'topspin', swing: false }, DT);
      peak = Math.max(peak, Math.hypot(s.auto.vx, s.auto.vz));
    }
    return { z: s.playerZ, x: s.playerX, peak };
  };
  for (const help of ['full', 'partial'] as const) {
    const held = run(help, true, 0);
    const free = run(help, false, 0);
    assert.equal(held.z, free.z, `${help}: holding does not change the run to the middle`);
    assert.equal(held.x, free.x, `${help}: holding does not change depth`);
    assert.ok(Math.abs(held.peak - PLAYER.speed) < EPS, `${help}: still reaches 5.5 m/s while charging (${held.peak.toFixed(3)})`);
    assert.ok(held.z < 6, `${help}: the charging run covered the distance (z ${held.z.toFixed(2)} m)`);
  }
  // Manual help: the arrow key runs him sideways at full speed with the shot key held too.
  const mHeld = run('manual', true, -1);
  const mFree = run('manual', false, -1);
  assert.equal(mHeld.z, mFree.z, 'manual: holding does not change the run with the arrow key');
  assert.ok(Math.abs(mHeld.peak - PLAYER.speed) < EPS, `manual: still reaches 5.5 m/s while charging (${mHeld.peak.toFixed(3)})`);
  assert.ok(mHeld.z < 3, `manual: the charging run covered the distance (z ${mHeld.z.toFixed(2)} m)`);
});

test('GIO-3: in full help the arrows aim for the whole charge while the assist runs the feet; release on time is Perfetto', () => {
  // Ball 2.5 m to the side: the ideal spot is about 1.8 m away, so the assist has to run for a while.
  const start = incoming(21, 2.5, 'normal');
  // Twin runs, same hold, one with the arrow held and one without: the arrow steers the aim, never the feet.
  const withArrow = structuredClone(start);
  const noArrow = structuredClone(start);
  let earlyAim = 0;
  let earlyLeft = 0;
  let earlyHooked = true;
  let earlyReticle = false;
  for (let k = 1; k <= 60; k++) {
    const pred = Number.isFinite(withArrow.intent.relT) && withArrow.intent.targetId === withArrow.ballId;
    const left = pred ? withArrow.intent.relT + PLAYER.swing.contactSweet - withArrow.t : Infinity;
    stepMatch(withArrow, { ...HOLD, move: 1, aimX: 1, aimY: 0 }, DT);
    stepMatch(noArrow, { ...HOLD, move: 0, aimX: 0, aimY: 0 }, DT);
    assert.equal(withArrow.playerZ, noArrow.playerZ, `step ${k}: aiming with the arrows does not pull the player`);
    assert.equal(withArrow.playerX, noArrow.playerX, `step ${k}: aiming does not change depth`);
    if (k === 60) {
      earlyAim = withArrow.aimX;
      earlyLeft = left;
      earlyHooked = withArrow.hooked;
      earlyReticle = aimCue(withArrow).show;
    }
  }
  assert.equal(earlyHooked, false, 'full help: the ball is still far, outside the hook');
  assert.ok(earlyLeft > 0.5, `full help: outside the last window before contact (${earlyLeft.toFixed(2)} s left)`);
  assert.ok(earlyAim > 0.4, `full help: the arrows already steer the aim during the charge (${earlyAim.toFixed(2)})`);
  assert.equal(earlyReticle, true, 'full help: the reticle is visible during the charge');
  assert.ok(withArrow.playerZ > noArrow.playerZ - 0.1, 'the assist keeps running toward the ball');

  // Release 30 ms before the ideal release time (inside the 70 ms Perfetto window of Normale), arrows still right.
  const charge: MatchInput = { ...HOLD, move: 1, aimX: 1, aimY: 0 };
  const r = chargeRun(start, charge, (s) => Number.isFinite(s.intent.relT) && s.intent.targetId === s.ballId && s.t >= s.intent.relT - 0.03);
  assert.ok(r.hit, 'the charge released on time hits the ball');
  assert.equal(r.hit.label, 'perfect', 'released 30 ms before t*: Perfetto');
  assert.ok(Math.abs(r.hit.swingAt - r.hit.relT) < 0.01, `the swing starts at the ideal release time (${r.hit.swingAt.toFixed(3)} vs ${r.hit.relT.toFixed(3)})`);
  assert.ok(r.s.swingAimX > 0.5, `aim kept steering the cursor to the right during the charge (${r.s.swingAimX.toFixed(2)})`);
  assert.ok(r.s.ball.v.z > 0.2, `ball sent to the aimed right side (v.z ${r.s.ball.v.z.toFixed(2)})`);

  // Outside the charge the same arrows move him (foot correction) in full help.
  const foot = parked();
  for (let k = 1; k <= 90; k++) stepMatch(foot, { ...NO_INPUT, move: 1 }, DT);
  assert.ok(foot.playerZ > 0.2, `outside the charge the arrows move the player (z ${foot.playerZ.toFixed(2)} m)`);
  assert.equal(foot.aimX, 0, 'outside the charge the arrows do not steer the aim');
});

test('GIO-3: full-help release timing: held through is Buono, Reale waits for the release and a late release is Tardi', () => {
  // Normale, never released: the auto swing starts at the ideal release time, at most Buono.
  const through = chargeRun(incoming(21, 0, 'normal'), HOLD, () => false);
  assert.ok(through.hit, 'Normale: holding through still hits');
  assert.equal(through.hit.label, 'good', 'held through t*: at most Buono');
  assert.ok(Math.abs(through.hit.swingAt - through.hit.relT) < 0.01, 'the auto swing starts at t*');

  // Reale, never released: no auto swing, the ball goes by (winner for the opponent).
  const never = chargeRun(incoming(21, 0, 'hard'), HOLD, () => false);
  assert.equal(never.hit, null, 'Reale: holding with no release never swings by itself');

  // Reale, released 20 ms after t*: the swing starts at the release, still Perfetto (45 ms window).
  const relHard = idealT(incoming(21, 0, 'hard'));
  assert.ok(Number.isFinite(relHard), 'Reale: the charge gets an ideal release time');
  const late20 = chargeRun(incoming(21, 0, 'hard'), HOLD, (s) => s.t >= relHard + 0.02);
  assert.ok(late20.hit, 'Reale: a release shortly after t* still hits');
  assert.equal(late20.hit.label, 'perfect', 'Reale: 20 ms late is inside the Perfetto window');
  assert.ok(Math.abs(late20.hit.releaseAt - (relHard + 0.02)) < 0.02, `Reale: released 20 ms late (${(late20.hit.releaseAt - relHard).toFixed(3)} s)`);
  assert.ok(Math.abs(late20.hit.swingAt - late20.hit.releaseAt) < 0.01, 'Reale: the swing starts at the release');

  // Reale, released 150 ms after t*: still meets the ball behind the feet, Debole «Tardi».
  const late150 = chargeRun(incoming(21, 0, 'hard'), HOLD, (s) => s.t >= relHard + 0.15);
  assert.ok(late150.hit, 'Reale: a late release still hits the ball');
  assert.equal(late150.hit.label, 'weak', 'Reale: 150 ms late is Debole');
  assert.equal(late150.hit.timing, 'late', 'Reale: 150 ms late is «Tardi»');
  assert.ok(Math.abs(late150.hit.swingAt - late150.hit.releaseAt) < 0.01, 'Reale: the late swing starts at the release');
});
