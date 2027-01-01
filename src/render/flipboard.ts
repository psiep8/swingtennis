// Manual flip-board scoreboard of the "Club del giardino": a dark green painted wooden cabinet on two posts
// behind the far stand, its face drawn on a canvas like big cream flip cards (set, game, points), with a
// little white roof on top. Two meshes: painted frame (vertex colours) and the printed face. The face is live:
// it takes the same rows as the TV HUD (boardRows) and redraws only when the text changes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { boardRows, type BoardRow, type ClubBoard } from './clubBoard.ts';

const W = 4.6; // board width (m)
const H = 2.5; // board height (m)
const D = 0.22; // cabinet depth (m)
const GREEN = 0x1f4436;
const CREAM = 0xf2eee2;
const WC = 1024; // face canvas width (px)
const HC = 556; // face canvas height (px)
const COL_X = [640, 780, 920];
const ROW_Y = [258, 418];
const CARD_W = 104;
const CARD_H = 132;

function paint(geo: THREE.BufferGeometry, color: number): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const pos = g.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color(color);
  for (let i = 0; i < pos.count; i++) {
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

/** Painted board face: cream frame, club title, and four flip-card columns for the two players. */
function paintFace(g: CanvasRenderingContext2D, rows: [BoardRow, BoardRow]): void {
  g.fillStyle = '#1d4033';
  g.fillRect(0, 0, WC, HC);
  g.strokeStyle = '#efe8d4';
  g.lineWidth = 10;
  g.strokeRect(16, 16, WC - 32, HC - 32);
  g.strokeStyle = '#b8913a';
  g.lineWidth = 4;
  g.strokeRect(30, 30, WC - 60, HC - 60);
  g.fillStyle = '#efe8d4';
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.font = '700 44px Georgia, "Times New Roman", serif';
  g.fillText('CLUB DEL GIARDINO', 54, 76);
  g.textAlign = 'right';
  g.fillStyle = '#b8913a';
  g.font = '700 26px Arial, Helvetica, sans-serif';
  g.fillText('SWINGTENNIS  ·  FAIR PLAY', WC - 48, 78);
  g.fillRect(46, 112, WC - 92, 5);
  const heads = ['SET', 'GAME', 'PUNTI'];
  g.font = '700 24px Arial, Helvetica, sans-serif';
  g.fillStyle = '#e3d9bf';
  heads.forEach((t, i) => g.fillText(t, COL_X[i]!, 160));
  rows.forEach((row, r) => {
    const y = ROW_Y[r]!;
    g.fillStyle = '#efe8d4';
    g.textAlign = 'left';
    g.font = '700 44px Arial, Helvetica, sans-serif';
    g.fillText(row.name, 66, y);
    const cards = [row.set, row.game, row.point];
    cards.forEach((card, i) => {
      const cx = COL_X[i]!;
      const tilt = (((i * 7 + y) % 5) - 2) * 0.012;
      g.save();
      g.translate(cx, y);
      g.rotate(tilt);
      g.fillStyle = 'rgba(0,0,0,0.28)'; // shadow behind the card
      g.fillRect(-CARD_W / 2 + 5, -CARD_H / 2 + 7, CARD_W, CARD_H);
      g.fillStyle = '#f4eedb';
      g.fillRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H);
      g.strokeStyle = '#c9bfa3';
      g.lineWidth = 3;
      g.strokeRect(-CARD_W / 2 + 2, -CARD_H / 2 + 2, CARD_W - 4, CARD_H - 4);
      g.strokeStyle = 'rgba(60,50,30,0.25)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(-CARD_W / 2 + 4, 0);
      g.lineTo(CARD_W / 2 - 4, 0);
      g.stroke(); // flip-card hinge line
      g.fillStyle = '#1f3a2e';
      g.textAlign = 'center';
      g.font = `900 ${card.length > 1 ? 76 : 92}px Arial, Helvetica, sans-serif`;
      g.fillText(card, 0, 4);
      g.restore();
    });
  });
  g.fillStyle = '#b8913a';
  g.fillRect(WC / 2 - 130, HC - 78, 260, 34); // brass plate
  g.fillStyle = '#1d4033';
  g.font = '700 22px Arial, Helvetica, sans-serif';
  g.textAlign = 'center';
  g.fillText('TABELLONE', WC / 2, HC - 60);
}

/** Add the manual scoreboard: `x, yBottom, z` is the bottom centre of the board, `yaw` turns its face to the court. */
export function addFlipBoard(court: THREE.Group, x: number, yBottom: number, z: number, yaw: number, names: readonly [string, string]): ClubBoard {
  const parts: THREE.BufferGeometry[] = [];
  parts.push(paint(new THREE.BoxGeometry(W + 0.26, H + 0.26, D).translate(0, H / 2, 0), GREEN));
  const top = H + 0.13;
  // Two little cream roof slabs over the cabinet, with a green ridge cap.
  for (const s of [-1, 1]) {
    const g = new THREE.BoxGeometry(W + 0.5, 0.07, 0.4);
    g.rotateX(s * 0.42);
    g.translate(0, top + 0.13, s * 0.17);
    parts.push(paint(g, CREAM));
  }
  parts.push(paint(new THREE.BoxGeometry(W + 0.56, 0.09, 0.14).translate(0, top + 0.25, 0), GREEN));
  // Two posts below the cabinet.
  for (const s of [-1, 1]) {
    parts.push(paint(new THREE.BoxGeometry(0.17, yBottom, 0.17).translate(s * (W / 2 - 0.35), -yBottom / 2, 0), GREEN));
  }
  const frame = new THREE.Mesh(
    mergeGeometries(parts)!,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.04 }),
  );
  frame.name = 'club-flipboard';
  frame.receiveShadow = true;

  // Painted face on a canvas, redrawn only when the rows change.
  const cv = document.createElement('canvas');
  cv.width = WC;
  cv.height = HC;
  const g = cv.getContext('2d')!;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  let last = '';
  const update = (rows: [BoardRow, BoardRow]): void => {
    const key = JSON.stringify(rows);
    if (key === last) return;
    last = key;
    paintFace(g, rows);
    tex.needsUpdate = true;
  };
  update(boardRows({ points: [0, 0], games: [0, 0], sets: [0, 0], tiebreak: false }, names));

  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(W, H),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62, metalness: 0.02 }),
  );
  face.position.set(0, H / 2, D / 2 + 0.006);
  face.name = 'club-flipboard-face';
  const group = new THREE.Group();
  group.add(frame, face);
  group.position.set(x, yBottom, z);
  group.rotation.y = yaw;
  court.add(group);
  return { update };
}
