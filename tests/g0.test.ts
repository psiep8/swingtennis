import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DT } from '../src/sim/ball.ts';
import { NET_SPEC, PLAYER, SHOT } from '../src/config.ts';
import { AI_X, predictArrival } from '../src/sim/ai.ts';
import { drainMatchEvents, newMatchState, stepMatch, type MatchInput, type MatchState } from '../src/sim/match.ts';
import { solveShot } from '../src/sim/shot.ts';

// G0 (docs/CONTINUAZIONE.md, PARTE A §8): numbers behind the first playability step.
//  - while a shot key is held the player keeps moving with the keys (slowed to PLAYER.chargeSlow);
//  - the timing windows of the release: a wide hit window, a 66 ms «Perfetto» window about 0.15-0.2 s BEFORE arrival.

const SW = PLAYER.swing;
const PLANE_X = PLAYER.x + PLAYER.contactX;
const NO_INPUT: MatchInput = { move: 0, moveX: 0, auto: false, swing: false };

/** A rally ball hit by the opponent (player 1) from his baseline: topspin at `speed` m/s toward the player's
 *  court, bouncing at (x = -10.4, z = zTarget). Player 0 at the baseline, z = 0, nobody holding anything. */
function incoming(speed: number, zTarget = 0): MatchState {
  const contact = { x: AI_X - 0.3, y: 0.95, z: 0 };
  const spin = { x: 0, y: 0, z: SHOT.topspin }; // toward -x: +z spin is topspin
  const v = solveShot({ contact, target: { x: -10.4, z: zTarget }, speed, spin, surface: 'hard' });
  assert.ok(v, `solver: ball at ${speed} m/s reaches the target`);
  const s = newMatchState(1, 'normal', 1, 'hard', false, false);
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

/** Step a copy of `s0` with nobody swinging until the ball reaches the contact plane; returns the time. */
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

test('G0: holding the shot key no longer freezes the player: he runs to a wide ball and hits it; standing still he misses', () => {
  const start = incoming(21, 2.6); // bounce 2.6 m to the side: out of reach from z = 0
  const view = { isServe: false, server: 0 as const, serveSide: 0 as const, bounces: 0 };
  const entryX = PLAYER.x + PLAYER.contactX + PLAYER.reachX; // front face of the contact box
  const hp = predictArrival(start.ball, view, NET_SPEC, 5, 'hard', 0, entryX, false);
  assert.ok(hp, 'prediction: the ball crosses the racket plane');
  assert.ok(Math.abs(hp.z - 2.6) < 0.2, `ball line at z ${hp.z.toFixed(2)} m`);
  const tEntry = hp.t; // seconds until the ball enters the box
  assert.ok(tEntry > 1.2, `time to run: ${tEntry.toFixed(2)} s`);

  /** Hold the shot key from the start while pressing right (`run`) or standing still; release 0.13 s before entry. */
  const play = (run: boolean): { hit: boolean; zAtRelease: number; struck: boolean } => {
    const s = structuredClone(start);
    let released = false;
    let zAtRelease = 0;
    for (let i = 0; i < 240 * 4; i++) {
      let input: MatchInput = { ...NO_INPUT, move: run ? 1 : 0 };
      if (s.phase !== 'rally') break;
      if (!released && s.t >= tEntry - SW.contactSweet - 1e-9) {
        input = { ...NO_INPUT, swing: true, shot: 'topspin' }; // key released: the swing starts, power from the hold
        released = true;
        zAtRelease = s.playerZ;
      } else if (!released) {
        // Key held (charging) while the keys keep moving him; he eases off early enough to brake into the racket box
        // with the realistic 8 m/s^2 brake (stops about 0.8 m before the ball line and coasts into reach).
        input = { ...NO_INPUT, move: run && s.playerZ < hp.z - 0.8 ? 1 : 0, hold: true, shot: 'topspin' };
      }
      stepMatch(s, input, DT);
      for (const e of drainMatchEvents(s)) {
        if (e.type === 'hit' && e.by === 0 && !e.serve) return { hit: true, zAtRelease, struck: true };
      }
    }
    return { hit: false, zAtRelease, struck: released };
  };

  const moving = play(true);
  assert.ok(moving.struck, 'the bot released the shot key');
  assert.equal(moving.hit, true, 'holding + running right reaches the ball and hits it back');
  assert.ok(moving.zAtRelease > 1.2, `the player moved while charging: z ${moving.zAtRelease.toFixed(2)} m at release`);
  assert.ok(Math.abs(moving.zAtRelease - hp.z) <= PLAYER.reachZ, `he got within racket reach of the ball line: z ${moving.zAtRelease.toFixed(2)} m, ball at ${hp.z.toFixed(2)} m`);

  const still = play(false);
  assert.ok(still.struck, 'the bot released the shot key');
  assert.equal(still.zAtRelease, 0, 'standing still: the player does not move while holding');
  assert.equal(still.hit, false, 'standing still on a wide ball: the swing misses the ball (liscio)');
});

test('G0 timing windows: the release hits the ball in a wide window, «Perfetto» is a 66 ms window before arrival', () => {
  const start = incoming(25, 0);
  const tPlane = planeTime(start);
  assert.ok(Number.isFinite(tPlane), 'the ball reaches the contact plane');

  /** Release the shot key at tPlane + ms/1000: label of the contact, or null when the racket misses the ball. */
  const releaseAt = (ms: number): string | null => {
    const s = structuredClone(start);
    let released = false;
    for (let i = 0; i < 240 * 4; i++) {
      let input: MatchInput = NO_INPUT;
      if (!released && s.t >= tPlane + ms / 1000 - 1e-9) {
        input = { ...NO_INPUT, swing: true, shot: 'topspin', holdMs: 500 };
        released = true;
      }
      stepMatch(s, input, DT);
      for (const e of drainMatchEvents(s)) {
        if (e.type === 'hit' && e.by === 0 && !e.serve) return e.label;
        if (e.type === 'point') return null;
      }
    }
    return null;
  };

  const labels: { ms: number; label: string | null }[] = [];
  for (let ms = -320; ms <= 220; ms += 2) labels.push({ ms, label: releaseAt(ms) });
  const span = (pred: (l: string | null) => boolean) => {
    const hit = labels.filter((r) => pred(r.label));
    return hit.length === 0 ? null : { from: hit[0]!.ms, to: hit[hit.length - 1]!.ms, width: hit[hit.length - 1]!.ms - hit[0]!.ms + 2 };
  };
  const hit = span((l) => l !== null);
  const perfect = span((l) => l === 'perfect');
  assert.ok(hit && perfect, 'some releases hit the ball, some give «Perfetto»');
  // Hit window: well before the arrival (swing starts early, ball still in the air) and after it (back box).
  assert.ok(hit.from < -250 && hit.from > -320, `hit window starts before arrival: ${hit.from} ms`);
  assert.ok(hit.to > 150, `late releases still reach the ball: up to +${hit.to} ms`);
  assert.ok(hit.width >= 420, `wide hit window: ${hit.width} ms`);
  // «Perfetto» is the swing's sweet moment (|dev| <= 0.3 = 66 ms) landing while the ball enters the racket box:
  assert.ok(perfect.width >= 64 && perfect.width <= 70, `perfect window width ${perfect.width} ms (expected about 66 ms)`);
  assert.ok(perfect.to < -100 && perfect.from < perfect.to, `perfect window is before arrival: ${perfect.from}..${perfect.to} ms`);
  assert.equal(releaseAt(0), 'weak', 'releasing when the ball is already at the plane is a late (weak) hit');
  assert.equal(releaseAt(hit.from - 4), null, 'releasing earlier than the window misses the ball');
  assert.equal(releaseAt(hit.to + 4), null, 'releasing later than the window misses the ball');
});
