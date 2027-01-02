// GIO-5 (docs/PIANO-G9.md §3): all shots are real and distinct: flat, topspin, slice, lob, drop, volley, smash,
// three serves, stretched forehand (dritto in allungo) and the between-the-legs recovery (colpo fra le gambe, only
// with the ball behind the player). Checked on the shot table, on the contact choice, on real match steps, on the
// stroke choice (procedural poses and the borrowed mocap clips used until the captured clips of GIC-2).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BALL_RADIUS, DT, SURFACES, stepWithNet } from '../src/sim/ball.ts';
import { NET_SPEC, PLAYER, SHOT_TABLE, SPEED, type ShotKind } from '../src/config.ts';
import type { SwingType } from '../src/net/protocol.ts';
import { drainMatchEvents, launchServe, newMatchState, stepMatch, type MatchEvent, type MatchInput, type MatchState } from '../src/sim/match.ts';
import { aimCue } from '../src/sim/indicators.ts';
import { aimTarget } from '../src/sim/matchShots.ts';
import { contactShot } from '../src/sim/shotKind.ts';
import { STROKE_NAMES } from '../src/sim/stroke.ts';
import { createMocapDriver } from '../src/render/mocapPlayer.ts';
import type { ClipSet } from '../src/render/mocapClips.ts';
import { gripFor } from '../src/render/grip.ts';
import { STROKES } from '../src/render/strokes.ts';

const MANUAL: MatchInput = { move: 0, moveX: 0, auto: false, swing: false };
type Hit = Extract<MatchEvent, { type: 'hit' }>;

/** Replace the ball (and its previous state) to set up a specific trajectory. */
function setBall(s: MatchState, p: [number, number, number], v: [number, number, number]): void {
  s.ball = { p: { x: p[0], y: p[1], z: p[2] }, v: { x: v[0], y: v[1], z: v[2] }, w: { x: 0, y: 0, z: 0 } };
  s.prev = { p: { ...s.ball.p }, v: { ...s.ball.v }, w: { ...s.ball.w } };
}

/** Rally in progress: the AI just hit (lastHitBy = 1); bounces are set by each test. */
function rally(seed = 1, playerX: number = PLAYER.x, playerZ = 0): MatchState {
  const s = newMatchState(seed, 'normal');
  s.phase = 'rally';
  s.isServe = false;
  s.lastHitBy = 1;
  s.bounces = 1;
  s.playerX = playerX;
  s.playerZ = playerZ;
  return s;
}

/** Step the match until the first human hit (swing asked on the first step only); returns that hit event. */
function hitFrom(s: MatchState, first: Partial<MatchInput>, steps = 90): Hit | null {
  for (let i = 0; i < steps; i++) {
    stepMatch(s, { ...MANUAL, ...(i === 0 ? first : {}) }, DT);
    for (const e of drainMatchEvents(s)) if (e.type === 'hit' && e.by === 0 && !e.serve) return e;
  }
  return null;
}

/** Fly the current ball alone through the real physics and net: first bounce, highest point, height at the net. */
function flight(s: MatchState): { x: number; z: number; crossY: number; maxY: number } | null {
  const b = { p: { ...s.ball.p }, v: { ...s.ball.v }, w: { ...s.ball.w } };
  let crossY = -1;
  let maxY = b.p.y;
  for (let i = 0; i < 240 * 6; i++) {
    const prevX = b.p.x;
    const r = stepWithNet(b, SURFACES.hard, NET_SPEC, () => 0.5, DT);
    if (r.net === 'net') return null;
    maxY = Math.max(maxY, b.p.y);
    if (crossY < 0 && prevX < 0 && b.p.x >= 0) crossY = b.p.y;
    if (r.bounced) return { x: b.p.x, z: b.p.z, crossY, maxY };
  }
  return null;
}

function landsIn(s: MatchState, label: string): { x: number; z: number; crossY: number; maxY: number } {
  const f = flight(s);
  assert.ok(f, `${label}: clears the net`);
  assert.ok(f.crossY > NET_SPEC.centreHeight, `${label}: over the tape (${f.crossY.toFixed(2)} m)`);
  assert.ok(f.x > 0 && f.x < 11.885 + BALL_RADIUS, `${label}: lands in the far court (x ${f.x.toFixed(2)} m)`);
  assert.ok(Math.abs(f.z) <= 4.115 + BALL_RADIUS, `${label}: inside the singles court (z ${f.z.toFixed(2)} m)`);
  return f;
}

test('GIO-5 shot table: eight kinds, and the real shot at contact is volley, smash, tweener or the chosen shot', () => {
  const kinds: ShotKind[] = ['flat', 'topspin', 'slice', 'lob', 'drop', 'volley', 'smash', 'tweener'];
  for (const k of kinds) {
    assert.ok(SHOT_TABLE[k], `${k}: depth and spin profile`);
    assert.ok(SPEED.baseKmh[k] > 0, `${k}: base speed`);
  }
  // Characters: drop is the shortest, lob and tweener are deep, smash is the fastest profile, the volley is flatter.
  assert.ok(SHOT_TABLE.drop.depthMax < SHOT_TABLE.slice.depthMin, 'drop is much shorter than a slice');
  assert.ok(SHOT_TABLE.lob.depthMin >= 9.5 && SHOT_TABLE.tweener.depthMin >= 9.5, 'lob and tweener land deep');
  assert.ok(SHOT_TABLE.smash.speed > SHOT_TABLE.flat.speed && SPEED.baseKmh.smash > SPEED.baseKmh.flat, 'smash is the fastest');
  assert.ok(SHOT_TABLE.volley.spin > 0 && SHOT_TABLE.volley.spin < SHOT_TABLE.topspin.spin, 'volley is flatter than a topspin');
  // Contact choice (pure): behind → tweener; overhead at swing start → smash; in the air → volley; else chosen.
  const base = { bounces: 1, shot: 'topspin' as SwingType };
  for (const sh of ['flat', 'topspin', 'slice', 'lob', 'drop'] as const) assert.equal(contactShot({ ...base, shot: sh }), sh, `groundstroke ${sh}`);
  assert.equal(contactShot({ ...base, bounces: 0 }), 'volley', 'ball met in the air: volley');
  assert.equal(contactShot({ ...base, bounces: 0, shot: 'drop' }), 'drop', 'a drop met in the air stays a drop volley');
  assert.equal(contactShot({ ...base, smash: true }), 'smash', 'ball overhead at swing start: smash');
  assert.equal(contactShot({ ...base, smash: true, bounces: 0 }), 'smash', 'smash wins over volley');
  assert.equal(contactShot({ ...base, behind: true }), 'tweener', 'ball behind: recovery between the legs');
  assert.equal(contactShot({ ...base, behind: true, smash: true, bounces: 0 }), 'tweener', 'behind wins over all');
  // The tweener exists only as a recovery behind the player: never chosen by a key.
  for (const sh of ['flat', 'topspin', 'slice', 'lob', 'drop'] as const) {
    for (const bounces of [0, 1, 2]) for (const smash of [false, true]) {
      const k = contactShot({ bounces, smash, shot: sh });
      assert.notEqual(k, 'tweener', `${sh} after ${bounces} bounces (smash ${smash}) is not a tweener`);
    }
  }
});

test('GIO-5 chosen shots: flat, topspin, slice, lob and drop are played in a real match step and fly as promised', () => {
  const out: Record<string, { kmh: number; x: number; maxY: number }> = {};
  for (const shot of ['flat', 'topspin', 'slice', 'lob', 'drop'] as const) {
    const s = rally();
    setBall(s, [PLAYER.x + PLAYER.contactX + PLAYER.reachX + 0.25, PLAYER.sweetHeight, 0.4], [-2.5, 0, 0]);
    const hit = hitFrom(s, { swing: true, shot });
    assert.ok(hit, `${shot}: hit in a real match step`);
    assert.equal(hit.shot, shot, `${shot}: the event carries the chosen shot`);
    assert.equal(s.swingShot, shot);
    assert.equal(s.swingStroke, shot === 'slice' || shot === 'drop' ? 'forehandSlice' : 'forehand', `${shot}: stroke`);
    const f = landsIn(s, shot);
    out[shot] = { kmh: hit.speedKmh, x: f.x, maxY: f.maxY };
  }
  assert.ok(out.flat!.kmh > out.slice!.kmh, `flat is faster than slice (${out.flat!.kmh} vs ${out.slice!.kmh} km/h)`);
  assert.ok(out.topspin!.kmh > out.slice!.kmh, `topspin is faster than slice (${out.topspin!.kmh} vs ${out.slice!.kmh} km/h)`);
  assert.ok(out.lob!.maxY > out.flat!.maxY + 0.5, `lob flies higher (${out.lob!.maxY.toFixed(2)} vs ${out.flat!.maxY.toFixed(2)} m)`);
  assert.ok(out.drop!.x < out.flat!.x - 3, `drop lands much shorter (${out.drop!.x.toFixed(2)} vs ${out.flat!.x.toFixed(2)} m)`);
});

test('GIO-5 situational shots: volley, smash, stretched forehand and between-the-legs recovery', () => {
  // Volley: forehand and backhand, ball met in the air, real shot 'volley', lands in.
  const vol: number[] = [];
  for (const [z, stroke] of [[0.4, 'volleyFh'], [-0.4, 'volleyBh']] as const) {
    const s = rally(1, -2, 0);
    setBall(s, [-2 + PLAYER.contactX + PLAYER.reachX + 0.25, 1.1, z], [-2.5, 0, 0]);
    s.bounces = 0;
    const hit = hitFrom(s, { swing: true, shot: 'topspin', power: 0.8 });
    assert.ok(hit, `volley z ${z}: hit in the air`);
    assert.equal(hit.shot, 'volley', `volley z ${z}: the event says volley, not topspin`);
    assert.equal(s.swingStroke, stroke);
    landsIn(s, `volley ${stroke}`);
    vol.push(hit.speedKmh);
  }
  // Smash: ball overhead, real shot 'smash', fast and in court.
  const sm = rally(1, -2, 0);
  setBall(sm, [-2 + PLAYER.contactX + PLAYER.reachX + 0.25, 2.05, 0.2], [-2.5, 0, 0]);
  sm.bounces = 0;
  const hitSm = hitFrom(sm, { swing: true, shot: 'flat', power: 0.8 });
  assert.ok(hitSm, 'smash: hit overhead');
  assert.equal(hitSm.shot, 'smash');
  assert.equal(sm.swingStroke, 'smash');
  landsIn(sm, 'smash');
  assert.ok(hitSm.speedKmh > Math.max(...vol), `smash is faster than the volley (${hitSm.speedKmh} vs ${vol.map((v) => v.toFixed(0)).join('/')} km/h)`);

  // Stretched forehand (dritto in allungo): ball far to the forehand side; the shot stays the chosen one and lands in.
  const fh = rally();
  setBall(fh, [PLAYER.x + PLAYER.contactX + PLAYER.reachX + 0.25, PLAYER.sweetHeight, 0.95], [-2.5, 0, 0]);
  const hitFh = hitFrom(fh, { swing: true, shot: 'topspin', power: 0.6 });
  assert.ok(hitFh, 'stretched forehand: hit');
  assert.equal(fh.swingStroke, 'forehandStretch', 'ball beyond 0.85 m on the forehand side: dritto in allungo');
  assert.equal(hitFh.shot, 'topspin', 'the stretched forehand is still the chosen shot');
  landsIn(fh, 'stretched forehand');
  // Stretched backhand on the other side keeps the recover stroke.
  const bh = rally();
  setBall(bh, [PLAYER.x + PLAYER.contactX + PLAYER.reachX + 0.25, PLAYER.sweetHeight, -0.95], [-2.5, 0, 0]);
  const hitBh = hitFrom(bh, { swing: true, shot: 'topspin', power: 0.6 });
  assert.ok(hitBh, 'stretched backhand: hit');
  assert.equal(bh.swingStroke, 'recover');

  // Between-the-legs recovery (colpo fra le gambe): ball already bounced behind the player: defensive lob, only here.
  const tw = rally();
  setBall(tw, [PLAYER.x - 0.6, 0.9, 0.3], [-1.5, 0, 0]);
  const hitTw = hitFrom(tw, { swing: true, shot: 'topspin' });
  assert.ok(hitTw, 'behind: recovery hit from the back box');
  assert.equal(tw.swingStroke, 'tweener');
  assert.equal(hitTw.shot, 'tweener', 'the event says tweener, not the chosen topspin');
  assert.ok(tw.swingBack, 'the swing was latched with the ball behind the feet');
  const fTw = landsIn(tw, 'tweener');
  assert.ok(fTw.maxY > 2.5, `tweener is a high defensive lob (top ${fTw.maxY.toFixed(2)} m)`);
});

test('GIO-5 smash threshold: animation and real shot use the same ball height at swing start', () => {
  // Ball under 1.80 m at swing start, rising over 1.80 m before contact: volley stroke and real shot volley.
  const low = rally(1, -2, 0);
  setBall(low, [-2 + PLAYER.contactX + PLAYER.reachX + 0.25, 1.74, 0.4], [-2.5, 1.6, 0]);
  low.bounces = 0;
  const hitLow = hitFrom(low, { swing: true, shot: 'topspin' });
  assert.ok(hitLow, 'rising ball: hit');
  assert.equal(low.swingStroke, 'volleyFh', 'under 1.80 m at swing start: volley stroke');
  assert.equal(hitLow.shot, 'volley', 'under 1.80 m at swing start: real shot volley, even if the ball rises over 1.80 m before contact');
  landsIn(low, 'rising volley');
  // Ball over 1.80 m at swing start, falling under it before contact: smash stroke and real shot smash.
  const high = rally(1, -2, 0);
  setBall(high, [-2 + PLAYER.contactX + PLAYER.reachX + 0.25, 2.0, 0.4], [-2.5, -3, 0]);
  high.bounces = 0;
  const hitHigh = hitFrom(high, { swing: true, shot: 'topspin' });
  assert.ok(hitHigh, 'falling ball: hit');
  assert.equal(high.swingStroke, 'smash', 'over 1.80 m at swing start: smash stroke');
  assert.equal(hitHigh.shot, 'smash', 'over 1.80 m at swing start: real shot smash, even if the ball falls under 1.80 m before contact');
  landsIn(high, 'falling smash');
});

test('GIO-5 reticle: the aimed target follows the real shot predicted at contact (volley, smash)', () => {
  const reticleX = (ballY: number): number => {
    const s = rally();
    s.bounces = 0;
    setBall(s, [PLAYER.x + PLAYER.contactX + 2.5, ballY, 0], [-12, 0, 0]);
    s.holding = true;
    s.holdShot = 'topspin';
    s.holdT = 0.2;
    s.aimActive = true;
    s.intent.targetId = s.ballId;
    s.intent.relT = 0.2;
    s.intent.shot = 'topspin';
    const cue = aimCue(s);
    assert.ok(cue.show, `reticle shown with the ball at ${ballY} m`);
    return cue.x;
  };
  const volleyX = reticleX(1.3);
  assert.ok(Math.abs(volleyX - aimTarget(0, 0, 'volley').x) < 1e-9, `ball in the air: reticle on the volley target (${volleyX.toFixed(2)} m)`);
  assert.ok(Math.abs(volleyX - aimTarget(0, 0, 'topspin').x) > 0.5, 'not on the chosen topspin depth');
  const smashX = reticleX(2.25);
  assert.ok(Math.abs(smashX - aimTarget(0, 0, 'smash').x) < 1e-9, `ball overhead: reticle on the smash target (${smashX.toFixed(2)} m)`);
  assert.ok(Math.abs(smashX - aimTarget(0, 0, 'topspin').x) > 0.05, 'not on the chosen topspin depth');
});

test('GIO-5 three serves: flat, slice and kick launch as serves with their own speed and spin', () => {
  const out: Record<string, { kmh: number; spinZ: number; spinY: number }> = {};
  for (const type of ['flat', 'slice', 'kick'] as const) {
    const s = newMatchState(1, 'normal');
    s.phase = 'serve';
    assert.ok(launchServe(s, 1, type), `${type}: serve launched`);
    assert.equal(s.serveType, type);
    assert.equal(s.phase, 'serveFlight');
    const ev = drainMatchEvents(s).find((e) => e.type === 'hit');
    assert.ok(ev && ev.type === 'hit' && ev.serve && ev.shot === 'serve', `${type}: serve hit event`);
    out[type] = { kmh: s.lastSpeedKmh, spinZ: Math.abs(s.ball.w.z), spinY: Math.abs(s.ball.w.y) };
  }
  assert.ok(out.flat!.kmh > out.slice!.kmh && out.slice!.kmh > out.kick!.kmh, `speeds: flat ${out.flat!.kmh}, slice ${out.slice!.kmh}, kick ${out.kick!.kmh} km/h`);
  assert.ok(out.kick!.spinZ > out.slice!.spinZ && out.kick!.spinZ > out.flat!.spinZ, 'kick carries the most topspin');
  assert.ok(out.slice!.spinY > out.kick!.spinY && out.slice!.spinY > out.flat!.spinY, 'slice bends the most sideways');
});

test('GIO-5 new strokes: every stroke has a pose, grips and (borrowed) mocap clips with finite joints', () => {
  for (const n of STROKE_NAMES) assert.ok(STROKES[n], `procedural pose for ${n}`);
  assert.equal(gripFor('forehandStretch'), 'eastern');
  assert.equal(gripFor('tweener'), 'continental');
  const clips = JSON.parse(readFileSync(new URL('../public/mocap/strokes.json', import.meta.url), 'utf8')) as ClipSet;
  for (const [stroke, clip] of [['forehandStretch', 'forehand'], ['tweener', 'volleyBh']] as const) {
    const d = createMocapDriver(clips);
    let shown: { frame: unknown; clip?: string } | null = null;
    for (let i = 0; i < 70; i++) {
      const t = i / 60;
      const swingT = i >= 20 ? (i - 20) / 60 : -1;
      const r = d.update({
        t, x: PLAYER.x, z: 0, facing: 1, backhand: 2, swingT, serveT: -1, incoming: false, stroke,
        ball: { x: PLAYER.x + PLAYER.contactX - 0.2, y: 0.9, z: 0.3 },
      });
      if (i === 35) shown = r;
    }
    assert.ok(shown && shown.frame, `${stroke}: a mocap frame is shown during the swing`);
    assert.equal(shown!.clip, clip, `${stroke}: plays the borrowed ${clip} clip until the captured clip (GIC-2)`);
    assert.ok(Object.values(shown!.frame as Record<string, number[]>).every((p) => p.every(Number.isFinite)), `${stroke}: finite joints`);
  }
});
