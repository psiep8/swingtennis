import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { VENUES } from '../src/render/venues/index.ts';
import { INNERS } from '../src/render/bowlPlan.ts';
import { CLUB_BOWL, buildClubBowl, clubSize } from '../src/render/clubBowl.ts';
import { PLANTS } from '../src/render/mediterranean.ts';
import { clayTapeLines } from '../src/render/clayLines.ts';

test('terra, green club bowl: spectator seats on the steps of all four sides, none on the court or outside the walls', () => {
  const c = VENUES.clay;
  const group = new THREE.Group();
  const bowl = buildClubBowl(group, c); // no PBR library needed: flat colours, no DOM
  const size = clubSize(c);
  const I = INNERS.club;
  assert.ok(bowl.slots.length >= 2100 && bowl.slots.length <= 2900, `${bowl.slots.length} spectator slots in the club bowl`);
  assert.equal(new Set(bowl.slots.map((s) => s.piece)).size, 2, 'stands beside the court (lower-s) and behind the cameras (lower-b)');
  const sides = { far: 0, near: 0, left: 0, right: 0 };
  for (const s of bowl.slots) {
    // Outside the front wall line (the run-off and the clay surface stay free) and inside the outer walls.
    assert.ok(Math.abs(s.x) > I.x + 0.3 || Math.abs(s.z) > I.z + 0.3, `seat at ${s.x.toFixed(2)}, ${s.z.toFixed(2)} is not in front of the front wall`);
    assert.ok(s.x <= size.backX - 0.05 && s.x >= -(size.nearX - 0.05), `seat x ${s.x.toFixed(2)} inside the bowl footprint`);
    assert.ok(Math.abs(s.z) <= size.backZ - 0.05, `seat z ${s.z.toFixed(2)} inside the bowl footprint`);
    assert.ok(s.y >= c.wall.height - 1e-9, 'seated above the front wall');
    if (s.x > I.x + 0.3 && Math.abs(s.z) <= size.backZ) sides.far++;
    else if (s.x < -(I.x + 0.3)) sides.near++;
    else if (s.z > I.z + 0.3) sides.left++;
    else sides.right++;
  }
  for (const [k, n] of Object.entries(sides)) {
    assert.ok(n >= 180, `${k}: ${n} spectator seats`);
    if (k !== 'near') assert.ok(n >= 400, `${k}: full stand (${n} seats)`);
  }
  assert.ok(sides.far > sides.near && sides.left > sides.near, 'far end and long sides are taller than the near stand');
  // One seat shell on every seat position (empty ones show between the crowd); 8 triangles each like the other bowls.
  const seats = group.getObjectByName('club-seats') as THREE.InstancedMesh | undefined;
  assert.ok(seats && seats.isInstancedMesh, 'club-seats InstancedMesh');
  assert.ok(seats!.count > bowl.slots.length && seats!.count < bowl.slots.length / CLUB_BOWL.fill + 2, 'seat shells = positions, slots = 97% of them');
  assert.equal(seats!.geometry.index!.count / 3, 8, 'light molded shells, 8 triangles each');
  // Painted green steps (front wall included) and green outer walls are two meshes.
  for (const n of ['club-bowl-steps', 'club-bowl-walls']) assert.ok(group.getObjectByName(n), `${n} built`);
  // Far stand with its back wall: tall enough for nine rows, low enough for the trees and the sky behind it.
  assert.ok(bowl.topY > 4, `far stand top at ${bowl.topY.toFixed(2)} m`);
  assert.ok(bowl.wallTop > bowl.topY && size.wallTopFar < 5.6, 'parapet above the last row');
  // The front wall line (court world, run-off, tarps and player space) is the one of the clay court all along.
  assert.deepEqual(INNERS.club, INNERS.octagon);
  assert.deepEqual(INNERS.club, { x: 21.6, z: 11.9 });
});

test('terra, Mediterranean garden: cypresses, fan palms and flowering oleanders ring the bowl outside its walls', () => {
  const c = VENUES.clay;
  const size = clubSize(c);
  const kinds = { cypress: 0, palm: 0, oleander: 0 };
  const tall = { cypress: [99, 0], palm: [99, 0], oleander: [99, 0] };
  const sides = { far: 0, near: 0, left: 0, right: 0 };
  for (const p of PLANTS) {
    kinds[p.kind]++;
    tall[p.kind][0] = Math.min(tall[p.kind][0], p.h);
    tall[p.kind][1] = Math.max(tall[p.kind][1], p.h);
    // Outside the back walls of the club bowl (never inside the stands or on the clay).
    const wall = CLUB_BOWL.wallT;
    const outside = p.x > size.backX + wall + 0.1 || p.x < -(size.nearX + wall + 0.1) || Math.abs(p.z) > size.backZ + wall + 0.1;
    assert.ok(outside, `${p.kind} at ${p.x}, ${p.z} stands outside the club bowl walls`);
    if (p.x > size.backX + 2) sides.far++;
    else if (p.x < -(size.nearX + 1)) sides.near++;
    else if (p.z > 0) sides.left++;
    else sides.right++;
  }
  assert.ok(kinds.cypress >= 16 && kinds.cypress <= 28, `${kinds.cypress} cypresses`);
  assert.ok(kinds.palm >= 6 && kinds.palm <= 14, `${kinds.palm} fan palms`);
  assert.ok(kinds.oleander >= 24 && kinds.oleander <= 48, `${kinds.oleander} oleanders`);
  assert.ok(tall.cypress[0] >= 10 && tall.cypress[1] <= 17, 'cypress heights 10-17 m');
  assert.ok(tall.palm[0] >= 7 && tall.palm[1] <= 12, 'palm heights 7-12 m');
  assert.ok(tall.oleander[0] >= 2 && tall.oleander[1] <= 7, 'oleander heights 2-7 m');
  for (const k of ['far', 'near', 'left', 'right'] as const) assert.ok(sides[k] >= 3, `${k}: vegetation on every side (${sides[k]} plants)`);
  // Behind the far stand there are only trees and sky now: the old club house left the clay venue.
  assert.deepEqual(VENUES.clay.landmarks, ['pines', 'mediterranean'], 'pines and garden only: no club house in front of the trees');
  // Tall oleanders stand just behind the three tall walls so their pink heads show above the parapets.
  const tallBehind = PLANTS.filter((p) => p.kind === 'oleander' && p.h >= 4.8);
  assert.ok(tallBehind.length >= 12, `${tallBehind.length} tall oleanders behind the walls`);
  assert.ok(tallBehind.some((p) => p.x > size.backX && Math.abs(p.z) > 6), 'tall oleanders peep over the far stand on both sides of the gap');
  assert.ok(tallBehind.some((p) => Math.abs(p.z) > size.backZ && p.x > 0) && tallBehind.some((p) => Math.abs(p.z) > size.backZ && p.x < 0), 'tall oleanders along both long sides');
});

test('terra: orange-red clay (photos 03-04, 07-08), worn tape lines and dust on bounce (photos 05-06)', () => {
  const nature = readFileSync('src/render/nature.ts', 'utf8');
  assert.ok(nature.includes('ground-clay.glb'), 'Red Sand photo ground');
  const tint = (name: string): number[] => {
    const m = new RegExp(`${name}\\.color\\.setRGB\\(([^)]+)\\)`).exec(nature);
    assert.ok(m, `${name} tint found`);
    return m![1]!.split(',').map(Number);
  };
  const swept = tint('swept');
  const surround = tint('surround');
  const outer = tint('outer');
  // Orange-red crushed brick: red is pushed up, green lowered and blue cut to a few percent of the old value.
  for (const [name, t] of [['swept', swept], ['surround', surround], ['outer', outer]] as [string, number[]][]) {
    assert.ok(t.length === 3 && t.every((v) => Number.isFinite(v) && v > 0), `${name} tint is three positive numbers`);
    assert.ok(t[0]! > 1 && t[1]! < t[0]! * 0.35 && t[2]! < t[0]! * 0.05, `${name} is orange-red (red >> green >> blue)`);
  }
  assert.ok(swept[0]! > surround[0]! && surround[0]! > outer[0]!, 'playing area brightest, surround mid, outer ground dark');
  assert.ok(swept[1]! < 0.92 && swept[2]! < 0.2, 'swept clay no longer the pale pink-brown of Tappa 4 (1.55, 0.92, 0.86)');
  // Crushed-brick clods, not pale pebbles: dark red-brown instead of the old pale (0.6, 0.29, 0.19).
  assert.ok(
    nature.includes('C.setRGB(0.36 * v, 0.11 * v * (0.9 + rnd() * 0.2), 0.045 * v * (0.85 + rnd() * 0.3))'),
    'crumbs are red-brown clods',
  );
  const court = readFileSync('src/render/court.ts', 'utf8');
  assert.ok(court.includes("clay: { surround: '#9c5443', court: '#a55c48', line: '#efe9e0', ground: 0x4a3324 }"), 'fallback palette unchanged (hidden under the photo ground)');
  assert.ok(court.includes('wearClayTape(g, lines, px, py, m, rnd)'), 'clay lines get the worn tape pass');
  // Lines keep their ITF size and position: 11 rectangles, each as wide as COURT.lineWidth across.
  const lines = clayTapeLines();
  assert.equal(lines.length, 11, '4 sidelines, centre line, 2 baselines, 2 service lines, 2 centre marks');
  assert.ok(lines.every((l) => Math.abs(l.w - 0.06) < 1e-9 || Math.abs(l.d - 0.06) < 1e-9), 'every line is 6 cm wide across');
  // Worn tape: paint erased so the clay shows through, dust veil, ridges and cracks drawn over it.
  const tape = readFileSync('src/render/clayLines.ts', 'utf8');
  for (const part of ['destination-out', 'source-over', 'wearClayTape']) assert.ok(tape.includes(part), `worn tape: ${part}`);
  // Dust on bounce (clay): a plume of pale orange dust, a low skirt and heavier grains from the same spawnBounce.
  const fx = readFileSync('src/render/effects.ts', 'utf8');
  const clayFx = fx.slice(fx.indexOf("if (surface === 'clay') {", fx.indexOf('const spawnBounce')));
  assert.ok(clayFx.includes('const plume = Math.round(14 + 12 * k)'), 'plume particles grow with impact strength');
  assert.ok(clayFx.includes('const skirt') && clayFx.includes('const grains'), 'skirt and grains too');
  assert.ok(/r: rnd\(0\.96, 1\.0\), gcol: rnd\(0\.45, 0\.55\), b: rnd\(0\.24, 0\.32\)/.test(clayFx), 'dust is pale orange, lighter than the clay');
  assert.ok(clayFx.indexOf('emit(') < clayFx.indexOf('if (marksOn) mark'), 'dust is emitted before the mark');
  // The clay surface comes from nature.ts + the markings overlay only: the bowl and garden add no ground layer.
  const bowl = readFileSync('src/render/clubBowl.ts', 'utf8');
  const med = readFileSync('src/render/mediterranean.ts', 'utf8');
  assert.ok(!/ground/i.test(bowl) && !/ground/i.test(med), 'no ground plane added by the stands or the garden');
  const world = readFileSync('src/config.ts', 'utf8');
  assert.ok(world.includes('runBack: { hard: 9.0, clay: 9.75, grass: 8.23, indoor: 8.23 }'), 'clay run-off unchanged');
});
