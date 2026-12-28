// Swing peak graph of the debug overlay (MOVIMENTO-REALE.md, P6): the last 1.6 s of hip and chest turn (deg/s), hand
// and racket tip speed (m/s), the impact mark, the peaks of the last swing and their time order.
import type { DebugFrame } from './debugView.ts';
import { CURVES, FONT, PEAK_IT, STROKE_IT, kmh, panel, sgn, type SideView } from './debugTheme.ts';

const WIN = 1.6; // graph window (s)
export const GRAPH_W = 352, GRAPH_H = 214;

export function drawGraph(ctx: CanvasRenderingContext2D, f: DebugFrame, s: SideView, px: number, py: number): void {
  panel(ctx, px, py, GRAPH_W, GRAPH_H);
  const t0 = f.t - WIN;
  const win = s.samples.filter((q) => q.t >= t0 && q.t <= f.t);
  let angMax = 600, linMax = 12;
  for (const q of win) {
    angMax = Math.max(angMax, q.hip, q.chest);
    linMax = Math.max(linMax, q.hand, q.racket);
  }
  angMax = Math.ceil(angMax / 200) * 200;
  linMax = Math.ceil(linMax / 2) * 2;
  const gx = px + 34, gy = py + 26, gw = GRAPH_W - 46, gh = 92;
  ctx.font = 'bold ' + FONT;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.fillText('PICCHI DEL COLPO', px + 10, py + 16);
  ctx.font = FONT;
  ctx.fillStyle = '#9fb3c8';
  ctx.textAlign = 'right';
  ctx.fillText(`${angMax} °/s · ${linMax} m/s`, px + GRAPH_W - 10, py + 16);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fillRect(gx, gy, gw, gh);
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1;
  for (let k = 0; k <= 2; k++) {
    const y = gy + (gh * k) / 2;
    ctx.beginPath();
    ctx.moveTo(gx, y);
    ctx.lineTo(gx + gw, y);
    ctx.stroke();
  }
  // Impact marks of the last hits inside the window.
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.setLineDash([3, 3]);
  for (const hit of s.hits) {
    if (hit.t < t0 || hit.t > f.t) continue;
    const x = gx + ((hit.t - t0) / WIN) * gw;
    ctx.beginPath();
    ctx.moveTo(x, gy);
    ctx.lineTo(x, gy + gh);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  for (const c of CURVES) {
    const scale = c.ang ? angMax : linMax;
    ctx.strokeStyle = c.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    let first = true;
    for (const q of win) {
      const x = gx + ((q.t - t0) / WIN) * gw, y = gy + gh - Math.min(1, q[c.key] / scale) * gh;
      if (first) { ctx.moveTo(x, y); first = false; } else ctx.lineTo(x, y);
    }
    ctx.stroke();
    // Peak of the last swing: a dot on the curve.
    if (s.peaks) {
      const pk = s.peaks.peaks[c.key], tt = s.peaks.t + pk.at;
      if (tt >= t0 && tt <= f.t) {
        ctx.fillStyle = c.color;
        ctx.beginPath();
        ctx.arc(gx + ((tt - t0) / WIN) * gw, gy + gh - Math.min(1, pk.value / scale) * gh, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // Legend: maximum of each curve in the window.
  for (let i = 0; i < CURVES.length; i++) {
    const c = CURVES[i]!, col = i % 2, row = Math.floor(i / 2);
    let m = 0;
    for (const q of win) m = Math.max(m, q[c.key]);
    const lx = px + 12 + col * 172, ly = gy + gh + 16 + row * 15;
    ctx.fillStyle = c.color;
    ctx.fillRect(lx, ly - 8, 8, 8);
    ctx.fillStyle = '#dbe6f2';
    ctx.fillText(`${c.label} max ${c.ang ? Math.round(m) + ' °/s' : kmh(m) + ' km/h'}`, lx + 13, ly);
  }
  // Last swing: peaks, times from impact and their time order (reference: pelvis, chest, hand, racket).
  const ly0 = gy + gh + 50;
  const pk = s.peaks;
  if (!pk) {
    ctx.fillStyle = '#7e93aa';
    ctx.fillText('Ultimo colpo: — (tabella 0,35 s dopo il colpo)', px + 12, ly0 + 8);
    return;
  }
  const P = pk.peaks;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`Ultimo: ${STROKE_IT[pk.stroke] ?? pk.stroke} · ordine: ${P.order.map((k) => PEAK_IT[k]).join('→')}`, px + 12, ly0 + 8);
  ctx.fillStyle = '#dbe6f2';
  ctx.fillText(`anche ${Math.round(P.hip.value)} °/s @ ${sgn(P.hip.at)} s · torace ${Math.round(P.chest.value)} °/s @ ${sgn(P.chest.at)} s`, px + 12, ly0 + 23);
  ctx.fillText(`mano ${kmh(P.hand.value)} km/h @ ${sgn(P.hand.at)} s · racchetta ${kmh(P.racket.value)} km/h @ ${sgn(P.racket.at)} s`, px + 12, ly0 + 38);
}
