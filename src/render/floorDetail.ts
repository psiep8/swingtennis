// Tappa 2 — live state map on the cement floors: REMOVED for hard and indoor (owner 28/12: "striature su hard
// dopo che uno corre, devono essere eliminate"). Running footsteps, slide scuffs and bounce marks drawn into the
// state map showed up as dark trails and streaks on the flat blue-grey cement, so the cement floors now carry only
// the painted court canvas, the white lines and the soft clear coat (court.ts). Clay and grass keep their own
// photographed GLB grounds. The functions stay as no-ops so main.ts needs no branch.
import * as THREE from 'three';
import type { SurfaceName } from '../sim/ball.ts';

export type FloorDetail = {
  /** Soft mark from a real event: a footfall ('foot') or a ball bounce ('bounce'). No-op on every surface now. */
  stamp(kind: 'foot' | 'bounce', x: number, z: number): void;
  /** Rubber scuff streak along a slide from (x0, z0) to (x1, z1). No-op on every surface now. */
  scuff(x0: number, z0: number, x1: number, z1: number): void;
  update(dt: number): void;
};

const noop: FloorDetail = { stamp() {}, scuff() {}, update() {} };

/** No live marks on the cement floors: only the paint, the lines and the soft clear coat (see file header). */
export function dressFloorDetail(court: THREE.Group, surface: SurfaceName): FloorDetail {
  void court;
  void surface;
  return noop;
}
