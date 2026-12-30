import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DT } from '../src/sim/ball.ts';
import { ASSIST, INTENT, NET_SPEC, PLAYER, SHOT } from '../src/config.ts';
import { AI_X, predictArrival } from '../src/sim/ai.ts';
import { hitSpot, idealRelease, inMemory, releaseDev, spotDistance } from '../src/sim/intent.ts';
import { drainMatchEvents, newMatchState, stepMatch, type MatchInput, type MatchState } from '../src/sim/match.ts';
import { solveShot } from '../src/sim/shot.ts';
import type { Difficulty } from '../src/sim/ai.ts';

// G1 (docs/CONTINUAZIONE.md, PARTE A §2–§3): shot cycle of the keyboard / pad player (src/sim/intent.ts):
//   preparation (key held) → armed (released early, command in memory) → swing by itself at the ideal release
//   time t* → impact. Timing is judged on the RELEASE error around t* with the difficulty windows; the hook moves
//   the player with the autopilot's own feet when the predicted hit spot is within the difficulty radius.

const SW = PLAYER.swing;
const PLANE_X = PLAYER.x + PLAYER.contactX;
const NO_INPUT: MatchInput = { move: 0, moveX: 0, auto: false, swing: false };
const HOLD: MatchInput = { ...NO_INPUT, hold: true, shot: 'topspin' };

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

/** Time (match clock) when the ball crosses the racket plane with the player standing at the baseline. */
function planeTime(s0: MatchState): number {
  const s = structuredClone(s0);
  for (let i = 0; i < 240 * 5; i++) {
    const x0 = s.ball.p.x;
    stepMatch(s, NO_INPUT, DT);
    drainMatchEvents(s);
    if (x0 > PLANE_X && s.ball.p.x <= PLANE_X) return s.t;
    if (s.phase !== 'rally') break;
  }
  return NaN;
}

type Hit = { label: string; timing?: string; t: number; swingAt: number; z: number; bz: number };

/** Hold the shot key from the start; release at `releaseT` (or never if Infinity). Returns the hit if any. */
function play(s0: MatchState, releaseT: number, aim: -1 | 0 | 1 = 0): { s: MatchState; hit: Hit | null; point: string | null } {
  const s = structuredClone(s0);
  let swingAt = -1;
  let released = false;
  for (let i = 0; i < 240 * 5; i++) {
    let input: MatchInput = NO_INPUT;
    if (s.t < releaseT - 1e-9) input = { ...HOLD, shot: 'topspin', move: aim, aimX: aim, aimY: 0 };
    else if (!released) {
      input = { ...NO_INPUT, swing: true, shot: 'topspin' }; // release the key once
      released = true;
    }
    const sw0 = s.swingT;
    stepMatch(s, input, DT);
    if (sw0 < 0 && s.swingT >= 0 && swingAt < 0) swingAt = s.t;
    for (const e of drainMatchEvents(s)) {
      if (e.type === 'hit' && e.by === 0 && !e.serve) {
        return { s, hit: { label: e.label, timing: e.timing, t: s.t, swingAt, z: s.playerZ, bz: s.ball.p.z }, point: null };
      }
      if (e.type === 'point') return { s, hit: null, point: e.reason };
    }
    if (s.phase !== 'rally') return { s, hit: null, point: 'ended' };
  }
  return { s, hit: null, point: null };
}

test('G1 windows: release error around the ideal release time maps to Perfetto / Buono / Debole per difficulty', () => {
  const T = SHOT.timing;
  for (const d of ['easy', 'normal', 'hard'] as const) {
    const A = ASSIST[d];
    const dev = (ms: number, held = false): number => releaseDev(ms / 1000, d, held);
    assert.ok(Math.abs(dev(A.perfectMs)) <= T.perfectDev + 1e-9, `${d}: +${A.perfectMs} ms is still Perfetto`);
    assert.ok(Math.abs(dev(A.perfectMs + 2)) > T.perfectDev, `${d}: just outside ${A.perfectMs} ms is no longer Perfetto`);
    assert.ok(Math.abs(dev(-(A.perfectMs + 2))) > T.perfectDev && dev(-(A.perfectMs + 2)) < 0, `${d}: early keeps the minus sign`);
    assert.ok(Math.abs(dev(A.goodMs)) > T.perfectDev && Math.abs(dev(A.goodMs)) <= T.labelDev + 1e-9, `${d}: ${A.goodMs} ms is Buono`);
    assert.ok(Math.abs(dev(A.goodMs + 2)) > T.labelDev, `${d}: outside ${A.goodMs} ms is Debole`);
    assert.ok(dev(-(A.goodMs + 2)) < -T.labelDev, `${d}: an early miss is Debole with the early sign`);
    assert.ok(Math.max(Math.abs(dev(0, true)), Math.abs(dev(-0.01, true))) > T.perfectDev, `${d}: held through is at most Buono`);
    assert.ok(Math.abs(dev(-0.01, true)) <= T.labelDev + 1e-9, `${d}: held through stays Buono`);
    assert.ok(ASSIST[d].hookRadius === (d === 'easy' ? 2.5 : d === 'normal' ? 1.2 : 0.3), `${d}: hook radius of the table`);
  }
  assert.equal(ASSIST.easy.autoSwing && ASSIST.normal.autoSwing, true, 'auto swing in Facile and Normale');
  assert.equal(ASSIST.hard.autoSwing, false, 'no auto swing in Reale');
  assert.equal(inMemory(10, 10 + INTENT.memory), true, 'armed command alive at the memory limit');
  assert.equal(inMemory(10, 10 + INTENT.memory + 0.01), false, 'armed command expired after the memory limit');
});

test('G1 armed command: an early release waits in memory and swings by itself at the ideal release time, Perfetto', () => {
  const start = incoming(25, 0);
  const tPlane = planeTime(start);
  const releaseT = tPlane - SW.contactSweet - 0.03; // 30 ms before the ideal release: inside the 70 ms Perfetto window
  const r = play(start, releaseT);
  assert.ok(r.hit, 'the armed command hits the ball');
  assert.equal(r.hit.label, 'perfect', 'released 30 ms early around t*: Perfetto');
  assert.equal(r.hit.timing, undefined, 'no Presto / Tardi on a Perfetto hit');
  const relT = tPlane - SW.contactSweet;
  assert.ok(r.hit.swingAt > releaseT + 0.015, `the swing did not start at the release (${(r.hit.swingAt - releaseT).toFixed(3)} s later)`);
  assert.ok(Math.abs(r.hit.swingAt - relT) < 0.01, `the swing started at the ideal release time (${r.hit.swingAt.toFixed(3)} vs ${relT.toFixed(3)})`);
  assert.ok(r.hit.t > r.hit.swingAt + SW.contactStart, 'contact happens during the swing, at the sweet spot');
});

test('G1 held through: Facile and Normale swing by themselves at most Buono; Reale waits for the release', () => {
  const start = incoming(25, 0);
  const tPlane = planeTime(start);
  const relT = tPlane - SW.contactSweet;
  for (const d of ['easy', 'normal'] as const) {
    const r = play(incoming(25, 0, d), Infinity); // the key is never released
    assert.ok(r.hit, `${d}: holding through still hits the ball`);
    assert.equal(r.hit.label, 'good', `${d}: held through the ideal release: at most Buono`);
    assert.ok(Math.abs(r.hit.swingAt - relT) < 0.01, `${d}: the auto swing starts at the ideal release time`);
  }
  // Reale: no auto swing; the key is released 20 ms after the ideal release, the swing starts at once and is Perfetto.
  const rHard = play(incoming(25, 0, 'hard'), relT + 0.02);
  assert.ok(rHard.hit, 'Reale: a release shortly after t* still hits');
  assert.equal(rHard.hit.label, 'perfect', 'Reale: 20 ms late is inside the 45 ms Perfetto window');
  assert.ok(Math.abs(rHard.hit.swingAt - (relT + 0.02)) < 0.01, 'Reale: the swing starts at the release');
  // Reale: holding past t* with no release starts no swing and no hit (the ball goes by).
  const rHold = play(incoming(25, 0, 'hard'), Infinity);
  assert.equal(rHold.hit, null, 'Reale: holding with no release never swings by itself');
  assert.equal(rHold.point, 'winner', 'Reale: the unreturned ball is a winner for the opponent');
});

test('G1 hook: within the radius the assist runs the last steps and the player hits without touching the keys', () => {
  // Ball line 1.5 m to the side: the ideal spot is at 0.8 m (offset 0.7) -> inside the Normale radius (1.2 m).
  const r = play(incoming(25, 1.5, 'normal'), Infinity);
  assert.ok(r.hit, 'Normale: 0.8 m from the ideal spot -> hooked, hit with no arrow key');
  assert.equal(r.hit.label, 'good', 'held through: Buono');
  assert.ok(Math.abs(r.hit.z - (1.5 - PLAYER.auto.offset)) < 0.1, `the assist left the ball 0.7 m to the side: player z ${r.hit.z.toFixed(2)}`);
  assert.ok(Math.abs(r.hit.bz - 1.5) < 0.2, `the ball line stayed at z = 1.5 m (${r.hit.bz.toFixed(2)})`);

  // Same ball in Normale standing still, 2.0 m away: 1.3 m from the spot > 1.2 m -> no hook; the auto swing misses.
  const far = play(incoming(25, 2.0, 'normal'), Infinity);
  assert.equal(far.hit, null, 'Normale: outside the radius the standing player misses the ball (liscio)');
  assert.equal(far.s.hooked, false, 'Normale: no hook outside the radius');
  // In Facile the radius is 2.5 m: the same ball (1.3 m from the spot) is hooked and hit without moving.
  const easy = play(incoming(25, 2.0, 'easy'), Infinity);
  assert.ok(easy.hit, 'Facile: 1.3 m from the spot is inside the 2.5 m radius -> hit standing still');
  assert.equal(easy.hit.label, 'good', 'Facile held through: Buono');
  // ... and is counted as hooked at some point.
  assert.equal(easy.s.intent.hookId >= 0, true, 'Facile: the hook was engaged for this ball');
});

test('G1 out of reach: no hook and no hit; a press with no ball never swings; a cancelled preparation never swings', () => {
  // Ball line 4.0 m to the side: 3.3 m from the ideal spot, outside even the Facile radius.
  const s = incoming(25, 4.0, 'easy');
  const view = { ball: s.ball, ballId: s.ballId, incoming: true, isServe: false, server: 0 as const, serveSide: 0 as const, bounces: 0, surface: 'hard' as const };
  const spot = hitSpot(view, s.playerX, true);
  assert.ok(spot, 'the far ball is playable: a hit spot exists');
  assert.ok(spotDistance(spot, s.playerX, s.playerZ) > ASSIST.easy.hookRadius, `distance ${spotDistance(spot, s.playerX, s.playerZ).toFixed(2)} m > ${ASSIST.easy.hookRadius} m`);
  const r = play(s, Infinity);
  assert.equal(r.hit, null, 'out of reach: the racket never meets the ball');
  assert.equal(r.s.intent.hookId, -1, 'out of reach: never hooked');
  assert.equal(r.point, 'winner', 'the ball goes by: winner for the opponent');

  // Press and release with no ball to play: only preparation, no swing.
  const idle = newMatchState(3, 'normal');
  idle.phase = 'rally';
  idle.isServe = false;
  idle.lastHitBy = 0;
  idle.bounces = 0;
  idle.ball = { p: { x: 0, y: 1000, z: 0 }, v: { x: 0, y: 0, z: 0 }, w: { x: 0, y: 0, z: 0 } };
  for (let i = 0; i < 30; i++) stepMatch(idle, HOLD, DT);
  assert.equal(idle.holding, true, 'preparation in progress: key held');
  assert.equal(idle.swingT, -1, 'holding with no ball starts no swing');
  stepMatch(idle, { ...NO_INPUT, swing: true, shot: 'topspin', holdMs: 125 }, DT);
  assert.equal(idle.swingT, -1, 'no ball to play: the release starts no swing');
  assert.equal(idle.intent.armed, false, 'no ball to play: nothing is armed');
  // Preparation cancelled (the key is let go with no swing request): no swing later either.
  for (let i = 0; i < 30; i++) stepMatch(idle, HOLD, DT);
  stepMatch(idle, NO_INPUT, DT);
  assert.equal(idle.holding, false, 'preparation cancelled by letting the key go');
  assert.equal(idle.swingT, -1, 'cancelled preparation: no swing');
});

test('G1 memory: an armed command released more than 1.2 s before t* expires; inside the memory it swings at t*', () => {
  const start = incoming(21, 0, 'normal');
  const relT = planeTime(start) - SW.contactSweet;
  assert.ok(relT > INTENT.memory + 0.15, `flight long enough for the memory test: t* at ${relT.toFixed(3)} s`);
  // Released 1.0 s before t*: inside the 1.2 s memory -> the command swings at t*, early and weak.
  const inside = play(start, relT - 1.0);
  assert.ok(inside.hit, 'released 1.0 s before t*: the armed command still swings');
  assert.equal(inside.hit.label, 'weak', 'released 1.0 s before t*: far outside the good window -> Debole');
  assert.equal(inside.hit.timing, 'early', 'early by 1.0 s: «Presto»');
  assert.ok(Math.abs(inside.hit.swingAt - relT) < 0.01, 'the swing still starts at t*');
  // Released 1.35 s before t*: the command expires before t*, no swing, the ball goes by.
  const out = play(start, relT - (INTENT.memory + 0.15));
  assert.equal(out.hit, null, 'released 1.35 s before t*: the command expires before t*');
  assert.equal(out.s.swingT, -1, 'no swing ever starts after the memory expires');
  assert.equal(out.point, 'winner', 'the ball goes by: winner for the opponent');
});

test('G1 late release: Normale has already swung at t* (Buono); Reale swings late with the release error (Buono, Debole Tardi)', () => {
  const relT = planeTime(incoming(25, 0, 'normal')) - SW.contactSweet;
  // Normale: the key is still held at t*; the auto swing starts there; a release 90 ms later changes nothing.
  const n = play(incoming(25, 0, 'normal'), relT + 0.09);
  assert.ok(n.hit, 'Normale: a late release still hits');
  assert.equal(n.hit.label, 'good', 'Normale: held through t* -> Buono');
  assert.equal(n.hit.timing, undefined, 'Normale: no «Tardi» on the held-through swing');
  assert.ok(Math.abs(n.hit.swingAt - relT) < 0.01, `Normale: the swing started at t* (${n.hit.swingAt.toFixed(3)} vs ${relT.toFixed(3)})`);
  // Reale 90 ms late: inside the 110 ms Buono window; the swing starts at the release.
  const h1 = play(incoming(25, 0, 'hard'), relT + 0.09);
  assert.ok(h1.hit, 'Reale: released 90 ms after t* still hits');
  assert.equal(h1.hit.label, 'good', 'Reale: 90 ms late is Buono');
  assert.equal(h1.hit.timing, undefined, 'Reale: Buono has no «Tardi»');
  assert.ok(Math.abs(h1.hit.swingAt - (relT + 0.09)) < 0.01, 'Reale: the swing starts at the release');
  // Reale 150 ms late: beyond the 110 ms window -> Debole «Tardi»; slower ball so it is still in reach behind the feet.
  const slow = incoming(21, 0, 'hard');
  const relS = planeTime(slow) - SW.contactSweet;
  const h2 = play(slow, relS + 0.15);
  assert.ok(h2.hit, 'Reale: a late release still meets the ball behind the feet');
  assert.equal(h2.hit.label, 'weak', 'Reale: 150 ms late is Debole');
  assert.equal(h2.hit.timing, 'late', 'Reale: late release -> «Tardi»');
  assert.ok(h2.hit.swingAt > relS + 0.14 && h2.hit.swingAt < relS + 0.17, 'Reale: the swing started at the release, late');
});

test('G1 same input, same outcome: two identical runs give the same state and the same events', () => {
  const relT = planeTime(incoming(23, 1.0, 'normal')) - SW.contactSweet;
  const run = (): { state: string; events: string } => {
    const s = incoming(23, 1.0, 'normal');
    const evs: string[] = [];
    let released = false;
    let hit = false;
    for (let i = 0; i < 240 * 3 && !hit; i++) {
      let input: MatchInput = { ...HOLD, move: 0, aimX: 1, aimY: -1 };
      if (!released && s.t >= relT - 0.05) {
        input = { ...NO_INPUT, swing: true, shot: 'topspin' };
        released = true;
      }
      stepMatch(s, input, DT);
      for (const e of drainMatchEvents(s)) {
        evs.push(JSON.stringify(e));
        if (e.type === 'hit' && e.by === 0) hit = true;
      }
    }
    assert.ok(hit, 'the scripted early release hit the ball');
    const st = JSON.stringify({ x: s.playerX, z: s.playerZ, b: s.ball.p, v: s.ball.v, w: s.ball.w, i: s.intent, sc: s.score });
    return { state: st, events: evs.join('|') };
  };
  const a = run();
  const b = run();
  assert.ok(a.events.includes('"type":"hit"'), 'the run produced a hit event');
  assert.equal(a.state, b.state, 'same input -> same state');
  assert.equal(a.events, b.events, 'same input -> same events');
});

test('G1 no hidden advantage: the hooked player never exceeds the autopilot speed and ends on the same ideal spot', () => {
  // Straight ball at z = 0: ideal spot = -0.7 m. The phone player (autopilot) and the hooked keyboard player
  // must stop on the same spot; the keyboard speed never exceeds PLAYER.auto.speed.
  const kb = incoming(23, 0, 'normal');
  const ph = incoming(23, 0, 'normal');
  let maxSpeed = 0;
  for (let i = 0; i < 240 * 2; i++) {
    const z0 = kb.playerZ;
    stepMatch(kb, HOLD, DT);
    stepMatch(ph, { ...NO_INPUT, auto: true }, DT);
    maxSpeed = Math.max(maxSpeed, Math.abs(kb.playerZ - z0) / DT);
    if (kb.swingT >= 0 && i > 100) break;
  }
  assert.ok(kb.hooked, 'keyboard hooked on the straight ball');
  assert.ok(maxSpeed <= PLAYER.auto.speed + 1e-6, `hooked speed ${maxSpeed.toFixed(2)} m/s <= autopilot max ${PLAYER.auto.speed} m/s`);
  assert.ok(Math.abs(kb.playerZ - (0 - PLAYER.auto.offset)) < 0.05, `keyboard stops on the ideal spot: z ${kb.playerZ.toFixed(2)}`);
  assert.ok(Math.abs(kb.playerZ - ph.playerZ) < 0.2, `phone and keyboard meet the ball on the same spot: ${kb.playerZ.toFixed(2)} vs ${ph.playerZ.toFixed(2)}`);
  // idealRelease is the prediction the timing is built on: a finite clock time inside the flight.
  const view = { ball: incoming(23, 0).ball, ballId: 0, incoming: true, isServe: false, server: 0 as const, serveSide: 0 as const, bounces: 0, surface: 'hard' as const };
  const hp = predictArrival(view.ball, view, NET_SPEC, 5, 'hard', 0, PLAYER.x + PLAYER.contactX, true);
  assert.ok(hp, 'prediction of the arrival');
  const rel = idealRelease(view, PLAYER.x, 0, true);
  assert.ok(Math.abs(rel - (hp.t - SW.contactSweet)) < 1e-9, 'idealRelease = arrival - contactSweet');
});
