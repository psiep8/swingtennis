import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { ClipSet } from '../src/render/mocapClips.ts';
import { cadenceWeight, clipFor, createRunDriver, RUN_MAX_CADENCE, RUN_MIN_CADENCE, RUN_MIN_SPEED, runSector } from '../src/render/mocapRun.ts';

const load = (f: string): ClipSet => JSON.parse(readFileSync(new URL(`../public/mocap/${f}`, import.meta.url), 'utf8')) as ClipSet;
const gait = load('gait.json');
const strokes = load('strokes.json');

test('mocap run: no gait clip for any direction or speed; every run is the stride steps', () => {
  // M2 checks at 0.25x in quality alta, vista lontana: jogFwd leaps (toes 29-43 cm up in flight, hips 0.897-1.168 m,
  // two corrupted frames that popped the body to 2.14 m in the game) and the side clips hop; the backpedal clip
  // slides. No clip legs: the procedural stride does every direction and speed.
  for (const dir of ['fwd', 'right', 'back', 'left'] as const) assert.equal(clipFor(dir), '', `direction ${dir}: no clip`);
  const runs: readonly (readonly [number, number])[] = [[5.7, 0], [0, 1.52], [0, -1.52], [-1.06, 0], [3, 3], [3, -3], [-3, 3], [-3, -3], [0, 0], [7, 0], [2, 0]];
  for (const [f, r] of runs) {
    const res = createRunDriver(gait, strokes).update({ t: 0.1, forward: f, right: r });
    assert.equal(res.weight, 0, `direction ${f},${r}: no clip legs`);
    assert.equal(res.moving, false, `direction ${f},${r}: the stride pose moves the legs`);
    assert.ok(res.frame.rTip, `direction ${f},${r}: the ready stance frame is still available`);
  }
  // The stride driver does not depend on the clip data: even an empty gait set asks for no clip legs.
  const empty = { fps: 50, clips: {} } as unknown as ClipSet;
  const none = createRunDriver(empty, strokes).update({ t: 0.1, forward: 6, right: 0 });
  assert.equal(none.weight, 0);
  assert.equal(none.moving, false);
  assert.ok(none.frame.hips && none.frame.lAnkle, 'ready frame has the body joints');
});

test('mocap run: playback band math (0.55x .. 1.3x the capture speed) is unchanged', () => {
  assert.equal(RUN_MIN_SPEED, 0.3);
  assert.equal(RUN_MIN_CADENCE, 0.55);
  assert.equal(RUN_MAX_CADENCE, 1.3);
  // M2 real measure: outside the band (slow-motion clips, walk clips, the sprint clip below 1.1x) the captured
  // foot slid 10-43 cm per stance against 1.5-2.2 cm of the procedural stride; the stride does those speeds.
  assert.equal(cadenceWeight(5.0, 5.7), 1);
  assert.equal(cadenceWeight(2.0, 5.7), 0, 'forward 2 m/s: stride, not a slow-motion jog clip');
  assert.equal(cadenceWeight(1.5, 1.52), 1, 'playback band math: 1.5 m/s is inside the band of a 1.52 m/s clip');
  assert.equal(cadenceWeight(1.5, 1.06), 0, 'the backpedal clip is not used');
  assert.equal(cadenceWeight(RUN_MAX_CADENCE * 5.7, 5.7), 1);
  assert.equal(cadenceWeight(RUN_MAX_CADENCE * 5.7 + 0.01, 5.7), 0);
});

test('mocap run: runSector names the two nearest cardinal directions around the circle', () => {
  const fwd = runSector(5, 0);
  assert.deepEqual([fwd.na, fwd.nb, fwd.u], ['fwd', 'fwd', 0]);
  assert.equal(fwd.speed, 5);
  const right = runSector(0, 1.5);
  assert.deepEqual([right.na, right.nb, right.u], ['right', 'right', 0]);
  const back = runSector(-2, 0);
  assert.deepEqual([back.na, back.nb, back.u], ['back', 'back', 0]);
  const left = runSector(0, -3);
  assert.deepEqual([left.na, left.nb, left.u], ['left', 'left', 0]);
  const diag = runSector(3, 3);
  assert.equal(diag.na, 'fwd');
  assert.equal(diag.nb, 'right');
  assert.ok(Math.abs(diag.u - 0.5) < 1e-9);
  assert.ok(Math.abs(diag.speed - Math.hypot(3, 3)) < 1e-9);
  assert.equal(clipFor(diag.na), '');
  assert.equal(clipFor(diag.nb), '');
});
