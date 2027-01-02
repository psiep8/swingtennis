// GIO-1: movement help levels (full, partial, manual), default on phone and settings row.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DT } from '../src/sim/ball.ts';
import { PLAYER } from '../src/config.ts';
import { newMatchState, stepMatch, type MatchState } from '../src/sim/match.ts';
import { choicesFromQuery, DEFAULT_SETTINGS, menuKey, menuRows, newSettingsMenu } from '../src/ui/menu.ts';

function setBall(s: MatchState, p: [number, number, number], v: [number, number, number]): void {
  s.ball = { p: { x: p[0], y: p[1], z: p[2] }, v: { x: v[0], y: v[1], z: v[2] }, w: { x: 0, y: 0, z: 0 } };
  s.prev = { p: { ...s.ball.p }, v: { ...s.ball.v }, w: { ...s.ball.w } };
}

/** Incoming short ball toward z = 2.8 on the player's side (same ball as tests/movement.test.ts). */
function incomingRally(): MatchState {
  const s = newMatchState(1);
  s.phase = 'rally';
  s.isServe = false;
  s.lastHitBy = 1;
  s.bounces = 0;
  s.playerZ = 0;
  setBall(s, [8, 1.6, 2.8], [-16, 3.0, 0]); // slower, higher short ball: reachable with the realistic 6 m/s^2 start
  return s;
}

const NO_KEYS = { move: 0, moveX: 0, swing: false } as const;

test('GIO-1: full help runs sideways and steps in for a short ball, even with keyboard input mode', () => {
  const s = incomingRally();
  for (let i = 0; i < 240; i++) stepMatch(s, { ...NO_KEYS, auto: false, moveHelp: 'full' }, DT);
  assert.ok(Math.abs(s.playerZ) > 0.5, 'full help moves sideways toward the ball line');
  assert.ok(s.playerX > PLAYER.x + 0.5, 'full help also steps into the court for the short ball');
});

test('GIO-1: partial help moves sideways only, keeps depth manual, and returns to the middle after the ball', () => {
  const s = incomingRally();
  for (let i = 0; i < 240; i++) stepMatch(s, { ...NO_KEYS, auto: false, moveHelp: 'partial' }, DT);
  assert.equal(s.phase, 'rally');
  assert.ok(Math.abs(s.playerZ) > 0.3, 'partial help covers the sideways run to the ball');
  assert.equal(s.playerX, PLAYER.x, 'partial help leaves depth where the player stands');
  // After the shot the sideways assist goes back to the middle; depth stays manual.
  s.lastHitBy = 0;
  s.ballId += 1; // new ball id: nothing is incoming any more
  setBall(s, [0, 1000, 3], [0, 0, 0]); // park the ball high: the rally stays live and nothing is incoming
  const x = s.playerX;
  // 2.5 s: brake the run to the ball, turn around and accelerate back to the middle.
  for (let i = 0; i < 600; i++) stepMatch(s, { ...NO_KEYS, auto: false, moveHelp: 'partial' }, DT);
  assert.ok(Math.abs(s.playerZ) < 0.05, 'partial help returns sideways to the middle');
  assert.equal(s.playerX, x, 'partial help never moves depth by itself');
});

test('GIO-1: partial help keeps manual depth keys and phone swings working', () => {
  const s = incomingRally();
  for (let i = 0; i < 120; i++) stepMatch(s, { move: 0, moveX: 1, swing: false, auto: false, moveHelp: 'partial' }, DT);
  assert.ok(s.playerX > PLAYER.x + 0.5, 'forward key moves depth under partial help');
  assert.ok(Math.abs(s.playerZ) > 0.2, 'sideways assist still runs under partial help');
  // Phone input (auto true) with partial help: direct swing starts at once, not held for the keyboard cycle.
  const p = incomingRally();
  stepMatch(p, { move: 0, swing: false, auto: true, moveHelp: 'partial' }, DT);
  stepMatch(p, { move: 0, swing: true, shot: 'topspin', power: 0.8, swingTimingAim: true, auto: true, moveHelp: 'partial' }, DT);
  assert.ok(p.swingT >= 0, 'phone swing is immediate under partial help');
});

test('GIO-1: manual help does nothing by itself, and old auto false/true keep their defaults', () => {
  const manual = incomingRally();
  for (let i = 0; i < 240; i++) stepMatch(manual, { ...NO_KEYS, auto: false, moveHelp: 'manual' }, DT);
  assert.equal(manual.playerZ, 0);
  assert.equal(manual.playerX, PLAYER.x);
  // Legacy inputs without moveHelp: auto true (phone default) = full help, auto false = manual.
  const legacyPhone = incomingRally();
  for (let i = 0; i < 240; i++) stepMatch(legacyPhone, { move: 0, swing: false }, DT);
  assert.ok(Math.abs(legacyPhone.playerZ) > 0.5 && legacyPhone.playerX > PLAYER.x + 0.5, 'phone default is full help');
  const legacyKeys = incomingRally();
  for (let i = 0; i < 240; i++) stepMatch(legacyKeys, { ...NO_KEYS, auto: false }, DT);
  assert.equal(legacyKeys.playerZ, 0);
  assert.equal(legacyKeys.playerX, PLAYER.x);
});

test('GIO-1: settings row Aiuto movimento starts Pieno and cycles Pieno → Parziale → Manuale', () => {
  assert.equal(DEFAULT_SETTINGS.moveHelp, 'full');
  const base = newSettingsMenu(choicesFromQuery(''));
  const rows = menuRows(base);
  const idx = rows.findIndex((r) => r.kind === 'option' && r.id === 'moveHelp');
  assert.ok(idx >= 0, 'Aiuto movimento row exists in Impostazioni');
  const row = rows[idx]!;
  assert.equal(row.kind === 'option' ? row.label : '', 'Aiuto movimento');
  assert.equal(row.kind === 'option' ? row.value : '', 'Pieno');
  const at = { ...base, row: idx };
  const r1 = menuKey(at, 'right').menu;
  assert.equal(r1.settings.moveHelp, 'partial');
  const partialRow = menuRows(r1).find((r) => r.kind === 'option' && r.id === 'moveHelp');
  assert.ok(partialRow && partialRow.kind === 'option' && partialRow.value === 'Parziale');
  const r2 = menuKey(r1, 'right').menu;
  assert.equal(r2.settings.moveHelp, 'manual');
  const r3 = menuKey(r2, 'right').menu;
  assert.equal(r3.settings.moveHelp, 'full');
  assert.equal(menuKey(r3, 'left').menu.settings.moveHelp, 'manual');
});
