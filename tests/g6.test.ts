import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { MatchEvent } from '../src/sim/matchTypes.ts';
import {
  TRAINING,
  clockText,
  newTraining,
  stepTraining,
  trainingDone,
  trainingPanel,
  trainingRemaining,
  trainingStage,
  trainingStageIndex,
  trainingStars,
  trainingTitle,
} from '../src/sim/training.ts';

const hit = (by: 0 | 1, label: 'perfect' | 'good' | 'weak', serve = false): MatchEvent =>
  ({ type: 'hit', by, quality: label === 'perfect' ? 1 : label === 'good' ? 0.7 : 0.3, label, speedKmh: 100, serve, shot: serve ? 'serve' : 'topspin' });
const point = (winner: 0 | 1): MatchEvent => ({ type: 'point', winner, reason: 'winner' });

test('G6 training: three 20-second drills, one minute total', () => {
  assert.equal(TRAINING.seconds, 60);
  assert.equal(TRAINING.stageSeconds, 20);
  assert.equal(TRAINING.stages.length, 3);
  assert.deepEqual(TRAINING.stages.map((s) => s.metric), ['good', 'perfect', 'points']);
  assert.deepEqual(TRAINING.stages.map((s) => s.target), [3, 2, 1]);
  for (const s of TRAINING.stages) assert.ok(s.title.length > 0 && s.goal.length > 0 && s.tip.length > 0);
  const tr = newTraining();
  assert.equal(tr.t, 0);
  assert.deepEqual(tr.progress, [0, 0, 0]);
  assert.deepEqual(tr.totals, { good: 0, perfect: 0, points: 0 });
  assert.equal(trainingDone(tr), false);
  assert.equal(trainingRemaining(tr), 60);
  assert.equal(trainingStageIndex(tr), 0);
  assert.equal(trainingStage(tr).id, 'tempo');
  assert.equal(trainingStars(tr), 0);
  assert.equal(clockText(60), '01:00');
  assert.equal(clockText(7.4), '00:07');
  assert.equal(clockText(0), '00:00');
});

test('G6 training: stage 1 counts good/perfect groundstrokes, serves and misses do not count', () => {
  const tr = newTraining();
  stepTraining(tr, 1, [hit(0, 'weak'), hit(0, 'good'), hit(0, 'perfect', true), hit(1, 'perfect')]);
  assert.equal(tr.progress[0], 1, 'only good/perfect groundstrokes by player 0');
  assert.equal(tr.totals.good, 1);
  assert.equal(tr.totals.perfect, 0, 'a perfect serve does not count');
  stepTraining(tr, 1, [hit(0, 'good'), hit(0, 'perfect')]);
  assert.equal(tr.progress[0], 3);
  assert.equal(tr.totals.good, 3);
  assert.equal(tr.totals.perfect, 1, 'a perfect groundstroke counts as good and as perfect');
  // A point in stage 1 does not count for the first drill (and does not raise stage 3 yet).
  stepTraining(tr, 1, [point(0)]);
  assert.equal(tr.progress[0], 3);
  assert.equal(tr.progress[2], 0);
  assert.equal(tr.totals.points, 1);
});

test('G6 training: the stage follows the clock; each stage has its own counter and objective', () => {
  const tr = newTraining();
  stepTraining(tr, 1, [hit(0, 'good'), hit(0, 'good')]); // stage 1: 2 < 3
  stepTraining(tr, 19, []);
  assert.equal(tr.t, 20);
  assert.equal(trainingStageIndex(tr), 1, 'at 20 s the second drill starts');
  assert.equal(trainingStage(tr).id, 'preparazione');
  assert.equal(trainingStars(tr), 0, 'stage 1 missed with 2 hits');
  // Stage 2 wants 2 perfect hits: good hits do not count.
  stepTraining(tr, 5, [hit(0, 'good'), hit(0, 'perfect'), hit(0, 'perfect')]);
  assert.equal(tr.progress[1], 2);
  assert.equal(tr.progress[0], 2, 'earlier stage keeps its own counter');
  stepTraining(tr, 15, []);
  assert.equal(tr.t, 40);
  assert.equal(trainingStageIndex(tr), 2);
  assert.equal(trainingStage(tr).id, 'scambio');
  assert.equal(trainingStars(tr), 1, 'stage 2 met, stage 1 missed');
  assert.deepEqual(tr.totals, { good: 5, perfect: 2, points: 0 });
});

test('G6 training: stage 3 counts points won; the session ends at 60 seconds with its score', () => {
  const tr = newTraining();
  stepTraining(tr, 40, []);
  assert.equal(trainingStageIndex(tr), 2);
  stepTraining(tr, 10, [point(1), point(1)]);
  assert.equal(tr.progress[2], 0, 'lost points do not count');
  stepTraining(tr, 5, [point(0)]);
  assert.equal(tr.progress[2], 1);
  assert.equal(trainingDone(tr), false);
  stepTraining(tr, 5, []);
  assert.equal(trainingDone(tr), true);
  assert.equal(tr.t, 60);
  assert.equal(trainingRemaining(tr), 0);
  assert.equal(trainingStars(tr), 1);
  assert.equal(trainingTitle(tr), 'Allenamento: 1/3 obiettivi');
  // After the end nothing changes: no more time, events or progress.
  const snapshot = JSON.parse(JSON.stringify(tr)) as typeof tr;
  stepTraining(tr, 30, [hit(0, 'perfect'), point(0)]);
  assert.deepEqual(tr, snapshot);
});

test('G6 training: all three objectives give 3/3 stars; time is clamped and negative dt ignored', () => {
  const tr = newTraining();
  stepTraining(tr, 1, [hit(0, 'good'), hit(0, 'good'), hit(0, 'perfect')]);
  stepTraining(tr, 19, []);
  stepTraining(tr, 1, [hit(0, 'perfect'), hit(0, 'perfect')]);
  stepTraining(tr, 19, []);
  stepTraining(tr, 1, [point(0)]);
  stepTraining(tr, 19, []);
  assert.equal(trainingDone(tr), true);
  assert.equal(trainingStars(tr), 3);
  assert.equal(trainingTitle(tr), 'Allenamento: 3/3 obiettivi');
  const t2 = newTraining();
  stepTraining(t2, -5, []);
  assert.equal(t2.t, 0);
  stepTraining(t2, 100, []);
  assert.equal(t2.t, 60);
  assert.equal(trainingDone(t2), true);
});

test('G6 training panel: text for the TV overlay (start, progress, stages, end)', () => {
  const tr = newTraining();
  const start = trainingPanel(tr);
  assert.equal(start.done, false);
  assert.equal(start.stage, 'Allenamento 1/3 · Tempo');
  assert.equal(start.clock, '01:00');
  assert.equal(start.goal, 'Colpisci 3 palle con «Buono» o «Perfetto» · Fatto 0/3');
  assert.equal(start.tip, TRAINING.stages[0].tip);
  // Progress is capped at the target in the text, and the clock counts down.
  stepTraining(tr, 7.4, [hit(0, 'good'), hit(0, 'good'), hit(0, 'good'), hit(0, 'good')]);
  const mid = trainingPanel(tr);
  assert.equal(mid.clock, '00:53');
  assert.ok(mid.goal.endsWith('Fatto 3/3'), mid.goal);
  // Stage 2 at 20 s, stage 3 at 40 s.
  stepTraining(tr, 12.6, []);
  const second = trainingPanel(tr);
  assert.equal(second.stage, 'Allenamento 2/3 · Preparazione');
  assert.ok(second.goal.includes('2 palle con «Perfetto»') && second.goal.endsWith('Fatto 0/2'), second.goal);
  stepTraining(tr, 20, []);
  const third = trainingPanel(tr);
  assert.equal(third.stage, 'Allenamento 3/3 · Scambio');
  assert.ok(third.goal.includes('Vinci 1 punto') && third.goal.endsWith('Fatto 0/1'), third.goal);
  // End: finished panel (the view hides it and the menu shows the title).
  stepTraining(tr, 20, []);
  assert.deepEqual(trainingPanel(tr), { stage: 'Tempo scaduto', clock: '00:00', goal: '', tip: '', done: true });
});

test('G6 training panel: the HUD material exists in the page (panel, ids used by the view, hidden style)', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('id="training"'), '#training panel');
  for (const id of ['tr-stage', 'tr-clock', 'tr-goal', 'tr-tip']) {
    assert.ok(html.includes(`id="${id}"`), `#${id} inside the panel`);
  }
  assert.ok(!html.includes('id="tr-progress"') && !html.includes('id="tr-summary"'), 'no leftover panel rows');
  const panel = html.slice(html.indexOf('id="training"'), html.indexOf('id="message"'));
  assert.ok(panel.includes('class="hidden"') && panel.includes('aria-live="polite"'), 'starts hidden and announced');
  const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
  assert.ok(css.includes('#training.hidden'), 'hidden rule for the panel');
  assert.ok(css.includes('#training .tr-head') && css.includes('#tr-goal') && css.includes('#tr-tip'), 'panel styles');
});
