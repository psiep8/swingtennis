// 3D glazed suites between the two rings of the Palazzetto notturno (Tappa 13): real rooms 0.69 m deep behind
// the glass line — carpet floor, photo wood back wall, dark ceiling slab, dark steel frames and glass — with a
// table, a warm table lamp, two chairs and two seated guests in every bay. A cool LED ribbon runs under the
// glass line and a warm light cove under the suite ceiling. Replaces the old painted canvas strip.
import * as THREE from 'three';
import { loop } from './bowlPlan.ts';
import { ArenaGeo, type ArenaBucket } from './palaceKit.ts';
import type { VenueSpec } from './venues/types.ts';

const TREAD = 0.85;
const WALL_UP = 1.05;
/** Suite band between the rings: glass line at `offG` (0.26 m behind the lower ring back wall at 8.65), room
 *  depth 0.69 m (back wall at 9.45, just in front of the upper ring front wall at 9.50), bay width ~2.3 m. */
export const SUITE = { front: 0.26, depth: 0.69, bay: 2.3, rail: WALL_UP, top: 0.95 } as const;

/** Heights (yB bottom of the glass, yT top of the glass) and offsets (offG glass line, offB back wall). Pure numbers. */
export function suiteBand(spec: VenueSpec): { yB: number; yT: number; offG: number; offB: number } {
  const rows = spec.far.rows;
  const lowTop = spec.wall.height + (rows - 1) * spec.far.rise;
  const upY = lowTop + (spec.style.fascia ?? 1.6);
  const offG = rows * TREAD + SUITE.front;
  return { yB: lowTop + SUITE.rail - 0.02, yT: upY + SUITE.top, offG, offB: offG + SUITE.depth };
}

/** Add the 3D suites of the far end and both long sides to `geo`. */
export function addSuites(geo: ArenaGeo, spec: VenueSpec): void {
  if (!spec.style.skyboxes) return;
  const { yB, yT, offG, offB } = suiteBand(spec);
  const h = yT - yB;
  const yc = (yB + yT) / 2;
  const offM = (offG + offB) / 2;
  let k = 0; // bay counter: varies the guests' clothes
  for (const side of ['far', 'left', 'right'] as const) {
    for (const e of loop('horseshoe', offG).filter((q) => q.side === side)) {
      // Point at `off` from the front wall line and `s` metres along the edge from its centre.
      const P = (off: number, s = 0): [number, number] => {
        const u = 0.5 + s / e.len;
        const bx = e.ax + (e.bx - e.ax) * u;
        const bz = e.az + (e.bz - e.az) * u;
        return [bx + e.nx * (off - offG), bz + e.nz * (off - offG)];
      };
      const put = (b: ArenaBucket, w: number, hh: number, d: number, off: number, y: number, s = 0): void => {
        const [x, z] = P(off, s);
        geo.bx(b, w, hh, d, x, y, z, e.yaw);
      };
      // Glass pane on the front line.
      geo.face('glass', [[e.ax, yB, e.az], [e.bx, yB, e.bz], [e.bx, yT, e.bz], [e.ax, yT, e.az]], [-e.nx, 0, -e.nz]);
      // Room shell: carpet floor, photo wood back wall, dark ceiling slab.
      put('carpet', e.len + 0.06, 0.05, SUITE.depth + 0.06, offM, yB - 0.025);
      put('wood', e.len + 0.06, h + 0.08, 0.06, offB + 0.03, yc + 0.02);
      put('darksteel', e.len + 0.06, 0.06, SUITE.depth + 0.04, offM, yT + 0.03);
      // Dark steel frame: top fascia, bottom sill and a cool LED ribbon just above the sill, in front of the glass.
      put('darksteel', e.len + 0.06, 0.14, 0.12, offG - 0.02, yT + 0.07);
      put('darksteel', e.len + 0.06, 0.09, 0.12, offG - 0.02, yB - 0.045);
      put('led', e.len - 0.1, 0.03, 0.03, offG - 0.07, yB + 0.035);
      // Warm light cove under the suite ceiling along the back wall.
      put('lit', e.len - 0.3, 0.05, 0.06, offB - 0.1, yT - 0.07);
      // Mullion at every bay boundary; dark end walls close the room at both ends of the edge.
      const n = Math.max(1, Math.round(e.len / SUITE.bay));
      const bw = e.len / n;
      for (let i = 0; i <= n; i++) {
        const [x, z] = P(offG, (i - n / 2) * bw);
        geo.bx('darksteel', 0.09, h + 0.14, 0.12, x, yc + 0.02, z, e.yaw);
      }
      for (const sgn of [-1, 1]) put('darksteel', 0.1, h + 0.12, SUITE.depth + 0.1, offM, yc + 0.01, sgn * (e.len / 2));
      for (let i = 0; i < n; i++) {
        k++;
        const cs = ((i + 0.5) / n - 0.5) * e.len; // centre of this bay along the edge (m from edge centre)
        const offT = offG + 0.34;
        // Table: wood top, dark steel leg and foot.
        const [tx, tz] = P(offT, cs);
        geo.put('wood', new THREE.CylinderGeometry(0.26, 0.26, 0.04, 12).translate(tx, yB + 0.73, tz));
        geo.put('darksteel', new THREE.CylinderGeometry(0.03, 0.03, 0.7, 6).translate(tx, yB + 0.36, tz));
        geo.put('darksteel', new THREE.CylinderGeometry(0.15, 0.17, 0.03, 10).translate(tx, yB + 0.02, tz));
        // Warm table lamp: slim stem and glowing shade (visible through the glass band).
        geo.put('darksteel', new THREE.CylinderGeometry(0.018, 0.026, 0.12, 6).translate(tx, yB + 0.81, tz));
        geo.put('lamp', new THREE.CylinderGeometry(0.055, 0.095, 0.15, 10).translate(tx, yB + 0.92, tz));
        // Two chairs and two seated guests facing each other across the table.
        for (const sgn of [-1, 1]) {
          const s = cs + sgn * 0.44;
          put('carpet', 0.42, 0.06, 0.34, offT, yB + 0.45, s);
          put('carpet', 0.06, 0.44, 0.34, offT, yB + 0.68, s + sgn * 0.21);
          const [gx, gz] = P(offT, s);
          geo.put((k + (sgn > 0 ? 0 : 1)) % 3 === 0 ? 'guestB' : 'guestA', new THREE.CapsuleGeometry(0.14, 0.3, 3, 8).translate(gx, yB + 0.75, gz));
          geo.put('skin', new THREE.SphereGeometry(0.095, 8, 6).translate(gx, yB + 1.06, gz));
        }
      }
    }
  }
}
