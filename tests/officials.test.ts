import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { CHAIR_FILES, chairFor } from '../src/render/courtsideKit.ts';
import { chairRoofY, chairZ, CHAIR_HEIGHT, CHAIR_SEAT, JUDGE_FILES, JUDGE_HEIGHT, judgesFor, UMPIRE, umpirePose, type ChairKind } from '../src/render/officials.ts';
import { judgeSpotsFor } from '../src/render/courtsideLayouts.ts';
import { layoutFor } from '../src/render/courtside.ts';
import { tarpLine } from '../src/render/tarps.ts';
import { insideBowl, innerOf } from '../src/render/bowlPlan.ts';
import { venueFor } from '../src/render/venues/index.ts';

const SURFACES = ['hard', 'clay', 'grass', 'indoor'] as const;
const kindOf = (file: string): ChairKind => (file === CHAIR_FILES.sf ? 'sf' : 'mint');

/** Triangle count, textured and meshopt-compressed, read straight from a GLB header. */
function glbInfo(path: string): { tris: number; images: number; meshopt: boolean } {
  const b = readFileSync(path);
  const json = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')) as {
    meshes?: { primitives?: { indices?: number; attributes?: { POSITION?: number } }[] }[];
    accessors?: { count: number }[];
    images?: unknown[];
    extensionsUsed?: string[];
  };
  let tris = 0;
  for (const m of json.meshes ?? []) {
    for (const p of m.primitives ?? []) {
      const a = json.accessors?.[p.indices ?? p.attributes?.POSITION ?? -1];
      if (a) tris += Math.floor(a.count / 3);
    }
  }
  return { tris, images: (json.images ?? []).length, meshopt: (json.extensionsUsed ?? []).includes('EXT_meshopt_compression') };
}

test('chair umpire: the seat opens toward the court centre and the seated scan rests on both chairs', () => {
  for (const s of SURFACES) {
    const kind = kindOf(chairFor(s, null).file);
    const c = CHAIR_SEAT[kind];
    const kc = CHAIR_HEIGHT / c.box[4];
    const p = umpirePose(kind, s);
    const seatY = c.top * kc;
    assert.ok(Math.abs(p.seatY - seatY) < 1e-9, `${s}: seat height`);
    // Hips (the underside of the thighs) rest on the seat top: the scan's origin is below the seat by hipY * scale.
    assert.ok(Math.abs(p.y + UMPIRE.hipY * p.scale - seatY) < 1e-9, `${s}: hips on the seat`);
    assert.ok(p.scale > 0.6 && p.scale < 0.85, `${s}: seated scan scale ${p.scale.toFixed(3)} looks human`);
    // Head above the seat by the seated height (0.85..1.05 m for a real adult).
    const seated = p.headY - seatY;
    assert.ok(seated > 0.85 && seated < 1.08, `${s}: seat-to-head ${seated.toFixed(2)} m`);
    // Facing the court centre: the scan's front (+z) points toward -z world (the court is at z = 0).
    assert.ok(Math.abs(Math.sin(p.yaw)) < 1e-9 && Math.cos(p.yaw) < -0.999, `${s}: eyes on the court`);
    // The chair and the man stand at the net side inside the tarpaulin, clear of the running lane.
    const z = chairZ(s);
    assert.ok(z > 6 && z < tarpLine(s).z && tarpLine(s).z - z <= 1.0, `${s}: chair inside the tarpaulin band`);
    assert.ok(insideBowl(venueFor(s).plan, 0, z, 0.4), `${s}: chair inside the front wall`);
    assert.ok(Math.abs(p.x) < 0.1 && Math.abs(p.z - z) < 0.5, `${s}: umpire sits on the chair (${p.x.toFixed(2)}, ${p.z.toFixed(2)} vs ${z.toFixed(2)})`);
    assert.ok(p.z < z, `${s}: knees go toward the court, not behind the backrest`);
    // The sf chair has a sun roof: the head must stay under it.
    const roof = chairRoofY(kind);
    if (roof !== null) assert.ok(p.headY < roof - 0.02, `${s}: head ${p.headY.toFixed(3)} under the roof ${roof.toFixed(3)}`);
    else assert.equal(roof, null);
  }
  // The two chairs really differ: seat heights in game and the seated figure fit each of them.
  const mint = umpirePose('mint', 'grass');
  const sf = umpirePose('sf', 'hard');
  assert.ok(mint.seatY > 1.6 && mint.seatY < 1.75, 'mint chair seat at umpire height');
  assert.ok(sf.seatY > 1.22 && sf.seatY < 1.34, 'sf chair seat lower, with the roof above');
  assert.ok(innerOf(venueFor('indoor').plan).z > chairZ('indoor'));
});

test('chair umpire: real seated photo scan (thousands of triangles, texture, meshopt); old low-poly figure is gone', () => {
  const scan = glbInfo('public/models/people/seated.glb');
  assert.ok(scan.tris >= 5000, `seated.glb has only ${scan.tris} triangles: restore the photo scan, not the decimated crowd copy`);
  assert.ok(scan.images >= 1, 'seated scan keeps its photo texture');
  assert.ok(scan.meshopt, 'seated scan is meshopt-compressed');
  assert.ok(existsSync(UMPIRE.file.replace(/^models\//, 'public/models/')), 'umpire scan file exists');
  assert.ok(!existsSync('public/models/stadium/umpire-figure-sf.glb'), 'the old low-poly standing umpire figure is removed');
  const stadium = readFileSync('src/render/stadium.ts', 'utf8');
  assert.ok(!stadium.includes('umpire-figure'), 'stadium.ts no longer loads the standing low-poly umpire');
  assert.ok(readFileSync('src/render/court.ts', 'utf8').includes('umpirePose'), 'dressCourt places the seated umpire');
});

test('line judges: three real scanned officials per venue, one at each judge spot, facing the court', () => {
  for (const s of SURFACES) {
    const spots = judgeSpotsFor(s);
    const judges = judgesFor(s);
    assert.equal(judges.length, 3, `${s}: three line judges`);
    assert.equal(new Set(judges.map((j) => j.kind)).size, 3, `${s}: three different scans, never one repeated`);
    judges.forEach((j, i) => {
      assert.deepEqual({ x: j.x, z: j.z, yaw: j.yaw }, spots[i], `${s}: judge ${i} stands at the A6 judge spot`);
      assert.equal(j.file, JUDGE_FILES[j.kind], `${s}: file for ${j.kind}`);
      const want = Math.atan2(-j.x, -j.z);
      assert.ok(Math.abs(Math.atan2(Math.sin(j.yaw - want), Math.cos(j.yaw - want))) < 1e-6, `${s}: judge ${i} faces the court centre`);
      const path = j.file.replace(/^models\//, 'public/models/');
      assert.ok(existsSync(path), `${path} exists`);
      const g = glbInfo(path);
      assert.ok(g.tris >= 5000, `${j.kind}.glb has only ${g.tris} triangles: real photo scan expected, not the decimated crowd copy`);
      assert.ok(g.images >= 1, `${j.kind}: keeps its photo texture`);
      assert.ok(g.meshopt, `${j.kind}: meshopt-compressed`);
    });
  }
  assert.ok(JUDGE_HEIGHT >= 1.7 && JUDGE_HEIGHT <= 1.85, `judge height ${JUDGE_HEIGHT} m looks human`);
  assert.ok(!readFileSync('src/render/courtsideKit.ts', 'utf8').includes('judgeGeo'), 'the old low-poly judge geometry is gone');
  assert.ok(readFileSync('src/render/courtside.ts', 'utf8').includes('judgesFor(surface)'), 'courtside.ts places the real judges');
});

test('ball kids: two real scanned kids at the net posts on both sides, scaled to 1.46 m and facing the court centre', () => {
  for (const s of SURFACES) {
    const lay = layoutFor(s);
    const tz = tarpLine(s).z;
    for (const [key, sign] of [['ballkid-a', 1], ['ballkid-b', -1]] as const) {
      const list = lay[key];
      assert.equal(list.length, 1, `${s}: one ${key}`);
      const p = list[0]!;
      assert.equal(p.x, -1.0, `${s}: ${key} beside the net post`);
      assert.ok(Math.abs(p.z - sign * (tz - 0.5)) < 1e-6, `${s}: ${key} against the tarpaulin on the ${sign > 0 ? '+z' : '-z'} side`);
      const path = `public/models/courtside/${key}.glb`;
      assert.ok(existsSync(path), `${path} exists`);
      const g = glbInfo(path);
      assert.ok(g.tris >= 5000, `${key}.glb has only ${g.tris} triangles: restore the real photo scan, not the mosaic decimated copy`);
      assert.ok(g.images >= 1, `${key}: keeps its photo texture`);
      assert.ok(g.meshopt, `${key}: meshopt-compressed`);
    }
  }
  const src = readFileSync('src/render/courtside.ts', 'utf8');
  assert.ok(src.includes("'ballkid-a': 1.46") && src.includes("'ballkid-b': 1.46"), 'ball kids scaled to 1.46 m');
  assert.ok(src.includes('Math.atan2(-a.x, -a.z)'), 'ball kids face the court centre');
});
