// Palazzetto notturno (indoor), the hanging gear: cube screen with its 2 x 2 screen atlas and the LED halo ring
// around it (readable from the court and from outside). The lit tunnel lives in palaceTunnel.ts (Tappa 13).
import * as THREE from 'three';
import { CUBE, RING } from './palace.ts';
import { boardRows, type BoardRow, type ClubBoard } from './clubBoard.ts';

// ---- Canvas textures ----
function screenPanel(g: CanvasRenderingContext2D, x: number, y: number, top: string, bot: string, border: string): void {
  const grd = g.createLinearGradient(x, y, x, y + 512);
  grd.addColorStop(0, top);
  grd.addColorStop(1, bot);
  g.fillStyle = grd;
  g.fillRect(x, y, 512, 512);
  g.strokeStyle = border;
  g.lineWidth = 10;
  g.strokeRect(x + 16, y + 16, 480, 480);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
}

/** 2 x 2 atlas of the cube screen: title, night session, live game score (cell 2), indoor open emblem. */
function paintAtlas(g: CanvasRenderingContext2D, rows: [BoardRow, BoardRow]): void {
  g.clearRect(0, 0, 1024, 1024);
  const cell = (col: number, row: number, top: string, bot: string, border: string, draw: () => void): void => {
    g.save();
    g.translate(col * 512, row * 512);
    screenPanel(g, 0, 0, top, bot, border);
    draw();
    g.restore();
  };
  cell(0, 0, '#12284e', '#081326', '#f2c130', () => {
    g.fillStyle = '#f2c130'; g.font = 'bold 40px Arial, Helvetica, sans-serif'; g.fillText('PALAZZETTO', 256, 104);
    g.fillStyle = '#ffffff'; g.font = 'bold 92px Arial, Helvetica, sans-serif'; g.fillText('NOTTURNO', 256, 198, 452);
    g.fillStyle = '#8fc4ff'; g.font = 'bold 38px Arial, Helvetica, sans-serif'; g.fillText('TENNIS PHONE', 256, 286);
    g.fillStyle = '#f2c130'; g.fillRect(96, 330, 320, 6);
    g.fillStyle = '#dfe9ff'; g.font = 'bold 70px Arial, Helvetica, sans-serif'; g.fillText('0 - 0', 256, 414);
  });
  cell(1, 0, '#1b1440', '#0b0a22', '#38b6ff', () => {
    g.fillStyle = '#38b6ff'; g.font = 'bold 42px Arial, Helvetica, sans-serif'; g.fillText('NIGHT', 256, 112);
    g.fillStyle = '#ffffff'; g.font = 'bold 84px Arial, Helvetica, sans-serif'; g.fillText('SESSION', 256, 204, 450);
    g.fillStyle = '#f2c130'; g.font = 'bold 48px Arial, Helvetica, sans-serif'; g.fillText('20:30', 256, 308);
    g.fillStyle = '#9fb4da'; g.font = 'bold 32px Arial, Helvetica, sans-serif'; g.fillText('CENTRE COURT', 256, 404);
  });
  cell(0, 1, '#0c2136', '#071120', '#f2c130', () => {
    // Live score of the game, same rows as the TV HUD (set, game, points).
    g.fillStyle = '#f2c130'; g.font = 'bold 30px Arial, Helvetica, sans-serif'; g.fillText('PALAZZETTO NOTTURNO', 256, 50, 440);
    g.fillStyle = '#8fc4ff'; g.font = 'bold 21px Arial, Helvetica, sans-serif';
    g.fillText('SET', 340, 96); g.fillText('GAME', 394, 96); g.fillText('PUNTI', 446, 96);
    g.fillStyle = '#f2c130'; g.fillRect(44, 114, 424, 4);
    const rowY = [180, 318];
    rows.forEach((r, i) => {
      const y = rowY[i]!;
      g.fillStyle = '#ffffff'; g.font = 'bold 44px Arial, Helvetica, sans-serif'; g.textAlign = 'left'; g.fillText(r.name, 46, y, 214);
      g.font = 'bold 54px Arial, Helvetica, sans-serif'; g.textAlign = 'center';
      g.fillText(r.set, 340, y); g.fillText(r.game, 394, y); g.fillText(r.point, 446, y);
      g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 2; g.beginPath(); g.moveTo(44, y + 50); g.lineTo(468, y + 50); g.stroke();
    });
    g.textAlign = 'center'; g.fillStyle = '#f2c130'; g.font = 'bold 24px Arial, Helvetica, sans-serif';
    g.fillText('TENNIS PHONE  ·  NIGHT SESSION', 256, 462, 440);
  });
  cell(1, 1, '#2a1a0c', '#140c05', '#f2c130', () => {
    g.strokeStyle = '#f2c130'; g.lineWidth = 18; g.beginPath(); g.arc(256, 236, 104, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#f2c130'; g.beginPath(); g.arc(256, 236, 44, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff'; g.font = 'bold 50px Arial, Helvetica, sans-serif'; g.fillText('INDOOR', 256, 398);
    g.fillStyle = '#f2c130'; g.font = 'bold 32px Arial, Helvetica, sans-serif'; g.fillText('OPEN · 2026', 256, 448);
  });
}

/** LED band of the halo ring: four glowing word blocks with dot matrix and dark cabinet lips. */
function ringTexture(): THREE.CanvasTexture {
  const W = 2048;
  const H = 128;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d')!;
  const acc = ['#f2c130', '#38b6ff', '#ffb04a', '#3fe0c5'];
  const words = ['PALAZZETTO NOTTURNO', 'TENNIS PHONE', 'NIGHT SESSION', 'FAIR PLAY'];
  const seg = W / 4;
  words.forEach((w, i) => {
    const x0 = i * seg;
    g.fillStyle = i % 2 ? '#12233f' : '#0e1b33';
    g.fillRect(x0, 0, seg, H);
    g.fillStyle = acc[i % acc.length]!;
    g.fillRect(x0, 0, 12, H);
    g.fillRect(x0 + seg - 12, 0, 12, H);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = i === 2 ? '#ffe08a' : '#ffffff';
    g.font = 'bold 62px Arial, Helvetica, sans-serif';
    g.fillText(w, x0 + seg / 2, H / 2 + 2, seg - 64);
    for (let k = 0; k < 6; k++) {
      g.beginPath();
      g.arc(x0 + 36 + k * 14, H - 20, 4, 0, Math.PI * 2);
      g.fill();
    }
  });
  g.fillStyle = 'rgba(0,0,0,0.16)';
  for (let x = 0; x < W; x += 8) g.fillRect(x, 0, 1.4, H);
  for (let y = 0; y < H; y += 8) g.fillRect(0, y, W, 1.4);
  g.fillStyle = '#05080d';
  g.fillRect(0, 0, W, 9);
  g.fillRect(0, H - 9, W, 9);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** Hanging cube screen over the court: four side screens and a bottom screen, one atlas; returns its board. */
export function addCubeScreen(court: THREE.Group): ClubBoard {
  const h = CUBE.h - 0.02;
  const { x, y, z } = CUBE;
  type F = { c: number; bl: [number, number, number]; r: [number, number, number]; u: [number, number, number] };
  const faces: F[] = [
    { c: 0, bl: [x + h, y - h, z + h], r: [0, 0, -1], u: [0, 1, 0] }, // +x
    { c: 2, bl: [x - h, y - h, z - h], r: [0, 0, 1], u: [0, 1, 0] }, // -x
    { c: 1, bl: [x - h, y - h, z + h], r: [1, 0, 0], u: [0, 1, 0] }, // +z
    { c: 3, bl: [x + h, y - h, z - h], r: [-1, 0, 0], u: [0, 1, 0] }, // -z
    { c: 2, bl: [x - h, y - h, z - h], r: [1, 0, 0], u: [0, 0, 1] }, // bottom
  ];
  const pos: number[] = [];
  const uv: number[] = [];
  for (const f of faces) {
    const col = f.c % 2;
    const row = Math.floor(f.c / 2);
    const u0 = col / 2;
    const u1 = u0 + 0.5;
    const v0 = 1 - (row + 1) / 2;
    const v1 = v0 + 0.5;
    const S = 2 * h;
    const P = (ru: number, rv: number): [number, number, number] => [
      f.bl[0] + f.r[0] * ru * S + f.u[0] * rv * S,
      f.bl[1] + f.r[1] * ru * S + f.u[1] * rv * S,
      f.bl[2] + f.r[2] * ru * S + f.u[2] * rv * S,
    ];
    const a = P(0, 0), b = P(1, 0), c = P(1, 1), d = P(0, 1);
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  // Dimmed (tinted grey): the screens glow without blazing over the dark hall.
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 1024;
  const ctx = cv.getContext('2d')!;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const zero: [BoardRow, BoardRow] = boardRows({ points: [0, 0], games: [0, 0], sets: [0, 0], tiebreak: false }, ['TU', 'AVVERSARIO']);
  paintAtlas(ctx, zero);
  let last = '';
  const update = (rows: [BoardRow, BoardRow]): void => {
    const key = JSON.stringify(rows);
    if (key === last) return;
    last = key;
    paintAtlas(ctx, rows);
    tex.needsUpdate = true;
  };
  update(zero);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, color: 0xb9bdc4 }));
  m.name = 'palace-screens';
  court.add(m);
  return { update };
}

/** LED halo ring around the cube screen: elliptic band with glowing words, readable from outside and from the court. */
export function addLedRing(court: THREE.Group): void {
  const band = (s: number, tex: THREE.CanvasTexture, side: THREE.Side): THREE.Mesh => {
    const geo = new THREE.CylinderGeometry(1, 1, 1, 72, 1, true);
    geo.scale(RING.rx * s, RING.h, RING.rz * s);
    geo.translate(RING.x, RING.y, RING.z);
    return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, side, color: 0x8d939c }));
  };
  const innerTex = ringTexture();
  innerTex.repeat.x = -1; // mirrored U so the words read left to right when seen from inside the ring
  innerTex.offset.x = 1;
  const outer = band(1, ringTexture(), THREE.FrontSide);
  outer.name = 'palace-ledring';
  const inner = band(0.99, innerTex, THREE.BackSide);
  inner.name = 'palace-ledring-in';
  court.add(outer, inner);
}
