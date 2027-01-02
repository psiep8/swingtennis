// Automatic human movement, lateral part (autopilot): predict where the incoming ball will cross the hitting plane
// and move the player there, leaving the ball about 0.7 m to the side instead of on the body. Depth (stepAutoMoveAll)
// is in autoDepth.ts. Arrow keys, when pressed, always win (manual movement). Pure TS: no DOM, no three.js.
// M1 (MOVIMENTO-REALE): speed follows the brake curve (accel, first push after the split step, brake per surface).
// Comfortable balls are met planted on the spot; wide balls (no time to stop at the spot before contact) are met
// in motion at hitSpeed (also over the last hitZone metres), then he brakes past the spot and recovers.
import { DT, type SurfaceName } from './ball.ts';
import { FOOTWORK, NET_SPEC, PLAYER, spaceOf } from '../config.ts';
import { predictArrival, type AiView } from './ai.ts';
import { homeXOf, planeOffsetOf, planStance, stepDepth } from './autoDepth.ts';
import { brakeSpeed, farDistance, hitRunSpeed, limitPlanarAccel, moveRates, planarRates, planSlide, settleTime, settleTime2D, slipsOnCut, stepManual, stepSpeed, type MoveRates } from './footwork.ts';
import type { Player } from './scoring.ts';

export type AutoMoveView = Pick<AiView, 'ball' | 'ballId' | 'incoming' | 'isServe' | 'server' | 'serveSide' | 'bounces' | 'wind' | 'windT'> & {
  surface: SurfaceName;
};

export type AutoMoveState = {
  planId: number; // ball flight it is reacting to (-1 = none)
  reactT: number; // reaction delay left before it starts moving (s)
  repredictT: number; // time until the next fresh prediction (s)
  targetZ: number; // lateral point to reach: hit spot, or the stop point past it on a wide ball (m)
  vz: number; // current lateral speed (m/s)
  side: 1 | -1; // side of the ball line latched for this ball (+1 = +z)
  hasTarget: boolean; // side latched for this ball
  targetX: number; // depth where the player wants to stand: stance on a short ball, home otherwise (m)
  vx: number; // current depth speed (m/s)
  stanceX: number; // chosen intercept stance for the current ball, or the home depth (m)
  shortDecided: boolean; // this ball was already checked for being short
  spotZ: number; // hit spot without the braking extension (m)
  burstT: number; // seconds left of the stronger first push after the split step (0 = none)
  wide: boolean; // this ball is met in motion (no time to stop at the spot before contact)
  wideDecided: boolean; // wide was already decided for this ball
  brakeStop: boolean; // after a wide hit: finish the braking at brakeZ before going home
  brakeZ: number; // natural stop point after a wide hit (m)
  farChase: boolean; // F9: this ball makes the player run far to the side (difficult ball)
  slideT: number; // F9: seconds left of the current slide (0 = not sliding)
  slideDur: number; // F9: total duration of the current slide (s)
  slideV0: number; // F9: lateral speed when the slide started (m/s, sign = slide direction)
  slideId: number; // F9: incremented when a slide starts (the match drains stamina for it)
  slidFor: number; // F9: ball flight for which the player already slid (one slide per ball)
  slipT: number; // F9: seconds left off balance after a slip (grass)
  cuts: number; // F9: hard direction changes counted for the grass slips (kept across points)
};

export function newAutoMove(): AutoMoveState {
  return {
    planId: -1, reactT: 0, repredictT: 0, targetZ: 0, vz: 0, side: 1, hasTarget: false, targetX: 0, vx: 0, stanceX: 0, shortDecided: false,
    spotZ: 0, burstT: 0, wide: false, wideDecided: false, brakeStop: false, brakeZ: 0,
    farChase: false, slideT: 0, slideDur: 0, slideV0: 0, slideId: 0, slidFor: -1, slipT: 0, cuts: 0,
  };
}

export function resetAutoMove(a: AutoMoveState): void {
  Object.assign(a, newAutoMove(), { cuts: a.cuts }); // the grass slip count is kept across points
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** M2: movement rates for the keyboard-only player (no autopilot): surface grip scaled by tired legs (vig). */
export function keysRates(surface: SurfaceName, vig: number): MoveRates {
  return moveRates(surface, PLAYER.auto.accel * vig, PLAYER.auto.brake);
}

/** M1 movement rates for the autopilot: surface grip; during the split-step burst the start rate is higher. */
function autoRates(surface: SurfaceName, vig: number, burst: boolean): MoveRates {
  const cfg = PLAYER.auto;
  const r = moveRates(surface, cfg.accel * vig, cfg.brake);
  return burst ? { ...r, start: r.start * (cfg.accelPeak / cfg.accel) } : r;
}

/** Stop distance past the hit spot on a wide ball: from hitSpeed down to rest on this surface. */
const brakeDistOf = (brake: number): number => (PLAYER.auto.hitSpeed * PLAYER.auto.hitSpeed) / (2 * brake);

/** Grass slip: the player loses almost all his grip for a moment (rates scaled down). */
const slipRates = (r: MoveRates): MoveRates => ({
  start: r.start * FOOTWORK.slipGrip,
  brake: r.brake * FOOTWORK.slipGrip,
  turn: r.turn * FOOTWORK.slipGrip,
});

/**
 * Reaction delay of one step: counts it down and returns false while the player is still reacting; when it ends
 * the split step has landed and the stronger first push (burst) starts. Returns true when the player can react.
 */
function ready(auto: AutoMoveState, dt: number): boolean {
  if (auto.reactT > 0) {
    auto.reactT -= dt;
    if (auto.reactT <= 0) auto.burstT = PLAYER.auto.splitBurst;
    return false;
  }
  return true;
}

/** New ball toward the player: reaction delay first, no target yet. */
function startBall(auto: AutoMoveState, playerZ: number): void {
  auto.reactT = PLAYER.auto.reaction;
  auto.repredictT = 0;
  auto.hasTarget = false;
  auto.targetZ = playerZ;
  auto.spotZ = playerZ;
  auto.wide = false;
  auto.wideDecided = false;
  auto.brakeStop = false;
  auto.farChase = false;
  auto.slideT = 0;
  auto.slideV0 = 0;
  auto.slipT = 0;
}

/**
 * Use a fresh arrival prediction (hp, hp.t): latch the side, decide whether the ball is wide (no time to stop at
 * the spot before contact: hit in motion, then brake past it) and set the hit spot and the lateral target.
 * Returns false when the ball is out or unplayable at the plane (he lets it go and goes back home).
 */
function applyPrediction(auto: AutoMoveState, playerZ: number, hp: { t: number; y: number; z: number } | null, v: AutoMoveView, zLim: number, maxV: number, rates: MoveRates, dt: number, playerX?: number): boolean {
  const cfg = PLAYER.auto;
  if (!hp || hp.y < PLAYER.minHeight || hp.y > PLAYER.maxHeight || Math.abs(hp.z) > zLim + cfg.offset) {
    auto.hasTarget = false;
    auto.wide = false;
    auto.brakeStop = false;
    auto.targetZ = 0; // out or unplayable: let it go and go back home
    auto.farChase = false;
    return false;
  }
  if (!auto.hasTarget) {
    auto.side = hp.z >= 0 ? 1 : -1; // latch the side per ball: a centre ball does not flip sides
    auto.hasTarget = true;
  }
  const spot = clamp(hp.z - auto.side * cfg.offset, -zLim, zLim);
  // GIO-2 wall: plan with the capped two-axis controller when the depth autopilot also moves (planned stance away
  // from the player), so the wide-ball decision matches the real diagonal run; the stop point past the spot uses
  // the shared brake when both axes brake.
  const diag = playerX !== undefined && Math.abs(auto.stanceX - playerX) > 0.05;
  if (!auto.wideDecided) {
    auto.wideDecided = true;
    const settle = playerX !== undefined
      ? settleTime2D(playerX, auto.vx, playerZ, auto.vz, auto.stanceX, spot, maxV, rates, dt)
      : settleTime(playerZ, auto.vz, spot, maxV, rates, dt);
    auto.wide = settle > hp.t - cfg.settle;
  }
  auto.spotZ = spot;
  auto.targetZ = auto.wide ? clamp(spot + auto.side * brakeDistOf(diag ? planarRates(rates).brake : rates.brake), -zLim, zLim) : spot;
  // F9: far ball = the ball line is far to the side of where the player stands (hard needs a real stretch).
  if (Math.abs(hp.z - playerZ) > farDistance(v.surface)) auto.farChase = true;
  return true;
}

/**
 * Lateral step for one frame: manual keys win; otherwise the M1 brake-curve controller, F9 slides and grass slips.
 * scale = slow * vig (F8 tired legs; GIO-3: charging no longer slows, so slow stays 1); active = the ball is coming and the autopilot is on it.
 */
function stepLateral(auto: AutoMoveState, playerZ: number, move: -1 | 0 | 1, v: AutoMoveView, dt: number, zLim: number, scale: number, rates: MoveRates, active: boolean): number {
  const cfg = PLAYER.auto;
  const maxV = cfg.speed * scale;
  if (move !== 0) {
    // M2: the keys use the footwork law too (start from rest, run at PLAYER.speed, brake near the limit)
    auto.slideT = 0;
    auto.slideV0 = 0;
    auto.slipT = 0;
    auto.wide = false;
    auto.brakeStop = false;
    const s = stepManual(playerZ, auto.vz, move, -zLim, zLim, PLAYER.speed * scale, rates, dt);
    auto.vz = s.v;
    return s.p;
  }
  // M1: after a wide hit the player first brakes to a stop at brakeZ, then recovers to the middle.
  if (!active) {
    if (auto.wide && !auto.brakeStop && auto.vz !== 0) {
      auto.brakeStop = true;
      auto.brakeZ = clamp(playerZ + (Math.sign(auto.vz) * auto.vz * auto.vz) / (2 * rates.brake), -zLim, zLim);
    }
    if (!auto.brakeStop) auto.wide = false;
  }
  const onBall = active && auto.reactT <= 0;
  let wantZ = active ? (auto.reactT > 0 ? playerZ : auto.targetZ) : auto.brakeStop ? auto.brakeZ : 0;
  // F9 slide: toward a far ball, faster than 4 m/s, once per ball; the slide coasts to a stop over its glide.
  if (auto.slideT <= 0 && onBall && auto.slidFor !== v.ballId) {
    const plan = planSlide(v.surface, auto.spotZ - playerZ, auto.vz, auto.farChase);
    if (plan) {
      auto.slidFor = v.ballId;
      auto.slideId++;
      auto.slideT = plan.dur;
      auto.slideDur = plan.dur;
      auto.slideV0 = auto.vz;
      auto.slipT = 0;
    }
  }
  if (auto.slidFor === v.ballId) wantZ = auto.spotZ; // the slide is the braking: end at the hit spot, not past it
  if (auto.slideT > 0) {
    const speed = auto.slideDur > 0 ? auto.slideV0 * (auto.slideT / auto.slideDur) : 0;
    auto.vz = speed;
    const nextZ = clamp(playerZ + speed * dt, -zLim, zLim);
    auto.slideT = Math.max(0, auto.slideT - dt);
    if (auto.slideT === 0) {
      auto.vz = 0;
      auto.slideV0 = 0;
    }
    return nextZ;
  }
  // Wide ball on the way: come in at hitSpeed (also over the last hitZone metres before the spot), brake past it.
  const wideRun = onBall && auto.wide && auto.slidFor !== v.ballId;
  const vDes = wideRun
    ? auto.side * hitRunSpeed((auto.spotZ - playerZ) * auto.side, maxV, rates.brake, cfg.hitSpeed, cfg.hitZone)
    : brakeSpeed(wantZ - playerZ, maxV, rates.brake);
  // Only hard cuts count (speed above slipSpeed): every slipEvery-th one makes the player lose footing.
  if (auto.slipT <= 0 && v.surface === 'grass' && vDes * auto.vz < 0 && Math.abs(auto.vz) > FOOTWORK.slipSpeed) {
    auto.cuts++;
    if (slipsOnCut('grass', auto.cuts, Math.abs(auto.vz))) auto.slipT = FOOTWORK.slipTime;
  }
  if (auto.slipT > 0) auto.slipT = Math.max(0, auto.slipT - dt);
  const s = stepSpeed(playerZ, auto.vz, vDes, maxV, auto.slipT > 0 ? slipRates(rates) : rates, dt);
  auto.vz = s.v;
  if (Math.abs(wantZ - s.p) < 0.02 && Math.abs(s.v) < 0.8) {
    auto.vz = 0;
    if (!active) {
      auto.brakeStop = false;
      auto.wide = false;
    }
    return wantZ;
  }
  return clamp(s.p, -zLim, zLim);
}

/**
 * Advance the automatic player movement by one step and return the new player Z (lateral only, no depth change;
 * the match uses stepAutoMoveAll). move !== 0 (arrow key) bypasses the autopilot and moves at PLAYER.speed.
 * side: which player is moving (0 = near side, 1 = far side in two-player mode).
 */
export function stepAutoMove(
  auto: AutoMoveState, playerZ: number, move: -1 | 0 | 1, v: AutoMoveView, dt = DT, side: Player = 0, slow = 1, vig = 1,
): number {
  const cfg = PLAYER.auto;
  const zLim = spaceOf(v.surface).zLimit; // A6: per-venue sideways limit
  const scale = slow * vig;
  const maxV = cfg.speed * scale;
  const rates = autoRates(v.surface, vig, auto.burstT > 0);
  if (!v.incoming) auto.planId = -1;
  else if (auto.planId !== v.ballId) {
    auto.planId = v.ballId;
    startBall(auto, playerZ);
  }
  const active = v.incoming && auto.planId === v.ballId;
  if (active && move === 0 && ready(auto, dt)) {
    auto.repredictT -= dt;
    if (auto.repredictT <= 0) {
      auto.repredictT = 0.2; // refresh while the ball flies (the bounce changes the path)
      applyPrediction(auto, playerZ, predictArrival(v.ball, v, NET_SPEC, 5, v.surface, side, undefined, false), v, zLim, maxV, rates, dt);
    }
  }
  const nextZ = stepLateral(auto, playerZ, move, v, dt, zLim, scale, rates, active);
  if (auto.burstT > 0) auto.burstT = Math.max(0, auto.burstT - dt);
  return nextZ;
}

/**
 * Full automatic movement (lateral + depth, see autoDepth.ts) for the phone player. Returns the new position.
 * move / moveX !== 0 (arrow keys) override that axis; slow (< 1) scales the speed (GIO-3: charging no longer slows, so slow stays 1);
 * vig (< 1, F8 stamina) scales speed and acceleration (tired legs: slower, slower start).
 */
export function stepAutoMoveAll(
  auto: AutoMoveState,
  playerX: number,
  playerZ: number,
  move: -1 | 0 | 1,
  moveX: -1 | 0 | 1,
  v: AutoMoveView,
  dt = DT,
  side: Player = 0,
  slow = 1,
  vig = 1,
): { x: number; z: number } {
  const cfg = PLAYER.auto;
  const space = spaceOf(v.surface); // A6: per-venue limits (xMin, zLimit)
  const zLim = space.zLimit;
  const homeX = homeXOf(side);
  const planeOff = planeOffsetOf(side);
  const scale = slow * vig;
  const maxV = cfg.speed * scale;
  const rates = autoRates(v.surface, vig, auto.burstT > 0);
  const px0 = playerX;
  const pz0 = playerZ;
  const vx0 = auto.vx;
  const vz0 = auto.vz;

  if (!v.incoming) auto.planId = -1;
  else if (auto.planId !== v.ballId) {
    auto.planId = v.ballId;
    startBall(auto, playerZ);
    auto.stanceX = homeX;
    auto.shortDecided = false;
    auto.targetX = playerX; // split-step: hold the depth while reacting
  }

  const active = v.incoming && auto.planId === v.ballId;
  let wantX = homeX;
  if (active) {
    if (!ready(auto, dt)) wantX = playerX; // split-step: hold the depth while reacting
    else {
      auto.repredictT -= dt;
      if (auto.repredictT <= 0) {
        auto.repredictT = 0.2;
        if (!auto.shortDecided) {
          auto.shortDecided = true;
          planStance(auto, playerX, v, side, homeX, planeOff, space, rates, maxV, playerZ);
        }
        const plane = auto.stanceX + planeOff;
        const past = side === 0 ? v.ball.p.x < plane : v.ball.p.x > plane; // already bounced behind the racket plane
        const hp = v.bounces >= 1 && past ? null : predictArrival(v.ball, v, NET_SPEC, 5, v.surface, side, plane, false);
        // GIO-2 wall: plan the wide decision on both axes only when the depth autopilot is driving; with a depth
        // key held (manual push, e.g. the run to the net) the depth goal is the player's, so plan sideways only.
        if (applyPrediction(auto, playerZ, hp, v, zLim, maxV, rates, dt, moveX === 0 ? playerX : undefined)) auto.targetX = auto.stanceX;
        else {
          auto.targetX = homeX;
          auto.stanceX = homeX;
        }
      }
      wantX = auto.targetX;
    }
  } else auto.targetX = homeX;

  // GIO-2 alignment: while both axes move, the autopilot controllers use the shared (diagonal) axis rates
  // (1/sqrt(2) each), so their brake curves stop on the aim with the same total budget (6/7 start, 8 brake) as the
  // planar wall. With one axis alone they keep the full rates.
  const lateralWant = move !== 0 ? (move > 0 ? 1 : -1)
    : active ? (auto.reactT > 0 ? playerZ : auto.targetZ)
    : auto.brakeStop ? auto.brakeZ : 0;
  const lateralMoving = move !== 0 || Math.abs(lateralWant - playerZ) > 0.02 || auto.vz !== 0;
  const depthMoving = moveX !== 0 || Math.abs(wantX - playerX) > 0.02 || auto.vx !== 0;
  const axisRates = lateralMoving && depthMoving ? planarRates(rates) : rates;
  const slideWas = auto.slideT > 0;
  const nextZ = stepLateral(auto, playerZ, move, v, dt, zLim, scale, axisRates, active);
  if (auto.burstT > 0) auto.burstT = Math.max(0, auto.burstT - dt);
  const nextX = stepDepth(auto, playerX, moveX, wantX, homeX, { side, space, active, scale, rates: axisRates, maxV, dt });
  // GIO-2 wall: the two axes share one acceleration and speed budget in every step (starts, mixed moves,
  // braking). The F9 slide is a coast with its own stop curve.
  const coast = slideWas || auto.slideT > 0;
  const step = limitPlanarAccel(px0, pz0, vx0, vz0, { x: nextX, vx: auto.vx, z: nextZ, vz: auto.vz }, rates, maxV, dt, coast);
  auto.vx = step.vx;
  auto.vz = step.vz;
  return { x: step.x, z: step.z };
}
