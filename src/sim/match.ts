// Full tennis match: serve, faults, lets, rally, points, games, sets, tie-break and an AI opponent.
// Pure TS: no DOM, no three.js, fixed step DT, seeded RNG. Shots live in matchShots.ts, types in matchTypes.ts.
import { BALL_RADIUS, DT, SURFACES, stepWithNet, type SurfaceName, type WindVec } from './ball.ts';
import { ballWindAt, ballWindFn } from './wind.ts';
import { AI, AIM, ASSIST, FEED, INTENT, MATCH, NET_SPEC, PAD, PLAYER, REAL, SERVE, SHOT, STAMINA, boundsFor, spaceOf } from '../config.ts';
import { gaussian, newRng, next, range } from './rng.ts';
import { newMatch, pointTo, serveSide, type Player } from './scoring.ts';
import { backLostX, dirOf, hitQuality, inBackReach, inReach, isInOpponentCourt, isServeBoxIn, other, serveGeometry, timingDev } from './rules.ts';
import { AI_X, chooseAiShot, newAi, resetAi, stepAi, tuningOf, type Difficulty } from './ai.ts';
import { keysRates, newAutoMove, resetAutoMove, stepAutoMove, stepAutoMoveAll } from './autoMove.ts';
import { limitPlanarAccel, stepManual, stepManual2D } from './footwork.ts';
import { chooseStroke } from './stroke.ts';
import { hitSpot, idealRelease, inMemory, inRacketBoxNow, newIntent, releaseDev, resetIntent, spotDistance } from './intent.ts';
import { drainRun, drainSlide, powerCap, recover, speedMul } from './stamina.ts';
import { ballView, clamp, cloneBall, emit, hitBall, launchServe } from './matchShots.ts';
import { incomingDifficulty } from './ballDifficulty.ts';
import { SERVE_T, precisionAt, serveBounceBall, serveTossBall, serveTypeOf, type ServeBall } from './serve.ts';
import type { MatchEvent, MatchInput, MatchState, MoveHelp, PointReason } from './matchTypes.ts';
import type { SwingType } from '../net/protocol.ts';

export type * from './matchTypes.ts';
export { launchServe } from './matchShots.ts';

/** G7: aim cursor step with the central magnet. The input pushes the cursor at SHOT.aim.cursorSpeed; with no input
 *  the magnet pulls it back to the centre. */
function stepAim(v: number, input: number, dt: number): number {
  if (input !== 0) return clamp(v + input * SHOT.aim.cursorSpeed * dt, -1, 1);
  if (v === 0) return 0;
  const next = v * Math.exp(-AIM.magnetRate * dt);
  return Math.abs(next) < AIM.magnetEps ? 0 : next;
}

/** V6: wind vector on the ball this step (undefined when the wind on the ball is off or indoor). */
function windOnBall(s: MatchState): WindVec | undefined {
  return ballWindAt(s.wind, s.t, s.ball.p.x, s.ball.p.z);
}

/** Hand the collected events to the presentation layer and clear the queue. */
export function drainMatchEvents(s: MatchState): MatchEvent[] {
  const out = s.events;
  s.events = [];
  return out;
}

/** Keep the pre-step ball state for render interpolation (no allocation in the loop). */
function rememberPrev(s: MatchState): void {
  const { p, v, w } = s.ball;
  const q = s.prev;
  q.p.x = p.x;
  q.p.y = p.y;
  q.p.z = p.z;
  q.v.x = v.x;
  q.v.y = v.y;
  q.v.z = v.z;
  q.w.x = w.x;
  q.w.y = w.y;
  q.w.z = w.z;
}

/** Hold the ball in the server's hand and place both players for the next serve. */
function setupServe(s: MatchState): void {
  const server = s.score.server;
  const side = serveSide(s.score);
  const geo = serveGeometry(server, side);
  s.serveSide = side;
  s.serveT = 0;
  s.phase = 'serve';
  s.isServe = true;
  s.serveUnreturned = false;
  s.cord = false;
  s.lastHitBy = null;
  s.bounces = 0;
  // M5 serve refactor: every point starts in the waiting bounce, ball in the left hand.
  s.serveStage = 'bounce';
  s.serveToss = -1;
  s.serveArm = false;
  s.serveBounce0 = 0;
  s.swingT = -1; // a new point starts with no swing animation pending
  s.ai.swingT = -1;
  s.swingContact = null; // GIO-6: no contact feel carries over from the previous point
  s.aiContact = null;
  s.servePending = null;
  s.serveType = 'flat';
  s.serveQ = 0;
  const sx = server === 0 ? PLAYER.x : AI_X;
  const dir = dirOf(server);
  s.ball = {
    p: { x: sx + dir * SERVE.toss.handFront, y: SERVE.toss.bounceApex, z: geo.serverZ + dir * SERVE.toss.handSide },
    v: { x: 0, y: 0, z: 0 }, w: { x: 0, y: 0, z: 0 },
  };
  s.prev = cloneBall(s.ball);
  s.playerX = PLAYER.x; // every point starts from the baseline
  if (server === 0) {
    s.playerZ = geo.serverZ;
    resetAi(s.ai, geo.receiverZ);
  } else {
    s.playerZ = geo.receiverZ;
    resetAi(s.ai, geo.serverZ);
  }
  resetAutoMove(s.auto);
  resetAutoMove(s.auto2);
  s.aiShot = 'topspin';
  s.rallyHits = 0; // F8: a new point starts a new rally (stamina carries over)
  // F4: every point starts with no charge and the aim back in the middle.
  s.holding = false;
  s.holdT = 0;
  s.holdShot = 'topspin';
  resetIntent(s.intent); // G1: every point starts with no preparation, no armed command, no hook
  s.hooked = false;
  s.swingPower = SHOT.aim.basePower;
  s.swingAimX = 0;
  s.swingAimY = 0;
  s.swingTimingAim = false;
  s.swingPrep = 0.5;
  s.p2Power = SHOT.aim.basePower;
  s.p2AimX = 0;
  s.p2AimY = 0;
  s.p2TimingAim = false;
  s.p2SwingErr = 0;
  s.p2ErrBall = -1;
  s.aimX = 0;
  s.aimY = 0;
  s.aimActive = false;
}

export function newMatchState(seed = 1, difficulty: Difficulty = AI.defaultDifficulty, setsToWin = 1, surface: SurfaceName = 'hard', twoPlayer = false, real = false): MatchState {
  const s: MatchState = {
    t: 0,
    rng: newRng(seed),
    real,
    wind: null, // V6: set by the game when «Vento sulla palla» is on (outdoor)
    phase: 'serve',
    prev: cloneBall({ p: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 }, w: { x: 0, y: 0, z: 0 } }),
    ball: { p: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 }, w: { x: 0, y: 0, z: 0 } },
    score: newMatch(setsToWin, 0), // the human serves first
    serveNumber: 1,
    serveSide: 0,
    serveT: 0,
    serveStage: 'bounce',
    serveToss: -1,
    serveArm: false,
    serveBounce0: 0,
    servePending: null,
    serveType: 'flat',
    serveQ: 0,
    isServe: true,
    serveUnreturned: false,
    cord: false,
    lastHitBy: null,
    bounces: 0,
    bounceId: 0,
    bounceX: 0,
    bounceZ: 0,
    bounceK: 0,
    ballId: 0,
    deadT: 0,
    playerX: PLAYER.x,
    playerZ: 0,
    auto: newAutoMove(),
    swingT: -1,
    swingShot: 'topspin',
    swingStroke: 'forehand',
    swingBack: false,
    swingContact: null,
    holding: false,
    holdT: 0,
    holdShot: 'topspin',
    intent: newIntent(),
    hooked: false,
    swingPower: SHOT.aim.basePower,
    swingAimX: 0,
    swingAimY: 0,
    swingTimingAim: false,
    swingPrep: 0.5,
    p2Power: SHOT.aim.basePower,
    p2AimX: 0,
    p2AimY: 0,
    p2TimingAim: false,
    p2SwingErr: 0,
    p2ErrBall: -1,
    aimX: 0,
    aimY: 0,
    aimActive: false,
    backhand: 2,
    ai: newAi(),
    aiStroke: 'forehand',
    aiShot: 'topspin',
    aiContact: null,
    twoPlayer,
    auto2: newAutoMove(),
    difficulty,
    surface,
    stamina: [STAMINA.max, STAMINA.max],
    rallyHits: 0,
    lastSpeedKmh: 0,
    netPing: { id: 0, kind: 'net', z: 0, y: 0, side: 1, speed: 0 },
    events: [],
    eventSeq: 0,
  };
  setupServe(s);
  return s;
}

/** Give the point to `winner`: calls, point, game, set and match events. */
export function awardPoint(s: MatchState, winner: Player, reason: PointReason): void {
  if (s.phase === 'over' || s.phase === 'dead') return;
  const before = s.score;
  if (reason === 'out' || reason === 'net' || reason === 'doubleFault' || reason === 'ace') emit(s, { type: 'call', kind: reason });
  emit(s, { type: 'point', winner, reason });
  const m = pointTo(before, winner);
  s.score = m;
  s.phase = 'dead';
  s.isServe = false;
  s.serveUnreturned = false;
  s.cord = false;
  s.serveNumber = 1;
  s.deadT = MATCH.pointPause;
  const gameWon = m.games[0] !== before.games[0] || m.games[1] !== before.games[1];
  const setWon = m.sets[0] !== before.sets[0] || m.sets[1] !== before.sets[1];
  if (gameWon) {
    emit(s, { type: 'game', winner });
    s.deadT = MATCH.gamePause;
  }
  if (setWon) {
    emit(s, { type: 'set', winner });
    s.deadT = MATCH.setPause;
  }
  // F8: both players recover between points (+15); a changeover (an odd total of games after a game) gives +35;
  // a new set refills stamina completely.
  const changeover = gameWon && !setWon && (m.games[0] + m.games[1]) % 2 === 1;
  const gain = setWon ? STAMINA.recover.set : changeover ? STAMINA.recover.changeover : STAMINA.recover.point;
  s.stamina[0] = recover(s.stamina[0], gain);
  s.stamina[1] = recover(s.stamina[1], gain);
  if (m.winner !== null) {
    emit(s, { type: 'match', winner: m.winner });
    s.phase = 'over';
    s.deadT = MATCH.overPause;
  }
}

/** Serve fault: second serve after the first fault, double fault loses the point after the second. */
function fault(s: MatchState): void {
  if (s.serveNumber === 1) {
    emit(s, { type: 'call', kind: 'fault' });
    s.serveNumber = 2;
    s.phase = 'dead';
    s.isServe = false;
    s.cord = false;
    s.deadT = MATCH.faultPause;
  } else {
    awardPoint(s, other(s.score.server), 'doubleFault');
  }
}

function restartMatch(s: MatchState): void {
  s.score = newMatch(s.score.setsToWin, other(s.score.gameServer));
  s.serveNumber = 1;
  setupServe(s);
  s.lastSpeedKmh = 0;
  s.stamina = [STAMINA.max, STAMINA.max]; // F8: a new match starts fresh
}

/** M5: start the toss (the ball rides up in the left hand, see serveTossBall); the precision bar starts here. */
function startServeToss(s: MatchState): void {
  s.serveStage = 'toss';
  s.serveToss = 0;
  s.serveArm = false;
}

/** M5: the serve swing starts: the pressed key sets the serve type, the press time sets the precision `q`. */
function startServeSwing(s: MatchState, shot: SwingType, power: number, aimX: number, aimY: number, q: number): void {
  s.swingT = 0;
  s.swingStroke = 'serve';
  s.swingShot = shot;
  s.swingContact = null; // GIO-6: the serve has its own precision bar, not the rally contact feel
  s.swingPower = clamp(power, 0, 1);
  s.swingAimX = clamp(aimX, -1, 1);
  s.swingAimY = clamp(aimY, -1, 1);
  s.aimX = 0; // G7: after the shot the aim cursor goes back to the center
  s.aimY = 0;
  s.swingTimingAim = false;
  s.serveType = serveTypeOf(shot);
  s.serveQ = clamp(q, 0, 1);
  s.servePending = null;
}

/** M5: ball of the serve phase: waiting bounce, toss flight, or falling on toward the racket during the swing. */
function updateServeBall(s: MatchState): void {
  const server = s.score.server;
  const sx = server === 0 ? PLAYER.x : AI_X;
  const geo = serveGeometry(server, s.serveSide);
  const out: ServeBall = { p: s.ball.p, v: s.ball.v };
  if (s.serveStage === 'bounce') serveBounceBall(s.serveT - s.serveBounce0, sx, geo.serverZ, dirOf(server), out);
  else serveTossBall(s.serveToss, sx, geo.serverZ, dirOf(server), out);
  s.ball.w.x = 0;
  s.ball.w.y = 0;
  s.ball.w.z = 0;
}

/** M5: human server — player 0 (keyboard, pad or phone) or player 1 with the second phone in two-player mode. */
function stepServeHuman(s: MatchState, input: MatchInput, powerNow: number, dt: number, who: Player): void {
  const p2 = who === 1 ? input.p2 : undefined;
  const swing = who === 1 ? p2?.swing === true : input.swing;
  // A phone swing carries its power / timing aim (F7); the phone has no toss key, so it tosses and hits on time.
  const auto = who === 1 || input.power !== undefined || input.swingTimingAim === true;
  const shot = (who === 1 ? p2?.shot : input.shot) ?? 'flat';
  const power = clamp((who === 1 ? p2?.power : input.power) ?? powerNow, 0, 1);
  const aimX = who === 1 ? p2?.aimX ?? 0 : input.swingAimX ?? s.aimX;
  const aimY = who === 1 ? p2?.aimY ?? 0 : input.swingAimY ?? s.aimY;
  const sw = PLAYER.swing;
  if (s.serveStage === 'bounce') {
    if (who === 0 && input.toss && s.swingT < 0) s.serveArm = true; // key / click: toss at the next bounce top
    if (swing && auto && !s.servePending && s.swingT < 0) {
      s.servePending = { shot, power, aimX, aimY };
      s.serveArm = true;
    }
    // The hand gets the ball at the top of the bounce: the toss starts there (within the first 8% of the period).
    if (s.serveArm) {
      const u = (s.serveT - s.serveBounce0) / SERVE_T.bouncePeriod;
      if (u - Math.floor(u) < 0.08) startServeToss(s);
    }
  }
  if (s.serveStage === 'toss') {
    s.serveToss += dt;
    if (s.swingT < 0) {
      if (s.servePending) {
        // Phone: the swing starts contactSweet before the sweet contact, so the racket meets the ball on time.
        if (s.serveToss >= SERVE_T.swingStart) {
          const p = s.servePending;
          startServeSwing(s, p.shot, p.power, p.aimX, p.aimY, clamp(0.75 + 0.25 * p.power, 0, 1));
        }
      } else if (swing && s.serveToss >= SERVE_T.releaseDelay && s.serveToss <= SERVE_T.pressMax) {
        // The pressed serve key (slice, flat, kick) starts the swing; how close to the sweet moment sets the precision.
        startServeSwing(s, shot, power, aimX, aimY, precisionAt(s.serveToss));
      }
      if (s.swingT < 0 && s.serveToss >= SERVE_T.drop) {
        // Caught back: the waiting bounce starts again from the hand (no fault, like a dropped toss in tennis).
        s.serveStage = 'bounce';
        s.serveToss = -1;
        s.serveArm = false;
        s.servePending = null;
        s.serveBounce0 = s.serveT;
      }
    } else {
      s.swingT += dt;
      if (s.swingT >= sw.contactSweet) {
        // The racket meets the ball where it is (early press = higher ball, late press = lower ball).
        launchServe(s, s.serveQ, s.serveType, { contact: { ...s.ball.p }, aimX: s.swingAimX, aimY: s.swingAimY });
        return;
      }
    }
  }
  updateServeBall(s);
}

/** M5: AI server — bounces for its serve delay, then tosses, swings and serves (same ball flight as the human). */
function stepServeAi(s: MatchState, dt: number): void {
  const cfg = tuningOf(s.difficulty);
  const sw = PLAYER.swing;
  if (s.serveStage === 'bounce') {
    if (s.ai.serveT >= cfg.serveDelay && s.swingT < 0) {
      s.servePending = { shot: 'topspin', power: 0.8, aimX: 0, aimY: 0 };
      startServeToss(s);
    }
  } else {
    s.serveToss += dt;
    if (s.ai.swingT < 0) {
      if (s.servePending && s.serveToss >= SERVE_T.swingStart) {
        s.ai.swingT = 0;
        s.aiStroke = 'serve';
        s.aiShot = 'topspin';
        s.aiContact = null; // GIO-6: no rally contact feel on the serve
        s.servePending = null;
      } else if (!s.servePending && s.serveToss >= SERVE_T.drop) {
        s.serveStage = 'bounce';
        s.serveToss = -1;
        s.serveBounce0 = s.serveT;
      }
    } else {
      s.ai.swingT += dt;
      if (s.ai.swingT >= sw.contactSweet) {
        const q = clamp(cfg.serveSkill + gaussian(s.rng) * AI.serveSigma, 0.05, 1);
        const dir = dirOf(1);
        const geo = serveGeometry(1, s.serveSide);
        const second = s.serveNumber === 2;
        // M6 fix: in Real mode the AI serves deep (REAL.box: near the service line) so the fast ball clears the tape.
        const depth = s.real
          ? range(s.rng, REAL.box.minDepth, REAL.box.maxDepth - (second ? 0.4 : 0))
          : range(s.rng, SERVE.targetXMin, SERVE.targetXMax - (second ? 1.0 : 0));
        const zSpread = range(s.rng, -SERVE.aimZSpread, SERVE.aimZSpread) * (second ? 0.6 : 1);
        const target = { x: dir * depth, z: geo.boxZSign * (SERVE.aimZ + zSpread) };
        const type = (['flat', 'slice', 'kick'] as const)[s.ballId % 3]!; // flat, slice, kick in turn (no extra RNG)
        launchServe(s, q, type, { contact: { ...s.ball.p }, target });
        return;
      }
    }
  }
  updateServeBall(s);
}

/** G1: start a swing of the keyboard / pad shot cycle. The release error (swErr) is judged at the contact. */
function intentSwing(s: MatchState, shot: SwingType, power: number, err: number, held: boolean): void {
  const b = s.ball;
  const I = s.intent;
  s.swingT = 0;
  s.swingShot = shot;
  s.swingBack = b.p.x - s.playerX <= 0;
  s.swingContact = null; // GIO-6: the new swing has not met the ball yet
  s.swingPower = Math.min(clamp(power, 0, 1), powerCap(s.stamina[0]));
  s.swingAimX = clamp(s.aimX, -1, 1);
  s.swingAimY = clamp(s.aimY, -1, 1);
  s.aimX = 0; // G7: after the shot the aim cursor goes back to the center
  s.aimY = 0;
  s.swingTimingAim = false;
  s.swingPrep = clamp(power, 0, 1); // G5: the charge share reached before the swing is the preparation share
  s.swingStroke = chooseStroke({
    serve: false, ballY: b.p.y, ballZ: b.p.z - s.playerZ, bounces: s.bounces, shot, backhand: s.backhand, behind: s.swingBack,
  });
  I.swBall = s.ballId;
  I.swErr = err;
  I.swHeld = held;
  I.armed = false;
}

/** Advance the whole match by one fixed step. */
export function stepMatch(s: MatchState, input: MatchInput, dt = DT): void {
  s.t += dt;
  rememberPrev(s);

  if (s.phase === 'dead' || s.phase === 'over') {
    // Ball rolls and bounces while the call is shown; then the next point (or a new match) starts.
    s.aimActive = false;
    s.aimX = 0; // G7 magnet: no aim while the ball is dead
    s.aimY = 0;
    stepWithNet(s.ball, SURFACES[s.surface], NET_SPEC, () => next(s.rng), dt, boundsFor(s.surface), windOnBall(s));
    s.deadT -= dt;
    if (s.deadT <= 0) {
      if (s.phase === 'over') restartMatch(s);
      else setupServe(s);
    }
    return;
  }

  // F4 — charge (keyboard hold-release): while a shot key is held the power bar fills. The arrow keys steer the
  // aim cursor only for the serve and, in a rally, inside the hook (G1); on foot they move the player (G0).
  // Also tracked while waiting to serve. F7: a phone hold sends the absolute aim instead.
  let releasedHold = 0;
  let wasHolding = false;
  if (input.hold) {
    s.holding = true;
    s.holdT = Math.min(s.holdT + dt, 2);
    if (input.shot) s.holdShot = input.shot;
    if (input.holdAimX !== undefined) s.aimX = clamp(input.holdAimX, -1, 1);
    if (input.holdAimY !== undefined) s.aimY = clamp(input.holdAimY, -1, 1);
  } else if (s.holding) {
    wasHolding = true;
    releasedHold = s.holdT;
    s.holding = false;
    s.holdT = 0;
  }
  let powerNow = input.power;
  if (powerNow === undefined) {
    if (input.holdMs !== undefined) powerNow = input.holdMs / 1000 / SHOT.power.chargeTime;
    else if (wasHolding) powerNow = releasedHold / SHOT.power.chargeTime;
    else if (s.holding) powerNow = s.holdT / SHOT.power.chargeTime;
    else powerNow = SHOT.aim.basePower;
  }
  powerNow = Math.min(clamp(powerNow, 0, 1), powerCap(s.stamina[0])); // F8: tired arms cannot reach full power

  if (s.phase === 'serve') {
    s.serveT += dt;
    // M5: arrows steer the serve aim inside the diagonal service box (while bouncing and during the toss); G7: the
    // joystick right stick steers it too, and with no input the magnet pulls it back to the centre. A phone hold
    // (holdAimX/Y) sends the absolute aim: leave it alone; no aiming once the serve swing has started.
    if (s.swingT < 0 && input.holdAimX === undefined && input.holdAimY === undefined) {
      s.aimX = stepAim(s.aimX, (input.aimX ?? 0) + (input.aimPadX ?? 0), dt);
      s.aimY = stepAim(s.aimY, (input.aimY ?? 0) + (input.aimPadY ?? 0), dt);
    }
    const server = s.score.server;
    if (server === 1 && !s.twoPlayer) {
      s.ai.serveT += dt;
      stepServeAi(s, dt);
    } else {
      if (server === 1) s.ai.serveT += dt; // serve clock for the view of the second human server
      stepServeHuman(s, input, powerNow, dt, server);
    }
    return;
  }

  // Ball in flight ('serveFlight' or 'rally').
  const sw = PLAYER.swing;
  const b = s.ball;
  // Player 0 movement (GIO-1 help level):
  //   full    — autopilot moves him sideways and in depth when no key is pressed: it follows the ball line, steps
  //             in for short rally balls and walks him back behind the baseline once the ball is hit; keys always win.
  //   partial — autopilot handles the sideways run to the ball and the return to the middle; depth stays manual.
  //   manual  — nothing moves by itself: keys/pad steer sideways (move) and forward/back (moveX).
  // `auto` only says who plays player 0 (phone/direct input vs keyboard/pad shot cycle); old inputs without
  // moveHelp keep their behaviour: auto false → manual, auto true (or absent) → full.
  const px0 = s.playerX; // F8: positions at the start of the step, for the distance run
  const pz0 = s.playerZ;
  const ax0 = s.ai.x;
  const az0 = s.ai.z;
  const phoneInput = input.auto ?? true;
  const help: MoveHelp = input.moveHelp ?? (phoneInput ? 'full' : 'manual');
  s.moveHelp = help;
  const incomingHuman = s.lastHitBy === 1 && b.v.x < 0;
  const view = ballView(s, incomingHuman);
  const vig0 = speedMul(s.stamina[0]); // F8: tired legs move slower and start slower
  // G1: the shot intent (preparation, armed command, hook) belongs to the keyboard / pad player (no autopilot).
  const I = s.intent;
  const A = ASSIST[s.difficulty];
  const manual = !phoneInput;
  const volley = !s.isServe; // a rally ball may be met in the air (volley); a serve must bounce first
  if (manual) {
    if (incomingHuman && I.targetId !== s.ballId) {
      // A new ball toward the player: new timing; the old hook and an old armed command belong to the past ball.
      I.targetId = s.ballId;
      I.relT = NaN;
      I.predAt = 0;
      I.hookAt = 0;
      I.hookId = -1;
      I.armed = false;
    }
    if (!incomingHuman) {
      I.hookId = -1; // ball going away or dead: no hook, no armed command without a ball
      I.armed = false;
    }
    if (incomingHuman && I.targetId === s.ballId) {
      // Ideal release time: the ball crossing the racket plane at playable height (refresh often near the moment).
      // G7: predicted for every incoming ball, so the aim window and the reticle know the time to contact.
      if (s.t >= I.predAt || I.relT - s.t < 0.1) {
        I.relT = idealRelease(view, s.playerX, s.t, volley);
        I.predAt = s.t + INTENT.repredict;
      }
      // Hook: the predicted hit spot within the difficulty radius -> the autopilot's feet take the last steps.
      if ((s.holding || I.armed) && I.hookId !== s.ballId && s.t >= I.hookAt) {
        I.hookAt = s.t + INTENT.hookEvery;
        const spot = hitSpot(view, s.playerX, volley);
        if (spot && spotDistance(spot, s.playerX, s.playerZ) <= A.hookRadius) {
          I.hookId = s.ballId; // stays hooked until the ball is gone (no going back)
          const vx = s.auto.vx;
          const vz = s.auto.vz;
          resetAutoMove(s.auto); // clean autopilot state, keeping the running speed he already has
          s.auto.vx = vx;
          s.auto.vz = vz;
          s.auto.planId = s.ballId; // already on this ball: the autopilot plans at once (no new reaction delay)
        }
      }
    }
  }
  const hooked = manual && incomingHuman && I.hookId === s.ballId;
  s.hooked = hooked;
  // G7 aim: the arrow keys steer the cursor inside the hook or in the last AIM.keysWindow s before the ball crosses
  // the racket plane, when the ball is already inside the racket box; the right stick always steers the cursor.
  // GIO-3 aim during the charge: with full help the assist runs the feet, so the arrows steer the cursor for the
  // whole preparation (and while the command is armed) as soon as the coming ball is playable. Partial and manual
  // help keep the G7 rule (the arrows move the player outside the hook / window and aim inside). While the arrows
  // aim they never move the player; the left stick still moves.
  const padAimX = input.aimPadX ?? 0;
  const padAimY = input.aimPadY ?? 0;
  const padAiming = padAimX !== 0 || padAimY !== 0;
  const chargeAim = help === 'full' && (s.holding || I.armed) && incomingHuman && I.targetId === s.ballId &&
    Number.isFinite(I.relT) && s.swingT < 0;
  let keysAim = false;
  if (manual && incomingHuman && s.swingT < 0) {
    if (hooked || chargeAim) keysAim = true;
    else if (I.targetId === s.ballId && Number.isFinite(I.relT)) {
      const left = I.relT + sw.contactSweet - s.t;
      if (left <= AIM.keysWindow) {
        // The player keeps sliding while he brakes: the ball must be in reach where he will stop, not where he is.
        const vz = s.auto.vz;
        const restZ = s.playerZ + (vz * Math.abs(vz)) / (2 * keysRates(s.surface, vig0).brake);
        keysAim = inRacketBoxNow(view, s.playerX, restZ, volley);
      }
    }
    const inX = clamp((keysAim ? input.aimX ?? 0 : 0) + padAimX, -1, 1);
    const inY = clamp((keysAim ? input.aimY ?? 0 : 0) + padAimY, -1, 1);
    s.aimX = stepAim(s.aimX, inX, dt);
    s.aimY = stepAim(s.aimY, inY, dt);
  }
  // G7 magnet: the reticle stays visible while the cursor is still coming back to the centre.
  s.aimActive = manual && incomingHuman && s.swingT < 0 && (keysAim || padAiming || s.aimX !== 0 || s.aimY !== 0);
  // GIO-3: holding a shot key never slows the run: no charge scale on the feet (was PLAYER.chargeSlow 0.75 in G1).
  // When the arrows aim they do not move the player; the left stick always moves.
  const pushZ = clamp((keysAim ? 0 : input.move) + (input.padMove ?? 0), -1, 1);
  const pushX = clamp((keysAim ? 0 : (input.moveX ?? 0)) + (input.padMoveX ?? 0), -1, 1);
  const mv = Math.sign(pushZ) as -1 | 0 | 1;
  const mvX = Math.sign(pushX) as -1 | 0 | 1;
  if (help === 'full' || hooked) {
    // Full help, or (G1) the hooked keyboard player: the autopilot's own feet (same engine and limits) run the
    // whole run; keys/joystick still win on an axis when pressed.
    const slideBefore = s.auto.slideId; // F9: entering a slide costs stamina once (F8 drainSlide)
    const pos = stepAutoMoveAll(s.auto, s.playerX, s.playerZ, mv, mvX, view, dt, 0, 1, vig0);
    s.playerX = pos.x;
    s.playerZ = pos.z;
    if (s.auto.slideId !== slideBefore) s.stamina[0] = drainSlide(s.stamina[0], s.surface);
  } else if (help === 'partial') {
    // Partial help: sideways autopilot only. Depth keeps the manual footwork law and stays where the player leaves it.
    const pxBefore = s.playerX;
    const pzBefore = s.playerZ;
    const vxBefore = s.auto.vx;
    const vzBefore = s.auto.vz;
    const burstBefore = s.auto.burstT > 0;
    const slideBefore = s.auto.slideId;
    const slidingBefore = s.auto.slideT > 0;
    s.playerZ = stepAutoMove(s.auto, s.playerZ, mv, view, dt, 0, 1, vig0);
    if (s.auto.slideId !== slideBefore) s.stamina[0] = drainSlide(s.stamina[0], s.surface);
    const sp = spaceOf(s.surface);
    const rates = keysRates(s.surface, vig0);
    const maxV = PLAYER.speed * vig0 * (input.sprint ? PAD.sprintMul : 1);
    const sx = stepManual(s.playerX, s.auto.vx, mvX, sp.xMin, PLAYER.xMax, maxV, rates, dt);
    s.playerX = sx.p;
    s.auto.vx = sx.v;
    // GIO-2 wall: sideways assist and depth keys share one acceleration and speed budget in every step, as in
    // full help. The F9 slide is a coast with its own stop curve.
    const capRates = burstBefore
      ? { ...rates, start: rates.start * (PLAYER.auto.accelPeak / PLAYER.auto.accel) }
      : rates;
    const coast = slidingBefore || s.auto.slideT > 0;
    const step = limitPlanarAccel(pxBefore, pzBefore, vxBefore, vzBefore, { x: s.playerX, vx: s.auto.vx, z: s.playerZ, vz: s.auto.vz }, capRates, maxV, dt, coast);
    s.playerX = step.x;
    s.playerZ = step.z;
    s.auto.vx = step.vx;
    s.auto.vz = step.vz;
  } else {
    // M2 keyboard-only movement: the same footwork law as the autopilot (start from rest, brake on release,
    // turn to reverse). The keys no longer teleport the speed to PLAYER.speed.
    s.auto.planId = -1;
    s.auto.slideT = 0;
    s.auto.slideV0 = 0;
    s.auto.slipT = 0;
    s.auto.wide = false;
    s.auto.brakeStop = false;
    const sp = spaceOf(s.surface); // A6: per-venue movement limits
    const rates = keysRates(s.surface, vig0);
    const maxV = PLAYER.speed * vig0 * (input.sprint ? PAD.sprintMul : 1); // G3: pad right trigger sprint
    // Diagonal runs are capped at the same total speed (stepManual2D): no faster diagonally than straight.
    // G7: keyboard keys and joystick left stick both move the player.
    const st = stepManual2D(
      s.playerX, s.auto.vx, s.playerZ, s.auto.vz, pushX, pushZ,
      { xLo: sp.xMin, xHi: PLAYER.xMax, zLo: -sp.zLimit, zHi: sp.zLimit }, maxV, rates, dt,
    );
    s.playerX = st.x;
    s.auto.vx = st.vx;
    s.playerZ = st.z;
    s.auto.vz = st.vz;
  }
  if (s.swingT >= 0) {
    s.swingT += dt;
    if (s.swingT > sw.duration) s.swingT = -1;
  }
  // G1 — keyboard / pad shot cycle (intent.ts).
  //   PREPARAZIONE: key held (the player keeps running at full speed; GIO-3);
  //   ARMATO: released before the ideal release time -> the command waits in memory and swings at relT;
  //   held through relT in Facile / Normale -> the swing starts anyway, at most «Buono»;
  //   in Reale no auto swing: a late release starts the swing at once, late by the release error;
  //   a press with no ball to play (or a cancelled preparation) never starts a swing.
  if (manual) {
    // PREPARAZIONE: the key is held and no swing of this cycle has started yet for this ball.
    const prep = s.holding && !I.armed && I.swBall !== s.ballId;
    const intentRelease = input.swing && (wasHolding || s.holding);
    const playable = incomingHuman && I.targetId === s.ballId && Number.isFinite(I.relT);
    if (intentRelease && s.swingT < 0) {
      const heldS = input.holdMs !== undefined ? input.holdMs / 1000 : wasHolding ? releasedHold : s.holdT;
      const shot = input.shot ?? s.holdShot;
      if (playable) {
        const err = s.t - I.relT;
        if (err < 0) {
          // ARMATO: the command waits in memory; the swing starts by itself at the ideal release time.
          I.armed = true;
          I.armedAt = s.t;
          I.relErr = err;
          I.power = clamp(heldS / SHOT.power.chargeTime, 0, 1);
          I.shot = shot;
        } else if (A.autoSwing) {
          // Facile / Normale and the auto swing has not fired yet: held through the ideal moment -> «Buono» max.
          intentSwing(s, shot, heldS / SHOT.power.chargeTime, 0, true);
        } else {
          // Reale: no auto swing; the swing starts now, late by err seconds.
          intentSwing(s, shot, heldS / SHOT.power.chargeTime, err, false);
        }
      }
      // no ball to play: only preparation, no empty swing (a cancelled press just ends here)
    }
    if (I.armed && s.swingT < 0) {
      if (!playable || !inMemory(I.armedAt, s.t)) I.armed = false; // ball gone, or memory time over
      else if (s.t >= I.relT - 1e-9) intentSwing(s, I.shot, I.power, I.relErr, false);
    }
    if (prep && s.swingT < 0 && A.autoSwing && playable && s.t >= I.relT - 1e-9) {
      intentSwing(s, input.shot ?? s.holdShot, s.holdT / SHOT.power.chargeTime, 0, true);
    }
  }
  if (input.swing && s.swingT < 0 && !(manual && (wasHolding || s.holding || I.armed))) {
    // Direct swing request without a held key (phone swing, collaudo, scripted tests): starts at once.
    s.swingT = input.swingLead ?? 0;
    s.swingShot = input.shot ?? 'topspin'; // latched: the shot type stays for the whole swing
    s.swingBack = b.p.x - s.playerX <= 0; // the ball is already at/behind the feet: a back shot (turned around)
    s.swingContact = null; // GIO-6: the new swing has not met the ball yet
    s.swingPower = powerNow; // F4: power and aim are latched at swing start
    // F7: a phone swing brings its own aim; keyboard uses the aim cursor.
    s.swingAimX = input.swingAimX !== undefined ? clamp(input.swingAimX, -1, 1) : s.aimX;
    s.swingAimY = input.swingAimY !== undefined ? clamp(input.swingAimY, -1, 1) : s.aimY;
    s.aimX = 0; // G7: after the shot the aim cursor goes back to the center
    s.aimY = 0;
    s.swingTimingAim = input.swingTimingAim === true;
    s.swingPrep = 0.5; // G5: direct swings (phone, collaudo, tests) have no keyboard preparation
    if (input.swingErr !== undefined) {
      // G3: phone gesture memory — the shot is judged on the real gesture error vs the ideal contact time
      // (like a release: releaseDev), while the swing itself is hooked to that ideal contact.
      I.swBall = s.ballId;
      I.swErr = input.swingErr;
      I.swHeld = false;
    }
    s.swingStroke = chooseStroke({
      serve: false,
      ballY: b.p.y,
      ballZ: b.p.z - s.playerZ,
      bounces: s.bounces,
      shot: s.swingShot,
      backhand: s.backhand,
      behind: s.swingBack,
    });
  }

  const incomingAi = s.lastHitBy === 0 && b.v.x > 0;
  const view1 = { ball: b, ballId: s.ballId, incoming: incomingAi, isServe: s.isServe, server: s.score.server, serveSide: s.serveSide, bounces: s.bounces, wind: ballWindFn(s.wind), windT: s.t };
  let p1Start = false; // player 1 starts a swing this step
  if (s.twoPlayer) {
    // Player 1 is a human: the autopilot moves the character, the second phone swings.
    const slideBefore2 = s.auto2.slideId; // F9: the second human pays for his slides too
    const pos2 = stepAutoMoveAll(s.auto2, s.ai.x, s.ai.z, 0, 0, { ...view1, surface: s.surface }, dt, 1, 1, speedMul(s.stamina[1]));
    s.ai.x = pos2.x;
    s.ai.z = pos2.z;
    if (s.auto2.slideId !== slideBefore2) s.stamina[1] = drainSlide(s.stamina[1], s.surface);
    if (s.ai.swingT >= 0) {
      s.ai.swingT += dt;
      if (s.ai.swingT > sw.duration) s.ai.swingT = -1;
    }
    if (input.p2?.swing && s.ai.swingT < 0) {
      s.ai.swingT = input.p2.swingLead ?? 0;
      s.aiShot = input.p2.shot ?? 'topspin';
      // F7: the second phone brings its own power and aim.
      s.p2Power = Math.min(clamp(input.p2.power ?? SHOT.aim.basePower, 0, 1), powerCap(s.stamina[1])); // F8 power cap
      s.p2AimX = clamp(input.p2.aimX ?? 0, -1, 1);
      s.p2AimY = clamp(input.p2.aimY ?? 0, -1, 1);
      s.p2TimingAim = input.p2.timingAim === true;
      // G3: same phone gesture memory judgement for player 1's phone swing.
      if (input.p2.swingErr !== undefined) {
        s.p2SwingErr = input.p2.swingErr;
        s.p2ErrBall = s.ballId;
      } else s.p2ErrBall = -1;
      p1Start = true;
    }
  } else {
    p1Start = stepAi(s.ai, view1, tuningOf(s.difficulty), s.rng, dt, s.surface, speedMul(s.stamina[1]));
  }
  if (p1Start) {
    s.aiContact = null; // GIO-6: new swing, no contact yet
    // AI: with the human at the net it answers with a lob or a passing shot (no extra RNG draws otherwise).
    if (!s.twoPlayer) s.aiShot = chooseAiShot(s.rng, s.playerX > AI.net.humanNetX);
    s.aiStroke = chooseStroke({
      serve: false,
      ballY: b.p.y,
      ballZ: s.ai.z - b.p.z, // character space: the far player faces -x, so its right side is -z
      bounces: s.bounces,
      shot: s.aiShot, // player 1 in two-player mode uses the shot of his phone swing
      backhand: 2,
    });
  }

  // F8: running costs stamina by the metre run (sprinting costs double). Both sides pay: humans and the AI alike.
  if (dt > 0) {
    const d0 = Math.hypot(s.playerX - px0, s.playerZ - pz0);
    s.stamina[0] = drainRun(s.stamina[0], d0, d0 / dt, s.surface);
    const d1 = Math.hypot(s.ai.x - ax0, s.ai.z - az0);
    s.stamina[1] = drainRun(s.stamina[1], d1, d1 / dt, s.surface);
  }

  const res = stepWithNet(b, SURFACES[s.surface], NET_SPEC, () => next(s.rng), dt, boundsFor(s.surface), windOnBall(s));
  if (res.net !== 'none') {
    // Report the contact to the renderer (the net dents and springs back, the tape dips and whips, the post leans).
    const pv = s.prev;
    s.netPing = {
      id: s.netPing.id + 1,
      kind: res.net,
      z: b.p.z,
      y: b.p.y,
      side: pv.p.x < 0 ? -1 : 1,
      speed: Math.hypot(pv.v.x, pv.v.y, pv.v.z),
    };
  }
  if (res.net === 'net') {
    // Net body: the ball dies on the hitter's side.
    if (s.isServe) fault(s);
    else awardPoint(s, other(s.lastHitBy!), 'net');
    return;
  }
  if (res.net === 'cord') s.cord = true;

  if (res.bounced) {
    // Report the bounce to the renderer (dust and marks): exact contact point and impact strength.
    s.bounceId++;
    s.bounceX = b.p.x;
    s.bounceZ = b.p.z;
    s.bounceK = Math.min(1.5, Math.max(0.35, -s.prev.v.y / 9));
    if (s.isServe) {
      const inBox = isServeBoxIn(s.score.server, s.serveSide, b.p.x, b.p.z);
      if (inBox && s.cord) {
        // Let: the serve clipped the net cord and landed in the box. Replay it, no fault used.
        emit(s, { type: 'call', kind: 'let' });
        s.phase = 'dead';
        s.isServe = false;
        s.cord = false;
        s.deadT = MATCH.faultPause;
        return;
      }
      if (!inBox) {
        fault(s);
        return;
      }
      s.cord = false;
      s.bounces = 1;
      s.phase = 'rally';
      s.isServe = false;
      s.serveUnreturned = true; // the receiver must hit it before the second bounce
    } else {
      s.bounces++;
      if (s.bounces === 1) {
        if (!isInOpponentCourt(s.lastHitBy!, b.p.x, b.p.z)) {
          // A cord that lands out is called out, like any other ball that lands outside the lines.
          awardPoint(s, other(s.lastHitBy!), 'out');
          return;
        }
      } else {
        awardPoint(s, s.lastHitBy!, s.serveUnreturned ? 'ace' : 'winner');
        return;
      }
    }
  }

  // Racket contact. A groundstroke needs one bounce on the hitter's side; a volley is met in the air before the
  // bounce (bounces === 0, not on a serve). The ball must be on the hitter's side of the net, never over it.
  const canHit = s.bounces >= 1 || (!s.isServe && s.bounces === 0);
  if (canHit) {
    // The human faces the ball: a ball already bounced in behind him (passed him) can still be reached by
    // turning around: the racket box sits behind him too and the return is a defensive lob (tweener / back lob).
    const inFront = inReach(b.p.x, b.p.y, b.p.z, s.playerX, PLAYER.contactX, s.playerZ);
    const inBack = s.swingBack && s.bounces >= 1 && inBackReach(b.p.x, b.p.y, b.p.z, s.playerX, s.playerZ);
    if (
      s.lastHitBy === 1 &&
      b.v.x < 0 &&
      b.p.x <= -BALL_RADIUS &&
      s.swingT >= sw.contactStart && s.swingT <= sw.contactEnd &&
      (inFront || inBack)
    ) {
      // G5: quality from four factors (time, position incl. depth, balance at contact, height) and the incoming ball.
      const bd0 = incomingDifficulty(b.v, b.w, b.p.y, b.p.z - s.playerZ).p;
      const q = hitQuality(s.swingT, b.p.y, b.p.z, s.playerZ, {
        ballX: b.p.x, playerX: s.playerX, speed: Math.hypot(s.auto.vx, s.auto.vz), ballDiff: bd0,
      });
      // G1: a swing started by the shot cycle is judged on its RELEASE error around the ideal release time;
      // a direct swing request (phone, collaudo, tests) keeps the contact timing of the swing itself.
      const dev = I.swBall === s.ballId ? releaseDev(I.swErr, s.difficulty, I.swHeld) : timingDev(s.swingT);
      if (!inFront && inBack) {
        // Back shot: the ball is met behind the feet (turned around). From there, with the net 14 m away, the ball
        // must go up: a firm lob, the farther behind the weaker. The player's aim cursor still steers it sideways.
        q.q *= 1 - PLAYER.backPowerLoss * Math.min(1, Math.max(0, (s.playerX - b.p.x - PLAYER.contactX) / PLAYER.backReachX));
        hitBall(s, 0, q, 'lob', { power: 1, aimX: s.swingAimX, aimY: 0.8, dev, timingAim: s.swingTimingAim, prep: s.swingPrep, behind: true });
      } else {
        hitBall(s, 0, q, s.swingShot, {
          power: s.swingPower,
          aimX: s.swingAimX,
          aimY: s.swingAimY,
          dev,
          timingAim: s.swingTimingAim,
          prep: s.swingPrep,
        });
      }
      return;
    }
    if (
      s.lastHitBy === 0 &&
      b.v.x > 0 &&
      b.p.x >= BALL_RADIUS &&
      s.ai.swingT >= sw.contactStart && s.ai.swingT <= sw.contactEnd &&
      inReach(b.p.x, b.p.y, b.p.z, s.ai.x, -PLAYER.contactX, s.ai.z)
    ) {
      // Player 1 in two-player mode is human too: same F4 aim, power and timing, from the second phone (F7).
      // G5: same four-factor quality (depth from the far plane, balance, incoming ball difficulty).
      const bd1 = incomingDifficulty(b.v, b.w, b.p.y, b.p.z - s.ai.z).p;
      // GIO-6: in two-player mode P1 moves with auto2; its real speed sets the balance (ai.vx/vz stay 0 there).
      const v2x = s.twoPlayer ? s.auto2.vx : s.ai.vx;
      const v2z = s.twoPlayer ? s.auto2.vz : s.ai.vz;
      hitBall(s, 1, hitQuality(s.ai.swingT, b.p.y, b.p.z, s.ai.z, {
        ballX: b.p.x, planeX: s.ai.x - PLAYER.contactX, speed: Math.hypot(v2x, v2z), ballDiff: bd1,
      }), s.aiShot, {
        power: s.p2Power,
        aimX: s.p2AimX,
        aimY: s.p2AimY,
        dev: s.p2ErrBall === s.ballId ? releaseDev(s.p2SwingErr, s.difficulty, false) : timingDev(s.ai.swingT),
        timingAim: s.p2TimingAim,
      });
      return;
    }
  }

  // A ball that already bounced in and is now behind a player was not returned: the last hitter wins.
  // (A ball flying past the baseline before its bounce is only out when it lands.)
  // The human gets the whole back box first (he can turn around and hit it back); the AI keeps FEED.behind.
  if (s.bounces >= 1 && (b.p.x < s.playerX - Math.max(FEED.behind, backLostX) || b.p.x > AI_X + FEED.behind)) {
    awardPoint(s, s.lastHitBy!, s.serveUnreturned ? 'ace' : 'winner');
  }
}
