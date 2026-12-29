import { test } from 'node:test';
import assert from 'node:assert/strict';
import { beatsOf, CHECK_RALLY, runCheckRally } from '../src/sim/checkRally.ts';

test('M7 scambio di collaudo: the scripted rally plays to the end with every beat', () => {
  const { trace, peakSpeed } = runCheckRally();
  assert.ok(trace.point, 'the point must end');
  assert.equal(trace.point.winner, 0, 'the scripted player wins the point');
  assert.equal(trace.point.reason, 'winner');
  assert.equal(trace.calls.length, 0, 'clean point: no faults or lets');
  assert.equal(trace.hits.length, 11, '6 human swings (serve + 5) and 5 AI swings');
  assert.deepEqual(trace.hits.filter((h) => h.by === 0).map((h) => h.shot), ['serve', 'lob', 'topspin', 'lob', 'drop', 'topspin']);
  // Serve in at the sweet moment (kick serve), then the AI takes it moving in.
  const serve = trace.hits[0]!;
  assert.equal(serve.by, 0);
  assert.ok(serve.serve && serve.kmh > 70 && serve.kmh < 78 && serve.quality > 0.85, `serve ${serve.kmh} km/h q ${serve.quality}`);
  const beats = beatsOf(trace, peakSpeed);
  for (const [name, b] of Object.entries(beats)) assert.equal(b.ok, true, `beat ${name}: ${JSON.stringify(b)}`);
  // The beats with their numbers.
  assert.equal(beats.fondo.humanFromX, -12.35, 'human groundstroke from the baseline');
  assert.ok(beats.fondo.aiFromX >= 9, 'AI groundstroke from the baseline');
  assert.equal(beats.pallonetto.count, 2, 'two lobs that send the AI running back');
  assert.ok(beats.pallonetto.backpedalM[0]! >= 5.5 && beats.pallonetto.backpedalM[1]! >= 7, `backpedals ${beats.pallonetto.backpedalM}`);
  assert.ok(beats.voléeSmorzata.speed >= 6.5, 'drop hit in the air while running in');
  assert.ok(beats.voléeSmorzata.aiX <= 4.5 && beats.voléeSmorzata.aiHeight <= 0.45, 'AI takes the drop low near the net');
  assert.ok(beats.corsaAlNetto.runM >= 10.5, `run to the net ${beats.corsaAlNetto.runM} m`);
  assert.ok(beats.corsaAlNetto.peakSpeed >= 8, `peak speed ${beats.corsaAlNetto.peakSpeed} m/s`);
  assert.ok(beats.sprintAffondo.runM >= 5.5, `AI sprint ${beats.sprintAffondo.runM} m`);
  assert.ok(beats.vincente.kmh >= 105, `winning volley ${beats.vincente.kmh} km/h`);
  assert.ok(beats.vincente.px >= -2, 'winning volley from the net');
  assert.equal(CHECK_RALLY.seed, 7);
});

test('M7 scambio di collaudo: same rally every time, beats follow the trace', () => {
  const a = runCheckRally();
  const b = runCheckRally();
  assert.deepEqual(a, b, 'deterministic: same trace and speeds');
  // A truncated trace (point not played) cannot be a clean rally.
  const cut = { hits: a.trace.hits.slice(0, 5), calls: [], point: null };
  const beatsCut = beatsOf(cut, a.peakSpeed);
  assert.equal(beatsCut.fondo.ok, true);
  assert.equal(beatsCut.pallonetto.ok, false, 'no lob backpedal yet');
  assert.equal(beatsCut.vincente.ok, false);
  // Slow player: the run to the net fails.
  assert.equal(beatsOf(a.trace, 2).corsaAlNetto.ok, false);
  // A call (fault / let) breaks the clean point.
  const dirty = { ...a.trace, calls: ['let'] };
  assert.equal(beatsOf(dirty, a.peakSpeed).vincente.ok, false);
});
