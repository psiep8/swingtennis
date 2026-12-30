// V0 (CONTINUAZIONE.md, Parte B §2.1): one wind field for the whole scene. Pure TS: no DOM, no Math.random, no state:
// windAt(seed, t, x, z) always gives the same vector for the same inputs, so replays and tests are deterministic.
// Direction: base angle from the seed, slowly drifting ±30° over 1–3 minutes.
// Speed: slow mean between the day's min and max + travelling gusts (4 non-multiple sine periods), reaching the
// day's gust peak. The gust front moves along the wind at travelSpeed, so upwind trees feel it first.
import { WIND, WIND_BALL } from '../config.ts';
import type { SurfaceName, WindFn, WindVec } from './ball.ts';

export type WindDay = 'calmo' | 'brezza' | 'forte';

/** V6: wind on the ball setting (pause menu row «Vento sulla palla» and ?ventopalla=no|leggero|reale). */
export type WindBallMode = 'off' | 'light' | 'real';

/** ?ventopalla= value; null when missing or unknown. */
export function windBallModeFromParam(raw: string | null | undefined): WindBallMode | null {
  const s = raw?.trim().toLowerCase();
  if (s === 'no' || s === 'off' || s === 'nessuno') return 'off';
  if (s === 'leggero' || s === 'light') return 'light';
  if (s === 'reale' || s === 'real') return 'real';
  return null;
}

/** V6: scale of the wind vector on the ball (0 = no effect, identical trajectories; indoor always 0). */
export function windBallScale(mode: WindBallMode, surface: SurfaceName): number {
  return surface === 'indoor' ? 0 : WIND_BALL[mode];
}

/** V6: wind on the ball stored in the match state: plain data, so rewind snapshots (structuredClone) can copy it. */
export type BallWindSpec = { seed: number; day: WindDay; scale: number };

/** V6: sampler for predictions from the match spec (null = no wind). The field is built once per sampler. */
export function ballWindFn(spec: BallWindSpec | null | undefined): WindFn | null {
  if (!spec || spec.scale <= 0) return null;
  const f = windField(spec.seed, spec.day);
  const scale = spec.scale;
  return (t: number, x: number, z: number): WindVec => {
    const w = windFromField(f, t, x, z);
    return { x: w.x * scale, z: w.z * scale };
  };
}

/** V6: wind vector on the ball at sim time t and point (x, z) (undefined = no wind). */
export function ballWindAt(spec: BallWindSpec | null | undefined, t: number, x: number, z: number): WindVec | undefined {
  if (!spec || spec.scale <= 0) return undefined;
  const w = windAt(spec.seed, t, x, z, spec.day);
  return { x: w.x * spec.scale, z: w.z * spec.scale };
}

/** ?vento= value (calmo, brezza, forte); null when missing or unknown. */
export function windDayFromParam(raw: string | null | undefined): WindDay | null {
  const s = raw?.trim().toLowerCase();
  return s === 'calmo' || s === 'brezza' || s === 'forte' ? s : null;
}

/** ?seedmeteo= value as a 32-bit seed; null when missing or not a number. */
export function windSeedFromParam(raw: string | null | undefined): number | null {
  if (raw === null || raw === undefined || raw.trim() === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n >>> 0 : null;
}

/** Parameters of one seed/day: fixed between calls. */
export type WindField = {
  dir0: number; // base direction (radians)
  dirDrift: number; // drift amplitude (radians)
  dirPeriod: number; // drift period (s)
  dirPhase: number;
  meanMin: number; // mean speed range (m/s)
  meanMax: number;
  meanPeriod: number; // slow mean period (s)
  meanPhase: number;
  gustPeak: number; // peak gust speed (m/s)
  phases: [number, number, number, number]; // gust sine phases (radians)
};

// Deterministic 32-bit integer hash (no floating random, no engine state).
function mix32(x: number): number {
  let h = x >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return (h ^ (h >>> 16)) >>> 0;
}
function rnd(seed: number, n: number): number {
  return mix32((seed >>> 0) + Math.imul(n + 1, 0x9e3779b1)) / 4294967296;
}
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const DEG = Math.PI / 180;

export function windField(seed: number, day: WindDay = 'brezza'): WindField {
  const d = WIND.days[day];
  const s = seed >>> 0;
  return {
    dir0: rnd(s, 0) * Math.PI * 2,
    dirDrift: WIND.directionDriftDeg * DEG * (0.7 + 0.3 * rnd(s, 1)),
    dirPeriod: lerp(WIND.directionDriftSeconds[0], WIND.directionDriftSeconds[1], rnd(s, 2)),
    dirPhase: rnd(s, 3) * Math.PI * 2,
    meanMin: d.meanMin,
    meanMax: d.meanMax,
    meanPeriod: lerp(WIND.meanPeriodSeconds[0], WIND.meanPeriodSeconds[1], rnd(s, 4)),
    meanPhase: rnd(s, 5) * Math.PI * 2,
    gustPeak: d.gustPeak,
    phases: [rnd(s, 6) * Math.PI * 2, rnd(s, 7) * Math.PI * 2, rnd(s, 8) * Math.PI * 2, rnd(s, 9) * Math.PI * 2],
  };
}

/** Unit wind direction at time t: base angle plus the slow ±drift. */
export function windDirAt(f: WindField, t: number): { x: number; z: number } {
  const a = f.dir0 + f.dirDrift * Math.sin((2 * Math.PI * t) / f.dirPeriod + f.dirPhase);
  return { x: Math.cos(a), z: Math.sin(a) };
}

/** Slow mean wind speed (m/s) between the day's min and max, never negative. */
export function windMeanAt(f: WindField, t: number): number {
  const u = 0.5 + 0.5 * Math.sin((2 * Math.PI * t) / f.meanPeriod + f.meanPhase);
  return Math.max(0, lerp(f.meanMin, f.meanMax, u));
}

/** Gust shape 0..1 at (x, z), time t with front direction dir: same formula as the shader (windShader.ts). */
export function windGustShape(f: WindField, t: number, x: number, z: number, dir: { x: number; z: number }): number {
  const tt = t - (x * dir.x + z * dir.z) / WIND.travelSpeed; // gust front along the wind: upwind feels it first
  let raw = 0;
  for (let i = 0; i < WIND.periods.length; i++) {
    raw += WIND.weights[i]! * Math.sin((2 * Math.PI * tt) / WIND.periods[i]! + f.phases[i]!);
  }
  const shape = Math.min(1, Math.max(0, WIND.gustShapeBias + WIND.gustShapeGain * raw));
  return shape * shape;
}

/** Wind vector from an already built field (same formula as windAt, without rebuilding the field every step). */
function windFromField(f: WindField, t: number, x: number, z: number): { x: number; z: number } {
  const dir = windDirAt(f, t);
  const mean = windMeanAt(f, t);
  const g = windGustShape(f, t, x, z, dir);
  const speed = mean + (f.gustPeak - mean) * g;
  return { x: dir.x * speed, z: dir.z * speed };
}

/** Wind vector (m/s) at point (x, z) and time t. Same inputs give the same result. */
export function windAt(seed: number, t: number, x: number, z: number, day: WindDay = 'brezza'): { x: number; z: number } {
  return windFromField(windField(seed, day), t, x, z);
}

