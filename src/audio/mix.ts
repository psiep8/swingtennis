// Per-venue sound plan (MD S1 audio column): crowd loop and level, hall reverb, cheer size, between-point music.
// Pure: no audio library, no DOM, so the tests cover it and the tuning lives in one table.
import { WIND_PROPS } from '../config.ts';
import type { SurfaceName } from '../sim/ball.ts';
import type { MatchPhase } from '../sim/matchTypes.ts';

export type VenueMix = {
  amb: string; // loop name in the audio sprite (tools/audio-venues.mjs)
  crowd: number; // crowd murmur multiplier against the other venues
  reverb: number; // wet amount of the hall reverb (0 = dry)
  cheer: number; // applause and roar size multiplier
  music: boolean; // music between points
};

export const VENUE_MIX: Record<SurfaceName, VenueMix> = {
  // Grande catino: boato ampio, il pubblico più presente.
  hard: { amb: 'amb_hard', crowd: 1.0, reverb: 0.1, cheer: 1.05, music: false },
  // Arena antica: brusio caldo con cicale.
  clay: { amb: 'amb_clay', crowd: 0.92, reverb: 0.05, cheer: 0.95, music: false },
  // Club del giardino: uccellini e applauso educato, più discreto.
  grass: { amb: 'amb_grass', crowd: 0.8, reverb: 0.02, cheer: 0.7, music: false },
  // Palazzetto notturno: brusio cupo, riverbero della sala e musica tra i punti.
  indoor: { amb: 'amb_indoor', crowd: 0.85, reverb: 0.45, cheer: 0.85, music: true },
};

/** Crowd murmur target (Howler volume 0..1): near silence before the serve, fuller with a long rally, lively when dead. */
export function crowdLevel(surface: SurfaceName, phase: MatchPhase, rally: number): number {
  const base = phase === 'serve' ? 0.02 : phase === 'dead' || phase === 'over' ? 0.17 : 0.08 + Math.min(0.06, rally * 0.012);
  return base * VENUE_MIX[surface].crowd;
}

/** Between-point music (indoor only; whose is `music: true` in the mix table): plays while the ball is dead and after the match. */
export function musicLevel(surface: SurfaceName, phase: MatchPhase): number {
  return VENUE_MIX[surface].music && (phase === 'dead' || phase === 'over') ? 0.3 : 0;
}

const CHEER_VOL = [0.65, 0.82, 0.95] as const;

/** Cheer volume for the venue: the garden claps politely, the big bowl roars. */
export function cheerLevel(surface: SurfaceName, level: 0 | 1 | 2): number {
  return Math.min(1, CHEER_VOL[level] * VENUE_MIX[surface].cheer);
}

/**
 * V5: volume (0..audioWind.max) of the wind and leaves loop for a local wind speed (m/s), the same wind field used by the
 * vegetation, flags and dust. The hall is silent; calm days barely whisper.
 */
export function windAudioLevel(surface: SurfaceName, speed: number): number {
  if (surface === 'indoor') return 0;
  const A = WIND_PROPS.audioWind;
  const u = Math.min(1, Math.max(0, (speed - A.minSpeed) / (A.fullSpeed - A.minSpeed)));
  return A.max * Math.pow(u, 1.15);
}

// Real footstep clips (assets/audio/real/st_*.wav) differ in body per surface: hard and grass are short and dry,
// clay and the indoor squeak are fuller. These gains even them out before the speed-dependent playback level.
export const STEP_GAIN: Record<SurfaceName, number> = { hard: 1.05, clay: 0.8, grass: 1.1, indoor: 0.8 };

/** Footstep volume (Howler 0..1) for a running speed (m/s) on a surface. */
export function stepLevel(surface: SurfaceName, speed: number): number {
  return Math.min(0.45, (0.17 + Math.max(0, speed) * 0.036) * STEP_GAIN[surface]);
}
