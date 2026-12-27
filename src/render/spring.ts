// Soft, frame-rate independent motion for the live cameras (28/12): one step of a critically damped spring.

/**
 * One step of a critically damped spring, closed form (exact at any dt): x'' + 2*omega*x' + omega^2*(x - target) = 0.
 * No overshoot; the speed starts at the current value and the arrival is soft. omega <= 0 jumps at once.
 */
export function springStep(cur: number, vel: number, target: number, omega: number, dt: number): [number, number] {
  if (!(omega > 0) || !Number.isFinite(omega)) return [target, 0];
  if (dt <= 0) return [cur, vel];
  const e0 = cur - target;
  const k = vel + omega * e0;
  const e = Math.exp(-omega * dt);
  return [target + (e0 + k * dt) * e, (vel - omega * k * dt) * e];
}
