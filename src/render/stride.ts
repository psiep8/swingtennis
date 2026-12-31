// M2 step engine: procedural legs for movement and footwork (split-step landing, pivots, adjusting steps).
// Planted feet live in WORLD court coordinates: the body moves and turns (yaw) over them; a foot lifts when it
// lags too far behind and lands ahead along the movement, and when the body turns toward the ball the feet come
// round with real adjusting steps (pivot steps) while the other foot stays planted. After the split-step hop the
// feet land wide apart and stay there: only real steps bring them home. A surface can lose grip (clay most): a
// planted foot drags along when the body accelerates harder than the surface holds (FOOT_SLIP).
// The stride is driven by distance (phase), so a slower speed gives shorter steps and never slides.
// Two-bone leg IK turns the ankle targets into hip/knee angles (the same angles as human.ts).
// Feet stay on their own side (never cross). Pure math, no three.js.
// Canonical frame: +x forward (toward the net), +y up, +z right.
import { BODY, HOP_TIME, HOP_WIDE, LEG, legPoints, rotTorso, rotTorsoInv, type LegPose, type Torso, type Vec3 } from './anim.ts';
import { FOOT_SLIP, RUN_ARMS } from '../config.ts';
import type { SurfaceName } from '../sim/ball.ts';
import type { Frame } from './mocapClips.ts';

/** Ankle height above the floor when the foot is planted: same value the procedural poses give (m). */
export const ANKLE_FLOOR = BODY.hipY - (LEG.thigh + LEG.shin);

export const STRIDE = {
  minSpeed: 0.3, // m/s: below this the feet come back under the body with small adjusting steps
  width: 0.21, // m: half distance between the feet at rest (wide ready stance)
  lead: 0.12, // m: a foot lands this far ahead of the body along the movement
  leadK: 0.035, // m per (m/s)
  maxLead: 0.36,
  trail: 0.16, // m: ground travel of a planted foot before it is passed by the body
  trailK: 0.04,
  maxTrail: 0.42,
  stance: 0.6, // share of the stride in which a foot is planted (walking: double support; running: flight)
  stanceK: 0.04, // less stance with speed
  minStance: 0.33,
  lift: 0.05, // m: foot lift during swing
  liftK: 0.025,
  home: 0.06, // m: slower than minSpeed, a foot farther than this from home takes an adjusting step
  homeTime: 0.16, // s: duration of an adjusting step (also a pivot step while the body turns)
  homeLift: 0.03, // m: ankle lift of an adjusting step
  reach: 0.97, // share of the leg length used (the knee never locks)
  edge: 0.12, // m: side steps: the nearest a foot comes to the centre line (feet never cross, not even the centre)
  cadence: 3.2, // cycles/s: longest cadence of the capped side steps (shorter swings, human cadence)
  sinkRate: 2.2, // m/s: fastest hip descent (the wide landing starts lowering during the hop, never a one-frame drop)
  riseRate: 2.2, // m/s: fastest hip rise while finishing the landing (soft comeback, no bounce)
  hopHold: 0.2, // share of the hop near the floor: the feet hold their orientation (no turn sweep)
  hopWide: 0.9, // share of the full wide stance that already counts as wide at touchdown (no re-plant)
};

/**
 * M3 loaded stance, push and first step (MOVIMENTO-REALE.md P3): after the split-step landing the body sinks into
 * a loaded stance (knees bent to ~80-95 deg, hips 15-20 cm down, deeper for an urgent ball) and the feet stay
 * planted while the player waits for the ball (at most LOAD.hold). When the move starts the opposite leg pushes:
 * the hips come back up over LOAD.push and the first step is longer. It is all in the legs: the sim is not delayed.
 */
export const LOAD = {
  time: 0.10, // s: the hips sink from the touchdown to the loaded stance
  drop: 0.15, // m: hip sink of the loaded stance for the least urgent ball (on top of the stride reach of the wide stance)
  dropK: 0.04, // m: extra sink at full urgency
  hold: 1.5, // s: the loaded stance is held while waiting for the ball, then it relaxes
  push: 0.18, // s: the hips come back up and the first step stays long over this time
  lead: 0.20, // m: extra lead of the first (long) step at full push
};

/** Share of LOAD.lead added to the cross-over first step after the split-step landing (at a calm ball). */
const CROSS_LEAD = 0.35;

/** Urgency of the next move from the ball distance (m): 0 = ball close (short move), 1 = ball 5.3 m or more away. */
export const urgencyOf = (dist: number): number => Math.min(1, Math.max(0, (dist - 0.8) / 4.5));

/**
 * Two-bone leg IK: ankle target relative to the hip joint (leg frame, before the torso rotation) -> LegPose.
 * Same convention as dirLeg() in human.ts: x forward, y up, z right; knee bends forward.
 */
export function solveLeg(dx: number, dy: number, dz: number): LegPose {
  const L = LEG.thigh + LEG.shin;
  const dist = Math.hypot(dx, dy, dz);
  const r = Math.min(Math.max(dist, Math.abs(LEG.thigh - LEG.shin) + 0.02), L * 0.995);
  const k = dist > 1e-9 ? r / dist : 0;
  const x = dx * k;
  const y = dy * k;
  const z = dz * k;
  const rho = Math.hypot(y, z); // in-plane distance from the hip line
  const alpha = Math.acos(Math.min(1, Math.max(-1, (LEG.thigh * LEG.thigh + r * r - LEG.shin * LEG.shin) / (2 * LEG.thigh * r))));
  const inner = Math.acos(Math.min(1, Math.max(-1, (LEG.thigh * LEG.thigh + LEG.shin * LEG.shin - r * r) / (2 * LEG.thigh * LEG.shin))));
  return {
    hip: Math.atan2(x, rho) + alpha,
    roll: Math.atan2(-z, -y),
    knee: Math.PI - inner,
  };
}

/** Ankle targets in the feet frame (relative to the root on the floor), the hip height (m) and the surface slip. */
export type StrideInput = {
  t: number;
  x: number; z: number; // body position in world court coordinates (+x toward the far court)
  vx: number; vz: number; // body velocity in world court coordinates (m/s)
  yaw?: number; // body turn toward its right (+z), rad: the planted feet stay in the world
  grass?: boolean; // F9: on grass: small steps, low stance
  surface?: SurfaceName; // surface grip for the slip (FOOT_SLIP); default hard
  hop?: number; // s left in the split-step hop (feet in the air)
  land?: number; // s left in the wide landing after the hop
  urg?: number; // 0..1 urgency of the next move (depth of the loaded stance after the landing): see urgencyOf()
  calm?: boolean; // mood or other non-play moment: let the loaded stance relax
};
/** Surface slip of this frame: metres dragged, world position of the dragging foot, unit drag direction. */
export type StrideSlip = { m: number; x: number; z: number; ux: number; uz: number };
export type StrideFeet = {
  r: Vec3; l: Vec3; hipY: number; slip?: StrideSlip | null;
  settled: boolean; // feet on the floor at home, no step, hop or landing in progress
  phase: number; // G7: step cycle 0..1 (right foot forward at 0, left foot forward half a cycle later): arms swing with it
  armPhase?: number; // G7: continuous phase for the arm swing (holds through hop and landing, never jumps on a step reset)
};
/** Complete driver state, for the replay to restart from the state shown live at the replay window start. */
export type StrideSnapshot = {
  wx: [number, number]; wz: [number, number]; st: [number, number]; sd: [number, number]; sx: [number, number]; sz: [number, number]; carry: [number, number];
  phase: number; prevT: number; prevX: number; prevZ: number; prevVx: number; prevVz: number; hasVel: boolean;
  started: boolean; resting: boolean; lastStart: number; afterSplit: boolean; loadUrg: number; loadMax: number; loadDrop: number;
  holdT: number; pushing: number; crossFoot: number; wasLand: boolean; riseHold: boolean; hipY: number; armPhase: number; armSync: boolean;
};
export type StrideDriver = { update(r: StrideInput): StrideFeet; snapshot(): StrideSnapshot; restore(s: StrideSnapshot): void };

const ease = (u: number): number => u * u * (3 - 2 * u);
const mod1 = (v: number): number => v - Math.floor(v);

export function createStrideDriver(): StrideDriver {
  // feet in world coordinates: 0 = left (side -1), 1 = right (side +1)
  const wx = [0, 0];
  const wz = [0, 0];
  // adjusting steps to home when slow: progress 0..1 (0 = none) and start position in the world
  const st = [0, 0];
  const sd = [STRIDE.homeTime, STRIDE.homeTime]; // duration of the step in progress (longer for a long pivot step)
  const sx = [0, 0];
  const sz = [0, 0];
  const carry = [0, 0]; // m: ankle lift carried into an adjusting step that starts in the air (a swing foot landing at the stop)
  let phase = 0; // right foot: stance at 0..stance, swing after; left foot is half a cycle later
  let prevT = -1;
  let prevX = 0;
  let prevZ = 0;
  let prevVx = 0;
  let prevVz = 0;
  let hasVel = false;
  let started = false;
  let resting = true;
  let lastStart = 1; // right foot steps first when moving forward/back from rest
  let afterSplit = false; // the split-step landing just happened: the first step comes from the opposite leg
  let loadUrg = 0; // urgency of the incoming ball at the landing (0..1): depth of the loaded stance
  let loadMax = 0; // m: hip sink of the loaded stance
  let loadDrop = 0; // m: hip sink now
  let holdT = 0; // s: time spent in the loaded stance (0 = no loaded stance)
  let pushing = 0; // s left of the push-off after the loaded stance (hips rise, first step long)
  let crossFoot = -1; // foot (0 left, 1 right) of the cross-over first step after the split-step landing, -1 = none
  let wasLand = false;
  let riseHold = false; // finishing the landing rise: keep smoothing until the hips catch the normal pose
  let hipY = BODY.hipY - RUN_ARMS.standDrop;
  let armPhase = 0; // G7: arm swing phase, continuous through hop, landing and step restarts
  let armSync = true; // first start after a reset: align the arm phase with the step cycle

  return {
    update(r) {
      const dtRaw = prevT >= 0 ? r.t - prevT : 0;
      // A repeated timestamp (slow-motion frames with no sim step: dt = 0) is just a redraw; a long frame (hitch,
      // slow device) advances the landing and the steps by at most 0.1 s: neither may teleport the feet home.
      // Only a time rewind, the first frame or a real jump on the court resets the stance.
      const jump = !started || dtRaw < 0 || Math.hypot(r.x - prevX, r.z - prevZ) > 0.8;
      const dt = Math.min(Math.max(dtRaw, 0), 0.1);
      const yaw = r.yaw ?? 0;
      const c = Math.cos(yaw); // body forward in the world
      const s = Math.sin(yaw); // body right in the world
      const W = STRIDE.width * (r.grass ? 0.8 : 1); // F9: smaller steps on grass
      // home of foot i beside the body in the world: it turns with the body, so a turn calls the feet round it
      const home = (i: number, extra = 0): [number, number] => {
        const off = (i === 1 ? 1 : -1) * (W + extra);
        return [r.x - s * off, r.z + c * off];
      };
      if (jump) {
        // first frame, new point or replay jump: feet under the body, wide ready stance
        for (let i = 0; i < 2; i++) {
          const h = home(i);
          wx[i] = h[0];
          wz[i] = h[1];
        }
        st[0] = st[1] = 0;
        carry[0] = carry[1] = 0;
        started = true;
        resting = true;
        lastStart = 1;
        afterSplit = false;
        loadDrop = 0;
        pushing = 0;
        holdT = 0;
        loadMax = 0;
        wasLand = false; // a hitch during the wide landing must not wipe the wide stance
        riseHold = false;
        armPhase = 0;
        armSync = true;
      }
      // split step: in the hop (hop > 0) both feet are in the air and swing out wide with the body; on touchdown
      // (land > 0) the feet are planted wide apart and stay there. The adjusting steps below (real steps, one foot
      // at a time) bring them back home after the landing.
      const hopT = r.hop ?? 0;
      const landNow = (r.land ?? 0) > 0;
      if (hopT > 0) {
        // near the floor the feet stop swinging out with the body (a fast turn must not sweep them along the floor)
        if (hopT > HOP_TIME * STRIDE.hopHold) {
          // the spread is complete before the hold: the feet reach the full wide stance while still in the air
          const spread = HOP_WIDE * ease(Math.min(1, (1 - hopT / HOP_TIME) / (1 - STRIDE.hopHold)));
          for (let i = 0; i < 2; i++) {
            const h = home(i, spread);
            wx[i] = h[0];
            wz[i] = h[1];
          }
        } else if (!jump) {
          // still travel with the body, but hold the foot orientation (no turn sweep near the floor)
          const mx = r.x - prevX, mz = r.z - prevZ;
          for (let i = 0; i < 2; i++) { wx[i]! += mx; wz[i]! += mz; }
        }
        st[0] = st[1] = 0;
        carry[0] = carry[1] = 0;
        resting = true;
        holdT = 0;
      } else if (landNow && !wasLand) {
        // the feet from the hop are already wide: keep their world spot (a turn in the air must not slide them)
        const full = home(0, HOP_WIDE);
        const other = home(1, HOP_WIDE);
        const gapNow = Math.hypot(wx[0]! - wx[1]!, wz[0]! - wz[1]!);
        if (gapNow < STRIDE.hopWide * Math.hypot(full[0] - other[0], full[1] - other[1])) {
          for (let i = 0; i < 2; i++) {
            const h = home(i, HOP_WIDE);
            wx[i] = h[0];
            wz[i] = h[1];
          }
        }
        st[0] = st[1] = 0;
        carry[0] = carry[1] = 0;
        resting = true;
        afterSplit = true; // first step after the split-step landing: opposite leg (MOVIMENTO-REALE.md 2.1)
        loadUrg = Math.min(1, Math.max(0, r.urg ?? 0.5));
        loadMax = LOAD.drop + LOAD.dropK * loadUrg;
        holdT = LOAD.time * 0.5; // the hips have already given way at the touchdown
        pushing = 0;
        riseHold = true;
      }
      wasLand = landNow;
      // body acceleration this frame: drives the surface slip of the planted feet
      let ax = 0;
      let az = 0;
      if (!jump && dt > 0 && hasVel) {
        ax = (r.vx - prevVx) / dt;
        az = (r.vz - prevVz) / dt;
      }
      const pvx = prevVx; // previous frame's velocity: the stop transition lands a swinging foot where that frame showed it
      const pvz = prevVz;
      prevVx = r.vx;
      prevVz = r.vz;
      hasVel = true;
      prevT = r.t;
      prevX = r.x;
      prevZ = r.z;

      const speed = Math.hypot(r.vx, r.vz);
      const dirx = speed > 1e-6 ? r.vx / speed : 0;
      const dirz = speed > 1e-6 ? r.vz / speed : 0;
      const small = r.grass ? 0.8 : 1; // F9: smaller steps on grass
      // M3 loaded stance and push: the hips sink while the feet stay planted, then come back up with the first step
      if (pushing > 0) {
        pushing = Math.max(0, pushing - dt);
        loadDrop = pushing > 0 ? loadMax * (1 - ease(1 - pushing / LOAD.push)) : 0;
      } else if (holdT > 0) {
        if (r.calm) holdT = Math.max(holdT, LOAD.hold); // the mood lets the loaded stance go smoothly
        holdT += dt;
        const relax = holdT <= LOAD.hold ? 1 : Math.max(0, 1 - (holdT - LOAD.hold) / LOAD.push);
        loadDrop = loadMax * ease(Math.min(1, holdT / LOAD.time)) * relax;
        if (relax <= 0) {
          holdT = 0;
          loadDrop = 0;
        }
      } else {
        loadDrop = 0;
      }
      // the first step after the loaded stance is longer (scaled with the urgency), fading over the push
      const boost = pushing > 0 ? LOAD.lead * (0.5 + 0.5 * loadUrg) * (pushing / LOAD.push) : 0;
      // the cross-over first step after the split step has its own extra lead (held for the whole step: the
      // urgency of the ball makes it longer, up to 7 cm)
      const crossLead = LOAD.lead * CROSS_LEAD * (0.5 + 0.5 * loadUrg);
      // M4 side shuffle (MOVIMENTO-REALE.md 2.3): sideways, the lead and the travel while the foot is planted lie
      // on the body's side axis: they are capped to the room left beside the centre line, so a foot never reaches
      // the other side of the body (edge: the nearest a foot comes to the centre line). A capped step gets a
      // longer cycle (at most cadence cycles/s) instead of a flutter: short quick side steps, feet on their side.
      // gait of the move at speed sp (m/s) heading (dx, dz) in the body frame (the legs are drawn in the body frame:
      // +z is the body's right): lead, cycle length, stance share, side-shuffle room, lift, and the share of the
      // swing after which the foot waits on its landing spot (fixed in the world): as early as possible, but the
      // overshoot beyond the landing offset stays at most 7 cm so the leg can always reach it (sideways the foot
      // reaches its spot only at the touchdown: no early arrival over the centre line)
      const gait = (sp: number, dx: number, dz: number) => {
        const cross = Math.abs(-dx * s + dz * c); // 0 = along the facing, 1 = pure sideways
        const room = cross > 0.05 ? Math.max(0.02, (W - STRIDE.edge) / cross) : Infinity;
        const lead = Math.min(STRIDE.maxLead, STRIDE.lead + STRIDE.leadK * sp) * small;
        const trail = Math.min(STRIDE.maxTrail, STRIDE.trail + STRIDE.trailK * sp) * small;
        const stanceRaw = Math.max(STRIDE.minStance, STRIDE.stance - STRIDE.stanceK * sp);
        const step = Math.min(lead + trail, Math.min(lead + boost, room) + room, 2 * room);
        const len = Math.max(step / stanceRaw, sp / STRIDE.cadence, 0.2); // metres per full cycle (two steps)
        const st = step / len;
        return {
          lead, len, st, room, lift: STRIDE.lift + (STRIDE.liftK * Math.min(sp, 6.5)) / 6.5,
          ahead: cross > 0.5 ? 1 : Math.max(0.8, 1 - 0.07 / Math.max(0.1, (1 - st) * len)),
        };
      };
      const g0 = gait(speed, dirx, dirz);
      const lead = g0.lead, strideLen = g0.len, stance = g0.st, room = g0.room;
      // world ankle target of foot i while it swings at local phase q, for the gait g of a move at velocity (vx, vz),
      // speed sp: the foot reaches its landing spot — relative to the body at the landing time, ahead along the
      // movement and on its own side (the cross-over first step after the split step is the one exception: it
      // lands across the centre) — before the end of the swing (g.ahead) and then waits for the body to pass over
      // it, so it touches down with no horizontal speed (no skid on landing); it clears the floor at once, carries
      // and comes down over the last tenth of the swing
      const swing = (i: number, q: number, g: ReturnType<typeof gait>, vx: number, vz: number, sp: number): { fx: number; fz: number; fy: number } => {
        const side = i === 1 ? 1 : -1;
        const sw = (q - g.st) / (1 - g.st);
        const tRem = ((1 - q) * g.len) / sp;
        const L = i === crossFoot ? g.lead + crossLead : Math.min(g.lead + boost, g.room);
        const ex = ease(Math.min(1, sw / g.ahead));
        return {
          fx: wx[i]! + (r.x + vx * tRem + (vx / sp) * L - s * side * W - wx[i]!) * ex,
          fz: wz[i]! + (r.z + vz * tRem + (vz / sp) * L + c * side * W - wz[i]!) * ex,
          fy: g.lift * ease(Math.min(1, sw / 0.1)) * Math.min(1, (1 - sw) / 0.1),
        };
      };
      const slow = speed < STRIDE.minSpeed;

      if (slow) {
        // slow or stopped: feet stay where they are; one at a time, a foot too far from home takes a small step
        if (!resting) {
          // Coming from a move: a foot still in the air (in its swing) lands with its own step. It starts from the
          // point the last moving frame showed (the phase does not advance on the stop frame, so the same swing at
          // the previous speed gives that point: never a snap back to the spot it was planted on), carries the
          // height it had, and the adjusting step takes it home from there.
          const psp = Math.hypot(pvx, pvz);
          const gp = psp > 1e-6 ? gait(psp, pvx / psp, pvz / psp) : null;
          for (let i = 0; i < 2; i++) {
            st[i] = 0;
            carry[i] = 0;
            const q = mod1(phase + (i === 0 ? 0.5 : 0));
            if (!gp || q < gp.st) continue; // planted foot (or no move before): stays put
            const p = swing(i, q, gp, pvx, pvz, psp);
            const h = home(i);
            sx[i] = p.fx;
            sz[i] = p.fz;
            sd[i] = STRIDE.homeTime + 0.25 * Math.hypot(p.fx - h[0], p.fz - h[1]); // same law as an adjusting step
            st[i] = 1e-6;
            carry[i] = p.fy; // the height the foot had in the air
          }
          resting = true;
        }
        for (let i = 0; i < 2; i++) {
          if (st[i]! > 0) {
            st[i] = Math.min(1, st[i]! + dt / sd[i]!);
            const u = ease(st[i]!);
            const h = home(i);
            wx[i] = sx[i]! + (h[0] - sx[i]!) * u;
            wz[i] = sz[i]! + (h[1] - sz[i]!) * u;
            if (st[i]! >= 1) {
              st[i] = 0;
              carry[i] = 0;
            }
          }
        }
        // the wide landing holds while the landing timer runs; only real steps then bring the feet home
        if (st[0]! === 0 && st[1]! === 0 && !landNow && hopT <= 0) {
          const off = [0, 1].map((i) => {
            const h = home(i);
            return Math.hypot(wx[i]! - h[0], wz[i]! - h[1]);
          });
          const far = off[0]! > STRIDE.home || off[1]! > STRIDE.home ? (off[0]! >= off[1]! ? 0 : 1) : -1;
          if (far >= 0) {
            st[far] = 1e-6;
            sd[far] = STRIDE.homeTime + 0.25 * off[far]!; // a longer pivot step takes longer (no skating)
            sx[far] = wx[far]!;
            sz[far] = wz[far]!;
          }
        }
      } else {
        if (resting) {
          // start of a movement: after a split-step landing the first step is from the leg opposite to the lateral
          // direction (cross-over step: running right the left leg goes first); otherwise the lead leg leads.
          resting = false;
          st[0] = st[1] = 0;
          carry[0] = carry[1] = 0;
          if (afterSplit) {
            // M3 push-off: the first step is long; from the loaded stance the hips come back up
            pushing = LOAD.push;
            if (holdT > 0) loadDrop = loadMax;
            holdT = 0;
          }
          if (Math.abs(dirz) > 0.3) lastStart = (dirz > 0) !== afterSplit ? 1 : 0;
          // after the split step the first step is a cross-over step (the opposite leg lands ahead toward the
          // travel side: MOVIMENTO-REALE.md 2.1): it is the one step that is not capped to its own side
          if (afterSplit) crossFoot = lastStart;
          afterSplit = false;
          // the lead foot starts its swing from where it is planted (no jump on the first frame): it lands
          // first, the other foot lifts right after it lands. Only a run that starts at once at high speed (the
          // two feet a half cycle apart would put the other foot ahead of the lead: stance < 0.5) keeps the old
          // lead-start so the lead foot still lands first.
          const startQ = stance >= 0.5 ? stance : stance + 0.45 * (1 - stance);
          phase = mod1((lastStart === 1 ? 0 : 0.5) + startQ);
          // The step cycle restarts from startQ also at a hop, a landing or a new move; the arm phase follows the
          // step cycle on the first start only, then it keeps going on its own so the arms never jump.
          if (armSync) { armPhase = phase; armSync = false; }
        } else {
          const dphi = (speed * dt) / strideLen;
          const old = phase;
          const next = phase + dphi;
          for (let i = 0; i < 2; i++) {
            const shift = i === 0 ? 0.5 : 0;
            const qOld = mod1(old + shift);
            const qNew = mod1(next + shift);
            // the foot plants again when its local phase wraps to 0 inside this frame
            if (qNew < qOld || qOld === 0) {
              const side = i === 1 ? 1 : -1;
              // the plant happens where the body was at the exact crossing (inside the frame), the same point
              // the swing was aiming at, so the foot does not jump forward on landing
              const frac = dphi > 1e-9 ? qNew / dphi : 0;
              const cx = r.x - r.vx * dt * frac;
              const cz = r.z - r.vz * dt * frac;
              // ahead along the movement, and always on the foot's own side of the turned body (z = right):
              // feet never cross, forward, backward or sideways
              // the cross-over first step after the split step lands ahead toward the travel side (uncapped)
              const L = i === crossFoot ? lead + crossLead : Math.min(lead + boost, room);
              if (i === crossFoot) crossFoot = -1;
              const px = cx + dirx * L - s * side * W;
              const pz = cz + dirz * L + c * side * W;
              wx[i] = px;
              wz[i] = pz;
            }
          }
          phase = mod1(next);
          armPhase = mod1(armPhase + dphi);
        }
      }

      // surface slip: a planted foot drags along when the body accelerates harder than the surface holds
      // (clay most, hard and indoor hardly); the split-step hop keeps both feet in the air
      const prof = FOOT_SLIP[r.surface ?? 'hard'];
      const amag = Math.hypot(ax, az);
      const drag = Math.min(0.03, Math.max(0, amag - prof.grip) * prof.drag * dt);
      let slip: StrideSlip | null = null;
      if (drag > 1e-6 && !((r.hop ?? 0) > 0)) {
        const ux = ax / amag;
        const uz = az / amag;
        for (let i = 0; i < 2; i++) {
          const planted = slow ? st[i]! === 0 : mod1(phase + (i === 0 ? 0.5 : 0)) < stance;
          if (!planted) continue;
          wx[i] = wx[i]! + ux * drag;
          wz[i] = wz[i]! + uz * drag;
          slip = { m: drag, x: wx[i]!, z: wz[i]!, ux, uz };
        }
      }

      // ankle targets: planted feet at their world spot, swinging feet on the way to the predicted landing spot;
      // returned in the body frame (relative to the root on the floor), as the legs are drawn
      const at = [0, 1].map((i): Vec3 => {
        const shift = i === 0 ? 0.5 : 0;
        const q = mod1(phase + shift);
        let fx = wx[i]!;
        let fz = wz[i]!;
        let fy = 0;
        if (!resting && !slow) {
          if (q >= stance) ({ fx, fz, fy } = swing(i, q, g0, r.vx, r.vz, speed));
        } else if (st[i]! > 0) {
          // the foot leaves the floor at once and lands cleanly (no scuff at the two ends of the step); a step that
          // started in the air (swing foot landing at the stop) first comes down from the height it had
          const su = Math.min(1, st[i]!);
          fy = Math.max(STRIDE.homeLift * ease(Math.min(1, su * 8, (1 - su) * 8)), carry[i]! * (1 - su));
        }
        // world -> body frame (the root is at the body position, turned by yaw)
        const dx = fx - r.x;
        const dz = fz - r.z;
        return { x: dx * c + dz * s, y: ANKLE_FLOOR + fy, z: -dx * s + dz * c };
      });

      // body height: the hips stay as high as both legs can reach (natural dip when a foot is far away)
      const L = (LEG.thigh + LEG.shin) * STRIDE.reach;
      const maxHip = BODY.hipY - RUN_ARMS.standDrop, minHip = BODY.hipY - 0.3;
      const reachHip = (): number => {
        let h = maxHip;
        at.forEach((a, i) => {
          const d = Math.min(L - 0.02, Math.hypot(a.x, a.z - (i === 1 ? 1 : -1) * LEG.hipZ));
          h = Math.min(h, a.y + Math.sqrt(Math.max(0.0004, L * L - d * d)));
        });
        return h;
      };
      // (in the hop the feet are held by the legs: the wide spread does not pull the hips down)
      let target = hopT > 0 ? maxHip : reachHip();
      target = Math.max(target - (r.grass ? 0.06 : 0) - loadDrop, minHip);
      if (hopT > 0) {
        // Split-step descent: during the second half of the hop the hips already sink toward the wide landing
        // (leg reach of the spread feet plus the load sink here) so touchdown is not a one-frame drop.
        const u = 1 - hopT / HOP_TIME;
        const w = ease(Math.min(1, Math.max(0, (u - 0.5) / 0.45)));
        if (w > 0) {
          const reach = reachHip();
          const load = LOAD.drop + LOAD.dropK * Math.min(1, Math.max(0, r.urg ?? 0.5));
          const touchLoad = speed >= STRIDE.minSpeed ? load : load * ease(Math.min(1, (LOAD.time * 0.5 + dt) / LOAD.time));
          const land = Math.max(reach - (r.grass ? 0.06 : 0) - touchLoad, minHip);
          target += (land - target) * w;
        }
      }
      // soften the split-step landing: the hips drop at most STRIDE.sinkRate m/s and rise at most STRIDE.riseRate
      // m/s; outside the hop and landing (pivot steps, running) the hips follow the legs at once. The rise stays
      // smoothed after the landing timer until the hips catch the normal running height (no bounce).
      const soft = hopT > 0 || landNow || riseHold;
      if (!soft || jump) hipY = target;
      else {
        const diff = target - hipY;
        const step = (diff > 0 ? STRIDE.riseRate : STRIDE.sinkRate) * dt;
        if (Math.abs(diff) <= step) hipY = target;
        else hipY += Math.sign(diff) * step;
      }
      if (riseHold && hopT <= 0 && !landNow && Math.abs(target - hipY) < 1e-9) riseHold = false;
      // settled: standing still, feet on the floor at home and no step running (so a mocap stance can take over)
      let settled = false;
      if (slow && hopT <= 0 && !landNow && st[0]! === 0 && st[1]! === 0) {
        settled = [0, 1].every((i) => {
          const h = home(i);
          return Math.hypot(wx[i]! - h[0], wz[i]! - h[1]) <= STRIDE.home;
        });
      }
      return { r: at[1]!, l: at[0]!, hipY, slip, settled, phase, armPhase };
    },
    snapshot(): StrideSnapshot {
      return {
        wx: [wx[0]!, wx[1]!], wz: [wz[0]!, wz[1]!], st: [st[0]!, st[1]!], sd: [sd[0]!, sd[1]!], sx: [sx[0]!, sx[1]!], sz: [sz[0]!, sz[1]!], carry: [carry[0]!, carry[1]!],
        phase, prevT, prevX, prevZ, prevVx, prevVz, hasVel, started, resting, lastStart, afterSplit,
        loadUrg, loadMax, loadDrop, holdT, pushing, crossFoot, wasLand, riseHold, hipY, armPhase, armSync,
      };
    },
    restore(s: StrideSnapshot): void {
      for (let i = 0; i < 2; i++) {
        wx[i] = s.wx[i]!; wz[i] = s.wz[i]!; st[i] = s.st[i]!; sd[i] = s.sd[i]!; sx[i] = s.sx[i]!; sz[i] = s.sz[i]!; carry[i] = s.carry[i]!;
      }
      phase = s.phase; prevT = s.prevT; prevX = s.prevX; prevZ = s.prevZ; prevVx = s.prevVx; prevVz = s.prevVz; hasVel = s.hasVel;
      started = s.started; resting = s.resting; lastStart = s.lastStart; afterSplit = s.afterSplit;
      loadUrg = s.loadUrg; loadMax = s.loadMax; loadDrop = s.loadDrop; holdT = s.holdT; pushing = s.pushing;
      crossFoot = s.crossFoot; wasLand = s.wasLand; riseHold = s.riseHold; hipY = s.hipY; armPhase = s.armPhase; armSync = s.armSync;
    },
  };
}

/** Legs from stride feet: 2-bone IK with the torso rotation, and the body drop (rootY) for the pose. */
export function strideLegs(feet: { r: Vec3; l: Vec3; hipY: number }, torso: Torso, extraLift = 0): { legR: LegPose; legL: LegPose; rootY: number } {
  const rootY = feet.hipY + extraLift - BODY.hipY;
  const hy = BODY.hipY + rootY;
  const solve = (a: Vec3, side: 1 | -1): LegPose => {
    const loc = rotTorsoInv({ x: a.x, y: a.y + extraLift - hy, z: a.z }, torso.lean, torso.twist, torso.roll);
    return solveLeg(loc.x, loc.y, loc.z - side * LEG.hipZ);
  };
  return { legR: solve(feet.r, 1), legL: solve(feet.l, -1), rootY };
}

/** Legs of a procedural pose as a mocap-style leg frame (pelvis, hips, knees, ankles, toes), so the procedural
 *  stride can be put under a mocap stroke upper body with withLegs() in mocapClips.ts. Canonical frame. */
export function strideFrame(pose: { legR: LegPose; legL: LegPose; rootY: number; torsoLean: number; torsoTwist: number; torsoRoll: number }): Frame {
  const hy = BODY.hipY + pose.rootY;
  const abs = (x: number, y: number, z: number): [number, number, number] => {
    const r = rotTorso({ x, y: y - BODY.hipY, z }, pose.torsoLean, pose.torsoTwist, pose.torsoRoll);
    return [r.x, hy + r.y, r.z];
  };
  const out: Frame = { hips: [0, hy, 0] };
  for (const c of ['l', 'r'] as const) {
    const side = c === 'r' ? 1 : -1;
    const { knee, ankle } = legPoints(c === 'r' ? pose.legR : pose.legL, side);
    out[`${c}Hip`] = abs(0, BODY.hipY, side * LEG.hipZ);
    out[`${c}Knee`] = abs(knee.x, knee.y, knee.z);
    out[`${c}Ankle`] = abs(ankle.x, ankle.y, ankle.z);
    // the sole stays flat in the procedural pose: the foot keeps its rest direction (toe 16 degrees down)
    out[`${c}Toe`] = [out[`${c}Ankle`]![0] + 0.163, out[`${c}Ankle`]![1] - 0.047, out[`${c}Ankle`]![2]];
  }
  return out;
}
