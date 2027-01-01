import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { VENUES } from '../src/render/venues/index.ts';
import { applyReplayCamera } from '../src/render/cameras.ts';
import { insideBowl } from '../src/render/bowlPlan.ts';
import { CATINO_CLUB, CATINO_HEDGES, CATINO_LAMPS } from '../src/render/hardClub.ts';

const RIM = 15.65; // top of the Grande catino back wall after the two-ring change (wallTop in bowl.ts)

test('Grande catino club house (Tappa 12): photo materials, lit windows, point glow, 3D hedges from hedges.ts', () => {
  const hc = readFileSync('src/render/hardClub.ts', 'utf8');
  assert.ok(hc.includes("loadPbrKinds(base, ['brick', ...CLUB_KINDS] as PbrKind[])"), 'loads the brick photo plus the club sets');
  for (const k of ['brick', 'plaster', 'stone', 'slate', 'planks', 'concrete']) assert.ok(hc.includes(`pbrMaterial(lib, '${k}'`), `photo material ${k}`);
  assert.equal((hc.match(/pbrMaterial\(lib, 'planks'/g) ?? []).length, 3, 'white boards, green trim and timber door from the planks photo');
  assert.ok(hc.includes('boxUV(') && !/vertexColors: true/.test(hc), 'UVs projected in metres, no flat vertex colours');
  assert.ok(hc.includes("house.name = 'catino-club-house'") && hc.includes('mesh.name = `catino-club-house-${b}`'), 'one mesh per material in the catino-club-house group');
  assert.ok(hc.includes('emissive: 0xffb055') && hc.includes('emissive: 0xffcf8a'), 'warm lit panes and lamps');
  assert.ok(hc.includes('new THREE.PointLight(0xffc98a') && hc.includes("glow.name = 'catino-club-glow'") && hc.includes('for (const z of [-32.6, -18.4])'), 'two warm forecourt glow lights');
  assert.ok(hc.includes("buildHedgeBlocks(CATINO_HEDGES, base, 'catino-hedges', 4471)"), 'parterre hedges built by the shared 3D hedge builder');
  const h = readFileSync('src/render/hedges.ts', 'utf8');
  assert.ok(h.includes('export async function buildHedgeBlocks(blocks: HedgeBlock[], base: string, name: string, seed = 9173)'), 'buildHedgeBlocks exported');
  assert.ok(h.includes("buildHedgeBlocks(blocks, base, 'club-hedges', 9173)"), 'garden club hedges unchanged through the same builder');
  const stands = readFileSync('src/render/stands.ts', 'utf8');
  assert.ok(stands.includes("import { addCatinoClub } from './hardClub.ts'") && stands.includes("if (lm.includes('hardclub')) await addCatinoClub(court, base, pbr);"), 'stands.ts builds it for the hard landmark');
  assert.ok(VENUES.hard.landmarks.includes('hardclub'), 'hardclub landmark on the Grande catino');
  for (const s of ['clay', 'grass', 'indoor'] as const) assert.ok(!VENUES[s].landmarks.includes('hardclub'), `${s}: no hardclub`);
});

test('Grande catino site: the house stands behind the far stand, outside the bowl, inside the skyline ring', () => {
  const C = CATINO_CLUB;
  const x0 = C.cx - C.dx / 2, x1 = C.cx + C.dx / 2, z0 = C.cz - C.dz / 2, z1 = C.cz + C.dz / 2;
  const PL = C.plaza;
  for (const [x, z] of [[x0, z0], [x0, z1], [x1, z0], [x1, z1], [PL.x0, PL.z0], [PL.x0, PL.z1], [PL.x1, PL.z0], [PL.x1, PL.z1]] as const) {
    assert.ok(!insideBowl('oval', x, z), `(${x}, ${z}) is outside the bowl`);
  }
  assert.ok(x0 > 44, 'façade behind the outer rim of the lower two-ring far stand (x 43.6)');
  assert.ok(PL.x1 === x0, 'the plaza ends at the façade');
  assert.ok(C.eave > RIM && C.ridge > RIM, 'the two-storey club house now rises above the lower two-ring far stand');
  assert.ok(C.tower.top > 25.5 && C.tower.apex > 28, 'belvedere rises clear above the rim');
  const far = Math.hypot(x1, z0);
  assert.ok(far < 100, `house far corner at ${far.toFixed(1)} m, inside the skyline ring (r 104)`);
});

test('Grande catino forecourt: hedges and lamps stay on the plaza, clear of porch, steps, path and each other', () => {
  const C = CATINO_CLUB, P = C.porch, PL = C.plaza;
  const pcz = (P.z0 + P.z1) / 2;
  const path = { x0: 55.3, x1: 60.5, z0: pcz - 1.6, z1: pcz + 1.6 }; // stone path, 3.2 m wide
  const steps = { x0: P.x0 - 0.41 - 2 * 0.38, x1: P.x0, z0: pcz - 2.6, z1: pcz + 2.6 }; // three steps, 5.2 m wide
  const porch = { x0: P.x0 - 0.05, x1: P.x1 + 0.1, z0: P.z0, z1: P.z1 };
  const hit = (a: { x0: number; x1: number; z0: number; z1: number }, b: { x0: number; x1: number; z0: number; z1: number }): boolean =>
    a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0;
  assert.equal(CATINO_HEDGES.length, 4, 'two long beds by the path and two short beds against the façade');
  for (const b of CATINO_HEDGES) {
    assert.ok(b.h >= 0.9 && b.h <= 1.5, 'clipped parterre height');
    const r = { x0: b.x - b.w / 2, x1: b.x + b.w / 2, z0: b.z - b.d / 2, z1: b.z + b.d / 2 };
    assert.ok(r.x0 >= PL.x0 && r.x1 <= PL.x1 && r.z0 >= PL.z0 && r.z1 <= PL.z1, 'hedge inside the plaza');
    assert.ok(!hit(r, steps) && !hit(r, porch) && !hit(r, path), 'hedge clear of steps, porch and path');
  }
  assert.equal(CATINO_LAMPS.length, 4);
  for (const [lx, lz] of CATINO_LAMPS) {
    const r = 0.3;
    const lamp = { x0: lx - r, x1: lx + r, z0: lz - r, z1: lz + r };
    assert.ok(lamp.x0 >= PL.x0 + 0.2 && lamp.x1 <= PL.x1 && lamp.z0 >= PL.z0 + 0.3 && lamp.z1 <= PL.z1 - 0.3, 'lamp inside the plaza');
    assert.ok(!hit(lamp, path) && !hit(lamp, steps) && !hit(lamp, porch), 'lamp clear of path, steps and porch');
    for (const b of CATINO_HEDGES) {
      assert.ok(!hit(lamp, { x0: b.x - b.w / 2, x1: b.x + b.w / 2, z0: b.z - b.d / 2, z1: b.z + b.d / 2 }), 'lamp clear of every hedge');
    }
  }
});

test('Grande catino backdrop (Tappa 12): four real Poly Haven trees frame the forecourt, in dusk tones', () => {
  const src = readFileSync('src/render/backdrop.ts', 'utf8');
  const i = src.indexOf("if (surface === 'hard') {");
  const j = src.indexOf("} else if (surface === 'clay') {");
  assert.ok(i > 0 && j > i, 'hard branch found');
  const hard = src.slice(i, j);
  for (const f of ['olive-tree-lo.glb', 'tree-01-lo.glb']) {
    assert.ok(hard.includes(`nat('${f}')`), `hard backdrop loads ${f}`);
    assert.ok(existsSync(`public/models/nature/${f}`), `${f} exists`);
  }
  assert.ok(hard.includes("grove(group, olive, 'olive'") && hard.includes("grove(group, t01, 'tree01'"), 'two olive trees and two tree-01 trees');
  assert.ok(!/grove\(group[^)]*0x[0-9a-f]{6}/i.test(hard), 'no flat hex tint on the real trees');
  const C = CATINO_CLUB;
  const spots: [number, number][] = [[58.5, -42.3], [62.5, -8.5], [67.5, -42.5], [70.5, -8.0]];
  for (const [x, z] of spots) {
    assert.ok(hard.includes(`x: ${x.toFixed(1)}, z: ${z.toFixed(1)}`), `tree at (${x}, ${z})`);
    assert.ok(!insideBowl('oval', x, z), `tree (${x}, ${z}) outside the bowl`);
    const inHouse = x > C.cx - C.dx / 2 - 1 && x < C.cx + C.dx / 2 + 1 && z > C.cz - C.dz / 2 - 1 && z < C.cz + C.dz / 2 + 1;
    const inPlaza = x > C.plaza.x0 - 1 && x < C.plaza.x1 && z > C.plaza.z0 - 1 && z < C.plaza.z1 + 1;
    assert.ok(!inHouse && !inPlaza, `tree (${x}, ${z}) clear of the house and the plaza`);
  }
  assert.ok(src.includes('leafLook: { lift?: number; tint?: [number, number, number] } = {}'), 'grove takes an optional leaf look');
  assert.ok(src.includes('const lift = leafLook.lift ?? 1.16;') && src.includes('const tint = leafLook.tint ?? [0.9, 1.1, 0.76];'), 'garden trees keep their daylight default look');
});

test('Grande catino replay orbit (Tappa 12): r 86 y 40 keeps the full big screen and the club house in frame', () => {
  const ov = VENUES.hard.overview!;
  assert.ok(ov.r >= 80 && ov.y >= 38, 'wider and higher orbit');
  assert.ok(ov.a && ov.a[0] < -3.5 && ov.a[1] > -2.8, 'sweep over the low near end');
  const cam = new THREE.PerspectiveCamera(44, 16 / 9, 0.1, 900);
  const at = { playerX: 0, playerZ: 0, ball: { x: 0, y: 1, z: 0 } };
  const C = CATINO_CLUB;
  const tx = C.tower.cx - C.tower.dx / 2; // belvedere front wall
  for (const u of [0, 0.25, 0.5, 0.75, 1]) {
    applyReplayCamera(cam, 'venue', at, u, ov);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
    cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    assert.ok(!insideBowl('oval', cam.position.x, cam.position.z), 'camera outside the bowl');
    for (const z of [-6.2, 6.2]) {
      const p = new THREE.Vector3(44.35, RIM + 6.4, z).project(cam); // top corners of the 12.4 x 6.4 m screen on the lower far rim
      assert.ok(p.y < 1.0 && p.y > 0.25, `screen top corner in frame (ndcY ${p.y.toFixed(2)} at u=${u})`);
    }
    const apex = new THREE.Vector3(C.tower.cx, C.tower.apex, C.tower.cz);
    const q = apex.clone().project(cam);
    assert.ok(q.y > -1 && q.y < 0.97 && Math.abs(q.x) < 1, 'belvedere apex in frame');
    // How much of the belvedere front wall shows above the far stand rim (RIM): scan its visible bottom height.
    let minVisible = Infinity;
    for (let h = 17; h <= 29.5; h += 0.05) {
      let ok = true;
      for (let s = 0; s <= 200 && ok; s++) {
        const t = s / 200;
        const x = cam.position.x + t * (tx - cam.position.x);
        const z = cam.position.z + t * (C.tower.cz - cam.position.z);
        if (insideBowl('oval', x, z) && cam.position.y + t * (h - cam.position.y) < RIM) ok = false;
      }
      if (ok) { minVisible = h; break; }
    }
    assert.ok(minVisible < 22.2, `over ${(C.tower.top - minVisible).toFixed(1)} m of belvedere wall shows above the rim (u=${u})`);
  }
});
