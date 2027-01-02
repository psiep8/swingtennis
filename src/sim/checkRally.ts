// M7 «scambio di collaudo» (MOVIMENTO-REALE.md, Priorità e §7): fixed scripted points of the near player (autopilot
// movement, swings at the sweet moment) against the real AI, with a fixed seed. Two points:
//  - «scambio» (11 hits): baseline rally, lob with the AI running back, running drop volley, the AI sprinting forward
//    for a low ball, the final volley winner from the net;
//  - «passante» (7 hits): the same opening, then a topspin passing shot from the baseline with planted feet, past the
//    AI at the net.
// Pure TS: the same rally every time. Used by tests/m7.test.ts and by the dev address ?collaudo=1 or ?collaudo=passante
// (in the browser slow the page clock to watch it at 0.25x).
import { DT } from './ball.ts';
import { PLAYER, SERVE } from '../config.ts';
import { drainMatchEvents, newMatchState, stepMatch, type MatchState } from './match.ts';
import { inReach } from './rules.ts';
import type { HitShot, MatchInput } from './matchTypes.ts';
import type { SwingType } from '../net/protocol.ts';

export const CHECK_RALLY = { seed: 7, surface: 'hard', difficulty: 'normal', real: false } as const;
export type CheckRallyKind = 'scambio' | 'passante';
/** The scripted points of the collaudo, in order. */
export const CHECK_RALLIES: readonly CheckRallyKind[] = ['scambio', 'passante'];

type Plan = { shot: SwingType; power: number; aimX: number; aimY: number };
const LOB: Plan = { shot: 'lob', power: 0.6, aimX: 0, aimY: 0.35 }; // pallonetto (GIO-2: deeper, the AI reaches it from the baseline with the diagonal wall; GIO-4: aimY 0.35, same beats with the error ellipse)
const DEEP: Plan = { shot: 'topspin', power: 0.8, aimX: 0, aimY: 0.5 }; // scambio da fondo
const DROP: Plan = { shot: 'drop', power: 0.55, aimX: 0.5, aimY: -0.6 }; // volée smorzata in corsa (GIO-2: taken low near the net)
const WIN: Plan = { shot: 'topspin', power: 0.8, aimX: 0, aimY: 0.5 }; // volée vincente dal netto
const PASS: Plan = { shot: 'topspin', power: 0.85, aimX: 1, aimY: 0.5 }; // passante: verso il lato libero (l'IA è a z ≈ -1,3)

export type CheckRallyHit = {
  t: number; by: 0 | 1; serve: boolean; shot: HitShot; kmh: number; quality: number;
  bouncesBefore: number; // 0 = ball met in the air (volley / overhead), ≥1 = groundstroke
  px: number; pz: number; speed: number; // hitter position and speed at the hit (m/s)
  ax: number; az: number; tactic: string; // AI position and tactic at the hit
  bx: number; byY: number; bz: number; // ball position at the hit
};
export type CheckRallyTrace = { hits: CheckRallyHit[]; calls: string[]; point: { winner: 0 | 1; reason: string; t: number } | null };
export type CheckRallyBeats = {
  fondo: { ok: boolean; humanFromX: number; aiFromX: number };
  pallonetto: { ok: boolean; count: number; backpedalM: number[] };
  voléeSmorzata: { ok: boolean; speed: number; aiX: number; aiHeight: number };
  corsaAlNetto: { ok: boolean; runM: number; peakSpeed: number };
  sprintAffondo: { ok: boolean; runM: number; height: number };
  vincente: { ok: boolean; kmh: number; px: number; calls: number };
  passante: { ok: boolean; kmh: number; speed: number; px: number; aiX: number; calls: number };
};
/** The beats each scripted point must show. */
export const RALLY_BEATS: Record<CheckRallyKind, (keyof CheckRallyBeats)[]> = {
  scambio: ['fondo', 'pallonetto', 'voléeSmorzata', 'corsaAlNetto', 'sprintAffondo', 'vincente'],
  passante: ['fondo', 'passante'],
};
export type CheckRallyDriver = (s: MatchState) => MatchInput;

/** The scripted near player: one input per sim step; the point is the first point only. Both points start the same
 *  (kick serve, lob, deep topspin); «scambio» then lobs again and runs to the net, «passante» hits the deep pass. */
export function createCheckRally(kind: CheckRallyKind = 'scambio'): CheckRallyDriver {
  const pass = kind === 'passante';
  let hn = 0; // swings issued by the scripted player (serve included)
  let curBall = -1;
  let plan: Plan | null = null;
  let netRun = false;
  let netRunT = 0; // GIO-2: time the second lob was hit; the run to the net starts a little later
  let dropped = false;
  let done = false;
  return (s: MatchState): MatchInput => {
    if (done || s.phase === 'dead' || s.phase === 'over') {
      done = true;
      return { move: 0, moveX: 0, auto: true, swing: false };
    }
    const out: MatchInput = { move: 0, moveX: 0, auto: true, swing: false };
    if (s.phase === 'serve') {
      if (s.score.server === 0 && s.serveT >= SERVE.sweet - DT * 0.5) {
        out.swing = true;
        out.swingLead = 0;
        out.shot = 'topspin'; // kick serve
        out.holdMs = 400;
        out.power = 0.65; // GIO-2: a little firmer and deeper so the return sends the AI back to the baseline area
        out.swingAimX = 0;
        out.swingAimY = 0.4;
        out.swingTimingAim = true;
        hn = 1;
      }
      return out;
    }
    if ((s.phase === 'rally' || s.phase === 'serveFlight') && s.lastHitBy === 1 && s.ball.v.x < 0) {
      if (curBall !== s.ballId) {
        curBall = s.ballId;
        if (netRun && !dropped && s.playerX < -3.5) {
          plan = DROP;
          dropped = true;
        } else if (hn === 1) plan = LOB;
        else if (hn === 2) plan = DEEP;
        else if (hn === 3) plan = pass ? PASS : LOB; // «passante»: the fourth swing is the deep pass from the baseline, away from the AI
        else if (dropped || hn >= 4) plan = WIN;
        else plan = DEEP;
      }
      if (netRun) out.moveX = s.playerX < -2.6 ? 1 : s.playerX > -1.6 ? -1 : 0; // run to the net, then hold around x = -2 m
      const canHit = s.bounces >= 1 || (!s.isServe && s.bounces === 0);
      if (plan && s.swingT < 0 && canHit && inReach(s.ball.p.x, s.ball.p.y, s.ball.p.z, s.playerX, PLAYER.contactX, s.playerZ)) {
        out.swing = true;
        out.swingLead = PLAYER.swing.contactSweet;
        out.shot = plan.shot;
        out.power = plan.power;
        out.swingAimX = plan.aimX;
        out.swingAimY = plan.aimY;
        out.swingTimingAim = true;
        hn++;
        if (plan.shot === 'lob' && hn >= 3) { netRun = true; netRunT = s.t; } // after the second lob (swing 4): run to the net
        if (plan.shot === 'drop') netRun = false;
      }
    }
    // GIO-2 wall (5.5 m/s, 6 m/s^2 start): while waiting for the AI return after the serve, stay near the serve
    // side (z = +1.6 m) instead of drifting home; the return is then reachable without superhuman speed.
    if ((s.phase === 'serveFlight' || s.phase === 'rally') && s.lastHitBy === 0 && hn === 1) {
      const dz = 1.6 - s.playerZ;
      out.move = (Math.abs(dz) < 0.1 ? 0 : dz > 0 ? 1 : -1) as -1 | 0 | 1;
    }
    // GIO-2 wall: the sprint to the net starts 1.95 s after the second lob and stops around x = -2.6 m, so the drop
    // volley is met near the net while still running (speed above 5 m/s) and the AI can take it low.
    if (netRun && s.t >= netRunT + 1.95) {
      out.moveX = s.playerX < -2.8 ? 1 : s.playerX > -2.2 ? -1 : 0;
    }
    return out;
  };
}

/** Play one scripted point in a fresh match: trace, the player's top speed (m/s), beats, and whether its beats hold. */
export function runCheckRally(kind: CheckRallyKind = 'scambio'): {
  kind: CheckRallyKind; trace: CheckRallyTrace; peakSpeed: number; beats: CheckRallyBeats; ok: boolean;
} {
  const s = newMatchState(CHECK_RALLY.seed, CHECK_RALLY.difficulty, 1, CHECK_RALLY.surface, false, CHECK_RALLY.real);
  const input = createCheckRally(kind);
  const trace: CheckRallyTrace = { hits: [], calls: [], point: null };
  let peak = 0;
  for (let k = 0; k < Math.round(60 / DT) && !trace.point; k++) {
    const inp = input(s);
    const px0 = s.playerX;
    const pz0 = s.playerZ;
    const bouncesBefore = s.bounces;
    stepMatch(s, inp, DT);
    const speed = Math.hypot(s.playerX - px0, s.playerZ - pz0) / DT;
    if (speed > peak) peak = speed;
    for (const e of drainMatchEvents(s)) {
      if (e.type === 'hit') {
        trace.hits.push({
          t: s.t, by: e.by, serve: e.serve, shot: e.shot, // GIO-5: the real shot (volley, smash, ...) from the event
          kmh: e.speedKmh, quality: e.quality, bouncesBefore,
          px: s.playerX, pz: s.playerZ, speed, ax: s.ai.x, az: s.ai.z, tactic: s.ai.tactic,
          bx: s.ball.p.x, byY: s.ball.p.y, bz: s.ball.p.z,
        });
      } else if (e.type === 'call') trace.calls.push(e.kind);
      else if (e.type === 'point') trace.point = { winner: e.winner, reason: e.reason, t: s.t };
    }
  }
  const beats = beatsOf(trace, peak);
  return { kind, trace, peakSpeed: peak, beats, ok: RALLY_BEATS[kind].every((k) => beats[k].ok) };
}

/** The collaudo beats of the rally (MOVIMENTO-REALE.md, Priorità): each one is checked on the trace. */
export function beatsOf(trace: CheckRallyTrace, peakSpeed: number): CheckRallyBeats {
  const h = trace.hits;
  const nextBy = (i: number, by: 0 | 1): CheckRallyHit | null => {
    for (let j = i + 1; j < h.length; j++) if (h[j]!.by === by) return h[j]!;
    return null;
  };
  // 1. Scambio da fondo: a human groundstroke and an AI groundstroke, both from the baseline area (|x| >= 10 m).
  const humanGround = h.filter((x) => x.by === 0 && !x.serve && x.bouncesBefore >= 1 && x.px <= -10);
  const aiGround = h.filter((x) => x.by === 1 && !x.serve && x.bouncesBefore >= 1 && x.ax >= 9);
  const fondo = {
    ok: humanGround.length >= 1 && aiGround.length >= 1,
    humanFromX: humanGround.length ? Math.min(...humanGround.map((x) => x.px)) : 0,
    aiFromX: aiGround.length ? Math.max(...aiGround.map((x) => x.ax)) : 0,
  };
  // 2. Pallonetto da rincorrere all'indietro: human lob, then the AI hits it after running back >= 4.5 m.
  const backpedalM: number[] = [];
  for (let i = 0; i < h.length; i++) {
    const x = h[i]!;
    if (x.by !== 0 || x.shot !== 'lob') continue;
    const ai = nextBy(i, 1);
    if (!ai) continue;
    const back = ai.ax - x.ax;
    if (back >= 4.5 && ai.ax >= 9) backpedalM.push(back);
  }
  const pallonetto = { ok: backpedalM.length >= 2, count: backpedalM.length, backpedalM };
  // 3. Smorzata al volo in corsa: human drop met in the air (bouncesBefore 0) while running in (>= 5 m/s); the AI
  //    takes it low (<= 0.7 m) near the net within a second.
  let smorz: CheckRallyBeats['voléeSmorzata'] = { ok: false, speed: 0, aiX: 99, aiHeight: 99 };
  for (let i = 0; i < h.length; i++) {
    const x = h[i]!;
    if (x.by !== 0 || x.shot !== 'drop' || x.bouncesBefore !== 0) continue;
    const ai = nextBy(i, 1);
    if (!ai) continue;
    smorz = { ok: x.speed >= 5 && ai.ax <= 4.5 && ai.byY <= 0.7 && ai.t - x.t <= 1.2, speed: x.speed, aiX: ai.ax, aiHeight: ai.byY };
  }
  // 4. Corsa al netto: from the second lob (baseline) to the last human hit (near the net): >= 8 m forward, fast.
  const lobs = h.filter((x) => x.by === 0 && x.shot === 'lob');
  const lastHuman = [...h].reverse().find((x) => x.by === 0);
  const lob2 = lobs.length >= 2 ? lobs[lobs.length - 1]! : null;
  const runM = lob2 && lastHuman ? lastHuman.px - lob2.px : 0;
  const corsaAlNetto = { ok: runM >= 8 && peakSpeed >= 5.45, runM, peakSpeed }; // GIO-2: near the 5.5 m/s top speed
  // 5. Sprint e affondo (AI): after the second lob the AI comes forward >= 4.5 m and meets the drop low (<= 0.7 m).
  let sprint: CheckRallyBeats['sprintAffondo'] = { ok: false, runM: 0, height: 99 };
  if (lob2) {
    const iLob2 = h.indexOf(lob2);
    const aiBack = nextBy(iLob2, 1); // AI hit after running back under the lob
    const aiNext = aiBack ? nextBy(h.indexOf(aiBack), 1) : null; // AI hit near the net on the drop
    if (aiBack && aiNext) {
      const run = aiBack.ax - aiNext.ax;
      sprint = { ok: run >= 4.5 && aiNext.ax <= 4.5 && aiNext.byY <= 0.7 && aiNext.t - aiBack.t <= 2, runM: run, height: aiNext.byY };
    }
  }
  const cleanWin = trace.point?.winner === 0 && trace.point.reason === 'winner' && trace.calls.length === 0;
  // 6. Ultima corsa e vincente: the last hit is a human volley from near the net, moving in, that wins the point.
  const vincente = {
    ok: !!lastHuman && lastHuman.bouncesBefore === 0 && lastHuman.px >= -3.5 && lastHuman.speed >= 1.5 && cleanWin,
    kmh: lastHuman?.kmh ?? 0, px: lastHuman?.px ?? 0, calls: trace.calls.length,
  };
  // 7. Passante con i piedi piantati: the last hit is a human groundstroke from the baseline with planted feet
  //    (speed <= 0.5 m/s), the AI is at the net (<= 4.5 m), and the ball passes it (no AI hit after it) to win the point.
  const passante = {
    ok: !!lastHuman && lastHuman === h[h.length - 1] && lastHuman.bouncesBefore >= 1 && lastHuman.px <= -10
      && lastHuman.speed <= 0.5 && lastHuman.kmh >= 90 && lastHuman.ax <= 4.5 && cleanWin,
    kmh: lastHuman?.kmh ?? 0, speed: lastHuman?.speed ?? 99, px: lastHuman?.px ?? 0, aiX: lastHuman?.ax ?? 99,
    calls: trace.calls.length,
  };
  return { fondo, pallonetto, voléeSmorzata: smorz, corsaAlNetto, sprintAffondo: sprint, vincente, passante };
}
