// Solved shots: find a launch velocity that lands the real ball sim on a target spot.
// Given contact point, target, speed and spin: bisection on elevation, then correct azimuth.
import { BALL_RADIUS, SURFACES, netHeight, stepWithNet, type Ball, type NetSpec, type Vec3 } from './ball.ts';
import { NET_SPEC } from '../config.ts';

export type SurfaceName = keyof typeof SURFACES;

export type ShotRequest = {
  contact: Vec3;
  target: { x: number; z: number }; // landing spot (first bounce)
  speed: number; // m/s
  spin: Vec3; // rad/s
  surface: SurfaceName;
  high?: boolean; // lob: search the descending branch (steep launch angles beyond the range peak)
  /** M6 fix: minimum air (m) between the ball surface and the top tape at the net crossing. With it the solver
   *  accepts only arcs that pass clean above the tape by that much (serves). Without it a cord clip does not stop
   *  the trial shot, like a cord in a rally. */
  minClear?: number;
};

const DEG = Math.PI / 180;
const MAX_STEPS = 240 * 6;
const EL_MIN = -25 * DEG; // M6: fast flat shots (Real serve 187 km/h, smash) need a slightly downward launch angle
const EL_MAX = 55 * DEG;
const EL_MAX_HIGH = 85 * DEG;
const SCAN = 26;
const SCAN_HIGH = 44;

function launch(azimuth: number, elevation: number, speed: number): Vec3 {
  const h = Math.cos(elevation) * speed;
  return { x: h * Math.cos(azimuth), y: Math.sin(elevation) * speed, z: h * Math.sin(azimuth) };
}

/** Trial flight: first bounce (null when the net body stops the ball or it never lands) and the air (m) between the
 *  ball surface and the top tape when the ball crosses the net plane (negative = it clips the tape, null = it never
 *  crosses the plane). The air is measured at x = 0 on the step that changes side, before any tape contact. */
type Flight = { bounce: { x: number; z: number } | null; air: number | null };

function sampleFlight(contact: Vec3, v: Vec3, spin: Vec3, surface: SurfaceName, net: NetSpec = NET_SPEC): Flight {
  const b: Ball = { p: { ...contact }, v: { ...v }, w: { ...spin } };
  const s = SURFACES[surface];
  const reach = BALL_RADIUS + net.bandHeight / 2; // ball radius + tape radius
  let air: number | null = null;
  for (let i = 0; i < MAX_STEPS; i++) {
    const px = b.p.x;
    const py = b.p.y;
    const pz = b.p.z;
    const r = stepWithNet(b, s, net);
    if (r.net === 'net') return { bounce: null, air }; // the net body stops it: it never lands in
    if (r.net === 'cord') {
      air = -reach; // the tape is touched (the ball plays on after the clip)
    } else if (air === null && (px > 0) !== (b.p.x > 0)) {
      const u = px / (px - b.p.x);
      const y = py + (b.p.y - py) * u;
      const z = pz + (b.p.z - pz) * u;
      const cy = netHeight(z, net) - net.bandHeight / 2; // centre line of the top tape
      air = Math.abs(y - cy) - reach;
    }
    if (r.bounced) return { bounce: { x: b.p.x, z: b.p.z }, air };
    if (Math.abs(b.p.x) > 80 || Math.abs(b.p.z) > 50) return { bounce: null, air };
  }
  return { bounce: null, air };
}

/** First bounce point of the real ball sim for a launch (net included); null if the ball never lands or the net stops it. */
export function predictBounce(
  contact: Vec3,
  v: Vec3,
  spin: Vec3,
  surface: SurfaceName,
  net: NetSpec = NET_SPEC,
): { x: number; z: number } | null {
  return sampleFlight(contact, v, spin, surface, net).bounce;
}

/** M6 fix: air (m) between the ball surface and the top tape when a launched ball crosses the net plane: negative if
 *  it clips the tape, null if it never crosses. The serve solver keeps it at or above REAL.serveClear. */
export function netAir(contact: Vec3, v: Vec3, spin: Vec3, surface: SurfaceName, net: NetSpec = NET_SPEC): number | null {
  return sampleFlight(contact, v, spin, surface, net).air;
}

/** Launch velocity that makes the ball land on `target`, or null when out of reach. */
export function solveShot(req: ShotRequest): Vec3 | null {
  const { contact, target, speed, spin, surface, high = false, minClear } = req;
  const dx = target.x - contact.x;
  const dz = target.z - contact.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.2 || speed <= 1) return null;
  const baseAz = Math.atan2(dz, dx);

  const flightAt = (elevation: number, azimuth: number): Flight => sampleFlight(contact, launch(azimuth, elevation, speed), spin, surface);
  // With minClear a trial flight that clips the tape (or passes too low) counts as blocked: no range.
  const clearOk = (f: Flight): boolean => f.bounce !== null && (minClear === undefined || (f.air !== null && f.air >= minClear));
  const rangeAt = (elevation: number, azimuth: number): number => {
    const f = flightAt(elevation, azimuth);
    return clearOk(f) && f.bounce ? Math.hypot(f.bounce.x - contact.x, f.bounce.z - contact.z) : -1;
  };

  // 1. Elevation: scan the range curve, then bisect on its rising branch (lowest arc).
  //    With high (lob), bisect on the descending branch instead: angles beyond the range peak.
  //    With minClear the range is -1 (blocked) below the lowest clean arc, so the bisection stops on that arc:
  //    the ball lands on the target, or on the shortest clean landing when the target is shorter than that.
  const scanMax = high ? EL_MAX_HIGH : EL_MAX;
  const scanN = high ? SCAN_HIGH : SCAN;
  let peakEl = EL_MIN;
  let peakRange = -1;
  for (let i = 0; i <= scanN; i++) {
    const el = EL_MIN + ((scanMax - EL_MIN) * i) / scanN;
    const r = rangeAt(el, baseAz);
    if (r > peakRange) {
      peakRange = r;
      peakEl = el;
    }
  }
  if (peakRange < dist) return null;
  let lo = EL_MIN;
  let hi = peakEl;
  if (high) {
    if (rangeAt(scanMax, baseAz) >= dist) return null; // even the steepest launch goes too far
    lo = peakEl;
    hi = scanMax;
    for (let i = 0; i < 22; i++) {
      const mid = (lo + hi) / 2;
      if (rangeAt(mid, baseAz) >= dist) lo = mid;
      else hi = mid;
    }
  } else if (rangeAt(lo, baseAz) >= dist) {
    hi = lo;
  } else {
    for (let i = 0; i < 22; i++) {
      const mid = (lo + hi) / 2;
      if (rangeAt(mid, baseAz) >= dist) hi = mid;
      else lo = mid;
    }
  }
  let elevation = high ? lo : hi;

  // 2. Azimuth: lateral landing error moves about linearly with azimuth; iterate to zero.
  //    d(landing z) / d(azimuth) = dist * cos(azimuth), which changes sign with the shot direction.
  let azimuth = baseAz;
  for (let i = 0; i < 10; i++) {
    const f = flightAt(elevation, azimuth);
    if (!f.bounce) return null;
    const err = f.bounce.z - target.z;
    if (Math.abs(err) < 0.004) break;
    const slope = dist * Math.cos(azimuth);
    azimuth -= err / (Math.abs(slope) > 1e-3 ? slope : 1e-3);
  }

  // 3. minClear: the azimuth correction can shave a few millimetres of air; lift the arc in tiny steps until the
  //    actual launch (same azimuth) passes clean by minClear.
  if (minClear !== undefined) {
    let f = flightAt(elevation, azimuth);
    for (let i = 0; i < 200 && f.bounce && (f.air === null || f.air < minClear); i++) {
      elevation += 0.002 * DEG;
      f = flightAt(elevation, azimuth);
    }
    if (!clearOk(f)) return null;
  }
  return launch(azimuth, elevation, speed);
}
