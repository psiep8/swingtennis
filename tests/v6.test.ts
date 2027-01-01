import { readApp } from './sorgenti.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NET_SPEC, WIND_BALL } from '../src/config.ts';
import {
  DT,
  SURFACES,
  acceleration,
  stepWithNet,
  type Ball,
  type WindFn,
  type WindVec,
} from '../src/sim/ball.ts';
import { ballWindAt, ballWindFn, windAt, windBallModeFromParam, windBallScale, type BallWindSpec } from '../src/sim/wind.ts';
import { predictArrival, predictLanding } from '../src/sim/ai.ts';
import { predictBounce, solveShot } from '../src/sim/shot.ts';
import { newMatchState, stepMatch } from '../src/sim/match.ts';
import { loadMatch, saveMatch } from '../src/sim/matchRewind.ts';
import { ballView } from '../src/sim/matchShots.ts';
import {
  DEFAULT_SETTINGS,
  choicesFromQuery,
  menuKey,
  menuRows,
  newSettingsMenu,
} from '../src/ui/menu.ts';
import { windArrowDeg } from '../src/ui/hud.ts';

const read = (p: string): string => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const TOPSPIN = { x: 0, y: 0, z: -180 };

/** First bounce of a ball launched from `contact` with `v` (no wind argument = old behaviour). */
function firstBounce(contact = { x: -10, y: 1.0, z: 0 }, v = { x: 22, y: 4, z: 0 }, spin = TOPSPIN, wind?: WindVec) {
  const b: Ball = { p: { ...contact }, v: { ...v }, w: { ...spin } };
  for (let i = 0; i < 3000; i++) {
    if (stepWithNet(b, SURFACES.hard, NET_SPEC, undefined, DT, null, wind).bounced) return { x: b.p.x, z: b.p.z };
  }
  throw new Error('ball never bounced');
}

test('V6 zero wind: acceleration, step and stepWithNet give exactly the old trajectory', () => {
  const v = { x: 24, y: 3, z: -2 };
  const w = { x: 1, y: 30, z: -220 };
  assert.deepEqual(acceleration(v, w), acceleration(v, w, { x: 0, z: 0 }), 'zero wind = no wind at all');
  const run = (wind?: WindVec) => {
    const b: Ball = { p: { x: -10, y: 1.0, z: 0.3 }, v: { x: 22, y: 4, z: -0.5 }, w: { x: 0, y: 8, z: -160 } };
    for (let i = 0; i < 700; i++) stepWithNet(b, SURFACES.hard, NET_SPEC, () => 0.5, DT, null, wind);
    return b;
  };
  assert.deepEqual(run(), run({ x: 0, z: 0 }), 'zero wind vector changes nothing in stepWithNet');
});

test('V6 wind on the ball: headwind shortens, tailwind lengthens, crosswind pushes sideways', () => {
  const still = firstBounce();
  const head = firstBounce(undefined, undefined, undefined, { x: -6, z: 0 });
  const tail = firstBounce(undefined, undefined, undefined, { x: 6, z: 0 });
  const cross = firstBounce(undefined, undefined, undefined, { x: 0, z: 6 });
  assert.ok(head.x < still.x - 0.5, `headwind shortens the shot (${head.x.toFixed(2)} vs ${still.x.toFixed(2)})`);
  assert.ok(tail.x > still.x + 0.5, `tailwind lengthens the shot (${tail.x.toFixed(2)} vs ${still.x.toFixed(2)})`);
  assert.ok(cross.z > still.z + 0.5 && Math.abs(cross.x - still.x) < 0.2, `crosswind pushes the ball sideways (${cross.z.toFixed(2)})`);
  // Drag acts on the air speed relative to the wind: a tailwind pushes forward, a headwind slows the ball down.
  const acc = (wind: WindVec) => acceleration({ x: 20, y: 2, z: 0 }, { x: 0, y: 0, z: 0 }, wind);
  assert.ok(acc({ x: 6, z: 0 }).x > acc({ x: 0, z: 0 }).x, 'tailwind: less drag against the flight');
  assert.ok(acc({ x: -6, z: 0 }).x < acc({ x: 0, z: 0 }).x, 'headwind: more drag');
});

test('V6 solver, predictions and view share the same wind field', () => {
  const wf: WindFn = (t, x, z) => windAt(14, t, x, z, 'forte');
  const t0 = 12;
  const contact = { x: -12.35, y: 0.95, z: 0.5 };
  const target = { x: 5.5, z: 2.0 };
  const req = { contact, target, speed: 26, spin: { x: 0, y: 0, z: -220 }, surface: 'hard' as const };

  // The solver with the wind aims so that the real flight under the same wind lands on the target.
  const vWind = solveShot({ ...req, wind: wf, t0 });
  assert.ok(vWind, 'solver found a launch with wind');
  const landWind = predictBounce(contact, vWind, req.spin, 'hard', NET_SPEC, wf, t0);
  assert.ok(landWind, 'ball lands');
  assert.ok(Math.hypot(landWind.x - target.x, landWind.z - target.z) < 0.25, `wind-aimed shot lands on target (${landWind.x.toFixed(2)}, ${landWind.z.toFixed(2)})`);

  // The same launch solved without wind drifts away under the wind: the wind in the solver matters.
  const vNoWind = solveShot(req);
  assert.ok(vNoWind);
  const landDrift = predictBounce(contact, vNoWind, req.spin, 'hard', NET_SPEC, wf, t0);
  assert.ok(landDrift);
  assert.ok(Math.hypot(landDrift.x - target.x, landDrift.z - target.z) > 0.3, 'no-wind aim drifts with strong wind');

  // predictLanding with the wind equals the real simulated bounce under the same field (same time, same positions).
  const ball: Ball = { p: { ...contact }, v: { ...vWind }, w: { ...req.spin } };
  const view = { ball, ballId: 1, incoming: false, isServe: false, server: 0 as const, serveSide: 0 as const, bounces: 0, surface: 'hard' as const, wind: wf, windT: t0 };
  const viewNoWind = { ...view, wind: null };
  const pred = predictLanding(ball, view, NET_SPEC, 5, 'hard', 1);
  assert.ok(pred, 'prediction under wind');
  const sim: Ball = { p: { ...contact }, v: { ...vWind }, w: { ...req.spin } };
  let bounce: { x: number; z: number; t: number } | null = null;
  for (let i = 1; i <= 5 / DT && !bounce; i++) {
    const r = stepWithNet(sim, SURFACES.hard, NET_SPEC, undefined, DT, null, wf(t0 + (i - 1) * DT, sim.p.x, sim.p.z));
    if (r.bounced) bounce = { x: sim.p.x, z: sim.p.z, t: i * DT };
  }
  assert.ok(bounce, 'simulated bounce');
  assert.ok(Math.abs(pred.x - bounce.x) < 1e-6 && Math.abs(pred.z - bounce.z) < 1e-6 && Math.abs(pred.t - bounce.t) < 1e-9, 'prediction matches the wind flight exactly');
  const predNoWind = predictLanding(ball, viewNoWind, NET_SPEC, 5, 'hard', 1);
  assert.ok(predNoWind);
  assert.ok(Math.hypot(predNoWind.x - bounce.x, predNoWind.z - bounce.z) > 0.3, 'a prediction without wind is off');

  // predictArrival follows the same wind (arrival at the far hitting plane shifts).
  const arrWind = predictArrival(ball, view, NET_SPEC, 5, 'hard', 1, 12.0, false);
  const arrNo = predictArrival(ball, viewNoWind, NET_SPEC, 5, 'hard', 1, 12.0, false);
  assert.ok(arrWind);
  if (arrNo) assert.ok(Math.abs(arrWind.t - arrNo.t) > 0.005 || Math.abs(arrWind.z - arrNo.z) > 0.05, 'arrival prediction moves with the wind');

  // Wiring: the view carries the wind, so AI, autopilot and intent hook read it without extra parameters.
  const ai = read('src/sim/ai.ts');
  for (const t of [
    "Pick<AiView, 'isServe' | 'server' | 'serveSide' | 'bounces' | 'wind' | 'windT'>",
    'const wind = v.wind ?? null;',
    'const t0 = v.windT ?? 0;',
    'wind ? wind(t0 + (i - 1) * DT, b.p.x, b.p.z) : undefined',
  ]) assert.ok(ai.includes(t), `ai.ts: ${t}`);
  assert.equal((ai.match(/const wind = v\.wind \?\? null;/g) ?? []).length, 2, 'both predictions read the wind from the view');
  assert.ok(read('src/sim/autoMove.ts').includes("'wind' | 'windT'"), 'AutoMoveView carries wind and time');
  assert.ok(!read('src/sim/autoDepth.ts').includes('.wind'), 'autopilot predictions: no extra wind arguments');
  assert.ok(read('src/sim/autoDepth.ts').includes('predictArrival(v.ball, v, NET_SPEC, 3, v.surface, side, stance + planeOff, false)'), 'autoDepth calls predictArrival without wind args');
  assert.ok(read('src/sim/intent.ts').includes('predictArrival(view.ball, view, NET_SPEC, 5, view.surface, 0, planeX, volley)'), 'intent hook calls predictArrival without wind args');
  const ms = read('src/sim/matchShots.ts');
  assert.ok(ms.includes('wind: ballWindFn(s.wind), windT: s.t'), 'ballView gets the match wind as a sampler');
  assert.ok(ms.includes('const wind = ballWindFn(s.wind);') && (ms.match(/wind, t0: s\.t/g) ?? []).length === 2, 'solver gets the match wind');
  assert.ok(windAt(14, 12, 0, 0, 'forte') && ballWindFn({ seed: 14, day: 'forte', scale: 0.5 })!(12, 0, 0).x === windAt(14, 12, 0, 0, 'forte').x * 0.5, 'sampler = same field times the scale');
  const shot = read('src/sim/shot.ts');
  assert.ok(shot.includes('wind ? wind(t0 + i * DT, b.p.x, b.p.z) : undefined'), 'shot solver samples the wind along the trial flight');
});

test('V6 match: off by default, deterministic with wind, same wind in the AI predictions', () => {
  const s0 = newMatchState(5, 'normal', 1, 'hard');
  assert.equal(s0.wind, null, 'wind on the ball off by default');

  const spec: BallWindSpec = { seed: 14, day: 'forte', scale: 1 };
  const start = (wind: BallWindSpec | null) => {
    const s = newMatchState(7, 'normal', 1, 'hard');
    s.wind = wind;
    s.phase = 'rally';
    s.isServe = false;
    s.lastHitBy = 0;
    s.bounces = 0;
    s.ballId = 1;
    s.ball = { p: { x: -11, y: 1.0, z: 0.4 }, v: { x: 22, y: 3, z: 0.6 }, w: { x: 0, y: 10, z: -180 } };
    s.prev = { p: { ...s.ball.p }, v: { ...s.ball.v }, w: { ...s.ball.w } };
    return s;
  };
  const neutral = { move: 0, swing: false, hold: false };
  const run = (wind: BallWindSpec | null) => {
    const s = start(wind);
    for (let i = 0; i < 200; i++) stepMatch(s, neutral, DT);
    return s;
  };
  const a = run(spec);
  const b = run(spec);
  assert.deepEqual(a.ball, b.ball, 'same seed + same wind field = identical ball flight');
  assert.deepEqual([a.playerX, a.playerZ, a.ai.x, a.ai.z], [b.playerX, b.playerZ, b.ai.x, b.ai.z], 'same movement predictions too');
  const off = run(null);
  assert.ok(Math.abs(a.ball.p.x - off.ball.p.x) + Math.abs(a.ball.p.z - off.ball.p.z) > 0.3, 'strong wind visibly moves the ball');
  assert.deepEqual(off.ball, run(null).ball, 'no wind is deterministic as before');

  // Rewind buffer: the match state with wind on the ball is plain data and can be snapshotted (browser regression).
  const snap = saveMatch(a);
  assert.deepEqual(snap.wind, spec, 'wind spec survives the snapshot');
  const restored = start(null);
  loadMatch(restored, snap);
  assert.deepEqual(restored.wind, spec);
  assert.deepEqual(restored.ball, a.ball);

  // The views handed to the AI, the autopilot and the intent hook carry the same wind and time.
  const s = start(spec);
  const view = ballView(s, true);
  assert.equal(typeof view.wind, 'function', 'view carries a sampler built from the match spec');
  assert.deepEqual(view.wind!(12, -12, 0), ballWindAt(spec, 12, -12, 0));
  assert.equal(view.windT, s.t);
  const match = read('src/sim/match.ts');
  assert.ok(match.includes('windOnBall(s)') && (match.match(/boundsFor\(s\.surface\), windOnBall\(s\)\)/g) ?? []).length === 2, 'both steps use the wind on the ball');
  assert.ok(match.includes('wind: ballWindFn(s.wind), windT: s.t }'), 'far player view carries the wind');
  assert.ok(match.includes('return ballWindAt(s.wind, s.t, s.ball.p.x, s.ball.p.z);'), 'wind sampled at the ball position and sim time');
});

test('V6 setting and HUD: off by default, light/real/indoor rules, menu row and scoreboard arrow', () => {
  assert.equal(WIND_BALL.off, 0);
  assert.ok(WIND_BALL.light > 0.2 && WIND_BALL.light < 0.5, 'light: about a third of the wind');
  assert.equal(WIND_BALL.real, 1);
  assert.equal(windBallScale('off', 'hard'), 0);
  assert.equal(windBallScale('light', 'hard'), WIND_BALL.light);
  assert.equal(windBallScale('real', 'hard'), WIND_BALL.real);
  for (const m of ['off', 'light', 'real'] as const) assert.equal(windBallScale(m, 'indoor'), 0, 'indoor: no wind on the ball');
  assert.equal(windBallModeFromParam('no'), 'off');
  assert.equal(windBallModeFromParam('leggero'), 'light');
  assert.equal(windBallModeFromParam('Reale'), 'real');
  assert.equal(windBallModeFromParam('?'), null);
  assert.equal(windBallModeFromParam(null), null);

  assert.equal(DEFAULT_SETTINGS.windBall, 'off', 'off by default');
  const base = newSettingsMenu(choicesFromQuery(''), { ...DEFAULT_SETTINGS });
  const rows = menuRows(base);
  const idx = rows.findIndex((r) => r.kind === 'option' && r.id === 'windBall');
  assert.ok(idx >= 0, 'settings menu has the wind-on-ball row');
  const row = rows[idx]!;
  assert.ok(row.kind === 'option' && row.label === 'Vento sulla palla' && row.value === 'No');
  const next = (m: typeof base, key: 'right' | 'left') => menuKey({ ...m, row: idx }, key).menu;
  const light = next(base, 'right');
  assert.equal(menuRows(light)[idx]!.kind === 'option' && (menuRows(light)[idx] as { value: string }).value, 'Leggero');
  const real = next(light, 'right');
  assert.equal(menuRows(real)[idx]!.kind === 'option' && (menuRows(real)[idx] as { value: string }).value, 'Reale');
  const back = next(real, 'right');
  assert.equal((menuRows(back)[idx] as { value: string }).value, 'No', 'cycles back to off');
  assert.equal((menuRows(next(base, 'left'))[idx] as { value: string }).value, 'Reale', 'left goes to the last value');

  assert.ok(Math.abs(windArrowDeg({ x: 1, z: 0 })) < 1e-9, 'wind toward the net: arrow points up');
  assert.ok(Math.abs(windArrowDeg({ x: 0, z: 1 }) - 90) < 1e-9, 'wind to +z: arrow to the right');
  assert.ok(Math.abs(Math.abs(windArrowDeg({ x: -1, z: 0 })) - 180) < 1e-9, 'wind from the net: arrow down');

  const html = read('index.html');
  assert.ok(html.includes('id="sb-wind"') && html.includes('id="sb-wind-arrow"'), 'wind arrow in the scoreboard');
  const hud = read('src/ui/hud.ts');
  for (const t of ['setWind(w)', 'rotate(${deg}deg)', 'Vento ${speed.toFixed(1)} m/s', 'windEl.classList.toggle(\'hidden\', !on)']) assert.ok(hud.includes(t), `hud.ts: ${t}`);
  assert.ok(read('src/style.css').includes('#sb-wind.hidden'), 'wind chip hidden style');
  const main = readApp();
  assert.ok(!main.includes('ballWind'), 'no duplicate wind state in main: match.wind is the only source');
  for (const t of [
    'windBallModeFromParam(query.get(\'ventopalla\'))',
    'const k = windBallScale(uiSettings.windBall, surface);',
    'match.wind = k > 0 ? { seed: windSeed, day: windDay, scale: k } : null;',
    'hud.setWind(match.wind ? windNow : null);',
    'syncBallWind();',
  ]) assert.ok(main.includes(t), `main.ts: ${t}`);
});
