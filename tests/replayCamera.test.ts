// Replay shot 'spalla' («Dietro il giocatore»): one of the automatic shots (rotation REPLAY_SHOTS) shows the near
// player whole, head to feet, through the first step after the split and the turnaround at the end of the point,
// in every venue, and never leaves the tarpaulins.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { REPLAY_LABEL, REPLAY_SHOTS, applyReplayCamera } from '../src/render/cameras.ts';
import { COURT, PLAYER } from '../src/config.ts';
import type { SurfaceName } from '../src/sim/ball.ts';

const SURFACES: SurfaceName[] = ['hard', 'clay', 'grass', 'indoor'];
const newCam = () => new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 900);
const ballFar = { x: 8, y: 1.3, z: -3 }; // far on the other side: the camera must stay on the player, not chase it
const tarpOf = (s: SurfaceName): { x: number; z: number } => ({
  x: COURT.length / 2 + COURT.runBack[s] - COURT.tarpGap,
  z: COURT.doublesWidth / 2 + COURT.runSide[s] - COURT.tarpGap,
});
type At = { playerX: number; playerZ: number };
const ndc = (cam: THREE.PerspectiveCamera, x: number, y: number, z: number): { x: number; y: number } => {
  const p = new THREE.Vector3(x, y, z).project(cam);
  return { x: p.x, y: p.y };
};
const out = (p: { x: number; y: number }, margin = 0.1): boolean => Math.abs(p.x) > 1 - margin || Math.abs(p.y) > 1 - margin;
/** Player whole in frame (head 1,85 m, feet, and optionally the legs sweeping 0,95 m sideways) and large enough. */
const wholeInFrame = (cam: THREE.PerspectiveCamera, at: At, why: string, sweep = true): void => {
  const head = ndc(cam, at.playerX, 1.85, at.playerZ);
  const feet = ndc(cam, at.playerX, 0, at.playerZ);
  assert.ok(!out(head) && !out(feet), `${why}: head and feet in frame (${head.y.toFixed(2)}, ${feet.y.toFixed(2)})`);
  const frac = Math.abs(feet.y - head.y) / 2;
  assert.ok(frac >= 0.38, `${why}: player large (${frac.toFixed(2)} of the frame height)`);
  if (sweep) for (const dz of [-0.95, 0.95]) assert.ok(!out(ndc(cam, at.playerX, 0, at.playerZ + dz)), `${why}: leg at ${dz} m in frame`);
};
const spalla = (at: At): THREE.PerspectiveCamera => {
  const cam = newCam();
  applyReplayCamera(cam, 'spalla', { ...at, ball: ballFar }, 0.5, undefined);
  return cam;
};

test('replay shot spalla: automatic shot, whole near player in frame for first step and turnaround in every venue', () => {
  assert.ok(REPLAY_SHOTS.includes('spalla'), 'spalla is one of the automatic replay shots');
  assert.equal(REPLAY_LABEL.spalla, 'Dietro il giocatore');
  for (const s of SURFACES) {
    const tarp = tarpOf(s);
    // First step after the split (wide stance, then running right) and the turnaround at the end of the point.
    const spots: At[] = [
      { playerX: PLAYER.x, playerZ: 1.6 }, // split landing
      { playerX: PLAYER.x, playerZ: 2.3 }, // first step
      { playerX: PLAYER.x, playerZ: 3.5 }, // running stride
      { playerX: PLAYER.x + 1.5, playerZ: 4.8 }, // pushed in, dead ball
      { playerX: PLAYER.x + 1.5, playerZ: 6.0 }, // turnaround
      { playerX: PLAYER.x, playerZ: -4 }, // run to the other side
      { playerX: -17, playerZ: 2 }, // deep behind the baseline: pulls in, rises, slides aside
    ];
    for (const at of spots) {
      const cam = spalla(at);
      assert.ok(cam.position.x < at.playerX - 0.39, `${s}: camera behind the player`);
      assert.ok(cam.position.x > -tarp.x + 0.25, `${s}: camera in front of the back tarpaulin (${cam.position.x.toFixed(2)})`);
      assert.ok(Math.abs(cam.position.z) < tarp.z - 0.25, `${s}: camera inside the side tarpaulins (z ${cam.position.z.toFixed(2)})`);
      wholeInFrame(cam, at, `${s} z=${at.playerZ}`);
    }
  }
});

test('replay shot spalla: rides with the player, ignores the ball, keeps the whole player at the deepest spot', () => {
  for (const s of SURFACES) {
    const sp = PLAYER.space[s];
    const tarp = tarpOf(s);
    // Deepest spot (xMin) at the centre and at both side limits: the squeeze keeps the camera inside the tarpaulins
    // and behind the player, with head and feet still in frame (the 0.95 m leg sweep is checked at the baseline).
    for (const z of [-sp.zLimit, 0, sp.zLimit]) {
      const at = { playerX: sp.xMin, playerZ: z };
      const cam = spalla(at);
      assert.ok(cam.position.x > -tarp.x + 0.25 && cam.position.x < at.playerX - 0.39, `${s}: behind the player, in front of the back tarpaulin at xMin z=${z} (${cam.position.x.toFixed(2)})`);
      assert.ok(Math.abs(cam.position.z) < tarp.z - 0.25, `${s}: inside the side tarpaulins at xMin z=${z} (${cam.position.z.toFixed(2)})`);
      wholeInFrame(cam, at, `${s} xMin z=${z}`, false);
    }
    // Sideways follow: the camera moves with the player in z; the ball does not move it at all.
    const a = spalla({ playerX: PLAYER.x, playerZ: 0 });
    const b = spalla({ playerX: PLAYER.x, playerZ: 5 });
    const c = newCam();
    applyReplayCamera(c, 'spalla', { playerX: PLAYER.x, playerZ: 0, ball: { x: -10, y: 2.5, z: 6 } }, 0.5, undefined);
    assert.ok(b.position.z - a.position.z > 4.5, `${s}: camera follows the player sideways (${(b.position.z - a.position.z).toFixed(2)} m)`);
    assert.ok(c.position.equals(a.position) && c.quaternion.equals(a.quaternion), `${s}: the ball does not move the camera`);
    wholeInFrame(a, { playerX: PLAYER.x, playerZ: 0 }, `${s} baseline z=0`);
    wholeInFrame(b, { playerX: PLAYER.x, playerZ: 5 }, `${s} baseline z=5`);
  }
});

test('replay shot tv: broadcast framing high behind the near baseline, whole far court in frame in every venue', () => {
  assert.ok(REPLAY_SHOTS.includes('tv'), 'tv is one of the automatic replay shots');
  assert.equal(REPLAY_LABEL.tv, 'Ripresa TV');
  for (const s of SURFACES) {
    for (const u of [0, 0.5, 1]) {
      const cam = newCam();
      applyReplayCamera(cam, 'tv', { playerX: PLAYER.x, playerZ: 0, ball: { x: 8, y: 1.2, z: -3 } }, u, undefined);
      assert.ok(cam.position.x > -27 && cam.position.x < -21, `${s} u=${u}: camera high behind the near baseline (x ${cam.position.x.toFixed(2)})`);
      assert.ok(cam.position.y > 7.5, `${s} u=${u}: camera above the near stand and the court (y ${cam.position.y.toFixed(2)})`);
      assert.ok(Math.abs(cam.position.z) < 10, `${s} u=${u}: camera stays in the central broadcast box (z ${cam.position.z.toFixed(2)})`);
      for (const [x, z] of [[11.885, -5.485], [11.885, 5.485], [0, 0]] as const) {
        const p = ndc(cam, x, 0, z);
        assert.ok(Math.abs(p.x) < 0.95 && Math.abs(p.y) < 0.95, `${s} u=${u}: court point (${x}, ${z}) in frame (${p.x.toFixed(2)}, ${p.y.toFixed(2)})`);
      }
      // Slow crane drift: the camera moves a couple of metres sideways and rises slightly through the shot.
      if (u === 1) {
        const start = newCam();
        applyReplayCamera(start, 'tv', { playerX: PLAYER.x, playerZ: 0, ball: { x: 0, y: 1, z: 0 } }, 0, undefined);
        assert.ok(cam.position.distanceTo(start.position) > 2, `${s}: tv camera drifts slowly through the replay`);
      }
    }
  }
});
