import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { ClipSet } from '../src/render/mocapClips.ts';
import { cadenceWeight, createRunDriver, RUN_MAX_CADENCE, RUN_MIN_CADENCE, RUN_MIN_SPEED } from '../src/render/mocapRun.ts';

const load = (f: string): ClipSet => JSON.parse(readFileSync(new URL(`../public/mocap/${f}`, import.meta.url), 'utf8')) as ClipSet;
const gait = load('gait.json');
const strokes = load('strokes.json');

test('mocap run: stands still under 0.3 m/s, moves the legs above it', () => {
  const run = createRunDriver(gait, strokes);
  const still = run.update({ t: 0.1, forward: RUN_MIN_SPEED * 0.5, right: 0 });
  assert.equal(still.moving, false);
  assert.equal(still.weight, 0);
  const jog = run.update({ t: 0.2, forward: 5, right: 0 }); // jogFwd captured at 5.7 m/s: inside its playback band
  assert.equal(jog.moving, true);
  assert.equal(jog.weight, 1);
  assert.ok(jog.frame.hips && jog.frame.lAnkle, 'frame has the gait joints');
  assert.ok(jog.frame.rTip, 'arms come from the ready stance (racket tip present)');
  // The racket follows the ready pose, not the swinging arms of the gait capture.
  const ready = run.update({ t: 0.2, forward: 0, right: 0 });
  assert.ok(ready.frame.rTip, 'idle frame is the ready stance');
});

test('mocap run: phase advances with distance, so one cycle covers clip.speed * clip.duration metres', () => {
  const walk = gait.clips.jogFwd!; // the jog clip is the one in use (M2: only the jog clips play)
  const run = createRunDriver(gait, strokes);
  const dt = 1 / 60;
  const first = run.update({ t: 0, forward: walk.speed!, right: 0 });
  let t = 0;
  let half: typeof first | null = null;
  const dur = (walk.frames.length - 1) / gait.fps;
  for (let i = 0; i < Math.round(dur / dt); i++) {
    t += dt;
    const r = run.update({ t, forward: walk.speed!, right: 0 });
    if (!half && t >= dur / 2) half = r;
  }
  const last = run.update({ t: t + dt, forward: walk.speed!, right: 0 });
  // Half a cycle: the legs are swapped with respect to the start.
  const hipDiff = (a: typeof first, b: typeof first): number => Math.abs(a.frame.lAnkle[0] - b.frame.lAnkle[0]) + Math.abs(a.frame.rAnkle[0] - b.frame.rAnkle[0]);
  // After one full cycle the pose is back where it started (a tiny step past the loop point is still close).
  const back = hipDiff(first, last);
  assert.ok(back < 0.12, `one cycle by distance returns to the start pose (diff ${back.toFixed(3)} m)`);
  assert.ok(half !== null);
});

test('mocap run: only the forward jog clip is used; side and diagonal runs fall to the stride steps', () => {
  // The side clips were removed after the M2 check at 0.25x in quality alta (see the side-run test below), so the
  // angle blend of two clips has no second clip left in the shipped set: a run off the forward axis has no clip.
  for (const [f, r] of [[3, 3], [3, -3], [-3, 3], [-3, -3]] as const) {
    const diag = createRunDriver(gait, strokes).update({ t: 0, forward: f, right: r });
    assert.equal(diag.weight, 0, `direction ${f},${r}: stride steps, no clip legs`);
    assert.equal(diag.moving, false, `direction ${f},${r}: no gait clip for a diagonal`);
  }
  // The forward clip inside its band is unchanged: moving, full weight, hips from the clip.
  const jog = createRunDriver(gait, strokes).update({ t: 0.1, forward: gait.clips.jogFwd!.speed!, right: 0 });
  assert.equal(jog.moving, true);
  assert.equal(jog.weight, 1);
});

test('mocap run: clips play only inside their playback band (0.55x .. 1.3x the capture speed)', () => {
  assert.equal(RUN_MIN_CADENCE, 0.55);
  // M2 real measure: outside the band (slow-motion clips, walk clips, the sprint clip below 1.1x) the captured
  // foot slid 10-43 cm per stance against 1.5-2.2 cm of the procedural stride; the stride does those speeds
  assert.equal(cadenceWeight(5.0, 5.7), 1);
  assert.equal(cadenceWeight(2.0, 5.7), 0, 'forward 2 m/s: stride, not a slow-motion jog clip');
  assert.equal(cadenceWeight(1.5, 1.52), 1, 'playback band math: 1.5 m/s is inside the band of a 1.52 m/s clip');
  assert.equal(cadenceWeight(1.5, 1.06), 0, 'the backpedal clip is not used');
  const diag = createRunDriver(gait, strokes).update({ t: 0.1, forward: 4, right: 4 });
  assert.equal(diag.weight, 0, 'diagonals have no clip in band: the stride steps diagonally');
  const back = createRunDriver(gait, strokes).update({ t: 0.1, forward: -3, right: 0 });
  assert.equal(back.weight, 0);
  assert.equal(back.moving, false);
});

test('mocap run: the side run plays the stride steps, not the hopping side clips (0.85-1.98 m/s)', () => {
  const jogRight = gait.clips.jogRight!;
  // M2 check at 0.25x in quality alta: in its band the side clip hopped (toes 10-17 cm above the court, body
  // bouncing 0.94-1.11 m). No clip legs for a side run at any speed, both sides: the procedural stride does it.
  for (const speed of [0.9, 1.3, jogRight.speed!, 1.9]) {
    const r = createRunDriver(gait, strokes).update({ t: 0, forward: 0, right: speed });
    assert.equal(r.weight, 0, `side run ${speed} m/s: no clip legs`);
    assert.equal(r.moving, false, `side run ${speed} m/s: the stride pose steps sideways`);
  }
  for (const speed of [1.0, 1.52, 1.9]) {
    const l = createRunDriver(gait, strokes).update({ t: 0, forward: 0, right: -speed });
    assert.equal(l.weight, 0, `side run to the left at ${speed} m/s: no clip legs`);
  }
  // The forward jog clip still plays in its band and stops beyond 1.3x its capture speed.
  const jogFwd = gait.clips.jogFwd!;
  const fwd = createRunDriver(gait, strokes).update({ t: 0, forward: jogFwd.speed!, right: 0 });
  assert.equal(fwd.weight, 1);
  const fast = createRunDriver(gait, strokes).update({ t: 0, forward: RUN_MAX_CADENCE * jogFwd.speed! * 1.3, right: 0 });
  assert.equal(fast.weight, 0, 'beyond the limit the procedural steps take over');
});
