// GIO-5: which shot is really played at contact. The player chooses five shot types with keys / gesture / pad;
// three more depend on the situation: volley (ball met in the air), smash (ball overhead at swing start, the same
// rule as chooseStroke), tweener (ball passed behind the player: recovery only). Pure TS, no DOM.
import type { ShotKind } from '../config.ts';
import type { SwingType } from '../net/protocol.ts';

export type ContactSituation = {
  behind?: boolean; // ball already bounced behind the player: recovery shot between the legs
  smash?: boolean; // ball overhead at swing start (stroke 'smash'): the stroke and the real shot agree
  bounces: number; // bounces since the last hit at contact (0 = ball met in the air)
  shot: SwingType; // shot asked by the player
};

/**
 * The real shot at contact: behind → tweener, overhead at swing start → smash, ball in the air → volley,
 * otherwise the chosen shot. A drop shot met in the air stays a drop volley (smorzata al volo).
 * A serve never comes here: launchServe emits shot 'serve' with its own type.
 */
export function contactShot(s: ContactSituation): ShotKind {
  if (s.behind) return 'tweener';
  if (s.smash) return 'smash';
  if (s.bounces === 0 && s.shot !== 'drop') return 'volley';
  return s.shot;
}
