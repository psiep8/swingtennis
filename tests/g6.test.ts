import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { MatchEvent } from '../src/sim/matchTypes.ts';
import {
  TRAINING,
  clockText,
  newTraining,
  stepTraining,
  trainingRemaining,
  trainingStage,
  trainingStars,
  trainingSummary,
  trainingTitle,
  type TrainingState,
} from '../src/sim/training.ts';

const hit = (by: 0 | 1, label: 'perfect' | 'good' | 'weak', serve = false): MatchEvent =>
  ({ type: 'hit', by, quality: label === 'perfect' ? 1 : label === 'good' ? 0.7 : 0.3, label, speedKmh: 100, serve });
const point = (winner: 0 | 1): MatchEvent => ({ type: 'point', winner, reason: 'winner' });

test('G6 training: three 20-second drills, one minute total', () => {
  assert.equal(TRAINING.seconds, 60);
  assert.equal(TRAINING.stageSeconds, 20);
  assert.equal(TRAINING.stages.length, 3);
  assert.deepEqual(TRAINING.stages.map((s) => s.metric), ['good', 'perfect', 'points']);
  assert.deepEqual(TRAINING.stages.map((s) => s.target), [3, 2, 1]);
  for (const s of TRAINING.stages) assert.ok(s.title.length > 0 && s.goal.length > 0 && s.tip.length > 0);
  const tr = newTraining();
  assert.equal(tr.elapsed, 0);
  assert.equal(tr.stage, 0);
  assert.equal(tr.done, false);
  assert.equal(trainingRemaining(tr), 60);
  assert.equal(trainingStage(tr).id, 'tempo');
  assert.equal(trainingStars(tr), 0);
  assert.equal(clockText(60), '01:00');
  assert.equal(clockText(7.4), '00:07');
  assert.equal(clockText(0), '00:00');
});

test('G6 training: stage 1 counts good/perfect groundstrokes, serves and misses do not count', () => {
  const tr = newTraining();
  stepTraining(tr, 1, [hit(0, 'weak'), hit(0, 'good'), hit(0, 'perfect', true), hit(1, 'perfect')]);
  assert.equal(tr.progress, 1, 'only good/perfect groundstrokes by player 0');
  assert.equal(tr.totals.good, 1);
  assert.equal(tr.totals.perfect, 0, 'a perfect serve is not a training hit');
  stepTraining(tr, 1, [hit(0, 'good'), hit(0, 'perfect')]);
  assert.equal(tr.progress, 3);
  assert.equal(tr.totals.good, 3);
  assert.equal(tr.totals.perfect, 1, 'a perfect groundstroke counts as good and as perfect');
  // A point before the stage ends does not count in stage 1.
  stepTraining(tr, 1, [point(0)]);
  assert.equal(tr.progress, 3);
  assert.equal(tr.totals.points, 1);
  assert.equal(tr.results.length, 0, 'stage 1 is checked when its 20 seconds are over');
});

test('G6 training: stages end every 20 seconds and the objective is met only at the target', () => {
  const tr = newTraining();
  stepTraining(tr, 1, [hit(0, 'good'), hit(0, 'good')]); // 2 < 3
  stepTraining(tr, 19, []);
  assert.equal(tr.elapsed, 20);
  assert.equal(tr.results.length, 1);
  assert.equal(tr.results[0], false, 'only 2 good hits: objective missed');
  assert.equal(tr.stage, 1);
  assert.equal(tr.progress, 0, 'progress restarts for the new drill');
  assert.equal(trainingStage(tr).id, 'preparazione');
  // Stage 2 wants 2 perfect hits: good hits do not count.
  stepTraining(tr, 5, [hit(0, 'good'), hit(0, 'perfect'), hit(0, 'perfect')]);
  assert.equal(tr.progress, 2);
  stepTraining(tr, 15, []);
  assert.equal(tr.stage, 2);
  assert.equal(tr.results[1], true, '2 perfect hits: objective met');
  assert.equal(trainingStage(tr).id, 'scambio');
  assert.equal(tr.progress, 0);
  assert.equal(tr.totals.good, 5, '2 good in stage 1 + 1 good and 2 perfect in stage 2');
  assert.equal(tr.totals.perfect, 2);
});

test('G6 training: stage 3 counts points won; the session ends at 60 seconds with its score', () => {
  const tr = newTraining();
  stepTraining(tr, 40, []);
  assert.equal(tr.stage, 2);
  stepTraining(tr, 10, [point(1), point(1)]);
  assert.equal(tr.progress, 0, 'lost points do not count');
  stepTraining(tr, 5, [point(0)]);
  assert.equal(tr.progress, 1);
  assert.equal(tr.done, false);
  stepTraining(tr, 5, []);
  assert.equal(tr.done, true);
  assert.equal(tr.elapsed, 60);
  assert.equal(trainingRemaining(tr), 0);
  assert.equal(tr.results.length, 3);
  assert.equal(tr.results[2], true);
  assert.equal(trainingStars(tr), 1);
  assert.equal(trainingTitle(tr), 'Allenamento: 1/3 obiettivi');
  assert.equal(trainingSummary(tr), 'Colpi buoni 0 · Perfetti 0 · Punti vinti 1');
  // After the end nothing changes: no more time, events or progress.
  const snapshot = JSON.parse(JSON.stringify(tr)) as TrainingState;
  stepTraining(tr, 30, [hit(0, 'perfect'), point(0)]);
  assert.deepEqual(tr, snapshot);
});

test('G6 training: all three objectives met gives 3/3 stars; time is clamped and negative dt ignored', () => {
  const tr = newTraining();
  stepTraining(tr, 1, [hit(0, 'good'), hit(0, 'good'), hit(0, 'perfect')]);
  stepTraining(tr, 19, []);
  assert.equal(tr.results[0], true);
  stepTraining(tr, 1, [hit(0, 'perfect'), hit(0, 'perfect')]);
  stepTraining(tr, 19, []);
  assert.equal(tr.results[1], true);
  stepTraining(tr, 1, [point(0)]);
  stepTraining(tr, 19, []);
  assert.equal(tr.done, true);
  assert.deepEqual(tr.results, [true, true, true]);
  assert.equal(trainingStars(tr), 3);
  assert.equal(trainingTitle(tr), 'Allenamento: 3/3 obiettivi');
  // Negative dt does not rewind the clock; extra time is clamped to 60 s.
  const t2 = newTraining();
  stepTraining(t2, -5, []);
  assert.equal(t2.elapsed, 0);
  stepTraining(t2, 100, []);
  assert.equal(t2.elapsed, 60);
  assert.equal(t2.done, true);
  assert.equal(t2.results.length, 3);
});
