import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DT, type SurfaceName } from '../src/sim/ball.ts';
import { COURT, NET_SPEC, PLAYER, spaceOf } from '../src/config.ts';
import { newMatchState, stepMatch, type MatchInput, type MatchState } from '../src/sim/match.ts';
import { predictArrival, predictLanding } from '../src/sim/ai.ts';
import { solveShot } from '../src/sim/shot.ts';

const PHONE: MatchInput = { move: 0, swing: false }; // auto movement on (phone player)
const MANUAL: MatchInput = { move: 0, moveX: 0, auto: false, swing: false };
const halfL = COURT.length / 2;
const halfZ = COURT.doublesWidth / 2;

/** Rally in progress on `surface`, the AI has just hit: the ball flies toward the human side. */
function incoming(seed: number, surface: SurfaceName = 'hard'): MatchState {
  const s = newMatchState(seed, 'normal', 1, surface);
  s.phase = 'rally';
  s.isServe = false;
  s.lastHitBy = 1;
  s.bounces = 0;
  s.playerX = PLAYER.x;
  s.playerZ = 0;
  return s;
}

function setShot(s: MatchState, contact: { x: number; y: number; z: number }, target: { x: number; z: number }, speed: number, spin: { x: number; y: number; z: number }, surface: SurfaceName = 'hard'): void {
  const v = solveShot({ contact, target, speed, spin, surface });
  assert.ok(v, `solver found a velocity for target ${target.x}, ${target.z}`);
  s.ball = { p: { ...contact }, v: { ...v }, w: { ...spin } };
  s.prev = { p: { ...contact }, v: { ...v }, w: { ...spin } };
}

/** True when the ball is inside the human racket box at the player's position. */
function inRacketBox(s: MatchState): boolean {
  const b = s.ball;
  return s.lastHitBy === 1 && s.bounces >= 1 && Math.abs(b.p.x - (s.playerX + PLAYER.contactX)) <= PLAYER.reachX && Math.abs(b.p.z - s.playerZ) <= PLAYER.reachZ && b.p.y >= PLAYER.minHeight && b.p.y <= PLAYER.maxHeight;
}

test('A6: a deep ball that skids low at the baseline makes the autopilot back up into the run-off and meet it', () => {
  const s = incoming(11, 'hard');
  // Topspin ball landing 60 cm inside the baseline (x = -11.3): at the baseline racket plane it would arrive at y = 0.34 m.
  setShot(s, { x: 8, y: 1.2, z: 0.8 }, { x: -11.3, z: 0 }, 18, { x: 0, y: 0, z: 320 });
  const flight = { isServe: false, server: 1 as const, serveSide: 0 as const, bounces: 0 };
  const land = predictLanding(s.ball, flight, NET_SPEC, 5, 'hard', 0);
  assert.ok(land && land.x < -11 && land.x > -halfL, `ball lands deep and in: ${land?.x.toFixed(2)} m`);
  const home = predictArrival(s.ball, flight, NET_SPEC, 5, 'hard', 0, PLAYER.x + PLAYER.contactX, false);
  assert.ok(home && home.y < PLAYER.auto.comfortMin, `too low on the baseline: y ${home?.y.toFixed(2)} m`);

  let deepest: number = PLAYER.x;
  let met = false;
  let metX = 0;
  for (let i = 0; i < 240 * 2.2 && s.phase === 'rally' && s.lastHitBy === 1; i++) {
    stepMatch(s, PHONE, DT);
    deepest = Math.min(deepest, s.playerX);
    if (inRacketBox(s) && !met) {
      met = true;
      metX = s.playerX;
    }
    assert.ok(s.playerX >= spaceOf('hard').xMin - 1e-9, 'never past the back limit (no invisible wall before it)');
  }
  assert.ok(deepest < PLAYER.x - 0.2, `the autopilot backed up behind the baseline spot (x ${deepest.toFixed(2)} m)`);
  assert.ok(deepest > spaceOf('hard').xMin, 'and stayed inside the run-off');
  assert.equal(met, true, 'the ball came into the racket box at the deeper stance');
  assert.ok(metX < PLAYER.x, `met the ball behind the home stance (x ${metX.toFixed(2)} m)`);
});

test('A6: an angled ball with sidespin pulls the autopilot beyond the doubles line', () => {
  const s = incoming(12, 'hard');
  // Ball landing inside the singles court near the sideline (z = 4.1), then swinging wide after the bounce.
  setShot(s, { x: 8, y: 1.5, z: -3.5 }, { x: -7.5, z: 4.1 }, 19, { x: 0, y: 300, z: -150 }); // GIO-2: slower ball, long enough to chase at 5.5 m/s
  const flight = { isServe: false, server: 1 as const, serveSide: 0 as const, bounces: 0 };
  const home = predictArrival(s.ball, flight, NET_SPEC, 5, 'hard', 0, PLAYER.x + PLAYER.contactX, false);
  assert.ok(home && Math.abs(home.z) > halfZ + PLAYER.auto.offset, `ball crosses the racket plane beyond the doubles line: z ${home?.z.toFixed(2)} m`);

  let widest = 0;
  let met = false;
  let metZ = 0;
  for (let i = 0; i < 240 * 2.5 && s.phase === 'rally' && s.lastHitBy === 1; i++) {
    stepMatch(s, PHONE, DT);
    widest = Math.max(widest, Math.abs(s.playerZ));
    if (inRacketBox(s) && !met) {
      met = true;
      metZ = s.playerZ;
    }
    assert.ok(Math.abs(s.playerZ) <= spaceOf('hard').zLimit + 1e-9);
  }
  assert.ok(widest > halfZ, `the autopilot went beyond the doubles line (z ${widest.toFixed(2)} m > ${halfZ.toFixed(2)})`);
  assert.ok(widest > 5.1, 'well beyond the old 4.6 m wall');
  assert.equal(met, true, 'the ball came into the racket box out wide');
  assert.ok(Math.abs(metZ) > 5.1, `met the ball outside the old wall (z ${metZ.toFixed(2)} m)`);
});

test('A6 + Tappa 5: every venue lets the player stand 6.6+ m behind the baseline and 8.2 m sideways, clear of the tarpaulin', () => {
  for (const surface of ['hard', 'clay', 'grass', 'indoor'] as const) {
    const space = spaceOf(surface);
    const s = newMatchState(1, 'normal', 1, surface);
    s.phase = 'rally';
    s.isServe = false;
    s.bounces = 0;
    s.playerZ = 0;
    // Park the ball high over the court: the point stays live while the keys move the player.
    s.ball = { p: { x: 0, y: 1000, z: 3 }, v: { x: 0, y: 0, z: 0 }, w: { x: 0, y: 0, z: 0 } };
    s.prev = { p: { ...s.ball.p }, v: { ...s.ball.v }, w: { ...s.ball.w } };
    for (let i = 0; i < 900; i++) stepMatch(s, { ...MANUAL, moveX: -1 }, DT);
    assert.equal(s.playerX, space.xMin, `${surface}: back limit reached`);
    assert.ok(-s.playerX - halfL >= 6.6, `${surface}: ${(-s.playerX - halfL).toFixed(2)} m behind the baseline (was 2.6 m, A6 6.1 m)`);
    assert.ok(-s.playerX - halfL >= 7.0 || surface === 'grass', `${surface}: at least 7 m behind the baseline`);
    for (let i = 0; i < 300; i++) stepMatch(s, { ...MANUAL, moveX: 1 }, DT);
    for (let i = 0; i < 800; i++) stepMatch(s, { ...MANUAL, move: 1 }, DT); // M2 keys: GIO-2 start ramp + run + brake curve up to 2.6 s (clay)
    assert.equal(s.playerZ, space.zLimit, `${surface}: side limit reached`);
    assert.ok(space.zLimit >= 8.2, `${surface}: sideways limit ${space.zLimit} m (was 7.5 in A6)`);
    assert.ok(space.zLimit - halfZ >= 2.5, `${surface}: at least 2.5 m beyond the doubles line (${halfZ.toFixed(2)} m)`);
    // At least 0.8 m from the tarpaulin (COURT.tarpGap inside the front wall) and from the front wall itself.
    assert.ok(halfL + COURT.runBack[surface] - COURT.tarpGap - Math.abs(space.xMin) >= 0.8, `${surface}: back limit too close to the tarp`);
    assert.ok(halfZ + COURT.runSide[surface] - COURT.tarpGap - space.zLimit >= 0.8, `${surface}: side limit too close to the tarp`);
  }
});
