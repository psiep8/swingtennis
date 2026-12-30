// G6 guided training overlay on the TV: countdown, current drill, objective with progress and a short coach tip.
// All text comes from trainingPanel (pure); this file only writes it into the HUD panel.
import { trainingPanel, trainingDone, type TrainingState } from '../sim/training.ts';

export type TrainingView = { show(s: TrainingState | null): void };

export function createTrainingView(): TrainingView {
  const root = document.querySelector<HTMLElement>('#training');
  if (!root) throw new Error('#training not found');
  const stage = root.querySelector<HTMLElement>('#tr-stage');
  const clock = root.querySelector<HTMLElement>('#tr-clock');
  const goal = root.querySelector<HTMLElement>('#tr-goal');
  const tip = root.querySelector<HTMLElement>('#tr-tip');
  let sig = '';
  return {
    show(s) {
      if (!s || trainingDone(s)) {
        root.classList.add('hidden');
        sig = '';
        return;
      }
      const p = trainingPanel(s);
      const key = `${p.stage}|${p.clock}|${p.goal}|${p.tip}`;
      if (key === sig) return;
      sig = key;
      root.classList.remove('hidden');
      if (stage) stage.textContent = p.stage;
      if (clock) clock.textContent = p.clock;
      if (goal) goal.textContent = p.goal;
      if (tip) tip.textContent = p.tip;
    },
  };
}
