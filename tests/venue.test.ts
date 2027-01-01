import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { COURT } from '../src/config.ts';
import { VENUES, venueFor, type SideName } from '../src/render/venues/index.ts';
import { INNERS, RECT_GAP, innerOf, insideBowl, loop, ovalPoint, type E } from '../src/render/bowlPlan.ts';
import { applyReplayCamera } from '../src/render/cameras.ts';
import { seatGeometry } from '../src/render/seat.ts';
import { tube } from '../src/render/bowlSweep.ts';
import { ATLAS, CARD, pickCells } from '../src/render/crowd.ts';

const SURFACES = ['hard', 'clay', 'grass', 'indoor'] as const;
const SIDES: SideName[] = ['near', 'far', 'left', 'right'];

test('venues: one description per surface, camera side always the lowest', () => {
  for (const s of SURFACES) {
    const v = venueFor(s);
    assert.equal(v, VENUES[s]);
    assert.ok(v.name.length > 0);
    assert.ok(v.near.rows <= v.far.rows, `${s}: near side is not higher than the others`);
    assert.ok(v.near.tiers <= v.far.tiers, `${s}: near side has no more tiers`);
    for (const k of SIDES) assert.ok([0.42, 0.55].includes(v[k].rise), `${s}.${k}: step rise 0.42 or 0.55`);
  }
});

test('Grande catino (cemento): oval, two rings closed on all four sides with a players\' tunnel, cantilever roof on one long side only', () => {
  const g = VENUES.hard;
  assert.equal(g.plan, 'oval');
  // 1/1/2027: the old third ring is gone (football-stadium look) and the near end is closed like the others.
  for (const k of SIDES) {
    assert.equal(g[k].tiers, 2, `${k}: two rings`);
    assert.ok(g[k].rows >= 10, `${k}: high rings`);
    assert.equal(g[k].rise, 0.55);
  }
  assert.ok(g.corridor && g.corridor.side === 'near' && g.corridor.rows >= 3 && g.corridor.halfWidth >= 1, 'players\' corridor cut in the centre of the closed near stand');
  const roofs = SIDES.filter((k) => g[k].roof !== 'none');
  assert.equal(roofs.length, 1);
  assert.ok(roofs[0] === 'left' || roofs[0] === 'right', 'roof on one long side');
  assert.equal(g[roofs[0]!].tiers, 2);
  for (const l of ['floodlights', 'screen', 'skyline']) assert.ok(g.landmarks.includes(l));
  assert.ok(g.overview && g.overview.r > 40 && g.overview.y > 25, 'replay orbit outside the new bowl');
  // The other venues do not get the cemento landmarks for free.
  assert.ok(!VENUES.clay.landmarks.includes('skyline'));
  assert.ok(!VENUES.indoor.landmarks.includes('floodlights'));
  assert.ok(!VENUES.indoor.landmarks.includes('screen'));
});

test('wall line per venue (A6): the front wall sits runBack / runSide beyond the playing rectangle', () => {
  // The run-off table (A6, widened on 28/12 in Tappa 5): clay 9.75 x 6.4, Club del giardino 9.0 x 6.5,
  // Grande catino 9.5 x 6.6, Palazzetto 9.2 x 6.2. The front wall line of each bowl equals the court world
  // of court.ts and nature.ts.
  assert.deepEqual(INNERS.octagon, { x: 21.6, z: 11.9 });
  assert.deepEqual(INNERS.rectangle, { x: 20.9, z: 12.0 });
  assert.deepEqual(INNERS.oval, { x: 21.4, z: 12.1 });
  assert.deepEqual(INNERS.horseshoe, { x: 21.1, z: 11.7 });
  for (const s of SURFACES) {
    const inner = innerOf(venueFor(s).plan);
    assert.ok(Math.abs(inner.x - (COURT.length / 2 + COURT.runBack[s])) < 0.06, `${s}: wall x matches runBack ${COURT.runBack[s]}`);
    assert.ok(Math.abs(inner.z - (COURT.doublesWidth / 2 + COURT.runSide[s])) < 0.06, `${s}: wall z matches runSide ${COURT.runSide[s]}`);
  }
  const INNER = INNERS.oval;
  const ring: E[] = loop('oval', 0);
  assert.equal(ring.length, 72);
  for (let i = 0; i < ring.length; i++) {
    const a: E = ring[i]!;
    const b: E = ring[(i + 1) % ring.length]!;
    assert.ok(Math.abs(a.bx - b.ax) < 1e-9 && Math.abs(a.bz - b.az) < 1e-9, 'edge chain closed');
    assert.ok(a.nx * a.mx + a.nz * a.mz > 0, 'normal points outwards');
    assert.equal(a.straight, true);
  }
  const count = (s: SideName) => ring.filter((e) => e.side === s).length;
  for (const s of SIDES) assert.ok(count(s) > 10, `${s}: enough edges`);
  const nearX = ring.filter((e) => e.side === 'near').map((e) => e.mx);
  assert.ok(Math.max(...nearX) < -10, 'near side is the -x end (behind the cameras)');
  const [x, z] = ovalPoint(0, 0);
  assert.ok(Math.abs(x - INNER.x) < 1e-9 && Math.abs(z) < 1e-9);
  // The old octagon plan stays in the geometry code (kept for tests and replays); no venue uses it any more.
  assert.equal(loop('octagon', 0).length, 8);
  assert.ok(!SURFACES.some((s) => venueFor(s).plan === 'octagon'), 'no venue on the old octagon');
});

test('Palazzetto notturno (indoor): horseshoe with two rings, glass suites, cube screen, LED ring and tunnel', () => {
  const g = VENUES.indoor;
  assert.equal(g.name, 'Palazzetto notturno');
  assert.equal(g.plan, 'horseshoe');
  assert.equal(g.near.rows, 0, 'open end behind the cameras: no stands on the near side');
  for (const k of ['far', 'left', 'right'] as const) {
    assert.equal(g[k].tiers, 2, `${k}: two rings`);
    assert.equal(g[k].rows, 10);
    assert.ok((g[k].upperRows ?? 0) >= 6 && (g[k].upperRows ?? 0) < g[k].rows, `${k}: upper ring present`);
    assert.equal(g[k].rise, 0.42);
    assert.equal(g[k].roof, 'full', `${k}: closed roof`);
  }
  for (const l of ['cubescreen', 'ledring', 'tunnel']) assert.ok(g.landmarks.includes(l), `landmark ${l}`);
  for (const l of ['floodlights', 'screen', 'scoreboard', 'arcade', 'clubhouse']) assert.ok(!g.landmarks.includes(l), `no ${l}`);
  assert.equal(g.style.glassRail, true, 'glass balustrades and glass suites');
  assert.equal(g.style.skyboxes, true, 'glazed suites between the rings');
  assert.equal(g.style.led, true, 'LED boards at night');
  assert.ok((g.style.crowdDim ?? 1) < 0.6, 'dark-dressed crowd in the shadow');
  assert.equal(g.style.flashes, true, 'camera flashes in the stands');
  assert.ok(g.overview && g.overview.r >= 20 && g.overview.r <= 30, 'replay orbit inside the hall');
  // Horseshoe loop: closed chain of 6 edges; far end with 2 chamfered corners, two long sides, near edge open.
  const INNER = INNERS.horseshoe;
  const ring: E[] = loop('horseshoe', 0);
  assert.equal(ring.length, 6);
  for (let i = 0; i < ring.length; i++) {
    const a: E = ring[i]!;
    const b: E = ring[(i + 1) % ring.length]!;
    assert.ok(Math.abs(a.bx - b.ax) < 1e-9 && Math.abs(a.bz - b.az) < 1e-9, 'edge chain closed');
    assert.ok(a.nx * a.mx + a.nz * a.mz > 0, 'normal points outwards');
  }
  assert.equal(ring.filter((e) => e.side === 'far').length, 3, 'far straight + two corner chamfers');
  assert.equal(ring.filter((e) => e.side === 'left').length, 1);
  assert.equal(ring.filter((e) => e.side === 'right').length, 1);
  const near = ring.filter((e) => e.side === 'near');
  assert.equal(near.length, 1);
  assert.ok(Math.abs(near[0]!.len - 2 * INNER.z) < 1e-6 && Math.abs(near[0]!.mx + INNER.x) < 1e-6, 'open near edge on the wall line');
});

test('Club del giardino (erba): rectangle with open corners, unequal stands (Tappa 11: 12/11/10/6 rows), canopies, club house and hedges', () => {
  const g = VENUES.grass;
  assert.equal(g.name, 'Club del giardino');
  assert.equal(g.plan, 'rectangle');
  const rows = SIDES.map((k) => g[k].rows);
  for (const k of SIDES) {
    assert.equal(g[k].tiers, 1, `${k}: one ring`);
    assert.equal(g[k].rise, 0.42, `${k}: gentle steps`);
    assert.ok(g[k].rows >= 6 && g[k].rows <= 12, `${k}: low stands (6-12 rows, Tappa 11 raised sides and far end)`);
  }
  assert.equal(new Set(rows).size, 4, 'different heights on the four sides');
  const roofs = SIDES.filter((k) => g[k].roof !== 'none');
  assert.deepEqual(roofs.sort(), ['left', 'right'], 'pitched canopies on the two long sides only');
  for (const k of roofs) assert.equal(g[k].roof, 'canopy');
  for (const l of ['clubhouse', 'hedges', 'manualboard']) assert.ok(g.landmarks.includes(l), `landmark ${l}`);
  for (const l of ['floodlights', 'screen', 'skyline', 'arcade']) assert.ok(!g.landmarks.includes(l), `no ${l} in the garden club`);
  assert.deepEqual(g.style.flags, [], 'no stadium flag poles on the low stands');
  assert.ok(!g.style.led && !g.style.glassRail && !g.style.bench, 'plastic seats, printed boards, steel railings');
  assert.ok(g.overview && g.overview.r > 40 && g.overview.y > 18, 'replay orbit outside the hedges');
  // Rectangle loop: closed chain of 12 edges; per side one straight stand edge shortened by the corner gap.
  const INNER = INNERS.rectangle;
  const ring: E[] = loop('rectangle', 0);
  assert.equal(ring.length, 12);
  let perim = 0;
  for (let i = 0; i < ring.length; i++) {
    const a: E = ring[i]!;
    const b: E = ring[(i + 1) % ring.length]!;
    assert.ok(Math.abs(a.bx - b.ax) < 1e-9 && Math.abs(a.bz - b.az) < 1e-9, 'edge chain closed');
    assert.ok(a.nx * a.mx + a.nz * a.mz > 0, 'normal points outwards');
    perim += a.len;
  }
  assert.ok(Math.abs(perim - 4 * (INNER.x + INNER.z)) < 1e-6, 'perimeter of the rectangle');
  for (const s of SIDES) {
    const edges = ring.filter((e) => e.side === s);
    const stand = edges.filter((e) => e.straight);
    const arms = edges.filter((e) => !e.straight);
    assert.equal(stand.length, 1, `${s}: one stand edge`);
    assert.equal(arms.length, 2, `${s}: two corner arms`);
    for (const a of arms) assert.ok(Math.abs(a.len - RECT_GAP) < 1e-6, `${s}: corner arm = open corner gap`);
    const full = s === 'far' || s === 'near' ? 2 * INNER.z : 2 * INNER.x;
    assert.ok(Math.abs(stand[0]!.len - (full - 2 * RECT_GAP)) < 1e-6, `${s}: stand stops short of both corners`);
  }
});

test('replay venue camera: default orbit for small bowls, wider orbit from the venue overview', () => {
  const cam = new THREE.PerspectiveCamera(44, 16 / 9, 0.1, 900);
  const at = { playerX: 0, playerZ: 0, ball: { x: 0, y: 1, z: 0 } };
  applyReplayCamera(cam, 'venue', at, 0.5);
  const d0 = Math.hypot(cam.position.x + 1.5, cam.position.z);
  assert.ok(Math.abs(d0 - 33) < 1e-6, 'default radius 33 m');
  const ov = VENUES.hard.overview!;
  applyReplayCamera(cam, 'venue', at, 0.5, ov);
  const d1 = Math.hypot(cam.position.x + 1.5, cam.position.z);
  assert.ok(Math.abs(d1 - ov.r) < 1e-6, 'overview radius');
  assert.ok(cam.position.y > 25, 'overview above the roof');
});

test('molded seat: real seat size, raised on the step, light indexed shell', () => {
  const g = seatGeometry();
  assert.ok(g.index && g.index.count > 0, 'indexed geometry');
  const tris = g.index.count / 3;
  // Diet S4: 7,524 seats in the big bowl: 8 triangles each (3 profile rows x 3 columns) keep the bowl at 60k.
  assert.ok(tris >= 6 && tris <= 8, `triangles per seat (${tris}) stay in budget`);
  g.computeBoundingBox();
  const b = g.boundingBox!;
  assert.ok(b.max.x - b.min.x > 0.4 && b.max.x - b.min.x < 0.5, 'seat width ~0.46 m');
  assert.ok(b.max.y > 0.8 && b.max.y < 0.95, 'backrest top ~0.86 m above the step');
  assert.ok(b.min.y > 0.35, 'seat pan raised on its steel beam');
  assert.ok(b.max.z - b.min.z > 0.42 && b.max.z - b.min.z < 0.6, 'pan and backrest depth');
  const pos = g.attributes.position!;
  for (let i = 0; i < pos.count; i++) assert.ok(Number.isFinite(pos.getX(i) + pos.getY(i) + pos.getZ(i)));
  const nrm = g.attributes.normal!;
  for (let i = 0; i < nrm.count; i++) {
    const len = Math.hypot(nrm.getX(i), nrm.getY(i), nrm.getZ(i));
    assert.ok(Math.abs(len - 1) < 0.01, 'unit normals');
  }
});

test('steel tube sweep: closed ring of quads round the axis, zero length adds nothing', () => {
  const out: number[] = [];
  tube(out, [0, 0, 0], [2, 0, 0], 0.03, 8);
  assert.equal(out.length, 8 * 6 * 3, '8 sides, 2 triangles each');
  for (const v of out) assert.ok(Number.isFinite(v));
  const empty: number[] = [];
  tube(empty, [1, 1, 1], [1, 1, 1], 0.03);
  assert.equal(empty.length, 0);
});

test('Circolo dei Pini (terra): green club bowl with stands on all four sides, pines and Mediterranean garden', () => {
  const c = VENUES.clay;
  assert.equal(c.name, 'Circolo dei Pini');
  assert.equal(c.plan, 'club');
  for (const k of ['far', 'left', 'right'] as const) {
    assert.equal(c[k].rows, 9, `${k}: nine rows per ring`);
    assert.equal(c[k].tiers, 2, `${k}: two rings (second ring added 1/1/2027)`);
    assert.equal(c[k].upperRows ?? c[k].rows, 9, `${k}: the second ring duplicates the first`);
    assert.equal(c[k].rise, 0.42, `${k}: gentle steps`);
    assert.equal(c[k].roof, 'none', `${k}: no roof`);
  }
  assert.ok(c.near.rows >= 3 && c.near.rows < c.far.rows, 'lower stand behind the cameras');
  assert.equal(c.near.tiers, 2, 'two rings behind the cameras too');
  assert.equal(c.near.upperRows ?? c.near.rows, 5, 'the second near ring duplicates the first');
  assert.ok(c.wall.height >= 0.8 && c.wall.height <= 1.3, 'low club front wall (about one metre)');
  // Green like the reference photo: front wall, painted steps and every seat colour are club green.
  const green = (col: number | string): boolean => {
    const k = new THREE.Color(col);
    return k.g > k.r * 1.3 && k.g > k.b * 1.15;
  };
  assert.ok(green(c.wall.material), 'green front wall');
  assert.ok(green(c.style.concrete), 'green painted steps');
  assert.ok(c.style.seats.length >= 1 && c.style.seats.every(([col]) => green(col)), 'every seat colour is club green');
  for (const l of ['pines', 'mediterranean']) assert.ok(c.landmarks.includes(l), `landmark ${l}`);
  for (const l of ['arcade', 'trees', 'umbrellas', 'clubhouse', 'hedges', 'tilehouse', 'floodlights', 'scoreboard', 'screen']) {
    assert.ok(!c.landmarks.includes(l), `no ${l} at the clay club`);
  }
  assert.ok(!c.style.led && !c.style.glassRail, 'printed boards and plain railings');
  assert.deepEqual(c.style.flags, [], 'no stadium flag poles on the club bowl');
  assert.ok(c.overview && c.overview.r > 40 && c.overview.y > 20, 'replay orbit outside the garden and the bowl');
  // Club loop: 4 straight edges, closed, perimeter 4 * (x + z); same run-off as before so cameras and players stay put.
  assert.deepEqual(INNERS.club, INNERS.octagon);
  const ring: E[] = loop('club', 0);
  assert.equal(ring.length, 4);
  let perim = 0;
  for (let i = 0; i < ring.length; i++) {
    const a: E = ring[i]!;
    const b: E = ring[(i + 1) % ring.length]!;
    assert.ok(Math.abs(a.bx - b.ax) < 1e-9 && Math.abs(a.bz - b.az) < 1e-9, 'edge chain closed');
    assert.ok(a.nx * a.mx + a.nz * a.mz > 0, 'normal points outwards');
    assert.equal(a.straight, true);
    perim += a.len;
  }
  assert.ok(Math.abs(perim - 4 * (INNERS.club.x + INNERS.club.z)) < 1e-6, 'perimeter of the rectangle');
  assert.ok(insideBowl('club', 19, 7), 'inside the run-off');
  assert.ok(!insideBowl('club', INNERS.club.x + 0.5, 0), 'behind the far wall is outside');
  assert.ok(!insideBowl('club', 0, -INNERS.club.z - 0.5), 'behind the side wall is outside');
});

test('every venue is unique: its own name, plan, landmarks, wall, roof, court kit, line judges and replay orbit', () => {
  const venues = SURFACES.map((s) => venueFor(s));
  const distinct = (pick: (v: (typeof venues)[number]) => unknown, label: string): void => {
    const keys = venues.map((v) => JSON.stringify(pick(v)));
    assert.equal(new Set(keys).size, venues.length, `two venues share the same ${label}`);
  };
  distinct((v) => v.name, 'name');
  distinct((v) => v.plan, 'plan');
  distinct((v) => [...v.landmarks].sort(), 'landmark set');
  distinct((v) => v.wall, 'wall');
  distinct((v) => SIDES.map((k) => [v[k].rows, v[k].tiers, v[k].roof]), 'stands shape');
  distinct((v) => v.style.court.kit, 'court kit');
  distinct((v) => v.style.court.judges, 'line judges');
  distinct((v) => v.overview, 'replay orbit');
  // No two venues share a landmark token except the generic ones printed boards use nothing of: landmark sets above
  // already differ; also make sure the clay club does not borrow the garden club's house or hedges.
  assert.ok(!VENUES.clay.landmarks.some((l) => VENUES.grass.landmarks.includes(l)), 'clay and grass share no landmark');
  assert.ok(!VENUES.grass.landmarks.some((l) => VENUES.hard.landmarks.includes(l)), 'grass and hard share no landmark');
});

test('ultra-real dressing: photo crowd atlas and the oval bowl flags in its style only', () => {
  assert.equal(ATLAS.cols, 10);
  assert.equal(ATLAS.rows, 9);
  assert.equal(ATLAS.cols * ATLAS.rows, ATLAS.cells);
  assert.equal(ATLAS.cells, 90, 'Tappa 4: 20 seated + 33 busts + 10 posed arm cells + 20 standing cells (+7 empty)');
  assert.equal(ATLAS.base, 53, 'base cards: only seated scans and busts');
  // The WebP on disk is a 10 x 9 grid of 192 x 240 px cells (RIFF/WEBP/VP8X, canvas size at bytes 24..29).
  const webp = readFileSync(`public/${ATLAS.file}`);
  assert.equal(webp.toString('latin1', 0, 4), 'RIFF');
  assert.equal(webp.toString('latin1', 8, 16), 'WEBPVP8X', 'extended WebP with alpha channel');
  assert.deepEqual([1 + webp.readUIntLE(24, 3), 1 + webp.readUIntLE(27, 3)], [ATLAS.cols * ATLAS.cellW, ATLAS.rows * ATLAS.cellH]);
  assert.ok(webp.length < 350 * 1024, `atlas weight ${Math.round(webp.length / 1024)} KB`);
  assert.ok(CARD.w > 0.62 && CARD.w < 0.78 && CARD.h > 1.22 && CARD.h < 1.4 && CARD.drop >= 0 && CARD.drop < 0.14, 'seated scan cards fit the seat shell (29/12)');
  assert.equal(VENUES.hard.style.led, true);
  assert.equal(VENUES.hard.style.glassRail, true);
  assert.equal(VENUES.indoor.style.led, true, 'indoor: LED boards at night');
  assert.equal(VENUES.indoor.style.glassRail, true, 'indoor: glass balustrades and suites');
  for (const s of ['clay', 'grass'] as const) {
    assert.ok(!VENUES[s].style.led, `${s}: printed boards`);
    assert.ok(!VENUES[s].style.glassRail, `${s}: steel tube railings`);
  }
});

test('crowd cards: one balanced bag of atlas cells, never the same cell on two cards in a row, seeded', () => {
  const lcg = (seed: number) => () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const n = 370; // more than six full bags of 53 base cells
  const cells = pickCells(n, ATLAS.base, lcg(5));
  assert.equal(cells.length, n);
  const used = new Array<number>(ATLAS.base).fill(0);
  for (let i = 0; i < n; i++) {
    const c = cells[i]!;
    assert.ok(Number.isInteger(c) && c >= 0 && c < ATLAS.base, `base cell ${c} out of the atlas`);
    if (i > 0) assert.notEqual(c, cells[i - 1], `card ${i} repeats the cell of the card before it`);
    used[c]!++;
  }
  assert.ok(Math.max(...used) - Math.min(...used) <= 1, `cells used unevenly: ${used.join(',')}`);
  assert.deepEqual(Array.from(pickCells(n, ATLAS.base, lcg(5))), Array.from(cells), 'same seed, same crowd');
  assert.ok(Array.from(pickCells(n, ATLAS.base, lcg(6))).some((c, i) => c !== cells[i]), 'another seed deals other cells');
});
