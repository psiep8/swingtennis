// Procedural textures for the hand-built net (src/render/netMesh.ts): white stitched tape, far net-cloth veil, wood.
import * as THREE from 'three';

/** White top tape: fabric weave, two rows of stitching (dashed, the repeat is a whole number of dashes) and hem lines. */
export function tapeTexture(): THREE.CanvasTexture {
  const W = 512, H = 128;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = '#eef0ec';
  g.fillRect(0, 0, W, H);
  let s = 911;
  const rnd = (): number => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let y = 0; y < H; y += 2) {
    g.fillStyle = y % 4 ? 'rgba(255,255,255,0.06)' : 'rgba(88,92,90,0.05)';
    g.fillRect(0, y, W, 1);
  }
  for (let i = 0; i < 1500; i++) {
    g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.25)' : 'rgba(105,110,108,0.12)';
    g.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 2, 1);
  }
  // Two stitching rows: grey thread dashes with a light highlight, 16 px pitch (512 = 32 dashes).
  for (const [v, off] of [[0.27, 0], [0.73, 8]] as const) {
    const y = Math.round(v * H);
    for (let x = off; x < W; x += 16) {
      g.fillStyle = 'rgba(120,124,121,0.92)';
      g.fillRect(x, y - 1, 10, 2);
      g.fillStyle = 'rgba(255,255,255,0.8)';
      g.fillRect(x, y + 1, 10, 1);
    }
  }
  g.fillStyle = 'rgba(72,76,74,0.25)';
  g.fillRect(0, 0, W, 3);
  g.fillRect(0, H - 3, W, 3);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Far net-cloth veil: `cells` x `cells` squares per tile (5 cells = 0.285 m), thick dark cords and knots on the crossings. */
export function veilTexture(cells: number): THREE.CanvasTexture {
  const S = 160, step = S / cells, lw = S * 0.034;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const g = c.getContext('2d')!;
  g.strokeStyle = 'rgba(12,14,18,1)';
  g.fillStyle = 'rgba(12,14,18,1)';
  g.lineWidth = lw;
  const p0 = step / 2; // lines centred inside the tile so the repeat wraps without a seam
  for (let i = 0; i < cells; i++) {
    const p = p0 + i * step;
    g.beginPath(); g.moveTo(p, 0); g.lineTo(p, S); g.stroke();
    g.beginPath(); g.moveTo(0, p); g.lineTo(S, p); g.stroke();
  }
  for (let i = 0; i < cells; i++) {
    for (let j = 0; j < cells; j++) {
      g.beginPath(); g.arc(p0 + i * step, p0 + j * step, lw * 0.95, 0, Math.PI * 2); g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Varnished wood for the round posts: warm brown base with vertical wavy grain streaks and a few dark knots. */
export function woodTexture(): THREE.CanvasTexture {
  const W = 128, H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  let s = 4242;
  const rnd = (): number => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  g.fillStyle = '#8b5a34';
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 300; i++) {
    const x0 = rnd() * W, amp = 1.5 + rnd() * 4, ph = rnd() * 6.28, f = 0.008 + rnd() * 0.02;
    g.strokeStyle = rnd() < 0.62 ? `rgba(70,40,20,${(0.1 + rnd() * 0.2).toFixed(2)})` : `rgba(190,140,86,${(0.08 + rnd() * 0.16).toFixed(2)})`;
    g.lineWidth = 0.6 + rnd() * 2.2;
    g.beginPath();
    for (let y = 0; y <= H; y += 16) {
      const x = x0 + amp * Math.sin(y * f + ph);
      if (y === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
  for (let i = 0; i < 4; i++) {
    const x = 20 + rnd() * (W - 40), y = 40 + rnd() * (H - 80);
    for (let k = 3; k >= 1; k--) {
      g.strokeStyle = `rgba(62,36,18,${(0.1 + 0.08 * (4 - k)).toFixed(2)})`;
      g.lineWidth = 1.4;
      g.beginPath(); g.ellipse(x, y, 3.5 * k, 9 * k, 0, 0, Math.PI * 2); g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
