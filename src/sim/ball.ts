// Tennis ball simulation. Pure TypeScript: no rendering, no DOM, deterministic.
// Units: metres, seconds, rad/s. Axes: x = along the court, y = up, z = across.
export type Vec3 = { x: number; y: number; z: number };
export type Ball = { p: Vec3; v: Vec3; w: Vec3 };
export type Surface = { restitution: number; friction: number };
/** V6: wind vector (m/s) at the ball; drag and Magnus act on the air speed relative to it. */
export type WindVec = { x: number; z: number };
/** V6: wind field sampler for predictions: vector (m/s) at time t and court point (x, z). */
export type WindFn = (t: number, x: number, z: number) => WindVec;

export const BALL_RADIUS = 0.0335;
export const BALL_MASS = 0.0577;
export const DT = 1 / 240;
const GRAVITY = 9.81;
const AIR_DENSITY = 1.21;
const DRAG_COEFF = 0.507;
const INERTIA_FACTOR = 0.55; // I = factor * m * r^2 (hollow ball)
const AREA = Math.PI * BALL_RADIUS * BALL_RADIUS;

export type SurfaceName = 'clay' | 'hard' | 'indoor' | 'grass';

// Starting values for gameplay tuning, not official measurements.
// Pace order (CPR, see tests): clay (slow, high) < hard (outdoor cement) < indoor cement (slightly faster) < grass (fast, low).
export const SURFACES: Record<SurfaceName, Surface> = {
  clay: { restitution: 0.83, friction: 0.8 },
  hard: { restitution: 0.8, friction: 0.65 },
  indoor: { restitution: 0.8, friction: 0.61 },
  grass: { restitution: 0.74, friction: 0.55 },
};

export function isSurfaceName(v: string): v is SurfaceName {
  return v === 'clay' || v === 'hard' || v === 'indoor' || v === 'grass';
}

const len = (a: Vec3) => Math.hypot(a.x, a.y, a.z);
const cross = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});

export function acceleration(v: Vec3, w: Vec3, wind?: WindVec): Vec3 {
  // V6: drag and Magnus act on the air speed relative to the wind (v - wind); no wind = the old vectors.
  const rv = wind ? { x: v.x - wind.x, y: v.y, z: v.z - wind.z } : v;
  const speed = len(rv);
  const a = { x: 0, y: -GRAVITY, z: 0 };
  if (speed < 1e-6) return a;
  const k = (0.5 * AIR_DENSITY * AREA) / BALL_MASS;
  a.x -= k * DRAG_COEFF * speed * rv.x;
  a.y -= k * DRAG_COEFF * speed * rv.y;
  a.z -= k * DRAG_COEFF * speed * rv.z;
  const m = cross(w, rv); // Magnus direction
  const mLen = len(m);
  if (mLen > 1e-6) {
    const spinSpeed = (BALL_RADIUS * mLen) / speed; // only spin across the flight path lifts
    const cl = 1 / (2.022 + 0.981 * (speed / spinSpeed));
    const f = (k * cl * speed * speed) / mLen;
    a.x += f * m.x;
    a.y += f * m.y;
    a.z += f * m.z;
  }
  return a;
}

/** Impact with a horizontal surface, including spin/friction coupling. */
export function bounce(ball: Ball, s: Surface): void {
  const jn = (1 + s.restitution) * Math.abs(ball.v.y); // normal impulse per unit mass
  const r = { x: 0, y: -BALL_RADIUS, z: 0 };
  const wr = cross(ball.w, r);
  const ux = ball.v.x + wr.x; // slip velocity of the contact point
  const uz = ball.v.z + wr.z;
  const slip = Math.hypot(ux, uz);
  ball.v.y = -s.restitution * ball.v.y;
  if (slip < 1e-6) return;
  const jt = Math.min(s.friction * jn, slip / (1 + 1 / INERTIA_FACTOR));
  const dv = { x: (-jt * ux) / slip, y: 0, z: (-jt * uz) / slip };
  const torque = cross(r, dv);
  const inv = 1 / (INERTIA_FACTOR * BALL_RADIUS * BALL_RADIUS);
  ball.v.x += dv.x;
  ball.v.z += dv.z;
  ball.w.x += torque.x * inv;
  ball.w.y += torque.y * inv;
  ball.w.z += torque.z * inv;
}

/** Advance one fixed step (midpoint integration). Returns true on a bounce. */
export function step(ball: Ball, surface: Surface, dt = DT, wind?: WindVec): boolean {
  const a1 = acceleration(ball.v, ball.w, wind);
  const mid = {
    x: ball.v.x + (a1.x * dt) / 2,
    y: ball.v.y + (a1.y * dt) / 2,
    z: ball.v.z + (a1.z * dt) / 2,
  };
  const a2 = acceleration(mid, ball.w, wind);
  ball.p.x += mid.x * dt;
  ball.p.y += mid.y * dt;
  ball.p.z += mid.z * dt;
  ball.v.x += a2.x * dt;
  ball.v.y += a2.y * dt;
  ball.v.z += a2.z * dt;
  if (ball.p.y <= BALL_RADIUS && ball.v.y < 0) {
    ball.p.y = BALL_RADIUS;
    bounce(ball, surface);
    return true;
  }
  return false;
}

// --- Net ---
export type NetSpec = {
  halfWidth: number;
  centreHeight: number;
  postHeight: number;
  bandHeight: number;
  cordKeepMin: number;
  cordKeepMax: number;
  cordPopMin: number;
  cordPopMax: number;
  cordSideMax: number;
  bodyRebound: number;
  bodyDamp: number;
};

export type NetHit = 'none' | 'cord' | 'net' | 'post';

/** Radius of a net post and of the net cord/tape cylinder (m). */
const POST_RADIUS = 0.045;
const CORD_RADIUS = 0.0275;

/** Height of the top of the net (tape included) at lateral position z: parabolic from posts to centre. */
export function netHeight(z: number, net: NetSpec): number {
  const u = z / net.halfWidth;
  return net.centreHeight + (net.postHeight - net.centreHeight) * u * u + net.bandHeight;
}

/** Centre line of the top tape (a cylinder of radius bandHeight/2 whose top is netHeight). */
function cordCentre(z: number, net: NetSpec): number {
  return netHeight(z, net) - net.bandHeight / 2;
}

/** Ball crossed the plane x = 0 during this step: check posts, top tape and net mesh. rnd is called only on a net cord. */
function netCrossing(ball: Ball, net: NetSpec, p0x: number, p0y: number, p0z: number, rnd: () => number): NetHit {
  const dx = ball.p.x - p0x;
  const dy = ball.p.y - p0y;
  const dz = ball.p.z - p0z;
  if (dx === 0 && dy === 0 && dz === 0) return 'none';
  const side = p0x < 0 ? -1 : 1; // side the ball came from
  const reach = BALL_RADIUS + CORD_RADIUS;
  const cxz = net.halfWidth; // posts at x = 0, z = +/- halfWidth

  // 1) Net posts: vertical cylinders at (0, +/- halfWidth). Exact horizontal line-vs-circle test along the step,
  // so a fast ball cannot tunnel through the post between two samples.
  const rr = BALL_RADIUS + POST_RADIUS;
  const a2 = dx * dx + dz * dz;
  if (a2 > 0) {
    for (const pz of [-cxz, cxz]) {
      const ox = p0x;
      const oz = p0z - pz;
      const b2 = ox * dx + oz * dz;
      const c2 = ox * ox + oz * oz - rr * rr;
      const disc = b2 * b2 - a2 * c2;
      if (disc < 0) continue;
      const tHit = (-b2 - Math.sqrt(disc)) / a2; // first time the ball centre touches the post radius
      if (tHit < -1e-9 || tHit > 1) continue;
      const t = Math.max(0, tHit);
      const yAt = p0y + dy * t;
      if (yAt > net.postHeight + BALL_RADIUS) continue;
      let nx = ox + dx * t;
      let nz = oz + dz * t;
      const nl = Math.hypot(nx, nz);
      if (nl < 1e-6) {
        nx = -dx / Math.sqrt(a2);
        nz = -dz / Math.sqrt(a2);
      } else {
        nx /= nl;
        nz /= nl;
      }
      const vn = ball.v.x * nx + ball.v.z * nz;
      if (vn < 0) {
        // Fairly elastic bounce off the post, with a touch of spin damping.
        const e = 0.55;
        ball.v.x -= (1 + e) * vn * nx;
        ball.v.z -= (1 + e) * vn * nz;
        ball.w.x *= 0.7;
        ball.w.z *= 0.7;
      }
      ball.p.x = nx * (rr + 0.002);
      ball.p.z = pz + nz * (rr + 0.002);
      ball.p.y = Math.max(yAt, BALL_RADIUS);
      return 'post';
    }
  }

  // 2) Top tape (cord): horizontal cylinder along z at height cordCentre(z), radius bandHeight/2.
  // Swept test along the step: the first sample that touches the tape decides the contact.
  const N = 32;
  for (let i = 1; i <= N; i++) {
    const t = i / N;
    const x = p0x + dx * t;
    const y = p0y + dy * t;
    const z = p0z + dz * t;
    if (Math.abs(z) <= cxz) {
      const cy = cordCentre(z, net);
      const d2 = x * x + (y - cy) * (y - cy);
      if (d2 <= reach * reach) {
        // Approximate the exact contact point by stepping back to the previous sample and bisecting.
        const tPrev = (i - 1) / N;
        let lo = tPrev, hi = t;
        for (let k = 0; k < 12; k++) {
          const mid = (lo + hi) / 2;
          const xm = p0x + dx * mid, ym = p0y + dy * mid, zm = p0z + dz * mid;
          const cm = cordCentre(zm, net);
          if (xm * xm + (ym - cm) * (ym - cm) <= reach * reach) hi = mid; else lo = mid;
        }
        const tc = hi;
        const yc = p0y + dy * tc, zc = p0z + dz * tc;
        const cyc = cordCentre(zc, net);
        if (yc >= cyc) {
          // The ball clips the upper half of the tape: it drags over the cord, keeps a small part of its speed,
          // pops up and goes on to the other side (classic net cord).
          const keep = net.cordKeepMin + (net.cordKeepMax - net.cordKeepMin) * rnd();
          const pop = net.cordPopMin + (net.cordPopMax - net.cordPopMin) * rnd();
          const kick = (rnd() * 2 - 1) * net.cordSideMax;
          ball.v.x *= keep;
          ball.v.y = Math.max(ball.v.y * keep, 0) + pop;
          ball.v.z = ball.v.z * keep + kick;
          ball.w.x *= keep;
          ball.w.y *= keep;
          ball.w.z *= keep;
          ball.p.x = -side * (reach + 0.004); // clears the tape on the other side, so it is not re-hit
          ball.p.y = Math.max(yc, BALL_RADIUS);
          ball.p.z = zc;
          return 'cord';
        }
        // Lower half of the tape: the ball is pushed down and back, it drops on the hitter's side.
        ball.v.x = side * Math.abs(ball.v.x) * net.bodyRebound;
        ball.v.y = Math.min(ball.v.y, 0) * net.bodyDamp;
        ball.v.z *= net.bodyDamp;
        ball.w.x *= net.bodyDamp;
        ball.w.y *= net.bodyDamp;
        ball.w.z *= net.bodyDamp;
        ball.p.x = side * (reach + 0.004); // clears the tape on the hitter side
        ball.p.y = Math.max(yc, BALL_RADIUS);
        ball.p.z = zc;
        return 'net';
      }
    }
  }

  // 3) Net mesh below the tape: the ball crossed x = 0 through the net, it dies on the hitter's side.
  if ((p0x < 0 && ball.p.x >= 0) || (p0x > 0 && ball.p.x <= 0)) {
    const f = -p0x / dx;
    if (f > 0 && f <= 1) {
      const yc = p0y + dy * f;
      const zc = p0z + dz * f;
      if (Math.abs(zc) <= net.halfWidth && yc < cordCentre(zc, net)) {
        ball.v.x = side * Math.abs(ball.v.x) * net.bodyRebound;
        ball.v.y *= net.bodyDamp;
        ball.v.z *= net.bodyDamp;
        ball.w.x *= net.bodyDamp;
        ball.w.y *= net.bodyDamp;
        ball.w.z *= net.bodyDamp;
        ball.p.x = side * (BALL_RADIUS + 0.002);
        ball.p.y = Math.max(yc, BALL_RADIUS);
        ball.p.z = zc;
        return 'net';
      }
    }
  }
  return 'none';
}

// --- Court bounds: tarpaulins and walls (Tappa 5) ---
/** Rectangular bounds of one venue: wall half extents (wx, wz), tarpaulin half extents (tx, tz) and bounce constants. */
export type CourtBounds = {
  wx: number; // front wall of the stands, half extent along x (m from the court centre)
  wz: number; // front wall, half extent along z
  tx: number; // tarpaulin line along x (COURT.tarpGap inside the wall)
  tz: number; // tarpaulin line along z
  tarpHeight: number; // top of the cloth and its rail (m)
  tarpRestitution: number; // normal speed kept by the cloth
  tarpKeep: number; // tangential speed kept by the cloth
  wallRestitution: number; // normal speed kept by the concrete wall
  wallKeep: number; // tangential speed kept by the wall
};
export type BoundsHit = 'none' | 'tarp' | 'wall';

/**
 * The ball against the tarpaulins (soft cloth) and the front walls of the stands. Below the tarpaulin rail the
 * cloth soaks the hit: the ball keeps a small part of its speed, drops and stays on the court. A higher ball
 * crosses the tarp line in the air and is stopped by the wall behind it. The ball never leaves the court world.
 */
function boundsCrossing(ball: Ball, b: CourtBounds): BoundsHit {
  // The four sides as an outward normal (nx, nz) with the tarp and wall lines along it; q = signed distance.
  const sides: [number, number, number, number][] = [
    [1, 0, b.tx, b.wx],
    [-1, 0, b.tx, b.wx],
    [0, 1, b.tz, b.wz],
    [0, -1, b.tz, b.wz],
  ];
  let hit: BoundsHit = 'none';
  // Both axes are checked in the same step, so a ball flying into a corner bounces off both walls at once and is
  // never left outside a plane.
  for (const [nx, nz, tarp, wall] of sides) {
    const vn = ball.v.x * nx + ball.v.z * nz;
    if (vn <= 0) continue; // moving inward or along the side: no hit here
    const q = ball.p.x * nx + ball.p.z * nz;
    const qTarp = tarp - BALL_RADIUS;
    const qWall = wall - BALL_RADIUS;
    const hitWall = q > qWall;
    const hitTarp = !hitWall && q > qTarp && ball.p.y <= b.tarpHeight + BALL_RADIUS;
    if (!hitTarp && !hitWall) continue;
    const e = hitTarp ? b.tarpRestitution : b.wallRestitution;
    const keep = hitTarp ? b.tarpKeep : b.wallKeep;
    const tx = -nz; // tangent along the plane
    const tz = nx;
    const vt = ball.v.x * tx + ball.v.z * tz;
    const vnNew = -e * vn;
    const vtNew = vt * keep;
    ball.v.x = nx * vnNew + tx * vtNew;
    ball.v.z = nz * vnNew + tz * vtNew;
    ball.v.y *= hitTarp ? 0.45 : 0.8;
    const spin = hitTarp ? 0.4 : 0.7;
    ball.w.x *= spin;
    ball.w.y *= spin;
    ball.w.z *= spin;
    const over = q - (hitTarp ? qTarp : qWall); // put the ball just inside the hit plane: no double hit
    ball.p.x -= nx * over;
    ball.p.z -= nz * over;
    if (hit === 'none') hit = hitTarp ? 'tarp' : 'wall';
  }
  return hit;
}

export type StepResult = { bounced: boolean; net: NetHit; bounds: BoundsHit };

/** Advance one fixed step with the net in the middle (swept test from the previous position) and optional court bounds. */
export function stepWithNet(
  ball: Ball,
  surface: Surface,
  net: NetSpec,
  rnd: () => number = () => 0.5,
  dt = DT,
  bounds: CourtBounds | null = null,
  wind?: WindVec,
): StepResult {
  const p0x = ball.p.x;
  const p0y = ball.p.y;
  const p0z = ball.p.z;
  const bounced = step(ball, surface, dt, wind);
  let netHit: NetHit = 'none';
  // Test the whole net zone (slab around x = 0) and not only plane crossings, so the posts also deflect
  // balls that never reach x = 0. Inside netCrossing every contact (post, tape, mesh) is distance-checked.
  const zone = BALL_RADIUS + POST_RADIUS + 0.05;
  if (Math.min(p0x, ball.p.x) <= zone && Math.max(p0x, ball.p.x) >= -zone) {
    netHit = netCrossing(ball, net, p0x, p0y, p0z, rnd);
  }
  const boundsHit = bounds ? boundsCrossing(ball, bounds) : 'none';
  return { bounced, net: netHit, bounds: boundsHit };
}
