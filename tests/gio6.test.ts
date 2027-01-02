import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CONTACT_FEEL, PLAYER } from '../src/config.ts';
import { awardPoint, newMatchState, stepMatch } from '../src/sim/match.ts';
import { hitBall } from '../src/sim/matchShots.ts';
import { hitQuality } from '../src/sim/rules.ts';
import type { ContactFeel } from '../src/sim/matchTypes.ts';
import { newHistory, recordStep } from '../src/replay/replay.ts';
import { contactStrain, contactTweak } from '../src/render/contactPose.ts';
import { createMocapDriver } from '../src/render/mocapPlayer.ts';
import type { ClipSet, Frame } from '../src/render/mocapClips.ts';
import { readApp } from './sorgenti.ts';

const J = (x: number, y: number, z: number): [number, number, number] => [x, y, z];
const baseFrame: Frame = {
  hips: J(0, 0.98, 0), chest: J(0.02, 1.35, 0), neck: J(0.02, 1.5, 0), head: J(0.03, 1.65, 0),
  lShoulder: J(0, 1.43, -0.2), lElbow: J(-0.1, 1.2, -0.35), lWrist: J(-0.05, 1.0, -0.35),
  rShoulder: J(0, 1.43, 0.2), rElbow: J(0.15, 1.2, 0.35), rWrist: J(0.25, 1.05, 0.3), rTip: J(0.5, 1.0, 0.2),
  lHip: J(0, 0.95, -0.1), lKnee: J(0, 0.5, -0.1), lAnkle: J(0, 0.08, -0.1), lToe: J(0.15, 0.02, -0.1),
  rHip: J(0, 0.95, 0.1), rKnee: J(0, 0.5, 0.1), rAnkle: J(0, 0.08, 0.1), rToe: J(0.15, 0.02, 0.1),
};

test('GIO-6 sim: hitBall stores timing, balance and lateral speed at contact', () => {
  const s = newMatchState(1);
  s.phase = 'rally'; s.isServe = false; s.lastHitBy = 1; s.bounces = 1;
  s.ball = { p: { x: -11.8, y: 0.95, z: 0 }, v: { x: -4, y: 0, z: 0 }, w: { x: 0, y: 0, z: 0 } };
  const half = PLAYER.speed / 2;
  s.auto.vz = half; // running to the right at half speed
  const q = hitQuality(0.13, 0.95, 0, 0, { ballX: -11.8, playerX: s.playerX, speed: half, ballDiff: 0 });
  hitBall(s, 0, q, 'topspin', { power: 0.5, aimX: 0, aimY: 0, dev: -0.6 });
  const f = s.swingContact!;
  assert.ok(f, 'human contact feel stored');
  assert.equal(f.timing, -0.6, 'judged timing');
  assert.equal(f.balance, q.qBalance, 'balance factor from hitQuality');
  assert.ok(f.balance < 0.75 && f.balance > 0.6, `half speed lowers balance (${f.balance})`);
  assert.ok(Math.abs(f.lateral - 0.5) < 1e-9, 'lateral speed share toward the right');

  const a = newMatchState(2);
  a.phase = 'rally'; a.isServe = false; a.lastHitBy = 0; a.bounces = 1;
  a.ball = { p: { x: 11.8, y: 0.95, z: 0 }, v: { x: 4, y: 0, z: 0 }, w: { x: 0, y: 0, z: 0 } };
  a.ai.x = 12.35; a.ai.vz = half; // far player faces -x: moving to +z is to his left
  const qa = hitQuality(0.13, 0.95, 0, 0, { speed: PLAYER.speed, ballDiff: 0 });
  hitBall(a, 1, qa, 'topspin', { power: 0.5, aimX: 0, aimY: 0, dev: 0.2 });
  const fa = a.aiContact!;
  assert.ok(fa && a.swingContact === null, 'AI contact feel stored apart');
  assert.equal(fa.timing, 0.2);
  assert.ok(Math.abs(fa.balance - 0.4) < 1e-9, 'full-speed run: balance 0.4');
  assert.ok(Math.abs(fa.lateral + 0.5) < 1e-9, 'lateral speed is mirrored for the far player');

  const c = newMatchState(3);
  c.phase = 'rally'; c.isServe = false; c.lastHitBy = 1; c.bounces = 1;
  c.ball = { p: { x: -11.8, y: 0.95, z: 0 }, v: { x: -4, y: 0, z: 0 }, w: { x: 0, y: 0, z: 0 } };
  hitBall(c, 0, hitQuality(0.13, 0.95, 0, 0, { ballX: -11.8, playerX: c.playerX, speed: 0 }), 'topspin', { power: 0.5, aimX: 0, aimY: 0, dev: 0 });
  assert.equal(contactStrain(0.2, c.swingContact), null, 'sweet balanced contact is clean');
});

test('GIO-6 sim: a new swing clears the previous contact feel', () => {
  const s = newMatchState(1);
  s.phase = 'rally'; s.isServe = false;
  s.ball = { p: { x: 4, y: 1.2, z: 0 }, v: { x: 0, y: 0, z: 0 }, w: { x: 0, y: 0, z: 0 } };
  s.swingContact = { timing: 0.7, balance: 0.5, lateral: 1 };
  stepMatch(s, { move: 0, swing: true });
  assert.ok(s.swingT >= 0, 'direct swing started');
  assert.equal(s.swingContact, null, 'human swing starts with no contact');

  const p = newMatchState(1, 'normal', 1, 'hard', true);
  p.phase = 'rally'; p.isServe = false;
  p.ball = { p: { x: 4, y: 1.2, z: 0 }, v: { x: 0, y: 0, z: 0 }, w: { x: 0, y: 0, z: 0 } };
  p.aiContact = { timing: -0.4, balance: 0.8, lateral: 0 };
  stepMatch(p, { move: 0, swing: false, p2: { swing: true } });
  assert.ok(p.ai.swingT >= 0, 'second player swing started');
  assert.equal(p.aiContact, null, 'second player swing starts with no contact');
});

test('GIO-6 sim: a new point clears the last contact feel before the serve', () => {
  const s = newMatchState(1);
  s.phase = 'rally'; s.isServe = false; s.lastHitBy = 1;
  s.swingT = 0.2; s.swingStroke = 'forehand';
  s.swingContact = { timing: 0.9, balance: 0.5, lateral: 1 };
  s.aiContact = { timing: -0.5, balance: 0.4, lateral: -1 };
  awardPoint(s, 0, 'winner');
  s.deadT = 0.0001; // end the point pause at the next step
  stepMatch(s, { move: 0, swing: false });
  assert.equal(s.phase, 'serve', 'the next point waits for the serve');
  assert.equal(s.swingContact, null, 'no human contact feel carries over');
  assert.equal(s.aiContact, null, 'no AI contact feel carries over');
});

test('GIO-6 sim: in two-player P1 balance uses the real auto2 speed', () => {
  const s = newMatchState(1, 'normal', 1, 'hard', true);
  s.phase = 'rally'; s.isServe = false; s.lastHitBy = 0; s.bounces = 0;
  s.ai.x = 12.35; s.ai.z = 0; s.playerX = -12.35; s.playerZ = 0;
  s.ball = { p: { x: 0, y: 1.2, z: 0.9 }, v: { x: 8, y: 2, z: 0 }, w: { x: 0, y: 0, z: -120 } };
  s.prev = { p: { ...s.ball.p }, v: { ...s.ball.v }, w: { ...s.ball.w } };
  // Let P1's autopilot react and start running toward the ball.
  for (let i = 0; i < 80; i++) stepMatch(s, { move: 0, swing: false });
  assert.ok(s.ai.swingT < 0, 'no swing yet during the run-up');
  // Put the ball on P1's racket plane and swing: the contact happens now, while P1 is still running.
  const plane = s.ai.x - PLAYER.contactX;
  s.ball = { p: { x: plane - 0.2, y: 0.95, z: s.ai.z + 0.5 }, v: { x: 4, y: 0, z: 0 }, w: { x: 0, y: 0, z: 0 } };
  s.prev = { p: { ...s.ball.p }, v: { ...s.ball.v }, w: { ...s.ball.w } };
  s.bounces = 1; s.ai.swingT = 0.12; s.aiShot = 'topspin'; s.aiStroke = 'forehand';
  stepMatch(s, { move: 0, swing: false });
  const feel = s.aiContact!;
  assert.ok(feel, 'P1 contact feel stored');
  const speed = Math.hypot(s.auto2.vx, s.auto2.vz);
  assert.ok(speed > 0.2, `P1 was moving at contact (auto2 speed ${speed.toFixed(2)} m/s)`);
  const expected = 1 - 0.6 * Math.min(1, speed / PLAYER.speed);
  assert.ok(Math.abs(feel.balance - expected) < 1e-9, `balance ${feel.balance} matches auto2 speed ${speed} (expected ${expected})`);
  assert.ok(feel.balance < 1, 'running contact lowers the balance below 1');
});

test('GIO-6 strain: clean = none, timing and balance scale, fade after follow-through', () => {
  assert.equal(contactStrain(0.1, null), null);
  assert.equal(contactStrain(0.1, { timing: 0, balance: 1, lateral: 0 }), null);
  const late = contactStrain(0.1, { timing: 0.8, balance: 1, lateral: 0 })!;
  assert.equal(late.weight, 1);
  assert.equal(late.late, 0.8); assert.equal(late.early, 0); assert.equal(late.off, 0);
  const early = contactStrain(0.1, { timing: -0.5, balance: 1, lateral: 0 })!;
  assert.equal(early.early, 0.5); assert.equal(early.late, 0);
  const off = contactStrain(0.1, { timing: 0, balance: 0.4, lateral: 1 })!;
  assert.ok(Math.abs(off.off - 1) < 1e-9 && off.lateral === 1);
  assert.equal(contactStrain(CONTACT_FEEL.fadeEnd + 0.05, { timing: 0.8, balance: 1, lateral: 0 }), null);
  const mid = contactStrain((CONTACT_FEEL.fadeStart + CONTACT_FEEL.fadeEnd) / 2, { timing: 0.8, balance: 1, lateral: 0 })!;
  assert.ok(mid.weight > 0 && mid.weight < 1, 'weight fades with the follow-through');
  assert.ok(mid.weight * mid.late < late.weight * late.late, 'the shown late strain is smaller at mid follow-through');
});

test('GIO-6 pose: late, early and off-balance contacts move torso, free arm and racket the right way', () => {
  const clean = contactTweak(baseFrame, 0.15, { timing: 0, balance: 1, lateral: 0 });
  assert.equal(clean, baseFrame, 'clean contact leaves the frame unchanged');

  const late = contactTweak(baseFrame, 0.15, { timing: 1, balance: 1, lateral: 0 });
  assert.ok(late !== baseFrame);
  assert.ok(late.rTip![0] < baseFrame.rTip![0] && late.rTip![1] < baseFrame.rTip![1], 'late: racket behind and low');
  assert.ok(late.chest![0] > baseFrame.chest![0] && late.head![0] > baseFrame.head![0], 'late: torso forward');
  assert.ok(late.lWrist![0] < baseFrame.lWrist![0], 'late: free arm left behind');

  const early = contactTweak(baseFrame, 0.15, { timing: -1, balance: 1, lateral: 0 });
  assert.ok(early.rTip![0] > baseFrame.rTip![0] && early.rTip![1] > baseFrame.rTip![1], 'early: racket ahead and high');
  assert.ok(early.chest![0] < baseFrame.chest![0], 'early: torso leans back');

  const offR = contactTweak(baseFrame, 0.15, { timing: 0, balance: 0.4, lateral: 1 });
  assert.ok(offR.head![2] > baseFrame.head![2] && offR.chest![2] > baseFrame.chest![2], 'run to the right: torso rolls right');
  assert.ok(offR.lWrist![2] < baseFrame.lWrist![2] && offR.lWrist![1] > baseFrame.lWrist![1], 'free arm flares left and up');
  const offL = contactTweak(baseFrame, 0.15, { timing: 0, balance: 0.4, lateral: -1 });
  assert.ok(offL.head![2] < baseFrame.head![2] && offL.lWrist![2] > baseFrame.lWrist![2], 'run to the left is mirrored');

  const mild = contactTweak(baseFrame, 0.15, { timing: 0.4, balance: 1, lateral: 0 });
  const fade = contactTweak(baseFrame, 0.45, { timing: 1, balance: 1, lateral: 0 });
  const full = baseFrame.rTip![0] - late.rTip![0];
  assert.ok(baseFrame.rTip![0] - mild.rTip![0] < full, 'a smaller timing error deforms less');
  assert.ok(baseFrame.rTip![0] - fade.rTip![0] < full && fade.rTip![0] < baseFrame.rTip![0], 'strain fades in the follow-through');
  assert.equal(baseFrame.rTip![0], 0.5, 'input frame is not changed');
});

test('GIO-6 mocap: the driver shows the contact quality after the hit; perfect contact is unchanged', () => {
  const clips = JSON.parse(readFileSync(new URL('../public/mocap/strokes.json', import.meta.url), 'utf8')) as ClipSet;
  const run = (contact: ContactFeel | null, perfect: boolean, stroke: 'forehand' | 'serve' = 'forehand'): Frame => {
    const d = createMocapDriver(clips);
    let last: Frame | null = null;
    for (let i = 0; i <= 22; i++) {
      const t = i / 60;
      const r = d.update({
        t, x: PLAYER.x, z: 0, facing: 1, backhand: 2, swingT: t, serveT: -1, incoming: false, stroke,
        ball: { x: PLAYER.x + PLAYER.contactX, y: 0.95, z: 0.3 },
        contact: (i >= 8 || perfect) ? contact : null, // contact felt from the hit (swingT ≈ 0.13) onward
      });
      if (r.frame) last = r.frame;
    }
    assert.ok(last, 'a swing frame is shown');
    return last!;
  };
  const clean = run(null, false);
  const perfect = run({ timing: 0, balance: 1, lateral: 0 }, true);
  assert.deepEqual(perfect, clean, 'a perfect contact shows the clean clip');
  const late = run({ timing: 0.9, balance: 1, lateral: 0 }, false);
  assert.ok(late.lWrist![0] < clean.lWrist![0], 'late contact: free arm behind in the shown frame');
  assert.ok(late.rTip![1] < clean.rTip![1] || late.rTip![0] < clean.rTip![0], 'late contact: racket low/behind');
  const off = run({ timing: 0, balance: 0.4, lateral: 1 }, false);
  assert.ok(off.head![2] > clean.head![2], 'off-balance contact: head rolled with the run');
  assert.ok(off.lWrist![2] < clean.lWrist![2], 'off-balance contact: free arm flares out');
  assert.notDeepEqual(late, clean);
  const serveBad = run({ timing: 1, balance: 0.4, lateral: 1 }, false, 'serve');
  assert.deepEqual(serveBad, run(null, false, 'serve'), 'the serve pose ignores the contact feel even if stale');
});

test('GIO-6 replay: the recorded steps carry both contact feels to the views', () => {
  const r = newHistory()[0]!;
  assert.equal(r.pContact, null);
  assert.equal(r.aContact, null);
  const s = newMatchState(1);
  const feel: ContactFeel = { timing: 0.5, balance: 0.7, lateral: -0.3 };
  const aiFeel: ContactFeel = { timing: -0.2, balance: 1, lateral: 0.1 };
  s.swingContact = feel; s.aiContact = aiFeel;
  recordStep(r, s, { player: 'none', ai: 'none', t: 0 }, false, () => 'none');
  assert.deepEqual(r.pContact, feel);
  assert.deepEqual(r.aContact, aiFeel);
  const app = readApp();
  assert.match(app, /contact: match\.swingContact/);
  assert.match(app, /contact: match\.aiContact/);
  assert.match(app, /contact: r0\.pContact/);
  assert.match(app, /contact: r0\.aContact/);
  assert.doesNotMatch(app, /contact: r1\./, 'the replay passes contact from the same step as swingT and stroke');
});
