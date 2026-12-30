// Opponent AI: predicts with the real ball sim, moves with limited speed and acceleration, reacts after a delay
// and aims with difficulty-dependent error. Shot choice (type and aim) is in aiShot.ts, re-exported below.
// Pure TS, seeded RNG.
import { DT, SURFACES, stepWithNet, type Ball, type NetSpec, type SurfaceName, type WindFn } from './ball.ts';
import { AI, NET_SPEC, PLAYER, spaceOf } from '../config.ts';
import { gaussian, range, type Rng } from './rng.ts';
import { isInOpponentCourt, isServeBoxIn } from './rules.ts';
import { moveRates, settleTime, stepAxis } from './footwork.ts';
import type { Player } from './scoring.ts';

export { chooseAiShot, planAiShot, type AiShotContext } from './aiShot.ts';

export type Difficulty = 'easy' | 'normal' | 'hard';

export type AiTuning = {
  speed: number; // m/s across the court
  accel: number; // m/s^2
  reactionMs: number; // delay before it reacts to a new ball
  timingSigma: number; // swing timing error (s)
  aimErrorScale: number; // multiplies the aim error from shot quality
  risk: number; // chance of going for the lines
  serveSkill: number; // mean serve timing quality
  serveDelay: number; // seconds before it serves
};

export const AI_X = 12.35; // far baseline, mirror of PLAYER.x
export const AI_CONTACT_X = AI_X - PLAYER.contactX; // racket reaches in front, toward the net

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export function isDifficulty(d: string): d is Difficulty {
  return d === 'easy' || d === 'normal' || d === 'hard';
}

export function tuningOf(d: Difficulty): AiTuning {
  return AI.presets[d];
}

/** Net tactics: baseline rally, running in on a short ball, at the net, backpedalling (lob over the head). */
export type AiTactic = 'baseline' | 'approach' | 'net' | 'retreat';

export type AiState = {
  z: number; // lateral position (m)
  vz: number; // lateral speed (m/s)
  x: number; // depth: AI_X at the baseline, AI.net.standX at the net
  vx: number; // depth speed (m/s)
  targetX: number; // stance depth target while approaching or at the net (interception point)
  tactic: AiTactic;
  homeZ: number; // where it waits when no ball is coming
  planId: number; // ball flight it is reacting to (-1 = none)
  reactT: number; // reaction delay left before it starts moving (s)
  repredictT: number; // time until the next fresh prediction (s)
  targetZ: number; // lateral point to reach: hit spot, or the stop point past it on a wide ball (m)
  wide: boolean; // M1: this ball is met in motion (no time to stop at the line before contact)
  wideDecided: boolean; // M1: wide was already decided for this ball
  brakeStop: boolean; // M1: after the hit, finish the braking at the stop point before going home
  wantHit: boolean; // it can reach the ball: swing when the time comes
  interceptT: number; // predicted seconds until the ball reaches its racket
  noise: number; // timing error for this swing (s)
  swingT: number; // -1 idle, else seconds since the AI swing started
  serveT: number; // seconds since the AI became server
};

export function newAi(z = 0): AiState {
  return {
    z, vz: 0, x: AI_X, vx: 0, targetX: AI_X, tactic: 'baseline', homeZ: z, planId: -1, reactT: 0, repredictT: 0,
    targetZ: z, wide: false, wideDecided: false, brakeStop: false, wantHit: false, interceptT: 9, noise: 0, swingT: -1, serveT: 0,
  };
}

/** Back to the initial state on the same object (a new point or match). */
export function resetAi(ai: AiState, z: number): void {
  Object.assign(ai, newAi(z));
}

export type AiView = {
  ball: Ball;
  ballId: number; // increments on every serve or hit
  incoming: boolean; // the ball is flying toward the AI
  isServe: boolean; // still a serve: its first bounce must be in the service box
  server: Player;
  serveSide: 0 | 1;
  bounces: number; // bounces since the last hit (or serve)
  wind?: WindFn | null; // V6: same wind field on the ball as the match
  windT?: number; // V6: sim time at which the prediction starts (s)
};

// V6: the view carries the match wind (sampler + start time), so every prediction below uses the same field.
type FlightView = Pick<AiView, 'isServe' | 'server' | 'serveSide' | 'bounces' | 'wind' | 'windT'>;
type Arrival = { t: number; y: number; z: number };

/** A bounce is good: in the service box on a serve, in the opponent court otherwise. */
const bounceIn = (v: FlightView, hitter: Player, b: Ball): boolean =>
  v.isServe ? isServeBoxIn(v.server, v.serveSide, b.p.x, b.p.z) : isInOpponentCourt(hitter, b.p.x, b.p.z);

/**
 * Predict with the real ball sim where the ball reaches the receiving player's hitting plane.
 * Returns null when the ball will be out, hit the net, bounce twice or never arrive.
 * side: receiving player, 1 = AI (default), 0 = human player.
 * planeX: hitting plane to check (default: the player's own baseline plane).
 * volley: also accept a rally ball met in the air before its first bounce (net play); a serve is never volleyed.
 */
export function predictArrival(
  ball: Ball,
  v: FlightView,
  net: NetSpec = NET_SPEC,
  maxT = 5,
  surface: SurfaceName = 'hard',
  side: Player = 1,
  planeX?: number,
  volley = false,
): Arrival | null {
  const b: Ball = { p: { ...ball.p }, v: { ...ball.v }, w: { ...ball.w } };
  const s = SURFACES[surface];
  const wind = v.wind ?? null;
  const t0 = v.windT ?? 0;
  let bounces = v.bounces;
  const steps = Math.round(maxT / DT);
  const plane = planeX ?? (side === 1 ? AI_CONTACT_X : PLAYER.x + PLAYER.contactX);
  const farX = side === 1 ? 22 : -22; // A6: planes as deep as the run-off (player xMin -19 / -18)
  const hitter: Player = side === 1 ? 0 : 1;
  for (let i = 1; i <= steps; i++) {
    const r = stepWithNet(b, s, net, undefined, DT, null, wind ? wind(t0 + (i - 1) * DT, b.p.x, b.p.z) : undefined);
    if (r.net === 'net') return null;
    if (r.bounced) {
      if (bounces > 0) return null; // second bounce: the ball is dead
      bounces = 1;
      if (!bounceIn(v, hitter, b)) return null; // it will be called out: let it go
    }
    const crossed = side === 1 ? b.p.x >= plane : b.p.x <= plane;
    if (crossed && bounces >= 1) return { t: i * DT, y: b.p.y, z: b.p.z };
    // Volley: a rally ball met in the air before its first bounce. A serve must bounce first.
    if (volley && crossed && bounces === 0 && !v.isServe) return { t: i * DT, y: b.p.y, z: b.p.z };
    if ((side === 1 ? b.p.x > farX : b.p.x < farX) || Math.abs(b.p.z) > 16) return null;
  }
  return null;
}

/** Predict where the next bounce will be, using the real ball sim. Null if it is out, hits the net or never bounces (first flight only). */
export function predictLanding(
  ball: Ball,
  v: FlightView,
  net: NetSpec = NET_SPEC,
  maxT = 5,
  surface: SurfaceName = 'hard',
  side: Player = 1,
): { t: number; x: number; z: number } | null {
  const b: Ball = { p: { ...ball.p }, v: { ...ball.v }, w: { ...ball.w } };
  const s = SURFACES[surface];
  const wind = v.wind ?? null;
  const t0 = v.windT ?? 0;
  const steps = Math.round(maxT / DT);
  const hitter: Player = side === 1 ? 0 : 1;
  for (let i = 1; i <= steps; i++) {
    const r = stepWithNet(b, s, net, undefined, DT, null, wind ? wind(t0 + (i - 1) * DT, b.p.x, b.p.z) : undefined);
    if (r.net === 'net') return null;
    if (r.bounced) {
      if (v.bounces > 0) return null; // already bounced: the next bounce is the second one
      return bounceIn(v, hitter, b) ? { t: i * DT, x: b.p.x, z: b.p.z } : null;
    }
    if ((side === 1 ? b.p.x > 14 : b.p.x < -14) || Math.abs(b.p.z) > 16) return null;
  }
  return null;
}

/**
 * While approaching or at the net, pick the most forward stance (closest to the net) from which the AI can meet the
 * ball in time: a volley in the air or a groundstroke after the bounce. Null when no stance works (e.g. a lob).
 */
function planNetStance(ai: AiState, v: AiView, cfg: AiTuning, surface: SurfaceName): { x: number; hp: Arrival } | null {
  const N = AI.net;
  const zLim = spaceOf(surface).zLimit; // A6: per-venue sideways limit
  const accelT = cfg.speed / (2 * cfg.accel); // extra time to accelerate from rest to top speed (s)
  for (let sx = N.standX; sx <= AI_X + 1e-6; sx += 0.35) {
    const hp = predictArrival(v.ball, v, NET_SPEC, 2.5, surface, 1, sx - PLAYER.contactX, true);
    if (!hp || hp.y < PLAYER.minHeight || hp.y > PLAYER.maxHeight || Math.abs(hp.z) > zLim + 0.3) continue;
    if (Math.abs(hp.z - ai.z) > cfg.speed * hp.t + PLAYER.reachZ) continue; // too wide to get there
    const dist = Math.abs(sx - ai.x);
    // From rest it also needs time to accelerate; while already running toward the ball it does not.
    const fromRest = dist > 0.3 && Math.abs(ai.vx) < 0.5;
    if (dist / cfg.speed + (fromRest ? accelT : 0) > hp.t + 0.05) continue; // cannot get there before the ball
    return { x: sx, hp };
  }
  return null;
}

/** Advance the AI by one step: move toward the predicted spot and start a swing at the right time. */
/** F8: speedMul < 1 (tired AI) scales speed and acceleration; reaction and timing stay the same. */
export function stepAi(ai: AiState, v: AiView, cfg: AiTuning, rng: Rng, dt = DT, surface: SurfaceName = 'hard', speedMul = 1): boolean {
  const sp = speedMul === 1 ? cfg : { ...cfg, speed: cfg.speed * speedMul, accel: cfg.accel * speedMul };
  const zLim = spaceOf(surface).zLimit; // A6: the AI chases the ball as wide as the run-off allows (7.5 m)
  // M1 movement rates: surface grip scales the AI rates too; braking uses the same brake/accel ratio as the autopilot.
  const rates = moveRates(surface, sp.accel, (sp.accel * PLAYER.auto.brake) / PLAYER.auto.accel);
  if (ai.swingT >= 0) {
    ai.swingT += dt;
    if (ai.swingT > PLAYER.swing.duration) ai.swingT = -1;
  }
  let swing = false;

  if (!v.incoming) {
    ai.planId = -1;
  } else if (ai.planId !== v.ballId) {
    // New ball toward the AI: reaction delay before it starts, timing error drawn once.
    ai.planId = v.ballId;
    ai.reactT = cfg.reactionMs / 1000 + range(rng, 0, 0.06);
    ai.repredictT = 0;
    ai.interceptT = 9;
    ai.wantHit = ai.wide = ai.wideDecided = ai.brakeStop = false;
    ai.targetZ = ai.z;
    ai.noise = gaussian(rng) * cfg.timingSigma;
  }

  const active = v.incoming && ai.planId === v.ballId;
  if (active) {
    if (ai.reactT > 0) {
      ai.reactT -= dt;
    } else {
      ai.repredictT -= dt;
      if (ai.repredictT <= 0) {
        ai.repredictT = 0.2; // refresh while the ball flies (the bounce changes the path)
        // First flight only: where the ball would bounce. A short ball invites the AI to attack the net.
        const landing = v.bounces === 0 ? predictLanding(v.ball, v, NET_SPEC, 5, surface) : null;
        if (ai.tactic === 'baseline') {
          const shortBall = landing !== null ? landing.x < AI.net.shortBounceX : v.bounces >= 1 && v.ball.p.x > 0.8 && v.ball.p.x < AI.net.shortBounceX;
          if (shortBall) ai.tactic = 'approach';
        }
        const netTactic = ai.tactic === 'approach' || ai.tactic === 'net';
        let hp: Arrival | null = null;
        if (netTactic) {
          // Move in only as far as the ball allows: meet it at the most forward stance reachable in time.
          const plan = planNetStance(ai, v, sp, surface);
          if (plan) hp = plan.hp;
          ai.targetX = plan ? plan.x : ai.x;
          // No stance works and the ball is going over the AI (lob) or has bounced behind it: run back.
          const over = (landing !== null && landing.x > ai.x + 1.0) || (v.bounces >= 1 && v.ball.p.x > ai.x + 0.3);
          if (!plan && over) ai.tactic = 'retreat';
        } else if (ai.tactic === 'baseline') {
          hp = predictArrival(v.ball, v, NET_SPEC, 5, surface, 1, AI_CONTACT_X, false);
        }
        // Playable: arrives in the racket zone and stays inside the run-off (with a small margin).
        if (hp && hp.y >= PLAYER.minHeight && hp.y <= PLAYER.maxHeight && Math.abs(hp.z) <= zLim + 0.3) {
          const canReach = Math.abs(hp.z - ai.z) <= sp.speed * hp.t + PLAYER.reachZ;
          const spot = clamp(hp.z, -zLim, zLim);
          if (!ai.wideDecided) {
            ai.wideDecided = true;
            // M1: wide ball = no time to stop on the ball line before contact: meet it in motion, then brake past it.
            ai.wide = settleTime(ai.z, ai.vz, spot, sp.speed, rates, dt) > hp.t - PLAYER.auto.settle;
          }
          ai.wantHit = canReach;
          const side = hp.z >= 0 ? 1 : -1;
          const stop = ai.wide ? (side * PLAYER.auto.hitSpeed * PLAYER.auto.hitSpeed) / (2 * rates.brake) : 0;
          ai.targetZ = canReach ? clamp(spot + stop, -zLim, zLim) : 0;
          ai.interceptT = hp.t;
        } else {
          ai.wantHit = ai.wide = ai.brakeStop = false;
          ai.targetZ = 0;
          ai.interceptT = 9;
        }
      }
      ai.interceptT -= dt;
      // Start the swing so the contact-sweet moment lands on the predicted arrival (plus timing error).
      if (ai.wantHit && ai.swingT < 0 && ai.interceptT <= PLAYER.swing.contactSweet + ai.noise) {
        swing = true;
        ai.swingT = 0;
      }
    }
  }

  // Movement with the M1 brake-curve law: sideways (spot while on the ball, stop point while braking, home else),
  // then in depth (baseline at AI_X, planned stance while the ball comes, the net once hit, back on a lob).
  let wantZ = ai.homeZ;
  if (active) wantZ = ai.reactT > 0 ? ai.z : ai.targetZ;
  else {
    if (ai.wide && !ai.brakeStop && ai.vz !== 0) ai.brakeStop = true; // the shot just left in motion: brake first
    if (ai.brakeStop) wantZ = ai.targetZ;
    else ai.wide = false;
  }
  const sZ = stepAxis(ai.z, ai.vz, wantZ, sp.speed, rates, dt);
  ai.vz = sZ.v;
  if (sZ.v === 0 && sZ.p === wantZ) {
    ai.z = wantZ;
    if (!active) ai.brakeStop = ai.wide = false;
  } else ai.z = clamp(sZ.p, -zLim, zLim);

  const atNet = ai.tactic === 'approach' || ai.tactic === 'net';
  let wantX = AI_X;
  if (atNet) wantX = !active ? AI.net.standX : ai.reactT <= 0 ? ai.targetX : ai.x; // split-step while reacting
  const sX = stepAxis(ai.x, ai.vx, wantX, sp.speed, rates, dt);
  ai.vx = sX.v;
  ai.x = sX.v === 0 && sX.p === wantX ? wantX : clamp(sX.p, AI.net.minX, AI_X);
  if (ai.tactic === 'approach' && ai.x <= AI.net.standX + 0.05) ai.tactic = 'net';
  if (ai.tactic === 'retreat' && Math.abs(ai.x - AI_X) < 0.03) ai.tactic = 'baseline';
  return swing;
}
