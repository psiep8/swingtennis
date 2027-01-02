// Shots of a match: event helper, solved launch, serve and racket contact. Pure TS, no DOM.
import type { Vec3 } from './ball.ts';
import { AI, COURT, PLAYER, REAL, SERVE, SHOT, SHOT_TABLE, SPEED, type ShotKind } from '../config.ts';
import { incomingDifficulty } from './ballDifficulty.ts';
import { aimEllipse, aimSigma } from './aimError.ts';
import { racketImpact } from './impact.ts';
import { ballWindFn } from './wind.ts';
import type { SwingType } from '../net/protocol.ts';
import { gaussian, range } from './rng.ts';
import { solveShot } from './shot.ts';
import { drainSwing, errorMul } from './stamina.ts';
import { dirOf, serveGeometry, type Quality } from './rules.ts';
import { serveAimTarget, type ServeType } from './serve.ts';
import { contactShot } from './shotKind.ts';
import { AI_X, planAiShot, tuningOf } from './ai.ts';
import type { AutoMoveView } from './autoMove.ts';
import type { ContactFeel, HitLabel, HitTiming, MatchEvent, MatchState } from './matchTypes.ts';
import type { Player } from './scoring.ts';

export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export const cloneBall = (b: MatchState['ball']): MatchState['ball'] => ({ p: { ...b.p }, v: { ...b.v }, w: { ...b.w } });

export function emit(s: MatchState, e: MatchEvent): void {
  s.events.push(e);
  s.eventSeq++;
}

export const labelOf = (q: number): HitLabel => (q >= SHOT.perfectAt ? 'perfect' : q >= SHOT.goodAt ? 'good' : 'weak');

/**
 * F4: where the shot is aimed on the ground, from the aim cursor (striker space).
 * x = metres from the net toward the far court; z = metres to the striker's right.
 * The shot type keeps its character (a drop stays short, a lob deep): aimY moves around its natural depth.
 */
export function aimTarget(aimX: number, aimY: number, shot: ShotKind = 'topspin'): { x: number; z: number } {
  const kind = SHOT_TABLE[shot];
  const natural = (kind.depthMin + kind.depthMax) / 2;
  const A = SHOT.aim;
  return {
    x: clamp(natural + clamp(aimY, -1, 1) * A.depthRange, A.depthMin, A.depthMax),
    z: clamp(aimX, -1, 1) * A.sideRange,
  };
}

/** F4: data of a human swing (keyboard hold-release; phone power/aim from F7). dev = signed timing error -1..1. */
export type HumanShot = {
  power: number; // 0..1
  aimX: number; // -1..1 left/right (+ = the striker's right); phone: gesture direction offset (SHOT.aim.dirAim)
  aimY: number; // -1..1 short/deep
  dev: number; // signed timing error: -1 earliest contact, 0 sweet, +1 latest
  /** F7: phone swing — contact timing aims the shot (early = left, late = right, sweet = centre). */
  timingAim?: boolean;
  /** G5: incoming ball difficulty (0..1) and preparation share (0 = instant tap, 1 = full charge); default neutral. */
  ballDiff?: number;
  prep?: number;
  /** GIO-5: recovery shot behind the feet (ball already passed the player): the shot becomes a tweener, only here. */
  behind?: boolean;
};

const DEFAULT_HUMAN: HumanShot = { power: SHOT.aim.basePower, aimX: 0, aimY: 0, dev: 0 };

// GIO-4: the error formula lives in aimError.ts (aimSigma + aimEllipse); re-exported here for its callers.
export { aimSigma };

/** View of the current ball for the predictions (predictArrival / hitSpot): `incoming` = ball flying toward player 0. */
export function ballView(s: MatchState, incoming: boolean): AutoMoveView {
  return {
    ball: s.ball, ballId: s.ballId, incoming, isServe: s.isServe, server: s.score.server,
    serveSide: s.serveSide, bounces: s.bounces, surface: s.surface, wind: ballWindFn(s.wind), windT: s.t,
  };
}

/** Racket impact of a human shot in Real mode (null in Arcade). */
function humanImpact(s: MatchState, by: Player, q: Quality, shot: ShotKind, power: number): ReturnType<typeof racketImpact> | null {
  if (!s.real) return null;
  const dir = dirOf(by);
  return racketImpact({
    shot, power, qHeight: q.qHeight, qLateral: q.qLateral, vIn: s.ball.v, wIn: s.ball.w, normal: { x: dir, y: 0.3, z: 0 },
  });
}

/** G2: the same error sigma a human shot would get now (racket impact of the Real mode included). */
export function humanAimError(s: MatchState, by: Player, q: Quality, hs: HumanShot, shot: ShotKind = 'topspin'): number {
  const imp = humanImpact(s, by, q, shot, by === 0 || s.twoPlayer ? clamp(hs.power, 0, 1) : 0.6);
  return aimSigma(s, by, q, hs.power, hs.dev, imp?.errMul ?? 1, { ballDiff: hs.ballDiff, prep: hs.prep });
}

/** Sideways pull of a timing miss: nothing when perfect, growing to the full SHOT.timing.sideShift at ±1. */
function sideFactor(t: number): number {
  const T = SHOT.timing;
  if (t <= T.perfectDev) return 0;
  if (t <= T.labelDev) return 0.35 * ((t - T.perfectDev) / (T.labelDev - T.perfectDev));
  return 0.35 + 0.65 * ((t - T.labelDev) / (1 - T.labelDev));
}

/**
 * Launch the ball with the shot solver; retries slightly faster if the solver misses. vyMul scales the launch angle.
 * A Real serve (minClear) never retries: its speed is the declared one, or the serve would exceed it.
 */
function launch(
  s: MatchState, contact: Vec3, target: { x: number; z: number }, speed: number, spin: Vec3,
  high = false, vyMul = 1, minClear?: number,
): boolean {
  const wind = ballWindFn(s.wind);
  let v = solveShot({ contact, target, speed, spin, surface: s.surface, high, minClear, wind, t0: s.t });
  for (let i = 0; !v && i < 3 && minClear === undefined; i++) {
    speed *= 1.12;
    v = solveShot({ contact, target, speed, spin, surface: s.surface, high, wind, t0: s.t });
  }
  if (!v) return false;
  if (vyMul !== 1) v = { x: v.x, y: v.y * vyMul, z: v.z };
  s.ball = { p: { ...contact }, v, w: { ...spin } };
  s.prev = cloneBall(s.ball);
  return true;
}

/**
 * M5: launch the serve. qTime (0..1) is the precision: it sets speed, spin and landing error around the target.
 * type chooses the serve physics (flat, slice, kick). The target comes from the aim cursor (aimX / aimY) inside the
 * diagonal service box, unless `opts.target` is given (AI) or `opts.contact` (the ball position at the toss contact).
 */
export function launchServe(
  s: MatchState,
  qTime: number,
  type: ServeType = 'flat',
  opts: { contact?: Vec3; aimX?: number; aimY?: number; target?: { x: number; z: number } } = {},
): boolean {
  const server = s.score.server;
  const dir = dirOf(server);
  const geo = serveGeometry(server, s.serveSide);
  const second = s.serveNumber === 2;
  const q = clamp(qTime, 0, 1);
  const err = (1 - q) * (second ? 1 - SERVE.secondSafety : 1);
  const aim =
    opts.target ?? serveAimTarget(opts.aimX ?? s.aimX, opts.aimY ?? s.aimY, geo.boxZSign, dir, s.real ? REAL.box : SERVE.box);
  // Landing delta grows as the precision falls: asked point + gaussian error (small base scatter + (1 - q) * error).
  const depth = aim.x * dir + gaussian(s.rng) * (SERVE.baseErrorX + SERVE.errorX * err);
  const z = aim.z + gaussian(s.rng) * (SERVE.baseErrorZ + SERVE.errorZ * err);
  const target = { x: dir * clamp(depth, 0.5, 9.5), z: clamp(z, -6.4, 6.4) };
  const k = SERVE.types[type];
  // M6: Real mode uses the §5.3 pro speeds and spin (187 km/h flat, 167 slice, 146 kick) instead of the arcade ones.
  const rk = s.real ? REAL.serve[type] : null;
  const speed = rk
    ? rk.speed * (0.9 + 0.1 * q) * (second ? REAL.secondServeSpeed : 1)
    : (k.speedMin + (k.speedMax - k.speedMin) * q) * (second ? 0.92 : 1);
  // Slice: side spin that bends the ball toward the served box. Kick: heavy topspin (high bounce). Flat: little spin.
  const sideSign = -geo.boxZSign * dir;
  const spinY = rk ? rk.spinY : k.spinY;
  const spinZ = rk ? rk.spinZ : k.spinZ;
  const spin = {
    x: 0,
    y: type === 'slice' ? sideSign * spinY : sideSign * range(s.rng, -spinY, spinY),
    z: -dir * spinZ,
  };
  const contact = opts.contact ?? { x: (server === 0 ? PLAYER.x : AI_X) + dir * 0.3, y: SERVE.hitHeight, z: geo.serverZ };
  // M6 fix: a Real serve must pass clean above the tape by REAL.serveClear (minClear) and never retries faster.
  if (!launch(s, { ...contact }, target, speed, spin, false, 1, rk ? REAL.serveClear : undefined)) return false;
  s.serveType = type;
  s.bounces = 0;
  s.isServe = true;
  s.serveUnreturned = false;
  s.cord = false;
  s.lastHitBy = server;
  s.phase = 'serveFlight';
  s.ballId++;
  s.lastSpeedKmh = Math.round(Math.hypot(s.ball.v.x, s.ball.v.z) * 3.6);
  emit(s, { type: 'hit', by: server, quality: q, label: labelOf(q), speedKmh: s.lastSpeedKmh, serve: true, shot: 'serve' });
  return true;
}

/**
 * A racket meets the ball and launches it with the shot solver.
 * AI (one-player): its plan with difficulty error. Humans (player 0, or player 1 in two-player mode) use F4:
 * the target comes from the aim (not chance), the error from difficulty, timing, power and discomfort, and a very
 * wrong timing also changes the launch angle (early → lower, net risk; late → higher, out risk).
 */
export function hitBall(s: MatchState, by: Player, q: Quality, shot: SwingType = 'topspin', human?: HumanShot): void {
  const b = s.ball;
  const dir = dirOf(by);
  // GIO-5: the real shot at contact: volley in the air, smash overhead (same decision as the stroke at swing
  // start), tweener behind, or the chosen shot.
  const kindShot: ShotKind = contactShot({
    behind: human?.behind === true,
    smash: (by === 0 ? s.swingStroke : s.aiStroke) === 'smash',
    bounces: s.bounces,
    shot,
  });
  const kind = SHOT_TABLE[kindShot];
  // M6: in Real mode the racket impact (§5.4) sets the pace, the spin and the extra error of an off-centre hit.
  const imp = humanImpact(s, by, q, kindShot, by === 0 || s.twoPlayer ? (human?.power ?? SHOT.aim.basePower) : 0.6);
  // G5: difficulty of the incoming ball at contact (same for the human and the AI).
  const bd = incomingDifficulty(b.v, b.w, b.p.y, b.p.z - (by === 0 ? s.playerZ : s.ai.z)).p;
  const inSpeed = Math.hypot(b.v.x, b.v.z);
  let depth: number;
  let z: number;
  let speedMul = 1;
  let vyMul = 1;
  let powerUsed: number = SPEED.aiPower; // power factor of the new Arcade speed model (human: the swing power)
  let label: HitLabel;
  let timing: HitTiming | undefined;
  if (by === 1 && !s.twoPlayer) {
    const err = 1 - q.q;
    const cfg = tuningOf(s.difficulty);
    const base = planAiShot(cfg, s.rng, b.p.z, { humanAtNet: s.playerX > AI.net.humanNetX, playerZ: s.playerZ, shot });
    // F8: a tired AI misses more; M6: off-centre adds error; G5: a hard incoming ball adds error (same formula).
    const tired = errorMul(s.stamina[1]) * (imp?.errMul ?? 1) * (1 + SHOT.aim.ballHard * bd);
    depth = clamp(base.x * dir + gaussian(s.rng) * SHOT.errorX * err * cfg.aimErrorScale * tired, 0.8, COURT.length / 2 + 3.2);
    z = clamp(base.z + gaussian(s.rng) * SHOT.errorZ * err * cfg.aimErrorScale * tired, -SHOT.aimMaxZ - 0.8, SHOT.aimMaxZ + 0.8);
    label = labelOf(q.q);
  } else {
    const hs = human ?? DEFAULT_HUMAN;
    const T = SHOT.timing;
    const dev = clamp(hs.dev, -1, 1);
    const t = Math.abs(dev); // tempismo: 0 perfect .. 1 worst
    const power = clamp(hs.power, 0, 1); // potenza
    // F7: phone swings aim with the timing (MD: early = cross-court/left, right time = centre, late = down-the-line/right,
    // from the striker's view); the calibrated gesture direction in aimX adds at most 30%. Keyboard keeps its cursor.
    const aimX = clamp(hs.aimX + (hs.timingAim ? dev * SHOT.aim.timingAim : 0), -1, 1);
    const tgt = aimTarget(aimX, hs.aimY, kindShot);
    // errore (GIO-4): ellisse base × difficoltà × tempismo × potenza × stanchezza × scomodità × impatto ×
    // palla difficile × preparazione × corsa × allungo; semi-assi: sx in profondità (x), sz in larghezza (z).
    const err = aimEllipse(s, by, q, power, dev, imp?.errMul ?? 1, { ballDiff: bd, prep: hs.prep });
    const shift = dev * T.sideShift * sideFactor(t);
    depth = clamp(tgt.x + gaussian(s.rng) * err.sx, 0.8, COURT.length / 2 + 3.2);
    z = clamp(dir * (tgt.z + shift) + gaussian(s.rng) * err.sz, -SHOT.aimMaxZ - 0.8, SHOT.aimMaxZ + 0.8);
    powerUsed = power;
    speedMul = 1;
    if (t <= T.perfectDev) {
      label = 'perfect';
      speedMul *= 1 + T.perfectSpeed;
    } else if (t >= T.labelDev) {
      label = 'weak';
      timing = dev < 0 ? 'early' : 'late';
    } else {
      label = 'good';
    }
    if (t > T.badDev) {
      // Molto sbagliato: besides the lateral error, the launch angle changes (early → net, late → out).
      const sev = (t - T.badDev) / (1 - T.badDev);
      vyMul = dev < 0 ? 1 - T.lowerK * sev : 1 + T.raiseK * sev;
    }
  }
  // G4 Arcade speed model (§7): base(shot) × power × precision × height + 0.12 × incoming ball speed. Real keeps the
  // racket impact speed (which already accounts for the incoming ball, power and off-centre contact).
  const powerF = SPEED.powerMin + (SPEED.powerMax - SPEED.powerMin) * clamp(powerUsed, 0, 1);
  const precF = SPEED.precisionMin + (1 - SPEED.precisionMin) * clamp(q.q, 0, 1);
  const heightF = SPEED.heightMin + (1 - SPEED.heightMin) * clamp(q.qHeight, 0, 1);
  const arcadeSpeed = ((SPEED.baseKmh[kindShot] / 3.6) * powerF * precF * heightF) * speedMul + SPEED.incoming * inSpeed;
  const speed = imp ? imp.speed : arcadeSpeed;
  // M6: Real mode topspin ≈ 2700 rpm (283 rad/s) on topspin/kick drives; arcade keeps the shot table spin.
  const spinTop = imp && kindShot === 'topspin' ? REAL.rallyTopspin : imp && kindShot === 'flat' ? REAL.rallyFlat : kind.spin;
  // Ball toward +x: -z spin is topspin. Table values use the topspin convention, so negate z for that direction.
  const spin = { x: 0, y: range(s.rng, -SHOT.sidespin, SHOT.sidespin), z: -dir * spinTop };
  const high = kindShot === 'lob' || kindShot === 'tweener';
  if (!launch(s, { x: b.p.x, y: b.p.y, z: b.p.z }, { x: depth * dir, z }, speed, spin, high, vyMul)) return; // solver failed: ball plays on
  s.bounces = 0;
  s.isServe = false;
  s.serveUnreturned = false;
  s.cord = false;
  s.lastHitBy = by;
  s.phase = 'rally';
  s.ballId++;
  s.lastSpeedKmh = Math.round(Math.hypot(s.ball.v.x, s.ball.v.z) * 3.6);
  // GIO-6: the contact feel the animation shows: judged timing (same dev as the label), balance at contact
  // (qBalance) and lateral speed toward the striker's right.
  const vLat = by === 0 ? s.auto.vz : s.twoPlayer ? s.auto2.vz : s.ai.vz;
  const feel: ContactFeel = {
    timing: clamp(human?.dev ?? 0, -1, 1),
    balance: clamp(q.qBalance ?? 1, 0, 1),
    lateral: clamp((vLat * dir) / PLAYER.speed, -1, 1),
  };
  if (by === 0) s.swingContact = feel; else s.aiContact = feel;
  emit(s, { type: 'hit', by, quality: q.q, label, speedKmh: s.lastSpeedKmh, serve: false, shot: kindShot, ...(timing ? { timing } : {}) });
  // F8: the hit costs stamina (long rallies, full-power shots, lunges). The AI has no power value: rally and lunges only.
  s.rallyHits++;
  s.stamina[by] = drainSwing(s.stamina[by], {
    power: by === 1 && !s.twoPlayer ? undefined : human?.power,
    qLateral: q.qLateral,
    rallyHit: s.rallyHits,
    surface: s.surface,
  });
}
