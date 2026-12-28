// Reference probes of the shot bench (MOVIMENTO-REALE.md §6 and §3.2):
// 1) the 21-ball spin test (108 km/h, same launch angle, spin from 1000 rpm slice to 3000 rpm topspin);
// 2) peak speeds and peak order of every stroke clip in public/mocap/strokes.json;
// 3) leg gaps and crossed feet inside the gait clips of public/mocap/gait.json.
// Pure math on the real ball sim and the clip files; no graphics, no changes to the game.
import { BALL_RADIUS, SURFACES, step, DT } from '../../src/sim/ball.ts';
import { COURT } from '../../src/config.ts';
import { RUN_MAX_CADENCE } from '../../src/render/mocapRun.ts';
import { round, summarize } from './stats.mjs';

const RPM = (2 * Math.PI) / 60;
const BASELINE_HALF = COURT.length / 2;
const SINGLES_HALF = COURT.singlesWidth / 2;

/** Carry (metres from the contact point) of a ball struck from the baseline at 108 km/h with a given spin. */
function carry(y0, speed, elevDeg, spinRpm, surface = 'hard') {
  const el = (elevDeg * Math.PI) / 180;
  const b = {
    p: { x: -BASELINE_HALF, y: y0, z: 0 },
    v: { x: speed * Math.cos(el), y: speed * Math.sin(el), z: 0 },
    w: { x: 0, y: 0, z: -spinRpm * RPM }, // +rpm = topspin for a ball flying toward +x
  };
  for (let i = 0; i < Math.round(8 / DT); i++) {
    if (step(b, SURFACES[surface])) return { carry: b.p.x + BASELINE_HALF, bx: b.p.x, bz: b.p.z };
  }
  return null;
}

/**
 * The 21-ball test: 108 km/h from the baseline at 1.0 m height, elevation chosen so that the ball lands 23.2 m
 * away with no spin; then the same launch with 21 spins from -1000 (slice) to +3000 rpm (topspin) in 200 rpm steps.
 */
export function spinCarry21() {
  const speed = 30; // 108 km/h
  const y0 = 1.0;
  let lo = 0;
  let hi = 40;
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    const c = carry(y0, speed, mid, 0);
    if (c && c.carry < 23.2) lo = mid;
    else hi = mid;
  }
  const elevationDeg = (lo + hi) / 2;
  const rows = [];
  for (let rpm = -1000; rpm <= 3000; rpm += 200) {
    const c = carry(y0, speed, elevationDeg, rpm);
    const hit = -BASELINE_HALF + c.carry; // contact x + carry; the far baseline is at +11.885
    const inCourt = Math.abs(c.bx) <= BASELINE_HALF + BALL_RADIUS && Math.abs(c.bz) <= SINGLES_HALF + BALL_RADIUS;
    rows.push({ spinRpm: rpm, kind: rpm > 0 ? 'top' : rpm < 0 ? 'slice' : 'flat', carryM: round(c.carry, 2), bounceX: round(c.bx, 2), inCourt, hitX: round(hit, 2) });
  }
  const at = (rpm) => rows.find((r) => r.spinRpm === rpm)?.carryM ?? null;
  return {
    speedKmh: 108,
    contact: { x: -BASELINE_HALF, y: y0, z: 0 },
    noSpinTargetM: 23.2,
    elevationDeg: round(elevationDeg, 3),
    rows,
    checks: { noSpinM: at(0), top3000M: at(3000), slice1000M: at(-1000), slice1000In: rows.find((r) => r.spinRpm === -1000)?.inCourt, top3000In: rows.find((r) => r.spinRpm === 3000)?.inCourt },
  };
}

const norm = (a, b) => {
  const x = b[0] - a[0];
  const y = b[1] - a[1];
  const z = b[2] - a[2];
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
};
const deg = (rad) => (rad * 180) / Math.PI;
const wrap = (a) => {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
};

/**
 * Peaks of every stroke clip in strokes.json, as in MOVIMENTO-REALE.md §3.2:
 * pelvis and chest turn speed from the hip line and the shoulder line (horizontal plane, deg/s),
 * hand speed (wrist) and racket head speed (tip), in km/h; times are seconds from the clip's impact frame.
 * Speeds come from frame-to-frame differences at the clip fps; each value is placed at the middle of its two frames.
 */
export function strokeClips(strokes) {
  const fps = strokes.fps;
  const J = Object.fromEntries(strokes.joints.map((n, i) => [n, i]));
  const out = {};
  for (const [name, clip] of Object.entries(strokes.clips)) {
    const fr = clip.frames;
    const n = fr.length;
    const midT = (i) => i / fps - 0.5 / fps - clip.impact; // middle of frames i-1 and i, relative to impact
    const yaw = (f, ia, ib) => Math.atan2(f[ib * 3 + 2] - f[ia * 3 + 2], f[ib * 3] - f[ia * 3]);
    const unwrap = (arr) => {
      const r = [arr[0]];
      for (let i = 1; i < arr.length; i++) r.push(r[i - 1] + wrap(arr[i] - arr[i - 1]));
      return r;
    };
    const pel = unwrap(fr.map((f) => yaw(f, J.lHip, J.rHip)));
    const sho = unwrap(fr.map((f) => yaw(f, J.lShoulder, J.rShoulder)));
    const sep = fr.map((f, i) => Math.abs(deg(wrap(sho[i] - pel[i]))));
    const rate = (arr, i) => deg((arr[i] - arr[i - 1]) * fps);
    const speed = (joint, i) => {
      const a = fr[i];
      const b = fr[i - 1];
      return (Math.hypot(a[J[joint] * 3] - b[J[joint] * 3], a[J[joint] * 3 + 1] - b[J[joint] * 3 + 1], a[J[joint] * 3 + 2] - b[J[joint] * 3 + 2]) / 1000) * fps;
    };
    let pelvis = { v: -1, at: 0 };
    let chest = { v: -1, at: 0 };
    let hand = { v: -1, at: 0 };
    let tip = { v: -1, at: 0 };
    for (let i = 1; i < n; i++) {
      const p = Math.abs(rate(pel, i));
      const c = Math.abs(rate(sho, i));
      const h = speed('rWrist', i);
      const tp = speed('rTip', i);
      if (p > pelvis.v) pelvis = { v: p, at: midT(i) };
      if (c > chest.v) chest = { v: c, at: midT(i) };
      if (h > hand.v) hand = { v: h, at: midT(i) };
      if (tp > tip.v) tip = { v: tp, at: midT(i) };
    }
    let maxSep = { v: -1, at: 0 };
    sep.forEach((s, i) => {
      if (s > maxSep.v) maxSep = { v: s, at: i / fps - clip.impact };
    });
    const order = [pelvis, chest, hand, tip].map((x) => ({ name: ['pelvis', 'chest', 'hand', 'racket'][[pelvis, chest, hand, tip].indexOf(x)], at: x.at })).sort((a, b) => a.at - b.at);
    out[name] = {
      frames: n,
      pelvisDegS: round(pelvis.v, 0),
      pelvisAtS: round(pelvis.at, 3),
      chestDegS: round(chest.v, 0),
      chestAtS: round(chest.at, 3),
      handKmh: round(hand.v * 3.6, 1),
      handAtS: round(hand.at, 3),
      racketKmh: round(tip.v * 3.6, 1),
      racketAtS: round(tip.at, 3),
      maxSeparationDeg: round(maxSep.v, 0),
      maxSeparationAtS: round(maxSep.at, 3),
      peakOrder: order.map((o) => o.name).join(' > '),
    };
  }
  return out;
}

// --- gait clips: leg gaps and crossed feet (metres, canonical frame: +x forward, +z right) ---
const V = (a, b) => [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Closest distance between two 3D segments (clamped parameters, 8 refinement steps). */
export function segGap(p1, q1, p2, q2) {
  const d1 = V(p1, q1);
  const d2 = V(p2, q2);
  const r = V(p1, p2);
  const a = dot(d1, d1);
  const e = dot(d2, d2);
  const f = dot(d2, r);
  let s;
  let t;
  if (a <= 1e-12 && e <= 1e-12) return dist(p1, p2);
  if (a <= 1e-12) {
    s = 0;
    t = Math.min(1, Math.max(0, f / e));
  } else {
    const c = dot(d1, r);
    if (e <= 1e-12) {
      t = 0;
      s = Math.min(1, Math.max(0, -c / a));
    } else {
      const b = dot(d1, d2);
      const den = a * e - b * b;
      s = den > 1e-12 ? Math.min(1, Math.max(0, (b * f - c * e) / den)) : 0;
      t = (b * s + f) / e;
      if (t < 0) {
        t = 0;
        s = Math.min(1, Math.max(0, -c / a));
      } else if (t > 1) {
        t = 1;
        s = Math.min(1, Math.max(0, (b - c) / a));
      }
    }
  }
  return dist(add(p1, d1, s), add(p2, d2, t));
}

export const LEG_CONTACT_M = 0.05; // shin-shin or foot-foot gap under 5 cm = legs touch
export const CROSS_GAP_M = 0.05; // left ankle more than 5 cm to the right of the right ankle = crossed feet

/** Leg gap (shin-shin, foot-foot) and crossing of one canonical frame (metres). */
export function frameLegs(f, J) {
  const P = (name) => [f[J[name] * 3] / 1000, f[J[name] * 3 + 1] / 1000, f[J[name] * 3 + 2] / 1000];
  const lShin = [P('lKnee'), P('lAnkle')];
  const rShin = [P('rKnee'), P('rAnkle')];
  const lFoot = [P('lAnkle'), P('lToe')];
  const rFoot = [P('rAnkle'), P('rToe')];
  const shin = segGap(lShin[0], lShin[1], rShin[0], rShin[1]);
  const foot = segGap(lFoot[0], lFoot[1], rFoot[0], rFoot[1]);
  const la = lShin[1];
  const ra = rShin[1];
  const crossed = la[2] - ra[2] > CROSS_GAP_M && Math.abs(la[0] - ra[0]) < 0.45;
  return { shin, foot, gap: Math.min(shin, foot), crossed };
}

/** Leg gap and crossing of one Frame (joint name -> [x, y, z] in metres, canonical frame). */
export function legsOfFrame(f) {
  const shin = segGap(f.lKnee, f.lAnkle, f.rKnee, f.rAnkle);
  const foot = segGap(f.lAnkle, f.lToe, f.rAnkle, f.rToe);
  const crossed = f.lAnkle[2] - f.rAnkle[2] > CROSS_GAP_M && Math.abs(f.lAnkle[0] - f.rAnkle[0]) < 0.45;
  return { shin, foot, gap: Math.min(shin, foot), crossed };
}

/** Leg gaps inside each gait clip of gait.json. */
export function gaitClips(gait) {
  const J = Object.fromEntries(gait.joints.map((n, i) => [n, i]));
  const out = {};
  for (const [name, clip] of Object.entries(gait.clips)) {
    let minGap = Infinity;
    let minShin = Infinity;
    let minFoot = Infinity;
    let contacts = 0;
    let crossed = 0;
    for (const f of clip.frames) {
      const r = frameLegs(f, J);
      minShin = Math.min(minShin, r.shin);
      minFoot = Math.min(minFoot, r.foot);
      minGap = Math.min(minGap, r.gap);
      if (r.gap < LEG_CONTACT_M) contacts++;
      if (r.crossed) crossed++;
    }
    out[name] = {
      speed: clip.speed ?? 0,
      coverMps: round((clip.speed ?? 0) * RUN_MAX_CADENCE, 2),
      frames: clip.frames.length,
      minShinCm: round(minShin * 100, 1),
      minFootCm: round(minFoot * 100, 1),
      contactFrames: contacts,
      crossedFrames: crossed,
    };
  }
  return out;
}

export function probeSummary(probes) {
  const gaps = Object.values(probes.gait).map((g) => g.minShinCm);
  return { minShinGapCm: summarize(gaps, 1) };
}
