import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REACTION, REACTION_KINDS, hash01, pickReaction, reactionPose, restPose, type EventMood, type Pose, type ReactionKind } from '../src/render/crowdReaction.ts';

const newPose = (): Pose => ({ lift: 0, lean: 0, roll: 0, rise: 0, clap: 0, cell: 'base', active: false });
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x: number) => { const c = clamp01(x); return c * c * (3 - 2 * c); };
const envFade = (u: number, D: number, inn: number, out: number) => smooth(u / inn) * (1 - smooth((u - (D - out)) / out));

function firstOf(kind: ReactionKind, mood: EventMood): number {
  for (let i = 0; i < 5000; i++) if (pickReaction(i, 3, mood) === kind) return i;
  throw new Error(`no ${kind} in ${mood}`);
}

function share(mood: EventMood, kind: ReactionKind, n = 3000): number {
  let c = 0;
  for (let i = 0; i < n; i++) if (pickReaction(i, 1, mood) === kind) c++;
  return c / n;
}

test('crowd reactions: all five kinds exist and every mood has its own mix', () => {
  assert.deepEqual([...REACTION_KINDS], ['applauso', 'boato', 'ooh', 'mani-in-testa', 'standing-ovation']);
  for (const mood of ['point', 'big', 'error', 'ooh'] as const) {
    const total = REACTION_KINDS.reduce((s, k) => s + share(mood, k), 0);
    assert.ok(Math.abs(total - 1) < 1e-9, `${mood} weights sum to ${total}`);
    assert.equal(hash01(12, 4, 7), hash01(12, 4, 7), 'hash is deterministic');
    assert.ok(hash01(12, 4, 7) >= 0 && hash01(12, 4, 7) < 1);
  }
  // A normal point: applause is the most common reaction, but every kind shows up.
  assert.ok(share('point', 'applauso') > 0.5);
  for (const k of REACTION_KINDS) assert.ok(share('point', k) > 0.02, `point: ${k} shows up`);
  // A big cheer (long rally, game, set, match) brings many more roars and standing ovations.
  assert.ok(share('big', 'standing-ovation') > 0.3 && share('big', 'standing-ovation') > share('point', 'standing-ovation') * 3);
  assert.ok(share('big', 'boato') > share('point', 'boato'));
  // A point lost on a miss brings more hands on head and "ooh" than a winner does.
  assert.ok(share('error', 'mani-in-testa') > 0.18 && share('error', 'mani-in-testa') > share('point', 'mani-in-testa') * 3);
  assert.ok(share('error', 'ooh') > share('point', 'ooh') * 2);
  // A net-cord let: almost everyone gasps, a few put their hands on their head.
  assert.ok(share('ooh', 'ooh') > 0.65 && share('ooh', 'mani-in-testa') > 0.08);
});

test('crowd reactions: zero synchronized movements (own delay, tempo, phase, amplitude and kind for each person)', () => {
  const round = 5;
  const n = 300;
  const delays = new Set<string>();
  const tempos = new Set<string>();
  const phases = new Set<string>();
  const amps = new Set<string>();
  const sways = new Set<string>();
  for (let i = 0; i < n; i++) {
    delays.add((hash01(i, round, 1) * REACTION.delayMax).toFixed(5));
    tempos.add((2.2 + hash01(i, round, 3) * 2.2).toFixed(4));
    phases.add((hash01(i, round, 4) * Math.PI * 2).toFixed(4));
    amps.add((0.75 + hash01(i, round, 5) * 0.6).toFixed(4));
    sways.add((hash01(i, round, 6) * 2 - 1).toFixed(3));
  }
  assert.ok(delays.size >= 297, `distinct start delays: ${delays.size}/${n}`);
  assert.ok(tempos.size >= 288, `distinct clap tempos: ${tempos.size}/${n}`);
  assert.ok(phases.size >= 288, `distinct phases: ${phases.size}/${n}`);
  assert.ok(amps.size >= 288, `distinct amplitudes: ${amps.size}/${n}`);
  assert.ok(sways.size >= 280, `sway spreads both ways: ${sways.size}`);
  // Every delay is inside the spread; some people have not started yet while others are already into it.
  for (const d of delays) assert.ok(Number(d) >= 0 && Number(d) <= REACTION.delayMax);
  const out = newPose();
  let active = 0;
  for (let i = 0; i < n; i++) if (reactionPose(i, round, 'point', 1, 0.2, out).active) active++;
  assert.ok(active > n * 0.1 && active < n * 0.6, `active 0.2 s after the point: ${active}/${n}`);
  // At 0.7 s the lifts of the active people are all different: nobody moves in step.
  const lifts = new Set<string>();
  for (let i = 0; i < n; i++) {
    const p = reactionPose(i, round, 'point', 1.1, 0.7, out);
    if (p.active && Math.abs(p.lift) > 1e-4) lifts.add(p.lift.toFixed(4));
  }
  assert.ok(lifts.size > 100, `distinct lifts while reacting: ${lifts.size}`);
  // The same seat reacts differently at the next event (another round) and the same seed gives the same reaction.
  let changed = 0;
  for (let i = 0; i < n; i++) if (pickReaction(i, round, 'big') !== pickReaction(i, round + 1, 'big')) changed++;
  assert.ok(changed > n * 0.3, `people who change reaction at the next big cheer: ${changed}/${n}`);
  assert.equal(pickReaction(42, 9, 'error'), pickReaction(42, 9, 'error'));
});

test('crowd reactions: applause, roar, ooh, hands on head and standing ovation each have their own motion', () => {
  const out = newPose();
  const round = 2;
  const s = 1.1;
  const sample = (kind: ReactionKind, mood: EventMood): { min: Pose; maxLift: number; minLean: number; maxLean: number; maxClap: number; maxRise: number; cells: Set<string>; first: number; last: number } => {
    const i = firstOf(kind, mood);
    const delay = hash01(i, round, 1) * REACTION.delayMax;
    const res = { min: { ...out }, maxLift: -9, minLean: 9, maxLean: -9, maxClap: 0, maxRise: 0, cells: new Set<string>(), first: -1, last: -1 };
    for (let t = 0; t <= REACTION.maxTime; t += 0.01) {
      const p = reactionPose(i, round, mood, s, t, out);
      if (p.active) {
        if (res.first < 0) res.first = t;
        res.last = t;
        res.maxLift = Math.max(res.maxLift, p.lift);
        res.minLean = Math.min(res.minLean, p.lean);
        res.maxLean = Math.max(res.maxLean, p.lean);
        res.maxClap = Math.max(res.maxClap, p.clap);
        res.maxRise = Math.max(res.maxRise, p.rise);
        if (p.cell !== 'base') res.cells.add(p.cell);
      }
    }
    void delay;
    return res;
  };
  // Nobody moves before the event starts.
  for (const kind of REACTION_KINDS) {
    const i = firstOf(kind, 'point');
    const p = reactionPose(i, round, 'point', 1, 0, out);
    assert.equal(p.active, false);
    assert.equal(p.lift, 0);
    assert.equal(p.lean, 0);
    assert.equal(p.cell, 'base');
  }
  // Applause: small bobbing, forward nod, clap wave from 0 to 1, clap photo cell.
  const clap = sample('applauso', 'point');
  assert.ok(clap.first > 0 && clap.maxClap > 0.9, `clap wave ${clap.maxClap}`);
  assert.ok(clap.maxLift > 0.015 && clap.maxLift < 0.06, `applause bob ${clap.maxLift.toFixed(3)} m`);
  assert.ok(clap.maxLean > 0.03 && clap.maxLean < 0.15);
  assert.ok(clap.cells.has('clap'));
  // Roar: real jumps, arms-up cell, side sway.
  const roar = sample('boato', 'point');
  assert.ok(roar.maxLift > 0.08 && roar.maxLift < 0.4, `roar jump ${roar.maxLift.toFixed(3)} m`);
  assert.ok(roar.cells.has('cheer'));
  // "Ooh": short forward lean, nobody leaves the seat.
  const ooh = sample('ooh', 'ooh');
  assert.ok(ooh.maxLean > 0.1 && ooh.maxLean < 0.3, `ooh lean ${ooh.maxLean.toFixed(3)} rad`);
  assert.ok(ooh.maxLift <= 0, 'ooh ducks a little, never jumps');
  assert.ok(ooh.last - ooh.first < 1.1, `ooh lasts ${(ooh.last - ooh.first).toFixed(2)} s`);
  assert.equal(ooh.cells.size, 0, 'ooh keeps the base photo');
  // Hands on head: leans back, hands-on-head cell, lasts longer than an "ooh".
  const head = sample('mani-in-testa', 'error');
  assert.ok(head.minLean < -0.05, `hands on head lean ${head.minLean.toFixed(3)} rad`);
  assert.ok(head.cells.has('head'));
  assert.ok(head.last - head.first > 0.8);
  // Standing ovation: up on their feet (rise to 1) with the standing cell, then back down.
  const stand = sample('standing-ovation', 'big');
  assert.ok(stand.maxRise > 0.95, `standing rise ${stand.maxRise}`);
  assert.ok(stand.cells.has('stand'));
  assert.ok(stand.last - stand.first > 1.8, `ovation lasts ${(stand.last - stand.first).toFixed(2)} s`);
  assert.ok(stand.maxClap > 0.85);
  // A seated-photo card (no stand cell) never leaves its cell: the cell request is the same, cards keep the base
  // photo when the alt cell equals the base cell (crowd.ts, cardAlts).
});

test('crowd reactions: every reaction ends by 4.8 s, poses return to rest and the Pose object is reused', () => {
  const out = newPose();
  const seen = new Set<string>();
  for (const mood of ['point', 'big', 'error', 'ooh'] as const) {
    for (let i = 0; i < 400; i++) {
      for (const t of [0.05, 0.4, 1.0, 2.2]) {
        const p = reactionPose(i, 11, mood, 1.4, t, out);
        if (p.active) seen.add(pickReaction(i, 11, mood));
      }
      const end = reactionPose(i, 11, mood, 1.4, REACTION.maxTime, out);
      assert.equal(end.active, false, `${mood} ${i} still active at the end`);
      assert.equal(end.lift, 0);
      assert.equal(end.rise, 0);
      assert.equal(end.cell, 'base');
    }
  }
  assert.equal(seen.size, 5, 'all five reactions show up across moods');
  // The function writes into the object it is given and returns the same object (no allocations per card).
  const same = reactionPose(12, 1, 'point', 1, 0.5, out);
  assert.equal(same, out);
  restPose(out);
  assert.deepEqual({ ...out }, { lift: 0, lean: 0, roll: 0, rise: 0, clap: 0, cell: 'base', active: false });
  void envFade;
});
