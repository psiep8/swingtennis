// G2 in-field indicators (docs/CONTINUAZIONE.md, Parte A §5): pure math, no DOM or three.js.
// The screen (src/render/shotCues.ts, src/main.ts) only draws what these functions return:
//   timingCue  — the time ring at the player's feet: shrink progress around the ideal release time t* and the
//                colour stage from the G1 release windows; shapes (solid / dashed / broken) carry the colour meaning
//                for colour-blind players;
//   powerCue   — the power arc around the ring: hold time -> power and its colour zone (red above 90% = error risk);
//   aimCue     — the ground reticle at the aimed target: its size is the predicted error of the shot, from the same
//                formula as hitBall (aimSigma in matchShots.ts) with no random draw.
import { ASSIST, INDICATORS, NET_SPEC, PLAYER, SHOT, STROKE } from '../config.ts';
import { incomingDifficulty } from './ballDifficulty.ts';
import { predictArrival } from './ai.ts';
import { releaseDev, hitSpot } from './intent.ts';
import { aimTarget, ballView, humanAimError } from './matchShots.ts';
import { hitQuality } from './rules.ts';
import { contactShot } from './shotKind.ts';
import type { MatchState } from './matchTypes.ts';

export type TimingStage = 'wait' | 'soon' | 'ready' | 'late' | 'veryLate';
export type CueShape = 'plain' | 'solid' | 'dashed' | 'broken';
export type PowerZone = 'white' | 'yellow' | 'orange' | 'red';
export type AimZone = 'precise' | 'medium' | 'risky';

/** G2 colour palette (hex). Shapes: green = solid ring, yellow = dashed, red = broken (never colour alone). */
export const CUE_COLORS = {
  ring: { wait: '#c9d3dc', soon: '#ffe66b', ready: '#58e07a', late: '#ffe66b', veryLate: '#ff4f79' },
  power: { white: '#ffffff', yellow: '#ffe66b', orange: '#ff8a4c', red: '#ff4f79' },
  aim: { precise: '#58e07a', medium: '#ffe66b', risky: '#ff4f79' },
} as const;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
/** GIO-4: the reticle has the same proportions as the real error ellipse (depth / lateral). */
const ELLIPSE_RATIO = SHOT.aim.ellipse.depth / SHOT.aim.ellipse.lateral;

export type TimingCue = {
  show: boolean;
  stage: TimingStage;
  shape: CueShape;
  ring: number; // 0 = outer (far), 1 = fixed circle reached (t*), stays 1 when late
};

/**
 * Time ring state while the keyboard / pad player holds the shot key with a playable ball coming.
 * Stages from the release windows of the difficulty (ASSIST): grey wait (far), yellow a bit early, green release
 * now (inside the perfect window), yellow a bit late, red much too late.
 */
export function timingCue(s: MatchState): TimingCue {
  const I = s.intent;
  // Once a swing is under way (held through t* in Facile / Normale, or released early in Reale) the release cue is
  // over: the ring goes away and comes back for the next ball only.
  const live =
    s.holding && s.swingT < 0 && (s.phase === 'rally' || s.phase === 'serveFlight') && s.lastHitBy === 1 &&
    s.ball.v.x < 0 && I.targetId === s.ballId && Number.isFinite(I.relT);
  if (!live) return { show: false, stage: 'wait', shape: 'plain', ring: 0 };
  const A = ASSIST[s.difficulty];
  const W = A.perfectMs / 1000;
  const G = A.goodMs / 1000;
  const err = s.t - I.relT;
  let stage: TimingStage;
  let shape: CueShape;
  if (err < -G) { stage = 'wait'; shape = 'plain'; }
  else if (err < -W) { stage = 'soon'; shape = 'dashed'; }
  else if (err <= W) { stage = 'ready'; shape = 'solid'; }
  else if (err <= G) { stage = 'late'; shape = 'dashed'; }
  else { stage = 'veryLate'; shape = 'broken'; }
  const ring = clamp(1 - (I.relT - s.t) / INDICATORS.ringLead, 0, 1);
  return { show: true, stage, shape, ring };
}

export type PowerCue = { show: boolean; power: number; zone: PowerZone };

/** Power arc: fills while the shot key is held (holdT) and stays a moment at impact with the latched power. */
export function powerCue(s: MatchState): PowerCue {
  const inPlay = s.phase === 'rally' || s.phase === 'serveFlight';
  const flash = s.swingT >= 0 && s.swingT <= INDICATORS.flashTime;
  const show = inPlay && (s.holding || flash);
  const power = clamp(s.holding ? s.holdT / SHOT.power.chargeTime : s.swingPower, 0, 1);
  const P = INDICATORS.power;
  const zone: PowerZone = power > P.red ? 'red' : power >= P.orange ? 'orange' : power >= P.yellow ? 'yellow' : 'white';
  return { show, power, zone };
}

export type AimCue = {
  show: boolean;
  x: number; // ground target (m): x toward the far court, z to the striker's right
  z: number;
  sigma: number; // predicted landing error (m)
  radius: number; // reticle lateral semi-axis on the ground (m)
  rx: number; // GIO-4: reticle depth semi-axis (along x, m): the ellipse is wider sideways than deep
  rz: number; // GIO-4: reticle lateral semi-axis (along z, m), same as radius
  zone: AimZone;
  shape: CueShape;
};

/**
 * Ground reticle while the aim is active (G7: inside the hook, in the last window before contact with a reachable
 * ball, or with the right stick): the aimed target from the aim cursor and the predicted error size from the same
 * formula as hitBall (no random draw). The predicted contact uses the ball crossing the racket plane, the real
 * player position and current running speed (GIO-4: the ellipse grows with running and lunge, and is wider
 * sideways than deep).
 */
export function aimCue(s: MatchState): AimCue {
  const rMin = INDICATORS.aim.rMin;
  const empty: AimCue = {
    show: false, x: 0, z: 0, sigma: 0, radius: rMin, rx: rMin * ELLIPSE_RATIO, rz: rMin, zone: 'precise', shape: 'solid',
  };
  const I = s.intent;
  if (!s.aimActive) return empty;
  if (I.targetId !== s.ballId || !Number.isFinite(I.relT)) return empty;
  const shot = s.holding ? s.holdShot : I.shot;
  const view = ballView(s, true);
  const volley = !s.isServe;
  const ahead = s.playerX + PLAYER.contactX;
  const hp = predictArrival(s.ball, view, NET_SPEC, 5, s.surface, 0, ahead, volley);
  if (!hp || hp.y < PLAYER.minHeight || hp.y > PLAYER.maxHeight) return empty;
  // GIO-5: the reticle shows the real shot expected at contact (volley in the air, smash overhead, ...).
  const ground = s.bounces > 0 || s.isServe ? hp : predictArrival(s.ball, view, NET_SPEC, 5, s.surface, 0, ahead, false);
  const bouncesAtContact = s.bounces > 0 || s.isServe || (ground !== null && ground.t === hp.t) ? 1 : 0;
  const kind = contactShot({ smash: hp.y > STROKE.smashHeight, bounces: bouncesAtContact, shot });
  const tgt = aimTarget(s.aimX, s.aimY, kind);
  // GIO-4: quality from the feet at contact (the assist spot when the autopilot carries the feet, else the real
  // stance: a lunge widens the ellipse) and from the running speed now (a run widens it too).
  const assisted = s.hooked || (s.moveHelp ?? 'full') !== 'manual';
  const spot = hitSpot(view, s.playerX, volley);
  const contactZ = assisted && spot ? spot.z : s.playerZ;
  const q = hitQuality(PLAYER.swing.contactSweet, hp.y, hp.z, contactZ, { speed: Math.hypot(s.auto.vx, s.auto.vz) });
  const dev = I.armed ? releaseDev(I.relErr, s.difficulty, false) : releaseDev(s.t - I.relT, s.difficulty, false);
  const power = I.armed ? I.power : clamp(s.holdT / SHOT.power.chargeTime, 0, 1);
  // G5: the reticle shows the same extra error the hit will get (incoming ball difficulty and preparation share).
  const ballDiff = incomingDifficulty(s.ball.v, s.ball.w, hp.y, hp.z - contactZ).p;
  const sigma = humanAimError(s, 0, q, { power, aimX: s.aimX, aimY: s.aimY, dev, ballDiff, prep: power }, kind);
  const A = INDICATORS.aim;
  const zone: AimZone = sigma <= A.precise ? 'precise' : sigma <= A.risky ? 'medium' : 'risky';
  const radius = A.rMin + (A.rMax - A.rMin) * clamp((sigma - A.precise) / (A.refMax - A.precise), 0, 1);
  const shape: CueShape = zone === 'precise' ? 'solid' : zone === 'medium' ? 'dashed' : 'broken';
  return { show: true, x: tgt.x, z: tgt.z, sigma, radius, rx: radius * ELLIPSE_RATIO, rz: radius, zone, shape };
}

