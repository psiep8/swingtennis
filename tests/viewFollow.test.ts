import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { applyCamera } from '../src/render/cameras.ts';
import { ViewCamera } from '../src/render/viewCamera.ts';
import { PLAYER, RENDER } from '../src/config.ts';

const ball = { x: 0, y: 1, z: 0 };
const newCam = () => new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 900);
const at = (x: number, z: number) => ({ playerX: x, playerZ: z, ball });

test('ViewCamera: Media and Lontana glide after the player (ease-in and ease-out), same at any frame rate', () => {
  const dt = 1 / 60;
  for (const mode of ['media', 'lontana'] as const) {
    const rig = new ViewCamera();
    const cam = newCam();
    rig.setMode(mode);
    rig.update(cam, dt, at(PLAYER.x, 0), 'hard');
    const c0 = newCam();
    applyCamera(c0, mode, at(PLAYER.x, 0));
    assert.ok(cam.position.distanceTo(c0.position) < 1e-9, `${mode}: first frame is the exact config pose`);
    // The player steps 2.5 m to the side (a normal move, below the teleport cut): the camera slides softly.
    const target = at(PLAYER.x, 2.5);
    const zs: number[] = [cam.position.z];
    for (let i = 0; i < 180; i++) {
      rig.update(cam, dt, target, 'hard');
      zs.push(cam.position.z);
    }
    const moved = zs.slice(1).map((z, i) => z - zs[i]!);
    const peak = Math.max(...moved);
    const zEnd = (mode === 'lontana' ? RENDER.views.lontana.pos.z : RENDER.cameraPos.z) + (mode === 'lontana' ? RENDER.views.lontana.follow.posZ : RENDER.views.media.follow.posZ) * 2.5;
    assert.ok(peak > 0.005, `${mode}: really follows the player sideways`);
    assert.ok(moved[0]! < peak * 0.2, `${mode}: soft start (${moved[0]!.toFixed(4)} m on frame 1, peak ${peak.toFixed(4)} m)`);
    assert.ok(moved.indexOf(peak) >= 5, `${mode}: speeds up after leaving (peak at frame ${moved.indexOf(peak)})`);
    assert.ok(Math.max(...moved.slice(-10)) < peak * 0.15, `${mode}: soft stop (last 10 frames slow down)`);
    assert.ok(zs.every((z) => z <= zEnd + 1e-9), `${mode}: no overshoot`);
    assert.ok(Math.abs(cam.position.z - zEnd) < 0.01, `${mode}: settles on the followed pose (${cam.position.z.toFixed(3)} vs ${zEnd.toFixed(3)})`);
    assert.ok(Math.abs(cam.position.z) > 0.4, `${mode}: moved away from the centre line`);
  }
  // Frame-rate independence: 15 steps of 1/30 s and 150 steps of 1/300 s give the same camera.
  const run = (steps: number, h: number): THREE.PerspectiveCamera => {
    const rig = new ViewCamera();
    const cam = newCam();
    rig.setMode('media');
    rig.update(cam, 0, at(PLAYER.x, 0), 'hard');
    for (let i = 0; i < steps; i++) rig.update(cam, h, at(PLAYER.x, 2.5), 'hard');
    return cam;
  };
  const c30 = run(15, 1 / 30);
  const c300 = run(150, 1 / 300);
  assert.ok(c30.position.distanceTo(c300.position) < 1e-6, 'same pose after the same time at 30 and 300 steps per second');
  assert.ok(Math.abs(c30.position.z - RENDER.cameraPos.z) > 0.2 && Math.abs(c30.position.z - (RENDER.cameraPos.z + RENDER.views.media.follow.posZ * 2.5)) > 0.05, 'after 0.5 s it is on its way, not snapped');
});

test('ViewCamera: snaps on view change, reset and big player jumps (new point); follows a running player without jumps', () => {
  const rig = new ViewCamera();
  const cam = newCam();
  rig.setMode('media');
  rig.update(cam, 1 / 60, at(PLAYER.x, 0), 'hard');
  // A running player (7 m/s = 0.117 m per frame at 60 fps) never triggers the teleport cut: the camera glides.
  let maxStep = 0;
  let prev = cam.position.clone();
  for (let i = 1; i <= 64; i++) {
    const z = Math.min(7.5, i * 0.117);
    rig.update(cam, 1 / 60, at(PLAYER.x, z), 'hard');
    maxStep = Math.max(maxStep, cam.position.distanceTo(prev));
    prev = cam.position.clone();
  }
  assert.ok(maxStep < 0.25, `no jump while the player runs (largest camera step ${maxStep.toFixed(3)} m)`);
  assert.ok(cam.position.z > 0.5, `camera is following the running player (z ${cam.position.z.toFixed(2)})`);
  // Big jump (the player is put back on the baseline for the new point): a hard cut, not a swoop.
  rig.update(cam, 1 / 60, at(PLAYER.x, -6), 'hard');
  const want = newCam();
  applyCamera(want, 'media', at(PLAYER.x, -6));
  assert.ok(cam.position.distanceTo(want.position) < 1e-9, 'teleport: landed on the pose at once');
  // Back to the baseline proper after a deep chase, 10 m away: again a cut.
  rig.update(cam, 1 / 60, at(-17, 2), 'hard');
  rig.update(cam, 1 / 60, at(PLAYER.x, 0), 'hard');
  applyCamera(want, 'media', at(PLAYER.x, 0));
  assert.ok(cam.position.distanceTo(want.position) < 1e-9, 'new point: landed on the serve pose at once');
  // New view: the next update is exactly the new view's pose (no swoop from Media to Lontana).
  rig.update(cam, 1 / 60, at(-12.35, 5), 'hard');
  rig.setMode('lontana');
  rig.update(cam, 1 / 60, at(-12.35, 5), 'hard');
  applyCamera(want, 'lontana', at(-12.35, 5));
  assert.ok(cam.position.distanceTo(want.position) < 1e-9, 'view change: exact Lontana pose at once');
  // reset() (new match) snaps back too.
  rig.update(cam, 1 / 60, at(-12.35, 5.2), 'hard');
  rig.reset();
  rig.update(cam, 1 / 60, at(PLAYER.x, 0), 'hard');
  applyCamera(want, 'lontana', at(PLAYER.x, 0));
  assert.ok(cam.position.distanceTo(want.position) < 1e-9, 'reset: exact pose at once');
  // Vicina and POV are attached to the player at once (no trailing), as before.
  for (const mode of ['vicina', 'pov'] as const) {
    rig.setMode(mode);
    rig.update(cam, 1 / 60, at(PLAYER.x, 0), 'hard');
    rig.update(cam, 1 / 60, at(-8, 2), 'hard');
    applyCamera(want, mode, at(-8, 2));
    assert.ok(cam.position.distanceTo(want.position) < 1e-9, `${mode}: follows at once`);
  }
});
