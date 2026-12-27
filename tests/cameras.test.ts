import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CAMERA_LABEL, CAMERA_MODES, TV_SHOTS, TvCamera, applyCamera, type TvTarget } from '../src/render/cameras.ts';
import { COURT, PLAYER, RENDER } from '../src/config.ts';
import type { SurfaceName } from '../src/sim/ball.ts';
import { AI_X } from '../src/sim/ai.ts';

const ball = { x: 0, y: 1, z: 0 };
const newCam = () => new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 900);

test('views: four different views, and Lontana is the farthest, highest and longest-lens of them', () => {
  assert.deepEqual(CAMERA_MODES, ['lontana', 'media', 'vicina', 'pov']);
  assert.deepEqual(Object.keys(CAMERA_LABEL), CAMERA_MODES);
  const far = newCam();
  const mid = newCam();
  applyCamera(far, 'lontana', { playerX: PLAYER.x, playerZ: 0, ball });
  applyCamera(mid, 'media', { playerX: PLAYER.x, playerZ: 0, ball });
  assert.ok(far.position.x < mid.position.x, 'Lontana sits farther behind the baseline than Media');
  assert.ok(far.position.y > mid.position.y, 'Lontana sits higher than Media');
  assert.ok(far.fov < mid.fov, 'Lontana has the longer lens');
  assert.equal(far.position.x, RENDER.views.lontana.pos.x);
});

test('views: Media and Lontana follow the player gently (sideways and in depth); Vicina and POV follow him fully', () => {
  const at = (x: number, z: number) => ({ playerX: x, playerZ: z, ball });
  const dir = (cam: THREE.PerspectiveCamera): THREE.Vector3 => {
    const d = new THREE.Vector3();
    cam.getWorldDirection(d);
    return d;
  };
  // At the starting spot both far views are exactly their config pose (follow offset 0).
  const far0 = newCam();
  applyCamera(far0, 'lontana', at(PLAYER.x, 0));
  assert.deepEqual(far0.position.toArray(), [RENDER.views.lontana.pos.x, RENDER.views.lontana.pos.y, RENDER.views.lontana.pos.z]);
  const mid0 = newCam();
  applyCamera(mid0, 'media', at(PLAYER.x, 0));
  assert.deepEqual(mid0.position.toArray(), [RENDER.cameraPos.x, RENDER.cameraPos.y, RENDER.cameraPos.z]);
  assert.equal(far0.fov, RENDER.views.lontana.fov);
  assert.equal(mid0.fov, RENDER.cameraFov);
  for (const mode of ['lontana', 'media'] as const) {
    const base = mode === 'lontana' ? far0 : mid0;
    const right = newCam();
    const left = newCam();
    applyCamera(right, mode, at(PLAYER.x, 5));
    applyCamera(left, mode, at(PLAYER.x, -5));
    assert.ok(right.position.z > base.position.z + 0.5, `${mode} slides right with the player`);
    assert.ok(left.position.z < base.position.z - 0.5, `${mode} slides left with the player`);
    assert.ok(right.position.z - base.position.z < 5, `${mode} moves sideways less than the player`);
    assert.ok(dir(right).z > 0.02 && dir(left).z < -0.02, `${mode} pans toward the player (${dir(right).z.toFixed(3)}, ${dir(left).z.toFixed(3)})`);
    // In depth: toward the net it moves forward and aims forward; behind the baseline it backs up and aims closer.
    const near = newCam();
    const deep = newCam();
    applyCamera(near, mode, at(-3, 0));
    applyCamera(deep, mode, at(PLAYER.x - 5, 0));
    assert.ok(near.position.x > base.position.x + 0.5, `${mode} moves forward with the player`);
    assert.ok(deep.position.x < base.position.x - 0.3, `${mode} backs up with the player`);
    assert.ok(dir(near).x > dir(base).x + 0.005 && dir(deep).x < dir(base).x - 0.005, `${mode} aims up and down the court with the player`);
    assert.ok(Math.hypot(near.position.x - base.position.x, near.position.z - base.position.z) < 5.5, `${mode} moves less than the player in depth`);
    assert.ok(dir(deep).y < dir(base).y - 0.01, `${mode} looks lower when the player backs up behind the baseline`);
  }
  const nearA = newCam();
  const nearB = newCam();
  applyCamera(nearA, 'vicina', at(PLAYER.x, 0));
  applyCamera(nearB, 'vicina', at(-8, 2));
  assert.ok(nearB.position.x - nearA.position.x > 4, 'Vicina moves forward with the player');
  assert.ok(nearB.position.z > nearA.position.z, 'Vicina moves sideways with the player');
  const povA = newCam();
  const povB = newCam();
  applyCamera(povA, 'pov', at(PLAYER.x, 0));
  applyCamera(povB, 'pov', at(-8, 2));
  assert.ok(Math.abs(povA.position.y - 1.62) < 1e-9, 'POV is at eye height');
  assert.ok(Math.abs(povB.position.x - povA.position.x - 4.35) < 1e-9, 'POV follows the player in depth');
  assert.ok(Math.abs(povB.position.z - povA.position.z - 2) < 1e-9, 'POV follows the player sideways');
  assert.equal(povA.fov, 62);
  assert.equal(newCam().fov, RENDER.cameraFov);
});

test('A6: Vicina stays in front of the tarpaulin when the player backs up, and rises a little to keep him in view', () => {
  const ball = new THREE.Vector3(0, 1, 0);
  for (const s of ['hard', 'clay', 'grass', 'indoor'] as const) {
    const sp = PLAYER.space[s];
    const tarpX = COURT.length / 2 + COURT.runBack[s] - COURT.tarpGap;
    const mid = new THREE.PerspectiveCamera();
    applyCamera(mid, 'vicina', { playerX: -6, playerZ: 0, ball }, s);
    const deep = new THREE.PerspectiveCamera();
    applyCamera(deep, 'vicina', { playerX: sp.xMin, playerZ: 0, ball }, s);
    assert.ok(deep.position.x > -tarpX, `${s}: camera at ${deep.position.x.toFixed(2)} stays in front of the tarpaulin at -${tarpX.toFixed(2)}`);
    assert.ok(deep.position.x < sp.xMin, `${s}: camera still behind the player`);
    assert.ok(deep.position.y > mid.position.y + 0.2, `${s}: camera rises when squeezed (${mid.position.y.toFixed(2)} -> ${deep.position.y.toFixed(2)})`);
    // In the open (player near the net) the view is exactly the normal one: 3.3 m behind, 1.62 m high.
    const open = new THREE.PerspectiveCamera();
    applyCamera(open, 'vicina', { playerX: -3, playerZ: 0, ball }, s);
    assert.ok(Math.abs(open.position.x - (-3 - RENDER.views.vicina.behind)) < 1e-6, `${s}: normal distance when there is room`);
  }
});

test('views: Media and Lontana keep the player in frame everywhere he can go, inside the venue limits', () => {
  const SU: SurfaceName[] = ['hard', 'clay', 'grass', 'indoor'];
  for (const s of SU) {
    const sp = PLAYER.space[s];
    for (const mode of ['lontana', 'media'] as const) {
      const f = mode === 'lontana' ? RENDER.views.lontana.follow : RENDER.views.media.follow;
      const cam = newCam();
      for (const x of [sp.xMin, sp.xMin + 4, PLAYER.x, -8, -4, PLAYER.xMax] as number[]) {
        for (const z of [-sp.zLimit, -sp.zLimit / 2, 0, sp.zLimit / 2, sp.zLimit] as number[]) {
          applyCamera(cam, mode, { playerX: x, playerZ: z, ball }, s);
          const px = cam.position.x;
          assert.ok(px >= f.xMin - 1e-9 && px <= f.xMax + 1e-9, `${mode} ${s}: camera x ${px.toFixed(2)} inside [${f.xMin}, ${f.xMax}]`);
          assert.ok(Math.abs(cam.position.z) < 4, `${mode} ${s}: camera stays near the centre line`);
          assert.ok(px < x - 4, `${mode} ${s}: camera stays behind the player`);
          for (const y of [0, 1.8]) {
            const p = new THREE.Vector3(x, y, z).project(cam);
            assert.ok(Math.abs(p.x) <= 0.92 && p.y >= -0.92 && p.y <= 0.92, `${mode} ${s} at (${x}, ${z}) y=${y}: player on screen (${p.x.toFixed(2)}, ${p.y.toFixed(2)})`);
          }
        }
      }
    }
    // Media stays behind the tarpaulin line of every venue; Lontana stays inside the indoor hall (near wall at x -48.6).
    const tarpX = COURT.length / 2 + COURT.runBack[s] - COURT.tarpGap;
    const mid = newCam();
    applyCamera(mid, 'media', { playerX: PLAYER.space[s].xMin, playerZ: 0, ball }, s);
    assert.ok(mid.position.x < -tarpX, `${s}: Media at the deepest chase stays behind the tarpaulin (${mid.position.x.toFixed(2)} < ${(-tarpX).toFixed(2)})`);
    const far = newCam();
    applyCamera(far, 'lontana', { playerX: PLAYER.space[s].xMin, playerZ: 0, ball }, s);
    assert.ok(far.position.x > -48.6 + 1.5, `${s}: Lontana stays inside the hall (${far.position.x.toFixed(2)})`);
  }
});

// ---- Tappa 3: TV camera model ----
const TV_SURFACES: SurfaceName[] = ['hard', 'clay', 'grass', 'indoor'];
const tvTarget = (playerX: number, playerZ: number, ball = { x: 0, y: 1, z: 0 }): TvTarget => ({ playerX, playerZ, ball, serverX: playerX, serverZ: playerZ });
const settle = (tv: TvCamera, cam: THREE.PerspectiveCamera, target: TvTarget, surface: SurfaceName, seconds = 6): void => {
  for (let i = 0; i < Math.round(seconds * 30); i++) tv.update(cam, 1 / 30, target, surface);
};
const ndc = (cam: THREE.PerspectiveCamera, x: number, y: number, z: number): { x: number; y: number } => {
  const v = new THREE.Vector3(x, y, z).project(cam);
  return { x: v.x, y: v.y };
};
const inFrame = (p: { x: number; y: number }, margin = 0): boolean => Math.abs(p.x) <= 1 - margin && Math.abs(p.y) <= 1 - margin;

test('TV shots (Tappa 3): alta frames the whole court from a fixed high spot behind the near baseline, only panning and zooming', () => {
  assert.deepEqual(TV_SHOTS, ['alta', 'bassa', 'spalla']);
  for (const s of TV_SURFACES) {
    const tv = new TvCamera();
    tv.cut('alta');
    const cam = newCam();
    tv.update(cam, 0, tvTarget(PLAYER.x, 0), s);
    const fixed = cam.position.clone();
    assert.ok(fixed.x < -COURT.length / 2 - 10 && fixed.y > 7 && Math.abs(fixed.z) < 0.01, `${s}: alta sits high behind the near baseline on the centre line`);
    assert.equal(cam.fov, RENDER.tv.alta.fov, 'level ball at the centre: base lens');
    let nearFov = 0;
    let farFov = 0;
    for (const bx of [-11.885, 0, 11.885]) {
      for (const bz of [-4.5, 0, 4.5]) {
        settle(tv, cam, tvTarget(PLAYER.x, 0, { x: bx, y: bx > 0 ? 2.5 : 1, z: bz }), s, 4);
        assert.ok(cam.position.equals(fixed), `${s}: alta never moves, it only pans and zooms`);
        if (bx < 0) nearFov = cam.fov;
        if (bx > 0) farFov = cam.fov;
        for (const [cx, cz] of [[-11.885, -5.485], [-11.885, 5.485], [11.885, -5.485], [11.885, 5.485]] as const) {
          const p = ndc(cam, cx, 0, cz);
          assert.ok(inFrame(p, 0.01), `${s}: court corner (${cx}, ${cz}) out of frame with the ball at x=${bx} z=${bz}: ${p.x.toFixed(2)}, ${p.y.toFixed(2)}`);
        }
      }
    }
    assert.ok(nearFov > farFov + 0.5, `${s}: the lens zooms with the ball (${nearFov.toFixed(1)} degrees near, ${farFov.toFixed(1)} far)`);
  }
});

test('TV shots (Tappa 3): spalla shows the near player large, head to feet; bassa is a 1 m camera in front of the tarpaulin', () => {
  for (const s of TV_SURFACES) {
    const tarpZ = COURT.doublesWidth / 2 + COURT.runSide[s] - COURT.tarpGap;
    const tarpX = COURT.length / 2 + COURT.runBack[s] - COURT.tarpGap;
    // bassa: 1.00 m high beside the net, in front of the tarpaulin in every venue, server in frame.
    const low = new TvCamera();
    low.cut('bassa');
    const lowCam = newCam();
    low.update(lowCam, 0, tvTarget(PLAYER.x, 0), s);
    assert.ok(Math.abs(lowCam.position.y - 1.0) < 1e-9, 'low side camera at 1.00 m');
    assert.ok(lowCam.position.z > -tarpZ && lowCam.position.z < 0, `${s}: bassa stands in front of the tarpaulin (z ${lowCam.position.z})`);
    for (const [sx, sz] of [[PLAYER.x, 1.3], [-6, 2], [AI_X, -1.3]] as const) {
      settle(low, lowCam, { playerX: PLAYER.x, playerZ: 0, ball: { x: 0, y: 1, z: 0 }, serverX: sx, serverZ: sz }, s, 6);
      for (const y of [0, 1.8]) assert.ok(inFrame(ndc(lowCam, sx, y, sz), 0.02), `${s}: bassa keeps the server in frame (${sx}, ${y}, ${sz})`);
    }
    // spalla: behind the near player, head to feet, about a third of the frame.
    const sh = new TvCamera();
    sh.cut('spalla');
    const shCam = newCam();
    for (const [px, pz] of [[PLAYER.x, 0], [PLAYER.x, 4], [PLAYER.x, -6], [-14.5, 2]] as const) {
      settle(sh, shCam, tvTarget(px, pz), s, 6);
      const head = ndc(shCam, px, 1.8, pz);
      const feet = ndc(shCam, px, 0, pz);
      const frac = Math.abs(feet.y - head.y) / 2;
      assert.ok(inFrame(head, 0.02) && inFrame(feet, 0.01), `${s}: spalla frames the player head to feet at x=${px} z=${pz} (head ${head.y.toFixed(2)}, feet ${feet.y.toFixed(2)})`);
      assert.ok(frac >= 0.25, `${s}: near player large in spalla (${frac.toFixed(2)} of the frame height)`);
      assert.ok(shCam.position.x > -tarpX && shCam.position.y >= 1.0, `${s}: spalla stays in front of the tarpaulin and above 1 m`);
    }
    // Backed up to the tarpaulin the camera still stays in front of the cloth.
    settle(sh, shCam, tvTarget(PLAYER.space[s].xMin, 0), s, 6);
    assert.ok(shCam.position.x > -tarpX, `${s}: spalla at xMin stays in front of the tarpaulin (${shCam.position.x.toFixed(2)} > ${(-tarpX).toFixed(2)})`);
  }
});

test('TV shots (Tappa 3): moves are damped the same at any frame rate, cuts are hard, shake is light and dies out', () => {
  const start = () => {
    const tv = new TvCamera();
    tv.cut('alta');
    const cam = newCam();
    tv.update(cam, 0, tvTarget(PLAYER.x, 0), 'hard');
    return { tv, cam };
  };
  const target = tvTarget(PLAYER.x, 0, { x: -11.885, y: 1, z: 4.5 }); // near ball: the lens widens
  // One frame of 1/30 s and ten frames of 1/300 s give the same lens (exponential damping is frame-rate independent).
  const a = start();
  a.tv.update(a.cam, 1 / 30, target, 'hard');
  const b = start();
  for (let i = 0; i < 10; i++) b.tv.update(b.cam, 1 / 300, target, 'hard');
  assert.ok(Math.abs(a.cam.fov - b.cam.fov) < 1e-6, 'same lens after the same time at 30 and 300 steps per second');
  assert.ok(a.cam.fov > RENDER.tv.alta.fov + 0.05 && a.cam.fov < RENDER.tv.alta.fov + RENDER.tv.alta.zoom - 0.05, 'damped, not snapped: the zoom is on its way');
  const settled = start();
  settle(settled.tv, settled.cam, target, 'hard', 6);
  assert.ok(Math.abs(settled.cam.fov - (RENDER.tv.alta.fov + RENDER.tv.alta.zoom)) < 0.02, 'converges to the wide near-ball lens');
  // Hard cut: the first frame after cut() is already the new shot, no swoop from the old one.
  const cut = new TvCamera();
  cut.cut('alta');
  const c = newCam();
  cut.update(c, 0, target, 'hard');
  cut.cut('bassa');
  cut.update(c, 1 / 60, target, 'hard');
  assert.ok(Math.abs(c.position.x - RENDER.tv.bassa.x) < 1e-9 && Math.abs(c.position.y - RENDER.tv.bassa.y) < 1e-9 && Math.abs(c.position.z - RENDER.tv.bassa.z) < 1e-9, 'hard cut lands on the new shot at once');
  // Shake: a kick bends the view by a tiny angle (at most shake.deg plus a little pitch) and dies out.
  const calm = new TvCamera();
  calm.cut('bassa');
  const calmCam = newCam();
  settle(calm, calmCam, tvTarget(PLAYER.x, 0), 'hard', 1);
  const kicked = new TvCamera();
  kicked.cut('bassa');
  const kickedCam = newCam();
  settle(kicked, kickedCam, tvTarget(PLAYER.x, 0), 'hard', 1);
  kicked.kick(1);
  kicked.update(kickedCam, 1 / 60, tvTarget(PLAYER.x, 0), 'hard');
  const dir1 = new THREE.Vector3();
  calmCam.getWorldDirection(dir1);
  const dir2 = new THREE.Vector3();
  kickedCam.getWorldDirection(dir2);
  const deg = THREE.MathUtils.radToDeg(dir1.angleTo(dir2));
  assert.ok(deg > 0.001 && deg <= RENDER.tv.shake.deg * 1.5, `light shake (${deg.toFixed(4)} degrees)`);
  for (let i = 0; i < 120; i++) kicked.update(kickedCam, 1 / 60, tvTarget(PLAYER.x, 0), 'hard');
  kickedCam.getWorldDirection(dir2);
  assert.ok(dir1.angleTo(dir2) < 1e-6, 'shake dies out');
});

test('TV shots: bassa eases in and out of its pan (soft start, soft stop, no overshoot, same at any frame rate)', () => {
  const dirOf = (cam: THREE.PerspectiveCamera): THREE.Vector3 => {
    const d = new THREE.Vector3();
    cam.getWorldDirection(d);
    return d;
  };
  const poseOf = (target: TvTarget): THREE.Vector3 => {
    const tv = new TvCamera();
    tv.cut('bassa');
    const cam = newCam();
    tv.update(cam, 0, target, 'hard');
    return dirOf(cam);
  };
  const A = tvTarget(PLAYER.x, 0);
  const B = { ...A, serverZ: 3.2 }; // the server walks across to the other side: the camera must pan
  const dirA = poseOf(A);
  const dirB = poseOf(B);
  const total = THREE.MathUtils.radToDeg(dirA.angleTo(dirB));
  const start = (): { tv: TvCamera; cam: THREE.PerspectiveCamera } => {
    const tv = new TvCamera();
    tv.cut('bassa');
    const cam = newCam();
    tv.update(cam, 0, A, 'hard');
    return { tv, cam };
  };
  const { tv, cam } = start();
  const steps: number[] = [];
  const zs: number[] = [];
  for (let i = 0; i < 150; i++) {
    const before = dirOf(cam);
    tv.update(cam, 1 / 60, B, 'hard');
    const now = dirOf(cam);
    steps.push(THREE.MathUtils.radToDeg(before.angleTo(now)));
    zs.push(now.z);
  }
  const maxStep = Math.max(...steps);
  const peak = steps.indexOf(maxStep);
  assert.ok(steps[0]! < total * 0.012, `soft start: first pan step ${steps[0]!.toFixed(3)}° of ${total.toFixed(2)}° (old ease: ${(total * 0.054).toFixed(3)}°)`);
  assert.ok(peak >= 5, `the pan speeds up after leaving (peak at frame ${peak})`);
  assert.ok(maxStep < total * 0.05, `gentler than the old exponential ease (peak step ${maxStep.toFixed(3)}°)`);
  assert.ok(Math.max(...steps.slice(-10)) < maxStep * 0.02, 'soft stop: the pan creeps into place');
  assert.ok(zs.every((z, i) => i === 0 || z >= zs[i - 1]! - 1e-12), 'pans one way only (no overshoot)');
  assert.ok(dirOf(cam).z <= dirB.z + 1e-9 && THREE.MathUtils.radToDeg(dirOf(cam).angleTo(dirB)) < 0.05, 'arrives on the server');
  // Same pan after the same time at 30 and 300 steps per second (exact spring), and really on its way after 1/30 s.
  const a = start();
  const b = start();
  a.tv.update(a.cam, 1 / 30, B, 'hard');
  for (let i = 0; i < 10; i++) b.tv.update(b.cam, 1 / 300, B, 'hard');
  assert.ok(dirOf(a.cam).angleTo(dirOf(b.cam)) < 1e-6, 'frame-rate independent');
  assert.ok(THREE.MathUtils.radToDeg(dirOf(a.cam).angleTo(dirA)) > 0.05 && THREE.MathUtils.radToDeg(dirOf(a.cam).angleTo(dirB)) > 1, 'moving after the first frame, not snapped');
});
