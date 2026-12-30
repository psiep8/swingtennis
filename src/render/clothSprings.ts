// V2 (CONTINUAZIONE.md, Parte B §4, fase A): six damped springs for the cloth zones. Pure math, no three.js.
// Model local axes: +X left, +Y up, +Z forward. Displacements are metres in the horizontal plane; the shader turns
// them into mesh local units.
import { CLOTH } from '../config.ts';

export const CLOTH_SPRINGS = CLOTH.zones.length;
export type ClothStepInput = {
  dt: number; // s
  vLeft: number; // body velocity in model axes (m/s, + = left)
  vForward: number; // body velocity in model axes (m/s, + = forward)
  windLeft: number; // wind velocity in model axes (m/s)
  windForward: number;
  yawRate: number; // signed body yaw rate (rad/s, + = turning right)
  twistRate: number; // signed torso twist rate (rad/s, + = twisting right)
};
export type ClothSpringsState = {
  p: Float32Array; // 2 * CLOTH_SPRINGS, x (left) and z (forward), metres
  v: Float32Array; // 2 * CLOTH_SPRINGS, m/s
  prevVL: number;
  prevVF: number;
  ax: number; // smoothed local acceleration (left)
  az: number; // smoothed local acceleration (forward)
  wave: number; // ripple amplitude for the shader (m)
  ready: boolean;
};

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

export function createClothSprings(): ClothSpringsState {
  return {
    p: new Float32Array(CLOTH_SPRINGS * 2),
    v: new Float32Array(CLOTH_SPRINGS * 2),
    prevVL: 0, prevVF: 0, ax: 0, az: 0, wave: 0, ready: false,
  };
}

export function resetClothSprings(s: ClothSpringsState): void {
  s.p.fill(0); s.v.fill(0);
  s.prevVL = 0; s.prevVF = 0; s.ax = 0; s.az = 0; s.wave = 0; s.ready = false;
}

/** World horizontal wind (x, z) -> model local axes (left, forward) for a model yawed by root.rotation.y. */
export function windToModel(windX: number, windZ: number, modelYaw: number): { left: number; forward: number } {
  const c = Math.cos(modelYaw), s = Math.sin(modelYaw);
  return { left: windX * c - windZ * s, forward: windX * s + windZ * c };
}

/**
 * Advance all six springs by dt and return the fabric ripple amplitude (m) for this frame.
 * Each spring is driven by the relative wind (wind - body speed), the inverted local acceleration (inertia) and
 * the body/torso turn rate (the cloth lags behind the turn). Substepped and clamped: it never explodes.
 */
export function stepClothSprings(s: ClothSpringsState, inp: ClothStepInput): number {
  const dt = Number.isFinite(inp.dt) ? clamp(inp.dt, 0, 0.1) : 0;
  const relL = inp.windLeft - inp.vLeft;
  const relF = inp.windForward - inp.vForward;
  s.wave = CLOTH.waveMax * clamp(Math.hypot(relL, relF) / CLOTH.waveRefSpeed, 0, 1);
  if (!s.ready) {
    s.prevVL = inp.vLeft; s.prevVF = inp.vForward; s.ax = 0; s.az = 0; s.ready = true;
  }
  if (dt <= 0) return s.wave;

  // Local acceleration (low-passed, capped): the autopilot snap and resets must not kick the cloth.
  let rawL = (inp.vLeft - s.prevVL) / dt;
  let rawF = (inp.vForward - s.prevVF) / dt;
  s.prevVL = inp.vLeft; s.prevVF = inp.vForward;
  const rawLen = Math.hypot(rawL, rawF);
  if (rawLen > CLOTH.accelClamp) {
    const k = CLOTH.accelClamp / rawLen;
    rawL *= k; rawF *= k;
  }
  const a = 1 - Math.exp(-CLOTH.accelSmooth * dt);
  s.ax += (rawL - s.ax) * a;
  s.az += (rawF - s.az) * a;
  const turn = clamp(inp.yawRate + inp.twistRate, -CLOTH.turnClamp, CLOTH.turnClamp);

  const steps = Math.max(1, Math.ceil(dt / CLOTH.maxStep));
  const h = dt / steps;
  for (let n = 0; n < steps; n++) {
    for (let i = 0; i < CLOTH_SPRINGS; i++) {
      const z = CLOTH.zones[i]!;
      const w = 2 * Math.PI * z.freq;
      const k = w * w;
      const c = 2 * z.damping * w;
      const fx = z.wind * relL - z.accel * s.ax + z.turn * turn;
      const fz = z.wind * relF - z.accel * s.az;
      const ix = i * 2, iz = ix + 1;
      // Semi-implicit Euler: acceleration -> velocity -> position.
      let vx = s.v[ix]! + (fx - k * s.p[ix]! - c * s.v[ix]!) * h;
      let vz = s.v[iz]! + (fz - k * s.p[iz]! - c * s.v[iz]!) * h;
      const vs = Math.hypot(vx, vz);
      if (vs > CLOTH.velCap) {
        const kv = CLOTH.velCap / vs;
        vx *= kv; vz *= kv;
      }
      let px = s.p[ix]! + vx * h;
      let pz = s.p[iz]! + vz * h;
      const ps = Math.hypot(px, pz);
      if (ps > z.max) {
        const kp = z.max / ps;
        px *= kp; pz *= kp;
        // Drop the outward radial velocity so the clamp does not store energy.
        const nx = px / z.max, nz = pz / z.max;
        const out = vx * nx + vz * nz;
        if (out > 0) { vx -= nx * out; vz -= nz * out; }
      }
      s.v[ix] = vx; s.v[iz] = vz;
      s.p[ix] = px; s.p[iz] = pz;
    }
  }
  return s.wave;
}
