import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DT } from '../src/sim/ball.ts';
import { AIM, PLAYER, SHOT } from '../src/config.ts';
import { AI_X } from '../src/sim/ai.ts';
import { aimCue } from '../src/sim/indicators.ts';
import { newMatchState, stepMatch, type MatchInput, type MatchState } from '../src/sim/match.ts';
import { solveShot } from '../src/sim/shot.ts';
import type { Difficulty } from '../src/sim/ai.ts';

// G7 Fase 1 (mira): the aim cursor returns to the center after every human shot; the joystick right stick always
// aims and the left stick always moves; the keyboard arrows keep moving the player and steer the aim cursor inside
// the hook or in the last AIM.keysWindow seconds before contact, when the ball is already in the racket box; the
// reticle is visible as soon as the aim is active.

const NO_INPUT: MatchInput = { move: 0, moveX: 0, auto: false, swing: false };

/** Incoming ball from the far baseline at `speed` m/s, landing at (x = -10.4, z = zTarget). */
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

/** Put a ball in the human racket zone for a direct (phone-like) swing. */
function ballInBox(s: MatchState): void {
  s.phase = 'rally';
  s.isServe = false;
  s.lastHitBy = 1;
  s.bounces = 1;
  s.ballId++;
  s.swingT = -1;
  s.playerX = PLAYER.x;
  s.playerZ = 0;
  s.ball = { p: { x: PLAYER.x + PLAYER.contactX, y: PLAYER.sweetHeight, z: 0 }, v: { x: -0.2, y: 0, z: 0 }, w: { x: 0, y: 0, z: 0 } };
  s.prev = { p: { ...s.ball.p }, v: { ...s.ball.v }, w: { ...s.ball.w } };
}

test('G7 aim reset: two hits in a row without arrows both go to the center, even after an angled serve', () => {
  // Rally: hold the shot key with the right arrows (inside the hook the arrows steer the aim), then release early.
  const s = incoming(25, 0, 'normal');
  for (let i = 0; i < 60; i++) stepMatch(s, { ...NO_INPUT, hold: true, shot: 'topspin', aimX: 1, aimY: -1 }, DT);
  assert.equal(s.hooked, true, 'straight ball: hooked in Normale');
  assert.ok(Math.abs(s.aimX - 0.5) < 1e-6 && Math.abs(s.aimY + 0.5) < 1e-6, `arrows aimed inside the hook: ${s.aimX}, ${s.aimY}`);
  stepMatch(s, { ...NO_INPUT, swing: true, shot: 'topspin', holdMs: 200 }, DT); // released early: armed
  for (let i = 0; i < 240 * 4 && s.swingT < 0; i++) stepMatch(s, NO_INPUT, DT);
  assert.ok(s.swingT >= 0, 'the armed swing started');
  assert.ok(Math.abs(s.swingAimX - 0.5) < 1e-6 && Math.abs(s.swingAimY + 0.5) < 1e-6, 'first hit keeps the aimed side');
  assert.equal(s.aimX, 0, 'G7: after the shot the aim cursor is back at the center (side)');
  assert.equal(s.aimY, 0, 'G7: after the shot the aim cursor is back at the center (depth)');
  // Second shot of the match without arrows: goes to the center.
  ballInBox(s);
  stepMatch(s, { ...NO_INPUT, swing: true, shot: 'topspin', power: 0.5 }, DT);
  assert.equal(s.aimX, 0, 'the second shot starts from the center (side)');
  assert.equal(s.aimY, 0, 'the second shot starts from the center (depth)');
  assert.equal(s.swingAimX, 0, 'G7: the second shot without arrows goes to the center');
  assert.equal(s.swingAimY, 0, 'G7: the second shot without arrows goes deep-centre');

  // Angled serve: the arrows steer the serve aim, then the serve latches it and the cursor returns to the center.
  const v = newMatchState(7, 'normal');
  for (let i = 0; i < 70; i++) stepMatch(v, { ...NO_INPUT, aimX: 1 }, DT);
  assert.ok(v.aimX > 0.5, `serve aim moved sideways: ${v.aimX.toFixed(3)}`);
  let served = false;
  for (let i = 0; i < 240 * 4 && !served; i++) {
    stepMatch(v, i === 0 ? { ...NO_INPUT, swing: true, power: 0.6, shot: 'flat' } : NO_INPUT, DT);
    if (v.phase === 'serveFlight') served = true;
  }
  assert.ok(served, 'the serve is struck');
  assert.ok(v.swingAimX > 0.5, `the serve was aimed at the side: swingAimX ${v.swingAimX.toFixed(3)}`);
  assert.equal(v.aimX, 0, 'G7: after the serve swing the aim cursor is back at the center (side)');
  assert.equal(v.aimY, 0, 'G7: after the serve swing the aim cursor is back at the center (depth)');
  // The first rally shot after the angled serve without arrows goes to the center.
  ballInBox(v);
  stepMatch(v, { ...NO_INPUT, swing: true, shot: 'topspin', power: 0.5 }, DT);
  assert.equal(v.swingAimX, 0, 'G7: the hit after the angled serve goes to the center');
});

test('G7 joystick: the right stick always aims (also outside the hook), the left stick always moves', () => {
  // Reale: ball line 0, ideal spot 0.7 m away > 0.3 m of the hook radius -> not hooked.
  const s = incoming(25, 0, 'hard');
  for (let i = 0; i < 60; i++) stepMatch(s, { ...NO_INPUT, aimPadX: 1, aimPadY: -0.5 }, DT);
  assert.equal(s.hooked, false, 'Reale: outside the hook radius');
  assert.ok(Math.abs(s.aimX - 0.5) < 1e-6, `right stick aims outside the hook (side): ${s.aimX}`);
  assert.ok(Math.abs(s.aimY + 0.25) < 1e-6, `right stick aims outside the hook (depth): ${s.aimY}`);
  // Left stick moves outside the hook too (analog, half stick).
  const m = incoming(25, 0, 'hard');
  for (let i = 0; i < 60; i++) stepMatch(m, { ...NO_INPUT, padMove: 0.5 }, DT);
  assert.ok(m.playerZ > 0.1, `left stick moves outside the hook: z ${m.playerZ.toFixed(3)}`);
  // Inside the hook the left stick still moves the player.
  const h = incoming(25, 0, 'normal');
  for (let i = 0; i < 96; i++) stepMatch(h, { ...NO_INPUT, hold: true, shot: 'topspin', padMove: 1 }, DT);
  assert.equal(h.hooked, true, 'Normale: hooked on the straight ball');
  assert.ok(h.playerZ > 0.3, `G7: the left stick moves the hooked player: z ${h.playerZ.toFixed(3)}`);
});

test('G7 keyboard: arrows aim inside the hook or in the last window before contact if the ball is reachable', () => {
  // Reale, ball line 1.0 m: ideal spot at 0.36 m, farther than the 0.3 m hook radius -> not hooked; but the ball
  // crosses inside the racket box (z 1.05 m <= reachZ 1.15 m) -> reachable.
  const s = incoming(25, 1.0, 'hard');
  let beforeWindow = -1;
  let afterWindow = -1;
  let hookedEver = false;
  let cueEarly: boolean | null = null;
  let cueLate: boolean | null = null;
  for (let i = 0; i < 240 * 4 && s.swingT < 0; i++) {
    const pred = Number.isFinite(s.intent.relT) && s.intent.targetId === s.ballId;
    const left = pred ? s.intent.relT + PLAYER.swing.contactSweet - s.t : Infinity;
    stepMatch(s, { ...NO_INPUT, hold: true, shot: 'topspin', aimX: 1 }, DT);
    if (s.hooked) hookedEver = true;
    if (s.phase !== 'rally') break;
    if (pred && left > AIM.keysWindow + 0.12 && left < AIM.keysWindow + 0.25) {
      beforeWindow = s.aimX;
      if (cueEarly === null) cueEarly = aimCue(s).show;
    }
    if (pred && left <= AIM.keysWindow - 0.1 && left > AIM.keysWindow - 0.2) {
      afterWindow = s.aimX;
      if (cueLate === null) cueLate = aimCue(s).show;
      break;
    }
  }
  assert.equal(hookedEver, false, 'the ball is outside the Reale hook radius');
  assert.equal(beforeWindow, 0, 'G7: arrows outside the hook and outside the window do not aim');
  assert.ok(afterWindow > 0.05, `G7: in the last ${AIM.keysWindow} s before contact the arrows steer the aim: ${afterWindow}`);
  assert.equal(cueEarly, false, 'no reticle while the aim is not active');
  assert.equal(cueLate, true, 'G7: the reticle is visible as soon as the aim is active');

  // Ball line +3.5 m in Reale: spot 2.8 m away (not hooked) and the crossing is outside the racket box
  // (3.5 m > reachZ 1.15 m) -> unreachable: in the last window the arrows keep moving the player, no aim.
  const u = incoming(25, 3.5, 'hard');
  let aimMax = 0;
  let movedZ = 0;
  let seenWindow = false;
  for (let i = 0; i < 240 * 4 && u.swingT < 0; i++) {
    const pred = Number.isFinite(u.intent.relT) && u.intent.targetId === u.ballId;
    const left = pred ? u.intent.relT + PLAYER.swing.contactSweet - u.t : Infinity;
    const near = pred && left <= AIM.keysWindow;
    if (near) seenWindow = true;
    // He runs away from the ball line: not even the braking slide brings him in reach.
    stepMatch(u, { ...NO_INPUT, hold: true, shot: 'topspin', aimX: 1, move: near ? -1 : 0 }, DT);
    if (near && u.phase === 'rally') {
      aimMax = Math.max(aimMax, Math.abs(u.aimX));
      movedZ = u.playerZ;
    }
    if (u.phase !== 'rally') break;
  }
  assert.equal(seenWindow, true, 'the prediction reached the last window');
  assert.ok(aimMax < 1e-9, `G7: unreachable ball, the arrows do not aim in the window: ${aimMax}`);
  assert.ok(movedZ < -0.05, `G7: unreachable ball, the arrows keep moving the player in the window: z ${movedZ.toFixed(3)}`);
});

test('G7 reticle: visible as soon as the aim is active, even outside the hook with the right stick and without holding', () => {
  const r = incoming(25, 0, 'hard');
  for (let i = 0; i < 40; i++) stepMatch(r, { ...NO_INPUT, aimPadX: 1 }, DT);
  assert.equal(r.hooked, false, 'Reale: not hooked');
  assert.equal(r.holding, false, 'no shot key held');
  const cue = aimCue(r);
  assert.equal(cue.show, true, 'G7: the reticle appears as soon as the right stick aims');
  // Flick the stick back to rest: the aim is no longer active, the reticle hides.
  for (let i = 0; i < 12; i++) stepMatch(r, NO_INPUT, DT);
  assert.equal(aimCue(r).show, false, 'stick at rest, not hooked, outside the window: no reticle');
});
