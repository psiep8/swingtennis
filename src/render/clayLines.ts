// Worn white tape of the clay court (owner's photos 06, 07, 08): the paint is broken by play and dust, the edges
// are ragged, thin cracks cut across it and small clay ridges with crumbs are pushed up along both sides. Wear is
// erased with destination-out, so the photographed Red Sand and the painted wear below show through the tape.
import { COURT } from '../config.ts';

export type TapeLine = { x: number; z: number; w: number; d: number }; // centre and size in court metres (as photo)

/** Lines of the court, centred on their nominal ITF position (metres). */
export function clayTapeLines(): TapeLine[] {
  const half = COURT.length / 2;
  const sw = COURT.singlesWidth / 2;
  const dw = COURT.doublesWidth / 2;
  const sl = COURT.serviceLine;
  const W = COURT.lineWidth;
  const len = COURT.length + W;
  return [
    { x: -half, z: 0, w: W, d: COURT.doublesWidth + W }, // baselines
    { x: half, z: 0, w: W, d: COURT.doublesWidth + W },
    { x: 0, z: -sw, w: len, d: W }, // singles sidelines
    { x: 0, z: sw, w: len, d: W },
    { x: 0, z: -dw, w: len, d: W }, // doubles sidelines
    { x: 0, z: dw, w: len, d: W },
    { x: -sl, z: 0, w: W, d: COURT.singlesWidth + W }, // service lines
    { x: sl, z: 0, w: W, d: COURT.singlesWidth + W },
    { x: 0, z: 0, w: 2 * sl, d: W }, // centre service line
    { x: -half + COURT.centreMark / 2, z: 0, w: COURT.centreMark, d: W }, // centre marks
    { x: half - COURT.centreMark / 2, z: 0, w: COURT.centreMark, d: W },
  ];
}

/**
 * Wear the clean lines down. Call after the lines are painted: `px`/`py` map court metres to canvas pixels and
 * `m` is canvas pixels per metre. Deterministic for a given `rnd` sequence (the same seed draws the same wear).
 */
export function wearClayTape(
  g: CanvasRenderingContext2D,
  lines: TapeLine[],
  px: (x: number) => number,
  py: (z: number) => number,
  m: number,
  rnd: () => number,
): void {
  const blob = (u: number, v: number, ru: number, rv: number, rot = 0): void => {
    g.beginPath();
    g.ellipse(u, v, Math.max(0.2, ru), Math.max(0.2, rv), rot, 0, Math.PI * 2);
    g.fill();
  };
  for (const ln of lines) {
    const wpx = ln.w * m;
    const dpx = ln.d * m;
    const alongX = wpx >= dpx;
    const L = alongX ? wpx : dpx;
    const T = alongX ? dpx : wpx; // tape thickness in pixels (about 5.7)
    const half = L / 2;
    const edge = T / 2;
    const long = L > 1.2 * m; // full lines get the full wear; the small centre marks only a little
    const span = Math.max(0.1, half - 6);
    g.save();
    g.translate(px(ln.x), py(ln.z));
    if (!alongX) g.rotate(Math.PI / 2); // local +x runs along the line

    // ---- 1. Paint rubbed off: irregular worn stretches where the clay below shows through ----
    g.globalCompositeOperation = 'destination-out';
    const patches = Math.max(1, Math.round(L / (m * 0.85)));
    for (let i = 0; i < patches; i++) {
      const u = (rnd() * 2 - 1) * span;
      g.fillStyle = `rgba(0,0,0,${((long ? 0.4 : 0.2) + rnd() * 0.4).toFixed(3)})`;
      const len = Math.min(half * 0.7, (0.04 + rnd() * 0.2) * m);
      blob(u, (rnd() - 0.5) * T * 0.45, len, T * (0.3 + rnd() * 0.3), (rnd() - 0.5) * 0.25);
      for (let k = 0; k < 6; k++) {
        g.fillStyle = `rgba(0,0,0,${(0.35 + rnd() * 0.5).toFixed(3)})`;
        blob(u + (rnd() * 2 - 1) * len * 1.3, (rnd() - 0.5) * T, 0.5 + rnd() * 1.6, 0.4 + rnd() * 0.8);
      }
    }
    // Junction ends: where lines meet (baseline corners, service T) the tape is ground down the most.
    if (long) {
      for (const s of [-1, 1]) {
        g.fillStyle = `rgba(0,0,0,${(0.35 + rnd() * 0.3).toFixed(3)})`;
        blob(s * (half - 1.5), (rnd() - 0.5) * 0.6, (0.09 + rnd() * 0.1) * m, edge * (0.55 + rnd() * 0.35), (rnd() - 0.5) * 0.2);
        for (let k = 0; k < 10; k++) {
          g.fillStyle = `rgba(0,0,0,${(0.45 + rnd() * 0.5).toFixed(3)})`;
          blob(s * (half - rnd() * 0.32 * m), (rnd() - 0.5) * T, 0.6 + rnd() * 2.2, 0.5 + rnd() * 1.1, rnd() * 3);
        }
      }
    }
    // Edge nibbles along both edges (ragged tape) and small pinholes where grains sit on the paint.
    for (let u = -half; u <= half; u += 2.2) {
      for (const s of [-1, 1]) {
        if (rnd() < (long ? 0.5 : 0.28)) {
          g.fillStyle = `rgba(0,0,0,${(0.4 + rnd() * 0.55).toFixed(3)})`;
          blob(u + (rnd() - 0.5) * 2.2, s * (edge - 0.2 + rnd() * 0.7), 0.5 + rnd() * 1.5, 0.45 + rnd() * 0.75, rnd() * 3);
        }
      }
      if (long && rnd() < 0.13) {
        g.fillStyle = `rgba(0,0,0,${(0.4 + rnd() * 0.5).toFixed(3)})`;
        blob(u + (rnd() - 0.5) * 2.2, (rnd() - 0.5) * T * 0.5, 0.5 + rnd() * 1.1, 0.45 + rnd() * 0.6);
      }
    }
    // Thin cracks across the tape (drying clay).
    const cracks = long ? Math.round(6 + rnd() * 8) : 1;
    g.strokeStyle = 'rgba(0,0,0,0.85)';
    for (let i = 0; i < cracks; i++) {
      const u = (rnd() * 2 - 1) * span;
      const a = (rnd() < 0.5 ? 1 : -1) * (0.4 + rnd() * 1.1);
      const len = edge * (1.6 + rnd() * 0.9);
      g.lineWidth = 0.7 + rnd() * 0.5;
      g.beginPath();
      g.moveTo(u - Math.sin(a) * len, -Math.cos(a) * len * 0.4);
      g.lineTo(u + Math.sin(a) * len, Math.cos(a) * len * 1.1);
      g.stroke();
    }

    // ---- 2. Dust and clay pushed over the paint, ridges and crumbs along both edges ----
    g.globalCompositeOperation = 'source-over';
    for (let i = 0; i < Math.max(2, Math.round(L / (m * 0.55))); i++) {
      const u = (rnd() * 2 - 1) * span;
      g.fillStyle = `rgba(214,104,52,${(0.12 + rnd() * 0.2).toFixed(3)})`;
      blob(u, (rnd() - 0.5) * T * 0.3, (0.05 + rnd() * 0.2) * m, T * (0.28 + rnd() * 0.24), (rnd() - 0.5) * 0.16);
    }
    for (let u = -half; u <= half; u += 6) {
      if (rnd() < 0.5) {
        const s = rnd() < 0.5 ? -1 : 1;
        g.fillStyle = `rgba(250,196,150,${(0.12 + rnd() * 0.18).toFixed(3)})`;
        blob(u + rnd() * 5, s * (edge - 0.8), 1.5 + rnd() * 4, 0.5 + rnd() * 0.5);
      }
    }
    // Pushed-up clay ridges: a dark shaded groove and a pale lit crest on both sides, broken along the line.
    g.lineCap = 'round';
    for (const s of [-1, 1]) {
      for (let u = -half; u < half; u += 5 + rnd() * 9) {
        const u1 = Math.min(half, u + 4 + rnd() * 14);
        g.strokeStyle = `rgba(92,32,12,${(0.18 + rnd() * 0.16).toFixed(3)})`;
        g.lineWidth = 0.9 + rnd() * 0.7;
        g.beginPath();
        g.moveTo(u, s * (edge + 0.7 + rnd() * 0.4));
        g.lineTo(u1, s * (edge + 0.7 + rnd() * 0.4));
        g.stroke();
        g.strokeStyle = `rgba(255,200,158,${(0.2 + rnd() * 0.18).toFixed(3)})`;
        g.lineWidth = 0.8 + rnd() * 0.6;
        g.beginPath();
        g.moveTo(u + 1.5, s * (edge + 1.9 + rnd() * 0.5));
        g.lineTo(u1 - 1, s * (edge + 1.9 + rnd() * 0.5));
        g.stroke();
      }
      // Crumbs: dark and pale grains kicked out beside the tape.
      const grains = Math.round(L / 5);
      for (let i = 0; i < grains; i++) {
        const u = (rnd() * 2 - 1) * half;
        const v = s * (edge + 1.2 + rnd() * 3.4);
        const dark = rnd() < 0.55;
        g.fillStyle = dark ? `rgba(110,40,16,${(0.25 + rnd() * 0.3).toFixed(3)})` : `rgba(255,206,164,${(0.22 + rnd() * 0.3).toFixed(3)})`;
        const sz = 0.5 + rnd() * 0.9;
        g.fillRect(u, v, sz, sz * (0.6 + rnd() * 0.8));
      }
    }
    g.restore();
  }
}
