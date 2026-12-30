// G6 guided training: one minute, three 20-second drills on the real match engine.
// Pure TS: no DOM, no Math.random. Events come from the match, time from the caller.
import type { MatchEvent } from './matchTypes.ts';

export type TrainingMetric = 'good' | 'perfect' | 'points';

export type TrainingStage = {
  id: 'tempo' | 'preparazione' | 'scambio';
  title: string;
  goal: string;
  tip: string;
  metric: TrainingMetric;
  target: number;
};

/** Three guided drills of 20 seconds each: 1 minute total. */
export const TRAINING = {
  seconds: 60,
  stageSeconds: 20,
  stages: [
    {
      id: 'tempo', title: 'Tempo', metric: 'good', target: 3,
      goal: 'Colpisci 3 palle con «Buono» o «Perfetto»',
      tip: 'Tieni premuto il tasto e rilascia quando l\'anello è verde.',
    },
    {
      id: 'preparazione', title: 'Preparazione', metric: 'perfect', target: 2,
      goal: 'Colpisci 2 palle con «Perfetto»',
      tip: 'Carica presto: la preparazione anticipata riduce l\'errore.',
    },
    {
      id: 'scambio', title: 'Scambio', metric: 'points', target: 1,
      goal: 'Vinci 1 punto',
      tip: 'Gioca alto e profondo, poi cerca il vincente.',
    },
  ] as const satisfies readonly TrainingStage[],
} as const;

/** Session state: clock t (0..60 s), progress per stage, session totals (groundstrokes, serve excluded). */
export type TrainingState = {
  t: number;
  progress: number[]; // one counter per stage: hits or points made during that stage
  totals: { good: number; perfect: number; points: number };
};

export function newTraining(): TrainingState {
  return { t: 0, progress: TRAINING.stages.map(() => 0), totals: { good: 0, perfect: 0, points: 0 } };
}

export function trainingDone(s: TrainingState): boolean {
  return s.t >= TRAINING.seconds;
}

/** Remaining time in seconds (never below 0). */
export function trainingRemaining(s: TrainingState): number {
  return Math.max(0, TRAINING.seconds - s.t);
}

/** Current stage index: stage 0 for 0–20 s, 1 for 20–40 s, 2 for 40–60 s. */
export function trainingStageIndex(s: TrainingState): number {
  return Math.min(TRAINING.stages.length - 1, Math.floor(s.t / TRAINING.stageSeconds));
}

export function trainingStage(s: TrainingState): TrainingStage {
  return TRAINING.stages[trainingStageIndex(s)]!;
}

/** Objectives met (0..3), the score of the session. */
export function trainingStars(s: TrainingState): number {
  let n = 0;
  for (let i = 0; i < TRAINING.stages.length; i++) if ((s.progress[i] ?? 0) >= TRAINING.stages[i]!.target) n++;
  return n;
}

/** Clock text mm:ss (e.g. "00:47"). */
export function clockText(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** Text of the live training panel on the TV (pure, so it can be tested without a DOM). */
export type TrainingPanel = { stage: string; clock: string; goal: string; tip: string; done: boolean };

export function trainingPanel(s: TrainingState): TrainingPanel {
  if (trainingDone(s)) return { stage: 'Tempo scaduto', clock: '00:00', goal: '', tip: '', done: true };
  const i = trainingStageIndex(s);
  const st = TRAINING.stages[i]!;
  const done = Math.min(s.progress[i] ?? 0, st.target);
  return {
    stage: `Allenamento ${i + 1}/${TRAINING.stages.length} · ${st.title}`,
    clock: clockText(trainingRemaining(s)),
    goal: `${st.goal} · Fatto ${done}/${st.target}`,
    tip: st.tip,
    done: false,
  };
}

/**
 * Advance the training by dt seconds and feed the match events of this frame: events count for the current stage,
 * then the clock moves on (clamped to 0..60; negative dt is ignored). The stage follows from the clock.
 */
export function stepTraining(s: TrainingState, dt: number, events: readonly MatchEvent[] = []): void {
  if (trainingDone(s)) return;
  const i = trainingStageIndex(s);
  const st = TRAINING.stages[i]!;
  for (const e of events) {
    if (e.type === 'hit' && e.by === 0 && !e.serve) {
      if (e.label === 'perfect' || e.label === 'good') {
        s.totals.good++;
        if (st.metric === 'good') s.progress[i]!++;
      }
      if (e.label === 'perfect') {
        s.totals.perfect++;
        if (st.metric === 'perfect') s.progress[i]!++;
      }
    } else if (e.type === 'point' && e.winner === 0) {
      s.totals.points++;
      if (st.metric === 'points') s.progress[i]!++;
    }
  }
  s.t = Math.min(TRAINING.seconds, s.t + Math.max(0, dt));
}

/** Title of the end-of-training screen, with the session score. */
export function trainingTitle(s: TrainingState): string {
  return `Allenamento: ${trainingStars(s)}/${TRAINING.stages.length} obiettivi`;
}
