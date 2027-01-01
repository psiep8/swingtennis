import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DT } from '../src/sim/ball.ts';
import { ASSIST, INDICATORS, PLAYER, SHOT } from '../src/config.ts';
import { AI_X } from '../src/sim/ai.ts';
import { drainMatchEvents, newMatchState, stepMatch, type MatchInput, type MatchState } from '../src/sim/match.ts';
import { aimTarget, humanAimError } from '../src/sim/matchShots.ts';
import { solveShot } from '../src/sim/shot.ts';
import { errorMul } from '../src/sim/stamina.ts';
import { aimCue, CUE_COLORS, powerCue, timingCue } from '../src/sim/indicators.ts';
import { SHOT_FEEDBACK } from '../src/ui/hud.ts';
import {
  DEFAULT_SETTINGS,
  INDICATOR_LABEL,
  INDICATOR_ORDER,
  menuKey,
  menuRows,
  newPausedMenu,
  type MenuState,
} from '../src/ui/menu.ts';
import type { Difficulty } from '../src/sim/ai.ts';

// G2 (docs/CONTINUAZIONE.md, Parte A §5): in-field indicators — time ring at the feet, power arc around it, ground
// reticle whose size is the predicted error of the shot, colour-blind shapes. The pure module is src/sim/indicators.ts;
// the drawing (src/render/shotCues.ts) and the hit note are checked in the browser.

const NO_INPUT: MatchInput = { move: 0, moveX: 0, auto: false, swing: false };
const HOLD: MatchInput = { ...NO_INPUT, hold: true, shot: 'topspin' };

/** Incoming topspin ball from the far baseline at `speed` m/s, bouncing at (x = -10.4, z = zTarget). */
function incoming(speed: number, zTarget: number, difficulty: Difficulty = 'normal'): MatchState {
  const s = newMatchState(1, difficulty, 1, 'hard', false, false);
  const contact = { x: AI_X - 0.3, y: 0.95, z: 0 };
  const spin = { x: 0, y: 0, z: SHOT.topspin };
  const v = solveShot({ contact, target: { x: -10.4, z: zTarget }, speed, spin, surface: 'hard' });
  assert.ok(v, `solver: ball at ${speed} m/s reaches z = ${zTarget}`);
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

/** Hold the shot key on `start` until the timing prediction (intent.relT) is ready; returns that live state. */
function liveHold(speed: number, zTarget: number, difficulty: Difficulty = 'normal'): MatchState {
  const s = incoming(speed, zTarget, difficulty);
  for (let i = 0; i < 240 * 2; i++) {
    stepMatch(s, HOLD, DT);
    drainMatchEvents(s);
    if (s.holding && s.hooked && Number.isFinite(s.intent.relT) && s.intent.targetId === s.ballId) return s;
  }
  assert.fail('never reached a live hold with a timing prediction');
}

test('G2 time ring: stages and shapes follow the release windows; the ring shrinks to the fixed circle at t*', () => {
  const live = liveHold(25, 0, 'normal');
  assert.ok(timingCue(live).show, 'ring shown while holding with a playable ball coming');
  assert.ok(timingCue(live).ring < 1, 'before t* the shrinking circle is still outside the fixed one');
  const relT = live.intent.relT;
  const W = ASSIST.normal.perfectMs / 1000;
  const G = ASSIST.normal.goodMs / 1000;
  const at = (err: number) => {
    const c = structuredClone(live);
    c.t = relT + err;
    return timingCue(c);
  };
  const wait = at(-G - 0.05);
  assert.equal(wait.stage, 'wait');
  assert.equal(wait.shape, 'plain', 'grey wait: plain ring');
  assert.equal(wait.ring < 1, true);
  const soon = at(-W - 0.001);
  assert.equal(soon.stage, 'soon');
  assert.equal(soon.shape, 'dashed', 'yellow a bit early: dashed ring');
  const readyEarly = at(-W + 0.001);
  const readyLate = at(W - 0.001);
  assert.equal(readyEarly.stage, 'ready');
  assert.equal(readyLate.stage, 'ready', 'inside the perfect window is still release now');
  assert.equal(readyEarly.shape, 'solid', 'green release now: solid ring');
  assert.equal(at(-0.001).stage, 'ready', 'just before t* is the green window');
  const atRel = at(0);
  assert.equal(atRel.stage, 'ready');
  assert.equal(atRel.ring, 1, 'at t* the shrinking circle has reached the fixed circle');
  const late = at(W + 0.001);
  assert.equal(late.stage, 'late');
  assert.equal(late.shape, 'dashed', 'yellow a bit late: dashed ring');
  assert.equal(late.ring, 1, 'after t* the ring stays on the fixed circle');
  const veryLate = at(G + 0.02);
  assert.equal(veryLate.stage, 'veryLate');
  assert.equal(veryLate.shape, 'broken', 'red much too late: broken ring');
  // Ring progress: starts at the outer circle ringLead s before t*, reaches 1 at t* and never goes back.
  const half = at(-INDICATORS.ringLead / 2);
  assert.ok(Math.abs(half.ring - 0.5) < 1e-9, 'halfway at half the lead time');
  assert.equal(at(-INDICATORS.ringLead * 2).ring, 0, 'clamped at the outer circle when far');
  assert.ok(at(-0.1).ring < at(-0.05).ring && at(-0.05).ring < atRel.ring, 'the ring only grows');
  // Not holding / ball not coming from the opponent: no ring.
  const idle = structuredClone(live);
  idle.holding = false;
  assert.equal(timingCue(idle).show, false, 'no ring when no key is held');
  const own = structuredClone(live);
  own.lastHitBy = 0;
  assert.equal(timingCue(own).show, false, 'no ring when the ball is not coming from the opponent');
  const swinging = structuredClone(live);
  swinging.swingT = 0.02;
  assert.equal(timingCue(swinging).show, false, 'no ring once the swing has started');
  // Colour-blind check: the palette carries green (ready), yellow (soon / late), red (very late) on distinct stages.
  for (const k of ['wait', 'soon', 'ready', 'late', 'veryLate'] as const) assert.match(CUE_COLORS.ring[k], /^#[0-9a-f]{6}$/);
  assert.notEqual(CUE_COLORS.ring.ready, CUE_COLORS.ring.veryLate);
});

test('G2 time ring: a real flight shows wait -> soon -> ready (Normale); Reale goes on to late -> veryLate', () => {
  const seen = (difficulty: Difficulty, zTarget: number): { stages: string[]; last: string } => {
    const s = incoming(25, zTarget, difficulty);
    const stages: string[] = [];
    let last = '';
    for (let i = 0; i < 240 * 4; i++) {
      stepMatch(s, HOLD, DT);
      const e = drainMatchEvents(s);
      const cue = timingCue(s);
      if (cue.show) {
        last = cue.stage;
        if (stages[stages.length - 1] !== cue.stage) stages.push(cue.stage);
        // Shapes always agree with the stage.
        assert.equal(cue.shape, cue.stage === 'wait' ? 'plain' : cue.stage === 'ready' ? 'solid' : cue.stage === 'veryLate' ? 'broken' : 'dashed');
      }
      if (e.some((x) => x.type === 'hit' && x.by === 0)) break;
      if (s.phase !== 'rally') break;
    }
    return { stages, last };
  };
  const normal = seen('normal', 0);
  assert.deepEqual(normal.stages, ['wait', 'soon', 'ready'], 'Normale: grey, yellow early, green, then the auto swing hits');
  const hard = seen('hard', PLAYER.auto.offset);
  assert.ok(hard.stages.includes('wait') && hard.stages.includes('soon') && hard.stages.includes('ready'), 'Reale: same first stages');
  assert.ok(hard.stages.includes('late') && hard.stages.includes('veryLate'), 'Reale: holding past t* goes yellow late then red broken');
  assert.equal(hard.stages.indexOf('ready') < hard.stages.indexOf('late'), true, 'late comes after ready');
  assert.equal(hard.stages.indexOf('late') < hard.stages.indexOf('veryLate'), true, 'very late comes after late');
});

test('G2 power arc: hold time fills the arc; white -> yellow -> orange, red above 90% (risk)', () => {
  const live = liveHold(25, 0, 'normal');
  const charge = SHOT.power.chargeTime;
  const P = INDICATORS.power;
  const at = (power: number) => {
    const c = structuredClone(live);
    c.holding = true;
    c.holdT = power * charge;
    return powerCue(c);
  };
  const low = at(0.2);
  assert.equal(low.show, true);
  assert.equal(low.zone, 'white', 'low power: white arc');
  assert.ok(Math.abs(low.power - 0.2) < 1e-9, 'arc fill follows the hold time');
  assert.equal(at(P.yellow - 0.001).zone, 'white');
  assert.equal(at(P.yellow).zone, 'yellow');
  assert.equal(at(P.yellow + 0.15).zone, 'yellow');
  assert.equal(at(P.orange).zone, 'orange');
  assert.equal(at(P.red).zone, 'orange', '90% is still orange');
  assert.equal(at(0.95).zone, 'red', 'above 90%: red, error risk');
  assert.equal(at(1.5).power, 1, 'power clamped to 1');
  // At impact the latched power stays a moment with the same zone.
  const swung = structuredClone(live);
  swung.holding = false;
  swung.swingT = INDICATORS.flashTime * 0.5;
  swung.swingPower = 0.8;
  assert.equal(powerCue(swung).show, true, 'arc kept briefly after the impact');
  assert.equal(powerCue(swung).zone, 'orange');
  assert.equal(powerCue(swung).power, 0.8);
  swung.swingT = INDICATORS.flashTime + 0.01;
  assert.equal(powerCue(swung).show, false, 'arc gone after the flash time');
  const idle = structuredClone(live);
  idle.holding = false;
  idle.swingT = -1;
  assert.equal(powerCue(idle).show, false, 'no arc without hold or swing');
  // No arc during the serve toss (holding there charges the serve, not a rally shot); back on the serve flight.
  const serve = structuredClone(live);
  serve.phase = 'serve';
  serve.holding = true;
  serve.holdT = 0.5 * charge;
  assert.equal(powerCue(serve).show, false, 'no arc in the serve phase while holding');
  serve.holding = false;
  serve.swingT = INDICATORS.flashTime * 0.5;
  assert.equal(powerCue(serve).show, false, 'no arc flash in the serve phase');
  const receive = structuredClone(live);
  receive.phase = 'serveFlight';
  receive.holding = true;
  assert.equal(powerCue(receive).show, true, 'arc shown again on the serve flight while receiving');
  for (const k of ['white', 'yellow', 'orange', 'red'] as const) assert.match(CUE_COLORS.power[k], /^#[0-9a-f]{6}$/);
});

test('G2 ground reticle: size from the predicted error (same formula as the shot, no random draw); green small, red big', () => {
  const live = liveHold(25, 1.5, 'normal'); // ball 1.5 m to the side: hooked in Normale
  const cue0 = aimCue(live);
  assert.ok(cue0.show, 'reticle shown while aimed inside the hook');
  assert.deepEqual(aimCue(live), cue0, 'same state -> same reticle (no random draw)');
  const tgt = aimTarget(live.aimX, live.aimY, live.holdShot);
  assert.ok(Math.abs(cue0.x - tgt.x) < 1e-9 && Math.abs(cue0.z - tgt.z) < 1e-9, 'reticle on the aimed target');
  const A = INDICATORS.aim;
  const check = (c: typeof cue0) => {
    assert.ok(c.radius >= A.rMin - 1e-9 && c.radius <= A.rMax + 1e-9, `radius ${c.radius} inside ${A.rMin}..${A.rMax}`);
    const zone = c.sigma <= A.precise ? 'precise' : c.sigma <= A.risky ? 'medium' : 'risky';
    assert.equal(c.zone, zone, 'zone from the sigma thresholds');
    assert.equal(c.shape, zone === 'precise' ? 'solid' : zone === 'medium' ? 'dashed' : 'broken', 'colour-blind shape');
  };
  check(cue0);
  // Perfect timing at low power: small green solid reticle at the minimum radius.
  const good = structuredClone(live);
  good.t = good.intent.relT;
  good.holdT = 0.16 * SHOT.power.chargeTime; // power 0.16
  const cueGood = aimCue(good);
  assert.ok(cueGood.show);
  check(cueGood);
  assert.equal(cueGood.zone, 'precise', `perfect timing, low power: green (sigma ${cueGood.sigma.toFixed(3)} m)`);
  assert.equal(cueGood.shape, 'solid');
  assert.equal(cueGood.radius, A.rMin, 'at or below the precise sigma the reticle has the minimum size');
  // Same timing formula as matchShots: direct check against humanAimError on the state's contact quality.
  // (aimCue computes the quality from the predicted contact: monotonic in the release error and in the power.)
  const early = structuredClone(good);
  early.t = early.intent.relT - 0.30;
  const cueEarly = aimCue(early);
  check(cueEarly);
  assert.ok(cueEarly.sigma > cueGood.sigma, 'early release -> bigger error');
  assert.ok(cueEarly.radius > cueGood.radius, 'bigger error -> bigger reticle');
  const strong = structuredClone(good);
  strong.holdT = SHOT.power.chargeTime; // full power
  const cueStrong = aimCue(strong);
  check(cueStrong);
  assert.ok(cueStrong.sigma > cueGood.sigma, 'more power -> bigger error');
  // Late and hard: error above the reference -> maximum size, red broken.
  const bad = structuredClone(live);
  bad.t = bad.intent.relT - 0.35;
  bad.holdT = 0.95 * SHOT.power.chargeTime;
  const cueBad = aimCue(bad);
  check(cueBad);
  assert.equal(cueBad.zone, 'risky', `big error: red (sigma ${cueBad.sigma.toFixed(3)} m)`);
  assert.equal(cueBad.shape, 'broken');
  assert.equal(cueBad.radius, A.rMax, 'error at or above the reference -> maximum size');
  // Steering the aim moves the reticle on the ground (lateral z; depth x depends on the shot).
  const left = structuredClone(good);
  const right = structuredClone(good);
  left.aimX = -0.8;
  right.aimX = 0.8;
  assert.ok(aimCue(left).z < cueGood.z && cueGood.z < aimCue(right).z, 'aim cursor steers the reticle left / right');
  assert.ok(Math.abs(cueGood.x - 9.05) < 0.01, 'topspin aimed at the middle lands deep near the far baseline');
  // G7: hidden while the aim is not active, visible as soon as it is (inside the hook, even without holding).
  const noAim = structuredClone(live);
  noAim.hooked = false;
  noAim.aimActive = false;
  assert.equal(aimCue(noAim).show, false, 'no reticle when the aim is not active');
  const notAiming = structuredClone(live);
  notAiming.holding = false;
  notAiming.intent.armed = false;
  assert.equal(aimCue(notAiming).show, true, 'reticle visible as soon as the aim is active, even without holding');
  // humanAimError itself: monotonic in timing and power, same base as the shot.
  const q1 = { q: 1, qTime: 1, qHeight: 1, qLateral: 1 };
  const hs = { power: 0.3, aimX: 0, aimY: 0, dev: 0 };
  const s0 = humanAimError(good, 0, q1, hs);
  const s1 = humanAimError(good, 0, q1, { ...hs, dev: 0.4 });
  const s2 = humanAimError(good, 0, q1, { ...hs, power: 0.9 });
  const stam = errorMul(good.stamina[0]);
  assert.ok(Math.abs(s0 - SHOT.aim.baseError * (1 + 0.3 * 0.3 * 0.8) * stam) < 1e-9, 'perfect timing, centred, fresh: base error × power factor');
  assert.ok(s1 > s0 && s2 > s0, 'worse timing and more power both increase the error');
  for (const k of ['precise', 'medium', 'risky'] as const) assert.match(CUE_COLORS.aim[k], /^#[0-9a-f]{6}$/);
});

test('G2 ground reticle: medium error is a yellow dashed reticle', () => {
  const live = liveHold(25, 1.5, 'normal');
  const base = structuredClone(live);
  base.t = base.intent.relT; // perfect timing: only the power moves the predicted error
  const A = INDICATORS.aim;
  let medium: ReturnType<typeof aimCue> | null = null;
  for (let p = 0; p <= 1.0001 && !medium; p += 0.01) {
    const c = structuredClone(base);
    c.holdT = p * SHOT.power.chargeTime;
    const cue = aimCue(c);
    assert.ok(cue.show);
    if (cue.sigma > A.precise && cue.sigma <= A.risky) medium = cue;
  }
  assert.ok(medium, 'some power gives an error sigma in the medium band');
  assert.equal(medium.zone, 'medium');
  assert.equal(medium.shape, 'dashed', 'yellow medium: dashed reticle');
  assert.ok(medium.radius > A.rMin && medium.radius < A.rMax, 'medium reticle between the minimum and the maximum size');
  assert.equal(CUE_COLORS.aim.medium, '#ffe66b');
  assert.equal(CUE_COLORS.aim.medium, CUE_COLORS.ring.soon, 'same yellow as the ring early stage');
});

test('G2 armed command: released early, the ring is off and the reticle uses the latched power and timing', () => {
  const s = incoming(25, 1.5, 'normal');
  let armedAt = -1;
  // Hold until 0.3 s before the ideal release, then release the key: the command waits in memory (armed).
  for (let i = 0; i < 240 * 3 && armedAt < 0; i++) {
    const relT = s.intent.relT;
    const ready = s.holding && s.hooked && Number.isFinite(relT) && s.intent.targetId === s.ballId && relT - s.t <= 0.3;
    if (ready) {
      stepMatch(s, { ...NO_INPUT, swing: true, shot: 'topspin' }, DT);
      if (s.intent.armed) armedAt = s.t;
    } else stepMatch(s, HOLD, DT);
    drainMatchEvents(s);
  }
  assert.ok(armedAt >= 0, 'early release leaves the command armed');
  assert.equal(s.holding, false, 'key no longer held');
  assert.equal(s.swingT, -1, 'the swing has not started yet');
  const cue = aimCue(s);
  assert.equal(cue.show, true, 'armed command still shows the ground reticle');
  assert.equal(timingCue(s).show, false, 'ring off: the key is no longer held');
  assert.ok(s.intent.power > 0.2, 'power latched at the early release');
  assert.ok(s.intent.relErr < 0, 'negative release error latched at the early release');
  // The reticle comes from the latched power / error, not from the live hold time.
  const noHold = structuredClone(s);
  noHold.holdT = 0;
  assert.deepEqual(aimCue(noHold), cue, 'holdT is ignored once armed');
  const lowPower = structuredClone(s);
  lowPower.intent.power = 0.05;
  assert.ok(aimCue(lowPower).sigma < cue.sigma, 'lower latched power -> smaller reticle error');
  const onTime = structuredClone(s);
  onTime.intent.relErr = 0;
  assert.ok(aimCue(onTime).sigma < cue.sigma, 'better latched timing -> smaller reticle error');
  const gone = structuredClone(s);
  gone.intent.armed = false;
  assert.equal(aimCue(gone).show, true, 'G7: inside the hook the reticle stays visible as soon as the aim is active');
  const noAim = structuredClone(gone);
  noAim.hooked = false;
  noAim.aimActive = false;
  assert.equal(aimCue(noAim).show, false, 'no reticle once the aim is no longer active');
});

test('G2 menu setting Indicatori: Completi / Minimi / Nessuno, default Completi, remembered in the settings', () => {
  assert.deepEqual(INDICATOR_ORDER, ['full', 'min', 'none']);
  assert.deepEqual(INDICATOR_ORDER.map((k) => INDICATOR_LABEL[k]), ['Completi', 'Minimi', 'Nessuno']);
  assert.equal(DEFAULT_SETTINGS.indicators, 'full');
  const base = { players: 1, difficulty: 'normal', real: false, surface: 'hard', quality: 'auto', opponent: 'donna', timeOfDay: 'giorno', format: '3set' } as const;
  let state: MenuState = newPausedMenu({ ...base });
  const press = (m: MenuState, ...keys: ('down' | 'left' | 'right' | 'ok')[]) => {
    let st = m;
    for (const k of keys) st = menuKey(st, k).menu;
    return st;
  };
  state = press(state, 'down', 'ok'); // Impostazioni
  const row = menuRows(state).findIndex((r) => r.kind === 'option' && r.id === 'indicators');
  assert.ok(row >= 0, 'Indicatori row in the settings');
  const valueOf = (st: MenuState): string | undefined => {
    const r = menuRows(st)[row]!;
    return r.kind === 'option' ? r.value : undefined;
  };
  const r0 = menuRows(state)[row]!;
  assert.equal(r0.kind === 'option' && r0.label, 'Indicatori');
  assert.equal(valueOf(state), 'Completi');
  const onView = menuKey(state, 'down').menu;
  const viewRow = menuRows(onView)[onView.row]!;
  assert.equal(viewRow.kind !== 'header' && viewRow.id, 'view', 'the row after Volume is Vista');
  let s = menuKey(onView, 'down').menu;
  const indRow = menuRows(s)[s.row]!;
  assert.equal(indRow.kind !== 'header' && indRow.id, 'indicators', 'the row after Vista is Indicatori');
  assert.equal(s.settings.indicators, 'full', 'moving onto the row changes nothing');
  s = menuKey(s, 'right').menu;
  assert.equal(s.settings.indicators, 'min', 'right: Minimi');
  assert.equal(valueOf(s), 'Minimi');
  s = menuKey(s, 'right').menu;
  assert.equal(s.settings.indicators, 'none', 'right: Nessuno');
  s = menuKey(s, 'right').menu;
  assert.equal(s.settings.indicators, 'full', 'cycles back to Completi');
  s = menuKey(s, 'left').menu;
  assert.equal(s.settings.indicators, 'none', 'left goes backwards');
  // Other settings are untouched by the indicator cycling.
  assert.equal(s.settings.volume, DEFAULT_SETTINGS.volume);
  assert.equal(s.settings.view, DEFAULT_SETTINGS.view);
});

test('G2 impact feedback: the full-screen colour wash is softened (still increasing by how bad the shot was)', () => {
  const tones = ['perfect', 'good', 'weak', 'bad'] as const;
  const fb = tones.map((t) => SHOT_FEEDBACK[t]);
  for (let i = 1; i < fb.length; i++) {
    assert.ok(fb[i]!.alpha > fb[i - 1]!.alpha, 'alpha strictly increasing');
    assert.ok(fb[i]!.shakePx > fb[i - 1]!.shakePx && fb[i]!.cameraKick > fb[i - 1]!.cameraKick, 'vibration and jolt unchanged');
  }
  assert.ok(fb.every((f) => f.alpha <= 0.1 && f.alpha > 0), 'wash alpha at most 0.1 (G2 softens the old 0.10..0.18)');
  assert.equal(new Set(fb.map((f) => f.color)).size, 4, 'four distinct colours');
});
