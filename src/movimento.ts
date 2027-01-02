// Pagina "solo movimento" (movimento.html): un pallone automatico lancia all'infinito palline casuali nel campo del
// giocatore. Frecce/WASD per muoversi con la stessa legge del gioco (senza autopilota), tasti colpo per colpire.
// Nessun punteggio, nessun avversario: solo piedi, rincorse, frenate e colpi.
import * as THREE from 'three';
import { boundsFor, MACHINE, NET_SPEC, PLAYER, RENDER, spaceOf } from './config.ts';
import { createStage } from './render/scene.ts';
import { createCourt } from './render/court.ts';
import { applyVenue } from './render/venue.ts';
import { createBallView } from './render/ball.ts';
import { createPlayerView } from './render/player.ts';
import { applyCamera, CAMERA_LABEL, CAMERA_MODES, type CameraMode } from './render/cameras.ts';
import { createKeyboard } from './input/keyboard.ts';
import { DT, SURFACES, stepWithNet, type Ball, type Vec3 } from './sim/ball.ts';
import { solveShot } from './sim/shot.ts';
import { keysRates } from './sim/autoMove.ts';
import { stepManual2D } from './sim/footwork.ts';
import { chooseStroke, type StrokeName } from './sim/stroke.ts';
import { inBackReach, inReach } from './sim/rules.ts';
import type { SwingType } from './net/protocol.ts';

const canvas = document.querySelector<HTMLCanvasElement>('#game');
if (!canvas) throw new Error('Canvas #game non trovato');
const statusEl = document.querySelector<HTMLDivElement>('#status');
const countEl = document.querySelector<HTMLDivElement>('#count');
const setStatus = (text: string): void => {
  if (statusEl) statusEl.textContent = text;
};

const surface = MACHINE.surface;
const stage = createStage(canvas);
const courtView = createCourt(surface);
stage.scene.add(courtView.group);
applyVenue(stage, courtView.group, surface);
const base = import.meta.env.BASE_URL;

// The machine: a simple green box with a dark barrel pointing at the player's side.
const machine = new THREE.Group();
const bodyMesh = new THREE.Mesh(
  new THREE.BoxGeometry(0.55, 0.8, 0.6),
  new THREE.MeshStandardMaterial({ color: 0x2e6f4e, roughness: 0.6, metalness: 0.2 }),
);
bodyMesh.position.y = 0.5;
bodyMesh.castShadow = true;
machine.add(bodyMesh);
const barrel = new THREE.Mesh(
  new THREE.CylinderGeometry(0.11, 0.13, 0.6, 16),
  new THREE.MeshStandardMaterial({ color: 0x1d1f24, roughness: 0.5 }),
);
barrel.position.set(-0.18, 1.05, 0);
barrel.rotation.z = 1.0;
barrel.castShadow = true;
machine.add(barrel);
machine.position.set(MACHINE.x, 0, 0);
stage.scene.add(machine);

const [ballView, playerView] = await Promise.all([
  createBallView(stage.scene, `${base}models/balls/ball-sf-arman.glb`, RENDER.ballRealRadius),
  createPlayerView(stage.scene, {
    x: PLAYER.x,
    facing: 1,
    url: `${base}models/player.glb`,
    racket: 7,
    racketUrl: `${base}models/rackets/racket-sf-yanez.glb`,
    backhand: 2,
    mocapUrl: `${base}mocap/strokes.json`,
    gaitUrl: `${base}mocap/gait.json`,
  }),
]);
const keys = createKeyboard();

// --- State ---------------------------------------------------------------------------------------------------
// feed: 'throw' = machine ball toward the player, 'return' = the player's return flying away, 'wait' = countdown.
type Feed = 'throw' | 'return' | 'wait';
let feed: Feed = 'wait';
let wait = 0.6; // seconds to the next throw while waiting
let flight = 0; // seconds since the last launch
let bounces = 0; // bounces since the last launch
let thrown = 0; // balls thrown by the machine
let returned = 0; // balls met by the player's racket
let t = 0; // page time (s)
let px: number = PLAYER.x;
let pz = 0;
let vx = 0;
let vz = 0;
let swingT = -1; // -1 idle, else seconds since the swing started
let swingHit = false; // this swing already tried the contact
let swingBack = false; // the swing started with the ball at/behind the feet: back shot (turned around)
let swingShot: SwingType = 'topspin';
let swingStroke: StrokeName = 'forehand';
let cameraMode: CameraMode = 'vicina'; // closes behind the player so feet and steps stay in view
const ball: Ball = { p: { x: MACHINE.x, y: MACHINE.y, z: 0 }, v: { x: 0, y: 0, z: 0 }, w: { x: 0, y: 0, z: 0 } };
const rnd = (lo: number, hi: number): number => lo + Math.random() * (hi - lo);

// C cycles the four live cameras (same views as the match).
window.addEventListener('keydown', (e) => {
  if (e.code !== 'KeyC' || e.repeat) return;
  cameraMode = CAMERA_MODES[(CAMERA_MODES.indexOf(cameraMode) + 1) % CAMERA_MODES.length]!;
  const camEl = document.querySelector<HTMLDivElement>('#cam');
  if (camEl) camEl.textContent = `Camera: ${CAMERA_LABEL[cameraMode]}`;
});

const refreshCount = (): void => {
  if (countEl) countEl.textContent = `Palline: ${thrown} · colpite: ${returned}`;
};

/** Launch velocity toward a target spot, raising the speed a little if the solver cannot reach it. */
function aimed(contact: Vec3, target: { x: number; z: number }, speed: number, spin: Vec3): Vec3 | null {
  for (let i = 0; i < 4; i++) {
    const v = solveShot({ contact, target, speed, spin, surface });
    if (v) return v;
    speed *= 1.15;
  }
  return null;
}

/** The machine throws one random ball: random nozzle position, target, speed and spin. */
function throwBall(): void {
  machine.position.z = rnd(-MACHINE.zSpread, MACHINE.zSpread);
  const contact: Vec3 = { x: MACHINE.x - 0.35, y: MACHINE.y, z: machine.position.z };
  const target = { x: rnd(MACHINE.targetXMin, MACHINE.targetXMax), z: rnd(-MACHINE.targetZ, MACHINE.targetZ) };
  // Ball toward −x: +z spin is topspin.
  const spin: Vec3 = { x: 0, y: rnd(-MACHINE.sideSpin, MACHINE.sideSpin), z: rnd(MACHINE.spinMin, MACHINE.spinMax) };
  const v = aimed(contact, target, rnd(MACHINE.speedMin, MACHINE.speedMax), spin);
  if (!v) return; // try again on the next tick (wait stays at 0)
  ball.p = { ...contact };
  ball.v = v;
  ball.w = { ...spin };
  thrown++;
  feed = 'throw';
  bounces = 0;
  flight = 0;
  // Tell where the first bounce will be: a reference to move to, like a coach calling the spot.
  const side = `${Math.abs(target.z).toFixed(1)} m a ${target.z >= 0 ? 'destra' : 'sinistra'}`;
  setStatus(`Palla ${thrown}: rimbalzo a ${(-target.x).toFixed(1)} m dalla rete, ${side}`);
  refreshCount();
}

function dropBall(text: string): void {
  feed = 'wait';
  wait = MACHINE.pause;
  setStatus(text);
}

/** Racket contact moment: the ball is in reach only while the swing is inside its contact window. */
function tryContact(back = false): void {
  if (feed !== 'throw') return;
  const front = inReach(ball.p.x, ball.p.y, ball.p.z, px, PLAYER.contactX, pz);
  const behind = back && inBackReach(ball.p.x, ball.p.y, ball.p.z, px, pz);
  if (!front && !behind) {
    swingHit = true;
    setStatus('Fuori portata');
    return;
  }
  const target = { x: rnd(MACHINE.returnXMin, MACHINE.returnXMax), z: rnd(-MACHINE.returnZ, MACHINE.returnZ) };
  // Ball toward +x: −z spin is topspin.
  const spin: Vec3 = { x: 0, y: 0, z: -rnd(MACHINE.returnSpinMin, MACHINE.returnSpinMax) };
  // Ball passed behind the player: turn around and throw it back as a lob (tweener / back lob).
  const speed = behind && !front ? rnd(8.5, 10.5) : rnd(MACHINE.returnSpeedMin, MACHINE.returnSpeedMax);
  const v = aimed({ ...ball.p }, target, speed, spin);
  swingHit = true;
  if (!v) {
    setStatus('Colpo fallito');
    return;
  }
  ball.v = v;
  ball.w = spin;
  returned++;
  feed = 'return';
  bounces = 0;
  flight = 0;
  setStatus(`Colpita! (${returned} su ${thrown})`);
  refreshCount();
}

function stepSim(dt: number): void {
  t += dt;
  // Same keyboard-only footwork law as the match (match.ts, stepMatch): start from rest, brake on release, turn.
  const rates = keysRates(surface, 1);
  const sp = spaceOf(surface);
  // Diagonal runs are capped at the same total speed (7 m/s, not 7 m/s per axis).
  const st = stepManual2D(
    px, vx, pz, vz, keys.moveX(), keys.move(),
    { xLo: sp.xMin, xHi: PLAYER.xMax, zLo: -sp.zLimit, zHi: sp.zLimit }, PLAYER.speed, rates, dt,
  );
  px = st.x;
  vx = st.vx;
  pz = st.z;
  vz = st.vz;

  // Swing: starts on the released shot key, contact window from PLAYER.swing.
  const req = keys.consumeSwing();
  if (req && swingT < 0) {
    swingT = 0;
    swingBack = ball.p.x - px <= 0;
    swingShot = req;
    swingHit = false;
    swingStroke = chooseStroke({ serve: false, ballY: ball.p.y, ballZ: ball.p.z - pz, bounces, shot: req, backhand: 2, behind: swingBack });
  }
  if (swingT >= 0) {
    swingT += dt;
    const sw = PLAYER.swing;
    if (!swingHit && feed === 'throw' && swingT >= sw.contactStart && swingT <= sw.contactEnd) {
      const reach = inReach(ball.p.x, ball.p.y, ball.p.z, px, PLAYER.contactX, pz);
      const back = swingBack && !reach && bounces >= 1 && inBackReach(ball.p.x, ball.p.y, ball.p.z, px, pz);
      if (reach || back) tryContact(back);
      else if (swingT >= sw.contactSweet) {
        swingHit = true;
        setStatus('Fuori portata');
      }
    }
    if (swingT > sw.duration) swingT = -1;
  }

  // Ball: real ball sim with drag, spin, net and court bounds.
  if (feed === 'wait') {
    wait -= dt;
    if (wait <= 0) {
      wait = 0;
      throwBall();
    }
    return;
  }
  flight += dt;
  const res = stepWithNet(ball, SURFACES[surface], NET_SPEC, Math.random, dt, boundsFor(surface));
  if (res.bounced) bounces++;
  if (feed === 'throw') {
    if (res.net !== 'none') dropBall('Palla persa: rete');
    else if (bounces >= 2) dropBall('Palla persa: due rimbalzi');
    else if (flight > MACHINE.maxFlight || ball.p.x < sp.xMin - 3) dropBall('Palla persa: fuori');
  } else {
    // The player's return: the feed resets when it lands on the far side or leaves the court world.
    if (res.bounced || res.net !== 'none' || res.bounds !== 'none' || flight > MACHINE.maxFlight) dropBall('Prossima palla…');
  }
}

// --- Frame loop ----------------------------------------------------------------------------------------------
let prev = performance.now();
let acc = 0;
function frame(now: number): void {
  const real = Math.min(0.1, (now - prev) / 1000);
  prev = now;
  acc += real;
  while (acc >= DT) {
    stepSim(DT);
    acc -= DT;
  }
  ballView.update(ball.p.x, ball.p.y, ball.p.z, ball.w, real);
  playerView.update({
    t,
    x: px,
    z: pz,
    swingT,
    stroke: swingStroke,
    serveT: -1,
    ball: ball.p,
    incoming: feed === 'throw' && ball.v.x < 0,
    mood: 'none',
    moodT: 0,
    shot: swingShot,
    bounces,
    vx,
    surface,
  });
  applyCamera(stage.camera, cameraMode, { playerX: px, playerZ: pz, ball: ball.p }, surface);
  stage.renderer.render(stage.scene, stage.camera);
  requestAnimationFrame(frame);
}
setStatus('Pronto: la prima palla arriva tra poco');
requestAnimationFrame(frame);
