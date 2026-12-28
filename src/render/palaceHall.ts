// Palazzetto notturno (indoor, Tappa 13): the hall around the horseshoe bowl — photo concrete walls, dark
// corrugated steel roof deck, exposed scratched-steel trusses and purlins, the near glazed curtain wall, and the
// hall lighting: 84 warm high-bay lamps on seven lanes with cable trays, two line-array speaker clusters hanging
// from a truss and quilted fabric acoustic panels on the far gable. Invented architecture, built in code.
import * as THREE from 'three';
import { box, quad, tube, type Pts } from './bowlSweep.ts';
import { ArenaGeo, CUBE, RING, type PalaceInfo } from './palaceKit.ts';

export const X_NEAR = -48.6; // near gable wall, 3.6 m behind the Lontana camera (x = -45): every camera is inside
export const Y_RIDGE = 18.4; // roof ridge over the court centre line
/** Ceiling high-bay lamps: 12 columns between the truss planes (x) and 7 lanes across the hall (z). */
export const HALL_LAMPS = {
  x: [-35, -27, -19, -13, -7, -1, 5, 11, 17, 23, 29, 35],
  z: [-16.8, -11.2, -5.6, 0, 5.6, 11.2, 16.8],
  drop: 1.25, // fixture centre below the roof deck (m)
} as const;
/** Line-array speaker clusters: at the truss plane x = 8, either side of the court axis, hung by rods from the rafter. */
export const PA_SPOTS: [number, number][] = [[8.0, 8.6], [8.0, -8.6]];

/** Box tilted around x, appended to a flat triangle list (truss chords and diagonals in the yz plane). */
function sloped(out: Pts, w: number, h: number, len: number, x: number, y: number, z: number, rx: number): void {
  const c = Math.cos(rx);
  const s = Math.sin(rx);
  const P = (lx: number, ly: number, lz: number): [number, number, number] => [x + lx, y + ly * c - lz * s, z + ly * s + lz * c];
  const hw = w / 2;
  const hh = h / 2;
  const hl = len / 2;
  const a = P(-hw, -hh, -hl), b = P(hw, -hh, -hl), cc = P(hw, -hh, hl), d = P(-hw, -hh, hl);
  const e = P(-hw, hh, -hl), f = P(hw, hh, -hl), g = P(hw, hh, hl), hh2 = P(-hw, hh, hl);
  quad(out, a, b, cc, d);
  quad(out, e, f, g, hh2);
  quad(out, a, b, f, e);
  quad(out, b, cc, g, f);
  quad(out, cc, d, hh2, g);
  quad(out, d, a, e, hh2);
}

/** Pentagonal gable wall (full height) at x, flat across z. */
function gable(x: number, zh: number, yE: number, yR: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-zh, 0);
  s.lineTo(zh, 0);
  s.lineTo(zh, yE);
  s.lineTo(0, yR);
  s.lineTo(-zh, yE);
  s.closePath();
  const g = new THREE.ShapeGeometry(s);
  g.rotateY(Math.PI / 2);
  g.translate(x, 0, 0);
  return g;
}

/** Triangular wall above the eave at x (near gable, over the glazed wall). */
function triGable(x: number, zh: number, yE: number, yR: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-zh, yE);
  s.lineTo(zh, yE);
  s.lineTo(0, yR);
  s.closePath();
  const g = new THREE.ShapeGeometry(s);
  g.rotateY(Math.PI / 2);
  g.translate(x, 0, 0);
  return g;
}

/** Hall shell with photo materials, trusses, ceiling lamps, PA clusters and acoustic wall panels. */
export function addPalaceHall(geo: ArenaGeo, info: PalaceInfo): void {
  const X_FAR = info.outer.x + 0.7;
  const Z_HALF = info.outer.z + 0.7;
  const Y_EAVE = info.wallTop + 0.75;
  const Y_BOT = Y_EAVE + 0.55; // truss bottom chord
  const Lx = X_FAR - X_NEAR;
  const XM = (X_FAR + X_NEAR) / 2;
  const alpha = Math.atan((Y_RIDGE - Y_EAVE) / Z_HALF);
  const roofY = (z: number): number => Y_RIDGE - Math.abs(z) * Math.tan(alpha);

  // ---- Shell: photo concrete gables, piers and side walls; dark corrugated steel roof deck ----
  geo.put('concrete', gable(X_FAR, Z_HALF, Y_EAVE, Y_RIDGE)); // far gable
  geo.put('concrete', triGable(X_NEAR, Z_HALF, Y_EAVE, Y_RIDGE)); // near gable above the glazing
  const GZ = 13.5;
  const GY0 = 1.2;
  const GY1 = 9.4;
  geo.bx('concrete', 0.45, GY0, 2 * Z_HALF, X_NEAR, GY0 / 2, 0);
  geo.bx('concrete', 0.45, Y_EAVE - GY1, 2 * Z_HALF, X_NEAR, (Y_EAVE + GY1) / 2, 0);
  for (const s of [-1, 1]) {
    geo.bx('concrete', 0.45, Y_EAVE, Z_HALF - GZ, X_NEAR, Y_EAVE / 2, (s * (GZ + Z_HALF)) / 2); // near piers
    geo.bx('concrete', Lx, Y_EAVE, 0.45, XM, Y_EAVE / 2, s * Z_HALF); // side walls
    const slope = Math.hypot(Z_HALF, Y_RIDGE - Y_EAVE) + 0.4;
    geo.bx('roofdeck', Lx, 0.24, slope, XM, (Y_RIDGE + Y_EAVE) / 2 + 0.02, (s * Z_HALF) / 2, 0, s * alpha); // roof slab
  }
  geo.bx('darksteel', Lx, 0.3, 0.95, XM, Y_RIDGE + 0.12, 0); // ridge cap
  // Near curtain wall: dark steel mullions and transoms over the glass pane.
  for (let z = -GZ; z <= GZ + 0.01; z += 3) geo.bx('darksteel', 0.28, GY1 - GY0, 0.22, X_NEAR + 0.12, (GY0 + GY1) / 2, z);
  for (const y of [3.9, 6.6]) geo.bx('darksteel', 0.28, 0.2, 2 * GZ, X_NEAR + 0.12, y, 0);
  geo.face('glass', [[X_NEAR + 0.05, GY0, -GZ], [X_NEAR + 0.05, GY0, GZ], [X_NEAR + 0.05, GY1, GZ], [X_NEAR + 0.05, GY1, -GZ]], [1, 0, 0]);

  // ---- Exposed steel trusses, purlins and the hangers of cube and ring (scratched steel photo) ----
  const truss: Pts = [];
  const stations: number[] = [];
  // No truss between the Lontana camera (x = -45) and the court: the roof over the near concourse stays clear.
  for (let x = -16; x <= X_FAR - 2.5; x += 6) stations.push(x);
  stations.unshift(-47); // one truss in front of the night-city glass wall, behind the camera
  for (const x of stations) {
    box(truss, 0.34, 0.44, 2 * (Z_HALF - 0.7), x, Y_BOT, 0); // bottom chord
    for (const s of [-1, 1]) {
      const zA = s * (Z_HALF - 0.5);
      const yA = roofY(zA) - 0.42;
      const yB = roofY(0) - 0.42;
      sloped(truss, 0.3, 0.36, Math.hypot(zA, yB - yA), x, (yA + yB) / 2, zA / 2, Math.atan2(-(yB - yA), -zA));
      const fr = [0.1, 0.3, 0.52, 0.74, 0.92];
      for (const f of fr) {
        const z = s * Z_HALF * f;
        const yT = roofY(z) - 0.55;
        if (yT - Y_BOT > 0.35) box(truss, 0.2, yT - Y_BOT, 0.2, x, (Y_BOT + yT) / 2, z);
      }
      for (let k = 0; k < fr.length - 1; k++) {
        const flip = k % 2 === 1;
        const fLo = flip ? fr[k + 1]! : fr[k]!;
        const fHi = flip ? fr[k]! : fr[k + 1]!;
        const z1 = s * Z_HALF * fLo;
        const z2 = s * Z_HALF * fHi;
        const y1 = Y_BOT + 0.1;
        const y2 = roofY(z2) - 0.55;
        if (y2 - y1 > 0.4) {
          sloped(truss, 0.16, 0.2, Math.hypot(z2 - z1, y2 - y1), x, (y1 + y2) / 2, (z1 + z2) / 2, Math.atan2(-(y2 - y1), z2 - z1));
        }
      }
    }
  }
  for (const s of [-1, 1]) {
    for (const f of [0.2, 0.4, 0.6, 0.8]) {
      const z = s * Z_HALF * f;
      box(truss, Lx, 0.2, 0.16, XM, roofY(z) - 0.5, z); // purlins along the roof
    }
  }
  box(truss, Lx, 0.22, 0.18, XM, roofY(0) - 0.52, 0);

  const { x: cx, y: cy, z: cz, h: ch } = CUBE;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) box(truss, 0.16, 2 * ch, 0.16, cx + sx * ch, cy, cz + sz * ch);
  }
  for (const sy of [-1, 1]) {
    for (const s of [-1, 1]) {
      box(truss, 2 * ch + 0.16, 0.16, 0.16, cx, cy + sy * ch, cz + s * ch);
      box(truss, 0.16, 0.16, 2 * ch + 0.16, cx + s * ch, cy + sy * ch, cz);
    }
  }
  box(truss, 2.4, 0.34, 2.4, cx, cy + ch + 0.25, cz); // collar above the cube
  const station = (x: number): number => stations.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a), stations[0]!);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const x0 = cx + sx * (ch - 0.3);
      const z0 = cz + sz * (ch - 0.3);
      tube(truss, [x0, cy + ch + 0.05, z0], [station(x0), Y_BOT + 0.1, z0], 0.035, 6);
    }
  }
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const x0 = RING.x + Math.cos(a) * RING.rx * 0.96;
    const z0 = RING.z + Math.sin(a) * RING.rz * 0.96;
    tube(truss, [x0, RING.y + RING.h / 2, z0], [station(x0), Y_BOT + 0.1, z0], 0.03, 6);
  }
  geo.pts('steel', truss);

  // ---- Ceiling high-bay lamps: cable tray, steel stem, dark reflector cone and glowing warm lens ----
  for (const z of HALL_LAMPS.z) {
    const roof = roofY(z);
    geo.bx('darksteel', 73, 0.09, 0.12, 0.5, roof - 0.64, z); // cable tray along the lane
    for (const x of HALL_LAMPS.x) {
      const yc = roof - HALL_LAMPS.drop;
      const stemTop = roof - 0.06;
      const stemBot = yc + 0.17;
      geo.put('steel', new THREE.CylinderGeometry(0.035, 0.035, Math.max(0.2, stemTop - stemBot), 6).translate(x, (stemTop + stemBot) / 2, z));
      geo.put('darksteel', new THREE.CylinderGeometry(0.15, 0.4, 0.34, 12).translate(x, yc, z));
      geo.put('lamp', new THREE.CylinderGeometry(0.3, 0.27, 0.07, 12).translate(x, yc - 0.2, z));
    }
  }

  // ---- PA line arrays: four dark cabinets with fabric grilles, hung by brushed steel rods from the rafter above ----
  for (const [px, pz] of PA_SPOTS) {
    for (let i = 0; i < 4; i++) {
      const y = 11.02 - i * 0.41;
      geo.bx('darksteel', 1.0, 0.36, 0.56, px, y, pz);
      geo.bx('fabric', 0.95, 0.3, 0.05, px - 0.52, y, pz); // speaker grille facing the court
    }
    const y0 = 11.2;
    const y1 = roofY(Math.abs(pz)) - 0.5; // underside of the truss rafter
    for (const s of [-1, 1]) geo.put('steel', new THREE.CylinderGeometry(0.03, 0.03, y1 - y0, 6).translate(px, (y0 + y1) / 2, pz + s * 0.3));
  }

  // ---- Quilted fabric acoustic panels on the far gable, clear of the truss ends ----
  for (const y of [12.0, 13.6, 15.2]) {
    const hw = Z_HALF * ((Y_RIDGE - y) / (Y_RIDGE - Y_EAVE)) - 1.8;
    const n = Math.max(1, Math.floor((2 * hw) / 3) + 1);
    for (let i = 0; i < n; i++) {
      const z = (i - (n - 1) / 2) * 3;
      geo.bx('fabric', 0.14, 1.45, 2.6, X_FAR - 0.1, y, z);
    }
    geo.bx('darksteel', 0.08, 0.1, 2 * hw + 0.8, X_FAR - 0.07, y + 0.78, 0);
  }
}
