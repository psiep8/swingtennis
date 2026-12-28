// Small statistics helpers of the shot bench (tools/bench-shots.mjs). No dependencies.

export const round = (v, d = 2) => (v == null || !Number.isFinite(v) ? null : Math.round(v * 10 ** d) / 10 ** d);

export function percentile(sorted, p) {
  if (sorted.length === 0) return null;
  const i = (sorted.length - 1) * p;
  const lo = Math.floor(i);
  const hi = Math.ceil(i);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
}

/** Percentile summary of a list of numbers: n, mean, p5, p25, p50 (median), p75, p95, max. */
export function summarize(values, digits = 2) {
  const sorted = values.filter((v) => typeof v === 'number' && Number.isFinite(v)).sort((a, b) => a - b);
  if (sorted.length === 0) return { n: 0 };
  const sum = sorted.reduce((a, b) => a + b, 0);
  const r = (v) => round(v, digits);
  return {
    n: sorted.length,
    mean: r(sum / sorted.length),
    p5: r(percentile(sorted, 0.05)),
    p25: r(percentile(sorted, 0.25)),
    p50: r(percentile(sorted, 0.5)),
    p75: r(percentile(sorted, 0.75)),
    p95: r(percentile(sorted, 0.95)),
    max: r(sorted[sorted.length - 1]),
  };
}

export function share(part, whole) {
  return whole > 0 ? round((100 * part) / whole, 1) : null;
}

/** One CSV row: numbers rounded to 3 decimals, text quoted only when needed. */
export function csvLine(cells) {
  return cells
    .map((c) => {
      if (c == null || (typeof c === 'number' && !Number.isFinite(c))) return '';
      if (typeof c === 'number') return String(Math.round(c * 1000) / 1000);
      const s = String(c);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    })
    .join(',');
}

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Human rally shot mix (top 51%, slice 25.5%, flat 17.5%, lob 3%, drop 3%): with serves it follows the video's mix. */
export const HUMAN_SHOTS = ['topspin', 'slice', 'flat', 'lob', 'drop'];
const HUMAN_CDF = [0.51, 0.765, 0.94, 0.97, 1.0];
export function pickHumanShot(u) {
  for (let i = 0; i < HUMAN_CDF.length; i++) if (u < HUMAN_CDF[i]) return HUMAN_SHOTS[i];
  return HUMAN_SHOTS[HUMAN_SHOTS.length - 1];
}
