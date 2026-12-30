// Whole matches vs the AI, measured from the sim alone (MOVIMENTO-REALE.md §6 and Priorità table):
// a bot plays player 0 either as a phone player (autopilot movement, swings with phone power/aim/timing-aim)
// or as a keyboard player (no autopilot, hold-release with power and aim cursor). The far player is the normal AI.
// Mode names: 'phone' | 'keyboard' plus the suffix '-real' for M6 Real mode (pro speeds and racket impact).
// M7: the soak reuses simulateMatch with light = true (no leg watcher) and reads tot.checks (finite numbers, ball
// inside sane bounds, longest live point and serve, valid point reasons).
// Logs: rally length, metres run, balls reached, speed at -0.4 s / impact / +0.4 s, real foot slip (planted feet
// tracked in world space at 60 Hz, see src/render/footSlip.ts), leg contacts from the run frames, net clearance, depth,
// spin and the shot-type breakdown.
// Pure TS sim + pure clip math; no graphics, seeded RNG, the game itself is not changed.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DT, netHeight } from '../../src/sim/ball.ts';
import { COURT, NET_SPEC, PLAYER, SERVE, SHOT, spaceOf } from '../../src/config.ts';
import { SERVE_T } from '../../src/sim/serve.ts';
import { predictArrival } from '../../src/sim/ai.ts';
import { keysRates } from '../../src/sim/autoMove.ts';
import { newMatchState, stepMatch, drainMatchEvents } from '../../src/sim/match.ts';
import { inReach, isInOpponentCourt } from '../../src/sim/rules.ts';
import { newRng, next, range, gaussian } from '../../src/sim/rng.ts';
import { createMocapDriver } from '../../src/render/mocapPlayer.ts';
import { createFootWatcher } from '../../src/render/footSlip.ts';
import { clamp, csvLine, pickHumanShot, round, share, summarize } from './stats.mjs';

const CS = PLAYER.swing.contactSweet;
const RPM = 60 / (2 * Math.PI);
const HALF = COURT.length / 2;
const RING = 512;
const SPEED_HALF = 6; // +-6 steps = +-25 ms: speed over a 50 ms window
const AFTER_STEPS = 96; // 0.4 s at 240 Hz
const MAX_MATCH_S = 60 * 30;
const ENTRY_X = PLAYER.x + PLAYER.contactX + PLAYER.reachX; // where the ball enters the racket box (keyboard timing)
const SHOT_NAMES = ['serve', 'topspin', 'slice', 'flat', 'lob', 'drop'];

const freshPoint = () => ({
  hits: 0, rallyHits: 0, humanDist: 0, aiDist: 0, aiBalls: 0, aiAnswered: 0, aiRallyBalls: 0, aiRallyAnswered: 0,
  winner: null, reason: null,
});

const emptyShotCounts = () => Object.fromEntries(SHOT_NAMES.map((n) => [n, 0]));
const POINT_REASONS = new Set(['ace', 'winner', 'out', 'net', 'doubleFault']);
const freshChecks = () => ({
  nonFinite: 0, escaped: 0, longPoints: 0, serveStuck: 0, otherReason: 0,
  maxLiveS: 0, maxServeS: 0, maxAbsX: 0, maxAbsZ: 0, maxY: 0,
});

/** G0: can the keyboard player, from where he stands and starting from rest, get to this incoming ball in time?
 *  Same prediction as the autopilot, same contact box (the player only needs the ball within reachZ of his centre)
 *  and the same footwork law as the manual keys (start rate, top speed, reaction delay). */
function reachableOnFoot(s) {
  const view = { isServe: s.isServe, server: s.score.server, serveSide: s.serveSide, bounces: s.bounces };
  const hp = predictArrival(s.ball, view, NET_SPEC, 5, s.surface, 0, PLAYER.x + PLAYER.contactX, false);
  if (!hp) return false;
  if (hp.y < PLAYER.minHeight || hp.y > PLAYER.maxHeight) return false;
  if (Math.abs(hp.z) > spaceOf(s.surface).zLimit + PLAYER.auto.offset) return false;
  const d = Math.max(0, Math.abs(hp.z - s.playerZ) - PLAYER.reachZ);
  const a = keysRates(s.surface, 1).start;
  const v = PLAYER.speed;
  const tAcc = v / a;
  const dAcc = (v * v) / (2 * a);
  const tNeed = d <= 0 ? 0 : d <= dAcc ? Math.sqrt((2 * d) / a) : tAcc + (d - dAcc) / v;
  return tNeed <= hp.t - PLAYER.auto.reaction;
}

/** Play one match: bot on player 0, AI on player 1. Returns the per-point rows, per-hit rows and match totals. */
export function simulateMatch({ mode, surface, seed, setsToWin, gait, strokes, matchIndex, real = false, difficulty = 'normal', light = false, holdMove = true }) {
  const s = newMatchState(seed, difficulty, setsToWin, surface, false, real);
  const botRng = newRng((seed ^ 0x51ed270b) >>> 0);
  const mocap = light ? null : createMocapDriver(strokes);
  const footW = light ? null : createFootWatcher({ gait, strokes }); // M2: real planted-foot slip of the displayed legs

  const points = [];
  const hits = [];
  const flights = new Map(); // ballId -> human groundstroke record in flight
  const histX = new Float64Array(RING);
  const histZ = new Float64Array(RING);
  const pending = [];
  let stepIdx = 0;
  let point = freshPoint();
  let pendingAi = false;
  let aiWasRally = false;
  let lastBounceId = s.bounceId;
  let over = false;

  // Totals of the match
  const tot = {
    steps: 0, simS: 0, incomplete: false, humanPoints: 0, aiPoints: 0,
    shots: emptyShotCounts(), shotsHuman: emptyShotCounts(), shotsAi: emptyShotCounts(),
    foot: null, checks: freshChecks(),
    clearsIn: [], clearsAll: [], depthsIn: [], spinTop: [], spinAll: [],
    // G0: human swings without contact (lisci), reachable balls and balls that came within the racket box.
    // G1: labels of the human rally hits (release timing windows of the difficulty).
    g0: {
      swings: 0, hits: 0, lisci: 0, labels: { perfect: 0, good: 0, weak: 0 },
      reachableBalls: 0, reachableMissed: 0, reachableSwung: 0, reachableLisci: 0,
      inBoxBalls: 0, inBoxMissed: 0, hooked: 0,
    },
  };

  // G0: one record per incoming AI ball: swings asked by the human bot, contacts, whether the ball was reachable
  // on foot when it left the opponent's racket, and whether it entered the player's contact box (inReach).
  const g0 = { rec: null };
  const closeG0 = (contact) => {
    const r = g0.rec;
    if (!r) return;
    g0.rec = null;
    if (contact) {
      r.hits++;
      r.inBox = true; // a contact is inside the contact box by definition
    }
    const missed = Math.max(0, r.swings - r.hits);
    tot.g0.hits += r.hits;
    if (r.swings > 0) {
      tot.g0.swings += r.swings;
      tot.g0.lisci += missed;
    }
    if (r.reachable) {
      tot.g0.reachableBalls++;
      if (r.hits === 0) tot.g0.reachableMissed++;
      if (r.swings > 0) {
        tot.g0.reachableSwung += r.swings;
        tot.g0.reachableLisci += missed;
      }
    }
    if (r.inBox) {
      tot.g0.inBoxBalls++;
      if (r.hits === 0) tot.g0.inBoxMissed++;
    }
    if (r.hooked) tot.g0.hooked++;
  };

  // Bot state for the current incoming ball
  const st = {
    ballId: -1, shot: 'topspin', ax: 0, ay: 0, e: 0, holdS: 0,
    tRel: null, released: false, predAt: -1, predZ: null,
  };
  // G1: the bot releases around the ideal release time of the sim: contactSweet before the ball crosses the racket
  // plane (the same prediction the sim uses for its own t*), with a random timing error st.e.
  const keyboardPredict = () => {
    const view = { isServe: s.isServe, server: s.score.server, serveSide: s.serveSide, bounces: s.bounces };
    const hp = predictArrival(s.ball, view, NET_SPEC, 4, s.surface, 0, PLAYER.x + PLAYER.contactX, !s.isServe);
    const ok = hp && hp.y >= PLAYER.minHeight && hp.y <= PLAYER.maxHeight;
    st.tRel = ok ? s.t + hp.t - CS : null;
    st.predZ = hp ? hp.z : null;
    st.predAt = s.t + 0.1;
  };
  const planBall = () => {
    st.ballId = s.ballId;
    st.shot = pickHumanShot(next(botRng));
    st.e = clamp(gaussian(botRng) * 0.022, -0.06, 0.06);
    const u = next(botRng);
    st.ax = u < 0.4 ? -1 : u < 0.6 ? 0 : 1;
    const v = next(botRng);
    st.ay = v < 0.4 ? -1 : v < 0.6 ? 0 : 1;
    st.holdS = range(botRng, 0.3, 0.55) * SHOT.power.chargeTime; // hold time before the release (sets the power)
    st.tRel = null;
    st.released = false;
    st.predAt = -1;
    st.predZ = null;
    if (mode === 'keyboard') keyboardPredict();
  };

  const botInput = () => {
    const sw = PLAYER.swing;
    const input = { move: 0, moveX: 0, auto: mode === 'phone', swing: false };
    if (s.phase === 'serve') {
      if (s.score.server !== 0) return input;
      if (mode === 'phone') {
        if (s.serveT >= SERVE.sweet - DT * 0.5) {
          input.swing = true;
          input.swingLead = 0;
          input.shot = 'topspin';
          input.holdMs = 400;
          input.power = 0.6;
          input.swingAimX = 0;
          input.swingAimY = 0;
          input.swingTimingAim = true;
        }
      } else if (s.serveStage === 'bounce') {
        // M5 serve: keyboard toss (E), then the serve key pressed on the sweet moment of the toss.
        input.toss = true;
      } else if (s.serveToss >= SERVE_T.swingStart - DT * 0.5) {
        input.swing = true;
        input.swingLead = 0;
        input.shot = 'topspin';
        input.holdMs = 300;
      }
      return input;
    }
    const incoming = (s.phase === 'rally' || s.phase === 'serveFlight') && s.lastHitBy === 1 && s.ball.v.x < 0;
    if (!incoming) return input;
    if (st.ballId !== s.ballId) planBall();
    const canHit = s.bounces >= 1 || (!s.isServe && s.bounces === 0);
    if (mode === 'phone') {
      // Phone swings are judged at their peak: swing when the ball is in the racket box, with a small timing error.
      if (s.swingT < 0 && canHit && inReach(s.ball.p.x, s.ball.p.y, s.ball.p.z, s.playerX, PLAYER.contactX, s.playerZ)) {
        input.swing = true;
        input.swingLead = clamp(CS + st.e, sw.contactStart, sw.contactEnd);
        input.shot = st.shot;
        input.power = st.power;
        input.swingAimX = st.aimX;
        input.swingAimY = st.aimY;
        input.swingTimingAim = true;
      }
    } else if (!st.released && s.swingT < 0) {
      // Keyboard (G1): the player runs toward the ball line with the arrow keys and lifts the key in time to stop
      // there (brake law of the surface). The shot key is pressed holdS seconds before the ideal release and is
      // released at tRel + e (random timing error): 75 % speed outside the hook, the sim's assist runs the last
      // steps inside it and there the arrows steer the aim cursor; an early release arms the command, holding
      // through makes the swing start by itself at the ideal release time.
      if (s.t >= st.predAt) keyboardPredict();
      if (st.tRel !== null) {
        const tRel = st.tRel + st.e;
        if (s.t >= tRel - 1e-9) {
          input.swing = true;
          input.swingLead = 0;
          input.shot = st.shot;
          st.released = true;
        } else if (s.t >= tRel - st.holdS - 1e-9) {
          input.hold = true;
          input.shot = st.shot;
          input.aimX = st.ax;
          input.aimY = st.ay;
        }
      }
      if (st.predZ !== null && (holdMove || (!input.hold && !input.swing))) {
        const dz = st.predZ - s.playerZ;
        const v = s.auto.vz;
        const toward = Math.sign(dz) * v > 0; // still moving toward the spot
        const stopGap = toward ? (v * v) / (2 * keysRates(s.surface, 1).brake) : 0; // brake law: lift the key in time
        if (Math.abs(dz) > 0.12 && Math.abs(dz) > stopGap + 0.05) input.move = dz > 0 ? 1 : -1;
      }
    }
    return input;
  };

  const ringPut = (k, x, z) => {
    histX[k % RING] = x;
    histZ[k % RING] = z;
  };
  const speedAt = (k) => {
    if (k - SPEED_HALF < 0 || k + SPEED_HALF > stepIdx) return null;
    const dx = histX[(k + SPEED_HALF) % RING] - histX[(k - SPEED_HALF) % RING];
    const dz = histZ[(k + SPEED_HALF) % RING] - histZ[(k - SPEED_HALF) % RING];
    return Math.hypot(dx, dz) / (2 * SPEED_HALF * DT);
  };

  let mocapFrame = false;
  const maxSteps = Math.round(MAX_MATCH_S / DT);
  let liveSteps = 0;
  let serveSteps = 0;

  while (!over && stepIdx < maxSteps) {
    const input = botInput();
    const px0 = s.playerX;
    const pz0 = s.playerZ;
    const ax0 = s.ai.x;
    const az0 = s.ai.z;
    const b0 = { x: s.ball.p.x, y: s.ball.p.y, z: s.ball.p.z };
    const playBefore = s.phase === 'serveFlight' || s.phase === 'rally';
    const serveBefore = s.phase === 'serve';
    // G0: the ball is inside the player's contact box this step; and the human asks for a rally swing.
    // G1: a swing counts when the sim starts it (input.swing for a direct swing, or by itself at the ideal
    // release time of an armed / held command), so auto swings are counted too.
    const g0Incoming = s.phase === 'rally' && s.lastHitBy === 1 && s.ball.v.x < 0;
    if (g0.rec && g0Incoming && s.bounces >= 1 && inReach(s.ball.p.x, s.ball.p.y, s.ball.p.z, s.playerX, PLAYER.contactX, s.playerZ)) {
      g0.rec.inBox = true;
    }
    if (g0.rec && g0Incoming && s.hooked) g0.rec.hooked = true;
    const g0SwingBefore = s.swingT;
    stepMatch(s, input, DT);
    stepIdx++;
    const g0Swing = g0SwingBefore < 0 && s.swingT >= 0 && g0Incoming;
    if (g0Swing) {
      if (!g0.rec) g0.rec = { swings: 0, hits: 0, inBox: false, reachable: false, hooked: false };
      g0.rec.swings++;
    }
    ringPut(stepIdx, s.playerX, s.playerZ);
    const phase = s.phase;
    const inPlay = phase === 'serveFlight' || phase === 'rally';
    const vx = (s.playerX - px0) / DT;
    const vz = (s.playerZ - pz0) / DT;
    const speed = Math.hypot(vx, vz);

    // M7 soak invariants: finite numbers, bounded live ball, live point and serve clocks.
    const ck = tot.checks;
    if (!Number.isFinite(s.t + s.ball.p.x + s.ball.p.y + s.ball.p.z + s.ball.v.x + s.ball.v.y + s.ball.v.z
      + s.ball.w.x + s.ball.w.y + s.ball.w.z + s.playerX + s.playerZ + s.ai.x + s.ai.z + s.ai.vx + s.ai.vz)) {
      ck.nonFinite++;
      break;
    }
    if (serveBefore) serveSteps++;
    if ((serveBefore && phase !== 'serve') || phase === 'over') {
      if (serveSteps * DT > ck.maxServeS) ck.maxServeS = serveSteps * DT;
      if (serveSteps * DT > 20) ck.serveStuck++; // a serve that never leaves the hand
      serveSteps = 0;
    }
    if (inPlay) {
      liveSteps++;
      const abx = Math.abs(s.ball.p.x);
      const abz = Math.abs(s.ball.p.z);
      if (abx > ck.maxAbsX) ck.maxAbsX = abx;
      if (abz > ck.maxAbsZ) ck.maxAbsZ = abz;
      if (s.ball.p.y > ck.maxY) ck.maxY = s.ball.p.y;
      if (abx > 45 || abz > 25 || s.ball.p.y > 25 || s.ball.p.y < -1) ck.escaped++;
    } else if (phase === 'serve') liveSteps = 0; // the point event is drained below, after the phase became dead: keep the count

    if (playBefore) {
      point.humanDist += Math.hypot(s.playerX - px0, s.playerZ - pz0);
      point.aiDist += Math.hypot(s.ai.x - ax0, s.ai.z - az0);
    }

    // Net crossing of the ball during this step.
    if (b0.x < 0 !== s.ball.p.x < 0 || (b0.x === 0 && s.ball.p.x !== 0)) {
      const f = b0.x === s.ball.p.x ? 0 : -b0.x / (s.ball.p.x - b0.x);
      const yc = b0.y + (s.ball.p.y - b0.y) * f;
      const zc = b0.z + (s.ball.p.z - b0.z) * f;
      const rec = flights.get(s.ballId);
      if (rec && rec.netClear === null) rec.netClear = yc - netHeight(zc, NET_SPEC);
    }
    if (s.bounceId !== lastBounceId) {
      lastBounceId = s.bounceId;
      const rec = flights.get(s.ballId);
      if (rec && rec.bounceX === null && s.lastHitBy === 0 && s.bounces === 1) {
        rec.bounceX = s.bounceX;
        rec.bounceZ = s.bounceZ;
        rec.inCourt = isInOpponentCourt(0, s.bounceX, s.bounceZ);
      }
    }

    // 60 Hz sampling: mocap stroke state (legs keep running on stroke frames), run gait for leg contacts.
    if (!light && stepIdx % 4 === 0) {
      const mr = mocap.update({
        t: s.t, x: s.playerX, z: s.playerZ, facing: 1, backhand: 2,
        swingT: s.swingT, serveT: s.phase === 'serve' && s.score.server === 0 ? s.serveT : -1,
        incoming: inPlay && s.lastHitBy === 1 && s.ball.v.x < 0, stroke: s.swingStroke, ball: s.ball.p,
      });
      mocapFrame = mr.frame !== null;
      // M2: the feet actually displayed at this sample -> planted-foot slip in world space (src/render/footSlip.ts)
      footW.update({
        t: s.t, x: s.playerX, z: s.playerZ, vx, vz, dt: 4 * DT, play: inPlay,
        swingT: s.swingT, serveT: s.phase === 'serve' && s.score.server === 0 ? s.serveT : -1, stroke: s.swingStroke,
        ballY: s.ball.p.y, ballZ: s.ball.p.z - s.playerZ, ballRelX: s.ball.p.x - s.playerX, prep: mr.prep === true, incoming: inPlay && s.lastHitBy === 1 && s.ball.v.x < 0,
        slide: s.auto.slideT > 0, slideDir: Math.sign(s.auto.slideV0) || (s.auto.vz >= 0 ? 1 : -1), surface: s.surface,
        frame: mr.frame,
      });
    }

    const events = drainMatchEvents(s);
    for (const e of events) {
      if (e.type === 'hit') {
        const shot = e.serve ? 'serve' : e.by === 0 ? s.swingShot : s.aiShot;
        tot.shots[shot] = (tot.shots[shot] ?? 0) + 1;
        point.hits++;
        if (!e.serve) point.rallyHits++;
        if (e.by === 0) {
          if (!e.serve) {
            closeG0(true);
            tot.g0.labels[e.label] = (tot.g0.labels[e.label] ?? 0) + 1;
          }
          tot.shotsHuman[shot] = (tot.shotsHuman[shot] ?? 0) + 1;
          if (pendingAi) {
            point.aiAnswered++;
            if (aiWasRally) point.aiRallyAnswered++;
            pendingAi = false;
          }
          if (!e.serve) {
            const rec = {
              match: matchIndex, mode, surface, shot: s.swingShot, quality: round(e.quality, 3),
              vBefore: null, vImpact: null, vAfter: null, spinRpm: -s.ball.w.z * RPM,
              netClear: null, bounceX: null, bounceZ: null, inCourt: null,
              impactStep: stepIdx,
            };
            hits.push(rec);
            flights.set(s.ballId, rec);
            pending.push({ at: stepIdx + SPEED_HALF, kind: 'impact', rec });
            pending.push({ at: stepIdx + AFTER_STEPS + SPEED_HALF, kind: 'after', rec });
          }
        } else {
          closeG0(false);
          g0.rec = { swings: 0, hits: 0, inBox: false, reachable: reachableOnFoot(s), hooked: false };
          tot.shotsAi[shot] = (tot.shotsAi[shot] ?? 0) + 1;
          point.aiBalls++;
          pendingAi = true;
          aiWasRally = !e.serve;
          if (!e.serve) point.aiRallyBalls++;
        }
      } else if (e.type === 'point') {
        closeG0(false);
        point.winner = e.winner;
        point.reason = e.reason;
        if (!POINT_REASONS.has(e.reason)) ck.otherReason++;
        if (liveSteps * DT > ck.maxLiveS) ck.maxLiveS = liveSteps * DT;
        if (liveSteps * DT > 120) ck.longPoints++; // over two minutes of live ball in one point
        liveSteps = 0;
        if (e.winner === 0) tot.humanPoints++;
        else tot.aiPoints++;
        points.push(point);
        point = freshPoint();
        pendingAi = false;
        flights.clear();
      } else if (e.type === 'match') {
        closeG0(false);
        over = true;
      }
    }

    while (pending.length > 0 && pending[0].at <= stepIdx) {
      const p = pending.shift();
      if (p.kind === 'impact') {
        p.rec.vBefore = speedAt(p.rec.impactStep - AFTER_STEPS);
        p.rec.vImpact = speedAt(p.rec.impactStep);
      } else {
        p.rec.vAfter = speedAt(p.rec.impactStep + AFTER_STEPS);
      }
    }
  }

  closeG0(false);
  tot.steps = stepIdx;
  tot.simS = stepIdx * DT;
  tot.incomplete = !over;
  if (serveSteps * DT > tot.checks.maxServeS) tot.checks.maxServeS = serveSteps * DT;
  if (serveSteps * DT > 20) tot.checks.serveStuck++;
  // Hits too close to the end of the match: the player is standing still after the point is called.
  for (const p of pending) {
    if (p.kind === 'impact') {
      p.rec.vBefore ??= 0;
      p.rec.vImpact ??= 0;
    } else p.rec.vAfter ??= 0;
  }
  for (const h of hits) {
    if (h.vAfter === null) h.vAfter = 0;
    if (h.inCourt && h.netClear !== null) tot.clearsIn.push(h.netClear);
    if (h.netClear !== null) tot.clearsAll.push(h.netClear);
    if (h.inCourt) tot.depthsIn.push(h.bounceX);
    tot.spinAll.push(h.spinRpm);
    if (h.shot === 'topspin') tot.spinTop.push(h.spinRpm);
  }
  tot.foot = footW ? footW.tot : null;
  return { points, hits, tot, surface, mode, seed };
}

/** G0 bench: the keyboard bot alone (same bot, seeds and surfaces as runMatches) with the lisci counters. Light sim
 *  (no mocap, no leg watcher): only the sim numbers. */
export function runLisci({ matchesPerMode, seed = 1, surfaces = ['hard', 'clay', 'grass', 'indoor'], difficulty = 'normal', setsToWin = 1, holdMove = true }) {
  const g = {
    difficulty, matches: matchesPerMode, complete: 0, points: 0, swings: 0, hits: 0, lisci: 0,
    labels: { perfect: 0, good: 0, weak: 0 },
    reachableBalls: 0, reachableMissed: 0, reachableSwung: 0, reachableLisci: 0, reachableHooked: 0,
    inBoxBalls: 0, inBoxMissed: 0, aiBalls: 0, reached: 0, holdMove, perMatch: [],
  };
  for (let i = 0; i < matchesPerMode; i++) {
    const surface = surfaces[i % surfaces.length];
    const mSeed = ((seed * 100003 + 500000 + i * 101 + 3) >>> 0) || 1;
    const res = simulateMatch({ mode: 'keyboard', surface, seed: mSeed, setsToWin, gait: null, strokes: null, matchIndex: i, real: false, difficulty, light: true, holdMove });
    const t = res.tot;
    g.points += res.points.length;
    g.swings += t.g0.swings; g.hits += t.g0.hits; g.lisci += t.g0.lisci;
    g.reachableBalls += t.g0.reachableBalls; g.reachableMissed += t.g0.reachableMissed;
    g.reachableSwung += t.g0.reachableSwung; g.reachableLisci += t.g0.reachableLisci;
    g.inBoxBalls += t.g0.inBoxBalls; g.inBoxMissed += t.g0.inBoxMissed;
    for (const k of ['perfect', 'good', 'weak']) g.labels[k] += t.g0.labels[k];
    g.reachableHooked += t.g0.hooked;
    g.aiBalls += res.points.reduce((a, p) => a + p.aiBalls, 0);
    g.reached += res.points.reduce((a, p) => a + p.aiAnswered, 0);
    if (!t.incomplete) g.complete++;
    g.perMatch.push({ i, surface, swings: t.g0.swings, lisci: t.g0.lisci, reachableBalls: t.g0.reachableBalls, reachableMissed: t.g0.reachableMissed });
  }
  return {
    ...g, lisciPct: share(g.lisci, g.swings), reachedPct: share(g.reached, g.aiBalls),
    reachableMissedPct: share(g.reachableMissed, g.reachableBalls),
    reachableLisciPct: share(g.reachableLisci, g.reachableSwung), inBoxMissedPct: share(g.inBoxMissed, g.inBoxBalls),
  };
}

/** Run `matchesPerMode` matches of each mode (spread over the surfaces) and summarize everything. */
export function runMatches({ modes, matchesPerMode, surfaces, outDir, seed = 1, gait, strokes, setsToWin = 1, difficulty = 'normal', log = () => {} }) {
  const pointLines = [[
    'match', 'mode', 'surface', 'point', 'winner', 'reason', 'hits_total', 'rally_hits', 'human_dist_m', 'ai_dist_m',
    'ai_balls', 'ai_answered', 'ai_rally_balls', 'ai_rally_answered',
  ].join(',')];
  const hitLines = [[
    'match', 'mode', 'surface', 'shot', 'quality', 'v_before_mps', 'v_impact_mps', 'v_after_mps', 'topspin_rpm',
    'net_clear_m', 'bounce_x', 'bounce_z', 'in_court',
  ].join(',')];
  const summary = { matchesPerMode, seed, modes: {} };
  let matchNo = 0;

  for (const modeName of modes) {
    const real = modeName.endsWith('-real');
    const mode = real ? modeName.slice(0, -5) : modeName;
    const t0 = Date.now();
    const runs = [];
    for (let i = 0; i < matchesPerMode; i++) {
      const surface = surfaces[i % surfaces.length];
      const mSeed = ((seed * 100003 + (mode === 'keyboard' ? 500000 : 0) + i * 101 + 3) >>> 0) || 1;
      const res = simulateMatch({ mode, surface, seed: mSeed, setsToWin, gait, strokes, matchIndex: matchNo, real, difficulty });
      runs.push(res);
      res.points.forEach((p, pi) => {
        pointLines.push(csvLine([
          matchNo, modeName, surface, pi, p.winner, p.reason, p.hits, p.rallyHits, p.humanDist, p.aiDist,
          p.aiBalls, p.aiAnswered, p.aiRallyBalls, p.aiRallyAnswered,
        ]));
      });
      for (const h of res.hits) {
        hitLines.push(csvLine([
          matchNo, modeName, surface, h.shot, h.quality, h.vBefore, h.vImpact, h.vAfter, h.spinRpm, h.netClear, h.bounceX, h.bounceZ,
          h.inCourt === null ? '' : h.inCourt ? 1 : 0,
        ]));
      }
      matchNo++;
      if (matchesPerMode <= 4 || (i + 1) % 10 === 0 || i + 1 === matchesPerMode) {
        log(`  ${modeName}: partita ${i + 1}/${matchesPerMode} (${surface}) — ${(res.tot.simS).toFixed(0)} s simulate, ${res.points.length} punti`);
      }
    }

    const allPoints = runs.flatMap((r) => r.points);
    const allHits = runs.flatMap((r) => r.hits);
    const sum = (f) => runs.reduce((a, r) => a + f(r.tot), 0);
    const wide = allHits.filter((h) => h.vBefore !== null && h.vBefore >= 3.0);
    const aiBalls = allPoints.reduce((a, p) => a + p.aiBalls, 0);
    const aiAnswered = allPoints.reduce((a, p) => a + p.aiAnswered, 0);
    const aiRallyBalls = allPoints.reduce((a, p) => a + p.aiRallyBalls, 0);
    const aiRallyAnswered = allPoints.reduce((a, p) => a + p.aiRallyAnswered, 0);
    const foot = {
      runM: sum((t) => t.foot.runM), slipM: sum((t) => t.foot.slipM), stances: sum((t) => t.foot.stances),
      stanceSlipSum: sum((t) => t.foot.stanceSlipSum), stepsOver1cm: sum((t) => t.foot.stepsOver1cm),
      downSamples: sum((t) => t.foot.downSamples), slipSamples: sum((t) => t.foot.slipSamples),
      stanceSlipMax: Math.max(...runs.map((r) => r.tot.foot.stanceSlipMax)),
    };
    const runM = foot.runM;
    const slipM = foot.slipM;
    const reasons = {};
    for (const p of allPoints) reasons[p.reason] = (reasons[p.reason] ?? 0) + 1;
    const shots = emptyShotCounts();
    const shotsHuman = emptyShotCounts();
    const shotsAi = emptyShotCounts();
    for (const r of runs) {
      for (const n of SHOT_NAMES) {
        shots[n] += r.tot.shots[n];
        shotsHuman[n] += r.tot.shotsHuman[n];
        shotsAi[n] += r.tot.shotsAi[n];
      }
    }
    const shotTotal = SHOT_NAMES.reduce((a, n) => a + shots[n], 0);
    const shotTable = (counts, total) =>
      Object.fromEntries(SHOT_NAMES.map((n) => [n, { n: counts[n], pct: share(counts[n], total) }]));
    const clearsIn = runs.flatMap((r) => r.tot.clearsIn);
    const clearsAll = runs.flatMap((r) => r.tot.clearsAll);
    const depthsIn = runs.flatMap((r) => r.tot.depthsIn);
    const spinTop = runs.flatMap((r) => r.tot.spinTop);
    const spinAll = runs.flatMap((r) => r.tot.spinAll);
    const inHits = allHits.filter((h) => h.inCourt === true);
    const minShin = Math.min(...runs.map((r) => r.tot.foot.minShin));
    const minFoot = Math.min(...runs.map((r) => r.tot.foot.minFoot));
    const legSamples = sum((t) => t.foot.legSamples);
    const contactEvents = sum((t) => t.foot.legContacts);
    const crossEvents = sum((t) => t.foot.legCrosses);

    // Per-surface slice of the same numbers (pooled summary above mixes all surfaces).
    const bySurface = {};
    for (const surface of surfaces) {
      const rs = runs.filter((r) => r.surface === surface);
      if (rs.length === 0) continue;
      const pts = rs.flatMap((r) => r.points);
      const hs = rs.flatMap((r) => r.hits);
      const w = hs.filter((h) => h.vBefore !== null && h.vBefore >= 3.0);
      bySurface[surface] = {
        matches: rs.length,
        points: pts.length,
        rallyShots: summarize(pts.map((p) => p.rallyHits), 2),
        humanDistMPerPoint: summarize(pts.map((p) => p.humanDist)),
        reachedPct: share(pts.reduce((a, p) => a + p.aiAnswered, 0), pts.reduce((a, p) => a + p.aiBalls, 0)),
        vImpactWideMps: summarize(w.map((h) => h.vImpact)),
        footSlipCmPerMetre: rs.reduce((a, r) => a + r.tot.foot.runM, 0) > 0
          ? round((rs.reduce((a, r) => a + r.tot.foot.slipM, 0) / rs.reduce((a, r) => a + r.tot.foot.runM, 0)) * 100, 2)
          : 0,
        footSlipM: round(rs.reduce((a, r) => a + r.tot.foot.slipM, 0), 2),
        runM: round(rs.reduce((a, r) => a + r.tot.foot.runM, 0), 1),
        stances: rs.reduce((a, r) => a + r.tot.foot.stances, 0),
        stanceSlipMeanCm: rs.reduce((a, r) => a + r.tot.foot.stances, 0) > 0
          ? round((rs.reduce((a, r) => a + r.tot.foot.stanceSlipSum, 0) / rs.reduce((a, r) => a + r.tot.foot.stances, 0)) * 100, 2)
          : 0,
        incomplete: rs.filter((r) => r.tot.incomplete).length,
      };
    }

    // M7 soak invariants summed over the runs of this mode.
    const checks = {
      nonFinite: sum((t) => t.checks.nonFinite), escaped: sum((t) => t.checks.escaped),
      longPoints: sum((t) => t.checks.longPoints), serveStuck: sum((t) => t.checks.serveStuck), otherReason: sum((t) => t.checks.otherReason),
      maxLiveS: round(Math.max(0, ...runs.map((r) => r.tot.checks.maxLiveS)), 2),
      maxServeS: round(Math.max(0, ...runs.map((r) => r.tot.checks.maxServeS)), 2),
      maxAbsX: round(Math.max(0, ...runs.map((r) => r.tot.checks.maxAbsX)), 2),
      maxAbsZ: round(Math.max(0, ...runs.map((r) => r.tot.checks.maxAbsZ)), 2),
      maxY: round(Math.max(0, ...runs.map((r) => r.tot.checks.maxY)), 2),
    };
    // G0: lisci of the human bot, reachable balls and balls within racket reach (see simulateMatch).
    const g0sum = (f) => sum((t) => f(t.g0));
    const g0sw = g0sum((g) => g.swings);
    const g0reach = g0sum((g) => g.reachableBalls);
    const g0reachSw = g0sum((g) => g.reachableSwung);
    const g0in = g0sum((g) => g.inBoxBalls);
    const lisci = {
      swings: g0sw, hits: g0sum((g) => g.hits), lisci: g0sum((g) => g.lisci), lisciPct: share(g0sum((g) => g.lisci), g0sw),
      reachableBalls: g0reach, reachableMissed: g0sum((g) => g.reachableMissed), reachableMissedPct: share(g0sum((g) => g.reachableMissed), g0reach),
      reachableSwung: g0reachSw, reachableLisci: g0sum((g) => g.reachableLisci), reachableLisciPct: share(g0sum((g) => g.reachableLisci), g0reachSw),
      inBoxBalls: g0in, inBoxMissed: g0sum((g) => g.inBoxMissed), inBoxMissedPct: share(g0sum((g) => g.inBoxMissed), g0in),
    };
    summary.modes[modeName] = {
      mode: modeName, real, difficulty, matches: matchesPerMode, matchesComplete: runs.filter((r) => !r.tot.incomplete).length,
      setsToWin, elapsedS: round((Date.now() - t0) / 1000, 1), checks, lisci,
      points: allPoints.length,
      pointsWonPct: share(allPoints.filter((p) => p.winner === 0).length, allPoints.length),
      pointReasons: reasons,
      rallyHitsExclServe: summarize(allPoints.map((p) => p.rallyHits)),
      hitsInclServe: summarize(allPoints.map((p) => p.hits)),
      humanDistMPerPoint: summarize(allPoints.map((p) => p.humanDist)),
      aiDistMPerPoint: summarize(allPoints.map((p) => p.aiDist)),
      reachedPct: share(aiAnswered, aiBalls),
      reachedRallyPct: share(aiRallyAnswered, aiRallyBalls),
      aiBalls, aiAnswered, aiRallyBalls, aiRallyAnswered,
      groundstrokes: {
        n: allHits.length,
        quality: summarize(allHits.map((h) => h.quality), 3),
        vBeforeMps: summarize(allHits.map((h) => h.vBefore)),
        vImpactMps: summarize(allHits.map((h) => h.vImpact)),
        vAfterMps: summarize(allHits.map((h) => h.vAfter)),
        wideN: wide.length, widePct: share(wide.length, allHits.length),
        vImpactWideMps: summarize(wide.map((h) => h.vImpact)),
        vBeforeWideMps: summarize(wide.map((h) => h.vBefore)),
        vAfterWideMps: summarize(wide.map((h) => h.vAfter)),
      },
      footSlip: {
        // M2 real measure (src/render/footSlip.ts): planted feet tracked in world space at 60 Hz
        runM: round(runM, 1), slipM: round(slipM, 3),
        slipCmPerMetre: runM > 0 ? round((slipM / runM) * 100, 2) : 0,
        plantedStances: foot.stances,
        stanceSlipMeanCm: foot.stances > 0 ? round((foot.stanceSlipSum / foot.stances) * 100, 2) : 0,
        stanceSlipMaxCm: round(foot.stanceSlipMax * 100, 1),
        stepsOver1cm: foot.stepsOver1cm,
        stepsOver1cmPct: share(foot.stepsOver1cm, foot.stances),
        plantedSamples: foot.downSamples,
        plantedMovingPct: share(foot.slipSamples, foot.downSamples),
      },
      legs: {
        samples60Hz: legSamples, contactEvents, crossEvents,
        contactsPer100m: runM > 0 ? round((100 * contactEvents) / runM, 2) : 0,
        crossedPer100m: runM > 0 ? round((100 * crossEvents) / runM, 2) : 0,
        minShinCm: Number.isFinite(minShin) ? round(minShin * 100, 1) : null,
        minFootCm: Number.isFinite(minFoot) ? round(minFoot * 100, 1) : null,
      },
      netClearInM: summarize(clearsIn),
      netClearAllM: summarize(clearsAll),
      depth: { inShots: depthsIn.length, nearBaselinePct: share(depthsIn.filter((x) => x >= HALF - 3).length, depthsIn.length), bounceXM: summarize(depthsIn) },
      spin: {
        topspinShotsRpm: summarize(spinTop),
        allRallyRpm: summarize(spinAll),
        inHitsRpm: summarize(inHits.map((h) => h.spinRpm)),
      },
      shots: { total: shotTotal, byType: shotTable(shots, shotTotal) },
      shotsHuman: shotTable(shotsHuman, SHOT_NAMES.reduce((a, n) => a + shotsHuman[n], 0)),
      shotsAi: shotTable(shotsAi, SHOT_NAMES.reduce((a, n) => a + shotsAi[n], 0)),
      bySurface,
    };
    log(`  ${modeName}: ${matchesPerMode} partite, ${allPoints.length} punti in ${((Date.now() - t0) / 1000).toFixed(0)} s — raggiunte ${summary.modes[modeName].reachedPct}% — colpi larghi ${wide.length} (${summary.modes[modeName].groundstrokes.widePct}%)`);
  }

  writeFileSync(join(outDir, 'matches-points.csv'), pointLines.join('\n') + '\n');
  writeFileSync(join(outDir, 'matches-hits.csv'), hitLines.join('\n') + '\n');
  return summary;
}
