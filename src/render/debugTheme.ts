// Shared pieces of the debug overlay drawings: data types, labels, colours, panel and number helpers.
import type * as THREE from 'three';
import { COURT } from '../config.ts';
import type { FootTracker, PeakName, SwingPeaks, SwingSample } from './debugMath.ts';

export type Rig = { bones: (THREE.Object3D | null)[]; racket: THREE.Object3D | null };
/** What the drawings read for one player (the state lives in debugView.ts). */
export type SideView = {
  tracker: FootTracker; samples: SwingSample[]; sample: SwingSample | null;
  hits: { t: number; stroke: string }[]; peaks: { peaks: SwingPeaks; t: number; stroke: string } | null;
  x: number; z: number; speed: number;
};

/** Bone names read from a character rig, in the order used by the skeleton links (toes last: footprint contacts). */
export const BONE_NAMES = ['Hips', 'Spine', 'neck', 'Head', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm',
  'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot', 'LeftToeBase', 'RightToeBase'];
export const SIDE_COLOR = ['#59d4ff', '#ffb056'];
export const CURVES: { key: PeakName; color: string; label: string; ang: boolean }[] = [
  { key: 'hip', color: '#ff9f43', label: 'anche', ang: true }, { key: 'chest', color: '#ffe66b', label: 'torace', ang: true },
  { key: 'hand', color: '#4dc9ff', label: 'mano', ang: false }, { key: 'racket', color: '#7bed9f', label: 'racchetta', ang: false },
];
export const PEAK_IT: Record<PeakName, string> = { hip: 'anche', chest: 'torace', hand: 'mano', racket: 'racchetta' };
export const STROKE_IT: Record<string, string> = {
  forehand: 'diritto', backhand1: 'rovescio', backhand2: 'rovescio', serve: 'servizio', smash: 'schiacciata',
  volleyFh: 'volley dritto', volleyBh: 'volley rovescio', lob: 'palloncino', drop: 'smorzata',
  forehandStretch: 'dritto in allungo', recover: 'recupero', tweener: 'colpo fra le gambe',
};
export const PHASE_IT: Record<string, string> = { dead: 'punto morto', serve: 'battuta', serveFlight: 'battuta in volo', rally: 'scambio', over: 'fine' };

export const HALF_L = COURT.length / 2, HALF_W = COURT.doublesWidth / 2, SINGLES = COURT.singlesWidth / 2, SERVICE = COURT.serviceLine;
export const MAP_FW = HALF_W + 1.4, MAP_FL = HALF_L + 1.2; // court map extent (m), with a small grass border
export const FONT = '11px system-ui, Segoe UI, sans-serif';
export const TOP_Y = 190; // panels start below the scoreboard and the serve bar

export const num = (v: number, d = 2): string => (Math.abs(v) < 0.5 * 10 ** -d ? '0' : v.toFixed(d)).replace('.', ',');
export const kmh = (v: number): string => String(Math.round(v * 3.6));
export const sgn = (v: number): string => (v >= 0 ? '+' : '−') + num(Math.abs(v));

/** Rounded dark panel behind each block of the overlay. */
export function panel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = 'rgba(7, 11, 19, 0.76)';
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x + 0.5, y + 0.5, w, h, 8);
  ctx.fill();
  ctx.stroke();
}
