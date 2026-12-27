// Big video screen of the "Grande catino": a dark frame on the top of the far end stand with a lit
// canvas showing the live game score (same rows as the TV HUD: names, set, game, points) and generic words,
// no real brands. `x, y, z` is the bottom centre of the frame; yaw turns it to the court. It plays the same
// "board" role as the clay club scoreboard (clubBoard.ts ClubBoard), so main.ts updates it every frame.
import * as THREE from 'three';
import { boardRows, type BoardRow, type ClubBoard } from './clubBoard.ts';

const W = 12.4;
const H = 6.4;
const CW = 1024;
const CH = 528;

/** Paint the screen face: dark blue, gold frame, title, live score rows and a small footer. */
function paintScreen(g: CanvasRenderingContext2D, rows: [BoardRow, BoardRow]): void {
  const grd = g.createLinearGradient(0, 0, 0, CH);
  grd.addColorStop(0, '#0c2247');
  grd.addColorStop(1, '#071226');
  g.fillStyle = grd;
  g.fillRect(0, 0, CW, CH);
  g.strokeStyle = '#f2c130';
  g.lineWidth = 10;
  g.strokeRect(12, 12, CW - 24, CH - 24);
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  g.fillStyle = '#f2c130';
  g.font = 'bold 40px Arial, Helvetica, sans-serif';
  g.fillText('GRANDE CATINO', 44, 64);
  g.textAlign = 'right';
  g.fillStyle = '#7fb4e8';
  g.font = 'bold 28px Arial, Helvetica, sans-serif';
  g.fillText('TENNIS PHONE  ·  FAIR PLAY', CW - 44, 64);
  g.strokeStyle = 'rgba(242,193,48,0.7)';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(38, 100);
  g.lineTo(CW - 38, 100);
  g.stroke();
  // Column headers.
  const colX = [748, 842, 940];
  g.textAlign = 'center';
  g.font = 'bold 24px Arial, Helvetica, sans-serif';
  g.fillStyle = '#8fc4ff';
  ['SET', 'GAME', 'PUNTI'].forEach((t, i) => g.fillText(t, colX[i]!, 136));
  // Two players: name on the left, numbers in the three columns.
  const rowY = [232, 372];
  rows.forEach((r, i) => {
    const y = rowY[i]!;
    g.fillStyle = '#ffffff';
    g.textAlign = 'left';
    g.font = 'bold 74px Arial, Helvetica, sans-serif';
    g.fillText(r.name, 54, y, 560);
    g.textAlign = 'center';
    g.font = 'bold 82px Arial, Helvetica, sans-serif';
    [r.set, r.game, r.point].forEach((v, c) => g.fillText(v, colX[c]!, y + 2));
    g.strokeStyle = 'rgba(255,255,255,0.22)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(44, y + 66);
    g.lineTo(CW - 44, y + 66);
    g.stroke();
  });
  g.fillStyle = '#7fb4e8';
  g.textAlign = 'center';
  g.font = 'bold 26px Arial, Helvetica, sans-serif';
  g.fillText('PRIMO SET  ·  GRANDE CATINO', CW / 2, 486);
}

export function addBigScreen(court: THREE.Group, x: number, y: number, z: number, yaw: number): ClubBoard {
  const group = new THREE.Group();
  group.name = 'bigScreen';
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(W, H, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x11161d, roughness: 0.6, metalness: 0.4 }),
  );
  frame.position.set(0, H / 2, 0);
  group.add(frame);
  const cv = document.createElement('canvas');
  cv.width = CW;
  cv.height = CH;
  const g = cv.getContext('2d')!;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const zero: [BoardRow, BoardRow] = boardRows({ points: [0, 0], games: [0, 0], sets: [0, 0], tiebreak: false }, ['TU', 'AVVERSARIO']);
  paintScreen(g, zero);
  let last = '';
  const update = (rows: [BoardRow, BoardRow]): void => {
    const key = JSON.stringify(rows);
    if (key === last) return;
    last = key;
    paintScreen(g, rows);
    tex.needsUpdate = true;
  };
  update(zero);
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(W - 0.5, H - 0.5),
    new THREE.MeshBasicMaterial({ map: tex }),
  );
  face.position.set(0, H / 2, 0.26);
  group.add(face);
  // Two support posts going a little into the back wall.
  const postMat = new THREE.MeshStandardMaterial({ color: 0x1c222b, roughness: 0.7, metalness: 0.3 });
  for (const px of [-4.3, 4.3]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.4, 0.36), postMat);
    post.position.set(px, -0.7, -0.1);
    group.add(post);
  }
  group.rotation.y = yaw;
  group.position.set(x, y, z);
  court.add(group);
  return { update };
}
