// GIO-4 (docs/PIANO-G9.md §3): the aim error is an ellipse on the ground (wider sideways than deep) that grows
// with running, lunge, power, difficult incoming ball and fatigue. Checked on the formula, on real shots through
// the ball physics and on the ground reticle (sim + drawing values, no WebGL needed).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BALL_RADIUS, DT, SURFACES, stepWithNet } from '../src/sim/ball.ts';
import { INDICATORS, NET_SPEC, PLAYER, SHOT } from '../src/config.ts';
import { aimEllipse, aimRun, aimSigma, aimStretch } from '../src/sim/aimError.ts';
import { AI_X } from '../src/sim/ai.ts';
import { aimCue } from '../src/sim/indicators.ts';
import { drainMatchEvents, newMatchState, stepMatch, type MatchInput, type MatchState } from '../src/sim/match.ts';
import { aimTarget, hitBall, type HumanShot } from '../src/sim/matchShots.ts';
import { hitQuality } from '../src/sim/rules.ts';
import { solveShot } from '../src/sim/shot.ts';
import { errorMul } from '../src/sim/stamina.ts';
import { createShotCues } from '../src/render/shotCues.ts';

const SW = PLAYER.swing;
const NO_INPUT: MatchInput = { move: 0, moveX: 0, auto: false, swing: false };
const HOLD: MatchInput = { ...NO_INPUT, hold: true, shot: 'topspin' };

/** Contact quality of a player standing at z = 0: ball at `ballZ` (default the comfortable offset), ideal plane. */
function standingQ(opts: { ballZ?: number; speed?: number; deep?: number } = {}) {
  return hitQuality(SW.contactSweet, PLAYER.sweetHeight, opts.ballZ ?? PLAYER.auto.offset, 0, {
    ballX: PLAYER.x + PLAYER.contactX + (opts.deep ?? 0),
    playerX: PLAYER.x,
    speed: opts.speed ?? 0,
    ballDiff: 0,
  });
}

type Landing = { x: number; z: number; net: boolean; out: boolean };

/** Fly a copy of the ball through the real physics and net: first bounce, or the net. */
function flyLanding(s: MatchState): Landing | null {
  const b = { p: { ...s.ball.p }, v: { ...s.ball.v }, w: { ...s.ball.w } };
  for (let i = 0; i < 240 * 6; i++) {
    const r = stepWithNet(b, SURFACES[s.surface], NET_SPEC, () => 0.5, DT);
    if (r.net === 'net') return { x: 0, z: 0, net: true, out: false };
    if (r.bounced) {
      const out = b.p.x > 11.885 + BALL_RADIUS || b.p.x < 0 || Math.abs(b.p.z) > 4.115 + BALL_RADIUS;
      return { x: b.p.x, z: b.p.z, net: false, out };
    }
  }
  return null;
}

/** One topspin shot through hitBall with a given contact quality, ball at `ballZ`, aim at the middle target. */
function shoot(seed: number, q: ReturnType<typeof standingQ>, ballZ: number, hs: HumanShot = { power: 0.5, aimX: 0, aimY: 0, dev: 0 }): MatchState {
  const s = newMatchState(seed, 'normal');
  s.phase = 'rally';
  s.isServe = false;
  s.lastHitBy = 1;
  s.bounces = 1;
  s.playerX = PLAYER.x;
  s.playerZ = 0;
  s.ball = { p: { x: PLAYER.x + PLAYER.contactX, y: PLAYER.sweetHeight, z: ballZ }, v: { x: -0.2, y: 0, z: 0 }, w: { x: 0, y: 0, z: 0 } };
  s.prev = { p: { ...s.ball.p }, v: { ...s.ball.v }, w: { ...s.ball.w } };
  hitBall(s, 0, q, 'topspin', hs);
  return s;
}

/** Root-mean-square miss (m) from the aimed point over `n` seeds: depth (x), lateral (z) and total. */
function scatter(q: ReturnType<typeof standingQ>, ballZ: number, n = 1000): { depth: number; lateral: number; total: number } {
  const tgt = aimTarget(0, 0, 'topspin');
  let sx = 0;
  let sz = 0;
  for (let seed = 1; seed <= n; seed++) {
    const land = flyLanding(shoot(seed, q, ballZ));
    assert.ok(land && !land.net && !land.out, `seed ${seed}: the ball lands in court`);
    sx += (land.x - tgt.x) ** 2;
    sz += (land.z - tgt.z) ** 2;
  }
  return { depth: Math.sqrt(sx / n), lateral: Math.sqrt(sz / n), total: Math.sqrt((sx + sz) / n) };
}

/** Incoming topspin ball from the far baseline at `speed` m/s, bouncing at (x = -10.4, z = zTarget). */
function incoming(speed: number, zTarget: number): MatchState {
  const s = newMatchState(1, 'normal', 1, 'hard', false, false);
  const contact = { x: AI_X - 0.3, y: 0.95, z: 0 };
  const spin = { x: 0, y: 0, z: SHOT.topspin };
  const v = solveShot({ contact, target: { x: -10.4, z: zTarget }, speed, spin, surface: 'hard' });
  assert.ok(v, 'solver: ball reaches the target');
  s.phase = 'rally';
  s.isServe = false;
  s.lastHitBy = 1;
  s.bounces = 0;
  s.playerX = PLAYER.x;
  s.playerZ = 0;
  s.ball = { p: { ...contact }, v, w: { ...spin } };
  s.prev = { p: { ...contact }, v: { ...v }, w: { ...spin } };
  return s;
}

test('GIO-4 error model: one sigma times an ellipse (wider sideways), growing with running, lunge, power, hard ball and fatigue', () => {
  const s = newMatchState(1, 'normal');
  const q0 = standingQ();
  const extra = { ballDiff: 0, prep: 0.5 };
  const base = aimEllipse(s, 0, q0, 0.5, 0, 1, extra);
  assert.ok(base.sz > base.sx, `the error ellipse is wider sideways than deep: sx ${base.sx.toFixed(4)} m, sz ${base.sz.toFixed(4)} m`);
  assert.ok(Math.abs(base.sz - base.sigma * SHOT.aim.ellipse.lateral) < 1e-12 && Math.abs(base.sx - base.sigma * SHOT.aim.ellipse.depth) < 1e-12, 'semi-axes = sigma x ellipse shares');
  assert.ok(Math.abs(base.sigma - aimSigma(s, 0, q0, 0.5, 0, 1, extra)) < 1e-12, 'aimEllipse sigma is aimSigma');
  assert.deepEqual(aimEllipse(s, 0, q0, 0.5, 0, 1, extra), base, 'same inputs -> same ellipse (no random draw)');
  // Set and still at the comfortable offset, ideal plane, fresh: neither running nor lunge adds anything.
  assert.equal(aimRun(q0), 0);
  assert.equal(aimStretch(q0), 0);
  // Old formula for a centred ideal still hit (all scores 1) is unchanged: base x difficulty x power.
  const q1 = { q: 1, qTime: 1, qHeight: 1, qLateral: 1 };
  const plain = SHOT.aim.baseError * SHOT.aim.difficulty.normal * (1 + 0.25 * 0.8);
  assert.ok(Math.abs(aimSigma(s, 0, q1, 0.5, 0, 1) - plain) < 1e-12, 'centred still hit: pre-GIO-4 base formula');
  // Five factors that grow the ellipse.
  const grow: Record<string, { e: typeof base; ratio: number; want: number }> = {};
  const qRun = standingQ({ speed: PLAYER.speed });
  grow.run = { e: aimEllipse(s, 0, qRun, 0.5, 0, 1, extra), ratio: 0, want: 1 + SHOT.aim.runGain };
  grow.run.ratio = grow.run.e.sigma / base.sigma;
  assert.equal(aimRun(qRun), 1);
  const qHalf = standingQ({ speed: PLAYER.speed * 0.5 });
  const half = aimEllipse(s, 0, qHalf, 0.5, 0, 1, extra);
  assert.ok(Math.abs(aimRun(qHalf) - 0.5) < 1e-12 && Math.abs(half.sigma / base.sigma - (1 + SHOT.aim.runGain * 0.25)) < 1e-9, 'running grows with the square of the speed share');
  const qLunge = standingQ({ ballZ: PLAYER.reachZ, deep: -PLAYER.reachX });
  grow.lunge = { e: aimEllipse(s, 0, qLunge, 0.5, 0, 1, extra), ratio: 0, want: 1 + SHOT.aim.stretchGain };
  grow.lunge.ratio = grow.lunge.e.sigma / base.sigma;
  assert.equal(aimStretch(qLunge), 1, 'ball at the reach edge: full lunge');
  const discomfort0 = 1 + SHOT.aim.discomfortHeight * (1 - q0.qHeight) + SHOT.aim.discomfortLateral * (1 - q0.qLateral);
  const discomfortLunge = 1 + SHOT.aim.discomfortHeight * (1 - qLunge.qHeight) + SHOT.aim.discomfortLateral * (1 - qLunge.qLateral);
  grow.lunge.want = (discomfortLunge / discomfort0) * (1 + SHOT.aim.stretchGain);
  grow.power = { e: aimEllipse(s, 0, q0, 1, 0, 1, extra), ratio: 0, want: (1 + 0.8) / (1 + 0.25 * 0.8) };
  grow.power.ratio = grow.power.e.sigma / base.sigma;
  grow.hardBall = { e: aimEllipse(s, 0, q0, 0.5, 0, 1, { ...extra, ballDiff: 0.8 }), ratio: 0, want: 1 + SHOT.aim.ballHard * 0.8 };
  grow.hardBall.ratio = grow.hardBall.e.sigma / base.sigma;
  const tired = structuredClone(s);
  tired.stamina[0] = 0;
  grow.fatigue = { e: aimEllipse(tired, 0, q0, 0.5, 0, 1, extra), ratio: 0, want: errorMul(0) };
  grow.fatigue.ratio = grow.fatigue.e.sigma / base.sigma;
  for (const [name, g] of Object.entries(grow)) {
    assert.ok(g.e.sz > base.sz && g.e.sx > base.sx, `${name}: the ellipse grows on both axes (sz ${base.sz.toFixed(4)} -> ${g.e.sz.toFixed(4)} m)`);
    assert.ok(Math.abs(g.ratio - g.want) < 1e-9, `${name}: multiplier ${g.ratio.toFixed(4)} = ${g.want.toFixed(4)}`);
  }
  // A depth lunge alone (contact deep in the racket box) also stretches the ellipse.
  const qDeep = standingQ({ deep: PLAYER.reachX });
  assert.ok(aimStretch(qDeep) > 0.99, `depth edge of the racket box: lunge ${aimStretch(qDeep).toFixed(2)}`);
  assert.ok(aimEllipse(s, 0, qDeep, 0.5, 0, 1, extra).sz > base.sz, 'deep contact stretches the error too');
});

test('GIO-4 real shots: lateral scatter is wider than depth scatter and grows with running and lunge', () => {
  const q0 = standingQ();
  const still = scatter(q0, PLAYER.auto.offset);
  assert.ok(still.lateral / still.depth > 1.2, `landing scatter is wider sideways: lateral ${still.lateral.toFixed(3)} m vs depth ${still.depth.toFixed(3)} m`);
  const run = scatter(standingQ({ speed: PLAYER.speed }), PLAYER.auto.offset);
  const runRatio = run.total / still.total;
  assert.ok(runRatio > 1.15 && runRatio < 1.65, `running at full speed widens the scatter by about 1 + runGain: x ${runRatio.toFixed(2)} (still ${still.total.toFixed(3)} m, run ${run.total.toFixed(3)} m)`);
  const lunge = scatter(standingQ({ ballZ: PLAYER.reachZ, deep: -PLAYER.reachX }), PLAYER.reachZ);
  const lungeRatio = lunge.total / still.total;
  assert.ok(lungeRatio > 1.4 && lungeRatio < 2.2, `full lunge widens the scatter far more: x ${lungeRatio.toFixed(2)} (lunge ${lunge.total.toFixed(3)} m)`);
  // The lateral axis grows with the run too, not only the total.
  assert.ok(run.lateral > still.lateral * 1.15, `running widens the lateral axis: ${still.lateral.toFixed(3)} -> ${run.lateral.toFixed(3)} m`);
});

test('GIO-4 reticle: the ground ellipse is wider sideways, grows with running and with a stretched stance, and is drawn as an ellipse', () => {
  // Live hold in Normale with a ball 1.5 m to the side: hooked, assist on the feet.
  const live = incoming(25, 1.5);
  let held: MatchState | null = null;
  for (let i = 0; i < 240 * 2 && !held; i++) {
    stepMatch(live, HOLD, DT);
    drainMatchEvents(live);
    if (live.holding && live.hooked && Number.isFinite(live.intent.relT) && live.intent.targetId === live.ballId) held = live;
  }
  assert.ok(held, 'reached a live hold inside the hook');
  const good = structuredClone(held!);
  good.t = good.intent.relT; // perfect timing
  good.holdT = 0.16 * SHOT.power.chargeTime; // low power
  const A = INDICATORS.aim;
  const set = structuredClone(good);
  set.moveHelp = 'full';
  set.hooked = false;
  set.auto.vx = 0;
  set.auto.vz = 0;
  const cueSet = aimCue(set);
  assert.ok(cueSet.show, 'reticle shown while the aim is active');
  assert.ok(cueSet.rz === cueSet.radius && cueSet.rx < cueSet.rz, `reticle ellipse wider sideways: rx ${cueSet.rx.toFixed(3)} m, rz ${cueSet.rz.toFixed(3)} m`);
  assert.ok(Math.abs(cueSet.rx / cueSet.rz - SHOT.aim.ellipse.depth / SHOT.aim.ellipse.lateral) < 1e-12, 'reticle has the error ellipse proportions');
  assert.ok(cueSet.rz >= A.rMin && cueSet.rz <= A.rMax && cueSet.zone === 'precise', `set, low power, perfect timing: small green reticle (rz ${cueSet.rz.toFixed(3)} m)`);
  // Running widens the reticle by the run gain.
  const running = structuredClone(set);
  running.auto.vx = PLAYER.speed;
  const cueRun = aimCue(running);
  assert.ok(Math.abs(cueRun.sigma / cueSet.sigma - (1 + SHOT.aim.runGain)) < 1e-9, 'running reticle grows by 1 + runGain');
  assert.ok(cueRun.rx > cueSet.rx && cueRun.rz > cueSet.rz, 'both ellipse axes grow with the run');
  // Manual help, feet far off the ball line: stretched reach (lunge), the ellipse grows a lot.
  const out = structuredClone(good);
  out.moveHelp = 'manual';
  out.hooked = false;
  out.playerZ = 0;
  out.auto.vx = 0;
  out.auto.vz = 0;
  const cueOut = aimCue(out);
  assert.ok(cueOut.show && cueOut.sigma > cueSet.sigma * 1.5, `stretched stance grows the reticle: sigma ${cueSet.sigma.toFixed(3)} -> ${cueOut.sigma.toFixed(3)} m`);
  assert.ok(cueOut.rx > cueSet.rx && cueOut.rz > cueSet.rz, 'both ellipse axes grow with the lunge');
  // Drawing: the ground mesh receives the two semi-axes (depth along x, lateral along z).
  const cues = createShotCues(new THREE.Scene());
  cues.update({
    mode: 'full', show: true, feetX: PLAYER.x, feetZ: 0,
    ring: { show: false, stage: 'wait', shape: 'plain', ring: 0 },
    arc: { show: false, power: 0, zone: 'white' },
    reticle: cueOut,
    flash: null,
  });
  const d = cues.debug();
  assert.ok(d.reticle !== 'off' && d.reticleRz === cueOut.rz && d.reticleRx === cueOut.rx && d.reticleRx < d.reticleRz, `drawing gets the ellipse axes: rx ${d.reticleRx.toFixed(3)} m, rz ${d.reticleRz.toFixed(3)} m`);
  // Restyle: the ground ellipse is a thin line (average 4.8-8 cm) with a small centre dot, never the old heavy band.
  assert.ok(d.reticleBand >= 0.045 && d.reticleBand <= 0.085, `thin ellipse line: average ${(d.reticleBand * 100).toFixed(1)} cm`);
  assert.ok(d.reticleDot >= 0.02 && d.reticleDot <= 0.04, `small centre dot: radius ${(d.reticleDot * 100).toFixed(1)} cm`);
  // A smaller reticle has an even thinner line; the largest one stays at the maximum thickness.
  cues.update({
    mode: 'full', show: true, feetX: PLAYER.x, feetZ: 0,
    ring: { show: false, stage: 'wait', shape: 'plain', ring: 0 },
    arc: { show: false, power: 0, zone: 'white' },
    reticle: cueSet,
    flash: null,
  });
  const small = cues.debug();
  assert.ok(small.reticleBand > 0 && small.reticleBand < d.reticleBand, `small reticle, thinner line: average ${(small.reticleBand * 100).toFixed(1)} cm vs ${(d.reticleBand * 100).toFixed(1)} cm`);
  assert.ok(A.rMin < A.rMax && A.rMax <= 0.8, `compact reticle: radius ${A.rMin}-${A.rMax} m (was 0.22-1.1 m)`);
  assert.ok(cueRun.rz <= A.rMax, 'the running reticle stays inside the compact range');
});
