// Crowd reactions (Tappa 4): applause, roar, "ooh", hands on head and standing ovation. Every spectator gets their
// own reaction kind, start delay, duration, clap tempo, phase and amplitude from a hash of (seat, event round): no two
// people move together, and the same person reacts differently at the next point. Pure math, no DOM: easy to test.

export type EventMood = 'point' | 'big' | 'error' | 'ooh';
export const REACTION_KINDS = ['applauso', 'boato', 'ooh', 'mani-in-testa', 'standing-ovation'] as const;
export type ReactionKind = (typeof REACTION_KINDS)[number];
/** Atlas pose a card switches to while a reaction asks for arms or for standing up ('base' keeps its photo). */
export type CellPose = 'base' | 'head' | 'cheer' | 'clap' | 'stand';

export type Pose = {
  lift: number; // metres up (jumps, small bobbing; negative: ducking a little)
  lean: number; // radians around the local X axis: positive = forward toward the court
  roll: number; // radians around the local Z axis: side sway
  rise: number; // 0..1 standing up (cards lift by CARD.rise and switch to the standing cell)
  clap: number; // 0..1 clap wave (hands meet at 1)
  cell: CellPose;
  active: boolean; // false once the reaction is over (or before it starts)
};

export const REACTION = {
  delayMax: 0.72, // start spread inside one reaction (s)
  swayMax: 0.032, // side sway of an ovation (rad)
  oohLean: 0.2, // forward lean of an "ooh" (rad)
  headLean: 0.095, // backward lean of hands on head (rad)
  cheerLift: 0.13, // jump height per unit of strength (m) + 0.04 base
  clapLift: 0.028, // bobbing while clapping (m)
  maxTime: 4.8, // no reaction lasts longer than this (s)
} as const;

/** Reaction mix of an event mood (weights sum to 1). */
const WEIGHTS: Record<EventMood, Partial<Record<ReactionKind, number>>> = {
  point: { applauso: 0.62, boato: 0.2, 'standing-ovation': 0.08, ooh: 0.05, 'mani-in-testa': 0.05 },
  big: { applauso: 0.27, boato: 0.33, 'standing-ovation': 0.37, ooh: 0.01, 'mani-in-testa': 0.02 },
  error: { applauso: 0.42, boato: 0.1, 'standing-ovation': 0.05, ooh: 0.19, 'mani-in-testa': 0.24 },
  ooh: { applauso: 0.08, ooh: 0.76, 'mani-in-testa': 0.16 },
};

/** Deterministic 0..1 hash of three integers (seat index, event round, salt). */
export function hash01(a: number, b: number, salt: number): number {
  let h = (Math.imul(a | 0, 0x9e3779b1) ^ Math.imul(b | 0, 0x85ebca6b) ^ Math.imul(salt | 0, 0xc2b2ae35)) >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b) >>> 0;
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Reaction kind picked for spectator `index` at event `round` for the given mood. */
export function pickReaction(index: number, round: number, mood: EventMood): ReactionKind {
  const w = WEIGHTS[mood];
  const r = hash01(index, round, 7);
  let acc = 0;
  let last: ReactionKind = 'applauso';
  for (const kind of REACTION_KINDS) {
    const p = w[kind] ?? 0;
    if (p <= 0) continue;
    last = kind;
    acc += p;
    if (r < acc) return kind;
  }
  return last;
}

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x: number): number => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};
/** Envelope: fades in over `inn` s, holds, fades out over `out` s before the end D. */
const envFade = (u: number, D: number, inn: number, out: number): number => smooth(u / inn) * (1 - smooth((u - (D - out)) / out));

/** Put a pose back to rest (no allocation). */
export function restPose(out: Pose): Pose {
  out.lift = 0;
  out.lean = 0;
  out.roll = 0;
  out.rise = 0;
  out.clap = 0;
  out.cell = 'base';
  out.active = false;
  return out;
}

/**
 * Pose of spectator `index` at `t` seconds after event `round` started (mood and strength of that event).
 * `out` is reused by the caller: this runs for thousands of cards every frame and must not allocate.
 */
export function reactionPose(index: number, round: number, mood: EventMood, strength: number, t: number, out: Pose): Pose {
  restPose(out);
  if (!(t > 0)) return out;
  const delay = hash01(index, round, 1) * REACTION.delayMax;
  const u = t - delay;
  if (u <= 0) return out;
  const durMul = 0.82 + hash01(index, round, 2) * 0.5;
  const tempo = 2.2 + hash01(index, round, 3) * 2.2; // clap beats per second
  const phase = hash01(index, round, 4) * Math.PI * 2;
  const amp = 0.75 + hash01(index, round, 5) * 0.6;
  const sway = hash01(index, round, 6) * 2 - 1;
  const s = Math.max(0.4, Math.min(1.4, strength));
  const kind = pickReaction(index, round, mood);
  let D: number;
  if (kind === 'applauso') {
    D = (0.95 + 0.55 * s) * durMul;
    if (u >= D) return out;
    const env = envFade(u, D, 0.15, 0.25);
    const w = 0.5 - 0.5 * Math.cos(Math.PI * 2 * tempo * u + phase);
    out.clap = w * env;
    out.lift = amp * (0.008 + REACTION.clapLift * w) * env;
    out.lean = amp * (0.045 + 0.025 * w) * env;
    out.roll = sway * 0.012 * (0.5 - 0.5 * Math.cos(Math.PI * tempo * u + phase)) * env;
    if (env > 0.3) out.cell = 'clap';
  } else if (kind === 'boato') {
    D = (1.05 + 0.45 * s) * durMul;
    if (u >= D) return out;
    const env = envFade(u, D, 0.12, 0.3);
    const hop = Math.abs(Math.sin(Math.PI * tempo * 0.6 * u + phase));
    out.clap = hop * env;
    out.lift = amp * (0.04 + REACTION.cheerLift * s) * hop * env;
    out.lean = -0.04 * hop * env;
    out.roll = sway * 0.05 * Math.sin(Math.PI * tempo * 0.3 * u + phase) * env;
    if (env > 0.25) out.cell = 'cheer';
  } else if (kind === 'ooh') {
    D = 0.55 + 0.2 * durMul;
    if (u >= D) return out;
    const env = Math.pow(Math.sin(Math.PI * clamp01(u / D)), 1.4);
    out.lean = amp * REACTION.oohLean * env;
    out.lift = -0.015 * env;
    out.roll = sway * 0.025 * env;
  } else if (kind === 'mani-in-testa') {
    D = (1.15 + 0.45 * s) * durMul;
    if (u >= D) return out;
    const env = envFade(u, D, 0.22, 0.32);
    out.lean = -amp * REACTION.headLean * env;
    out.lift = -0.022 * env;
    out.roll = sway * 0.03 * Math.sin(Math.PI * 1.6 * u + phase) * env;
    if (env > 0.35) out.cell = 'head';
  } else {
    // standing ovation: up on their feet, clapping for a long while
    D = (1.75 + 0.75 * s) * durMul;
    if (u >= D) return out;
    const up = smooth(u / 0.45);
    const down = smooth((u - (D - 0.5)) / 0.5);
    const rise = up * (1 - down);
    const w = 0.5 - 0.5 * Math.cos(Math.PI * 2 * tempo * u + phase);
    out.rise = rise;
    out.clap = w * rise;
    out.lift = 0.02 * w * rise;
    out.lean = 0.025 * w * rise;
    out.roll = sway * 0.03 * Math.sin(Math.PI * tempo * 0.5 * u + phase) * rise;
    if (rise > 0.35) out.cell = 'stand';
  }
  out.active = true;
  return out;
}
