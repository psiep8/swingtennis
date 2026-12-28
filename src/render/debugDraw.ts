// Drawings of the debug overlay (MOVIMENTO-REALE.md, P6): skeleton on the characters, court map with footprints and
// the readout panel. The swing peak graph is in debugGraph.ts; shared colours and helpers in debugTheme.ts.
import * as THREE from 'three';
import type { DebugFrame } from './debugView.ts';
import { drawGraph } from './debugGraph.ts';
import {
  FONT, HALF_L as HL, HALF_W as HW, MAP_FL as FL, MAP_FW as FW, PHASE_IT, SERVICE as SL, SIDE_COLOR, SINGLES as SW, TOP_Y,
  num, panel, type Rig, type SideView,
} from './debugTheme.ts';

const LINKS: [number, number][] = [[0, 1], [1, 2], [2, 3], [2, 4], [4, 5], [5, 6], [2, 7], [7, 8], [8, 9],
  [0, 10], [10, 11], [11, 12], [0, 13], [13, 14], [14, 15], [4, 7], [10, 13]];
const KEEP_PLANTS = 24; // plants drawn on the map for each player
const RACKET_TIP = 0.605; // socket -> racket tip (m): butt 0.08 below the grip, racket 0.685 long
const STATS_W = 352, STATS_H = 104;

function drawSkeleton(ctx: CanvasRenderingContext2D, f: DebugFrame, rig: Rig, color: string): void {
  const A = new THREE.Vector3();
  const scr = (o: THREE.Object3D): [number, number, boolean] => {
    o.getWorldPosition(A);
    A.project(f.camera);
    return [(A.x * 0.5 + 0.5) * f.w, (-A.y * 0.5 + 0.5) * f.h, A.z > -1 && A.z < 1];
  };
  const b = rig.bones;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  for (const [a, c] of LINKS) {
    const oa = b[a], oc = b[c];
    if (!oa || !oc) continue;
    const [x1, y1, ok1] = scr(oa);
    const [x2, y2, ok2] = scr(oc);
    if (!ok1 || !ok2) continue;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.fillStyle = color;
  for (const o of b) {
    if (!o) continue;
    const [x, y, ok] = scr(o);
    if (!ok) continue;
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Racket: shaft and tip in white, so the racket head speed is easy to follow.
  const hand = b[9], racket = rig.racket;
  if (hand && racket) {
    const [x1, y1, ok1] = scr(hand);
    racket.localToWorld(A.set(0, RACKET_TIP, 0));
    A.project(f.camera);
    const x2 = (A.x * 0.5 + 0.5) * f.w, y2 = (-A.y * 0.5 + 0.5) * f.h, ok2 = A.z > -1 && A.z < 1;
    if (ok1 && ok2) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x2, y2, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Top-down court map: step prints (filled), drag prints (small dots, low foot sliding), players and ball. */
function drawMap(ctx: CanvasRenderingContext2D, f: DebugFrame, sides: SideView[], px: number, py: number, S: number): void {
  const MW = FW * 2 * S, MH = FL * 2 * S, x0 = px + 8, y0 = py + 24;
  panel(ctx, px, py, MW + 16, MH + 30);
  const X = (z: number): number => x0 + (z + FW) * S;
  const Y = (x: number): number => y0 + (FL - x) * S;
  const seg = (ax: number, ay: number, bx: number, by: number): void => {
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
  };
  ctx.fillStyle = 'rgba(44, 92, 66, 0.45)';
  ctx.fillRect(X(-HW), Y(HL), HW * 2 * S, HL * 2 * S);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1;
  ctx.strokeRect(X(-HW), Y(HL), HW * 2 * S, HL * 2 * S);
  for (const z of [-SW, SW]) seg(X(z), Y(HL), X(z), Y(-HL));
  for (const x of [-SL, SL]) seg(X(-HW), Y(x), X(HW), Y(x));
  seg(X(0), Y(SL), X(0), Y(-SL));
  ctx.strokeStyle = '#e8e8e8';
  ctx.lineWidth = 2;
  seg(X(-HW - 0.5), Y(0), X(HW + 0.5), Y(0));
  ctx.font = FONT;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#cfe3ff';
  ctx.fillText('MAPPA · impronte', px + 8, py + 15);
  ctx.textAlign = 'right';
  ctx.fillStyle = SIDE_COLOR[1]!;
  ctx.fillText('AVV', px + MW + 8, py + 15);
  ctx.fillStyle = SIDE_COLOR[0]!;
  ctx.fillText('TU ', px + MW - 12, py + 15);
  ctx.textAlign = 'left';
  for (let i = 0; i < 2; i++) {
    const s = sides[i]!;
    const plants = s.tracker.plants.slice(-KEEP_PLANTS);
    // Thin line through the last step prints: each segment is one step, two segments are one stride.
    ctx.strokeStyle = i === 0 ? 'rgba(89,212,255,0.35)' : 'rgba(255,176,86,0.35)';
    ctx.lineWidth = 1;
    let started = false;
    for (const p of plants) {
      if (p.kind !== 'step') continue;
      if (!started) { ctx.moveTo(X(p.z), Y(p.x)); started = true; } else ctx.lineTo(X(p.z), Y(p.x));
    }
    ctx.stroke();
    for (const p of plants) {
      const cx = X(p.z), cy = Y(p.x);
      if (p.kind === 'drag') {
        ctx.fillStyle = i === 0 ? 'rgba(89,212,255,0.4)' : 'rgba(255,176,86,0.4)';
        ctx.beginPath();
        ctx.arc(cx, cy, 1.6, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      // Step print: left foot lighter, right foot full colour.
      ctx.fillStyle = i === 0 ? (p.side === 0 ? '#59d4ff' : '#c4efff') : (p.side === 0 ? '#ffb056' : '#ffe0bb');
      ctx.beginPath();
      ctx.ellipse(cx, cy, 2.4, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (Math.abs(s.z) <= FW && Math.abs(s.x) <= FL) {
      ctx.fillStyle = SIDE_COLOR[i]!;
      ctx.strokeStyle = '#0a0e16';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(X(s.z), Y(s.x), 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  if (Math.abs(f.ball.z) <= FW && Math.abs(f.ball.x) <= FL) {
    ctx.fillStyle = '#ffe94d';
    ctx.beginPath();
    ctx.arc(X(f.ball.z), Y(f.ball.x), 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStats(ctx: CanvasRenderingContext2D, f: DebugFrame, sides: SideView[], px: number, py: number): void {
  panel(ctx, px, py, STATS_W, STATS_H);
  ctx.textAlign = 'left';
  ctx.font = 'bold ' + FONT;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('DIAGNOSTICA', px + 10, py + 16);
  ctx.font = FONT;
  ctx.fillStyle = f.live ? '#9fb3c8' : '#ffd166';
  ctx.fillText(f.live ? `G chiude · fase ${PHASE_IT[f.phase] ?? f.phase}` : `REPLAY ×${num(f.speed)} · G chiude`, px + 102, py + 16);
  ctx.fillStyle = '#cfe3ff';
  ctx.fillText(`palla  x ${num(f.ball.x)}  y ${num(f.ball.y)}  z ${num(f.ball.z)} m`, px + 10, py + 32);
  for (let i = 0; i < 2; i++) {
    const s = sides[i]!, steps = s.tracker.plants.filter((p) => p.kind === 'step');
    let lastStep: number | null = null, lastStride: number | null = null;
    for (let k = steps.length - 1; k >= 0 && (lastStep === null || lastStride === null); k--) {
      if (lastStep === null && steps[k]!.step !== null) lastStep = steps[k]!.step;
      if (lastStride === null && steps[k]!.stride !== null) lastStride = steps[k]!.stride;
    }
    const y = py + 50 + i * 18;
    ctx.fillStyle = SIDE_COLOR[i]!;
    ctx.fillText(i === 0 ? 'TU' : 'AVV', px + 10, y);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(
      `vel ${num(s.speed, 1)} m/s · passo ${lastStep === null ? '—' : num(lastStep)} m · falcata ${lastStride === null ? '—' : num(lastStride)} m · impronte ${steps.length}`,
      px + 36, y,
    );
  }
  ctx.fillStyle = '#7e93aa';
  ctx.font = '10px system-ui, sans-serif';
  ctx.fillText('vel = spostamento del giocatore · passo = piede opposto · falcata = stesso piede', px + 10, py + 97);
}

/** Whole overlay of one frame: skeletons, court map at the left, readout and graph to its right. */
export function drawOverlay(ctx: CanvasRenderingContext2D, f: DebugFrame, rigs: Rig[], sides: SideView[]): void {
  ctx.lineCap = 'round';
  ctx.textBaseline = 'alphabetic';
  for (let i = 0; i < 2; i++) drawSkeleton(ctx, f, rigs[i]!, SIDE_COLOR[i]!);
  const availH = Math.max(140, f.h - TOP_Y - 86); // room above the bottom bar
  const S = Math.min(13.5, availH / (2 * FL));
  drawMap(ctx, f, sides, 12, TOP_Y, S);
  const rx = 12 + FW * 2 * S + 16 + 12;
  drawStats(ctx, f, sides, rx, TOP_Y);
  drawGraph(ctx, f, sides[0]!, rx, TOP_Y + STATS_H + 10);
}
