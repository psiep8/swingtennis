// Automatic human movement (Wii style): predict where the incoming ball will cross the hitting plane
// and move the player there, leaving the ball about 0.7 m to the side instead of on the body.
// In depth (stepAutoMoveAll): a short rally ball makes the player step in to meet it after the bounce;
// once the ball is hit (or out of reach) he walks back to the baseline spot.
// M1 (MOVIMENTO-REALE): speed follows the brake curve (accel, first push after the split step, brake per surface).
// Comfortable balls are met planted on the spot; wide balls (no time to stop at the spot before contact) are met
// in motion at hitSpeed (also in the last hitZone metres), then he brakes past the spot and recovers.
// Arrow keys, when pressed, always win (manual movement). Pure TS: no DOM, no three.js.
import { DT, type SurfaceName } from './ball.ts';
import { AI, FOOTWORK, NET_SPEC, PLAYER, spaceOf, type PlayerSpace } from '../config.ts';
import { AI_X, predictArrival, predictLanding, type AiView } from './ai.ts';
import { brakeSpeed, farDistance, hitRunSpeed, moveRates, planSlide, settleTime, slipsOnCut, stepAxis, stepSpeed, type MoveRates } from './footwork.ts';
import type { Player } from './scoring.ts';

export type AutoMoveView = Pick<AiView, 'ball' | 'ballId' | 'incoming' | 'isServe' | 'server' | 'serveSide' | 'bounces'> & {
  surface: SurfaceName;
};

export type AutoMoveState = {
  planId: number; // ball flight it is reacting to (-1 = none)
  reactT: number; // reaction delay left before it starts moving (s)
  repredictT: number; // time until the next fresh prediction (s)
  targetZ: number; // where the player wants to stand (m); on a wide ball, the stop point past the hit spot
  vz: number; // current lateral speed (m/s)
  side: 1 | -1; // +1: the ball stays on the +z side of the player; -1: on the -z side
  hasTarget: boolean; // side latched for this ball
  targetX: number; // depth where the player wants to stand: stance on a short ball, home otherwise (m)
  vx: number; // current depth speed (m/s)
  stanceX: number; // chosen intercept stance for the current ball, or the home depth (m)
  shortDecided: boolean; // this ball was already checked for being short
  // M1 movement (hit in motion, brake after, recover):
  spotZ: number; // hit spot without the braking extension (m)
  burstT: number; // seconds left of the first push after the split step (0 = none)
  wide: boolean; // this ball is met in motion (no time to stop at the spot before contact)
  wideDecided: boolean; // wide was already decided for this ball
  brakeStop: boolean; // after a wide hit: finish the braking at brakeZ before going home
  brakeZ: number; // natural stop point after a wide hit (m)
  // F9 legs and surfaces:
  farChase: boolean; // this ball makes the player run far to the side (difficult ball)
  slideT: number; // seconds left of the current slide (0 = not sliding)
  slideDur: number; // total duration of the current slide (s)
  slideV0: number; // lateral speed when the slide started (m/s, sign = slide direction)
  slideId: number; // incremented when a slide starts (the match drains stamina for it)
  slidFor: number; // ball flight for which the player already slid (one slide per ball)
  slipT: number; // seconds left off balance after a slip (grass)
  cuts: number; // hard direction changes counted for the grass slips (kept across points)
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

/** M1 movement rates for the autopilot: surface-scaled start/brake/turn, stronger first push during the split-step burst. */
function autoRates(surface: SurfaceName, vig: number, boost: number): MoveRates {
  const cfg = PLAYER.auto;
  const r = moveRates(surface, cfg.accel * vig, cfg.brake);
  return boost === 1 ? r : { ...r, start: r.start * boost };
}

/** Stop distance past the hit spot on a wide ball: from hitSpeed down to rest on this surface. */
const brakeDistOf = (brake: number): number => (PLAYER.auto.hitSpeed * PLAYER.auto.hitSpeed) / (2 * brake);

/** Grass slip: the player loses almost all his grip for a moment (rates scaled down). */
const slipRates = (r: MoveRates): MoveRates => ({
  start: r.start * FOOTWORK.slipGrip,
  brake: r.brake * FOOTWORK.slipGrip,
  turn: r.turn * FOOTWORK.slipGrip,
});

/** New ball toward the player: reaction delay first, then a fresh prediction. */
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
 */
function applyPrediction(auto: AutoMoveState, playerZ: number, hp: { t: number; y: number; z: number } | null, v: AutoMoveView, zLim: number, maxV: number, rates: MoveRates, dt: number): void {
  const cfg = PLAYER.auto;
  if (hp && hp.y >= PLAYER.minHeight && hp.y <= PLAYER.maxHeight && Math.abs(hp.z) <= zLim + cfg.offset) {
    if (!auto.hasTarget) {
      auto.side = hp.z >= 0 ? 1 : -1; // latch the side per ball: a centre ball does not flip sides
      auto.hasTarget = true;
    }
    const spot = clamp(hp.z - auto.side * cfg.offset, -zLim, zLim);
    if (!auto.wideDecided) {
      auto.wideDecided = true;
      auto.wide = settleTime(playerZ, auto.vz, spot, maxV, rates, dt) > hp.t - cfg.settle;
    }
    auto.spotZ = spot;
    auto.targetZ = auto.wide ? clamp(spot + auto.side * brakeDistOf(rates.brake), -zLim, zLim) : spot;
    // F9: far ball = the ball line is far to the side of where the player stands (hard needs a real stretch).
    if (Math.abs(hp.z - playerZ) > farDistance(v.surface)) auto.farChase = true;
  } else {
    auto.hasTarget = false;
    auto.wide = false;
    auto.brakeStop = false;
    auto.targetZ = 0; // out or unplayable: let it go and go back home
    auto.farChase = false;
  }
}

/**
 * Lateral step for one frame: manual keys win; otherwise the M1 brake-curve controller, F9 slides and grass slips.
 * scale = slow * vig (charging a shot, F8 tired legs); active = the ball is coming and the autopilot is on it.
 */
function stepLateral(auto: AutoMoveState, playerZ: number, move: -1 | 0 | 1, v: AutoMoveView, dt: number, zLim: number, scale: number, rates: MoveRates, active: boolean): number {
  const cfg = PLAYER.auto;
  const maxV = cfg.speed * scale;
  if (move !== 0) {
    auto.vz = 0;
    auto.slideT = 0;
    auto.slideV0 = 0;
    auto.slipT = 0;
    auto.wide = false;
    auto.brakeStop = false;
    return clamp(playerZ + move * PLAYER.speed * scale * dt, -zLim, zLim);
  }
  // M1: after a wide hit the player first brakes to a stop at brakeZ, then recovers to the middle.
  if (!active) {
    if (auto.wide && !auto.brakeStop && auto.vz !== 0) {
      auto.brakeStop = true;
      auto.brakeZ = clamp(playerZ + (Math.sign(auto.vz) * auto.vz * auto.vz) / (2 * rates.brake), -zLim, zLim);
    }
    if (!auto.brakeStop) {
      auto.targetZ = 0;
      auto.wide = false;
    }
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
 * Advance the automatic player movement by one step and return the new player Z.
 * move !== 0 (arrow key) bypasses the autopilot and moves at PLAYER.speed.
 * side: which player is moving (0 = near side, 1 = far side in two-player mode).
 * This is the lateral-only version (no depth change); the match uses stepAutoMoveAll.
 */
export function stepAutoMove(auto: AutoMoveState, playerZ: number, move: -1 | 0 | 1, v: AutoMoveView, dt = DT, side: Player = 0): number {
  const cfg = PLAYER.auto;
  const zLim = spaceOf(v.surface).zLimit; // A6: per-venue sideways limit
  const boost = auto.burstT > 0 ? cfg.accelPeak / cfg.accel : 1;
  const rates = autoRates(v.surface, 1, boost);
  if (!v.incoming) {
    auto.planId = -1;
  } else if (auto.planId !== v.ballId) {
    auto.planId = v.ballId;
    startBall(auto, playerZ);
  }
  const active = v.incoming && auto.planId === v.ballId;
  if (active && move === 0) {
    if (auto.reactT > 0) {
      auto.reactT -= dt;
      if (auto.reactT <= 0) auto.burstT = cfg.splitBurst; // split step landed: ready for a stronger first push
    } else {
      auto.repredictT -= dt;
      if (auto.repredictT <= 0) {
        auto.repredictT = 0.2; // refresh while the ball flies (the bounce changes the path)
        applyPrediction(auto, playerZ, predictArrival(v.ball, v, NET_SPEC, 5, v.surface, side), v, zLim, cfg.speed, rates, dt);
      }
    }
  }
  const nextZ = stepLateral(auto, playerZ, move, v, dt, zLim, 1, rates, active);
  if (auto.burstT > 0) auto.burstT = Math.max(0, auto.burstT - dt);
  return nextZ;
}

const homeXOf = (side: Player): number => (side === 0 ? PLAYER.x : AI_X);
/** Racket contact point ahead of the player along x (toward the net). */
const planeOffsetOf = (side: Player): number => (side === 0 ? PLAYER.contactX : -PLAYER.contactX);

/**
 * Pick the depth stance for the incoming ball (A6):
 * - short rally ball: the most forward point behind the bounce the player can reach in time (steps in);
 * - anything else (deep drive, skidding slice, kick serve): stay on the baseline when the ball arrives in the
 *   racket zone there, otherwise back up step by step inside the run-off (xMin per venue) until it does.
 */
function planStance(auto: AutoMoveState, playerX: number, v: AutoMoveView, side: Player, homeX: number, planeOff: number, space: PlayerSpace): void {
  const cfg = PLAYER.auto;
  auto.stanceX = homeX;
  const landing = predictLanding(v.ball, v, NET_SPEC, 5, v.surface, side);
  if (!landing) return; // out or into the net: let it go
  if (side === 0 ? landing.x >= 0 : landing.x <= 0) return; // bounces on the other side
  const sgn = side === 0 ? -1 : 1; // the incoming ball travels along this x sign after the bounce
  const rates = autoRates(v.surface, 1, 1);
  const fwd = side === 0 ? PLAYER.xMax : AI.net.minX;
  const back = side === 0 ? space.xMin : -space.xMin; // far human may retreat as far as the near one
  // Where the ball crosses the racket plane when the player stands at `stance`, and whether he can get there in time.
  const arrivalAt = (stance: number): { y: number } | null => {
    const hp = predictArrival(v.ball, v, NET_SPEC, 3, v.surface, side, stance + planeOff, false);
    if (!hp) return null;
    if (hp.y < PLAYER.minHeight || hp.y > PLAYER.maxHeight) return null;
    if (Math.abs(hp.z) > space.zLimit + cfg.offset) return null;
    // He meets the ball if he is inside the racket box (reachX before the stance) when the ball crosses the plane.
    const box = Math.sqrt((2 * PLAYER.reachX) / rates.brake);
    return settleTime(playerX, auto.vx, stance, cfg.speed, rates, DT) - box <= hp.t + 0.05 ? hp : null;
  };
  const comfy = (y: number): boolean => y >= cfg.comfortMin && y <= cfg.comfortMax;
  const short = side === 0 ? -landing.x < cfg.shortX : landing.x < cfg.shortX;
  if (short && !v.isServe) {
    for (let m = cfg.shortMarginMin; m <= cfg.shortMarginMax + 1e-9; m += cfg.shortMarginStep) {
      const raw = landing.x + sgn * m - planeOff; // stance so the racket meets the ball m metres after the bounce
      const stance = side === 0 ? clamp(raw, homeX, fwd) : clamp(raw, fwd, homeX);
      if (arrivalAt(stance)) {
        auto.stanceX = stance;
        return;
      }
    }
    return;
  }
  const home = arrivalAt(homeX);
  if (home && comfy(home.y)) return; // comfortable on the baseline: stay home in depth
  // Deep, skidding or kick ball: back up in small steps inside the run-off. Take the first comfortable stance,
  // or the first playable one when the ball never gets comfortable (the baseline would not be playable at all).
  let fallback = 0;
  for (let d = cfg.stanceStep; d <= Math.abs(back - homeX) + 1e-9; d += cfg.stanceStep) {
    const stance = clamp(homeX + sgn * d, Math.min(back, homeX), Math.max(back, homeX));
    const hp = arrivalAt(stance);
    if (!hp) continue;
    if (comfy(hp.y)) {
      auto.stanceX = stance;
      return;
    }
    if (!home && !fallback) fallback = stance;
  }
  if (!home && fallback) auto.stanceX = fallback;
}

/**
 * Full automatic movement (lateral + depth) for the phone player. Returns the new player position.
 * move / moveX !== 0 (arrow keys) override that axis; slow (< 1) scales the speed (e.g. while charging a shot);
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
  const boost = auto.burstT > 0 ? cfg.accelPeak / cfg.accel : 1;
  const rates = autoRates(v.surface, vig, boost);

  if (!v.incoming) {
    auto.planId = -1;
  } else if (auto.planId !== v.ballId) {
    auto.planId = v.ballId;
    startBall(auto, playerZ);
    auto.stanceX = homeX;
    auto.shortDecided = false;
    auto.targetX = playerX; // split-step: hold the depth while reacting
  }

  const active = v.incoming && auto.planId === v.ballId;
  let wantX = homeX;
  if (active) {
    if (auto.reactT > 0) {
      auto.reactT -= dt;
      if (auto.reactT <= 0) auto.burstT = cfg.splitBurst; // split step landed: ready for a stronger first push
      wantX = playerX;
    } else {
      auto.repredictT -= dt;
      if (auto.repredictT <= 0) {
        auto.repredictT = 0.2;
        if (!auto.shortDecided) {
          auto.shortDecided = true;
          planStance(auto, playerX, v, side, homeX, planeOff, space);
        }
        const plane = auto.stanceX + planeOff;
        let hp = predictArrival(v.ball, v, NET_SPEC, 5, v.surface, side, plane, false);
        const past = side === 0 ? v.ball.p.x < plane : v.ball.p.x > plane; // already bounced behind the racket plane
        if (v.bounces >= 1 && past) hp = null;
        const playable = hp && hp.y >= PLAYER.minHeight && hp.y <= PLAYER.maxHeight && Math.abs(hp.z) <= zLim + cfg.offset;
        applyPrediction(auto, playerZ, hp, v, zLim, maxV, rates, dt);
        if (playable) auto.targetX = auto.stanceX;
        else {
          auto.targetX = homeX;
          auto.stanceX = homeX;
        }
      }
      wantX = auto.targetX;
    }
  } else {
    auto.targetX = homeX;
  }

  const nextZ = stepLateral(auto, playerZ, move, v, dt, zLim, scale, rates, active);
  if (auto.burstT > 0) auto.burstT = Math.max(0, auto.burstT - dt);

  // Depth: manual keys win; otherwise the brake-curve controller toward wantX (stance or home).
  const lo = side === 0 ? space.xMin : AI.net.minX;
  const hi = side === 0 ? PLAYER.xMax : -space.xMin; // A6: the far human may also retreat into the run-off
  let nextX: number;
  if (moveX !== 0) {
    auto.vx = 0;
    nextX = clamp(playerX + moveX * PLAYER.speed * scale * dt, lo, hi);
  } else if (!active) {
    const dir = Math.sign(homeX - playerX);
    if (dir === 0) {
      auto.vx = 0;
      nextX = homeX;
    } else if (auto.vx * dir < 0) {
      // Still moving away from home after the shot: brake to the natural stop point first, then walk home.
      const stopX = clamp(playerX + (Math.sign(auto.vx) * auto.vx * auto.vx) / (2 * rates.brake), lo, hi);
      const s = stepAxis(playerX, auto.vx, stopX, maxV, rates, dt);
      auto.vx = s.v;
      nextX = clamp(s.p, lo, hi);
    } else {
      // No ball to play (after the shot, or a new point): accelerate toward home and stop there (walking speed).
      const top = PLAYER.speed * scale;
      const s = stepSpeed(playerX, auto.vx, dir * top, top, rates, dt);
      if ((homeX - s.p) * dir <= 0) {
        auto.vx = 0;
        nextX = homeX;
      } else {
        auto.vx = s.v;
        nextX = clamp(s.p, lo, hi);
      }
    }
  } else {
    const s = stepAxis(playerX, auto.vx, wantX, maxV, rates, dt);
    auto.vx = s.v;
    nextX = clamp(s.p, lo, hi);
  }
  return { x: nextX, z: nextZ };
}
