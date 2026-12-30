// V3 (CONTINUAZIONE.md, Parte B §5.1): variable weather. Pure TS: no DOM, no Math.random, no state.
// weatherAt(seed, t) always gives the same sky for the same seed and time, so a replay sees the sky it had live.
// States: sereno (coverage 0.05-0.20), poco nuvoloso (0.25-0.45), nuvoloso (0.50-0.80).
// Every state dwells 2-6 minutes and fades to the next in 30-90 s with a smoothstep; the next state is random
// (never the same one twice) and biased by the day (serena / instabile / ventosa), drawn from the seed at t = 0.
// Cloud direction follows the ground wind of the same seed (windDirAt); cloud speed is higher than ground wind.
// V4 fix: cloud drift heading is the wind base direction of the seed (direzioneNubiBase), while the ground wind
// swings ±30° around it. Before, the whole accumulated drift turned with the swinging ground wind and after a few
// minutes the clouds (and their shadows) slid sideways at hundreds of m/s.
import { WEATHER } from '../config.ts';
import { windDirAt, windField } from './wind.ts';
import type { SurfaceName } from './ball.ts';

export type WeatherState = 'sereno' | 'pocoNuvoloso' | 'nuvoloso';
export type WeatherDay = 'serena' | 'instabile' | 'ventosa';
export type WeatherMode = 'variabile' | 'sereno' | 'nuvoloso';

export type Weather = {
  copertura: number; // 0..1
  velocitaNubi: number; // m/s (faster than the ground wind)
  direzioneNubi: number; // radians, from +x toward +z (same direction as the ground wind)
  direzioneNubiBase: number; // V4: radians, fixed heading of the cloud drift (wind base direction of the seed)
  giornata: WeatherDay;
  stato: WeatherState; // current/target state (during a fade, old before halfway, new after)
};

const STATES: readonly WeatherState[] = ['sereno', 'pocoNuvoloso', 'nuvoloso'];
const DAY_WEIGHTS: Record<WeatherDay, Record<WeatherState, number>> = {
  serena: { sereno: 0.6, pocoNuvoloso: 0.3, nuvoloso: 0.1 },
  instabile: { sereno: 0.15, pocoNuvoloso: 0.35, nuvoloso: 0.5 },
  ventosa: { sereno: 0.3, pocoNuvoloso: 0.4, nuvoloso: 0.3 },
};

// Deterministic 32-bit integer hash (same style as wind.ts).
function mix32(x: number): number {
  let h = x >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return (h ^ (h >>> 16)) >>> 0;
}
function rnd(seed: number, n: number): number {
  return mix32(((seed >>> 0) + Math.imul(n + 1, 0x9e3779b1)) >>> 0) / 4294967296;
}
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const smooth = (u: number): number => u * u * (3 - 2 * u);

/** ?meteo=sereno|nuvoloso|variabile; null when missing or unknown. */
export function weatherModeFromParam(raw: string | null | undefined): WeatherMode | null {
  const s = raw?.trim().toLowerCase();
  return s === 'sereno' || s === 'nuvoloso' || s === 'variabile' ? s : null;
}

function dayOf(seed: number): WeatherDay {
  const roll = rnd(seed, 500);
  return roll < 1 / 3 ? 'serena' : roll < 2 / 3 ? 'instabile' : 'ventosa';
}

function pickWeighted(weights: Record<WeatherState, number>, allowed: readonly WeatherState[], roll: number): WeatherState {
  let total = 0;
  for (const s of allowed) total += weights[s];
  let x = roll * total;
  for (const s of allowed) {
    x -= weights[s];
    if (x <= 0) return s;
  }
  return allowed[allowed.length - 1]!;
}

type Scheduled = { copertura: number; stato: WeatherState };

/** Random schedule of states for ?meteo=variabile: continuous coverage, transitions 30-90 s. */
function scheduledCoverage(seed: number, day: WeatherDay, t: number): Scheduled {
  const s = seed >>> 0;
  const weights = DAY_WEIGHTS[day];
  let prevState: WeatherState | null = null;
  let prevTarget = 0;
  let fadeStart = 0;
  for (let i = 0; ; i++) {
    const base = 1000 + i * 16;
    const hold = lerp(WEATHER.holdSeconds[0], WEATHER.holdSeconds[1], rnd(s, base));
    const fade = lerp(WEATHER.transitionSeconds[0], WEATHER.transitionSeconds[1], rnd(s, base + 1));
    const roll = rnd(s, base + 2);
    const state: WeatherState = prevState === null
      ? pickWeighted(weights, STATES, roll)
      : pickWeighted(weights, STATES.filter((x) => x !== prevState), roll);
    const band = WEATHER.states[state];
    const target = lerp(band.min, band.max, 0.15 + 0.7 * rnd(s, base + 3));
    if (prevState === null) {
      if (t <= hold) return { copertura: target, stato: state };
      fadeStart = hold; // the fade to the second state starts when the first dwell ends
    } else {
      if (t < fadeStart + fade) {
        const u = clamp((t - fadeStart) / fade, 0, 1);
        return { copertura: lerp(prevTarget, target, smooth(u)), stato: u < 0.5 ? prevState : state };
      }
      if (t <= fadeStart + fade + hold) return { copertura: target, stato: state };
      fadeStart = fadeStart + fade + hold;
    }
    prevState = state;
    prevTarget = target;
  }
}

/** Weather at time t (seconds) for a seed. Same inputs give the same result. */
export function weatherAt(seed: number, t: number, mode: WeatherMode = 'variabile'): Weather {
  const s = seed >>> 0;
  const tt = Number.isFinite(t) ? Math.max(0, t) : 0;
  const giornata = dayOf(s);
  const wf = windField(s);
  const d = windDirAt(wf, tt);
  const direzioneNubi = Math.atan2(d.z, d.x);
  const direzioneNubiBase = wf.dir0; // V4: stable drift heading (ground wind oscillates around it)
  const velocitaNubi = lerp(WEATHER.cloudSpeed.min, WEATHER.cloudSpeed.max, rnd(s, 501)) * WEATHER.cloudSpeed.dayMul[giornata];

  if (mode === 'sereno' || mode === 'nuvoloso') {
    const stato: WeatherState = mode === 'sereno' ? 'sereno' : 'nuvoloso';
    const band = WEATHER.states[stato];
    const phase = rnd(s, 502) * Math.PI * 2;
    const period = WEATHER.forcedPeriod * (0.85 + 0.3 * rnd(s, 503));
    const mid = (band.min + band.max) / 2;
    const copertura = clamp(mid + WEATHER.forcedAmp * Math.sin((2 * Math.PI * tt) / period + phase), band.min, band.max);
    return { copertura, velocitaNubi, direzioneNubi, direzioneNubiBase, giornata, stato };
  }

  const sc = scheduledCoverage(s, giornata, tt);
  return { copertura: clamp(sc.copertura, 0, 1), velocitaNubi, direzioneNubi, direzioneNubiBase, giornata, stato: sc.stato };
}

/** Weather for a surface: indoor is always still and clear (zero coverage); outdoor uses weatherAt. */
export function weatherFor(surface: SurfaceName, seed: number, t: number, mode: WeatherMode = 'variabile'): Weather {
  if (surface !== 'indoor') return weatherAt(seed, t, mode);
  return { copertura: 0, velocitaNubi: 0, direzioneNubi: 0, direzioneNubiBase: 0, giornata: dayOf(seed >>> 0), stato: 'sereno' };
}
