// V5 (CONTINUAZIONE.md, Parte B §6): pure wind responses of flags, tarpaulins, umbrellas, the net and clay dust.
// Pure TS (no DOM, no three.js): the same formulas are mirrored by the GLSL in src/render/windProps.ts. `speed` is
// the local wind speed in m/s from the shared wind field (windAt / uWindSpeed + uGust × gust shape); zero = still.
import { WIND_PROPS } from '../config.ts';

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
const unit = (speed: number, full: number): number => clamp01(Math.max(0, speed) / full);
const smooth = (a: number, b: number, v: number): number => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export type FlagPose = { droop: number; wave: number; omega: number };

/**
 * Flag at local wind speed `speed`: droop 1 = hanging down along the pole (calm), 0 = flying downwind; wave = wave
 * amplitude at the loose edge (m); omega = angular frequency (rad/s). All grow smoothly with the wind.
 */
export function flagPose(speed: number): FlagPose {
  const P = WIND_PROPS.flag;
  const s = Math.max(0, speed);
  const u = clamp01((s - P.waveMinSpeed) / (P.fullSpeed - P.waveMinSpeed));
  return {
    droop: 1 - smooth(P.calmFull, P.droopAt, s),
    wave: P.waveMax * Math.pow(u, 1.25),
    omega: 2 * Math.PI * (P.freqCalm + (P.freqFull - P.freqCalm) * u),
  };
}

/** Billow of the tarpaulin cloth along its normal (m): 1 cm at rest, up to 4 cm at full wind. */
export function tarpBillow(speed: number): number {
  const P = WIND_PROPS.tarp;
  return P.billowMin + (P.billowMax - P.billowMin) * unit(speed, P.fullSpeed);
}

/** Vibration of the umbrella rim and fringes (m); the pole does not move (weight zero at the centre). */
export function umbrellaVibe(speed: number): number {
  return WIND_PROPS.umbrella.vibeMax * unit(speed, WIND_PROPS.umbrella.fullSpeed);
}

/** Shiver of the net (m): at most 2.5 mm (spec 2-3 mm), graphic only. */
export function netShiver(speed: number): number {
  return WIND_PROPS.net.shiverMax * unit(speed, WIND_PROPS.net.fullSpeed);
}

/** Rare red dust puffs per second on clay: zero below the threshold, at most maxRate at full wind. */
export function dustPuffRate(speed: number): number {
  const P = WIND_PROPS.dust;
  return P.maxRate * clamp01((Math.max(0, speed) - P.minSpeed) / (P.fullSpeed - P.minSpeed));
}
