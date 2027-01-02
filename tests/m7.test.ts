import { test } from 'node:test';
import assert from 'node:assert/strict';
import { beatsOf, CHECK_RALLY, RALLY_BEATS, runCheckRally } from '../src/sim/checkRally.ts';

test('M7 scambio di collaudo: the scripted rally plays to the end with every beat', () => {
  const { trace, peakSpeed, beats, ok } = runCheckRally('scambio');
  assert.equal(ok, true, 'every beat of the scambio point holds');
  assert.ok(trace.point, 'the point must end');
  assert.equal(trace.point.winner, 0, 'the scripted player wins the point');
  assert.equal(trace.point.reason, 'winner');
  assert.equal(trace.calls.length, 0, 'clean point: no faults or lets');
  assert.equal(trace.hits.length, 11, '6 human swings (serve + 5) and 5 AI swings');
  // GIO-5: the last swing is a real volley at the net (was a topspin with the volley stroke); the drop volley stays a drop.
  assert.deepEqual(trace.hits.filter((h) => h.by === 0).map((h) => h.shot), ['serve', 'lob', 'topspin', 'lob', 'drop', 'volley']);
  // Serve in at the sweet moment (kick serve), then the AI takes it moving in.
  const serve = trace.hits[0]!;
  assert.equal(serve.by, 0);
  assert.ok(serve.serve && serve.kmh > 70 && serve.kmh < 78 && serve.quality > 0.85, `serve ${serve.kmh} km/h q ${serve.quality}`);
  assert.deepEqual(beats, beatsOf(trace, peakSpeed));
  for (const name of RALLY_BEATS.scambio) assert.equal(beats[name].ok, true, `beat ${name}: ${JSON.stringify(beats[name])}`);
  // The beats with their numbers.
  assert.ok(beats.fondo.humanFromX <= -12.35, `human groundstroke from the baseline area (x ${beats.fondo.humanFromX.toFixed(2)} m)`);
  assert.ok(beats.fondo.aiFromX >= 9, 'AI groundstroke from the baseline');
  assert.equal(beats.pallonetto.count, 2, 'two lobs that send the AI running back');
  assert.ok(beats.pallonetto.backpedalM[0]! >= 5 && beats.pallonetto.backpedalM[1]! >= 7, `backpedals ${beats.pallonetto.backpedalM}`);
  assert.ok(beats.voléeSmorzata.speed >= 5, 'drop hit in the air while running in (near the 5.5 m/s top speed)');
  assert.ok(beats.voléeSmorzata.aiX <= 4.5 && beats.voléeSmorzata.aiHeight <= 0.7, 'AI takes the drop low near the net');
  assert.ok(beats.corsaAlNetto.runM >= 10, `run to the net ${beats.corsaAlNetto.runM} m`);
  assert.ok(beats.corsaAlNetto.peakSpeed >= 5.4, `peak speed ${beats.corsaAlNetto.peakSpeed} m/s (GIO-2 top speed 5.5)`);
  assert.ok(beats.sprintAffondo.runM >= 5.5, `AI sprint ${beats.sprintAffondo.runM} m`);
  assert.ok(beats.vincente.kmh >= 105, `winning volley ${beats.vincente.kmh} km/h`);
  assert.ok(beats.vincente.px >= -2.5, 'winning volley from the net');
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

test('M7 scambio di collaudo: il passante con i piedi piantati vince il punto', () => {
  const run = runCheckRally('passante');
  const { trace, peakSpeed, beats, ok } = run;
  assert.deepEqual(runCheckRally('passante'), run, 'deterministic: same trace and speeds');
  assert.equal(ok, true, 'beats of the passante point');
  assert.ok(trace.point, 'the point must end');
  assert.equal(trace.point.winner, 0);
  assert.equal(trace.point.reason, 'winner');
  assert.equal(trace.calls.length, 0, 'clean point: no faults or lets');
  assert.equal(trace.hits.length, 7, '4 human swings (serve + 3) and 3 AI swings');
  assert.deepEqual(trace.hits.filter((h) => h.by === 0).map((h) => h.shot), ['serve', 'lob', 'topspin', 'topspin']);
  // LOB: the AI runs back under it; then it comes forward and is at the net when the pass leaves the racket.
  const lob = trace.hits[2]!;
  const aiBack = trace.hits[3]!;
  assert.equal(aiBack.by, 1);
  assert.ok(aiBack.ax - lob.ax >= 5 && aiBack.ax >= 9, `AI backpedal ${aiBack.ax - lob.ax} m`);
  const pass = trace.hits[trace.hits.length - 1]!;
  assert.equal(pass.by, 0);
  assert.equal(pass.shot, 'topspin');
  assert.ok(pass.bouncesBefore >= 1, 'groundstroke after the bounce');
  assert.ok(pass.px <= -12, `from the baseline (${pass.px} m)`);
  assert.ok(pass.speed <= 0.1, `planted feet: speed ${pass.speed} m/s`);
  assert.ok(pass.kmh >= 100 && pass.kmh <= 112, `pass ${pass.kmh} km/h`);
  assert.ok(pass.ax <= 3 && (pass.tactic === 'approach' || pass.tactic === 'net'), `AI at the net (${pass.ax} m, ${pass.tactic})`);
  assert.equal(beats.passante.ok, true);
  assert.equal(beats.passante.calls, 0);
  assert.equal(beats.fondo.ok, true, 'the baseline exchange is there too');
  assert.ok(peakSpeed < 6.5, `never leaves the baseline (peak ${peakSpeed} m/s)`);
  // The passante beat needs planted feet and the AI at the net: a running shot or an AI far from the net does not count.
  const last = trace.hits.length - 1;
  const running = { ...trace, hits: trace.hits.map((x, i) => (i === last ? { ...x, speed: 2.5 } : x)) };
  assert.equal(beatsOf(running, peakSpeed).passante.ok, false, 'running shot is not planted feet');
  const aiDeep = { ...trace, hits: trace.hits.map((x, i) => (i === last ? { ...x, ax: 6 } : x)) };
  assert.equal(beatsOf(aiDeep, peakSpeed).passante.ok, false, 'AI away from the net');
  // The long rally ends with a volley from the net, so its passante beat is off there.
  assert.equal(runCheckRally('scambio').beats.passante.ok, false);
});
