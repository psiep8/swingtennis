// Solved shots: find a launch velocity that lands the real ball sim on a target spot.
// Given contact point, target, speed and spin: bisection on elevation, then correct azimuth.
import { BALL_RADIUS, DT, SURFACES, netHeight, stepWithNet, type Ball, type NetSpec, type Vec3, type WindFn } from './ball.ts';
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
  /** V6: wind field on the ball (same field as the match); null/absent = no wind. t0 = launch sim time (s). */
  wind?: WindFn | null;
  t0?: number;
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

function sampleFlight(contact: Vec3, v: Vec3, spin: Vec3, surface: SurfaceName, net: NetSpec = NET_SPEC, wind: WindFn | null = null, t0 = 0): Flight {
  const b: Ball = { p: { ...contact }, v: { ...v }, w: { ...spin } };
  const s = SURFACES[surface];
  const reach = BALL_RADIUS + net.bandHeight / 2; // ball radius + tape radius
  let air: number | null = null;
  for (let i = 0; i < MAX_STEPS; i++) {
    const px = b.p.x;
    const py = b.p.y;
    const pz = b.p.z;
    const r = stepWithNet(b, s, net, undefined, DT, null, wind ? wind(t0 + i * DT, b.p.x, b.p.z) : undefined);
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
  wind: WindFn | null = null,
  t0 = 0,
): { x: number; z: number } | null {
  return sampleFlight(contact, v, spin, surface, net, wind, t0).bounce;
}

/** M6 fix: air (m) between the ball surface and the top tape when a launched ball crosses the net plane: negative if
 *  it clips the tape, null if it never crosses. The serve solver keeps it at or above REAL.serveClear. */
export function netAir(contact: Vec3, v: Vec3, spin: Vec3, surface: SurfaceName, net: NetSpec = NET_SPEC, wind: WindFn | null = null, t0 = 0): number | null {
  return sampleFlight(contact, v, spin, surface, net, wind, t0).air;
}

/** Launch velocity that makes the ball land on `target`, or null when out of reach. */
export function solveShot(req: ShotRequest): Vec3 | null {
  const { contact, target, speed, spin, surface, high = false, minClear, wind = null, t0 = 0 } = req;
  const dx = target.x - contact.x;
  const dz = target.z - contact.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.2 || speed <= 1) return null;
  const baseAz = Math.atan2(dz, dx);
  const flight = (elevation: number, az: number): Flight => sampleFlight(contact, launch(az, elevation, speed), spin, surface, NET_SPEC, wind, t0);

  // Lateral correction: the landing z error moves about linearly with azimuth (d(landing z) / d(azimuth) =
  // dist * cos(azimuth), which changes sign with the shot direction). The bounce z is read once per DT step, so the
  // iteration can jump over the target between two samples: it then keeps the closest try.
  const aimed = (elevation: number): { az: number; f: Flight } => {
    let az = baseAz;
    let f = flight(elevation, az);
    let best = { az, f, err: Infinity };
    for (let i = 0; i < 10 && f.bounce; i++) {
      const e = f.bounce.z - target.z;
      if (Math.abs(e) < best.err) best = { az, f, err: Math.abs(e) };
      if (Math.abs(e) < 0.004) break;
      const slope = dist * Math.cos(az);
      az -= e / (Math.abs(slope) > 1e-3 ? slope : 1e-3);
      f = flight(elevation, az);
      if (f.bounce && Math.abs(f.bounce.z - target.z) > best.err) break;
    }
    return best;
  };

  // Trial at one elevation: for a serve (minClear) every trial is steered to the target z, so the air checked on the
  // tape is the air of the real launch; other shots search the elevation on the straight direction and correct the
  // azimuth once at the end (cheaper). Range: distance from the contact to the bounce, or -1 when the net body stops
  // the ball, it never lands, or the trial crosses the tape with less air than minClear.
  const trialAt = (elevation: number): Flight => (minClear === undefined ? flight(elevation, baseAz) : aimed(elevation).f);
  const rangeAt = (elevation: number): number => {
    const f = trialAt(elevation);
    if (!f.bounce || (minClear !== undefined && (f.air === null || f.air < minClear))) return -1;
    return Math.hypot(f.bounce.x - contact.x, f.bounce.z - contact.z);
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
    const r = rangeAt(el);
    if (r > peakRange) {
      peakRange = r;
      peakEl = el;
    }
  }
  if (peakRange < dist) return null;
  let lo = EL_MIN;
  let hi = peakEl;
  if (high) {
    if (rangeAt(scanMax) >= dist) return null; // even the steepest launch goes too far
    lo = peakEl;
    hi = scanMax;
    for (let i = 0; i < 22; i++) {
      const mid = (lo + hi) / 2;
      if (rangeAt(mid) >= dist) lo = mid;
      else hi = mid;
    }
  } else if (rangeAt(lo) >= dist) {
    hi = lo;
  } else {
    for (let i = 0; i < 22; i++) {
      const mid = (lo + hi) / 2;
      if (rangeAt(mid) >= dist) hi = mid;
      else lo = mid;
    }
  }
  const elevation = high ? lo : hi;

  // 2. The real launch: aimed at the target z. For a serve the elevation search already guaranteed minClear.
  const sol = aimed(elevation);
  if (!sol.f.bounce || (minClear !== undefined && (sol.f.air === null || sol.f.air < minClear))) return null;
  return launch(sol.az, elevation, speed);
}
