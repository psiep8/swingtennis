// Slow-motion replay data (COD-1): the history ring of sim steps, the replay window constants and the live
// view snapshots that let a replay restart from the clean state recorded at its window start.
import { AI_X } from '../sim/ai.ts';
import { PLAYER } from '../config.ts';
import type { MatchState } from '../sim/match.ts';
import type { ContactFeel, NetPing } from '../sim/matchTypes.ts';
import type { StrokeName } from '../sim/stroke.ts';
import type { Mood } from '../render/anim.ts';
import type { PlayerSnapshot } from '../render/player.ts';
import type { LegRigPose } from '../render/human.ts';

export const REPLAY_SPEED = 0.25; // slow motion (MOVIMENTO-REALE.md M0): recorded time advances at 25%
export const REPLAY_SPEED_NET = 0.19; // a point lost on the net body plays slower: longer look at the pocket in the mesh
export const REC_N = 1200; // history ring: 5 s at 240 Hz
export const REC_WINDOW = 380; // replay window: about 1.6 s of play before the point call
export const REC_TAIL = 130; // steps recorded after the point call: the replay shows the net pocket and the bounce after the contact

/** One recorded sim step (everything the views need to show it again). */
export type Rec = {
  bx: number; by: number; bz: number; bvx: number; bvy: number; bvz: number;
  px: number; pz: number; az: number; ax: number; pSw: number; aSw: number; pSv: number; aSv: number; svTo: number; hitBy: number; inPlay: number; t: number;
  pStroke: StrokeName; aStroke: StrokeName;
  npId: number; npKind: NetPing['kind'] | ''; npZ: number; npY: number; npSide: number; npSpeed: number; // net contact (for the replay)
  bwx: number; bwy: number; bwz: number; // ball spin w (rad/s) for the visible rotation
  hitN: number; // racket hits so far: a jump means a racket met the ball (felt burst in the replay)
  // Presentation inputs the views got live (legs: mood, slide) so the replay redraws the same legs.
  pMood: Mood; aMood: Mood; mT: number; // mood passed to the view, seconds since it started
  pSlide: number; aSlide: number; pSlideDir: number; aSlideDir: number;
  pContact: ContactFeel | null; aContact: ContactFeel | null; // GIO-6: contact feel the views got live
};

export function newHistory(): Rec[] {
  return Array.from({ length: REC_N }, () => ({
    bx: 0, by: 0, bz: 0, bvx: 0, bvy: 0, bvz: 0, px: PLAYER.x, pz: 0, az: 0, ax: AI_X, pSw: -1, aSw: -1, pSv: -1, aSv: -1, svTo: -1, hitBy: -1, inPlay: 0, t: 0,
    pStroke: 'forehand', aStroke: 'forehand',
    npId: 0, npKind: '', npZ: 0, npY: 0, npSide: 1, npSpeed: 0,
    bwx: 0, bwy: 0, bwz: 0, hitN: 0,
    pMood: 'none', aMood: 'none', mT: 0, pSlide: 0, aSlide: 0, pSlideDir: 1, aSlideDir: 1, pContact: null, aContact: null,
  }));
}

/** Fill one history slot from the live match state. */
export function recordStep(
  r: Rec,
  match: MatchState,
  moods: { player: Mood; ai: Mood; t: number },
  twoPlayer: boolean,
  viewMood: (stamina: number, base: Mood) => Mood,
): void {
  const b = match.ball;
  const serving = match.phase === 'serve';
  r.bx = b.p.x; r.by = b.p.y; r.bz = b.p.z;
  r.bvx = b.v.x; r.bvy = b.v.y; r.bvz = b.v.z;
  r.bwx = b.w.x; r.bwy = b.w.y; r.bwz = b.w.z; r.hitN = liveHitsRef();
  r.px = match.playerX;
  r.pz = match.playerZ;
  r.az = match.ai.z;
  r.ax = match.ai.x;
  r.pSw = match.swingT;
  r.aSw = match.ai.swingT;
  r.pStroke = match.swingStroke;
  r.aStroke = match.aiStroke;
  r.pSv = serving && match.score.server === 0 ? match.serveT : -1;
  r.aSv = serving && match.score.server === 1 ? match.ai.serveT : -1;
  r.svTo = serving ? match.serveToss : -1;
  r.hitBy = match.lastHitBy ?? -1;
  r.inPlay = match.phase === 'serveFlight' || match.phase === 'rally' ? 1 : 0;
  r.t = match.t;
  const np = match.netPing;
  r.npId = np.id; r.npKind = np.id ? np.kind : ''; r.npZ = np.z; r.npY = np.y; r.npSide = np.side; r.npSpeed = np.speed;
  r.pMood = viewMood(match.stamina[0], moods.player);
  r.aMood = viewMood(match.stamina[1], moods.ai);
  r.mT = Math.max(0, match.t - moods.t);
  r.pSlide = match.auto.slideT > 0 ? 1 : 0;
  r.pSlideDir = Math.sign(match.auto.slideV0) || (match.auto.vz >= 0 ? 1 : -1);
  r.aSlide = twoPlayer && match.auto2.slideT > 0 ? 1 : 0;
  r.aSlideDir = Math.sign(match.auto2.slideV0) || (match.auto2.vz >= 0 ? 1 : -1);
  r.pContact = match.swingContact ?? null;
  r.aContact = match.aiContact ?? null;
}

// Racket hits of the whole match, counted by the app loop (r.hitN is copied into every recorded step).
let liveHits = 0;
export const liveHitsRef = (): number => liveHits;
export const addLiveHit = (): number => ++liveHits;
export const resetLiveHits = (): void => { liveHits = 0; };

export type ViewSnap = { p: PlayerSnapshot; a: PlayerSnapshot };
export type ViewEntry = ViewSnap & { tag: number; t: number; lp: LegRigPose; la: LegRigPose };
type Snapshotter = {
  snapshot(): PlayerSnapshot;
  legs(): LegRigPose;
  setLegs(a: LegRigPose, b: LegRigPose, u: number): void;
};

/** Save the live view state and shown legs after a frame: the replay restarts from this clean window-start state. */
export function recordViewSnap(viewSnaps: ViewEntry[], tag: number, playerView: Snapshotter, aiView: Snapshotter, t: number): void {
  const last = viewSnaps[viewSnaps.length - 1];
  const snap = { p: playerView.snapshot(), a: aiView.snapshot(), t, lp: playerView.legs(), la: aiView.legs() };
  if (last && last.tag === tag) {
    Object.assign(last, snap);
    return;
  }
  viewSnaps.push({ tag, ...snap });
  if (viewSnaps.length > 800) viewSnaps.shift();
}

/** Replay legs: play back the shots' shown legs recorded live, interpolated at replay game time t. */
export function applyRecordedLegs(viewSnaps: ViewEntry[], playerView: Snapshotter, aiView: Snapshotter, t: number): void {
  const n = viewSnaps.length;
  if (n === 0) return;
  let lo = 0, hi = n - 1;
  if (t <= viewSnaps[0]!.t) hi = 0;
  else if (t >= viewSnaps[n - 1]!.t) lo = n - 1;
  else while (hi - lo > 1) { const m = (lo + hi) >> 1; if (viewSnaps[m]!.t <= t) lo = m; else hi = m; }
  const a = viewSnaps[lo]!, b = viewSnaps[hi]!;
  const u = hi === lo ? 0 : Math.min(1, Math.max(0, (t - a.t) / Math.max(1e-6, b.t - a.t)));
  playerView.setLegs(a.lp, b.lp, u);
  aiView.setLegs(a.la, b.la, u);
}

/** Last live view snapshot with tag <= from (the clean state at the start of the replay window). */
export function findSnapAt(viewSnaps: ViewEntry[], from: number): ViewEntry | null {
  for (let i = viewSnaps.length - 1; i >= 0; i--) if (viewSnaps[i]!.tag <= from) return viewSnaps[i]!;
  return null;
}
