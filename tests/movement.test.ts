import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DT } from '../src/sim/ball.ts';
import { COURT, FEED, PLAYER, spaceOf } from '../src/config.ts';
import { backLostX } from '../src/sim/rules.ts';
import { awardPoint, drainMatchEvents, launchServe, newMatchState, stepMatch, type MatchState } from '../src/sim/match.ts';
import { moveRates } from '../src/sim/footwork.ts';

/** Keyboard alone: no autopilot, no keys pressed. */
const MANUAL = { move: 0 as const, moveX: 0 as const, auto: false, swing: false };

/** Replace the ball (and its previous state) to set up a specific trajectory. */
function setBall(s: MatchState, p: [number, number, number], v: [number, number, number]): void {
  s.ball = { p: { x: p[0], y: p[1], z: p[2] }, v: { x: v[0], y: v[1], z: v[2] }, w: { x: 0, y: 0, z: 0 } };
  s.prev = { p: { ...s.ball.p }, v: { ...s.ball.v }, w: { ...s.ball.w } };
}

/** Rally in progress with the ball parked high above the court: it never comes down, so the point stays live. */
function parkedRally(): MatchState {
  const s = newMatchState(1);
  s.phase = 'rally';
  s.isServe = false;
  s.lastHitBy = 0;
  s.bounces = 0;
  s.playerZ = 0;
  setBall(s, [0, 1000, 3], [0, 0, 0]);
  return s;
}

const near = (a: number, b: number): boolean => Math.abs(a - b) < 1e-9;

test('a new match starts at the baseline spot and keeps it on a serve with the keyboard alone', () => {
  const s = newMatchState(1);
  assert.equal(s.playerX, PLAYER.x);
  const z0 = s.playerZ;
  assert.equal(launchServe(s, 0.9), true);
  let live = 0;
  for (let i = 0; i < 90; i++) {
    stepMatch(s, MANUAL, DT);
    assert.equal(s.playerX, PLAYER.x);
    if (s.phase === 'serveFlight' || s.phase === 'rally') {
      live++;
      assert.equal(s.playerZ, z0, 'no automatic sideways movement without a phone');
    }
  }
  assert.ok(live > 30, 'the ball was in flight for most of the check');
});

test('keyboard alone: an incoming ball does not move the player by himself; with a phone (auto) it does', () => {
  // A drive aimed at z = 2.8, on the player's side of the court, bouncing once before the hitting plane.
  const keyboard = parkedRally();
  keyboard.lastHitBy = 1;
  keyboard.bounces = 0;
  setBall(keyboard, [8, 1.6, 2.8], [-16, 3.0, 0]); // GIO-2: slower, higher short ball reachable at 5.5 m/s
  const z0 = keyboard.playerZ;
  for (let i = 0; i < 240; i++) stepMatch(keyboard, MANUAL, DT); // 1 s: the ball bounces once, the point goes on
  assert.equal(keyboard.phase, 'rally');
  assert.equal(keyboard.playerZ, z0, 'keyboard only: no autopilot across the court');
  assert.equal(keyboard.playerX, PLAYER.x, 'keyboard only: no autopilot along the court');

  // Same ball with a phone on slot 0: auto defaults to true and the autopilot chases the ball line.
  const phone = parkedRally();
  phone.lastHitBy = 1;
  phone.bounces = 0;
  setBall(phone, [8, 1.6, 2.8], [-16, 3.0, 0]);
  for (let i = 0; i < 240; i++) stepMatch(phone, { move: 0, swing: false }, DT);
  assert.ok(Math.abs(phone.playerZ - z0) > 0.5, 'the autopilot moves toward the incoming ball');
  assert.ok(phone.playerX > PLAYER.x + 0.5, 'this ball is short: the autopilot also steps in toward the net (see tests/autoDepth.test.ts)');
});

test('keys move the player sideways and forward/back: start from rest, run at PLAYER.speed, brake on release, stop at the limits', () => {
  const s = parkedRally();
  const rates = moveRates('hard', PLAYER.auto.accel, PLAYER.auto.brake);
  // M2: the keys follow the footwork law. From rest the first step moves at the start rate, not at full speed.
  stepMatch(s, { ...MANUAL, moveX: 1 }, DT);
  assert.ok(near(s.playerX, PLAYER.x + rates.start * DT * DT));
  // 0.5 s forward: the start ramp (GIO-2: PLAYER.speed / start = 5.5 / 6 = 0.92 s, so still accelerating).
  for (let i = 1; i < 120; i++) stepMatch(s, { ...MANUAL, moveX: 1 }, DT);
  let x = PLAYER.x;
  let v = 0;
  for (let i = 0; i < 120; i++) {
    v = Math.min(PLAYER.speed, v + rates.start * DT);
    x += v * DT;
  }
  assert.ok(near(s.playerX, x));
  assert.ok(s.playerX < PLAYER.x + PLAYER.speed * 0.5, 'the start ramp loses time: slower than full speed all the way');
  // Another 0.5 s: now at PLAYER.speed (5.5 m/s after 0.92 s at 6 m/s^2).
  for (let i = 0; i < 120; i++) stepMatch(s, { ...MANUAL, moveX: 1 }, DT);
  const xTop = s.playerX;
  stepMatch(s, { ...MANUAL, moveX: 1 }, DT);
  assert.ok(near((s.playerX - xTop) / DT, PLAYER.speed), `reaches PLAYER.speed (${((s.playerX - xTop) / DT).toFixed(2)} m/s)`);
  // Release: the player brakes at the brake rate (on hard) and stops after v^2 / (2 * brake) metres, not at once.
  const xr = s.playerX;
  const stopAt = xr + (PLAYER.speed * PLAYER.speed) / (2 * rates.brake);
  stepMatch(s, MANUAL, DT);
  assert.ok(s.playerX > xr + PLAYER.speed * DT * 0.8 && s.playerX < stopAt, 'still moving at speed one step after the release');
  for (let i = 0; i < 240; i++) stepMatch(s, MANUAL, DT); // 1 s
  assert.ok(Math.abs(s.playerX - stopAt) < 0.06, `brakes to a stop at ${stopAt.toFixed(2)} m: x ${s.playerX.toFixed(2)}`);
  // Sideways (+z) for 30 steps from rest: same start ramp.
  for (let i = 0; i < 30; i++) stepMatch(s, { ...MANUAL, move: 1 }, DT);
  assert.ok(near(s.playerZ, rates.start * DT * DT * ((30 * 31) / 2)));
  for (let i = 0; i < 240; i++) stepMatch(s, MANUAL, DT); // brake to a stop
  // Clamps: forward one metre from the net, back behind the baseline, sideways at zLimit.
  for (let i = 0; i < 720; i++) stepMatch(s, { ...MANUAL, moveX: 1 }, DT); // 3 s: 0.92 s start ramp + 11.35 m to the net limit
  assert.equal(s.playerX, PLAYER.xMax);
  const space = spaceOf('hard'); // A6: the limits depend on the venue (the default match surface is cement)
  for (let i = 0; i < 1100; i++) stepMatch(s, { ...MANUAL, moveX: -1 }, DT); // 4.6 s: start ramp, 18 m and the brake curve to the back limit (19 m)
  assert.equal(s.playerX, space.xMin);
  for (let i = 0; i < 720; i++) stepMatch(s, { ...MANUAL, move: 1 }, DT); // 3 s: start ramp, 8.2 m and brake curve to zLimit
  assert.equal(s.playerZ, space.zLimit);
  for (let i = 0; i < 1000; i++) stepMatch(s, { ...MANUAL, move: -1 }, DT); // 4.2 s across to the other side limit
  assert.equal(s.playerZ, -space.zLimit);
  // Limits are where the design says (Tappa 5 widened them): one metre from the net in front, 7.1 m behind the
  // baseline on cement (19 m), 7.6 m on clay (19.5 m), 6.6 m on grass (18.5 m), 7.1 m indoors (19 m), 8.2 m sideways.
  assert.equal(PLAYER.xMax, -1.0);
  assert.equal(space.xMin, -19.0);
  assert.equal(space.zLimit, 8.2);
  assert.equal(spaceOf('clay').xMin, -19.5);
  assert.equal(spaceOf('grass').xMin, -18.5);
  assert.equal(spaceOf('indoor').xMin, -19.0);
  for (const surf of ['hard', 'clay', 'grass', 'indoor'] as const) {
    // at least 0.8 m from the tarpaulin (COURT.tarpGap inside the front wall) and from the court's run-off table
    assert.ok(Math.abs(spaceOf(surf).xMin) <= COURT.length / 2 + COURT.runBack[surf] - COURT.tarpGap - 0.8, `${surf}: xMin too close to the tarp`);
    assert.ok(spaceOf(surf).zLimit <= COURT.doublesWidth / 2 + COURT.runSide[surf] - COURT.tarpGap - 0.8, `${surf}: zLimit too close to the tarp`);
    assert.ok(spaceOf(surf).zLimit > COURT.doublesWidth / 2, `${surf}: the doubles line is inside the run-off`);
  }
});

test('with a phone the player walks back home; on the keyboard he stays; a new point resets him', () => {
  const phone = parkedRally();
  phone.playerX = -8;
  for (let i = 0; i < 480; i++) stepMatch(phone, { move: 0, swing: false }, DT); // 2 s: start ramp (0.92 s), run and brake; home is 4.35 m away
  assert.equal(phone.playerX, PLAYER.x, 'autopilot back to the baseline spot');

  const keyboard = parkedRally();
  keyboard.playerX = -8;
  for (let i = 0; i < 240; i++) stepMatch(keyboard, MANUAL, DT);
  assert.equal(keyboard.playerX, -8, 'keyboard only: no automatic walk back');

  keyboard.playerX = -7.5;
  awardPoint(keyboard, 0, 'winner');
  for (let i = 0; i < 600 && keyboard.phase !== 'serve'; i++) stepMatch(keyboard, MANUAL, DT); // point pause 1.7 s
  assert.equal(keyboard.phase, 'serve');
  assert.equal(keyboard.playerX, PLAYER.x);
});

test('stepping in lets the player hit a ball that is out of reach from the baseline', () => {
  const hitFrom = (advanced: boolean): { hit: boolean; lastHitBy: number | null } => {
    const s = newMatchState(1);
    s.phase = 'rally';
    s.isServe = false;
    s.lastHitBy = 1;
    s.bounces = 1;
    s.playerZ = 0;
    s.playerX = advanced ? -8 : PLAYER.x;
    // A ball drifting through the racket zone at x = -8 + contactX, a second after the bounce.
    setBall(s, [-8 + PLAYER.contactX + 0.35, 1.0, 0], [-1.5, 0.8, 0]);
    let hit = false;
    for (let i = 0; i < 60; i++) {
      stepMatch(s, { ...MANUAL, swing: i === 0 }, DT);
      if (drainMatchEvents(s).some((e) => e.type === 'hit' && e.by === 0)) hit = true;
    }
    return { hit, lastHitBy: s.lastHitBy };
  };
  const advanced = hitFrom(true);
  assert.equal(advanced.hit, true, 'from x = -8 the racket meets the ball');
  assert.equal(advanced.lastHitBy, 0);
  const baseline = hitFrom(false);
  assert.equal(baseline.hit, false, 'from the baseline the same ball is too far in front');
});

test('the lost-ball line follows the player: behind him after a bounce the point is over', () => {
  // Player stepped in to x = -8: a bounced ball 0.4 m past his lost-ball line (the end of the back box, where he
  // can turn around and hit it) ends the point at once.
  const advanced = parkedRally();
  advanced.playerX = -8;
  advanced.lastHitBy = 1;
  advanced.bounces = 1;
  setBall(advanced, [-8 - backLostX - 0.4, 1.2, 0], [-2, 0, 0]);
  stepMatch(advanced, MANUAL, DT);
  const evs = drainMatchEvents(advanced);
  assert.equal(advanced.phase, 'dead');
  assert.ok(evs.some((e) => e.type === 'point' && e.winner === 1 && e.reason === 'winner'));

  // Inside the back box (behind his feet, but within backReachX): the ball is not lost, he can still turn and hit it.
  const inBox = parkedRally();
  inBox.playerX = -8;
  inBox.lastHitBy = 1;
  inBox.bounces = 1;
  setBall(inBox, [-8 - PLAYER.contactX - PLAYER.backReachX + 0.3, 1.2, 0], [-2, 0, 0]);
  stepMatch(inBox, MANUAL, DT);
  assert.equal(inBox.phase, 'rally', 'a ball still inside the back box is not lost');
  assert.ok(PLAYER.contactX + PLAYER.backReachX < backLostX, 'the ball is lost only past the back box');

  // From the baseline that same spot is still in front of the player: the ball is in play.
  const baseline = parkedRally();
  baseline.lastHitBy = 1;
  baseline.bounces = 1;
  setBall(baseline, [-8 - FEED.behind - 0.4, 1.2, 0], [-2, 0, 0]);
  stepMatch(baseline, MANUAL, DT);
  assert.equal(baseline.phase, 'rally');
  assert.equal(baseline.playerX, PLAYER.x);
});
