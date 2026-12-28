// Plan of the British village round the Club del giardino (Tappa 11): houses, church and keep-clear rules. Pure
// data and maths, no three.js: imported by village.ts (the geometry) and by the tests.
export type House = {
  x: number;
  z: number;
  yaw: number; // local +z is the front façade
  w: number; // width along the street (m)
  d: number; // depth (m)
  storeys: 1 | 2;
  wall: 'render' | 'brick' | 'stone';
  roof: 'slate' | 'tile';
};

export const LANE_R = 109; // main lane radius round the far half of the club (m)
export const LANE_WIDTH = 4.4;

function houseAt(r: number, az: number, side: 1 | -1, k: number): House {
  const walls: House['wall'][] = ['render', 'brick', 'stone', 'render', 'brick'];
  const wall = walls[k % walls.length]!;
  const storeys: 1 | 2 = k % 3 === 1 ? 1 : 2;
  return {
    x: Math.cos(az) * r,
    z: Math.sin(az) * r,
    yaw: Math.atan2(side * Math.cos(az), side * Math.sin(az)), // front façade toward the lane
    w: 7.4 + ((k * 37) % 5) * 0.62,
    d: 5.5 + ((k * 23) % 3) * 0.35,
    storeys,
    wall,
    roof: wall === 'stone' ? 'tile' : k % 4 === 2 ? 'tile' : 'slate',
  };
}

/** Houses of the village: inner and outer row along the main lane (far side of the club) plus a back ring. */
export const VILLAGE_HOUSES: House[] = (() => {
  const out: House[] = [];
  let k = 0;
  for (const az of [-0.98, -0.72, -0.46, 0.2, 0.46, 0.72, 0.98]) out.push(houseAt(94, az, 1, k++)); // inner row, faces the lane
  for (const az of [-1.08, -0.84, -0.6, -0.36, -0.12, 0.12, 0.36, 0.6, 0.84, 1.08]) out.push(houseAt(124, az, -1, k++)); // outer row
  for (const az of [-0.99, -0.77, -0.55, -0.33, -0.11, 0.11, 0.33, 0.55, 0.77, 0.99]) out.push(houseAt(152, az, -1, k++)); // third row
  for (const az of [1.72, 2.08, 2.44, 2.8, 3.16, 3.52, 3.88, 4.24, 4.6]) out.push(houseAt(100, az, 1, k++));
  for (const az of [1.9, 2.26, 2.62, 2.98, 3.34, 3.7, 4.06, 4.42, 4.78]) out.push(houseAt(129, az, -1, k++));
  return out;
})();

/** Village church: tower and spire toward the lane, nave pointing back toward the club. */
export const VILLAGE_CHURCH: House = { x: Math.cos(-0.17) * 91, z: Math.sin(-0.17) * 91, yaw: Math.atan2(Math.cos(-0.17), Math.sin(-0.17)), w: 8.6, d: 22, storeys: 2, wall: 'stone', roof: 'slate' };

/** True when (x, z) is in a front garden, inside a house, on the driveway or close to the lanes. */
export function nearVillage(x: number, z: number, margin = 2.5): boolean {
  if (x > 34 && Math.abs(z - 4.2) < 3.2 + margin) return true; // driveway to the club house
  for (const h of [...VILLAGE_HOUSES, VILLAGE_CHURCH]) {
    const dx = x - h.x;
    const dz = z - h.z;
    const c = Math.cos(h.yaw);
    const s = Math.sin(h.yaw);
    const lx = dx * c - dz * s; // into the house frame (inverse rotation about Y)
    const lz = dx * s + dz * c;
    const front = h === VILLAGE_CHURCH ? 3.6 : 2.2; // front garden depth (hedge / lane path)
    if (Math.abs(lx) < h.w / 2 + margin && lz > -h.d / 2 - margin && lz < h.d / 2 + front + margin) return true;
  }
  return false;
}
