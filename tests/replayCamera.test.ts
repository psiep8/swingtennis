// Replay shots: one of the automatic shots (rotation REPLAY_SHOTS) shows the near player whole, head to feet,
// through the first step after the split and the turnaround at the end of the point, in every venue.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { REPLAY_LABEL, REPLAY_SHOTS, applyReplayCamera } from '../src/render/cameras.ts';
import { COURT, PLAYER } from '../src/config.ts';
import type { SurfaceName } from '../src/sim/ball.ts';

const SURFACES: SurfaceName[] = ['hard', 'clay', 'grass', 'indoor'];
const newCam = () => new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 900);
const ball = { x: 0, y: 1, z: 0 };
type Spot = { playerX: number; playerZ: number; ball: { x: number; y: number; z: number } };
const ndc = (cam: THREE.PerspectiveCamera, x: number, y: number, z: number): { x: number; y: number } => {
  const p = new THREE.Vector3(x, y, z).project(cam);
  return { x: p.x, y: p.y };
};
const out = (p: { x: number; y: number }, margin = 0.1): boolean => Math.abs(p.x) > 1 - margin || Math.abs(p.y) > 1 - margin;

test('replay shot spalla: the whole near player in frame, from behind him, in the automatic rotation', () => {
  assert.ok(REPLAY_SHOTS.includes('spalla'), 'spalla is one of the automatic replay shots');
  assert.equal(Object.keys(REPLAY_LABEL).length, REPLAY_SHOTS.length);
  for (const s of SURFACES) {
    const tarpX = COURT.length / 2 + COURT.runBack[s] - COURT.tarpGap;
    const tarpZ = COURT.doublesWidth / 2 + COURT.runSide[s] - COURT.tarpGap;
    // First step after the split (wide stance, then running to the right) and the turnaround at the end of the point.
    // The ball is far away in most spots: the camera must stay on the player, not chase the ball.
    const spots: Spot[] = [
      { playerX: PLAYER.x, playerZ: 1.6, ball: { x: 8, y: 1.3, z: -3 } }, // split landing, ball on the far side
      { playerX: PLAYER.x, playerZ: 2.3, ball: { x: -9, y: 0.4, z: 4.2 } }, // first step
      { playerX: PLAYER.x, playerZ: 3.5, ball: { x: -6.5, y: 0.3, z: 5.6 } }, // running stride
      { playerX: PLAYER.x + 1.5, playerZ: 4.8, ball: { x: 9, y: 0.9, z: 2 } }, // pushed in, dead ball far
      { playerX: PLAYER.x + 1.5, playerZ: 5.2, ball: { x: 10, y: 0.2, z: -4 } }, // turnaround at point end
      { playerX: PLAYER.x, playerZ: -4, ball: { x: 7, y: 1.1, z: 4 } }, // run to the other side
      { playerX: -17, playerZ: 2, ball: { x: 5, y: 1, z: -2 } }, // deep behind the baseline
    ];
    for (const at of spots) {
      for (const u of [0, 0.5, 1]) {
        const cam = newCam();
        applyReplayCamera(cam, 'spalla', at, u, undefined, s);
        assert.ok(cam.position.x < at.playerX - 1.0, `${s}: camera behind the player`);
        assert.ok(cam.position.x > -tarpX, `${s}: camera in front of the back tarpaulin (${cam.position.x.toFixed(2)})`);
        assert.ok(Math.abs(cam.position.z) < tarpZ, `${s}: camera inside the side tarpaulins (z ${cam.position.z.toFixed(2)})`);
        const head = ndc(cam, at.playerX, 1.85, at.playerZ);
        const feet = ndc(cam, at.playerX, 0, at.playerZ);
        assert.ok(!out(head) && !out(feet), `${s} z=${at.playerZ}: head and feet in frame (${head.y.toFixed(2)}, ${feet.y.toFixed(2)})`);
        const frac = Math.abs(feet.y - head.y) / 2;
        assert.ok(frac >= 0.38, `${s} z=${at.playerZ}: player whole and large (${frac.toFixed(2)} of the frame height)`);
        // The legs sweep up to ~0.95 m sideways in the turnaround: both feet stay in frame too.
        for (const dz of [-0.95, 0.95]) {
          const p = ndc(cam, at.playerX, 0, at.playerZ + dz);
          assert.ok(!out(p), `${s} z=${at.playerZ}: leg at ${dz} m in frame (${p.x.toFixed(2)}, ${p.y.toFixed(2)})`);
        }
      }
    }
  }
});

test('replay shot spalla: rides with the player and stays inside the tarpaulins even at the deepest spot', () => {
  for (const s of SURFACES) {
    const sp = PLAYER.space[s];
    const tarpX = COURT.length / 2 + COURT.runBack[s] - COURT.tarpGap;
    const tarpZ = COURT.doublesWidth / 2 + COURT.runSide[s] - COURT.tarpGap;
    for (const z of [-sp.zLimit, 0, sp.zLimit]) {
      const cam = newCam();
      applyReplayCamera(cam, 'spalla', { playerX: sp.xMin, playerZ: z, ball }, 0.5, undefined, s);
      assert.ok(cam.position.x > -tarpX + 0.25, `${s}: camera in front of the back tarpaulin at xMin (${cam.position.x.toFixed(2)})`);
      assert.ok(Math.abs(cam.position.z) < tarpZ - 0.25, `${s}: camera inside the side tarpaulins at xMin z=${z} (${cam.position.z.toFixed(2)})`);
    }
    const a = newCam();
    const b = newCam();
    applyReplayCamera(a, 'spalla', { playerX: PLAYER.x, playerZ: 0, ball }, 0.5, undefined, s);
    applyReplayCamera(b, 'spalla', { playerX: PLAYER.x, playerZ: 5, ball }, 0.5, undefined, s);
    assert.ok(b.position.z - a.position.z > 4.5, `${s}: camera follows the player sideways (${(b.position.z - a.position.z).toFixed(2)} m)`);
    for (const [cam, z] of [[a, 0], [b, 5]] as const) {
      for (const y of [0, 1.85]) assert.ok(!out(ndc(cam, PLAYER.x, y, z)), `${s}: player in frame at z=${z}, y=${y}`);
    }
  }
});
