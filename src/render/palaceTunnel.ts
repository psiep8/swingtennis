// Palazzetto notturno (indoor, Tappa 13): the lit players' tunnel behind the open end — photo concrete walls
// and floor, dark corrugated steel roof, painted steel portal frame, handrails, two roof conduits and a timber
// side door with its exit light; glowing warm and cyan LED strips, the PLAYERS sign and the bright corridor end.
import * as THREE from 'three';
import { ArenaGeo, arenaMaterials, loadPalaceLib, TUN } from './palaceKit.ts';
import type { PbrLibrary } from './pbr.ts';

/** Lit sign above the tunnel mouth. */
function signTexture(): THREE.CanvasTexture {
  const W = 512;
  const H = 88;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#0b1018';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = '#f2c130';
  g.lineWidth = 5;
  g.strokeRect(6, 6, W - 12, H - 12);
  g.fillStyle = '#f6f3e8';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = 'bold 54px Arial, Helvetica, sans-serif';
  g.fillText('PLAYERS', W / 2, H / 2 + 3);
  g.fillStyle = '#f2c130';
  for (const x of [46, W - 46]) {
    g.beginPath();
    g.arc(x, H / 2, 8, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Bright corridor end inside the tunnel: white core fading to warm edges. */
function exitTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 64;
  const g = cv.getContext('2d')!;
  const gr = g.createRadialGradient(32, 34, 2, 32, 32, 46);
  gr.addColorStop(0, '#ffffff');
  gr.addColorStop(0.5, '#fff1d6');
  gr.addColorStop(1, '#e9b377');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Photo tunnel with 3D details: shell, portal, handrails, conduits, side door, cabinet and light strips. */
export async function addTunnel(court: THREE.Group, base: string, pbr: PbrLibrary): Promise<void> {
  const mats = arenaMaterials(await loadPalaceLib(base, pbr));
  const geo = new ArenaGeo();
  const xm = TUN.mouth;
  const xb = TUN.back;
  const hw = TUN.hw;
  const H = TUN.h;
  const L = xm - xb;
  const xc = (xm + xb) / 2;

  // ---- Shell: photo concrete walls, back wall and floor; dark corrugated steel roof ----
  geo.bx('roofdeck', L + 0.3, 0.3, 2 * hw + 0.7, xc, H + 0.15, 0); // roof
  for (const s of [-1, 1]) geo.bx('concrete', L, H, 0.32, xc, H / 2, s * (hw + 0.16)); // side walls
  geo.bx('concrete', 0.32, H + 0.3, 2 * hw + 0.9, xb - 0.16, (H + 0.3) / 2, 0); // closed back
  geo.bx('concrete', L, 0.06, 2 * hw, xc, 0.03, 0); // floor
  // Portal: painted steel piers and header; slim brushed steel jamb trim inside the mouth.
  for (const s of [-1, 1]) {
    geo.bx('darksteel', 0.42, H + 0.1, 0.55, xm + 0.16, (H + 0.1) / 2, s * (hw + 0.28));
    geo.bx('steel', 0.08, H, 0.12, xm + 0.36, H / 2, s * (hw - 0.02));
  }
  geo.bx('darksteel', 0.42, 0.5, 2 * hw + 1.1, xm + 0.16, H + 0.22, 0); // header
  geo.bx('steel', 0.08, 0.12, 2 * hw, xm + 0.36, H - 0.04, 0);

  // ---- 3D details: roof conduits, handrails on both walls, timber side door with exit light, cabinet ----
  for (const z of [-0.65, 0.65]) {
    geo.put('steel', new THREE.CylinderGeometry(0.06, 0.06, L - 0.8, 8).rotateZ(Math.PI / 2).translate(xc, H - 0.14, z));
  }
  for (const s of [-1, 1]) {
    geo.bx('steel', L - 1.4, 0.05, 0.05, xc, 0.92, s * (hw - 0.17)); // handrail
    for (let i = 0; i < 4; i++) geo.bx('darksteel', 0.05, 0.09, 0.15, xb + 1.2 + i * 1.8, 0.88, s * (hw - 0.09)); // brackets
  }
  const dx = xb + 2.6;
  geo.bx('wood', 0.95, 1.95, 0.08, dx, 0.98, hw - 0.03); // timber side door on the +z wall
  for (const s of [-1, 1]) geo.bx('darksteel', 0.1, 2.12, 0.12, dx + s * 0.55, 1.06, hw - 0.06);
  geo.bx('darksteel', 1.2, 0.1, 0.12, dx, 2.07, hw - 0.06); // door frame head
  geo.bx('led', 0.34, 0.13, 0.05, dx, 2.24, hw - 0.08); // cool exit light above the door
  geo.bx('darksteel', 0.6, 1.0, 0.2, xb + 1.8, 1.25, -(hw - 0.1)); // electrical cabinet on the -z wall
  geo.bx('steel', 0.5, 0.05, 0.02, xb + 1.8, 1.25, -(hw - 0.21)); // cabinet handle strip

  // Dark steel frame round the bright corridor end (reads as an open doorway, not a bare glowing wall).
  for (const s of [-1, 1]) geo.bx('darksteel', 0.16, 2.15, 0.16, xb + 0.12, 1.08, s * (hw - 0.06));
  geo.bx('darksteel', 0.16, 0.16, 2 * hw, xb + 0.12, 2.1, 0);

  // ---- Glowing strips: thin portal LEDs, slimmer wall lines, ceiling strips and floor guide ----
  geo.bx('lit', 0.07, 0.07, 2 * hw + 1.1, xm + 0.4, H - 0.02, 0); // thin LED line under the PLAYERS sign
  for (const s of [-1, 1]) {
    geo.bx('led', 0.07, H - 0.1, 0.07, xm + 0.4, H / 2 - 0.04, s * (hw + 0.04)); // portal jambs
    geo.bx('led', L - 1, 0.06, 0.05, xc, 1.35, s * (hw - 0.04)); // cyan wall line
    geo.bx('lit', L - 1, 0.06, 0.05, xc, 1.78, s * (hw - 0.04)); // warm wall line
  }
  for (const z of [-1.15, 0, 1.15]) geo.bx('lit', L - 1, 0.07, 0.2, xc, H - 0.1, z); // ceiling strips
  geo.bx('lit', L - 1.2, 0.03, 0.26, xc, 0.075, 0); // floor guide strip
  geo.build(court, mats, 'palace-tunnel');

  // ---- Sign above the mouth and bright corridor end (canvas textures, no light spill on the apron) ----
  const signGeo = new THREE.PlaneGeometry(2.8, 0.42);
  signGeo.rotateY(Math.PI / 2);
  const sign = new THREE.Mesh(signGeo, new THREE.MeshBasicMaterial({ map: signTexture(), side: THREE.DoubleSide }));
  sign.position.set(xm + 0.39, H + 0.22, 0);
  sign.name = 'palace-tunnel-sign';
  court.add(sign);
  const exitGeo = new THREE.PlaneGeometry(2 * hw - 0.2, H - 0.35);
  exitGeo.rotateY(Math.PI / 2);
  const exit = new THREE.Mesh(exitGeo, new THREE.MeshBasicMaterial({ map: exitTexture(), side: THREE.DoubleSide }));
  exit.position.set(xb + 0.07, (H - 0.35) / 2 + 0.05, 0);
  exit.name = 'palace-tunnel-exit';
  court.add(exit);
}
