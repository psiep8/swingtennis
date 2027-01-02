// GIO-5: which shot is really played at contact. The player chooses five shot types with keys / gesture / pad;
// three more depend on the situation: volley (ball met in the air), smash (ball overhead), tweener (ball passed
// behind the player: recovery only). Pure TS, no DOM.
import { STROKE, type ShotKind } from '../config.ts';
import type { SwingType } from '../net/protocol.ts';

export type ContactSituation = {
  serve?: boolean; // a serve keeps the serve type, not a rally shot
  behind?: boolean; // ball already bounced behind the player: recovery shot between the legs
  ballY: number; // ball height at contact (m)
  bounces: number; // bounces since the last hit (0 = ball met in the air)
  shot: SwingType; // shot asked by the player
};

/**
 * The real shot at contact, in order: serve, recovery behind → tweener, overhead → smash, ball in the air → volley,
 * otherwise the chosen shot. A drop shot met in the air stays a drop volley (smorzata al volo).
 */
export function contactShot(s: ContactSituation): ShotKind {
  if (s.serve) return s.shot;
  if (s.behind) return 'tweener';
  if (s.ballY > STROKE.smashHeight) return 'smash';
  if (s.bounces === 0 && s.shot !== 'drop') return 'volley';
  return s.shot;
}
