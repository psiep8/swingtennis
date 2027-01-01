// Spring cursor for the selected menu row (G9 UI-5): critically damped, settles in about 180 ms, no overshoot.
// Pure math so it can be tested without a browser; only transform is written to the DOM (60 fps friendly).
export const CURSOR_SETTLE_MS = 180;
// Critically damped step response x(t) = 1 - (1 + omega t) e^(-omega t): with omega = 40 rad/s, after 0.18 s the
// cursor is 0.6% from the target. No overshoot, like a damped spring.
export const CURSOR_OMEGA = 40;

/** Advance the cursor spring by dt seconds (semi-implicit Euler, sub-steps for stability). Returns [pos, vel]. */
export function springCursor(cur: number, target: number, vel: number, dt: number, omega = CURSOR_OMEGA): [number, number] {
  if (dt <= 0) return [cur, vel];
  const steps = Math.max(1, Math.ceil(dt * 240));
  const h = dt / steps;
  let x = cur;
  let v = vel;
  for (let i = 0; i < steps; i++) {
    const a = -omega * omega * (x - target) - 2 * omega * v;
    v += a * h;
    x += v * h;
  }
  // Snap to rest when the remaining distance is below a tenth of a pixel.
  if (Math.abs(x - target) < 0.05 && Math.abs(v) < 0.5) return [target, 0];
  return [x, v];
}

/** System "reduce motion" preference; the in-game setting body.riduci-movimento is checked by the navigation. */
export function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}
