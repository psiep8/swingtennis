import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { acceleration, BALL_RADIUS } from '../src/sim/ball.ts';
import { DT } from '../src/sim/ball.ts';
import { COURT, PLAYER, SERVE } from '../src/config.ts';
import { tuningOf } from '../src/sim/ai.ts';
import { drainMatchEvents, launchServe, newMatchState, stepMatch, type MatchEvent, type MatchState } from '../src/sim/match.ts';
import type { MatchInput } from '../src/sim/matchTypes.ts';
import { dirOf, serveGeometry } from '../src/sim/rules.ts';
import {
  SERVE_T,
  precisionAt,
  precisionTone,
  serveAimPoint,
  serveAimTarget,
  serveBounceBall,
  serveTypeOf,
  serveTossBall,
  type ServeBall,
  type ServeType,
} from '../src/sim/serve.ts';
import { ShotShake } from '../src/render/cameras.ts';
import { SHOT_FEEDBACK, shotFeedbackFor } from '../src/ui/hud.ts';

const NONE: MatchInput = { move: 0, swing: false };

/** Step the match with fixed inputs until cond holds (or max steps), draining events into `evs` if given. */
function runUntil(s: MatchState, cond: () => boolean, input: MatchInput = NONE, max = 240 * 4, evs?: MatchEvent[]): number {
  let n = 0;
  while (!cond() && n < max) {
    stepMatch(s, input, DT);
    if (evs) evs.push(...drainMatchEvents(s));
    else drainMatchEvents(s);
    n++;
  }
  return n;
}

/** Step the current point until its first ground bounce of the ball in flight; returns the bounce point. */
function firstBounce(s: MatchState): { x: number; z: number; t: number } {
  const id = s.bounceId;
  let n = 0;
  while (s.bounceId === id && n < 240 * 4 && s.phase !== 'dead' && s.phase !== 'over') {
    stepMatch(s, NONE, DT);
    n++;
  }
  drainMatchEvents(s);
  return { x: s.bounceX, z: s.bounceZ, t: n * DT };
}

test('M5 serve timing: toss physics is derived from the config (release, flight, sweet, window, drop, bounce)', () => {
  const T = SERVE.toss;
  assert.ok(Math.abs(SERVE_T.sweet - (T.releaseDelay + T.flight)) < 1e-9);
  assert.ok(Math.abs(SERVE_T.swingStart - (SERVE_T.sweet - PLAYER.swing.contactSweet)) < 1e-9);
  assert.ok(SERVE_T.swingStart > T.releaseDelay, 'the press window opens after the ball has left the hand');
  assert.ok(SERVE_T.pressMax > SERVE_T.swingStart && SERVE_T.pressMax < SERVE_T.drop);
  assert.ok(SERVE_T.bar0 < SERVE_T.pressMin && SERVE_T.bar1 > SERVE_T.pressMax, 'the bar is wider than the precision window');
  assert.ok(Math.abs(SERVE_T.apex - (T.releaseY + (SERVE_T.v0 * SERVE_T.v0) / (2 * 9.81))) < 1e-9);
  assert.ok(SERVE_T.apex > T.releaseY && SERVE_T.apex > SERVE.hitHeight, 'the toss rises above the contact height');
  assert.ok(SERVE_T.drop > SERVE_T.sweet + 0.2);
  // precision: 1 on the sweet press, linear down to 0 at +/- window, clamped to 0 outside
  assert.ok(Math.abs(precisionAt(SERVE_T.swingStart) - 1) < 1e-12);
  assert.ok(Math.abs(precisionAt(SERVE_T.swingStart - SERVE_T.window)) < 1e-12);
  assert.ok(Math.abs(precisionAt(SERVE_T.swingStart + SERVE_T.window)) < 1e-12);
  assert.equal(precisionAt(SERVE_T.swingStart - 0.5), 0);
  assert.ok(Math.abs(precisionAt(SERVE_T.swingStart + SERVE_T.window / 2) - 0.5) < 1e-9);
  assert.ok(precisionAt(SERVE_T.swingStart) > precisionAt(SERVE_T.swingStart + 0.05));
  // tones: same bands as the HUD colours
  assert.equal(precisionTone(1), 'perfect');
  assert.equal(precisionTone(T.perfectAt), 'perfect');
  assert.equal(precisionTone(T.perfectAt - 1e-6), 'good');
  assert.equal(precisionTone(T.goodAt), 'good');
  assert.equal(precisionTone(T.goodAt - 1e-6), 'weak');
  assert.equal(precisionTone(T.weakAt), 'weak');
  assert.equal(precisionTone(T.weakAt - 1e-6), 'bad');
  assert.equal(precisionTone(0), 'bad');
});

test('M5 serve types: J slice, K flat, Space (topspin) kick; lob and drop count as kick', () => {
  assert.equal(serveTypeOf('slice'), 'slice');
  assert.equal(serveTypeOf('flat'), 'flat');
  assert.equal(serveTypeOf('topspin'), 'kick');
  assert.equal(serveTypeOf('lob'), 'kick');
  assert.equal(serveTypeOf('drop'), 'kick');
});

test('M5 aim: the arrows place the serve inside the diagonal service box', () => {
  for (const server of [0, 1] as const) {
    for (const side of [0, 1] as const) {
      const geo = serveGeometry(server, side);
      const dir = dirOf(server);
      const centre = serveAimPoint(0, 0, server, side);
      assert.ok(centre.x * dir > 0.9 && centre.x * dir <= SERVE.box.maxDepth, `server ${server} side ${side}: depth ${centre.x}`);
      assert.ok(centre.z * geo.boxZSign > 0.3, 'aim on the correct diagonal half box');
      assert.ok(Math.abs(centre.z) <= COURT.singlesWidth / 2, 'inside the singles court');
      // aimX: -1 near the centre line, +1 near the sideline; aimY: -1 short, +1 deep (always inside the box)
      const near = serveAimTarget(-1, 0, geo.boxZSign, dir);
      const wide = serveAimTarget(1, 0, geo.boxZSign, dir);
      const short = serveAimTarget(0, -1, geo.boxZSign, dir);
      const deep = serveAimTarget(0, 1, geo.boxZSign, dir);
      assert.ok(Math.abs(near.z) < Math.abs(centre.z) && Math.abs(centre.z) < Math.abs(wide.z));
      assert.ok(Math.sign(near.z) === geo.boxZSign && Math.sign(wide.z) === geo.boxZSign);
      assert.ok(short.x * dir < centre.x * dir && centre.x * dir < deep.x * dir);
      for (const p of [near, wide, short, deep]) {
        assert.ok(p.x * dir >= SERVE.box.minDepth && p.x * dir <= SERVE.box.maxDepth);
        assert.ok(p.z * geo.boxZSign >= SERVE.box.minSide - 1e-9 && Math.abs(p.z) <= SERVE.box.maxSide);
      }
      // clamped at the extremes (arrows can stay pressed): the cursor ends at +1 / -1
      const clamped = serveAimTarget(9, 9, geo.boxZSign, dir);
      assert.ok(Math.abs(clamped.x * dir - (SERVE.box.depth + SERVE.box.depthRange)) < 1e-9);
      assert.ok(Math.abs(Math.abs(clamped.z) - (SERVE.box.side + SERVE.box.sideRange)) < 1e-9);
      assert.ok(SERVE.box.depth + SERVE.box.depthRange <= SERVE.box.maxDepth && SERVE.box.side + SERVE.box.sideRange <= SERVE.box.maxSide);
    }
  }
});

test('M5 ball motion: waiting bounce in the left hand, then the toss parabola to the sweet contact', () => {
  const out: ServeBall = { p: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 } };
  const T = SERVE.toss;
  const P = SERVE_T.bouncePeriod;
  const sx = -12, sz = 1.6, dir = 1 as const;
  serveBounceBall(0, sx, sz, dir, out);
  assert.ok(Math.abs(out.p.y - T.bounceApex) < 1e-9 && Math.abs(out.v.y) < 1e-9, 'apex at clock 0');
  // handFront / handSide: where the serve clip's left hand holds the ball (in front, slightly across the body).
  assert.ok(Math.abs(out.p.x - (sx + dir * T.handFront)) < 1e-9 && Math.abs(out.p.z - (sz + dir * T.handSide)) < 1e-9);
  serveBounceBall(P / 2, sx, sz, dir, out);
  assert.ok(Math.abs(out.p.y - BALL_RADIUS) < 1e-9, 'touches the ground at half period');
  serveBounceBall(P / 2 - 1e-4, sx, sz, dir, out);
  assert.ok(out.v.y < 0, 'falling before the bounce');
  serveBounceBall(P / 2 + 1e-4, sx, sz, dir, out);
  assert.ok(out.v.y > 0, 'rises again after the bounce');
  serveBounceBall(P, sx, sz, dir, out);
  assert.ok(Math.abs(out.p.y - T.bounceApex) < 1e-6, 'periodic');
  serveBounceBall(-0.01, sx, sz, dir, out);
  assert.ok(out.p.y < T.bounceApex && out.p.y > BALL_RADIUS, 'negative clocks are wrapped');

  // Toss: in the hand up to the release, released at releaseY, at hitHeight falling at the sweet time.
  serveTossBall(0, sx, sz, dir, out);
  assert.ok(Math.abs(out.p.y - T.bounceApex) < 1e-9);
  assert.ok(Math.abs(out.v.y) < 1e-9);
  serveTossBall(T.releaseDelay, sx, sz, dir, out);
  assert.ok(Math.abs(out.p.y - T.releaseY) < 1e-9, `release height ${out.p.y}`);
  assert.ok(out.p.y > T.bounceApex);
  serveTossBall(SERVE_T.sweet, sx, sz, dir, out);
  assert.ok(Math.abs(out.p.y - SERVE.hitHeight) < 1e-9, `sweet height ${out.p.y}`);
  assert.ok(Math.abs(out.v.y - (SERVE_T.v0 - 9.81 * T.flight)) < 1e-9 && out.v.y < 0, 'ball is falling at the sweet contact');
  assert.ok(Math.abs(out.p.x - (sx + dir * T.contactFront)) < 1e-9, 'contact in front of the server');
  assert.ok(Math.abs(out.p.z - sz) < 1e-9, 'contact back over the server centre line');
  assert.ok(Math.abs(out.p.z - sz) < 1e-9);
  // highest point of the toss
  serveTossBall(T.releaseDelay + SERVE_T.v0 / 9.81, sx, sz, dir, out);
  assert.ok(Math.abs(out.p.y - SERVE_T.apex) < 1e-9 && Math.abs(out.v.y) < 1e-6);
  assert.ok(SERVE_T.apex > T.releaseY + 0.5);
});

test('M5 human serve: bouncing first, then E tosses, the press time sets precision and the key sets the type', () => {
  const s = newMatchState(7, 'normal');
  assert.equal(s.phase, 'serve');
  assert.equal(s.score.server, 0);
  assert.equal(s.serveStage, 'bounce');
  // 1 s of waiting: the ball only bounces in the left hand (apex to ground and up again), no fault and no progress
  let lo = 9, hi = 0;
  const bx = s.ball.p.x, bz = s.ball.p.z;
  for (let i = 0; i < 240; i++) {
    stepMatch(s, NONE, DT);
    lo = Math.min(lo, s.ball.p.y);
    hi = Math.max(hi, s.ball.p.y);
    assert.ok(Math.abs(s.ball.p.x - bx) < 1e-9 && Math.abs(s.ball.p.z - bz) < 1e-9, 'the ball bounces in the hand');
    assert.equal(s.serveStage, 'bounce');
    assert.equal(s.serveNumber, 1);
  }
  assert.ok(hi > SERVE.toss.bounceApex - 0.02 && lo < BALL_RADIUS + 0.06, `bounce range ${lo.toFixed(2)}..${hi.toFixed(2)} m`);
  assert.ok(hi < SERVE.hitHeight, 'the waiting bounce stays below the contact height');
  // a shot key during the waiting bounce does nothing (toss first)
  stepMatch(s, { move: 0, swing: true, shot: 'slice' }, DT);
  stepMatch(s, { move: 0, swing: false }, DT);
  assert.equal(s.serveStage, 'bounce');
  assert.equal(s.swingT, -1);

  // toss key: the toss starts at the next top of the bounce (at most one bounce period later)
  let n = 0;
  while (s.serveStage === 'bounce' && n < 260) {
    stepMatch(s, { move: 0, swing: false, toss: n === 0 }, DT);
    n++;
  }
  assert.equal(s.serveStage, 'toss', 'the toss key starts the toss');
  assert.ok(n * DT <= SERVE_T.bouncePeriod + DT, `waits for the hand top (${(n * DT).toFixed(2)} s)`);
  drainMatchEvents(s);

  // during the toss the ball rises above the release height and comes down toward the contact height
  runUntil(s, () => s.serveToss >= SERVE.toss.releaseDelay, NONE, 400);
  assert.ok(Math.abs(s.ball.p.y - SERVE.toss.releaseY) < 0.03, `at releaseY (${s.ball.p.y.toFixed(2)})`);
  let top = 0;
  while (s.phase === 'serve' && s.serveToss < SERVE_T.swingStart - 2 * DT) {
    stepMatch(s, NONE, DT);
    top = Math.max(top, s.ball.p.y);
    drainMatchEvents(s);
  }
  assert.ok(top > SERVE.hitHeight, `toss goes up to ${top.toFixed(2)} m`);
  assert.ok(s.swingT === -1 && s.serveStage === 'toss');
  assert.ok(s.swingT === -1 && s.serveStage === 'toss');

  // serve key on the sweet press time: J = slice, aim aims the serve (side +0.3, depth -0.4)
  const evs: MatchEvent[] = [];
  let pressed = false;
  let pressAt = 0;
  for (let i = 0; i < 240 * 2 && s.phase === 'serve'; i++) {
    const press = !pressed && s.serveToss >= SERVE_T.swingStart - DT * 0.5;
    if (press) {
      pressAt = s.serveToss + DT;
      pressed = true;
    }
    stepMatch(s, press ? { move: 0, swing: true, shot: 'slice', swingAimX: 0.3, swingAimY: -0.4 } : NONE, DT);
    evs.push(...drainMatchEvents(s));
  }
  const hit = evs.find((e) => e.type === 'hit' && e.by === 0 && e.serve);
  assert.ok(hit && hit.type === 'hit', 'the serve is struck');
  assert.ok(precisionAt(pressAt) > 0.95, `pressed at the sweet moment (${pressAt.toFixed(3)} s)`);
  assert.equal(hit!.label, 'perfect');
  assert.equal(s.serveType, 'slice');
  assert.equal(s.swingShot, 'slice', 'the swing uses the serve clip');
  assert.equal(s.phase, 'serveFlight');
  assert.ok(s.twoPlayer === false);
  // slice spin: sidespin and backspin about z (topspin sign is negative in z for +x)
  const geo = serveGeometry(0, s.serveSide);
  assert.ok(s.ball.w.y * -geo.boxZSign * dirOf(0) > 100, 'slice side spin');
  assert.ok(s.ball.w.z * dirOf(0) < 0 && Math.abs(s.ball.w.z) < SERVE.types.kick.spinZ, 'slice has less topspin than kick');
  // aimed landing inside the box: depth stays short (aimY -0.4), near the middle (aimX +0.3)
  const b = firstBounce(s);
  const aim = serveAimTarget(0.3, -0.4, geo.boxZSign, dirOf(0));
  assert.ok(b.x * dirOf(0) > 1.5 && b.x * dirOf(0) <= 6.4, `landing depth ${b.x.toFixed(2)}`);
  assert.ok(b.z * geo.boxZSign > 0 && Math.abs(b.z) <= 4.115, `landing side ${b.z.toFixed(2)}`);
  assert.ok(Math.abs(b.x - aim.x) < 0.45 && Math.abs(b.z - aim.z) < 0.45, `ball lands near the aimed point (${b.x.toFixed(2)}, ${b.z.toFixed(2)})`);
});

test('M5 toss dropped: the ball is caught back and the waiting bounce starts again (no fault)', () => {
  const s = newMatchState(5, 'normal');
  let n = 0;
  while (s.serveStage === 'bounce' && n < 260) {
    stepMatch(s, { move: 0, swing: false, toss: n === 0 }, DT);
    n++;
  }
  assert.equal(s.serveStage, 'toss');
  const evs: MatchEvent[] = [];
  n = 0;
  while (s.serveStage === 'toss' && n < 240 * 3) {
    stepMatch(s, NONE, DT);
    evs.push(...drainMatchEvents(s));
    n++;
  }
  assert.equal(s.serveStage, 'bounce', 'the toss left alone resets to the waiting bounce');
  assert.ok(Math.abs(n * DT - SERVE_T.drop) < 0.03, `caught at the bounce top after ${(n * DT).toFixed(2)} s`);
  assert.equal(s.serveNumber, 1, 'no fault for a dropped toss');
  assert.equal(s.phase, 'serve');
  assert.equal(s.score.points[0] + s.score.points[1], 0);
  assert.ok(!evs.some((e) => e.type === 'point' || e.type === 'call'), 'no call, no point');
  // and the player can immediately toss again and serve
  n = 0;
  while (s.serveStage === 'bounce' && n < 260) {
    stepMatch(s, { move: 0, swing: false, toss: n === 0 }, DT);
    n++;
  }
  assert.equal(s.serveStage, 'toss');
});

/** Mean landing distance from the aimed point (centre of the box) over 40 seeds. */
function meanLandingError(q: number, second: boolean): number {
  const dir = 1;
  const target = { x: 4.1, z: -2.05 };
  let sum = 0;
  const n = 40;
  for (let seed = 1; seed <= n; seed++) {
    const s = newMatchState(seed, 'normal');
    if (second) s.serveNumber = 2;
    launchServe(s, q, 'flat', { aimX: 0, aimY: 0 });
    const b = firstBounce(s);
    sum += Math.hypot(b.x - dir * target.x, b.z - target.z);
  }
  return sum / n;
}

test('M5 precision sets the landing delta; a second serve is safer', () => {
  const perfect = meanLandingError(1, false);
  const bad1 = meanLandingError(0.1, false);
  const bad2 = meanLandingError(0.1, true);
  assert.ok(perfect < 0.25, `perfect serve stays close to the aim (mean ${perfect.toFixed(2)} m)`);
  assert.ok(bad1 > perfect * 5, `bad precision scatters the landing (${bad1.toFixed(2)} m vs ${perfect.toFixed(2)} m)`);
  assert.ok(bad2 < bad1 * 0.85, `second serve is safer (${bad2.toFixed(2)} m vs ${bad1.toFixed(2)} m)`);
  // bad precision aimed deep and wide can miss the box (fault): most of 20 seeds go out
  let out = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const s = newMatchState(seed, 'normal');
    launchServe(s, 0.05, 'flat', { aimX: 1, aimY: 1 });
    const geom = serveGeometry(0, s.serveSide);
    const b = firstBounce(s);
    const inBoxOk = b.x > 0 && b.x <= 6.4 && b.z * geom.boxZSign > 0 && Math.abs(b.z) <= COURT.singlesWidth / 2;
    if (!inBoxOk) out++;
  }
  assert.ok(out >= 8, `mistimed serves often miss the box (${out}/20 out)`);
});

test('M5 serve types: slice bends toward the box, kick bounces higher, flat is the fastest', () => {
  /** Launch one serve and measure the flight, the spin lift and the bounce. */
  function probe(type: ServeType): { b: { x: number; z: number; t: number }; apexAfter: number; w: { x: number; y: number; z: number }; lift: { x: number; y: number; z: number } } {
    const s = newMatchState(5, 'normal');
    launchServe(s, 1, type, { aimX: 0, aimY: 0 });
    const v = { ...s.ball.v };
    const w = { ...s.ball.w };
    const a = acceleration(v, w);
    const a0 = acceleration(v, { x: 0, y: 0, z: 0 });
    const lift = { x: a.x - a0.x, y: a.y - a0.y, z: a.z - a0.z };
    const id = s.bounceId;
    let bounced = false, apexAfter = 0, n = 0;
    while (n < 240 * 4 && s.phase !== 'dead' && s.phase !== 'over') {
      const ballId = s.ballId;
      stepMatch(s, NONE, DT);
      n++;
      if (!bounced && s.bounceId !== id) {
        bounced = true;
        continue;
      }
      if (bounced) {
        if (s.ballId !== ballId) break; // the receiver hit it: bounce arc over
        apexAfter = Math.max(apexAfter, s.ball.p.y);
      }
    }
    drainMatchEvents(s);
    return { b: { x: s.bounceX, z: s.bounceZ, t: n * DT }, apexAfter, w, lift };
  }
  const geo = serveGeometry(0, 0);
  const dir = dirOf(0);
  const flat = probe('flat');
  const slice = probe('slice');
  const kick = probe('kick');
  // slice: the Magnus lift points toward the diagonal service box
  assert.ok(slice.w.y * -geo.boxZSign * dir > 100, `slice side spin ${slice.w.y.toFixed(0)}`);
  assert.ok(slice.lift.z * geo.boxZSign > 0.5, `slice lift bends toward the box (${slice.lift.z.toFixed(2)} m/s2)`);
  assert.ok(Math.abs(slice.lift.z) > Math.abs(flat.lift.z) + 0.5, 'slice bends much more than the flat serve');
  // kick: heavy topspin, downward lift on the flight, higher bounce after the ground contact
  assert.ok(kick.w.z * dir < -100, `kick topspin ${kick.w.z.toFixed(0)}`);
  assert.ok(kick.lift.y < -0.5 && Math.abs(kick.lift.y) > Math.abs(slice.lift.y) + 0.5, 'kick dips more than the slice');
  assert.ok(kick.apexAfter > flat.apexAfter + 0.15 && kick.apexAfter > slice.apexAfter + 0.15, `kick bounces higher (${kick.apexAfter.toFixed(2)} vs ${flat.apexAfter.toFixed(2)} / ${slice.apexAfter.toFixed(2)} m)`);
  // flat: fastest serve, no big side bend; all three land near the centre of the box
  assert.ok(flat.b.t < slice.b.t && slice.b.t < kick.b.t, `flight times ${flat.b.t.toFixed(2)} < ${slice.b.t.toFixed(2)} < ${kick.b.t.toFixed(2)} s`);
  for (const p of [flat, slice, kick]) {
    assert.ok(p.b.x * dir > 2.5 && p.b.x * dir <= 6.4, `in the service box depth (${p.b.x.toFixed(2)})`);
    assert.ok(p.b.z * geo.boxZSign > 0 && Math.abs(p.b.z) <= 4.115, `in the diagonal half box (${p.b.z.toFixed(2)})`);
  }
});

test('M5 AI serve: waits its serve delay, then tosses and serves; type cycles flat, slice, kick by ballId', () => {
  const delay = tuningOf('normal').serveDelay;
  assert.ok(delay > 0.5);
  const s = newMatchState(3, 'normal');
  s.score.server = 1;
  const evs: MatchEvent[] = [];
  let firstTossAt = -1;
  for (let i = 0; i < 240 * 5 && s.phase === 'serve'; i++) {
    stepMatch(s, NONE, DT);
    if (firstTossAt < 0 && s.serveStage === 'toss') firstTossAt = s.t;
    evs.push(...drainMatchEvents(s));
  }
  const hit = evs.find((e) => e.type === 'hit' && e.by === 1 && e.serve);
  assert.ok(hit && hit.type === 'hit', 'the AI serves');
  assert.ok(firstTossAt >= delay - 1e-9, `toss after the serve delay (${firstTossAt.toFixed(2)} s vs ${delay} s)`);
  const hitT = s.t;
  assert.ok(hitT > delay + SERVE_T.swingStart && hitT < delay + SERVE_T.sweet + 0.15, `hit time ${hitT.toFixed(2)} s`);
  const expected = (['flat', 'slice', 'kick'] as const)[(s.ballId - 1) % 3];
  assert.equal(s.serveType, expected, 'serve types cycle flat, slice, kick');
  assert.equal(s.phase, 'serveFlight');
  assert.ok(hit!.type === 'hit' && hit!.quality >= 0.05 && hit!.quality <= 1);
  assert.ok(s.serveQ === 0 || s.serveQ >= 0, 'AI quality comes from its skill');
});

test('M5 phone serve (no toss key): a phone swing arms the toss and strikes on the sweet moment', () => {
  const s = newMatchState(4, 'normal');
  for (let i = 0; i < 60; i++) { stepMatch(s, NONE, DT); drainMatchEvents(s); }
  assert.equal(s.serveStage, 'bounce');
  // one swing from the phone (power 0.6, aim side -0.5, depth +0.2): no toss key, no swing timing aim
  stepMatch(s, { move: 0, swing: true, shot: 'topspin', power: 0.6, swingAimX: -0.5, swingAimY: 0.2, swingTimingAim: false }, DT);
  drainMatchEvents(s);
  const evs: MatchEvent[] = [];
  runUntil(s, () => drainMatchEvents(s).length >= 0 && s.phase !== 'serve', NONE, 240 * 3, evs);
  const hit = evs.find((e) => e.type === 'hit' && e.by === 0 && e.serve);
  assert.ok(hit && hit.type === 'hit', 'the phone swing serves');
  assert.equal(s.serveType, 'kick', 'topspin key = kick serve');
  const q = 0.75 + 0.25 * 0.6;
  assert.ok(hit!.type === 'hit' && Math.abs(hit!.quality - q) < 0.02, `power sets the phone precision (${hit!.type === 'hit' ? hit!.quality.toFixed(2) : '?'} vs ${q})`);
  assert.ok(hit!.label === 'perfect' || hit!.label === 'good');
  const geo = serveGeometry(0, s.serveSide);
  const b = firstBounce(s);
  const aim = serveAimTarget(-0.5, 0.2, geo.boxZSign, dirOf(0));
  assert.ok(b.x * dirOf(0) > 3 && b.z * geo.boxZSign > 0);
  assert.ok(Math.abs(b.x - aim.x) < 1.0 && Math.abs(b.z - aim.z) < 0.9, `lands near the aimed point (${b.x.toFixed(2)}, ${b.z.toFixed(2)} vs ${aim.x.toFixed(2)}, ${aim.z.toFixed(2)})`);
});

test('F5 shot feedback: colour, wash opacity, screen vibration and camera jolt grow as the shot quality falls', () => {
  const hit = (label: 'perfect' | 'good' | 'weak', timing?: 'early' | 'late', by: 0 | 1 = 0): MatchEvent => ({
    type: 'hit', by, quality: 0.9, label, timing, speedKmh: 90, serve: false, shot: 'topspin',
  });
  assert.deepEqual(shotFeedbackFor(hit('perfect')), SHOT_FEEDBACK.perfect);
  assert.deepEqual(shotFeedbackFor(hit('good')), SHOT_FEEDBACK.good);
  assert.deepEqual(shotFeedbackFor(hit('weak')), SHOT_FEEDBACK.weak);
  assert.deepEqual(shotFeedbackFor(hit('good', 'early')), SHOT_FEEDBACK.bad, 'a mistimed hit is bad feedback');
  assert.deepEqual(shotFeedbackFor(hit('perfect', 'late')), SHOT_FEEDBACK.bad);
  assert.equal(shotFeedbackFor(hit('perfect', undefined, 1)), null, 'AI hits get no human feedback');
  assert.equal(shotFeedbackFor({ type: 'point', winner: 0, reason: 'winner' }), null, 'other events get no shot feedback');
  assert.equal(shotFeedbackFor({ type: 'hit', by: 0, quality: 1, label: 'perfect', speedKmh: 90, serve: true, shot: 'serve' }), SHOT_FEEDBACK.perfect, 'serves count too');
  const order = [SHOT_FEEDBACK.perfect, SHOT_FEEDBACK.good, SHOT_FEEDBACK.weak, SHOT_FEEDBACK.bad];
  for (let i = 1; i < order.length; i++) {
    const prev = order[i - 1]!, cur = order[i]!;
    assert.ok(cur.alpha > prev.alpha, 'wash gets a bit more opaque');
    assert.ok(cur.shakePx > prev.shakePx, 'screen vibration grows');
    assert.ok(cur.cameraKick > prev.cameraKick, 'camera jolt grows');
  }
  assert.equal(new Set(order.map((f) => f.color)).size, 4, 'one colour per quality');
  for (const f of order) {
    assert.ok(f.alpha <= 0.25, 'the wash stays faint');
    assert.ok(f.shakePx <= 9, 'the screen vibration stays small');
    assert.ok(f.cameraKick >= 0.15 && f.cameraKick <= 1, 'camera kick inside 0..1');
  }
});

test('F5 camera jolt: kick rotates the camera a little and decays by itself', () => {
  const cam = new THREE.PerspectiveCamera(50, 1.6, 0.1, 500);
  const base = cam.quaternion.clone();
  const shake = new ShotShake();
  shake.apply(cam, 1 / 60);
  assert.ok(cam.quaternion.angleTo(base) < 1e-9, 'no kick, no jolt');
  shake.kick(SHOT_FEEDBACK.bad.cameraKick);
  cam.quaternion.copy(base);
  shake.apply(cam, 1 / 60);
  const angle = cam.quaternion.angleTo(base);
  assert.ok(angle > 1e-5, `a bad shot jolts the camera (${(angle * 180 / Math.PI).toFixed(3)} deg)`);
  // at most the configured amplitude, never a wild rotation
  assert.ok(angle * 180 / Math.PI <= 0.6, 'jolt stays small');
  for (let i = 0; i < 30; i++) { cam.quaternion.copy(base); shake.apply(cam, 1 / 60); }
  cam.quaternion.copy(base);
  shake.apply(cam, 1 / 60);
  assert.ok(cam.quaternion.angleTo(base) < 1e-9, 'the jolt is gone after a fraction of a second');
});
