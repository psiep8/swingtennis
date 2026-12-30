// G3 phone gesture memory (docs/CONTINUAZIONE.md, Parte A §4): a swing made up to `SWING.memoryEarlyMs` before the
// ideal contact, or up to `SWING.memoryLateMs` after it, is hooked to the ideal contact time t* + contactSweet.
// The real gesture error (peak vs ideal contact) is kept for the timing judgement and the timing aim: early = left
// (cross-court), late = right (down-the-line). Pure TS: no DOM, no three.js.
import { NET_SPEC, PLAYER, SWING, spaceOf } from '../config.ts';
import { predictArrival } from './ai.ts';
import { planStance } from './autoDepth.ts';
import { newAutoMove } from './autoMove.ts';
import { ballView } from './matchShots.ts';
import type { MatchState } from './matchTypes.ts';

export type PhoneGesture = {
  inMemory: boolean; // gesture within the memory window: the swing is hooked to the ideal contact time
  err: number; // real gesture error vs the ideal contact time (s; negative = early, positive = late)
  relT: number; // ideal release time t* on the match clock (s): the swing must start here
};

/** Where the assist would meet the ball, when the ball comes from the opponent and is playable. Null otherwise. */
export function phoneGesture(s: MatchState, peakSimT: number): PhoneGesture | null {
  if (!(s.lastHitBy === 1 && s.ball.v.x < 0)) return null;
  if (s.phase !== 'rally' && s.phase !== 'serveFlight') return null;
  const playable = (y: number): boolean => y >= PLAYER.minHeight && y <= PLAYER.maxHeight;
  let contactT: number | null = null; // when the ball crosses the racket plane at the assist stance (or did, if late)

  // Late gesture: the ball has just passed the player's racket plane. Estimate the crossing a moment ago from the
  // current ball (the height there must still be playable); the rewind puts the swing back to that time.
  const plane = s.playerX + PLAYER.contactX;
  if (s.ball.p.x <= plane) {
    const cross = (plane - s.ball.p.x) / s.ball.v.x; // s: negative = the plane was crossed in the past
    if (cross <= 0.01 && cross >= -0.3 && playable(s.ball.p.y + s.ball.v.y * cross)) contactT = s.t + cross;
  }

  if (contactT === null) {
    // Early or on-time gesture: predict the next crossing of the racket plane at the assist stance.
    const view = ballView(s, true);
    const volley = !s.isServe;
    const tmp = newAutoMove();
    planStance(tmp, s.playerX, view, 0, PLAYER.x, PLAYER.contactX, spaceOf(s.surface));
    const hp = predictArrival(view.ball, view, NET_SPEC, 5, s.surface, 0, tmp.stanceX + PLAYER.contactX, volley);
    if (hp && hp.t >= 0 && playable(hp.y)) contactT = s.t + hp.t;
  }
  if (contactT === null) return null;

  const relT = contactT - PLAYER.swing.contactSweet;
  const err = peakSimT - contactT;
  const inMemory = err >= -SWING.memoryEarlyMs / 1000 && err <= SWING.memoryLateMs / 1000;
  return { inMemory, err, relT };
}
