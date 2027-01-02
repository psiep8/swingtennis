import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BALL_RADIUS, DT, SURFACES, stepWithNet } from '../src/sim/ball.ts';
import { NET, NET_SPEC, PAD, PLAYER } from '../src/config.ts';
import { brakeSpeed, moveRates, stepManual, stepManual2D } from '../src/sim/footwork.ts';
import { createGamepad } from '../src/input/gamepad.ts';
import { drainMatchEvents, newMatchState, stepMatch, type MatchEvent, type MatchInput, type MatchState } from '../src/sim/match.ts';
import { MatchRewindBuffer } from '../src/sim/matchRewind.ts';
import { phoneGesture } from '../src/sim/phoneSwing.ts';
import { inReach } from '../src/sim/rules.ts';
import { feedbackForMatchEvent } from '../src/ui/hud.ts';
import { CONTROL_GROUPS } from '../src/ui/menu.ts';

const SW = PLAYER.swing;
const MANUAL: MatchInput = { move: 0, moveX: 0, auto: false, swing: false };

// --- G3 joystick analogico ---------------------------------------------------------------------------------------

type FakePad = {
  id: string; connected: boolean; mapping: string; axes: number[]; buttons: { pressed: boolean; value: number }[];
  vibrationActuator?: { playEffect: (type: string, p: Record<string, number>) => Promise<unknown> | void };
};
const mkPad = (): FakePad => ({
  id: 'fake pad', connected: true, mapping: 'standard', axes: [0, 0, 0, 0],
  buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })),
});
function withPad<T>(pad: FakePad, fn: () => T): T {
  const desc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [pad] }, configurable: true });
  try {
    return fn();
  } finally {
    if (desc) Object.defineProperty(globalThis, 'navigator', desc);
    else delete (globalThis as { navigator?: unknown }).navigator;
  }
}

test('G3 joystick: dead zone 0.2, light curve, analog move and aim, D-pad overrides the stick', () => {
  const pad = mkPad();
  withPad(pad, () => {
    const g = createGamepad();
    g.poll(16, 'game');
    assert.equal(g.move(), 0);
    assert.equal(g.moveX(), 0);
    assert.equal(g.aim(), 0);
    assert.equal(g.sprint(), false);
    // Inside the radial dead zone: nothing.
    pad.axes[0] = 0.15;
    pad.axes[1] = -0.1;
    g.poll(16, 'game');
    assert.equal(g.move(), 0, 'inside the dead zone the stick is at rest');
    // Half stick: slower than full (light curve, not linear).
    pad.axes[0] = 0.6;
    pad.axes[1] = 0;
    g.poll(16, 'game');
    const half = g.move();
    const wantHalf = Math.pow((0.6 - PAD.dead) / (1 - PAD.dead), PAD.curve);
    assert.ok(Math.abs(half - wantHalf) < 1e-9, `curve applied: ${half}`);
    assert.ok(half > 0.3 && half < 0.5, `half stick is partial speed: ${half}`);
    // Full stick: full speed; stick up = forward (+ moveX).
    pad.axes[0] = 1;
    g.poll(16, 'game');
    assert.ok(Math.abs(g.move() - 1) < 1e-9, 'full right stick = +1');
    pad.axes[0] = 0;
    pad.axes[1] = -1;
    g.poll(16, 'game');
    assert.ok(Math.abs(g.moveX() - 1) < 1e-9, 'stick up = forward (+1)');
    assert.equal(g.move(), 0);
    // D-pad is digital and wins over the stick.
    pad.axes[0] = 0.6;
    pad.buttons[15].pressed = true; // D-pad left
    g.poll(16, 'game');
    assert.equal(g.move(), -1, 'D-pad overrides the stick');
    pad.buttons[15].pressed = false;
    pad.axes[0] = 0;
    pad.axes[1] = 0;
    g.poll(16, 'game');
    assert.equal(g.move(), 0, 'back to rest');
    // Right stick: aim left/right and depth (up = forward/deep).
    pad.axes[2] = 0.8;
    g.poll(16, 'game');
    assert.ok(g.aim() > 0.55 && g.aim() < 0.8, `right stick aim: ${g.aim()}`);
    pad.axes[2] = 0;
    pad.axes[3] = -1;
    g.poll(16, 'game');
    assert.ok(Math.abs(g.aimY() - 1) < 1e-9, 'right stick up = deep (+1)');
    assert.equal(g.aim(), 0);
  });
});

test('G3 joystick: right trigger sprints; rumble is short, clamped and safe without an actuator', () => {
  const pad = mkPad();
  const calls: { type: string; p: Record<string, number> }[] = [];
  pad.vibrationActuator = { playEffect: (type, p) => { calls.push({ type, p }); return Promise.resolve('complete'); } };
  withPad(pad, () => {
    const g = createGamepad();
    g.poll(16, 'game');
    assert.equal(g.sprint(), false);
    pad.buttons[7].pressed = true; // RT
    g.poll(16, 'game');
    assert.equal(g.sprint(), true, 'RT held = sprint');
    pad.buttons[7].pressed = false;
    g.poll(16, 'game');
    assert.equal(g.sprint(), false, 'RT released = no sprint');
    g.rumble();
    assert.equal(calls.length, 1);
    assert.equal(calls[0]!.type, 'dual-rumble');
    assert.equal(calls[0]!.p.duration, PAD.rumbleMs);
    assert.ok(Math.abs(calls[0]!.p.strongMagnitude - PAD.rumbleStrong) < 1e-9);
    assert.ok(Math.abs(calls[0]!.p.weakMagnitude - PAD.rumbleWeak) < 1e-9);
    g.rumble(5); // clamps to 1 and never throws
    assert.equal(calls[1]!.p.strongMagnitude, 1);
  });
  // No actuator: no-op, no throw.
  const bare = mkPad();
  withPad(bare, () => {
    const g = createGamepad();
    g.poll(16, 'game');
    assert.doesNotThrow(() => g.rumble());
  });
  // Actuator that fails (old browser / console): no throw, no unhandled rejection.
  const broken = mkPad();
  broken.vibrationActuator = { playEffect: () => { throw new Error('not supported'); } };
  withPad(broken, () => {
    const g = createGamepad();
    g.poll(16, 'game');
    assert.doesNotThrow(() => g.rumble());
  });
});

test('G3 joystick menu: raw axis threshold 0.5 drives the menu, stick slow values are ignored', () => {
  const pad = mkPad();
  withPad(pad, () => {
    const g = createGamepad();
    pad.axes[0] = 0.45;
    assert.deepEqual(g.poll(16, 'menu'), [], 'below 0.5: no menu movement');
    pad.axes[0] = 0.6;
    assert.deepEqual(g.poll(16, 'menu'), [{ kind: 'menu', key: 'right' }]);
  });
});

test('G3 footwork: analog stick asks proportional speed; digital -1/0/1 is exactly the old law', () => {
  const rates = moveRates('hard', PLAYER.auto.accel, PLAYER.auto.brake);
  const lim = { xLo: -20, xHi: 20, zLo: -20, zHi: 20 };
  // Digital: stepManual2D with dir 1 equals stepManual on one axis, step by step.
  let a = { p: 0, v: 0 };
  let b = { x: 0, vx: 0, z: 0, vz: 0 };
  for (let i = 0; i < 120; i++) {
    a = stepManual(a.p, a.v, 1, lim.xLo, lim.xHi, PLAYER.speed, rates, DT);
    b = stepManual2D(b.x, b.vx, b.z, b.vz, 1, 0, lim, PLAYER.speed, rates, DT);
    assert.ok(Math.abs(a.p - b.x) < 1e-12 && Math.abs(a.v - b.vx) < 1e-12, `digital step ${i} unchanged`);
  }
  // Analog: half stick and full stick on the same axis. 1.5 s lets the full stick reach top speed (0.92 s at 6 m/s^2)
  // and the half stick cruise at half speed.
  const run = (dir: number) => {
    let s = { x: 0, vx: 0, z: 0, vz: 0 };
    for (let i = 0; i < 360; i++) s = stepManual2D(s.x, s.vx, s.z, s.vz, 0, dir, lim, PLAYER.speed, rates, DT);
    return s;
  };
  const half = run(0.5);
  const full = run(1);
  assert.ok(full.z > 2, `full stick runs: ${full.z}`);
  assert.ok(half.z > 1 && half.z < full.z * 0.7, `half stick is slower: ${half.z} vs ${full.z}`);
  assert.ok(Math.abs(full.vz - PLAYER.speed) < 0.02, `full stick reaches full speed: ${full.vz}`);
  assert.ok(half.vz <= PLAYER.speed * 0.5 + 0.05, `half stick tops at about half speed: ${half.vz}`);
  // Brake keeps working: releasing the stick stops the player.
  const stop = stepManual2D(half.x, half.vx, half.z, half.vz, 0, 0, lim, PLAYER.speed, rates, DT);
  assert.ok(Math.abs(stop.vz) < Math.abs(half.vz), 'release brakes');
  assert.ok(Math.abs(brakeSpeed(-1, PLAYER.speed, rates.brake)) > 0);
});

function lateralRun(opts: { move: number; sprint?: boolean; moveX?: number }): { z: number; x: number } {
  const s = newMatchState(5, 'normal');
  s.phase = 'rally';
  s.isServe = false;
  s.lastHitBy = 0;
  s.playerZ = 0;
  // Park the ball high: the point stays live for the whole 1.5 s run.
  s.ball = { p: { x: 0, y: 1000, z: 3 }, v: { x: 0, y: 0, z: 0 }, w: { x: 0, y: 0, z: 0 } };
  s.prev = { p: { ...s.ball.p }, v: { ...s.ball.v }, w: { ...s.ball.w } };
  // 1.5 s: full stick reaches 5.5 m/s at 0.92 s, half stick cruises at 2.75 m/s, sprint at 5.94 m/s.
  for (let i = 0; i < 360; i++) stepMatch(s, { ...MANUAL, move: opts.move, moveX: opts.moveX ?? 0, sprint: opts.sprint }, DT);
  return { z: s.playerZ, x: s.playerX };
}

test('G3 match: analog movement is slower than full, sprint runs faster, keyboard speed unchanged', () => {
  const none = lateralRun({ move: 0 });
  const half = lateralRun({ move: 0.5 });
  const full = lateralRun({ move: 1 });
  const sprint = lateralRun({ move: 1, sprint: true });
  const halfSprint = lateralRun({ move: 0.5, sprint: true });
  assert.ok(Math.abs(none.z) < 1e-9, `no stick: no movement (${none.z})`);
  assert.ok(half.z > 0.8 && half.z < full.z * 0.75, `analog half stick moves less: ${half.z} vs ${full.z}`);
  assert.ok(sprint.z > full.z * 1.03, `sprint is faster: ${sprint.z} vs ${full.z}`);
  assert.ok(halfSprint.z > half.z, 'sprint also helps a partial stick');
  assert.ok(halfSprint.z < full.z, 'half stick + sprint still slower than full stick');
  const fwd = lateralRun({ move: 0, moveX: 0.5 });
  const fwdFull = lateralRun({ move: 0, moveX: 1 });
  assert.ok(fwd.x - PLAYER.x > 0.8 && fwd.x < fwdFull.x - 0.3, `analog forward is partial: ${fwd.x} vs ${fwdFull.x}`);
});

// --- G3 memoria del gesto del telefono ---------------------------------------------------------------------------

test('G3 phone gesture memory: error window −400 ms early / +120 ms late, only on an incoming ball', () => {
  const staged = (): MatchState => {
    const s = newMatchState(8, 'normal');
    s.phase = 'rally';
    s.isServe = false;
    s.lastHitBy = 1;
    s.bounces = 0;
    s.playerX = PLAYER.x;
    s.playerZ = 0;
    s.ball = { p: { x: PLAYER.x + PLAYER.contactX + 4, y: 1.3, z: 0 }, v: { x: -8, y: -0.2, z: 0 }, w: { x: 0, y: 0, z: 0 } };
    s.prev = { p: { ...s.ball.p }, v: { ...s.ball.v }, w: { ...s.ball.w } };
    return s;
  };
  const s = staged();
  const base = phoneGesture(s, 0);
  assert.ok(base, 'incoming ball: gesture memory available');
  const contactT = base.relT + SW.contactSweet; // ideal contact time on the match clock
  assert.ok(base.relT > s.t && base.relT < s.t + 2, `release time ahead: ${base.relT}`);
  const at = (errS: number) => phoneGesture(s, contactT + errS);
  assert.ok(at(0) && at(0)!.inMemory && Math.abs(at(0)!.err) < 1e-9, 'sweet gesture: in memory, error 0');
  const early = at(-0.39);
  assert.ok(early && early.inMemory && early.err < -0.38 && early.err > -0.4, 'early within 400 ms: in memory');
  assert.equal(at(-0.41)!.inMemory, false, 'more than 400 ms early: no memory');
  const late = at(0.11);
  assert.ok(late && late.inMemory && late.err > 0.1 && late.err < 0.12, 'late within 120 ms: in memory');
  assert.equal(at(0.13)!.inMemory, false, 'more than 120 ms late: no memory');
  assert.ok(Math.abs(early!.relT - base.relT) < 1e-12, 'release time does not depend on the gesture time');
  // Late gesture: the ball has just passed the racket plane; the crossing is estimated just behind.
  const lateStage = (): MatchState => {
    const s = newMatchState(8, 'normal');
    s.phase = 'rally';
    s.isServe = false;
    s.lastHitBy = 1;
    s.bounces = 1;
    s.playerX = PLAYER.x;
    s.playerZ = 0;
    const plane = PLAYER.x + PLAYER.contactX;
    s.ball = { p: { x: plane - 0.08, y: 1.05, z: 0 }, v: { x: -4, y: 0, z: 0 }, w: { x: 0, y: 0, z: 0 } };
    s.prev = { p: { ...s.ball.p }, v: { ...s.ball.v }, w: { ...s.ball.w } };
    return s;
  };
  const sl = lateStage();
  const crossT = sl.t - 0.02; // the plane was crossed 20 ms ago
  const latePast = phoneGesture(sl, crossT);
  assert.ok(latePast && latePast.inMemory && Math.abs(latePast.err) < 1e-9, 'gesture right on the past crossing: in memory');
  assert.ok(Math.abs(latePast!.relT - (crossT - SW.contactSweet)) < 1e-9, 'release time counts back from the past crossing');
  assert.equal(phoneGesture(sl, crossT + 0.11)!.inMemory, true, '111 ms late: still in memory');
  assert.equal(phoneGesture(sl, crossT + 0.13)!.inMemory, false, 'more than 120 ms late: no memory');
  // Not incoming (our own ball moving away) or a dead phase: nothing.
  const own = staged();
  own.lastHitBy = 0;
  own.ball.p.x = PLAYER.x - 1; // already behind the player, moving away
  own.ball.v.x = -4;
  assert.equal(phoneGesture(own, 1), null, 'own ball: no phone gesture memory');
  const away = staged();
  away.ball.v.x = 5;
  assert.equal(phoneGesture(away, 1), null, 'ball flying away: no phone gesture memory');
  const dead = staged();
  dead.phase = 'dead';
  assert.equal(phoneGesture(dead, 1), null, 'no rally: no phone gesture memory');
});

type Landing = { x: number; z: number; net: boolean; out: boolean };
function flyLanding(s: MatchState): Landing | null {
  const b = { p: { ...s.ball.p }, v: { ...s.ball.v }, w: { ...s.ball.w } };
  for (let i = 0; i < 240 * 6; i++) {
    const r = stepWithNet(b, SURFACES[s.surface], NET_SPEC, () => 0.5, DT);
    if (r.net === 'net') return { x: 0, z: 0, net: true, out: false };
    if (r.bounced) {
      const out = Math.abs(b.p.x) > 11.885 + BALL_RADIUS || Math.abs(b.p.z) > 4.115 + BALL_RADIUS;
      return { x: b.p.x, z: b.p.z, net: false, out };
    }
  }
  return null;
}
function ballInRacket(s: MatchState): void {
  s.phase = 'rally';
  s.isServe = false;
  s.lastHitBy = 1;
  s.bounces = 1;
  s.playerX = PLAYER.x;
  s.playerZ = 0;
  s.ball = { p: { x: PLAYER.x + PLAYER.contactX, y: PLAYER.sweetHeight, z: 0 }, v: { x: -0.2, y: 0, z: 0 }, w: { x: 0, y: 0, z: 0 } };
  s.prev = { p: { ...s.ball.p }, v: { ...s.ball.v }, w: { ...s.ball.w } };
}

/** Phone memory swing: the swing starts at t* (swingLead = contactSweet) and carries the real gesture error. */
function memoryHit(err: number, timingAim = true, difficulty: 'normal' | 'hard' = 'normal') {
  const s = newMatchState(8, difficulty);
  ballInRacket(s);
  const input: MatchInput = {
    ...MANUAL, swing: true, swingLead: SW.contactSweet, shot: 'topspin', power: 0.5,
    swingAimX: 0, swingAimY: 0, swingTimingAim: timingAim, swingErr: err,
  };
  stepMatch(s, input, DT);
  const hits = drainMatchEvents(s).filter((e): e is Extract<MatchEvent, { type: 'hit' }> => e.type === 'hit' && e.by === 0 && !e.serve);
  assert.equal(hits.length, 1, `the memory swing meets the ball (err ${err})`);
  return { s, hit: hits[0]!, land: flyLanding(s)! };
}

test('G3 phone gesture memory: the real gesture moment judges timing and timing aim (early left, late right)', () => {
  const sweet = memoryHit(0);
  assert.equal(sweet.hit.label, 'perfect');
  assert.deepEqual(feedbackForMatchEvent(sweet.hit, 0), { text: 'Perfetto!', tone: 'perfect' });
  assert.ok(sweet.land && !sweet.land.net && !sweet.land.out && Math.abs(sweet.land.z) < 0.8, `sweet lands centre: ${sweet.land.z}`);

  // Early gesture 170 ms before the ideal contact (normal: good up to 160 ms): still in memory, «Presto!», left.
  const early = memoryHit(-0.17);
  assert.equal(early.hit.timing, 'early');
  assert.equal(early.hit.label, 'weak');
  assert.deepEqual(feedbackForMatchEvent(early.hit, 0), { text: 'Presto!', tone: 'weak' });
  assert.ok(early.land && !early.land.net && !early.land.out, 'early memory swing still lands in court');
  assert.ok(early.land.z < -1.2, `early gesture aims left: z ${early.land.z.toFixed(2)}`);

  // Late gesture 118 ms after the ideal contact on hard (good up to 110 ms): inside the 120 ms memory, «Tardi!», right.
  const late = memoryHit(0.118, true, 'hard');
  assert.equal(late.hit.timing, 'late');
  assert.equal(late.hit.label, 'weak');
  assert.deepEqual(feedbackForMatchEvent(late.hit, 0), { text: 'Tardi!', tone: 'weak' });
  assert.ok(late.land && !late.land.net && !late.land.out, 'late memory swing still lands in court');
  assert.ok(late.land.z > 1.2, `late gesture aims right: z ${late.land.z.toFixed(2)}`);

  // Without timing aim (keyboard-style aim) the same early gesture keeps the ball much more central.
  const earlyPlain = memoryHit(-0.3, false);
  assert.equal(earlyPlain.hit.timing, 'early');
  assert.ok(earlyPlain.land && earlyPlain.land.z > early.land.z + 0.8, `timing aim belongs to the phone: ${earlyPlain.land.z.toFixed(2)} vs ${early.land.z.toFixed(2)}`);
});

test('G3 rewind carries the gesture error: applySwingAt with err judges like a release and hits at the ideal contact', () => {
  const T0 = 15_000_000;
  const wall = (i: number) => T0 + i * DT * 1000;
  const s = newMatchState(8, 'normal');
  s.phase = 'rally';
  s.isServe = false;
  s.lastHitBy = 1;
  s.bounces = 1;
  s.playerX = PLAYER.x;
  s.playerZ = 0;
  const edge = PLAYER.x + PLAYER.contactX + PLAYER.reachX;
  s.ball = { p: { x: edge + 0.6, y: 1.06, z: 0 }, v: { x: -4, y: 0, z: 0 }, w: { x: 0, y: 0, z: 0 } };
  s.prev = { p: { ...s.ball.p }, v: { ...s.ball.v }, w: { ...s.ball.w } };
  const buf = new MatchRewindBuffer();
  let steps = 0;
  let kIn = -1;
  while (steps < 240 && (kIn < 0 || steps < kIn + 8)) {
    const input: MatchInput = { move: 0, moveX: 0, auto: false, swing: false };
    stepMatch(s, input, DT);
    steps++;
    buf.record(wall(steps), input, s);
    drainMatchEvents(s);
    if (kIn < 0 && inReach(s.ball.p.x, s.ball.p.y, s.ball.p.z, s.playerX, PLAYER.contactX, s.playerZ)) kIn = steps;
  }
  assert.ok(kIn > 30, 'the ball was recorded approaching the box');
  const spec = { shot: 'topspin' as const, power: 0.6, aimX: 0, aimY: 0, timingAim: true, err: -0.17 };
  const res = buf.applySwingAt(s, wall(kIn) - DT * 1000 * 0.3, wall(steps), NET.rewindMs, spec, 0);
  assert.equal(res, 'applied');
  const hits = drainMatchEvents(s).filter((e): e is Extract<MatchEvent, { type: 'hit' }> => e.type === 'hit' && e.by === 0 && !e.serve);
  assert.equal(hits.length, 1, 'one hit from the replayed memory swing');
  assert.equal(hits[0]!.timing, 'early', 'the replayed swing keeps the real gesture timing');
  assert.equal(hits[0]!.label, 'weak');
  assert.deepEqual(feedbackForMatchEvent(hits[0]!, 0), { text: 'Presto!', tone: 'weak' });
  const land = flyLanding(s);
  assert.ok(land && !land.net && !land.out, 'the replayed early swing lands in court');
  assert.ok(land.z < -1, `early gesture aims left: z ${land.z.toFixed(2)}`);
});

test('G3 menu: joystick rows document analog sticks, sprint, RB toss and the first-press hint', () => {
  const text = CONTROL_GROUPS.find((g) => g.title === 'Joystick')!.rows.flat().join(' | ');
  assert.ok(text.includes('Levetta sinistra') && text.includes('analogico'), 'analog left stick documented');
  assert.ok(text.includes('Levetta destra') && text.includes('Mira'), 'right stick aim documented');
  assert.ok(text.includes('Grilletto destro') && text.includes('Scatto'), 'sprint documented');
  assert.ok(text.includes('RB') && text.includes('Lancio del servizio'), 'toss documented');
  assert.ok(text.includes('Premi un tasto del joystick'), 'first-press hint documented');
});
