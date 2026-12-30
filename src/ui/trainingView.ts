// G6 guided training overlay on the TV: countdown, current drill, objective, progress and a short coach tip.
// Arcade panel at the top of the screen, hidden while the menu is open or outside the training.
import {
  TRAINING,
  clockText,
  trainingRemaining,
  trainingStage,
  trainingSummary,
  type TrainingState,
} from '../sim/training.ts';

export type TrainingView = { show(s: TrainingState | null): void };

export function createTrainingView(): TrainingView {
  const root = document.querySelector<HTMLElement>('#training');
  if (!root) throw new Error('#training not found');
  const clock = root.querySelector<HTMLElement>('#tr-clock');
  const stage = root.querySelector<HTMLElement>('#tr-stage');
  const goal = root.querySelector<HTMLElement>('#tr-goal');
  const progress = root.querySelector<HTMLElement>('#tr-progress');
  const tip = root.querySelector<HTMLElement>('#tr-tip');
  const summary = root.querySelector<HTMLElement>('#tr-summary');
  let sig = '';
  return {
    show(s) {
      if (!s) {
        root.classList.add('hidden');
        sig = '';
        return;
      }
      const st = trainingStage(s);
      const left = clockText(trainingRemaining(s));
      const prog = s.done
        ? `${s.results.filter(Boolean).length}/${TRAINING.stages.length} obiettivi`
        : `${Math.min(s.progress, st.target)}/${st.target}`;
      const sum = s.done ? trainingSummary(s) : '';
      const next = `${s.done ? 1 : 0}|${left}|${s.done ? '' : st.id}|${prog}|${sum}`;
      if (next === sig) return;
      sig = next;
      root.classList.remove('hidden');
      if (clock) clock.textContent = left;
      if (stage) stage.textContent = s.done ? 'Tempo scaduto' : `Allenamento ${s.stage + 1}/${TRAINING.stages.length} · ${st.title}`;
      if (goal) goal.textContent = s.done ? '' : st.goal;
      if (progress) progress.textContent = s.done ? '' : `Fatto: ${prog}`;
      if (tip) tip.textContent = s.done ? '' : st.tip;
      if (summary) summary.textContent = sum;
      root.classList.toggle('done', s.done);
    },
  };
}
