// Real photo-scanned people at courtside (Tappa 3 of the realism plan): the seated chair umpire on the venue's
// umpire chair. The scan is seated.glb (restore50, CC BY 4.0, see assets/CREDITS.md); the chairs come from
// public/models/umpire-chair and their native seat measurements (metres in the GLB file) live here.
import type { SurfaceName } from '../sim/ball.ts';
import { judgeSpotsFor } from './courtsideLayouts.ts';
import { tarpLine } from './tarps.ts';
import { venueFor } from './venues/index.ts';
import type { JudgeKind } from './venues/types.ts';

export const CHAIR_HEIGHT = 2.35; // m, total chair height in game (court.ts)
export const CHAIR_BACK = 0.8; // m, chair centre this far inside the tarpaulin line (court.ts)
/** Both chairs have the seat opening toward +x in their own file: yaw = PI/2 turns it toward the court centre. */
export const CHAIR_YAW = Math.PI / 2;

export type ChairKind = 'mint' | 'sf';

/** Native GLB measurements (m) of the two umpire chairs: bounding box (x0, y0, z0, x1, y1, z1), seat top, seat
 *  centre and, for the chair with a sun roof, the height of the roof underside above the ground. */
export const CHAIR_SEAT: Record<ChairKind, { box: [number, number, number, number, number, number]; top: number; x: number; z: number; roof?: number }> = {
  mint: { box: [-0.378, 0, -0.568, 0.378, 1.889, 0.568], top: 1.36, x: 0.0, z: 0.0 },
  sf: { box: [-0.684, 0, -0.639, 0.599, 2.457, 0.606], top: 1.35, x: 0.02, z: 0.0, roof: 2.35 },
};

/** Seated umpire scan: file, native bounding-box height (m), underside of the thighs (m) and hip centre behind
 *  the bounding-box centre (native m), plus the seated height and forward shift (m) chosen for each chair. */
export const UMPIRE = {
  file: 'models/people/seated.glb',
  scanHeight: 1.895,
  hipY: 0.57,
  hipBack: 0.22,
  // The mint chair is scaled 24% up (2.35 m from 1.889 m), so the figure is a little larger there; the sf chair
  // has its sun roof just above the seat, so the figure sits a touch lower and further forward.
  height: { mint: 1.46, sf: 1.32 } as Record<ChairKind, number>,
  shift: { mint: 0.03, sf: 0.07 } as Record<ChairKind, number>,
};

// ---- Line judges: real photo scans (Tappa 3, part 2) ----
export type { JudgeKind };
export const JUDGE_HEIGHT = 1.76; // m, line judges are a little shorter than the players
export const JUDGE_FILES: Record<JudgeKind, string> = {
  burgundy: 'models/people/burgundy.glb', // Hotel Staff in Burgundy
  groom: 'models/people/groom.glb', // Groom in a Grey Suit
  dennis: 'models/people/dennis.glb', // Dennis Posed 004, standing businessman
};
export type JudgeSpot = { kind: JudgeKind; file: string; x: number; z: number; yaw: number };

/** The three line judges of a venue: real scans from Style.court.judges at the three judge spots (judgeSpotsFor). */
export function judgesFor(surface: SurfaceName): JudgeSpot[] {
  const kinds = venueFor(surface).style.court.judges;
  return judgeSpotsFor(surface).map((s, i) => {
    const kind = kinds[i] ?? 'burgundy';
    return { kind, file: JUDGE_FILES[kind], x: s.x, z: s.z, yaw: s.yaw };
  });
}

export type SeatPose = { x: number; y: number; z: number; yaw: number; scale: number; seatY: number; headY: number };

/** World height (m) of the sun roof underside of a chair kind, or null when the chair has no roof. */
export function chairRoofY(kind: ChairKind): number | null {
  const c = CHAIR_SEAT[kind];
  return c.roof === undefined ? null : (c.roof * CHAIR_HEIGHT) / c.box[4];
}

/** Where the umpire chair stands (same formula as dressCourt): at the net, CHAIR_BACK inside the tarpaulin. */
export function chairZ(surface: SurfaceName): number {
  return tarpLine(surface).z - CHAIR_BACK;
}

/** World placement of the seated umpire scan: origin at the scan's feet, lifted so the underside of the thighs
 *  rests on the seat top, hips on the seat centre and the scan facing the court centre. */
export function umpirePose(kind: ChairKind, surface: SurfaceName): SeatPose {
  const c = CHAIR_SEAT[kind];
  const kc = CHAIR_HEIGHT / c.box[4]; // chair scale in game
  const cx = (c.box[0] + c.box[3]) / 2;
  const cz = (c.box[2] + c.box[5]) / 2;
  // Chair local offset of the seat from the holder origin (the holder is centred on the chair's bounding box),
  // then yaw CHAIR_YAW (+x -> -z): world x = local z, world z = -local x.
  const lx = (c.x - cx) * kc;
  const lz = (c.z - cz) * kc;
  const seatX = lz;
  const seatZ = chairZ(surface) - lx;
  const seatY = c.top * kc;
  const scale = UMPIRE.height[kind] / UMPIRE.scanHeight;
  // At yaw PI the scan's back (-z) points toward the chair backrest (+z in the world): the hips, hipBack in front
  // of the back in the file, end up hipBack * scale toward +z from the scan centre.
  const yaw = CHAIR_YAW + Math.PI / 2;
  return {
    x: seatX,
    y: seatY - UMPIRE.hipY * scale,
    z: seatZ - UMPIRE.hipBack * scale - UMPIRE.shift[kind],
    yaw,
    scale,
    seatY,
    headY: seatY + (UMPIRE.scanHeight - UMPIRE.hipY) * scale,
  };
}
