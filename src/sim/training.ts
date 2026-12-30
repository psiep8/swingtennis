// G6 guided training: one minute, three 20-second drills on the real match engine.
// Pure TS: no DOM, no Math.random. Events come from the match (hit by player 0, point winner), time from the caller.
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

export type TrainingState = {
  elapsed: number; // seconds of training done (0..TRAINING.seconds)
  stage: number; // current stage index (== stages.length when done)
  progress: number; // hits/points counted in the current stage
  results: boolean[]; // one per finished stage: objective met or not
  totals: { good: number; perfect: number; points: number }; // whole session (groundstrokes, serve excluded)
  done: boolean;
};

export function newTraining(): TrainingState {
  return { elapsed: 0, stage: 0, progress: 0, results: [], totals: { good: 0, perfect: 0, points: 0 }, done: false };
}

/** Remaining time in seconds (never below 0). */
export function trainingRemaining(s: TrainingState): number {
  return Math.max(0, TRAINING.seconds - s.elapsed);
}

/** Current stage (the last one once the training is done). */
export function trainingStage(s: TrainingState): TrainingStage {
  const i = Math.min(s.stage, TRAINING.stages.length - 1);
  return TRAINING.stages[i]!;
}

/** Objectives met so far (0..3), the score of the session. */
export function trainingStars(s: TrainingState): number {
  return s.results.filter(Boolean).length;
}

/** Clock text mm:ss of the remaining time (e.g. "00:47"). */
export function clockText(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function applyEvent(s: TrainingState, e: MatchEvent): void {
  if (s.done) return;
  const stage = trainingStage(s);
  if (e.type === 'hit' && e.by === 0 && !e.serve) {
    const good = e.label === 'perfect' || e.label === 'good';
    if (good) {
      s.totals.good++;
      if (stage.metric === 'good') s.progress++;
    }
    if (e.label === 'perfect') {
      s.totals.perfect++;
      if (stage.metric === 'perfect') s.progress++;
    }
  } else if (e.type === 'point' && e.winner === 0) {
    s.totals.points++;
    if (stage.metric === 'points') s.progress++;
  }
}

/**
 * Advance the training by dt seconds and feed the match events of this frame: events count for the current stage,
 * then time moves on. A stage ends when its 20 seconds are over; the objective is met if progress reached the target.
 */
export function stepTraining(s: TrainingState, dt: number, events: readonly MatchEvent[] = []): void {
  if (s.done) return;
  for (const e of events) applyEvent(s, e);
  s.elapsed = Math.min(TRAINING.seconds, s.elapsed + Math.max(0, dt));
  while (s.stage < TRAINING.stages.length && s.elapsed >= (s.stage + 1) * TRAINING.stageSeconds) {
    const st = TRAINING.stages[s.stage]!;
    s.results.push(s.progress >= st.target);
    s.stage++;
    s.progress = 0;
    if (s.stage >= TRAINING.stages.length) {
      s.done = true;
      s.elapsed = TRAINING.seconds;
      break;
    }
  }
}

/** Title of the end-of-training screen, with the session score. */
export function trainingTitle(s: TrainingState): string {
  return `Allenamento: ${trainingStars(s)}/${TRAINING.stages.length} obiettivi`;
}

/** One-line summary of the session for the end screen and the HUD. */
export function trainingSummary(s: TrainingState): string {
  return `Colpi buoni ${s.totals.good} · Perfetti ${s.totals.perfect} · Punti vinti ${s.totals.points}`;
}
