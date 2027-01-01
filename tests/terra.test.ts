import { readApp } from './sorgenti.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { VENUES } from '../src/render/venues/index.ts';
import { INNERS } from '../src/render/bowlPlan.ts';
import { CLUB_BOWL, buildClubBowl, clubSize } from '../src/render/clubBowl.ts';
import { PLANTS } from '../src/render/mediterranean.ts';
import { clayTapeLines } from '../src/render/clayLines.ts';
import { clayPattern } from '../src/render/nature.ts';

test('terra, green club bowl: spectator seats on the steps of all four sides, none on the court or outside the walls', () => {
  const c = VENUES.clay;
  const group = new THREE.Group();
  const bowl = buildClubBowl(group, c); // no PBR library needed: flat colours, no DOM
  const size = clubSize(c);
  const I = INNERS.club;
  assert.ok(bowl.slots.length >= 4300 && bowl.slots.length <= 5700, `${bowl.slots.length} spectator slots in the two-ring club bowl`);
  assert.deepEqual([...new Set(bowl.slots.map((s) => s.piece))].sort(), ['lower-b', 'lower-s', 'upper-b', 'upper-s'], 'two rings beside the court (-s) and behind the cameras (-b)');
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
  // Far stand with its back wall: two rings of nine rows (top about 9.3 m), low enough for the trees and sky behind it.
  assert.ok(bowl.topY > 8.5 && bowl.topY < 10.5, `far stand two-ring top at ${bowl.topY.toFixed(2)} m`);
  assert.ok(bowl.wallTop > bowl.topY && size.wallTopFar > bowl.wallTop && size.wallTopFar < 11.2, 'parapet and outer wall above the last row');
  assert.ok(size.backX > 38 && size.backZ > 28, 'the duplicated bowl reaches past the old single ring (backX 38.7, backZ 29.0)');
  // The front wall line (court world, run-off, tarps and player space) is the one of the clay court all along.
  assert.deepEqual(INNERS.club, INNERS.octagon);
  assert.deepEqual(INNERS.club, { x: 21.6, z: 11.9 });
});

test('terra, Mediterranean garden: flowering oleanders ring the bowl outside its walls; the garden trees are real GLB scans', () => {
  const c = VENUES.clay;
  const size = clubSize(c);
  const kinds = { oleander: 0 };
  const tall = { oleander: [99, 0] };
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
  assert.ok(kinds.oleander >= 24 && kinds.oleander <= 48, `${kinds.oleander} oleanders`);
  assert.ok(tall.oleander[0] >= 2 && tall.oleander[1] <= 7, 'oleander heights 2-7 m');
  for (const k of ['far', 'near', 'left', 'right'] as const) assert.ok(sides[k] >= 3, `${k}: vegetation on every side (${sides[k]} plants)`);
  // 29/12: no painted tree cards any more: the cypresses and the fan palms left the garden, the trees are real
  // Poly Haven GLB scans now (olives.ts: island trees 01/02/03; pines.ts: pine 01). Only the oleander bushes stay.
  const med = readFileSync('src/render/mediterranean.ts', 'utf8');
  const medCode = med.replace(/\/\/.*$/gm, '');
  assert.ok(!/cypress|palm/i.test(medCode), 'no cypress or palm cards left in mediterranean.ts');
  // Behind the far stand there are only trees and sky now: the old club house left the clay venue.
  assert.deepEqual(VENUES.clay.landmarks, ['pines', 'mediterranean', 'clubboard'], 'pines, garden and the painted club scoreboard only: no club house in front of the trees');
  // Tall oleanders stand just behind the three tall walls so their pink heads show above the parapets.
  const tallBehind = PLANTS.filter((p) => p.kind === 'oleander' && p.h >= 4.8);
  assert.ok(tallBehind.length >= 12, `${tallBehind.length} tall oleanders behind the walls`);
  assert.ok(tallBehind.some((p) => p.x > size.backX && Math.abs(p.z) > 6), 'tall oleanders peep over the far stand on both sides of the gap');
  assert.ok(tallBehind.some((p) => Math.abs(p.z) > size.backZ && p.x > 0) && tallBehind.some((p) => Math.abs(p.z) > size.backZ && p.x < 0), 'tall oleanders along both long sides');
});

test('terra: mixed clay ground (photos 03-08), no painted streaks, 7 s bounce marks, grainy dust and worn tape lines', () => {
  const nature = readFileSync('src/render/nature.ts', 'utf8');
  assert.ok(nature.includes('ground-clay.glb'), 'mixed clay photo ground (Red Sand + Red Mud Stones + Red Clay Soil)');
  // 26/12 review: the old GLB had a 16x texture transform, so the photo tiled every 15 cm and read as hard court.
  assert.ok(nature.includes('t.repeat.set(1, 1)'), 'the clay photo repeats once per tile, not 16 times');
  assert.ok(nature.includes('const TILE = 2.6;'), 'clay tile 2.6 m');
  assert.ok(
    nature.includes('clayPatches(swept, 0.85, 1, pat), clayPatches(surround, 0.85, 0, pat)') && nature.includes('`clay-patches-${rake.toFixed(2)}`'),
    'wide soft dry/damp patches (no tile repeat, no flat colour), with the drag-mat lanes on the swept court only (29/12: no outer clay plane)',
  );
  // 26/12: the court starts freshly dragged and gains the worn look as the match goes on (CLAY_WEAR, points played).
  assert.ok(nature.includes('uniform float uClayFresh;') && nature.includes('uniforms.uClayMix.value = mix * t;') && nature.includes('uniforms.uClayFresh.value = fresh;'), 'clay wear: patches grow with wear, fresh lanes fade out');
  // 26/12 sera: the lanes were almost invisible in TV Alta from the stands — stronger amplitudes and longer fades.
  assert.ok(
    nature.includes('1.0 + clayFresh * (0.020') && nature.includes('lanesBroad') && nature.includes('lanesMid') && nature.includes('lanesFine') && nature.includes('0.075 * lanesBroad * (1.0 - smoothstep(16.0, 58.0, dist))') && nature.includes('0.042 * lanesMid * (1.0 - smoothstep(10.0, 32.0, dist))') && nature.includes('0.026 * lanesFine * (1.0 - smoothstep(6.0, 15.0, dist))'),
    'fresh swept court: mat lanes (0.45 / 0.15 / 0.06 m) strong enough to read from the TV Alta distance, fading with distance',
  );
  // 26/12 sera: the same clods repeated every 2.6 m on a straight grid. Tappa 10 (owner: the little clods sit on a
  // perpendicular lattice and every set shows the same stains): the albedo blends the photo three times, with angles,
  // sizes and offsets drawn again at every new set (uniforms uClayB / uClayC / uClayBig), and the wide dry/damp
  // patches are read with a rotated sample of their own.
  assert.ok(
    nature.includes('const CLAY_LAYERS = { mix: 0.5, mixC: 0.3 };') && nature.includes('vec2 clayUvB = mat2(uClayB.x, uClayB.y, -uClayB.y, uClayB.x) * vMapUv * uClayB.z + uClayOffB;') && nature.includes('vec2 clayUvC = mat2(uClayC.x, uClayC.y, -uClayC.y, uClayC.x) * vMapUv * uClayC.z + uClayOffC;') && nature.includes('diffuseColor *= mix(mix(clayA, clayB, ${CLAY_LAYERS.mix.toFixed(2)}), clayC, ${CLAY_LAYERS.mixC.toFixed(2)});'),
    'clay texture less regular: three rotated, differently scaled copies of the photo blended in the albedo (Tappa 10)',
  );
  assert.ok(
    nature.includes('(mat2(uClayBig.x, uClayBig.y, -uClayBig.y, uClayBig.x) * vMapUv) * uClayBig.z + uClayBigOff') && nature.includes('export function clayPattern(seed: number): ClayPattern {') && nature.includes('uClayBig: v4(r() * 360 * DEG, 0.19 + r() * 0.11),'),
    'wide dry/damp patches read with a rotated, rescaled sample drawn per set',
  );
  assert.ok(nature.includes('uClayPatch: v4(r() * 360 * DEG, 0.6 + r() * 0.45), // 2.5-4 m dry/damp patches, different at every set') && nature.includes('+ 0.6 * (patchLum / uClayMean - 1.0), -0.72, 0.72)'), 'worn court: a second, smaller rotated sample adds dry/damp dirt patches, all drawn again per set');
  // 26/12 review (owner: at the start the court must look much more even, no dark blotches): the freshly dragged swept
  // court flattens the photo's own contrast, relief, occlusion and roughness; everything returns as the wear grows.
  assert.ok(
    nature.includes('const CLAY_FLAT = { contrast: 0.72, normal: 0.65, ao: 0.75, rough: 0.6 };') && nature.includes('diffuseColor.rgb *= pow(clamp(uClayMean / max(lumTex, 0.02), 0.3, 3.2), ${CLAY_FLAT.contrast.toFixed(2)} * clayFresh);'),
    'fresh court: photo contrast pulled toward the mean tone (dark clods and pale stones flattened)',
  );
  assert.ok(nature.includes('roughnessFactor = mix(roughnessFactor, 0.9, ${CLAY_FLAT.rough.toFixed(2)} * clayFresh);'), 'fresh court: roughness variation evened out');
  assert.ok(
    nature.includes('if (mat.normalScale) mat.normalScale.set(baseNS.x * ns, baseNS.y * ns);') && nature.includes('mat.aoMapIntensity = baseAO * (1 - CLAY_FLAT.ao * fresh);') && nature.includes('if (rake > 0) {'),
    'fresh swept court only: relief and occlusion damped at wear 0 (surround and outer ground unchanged)',
  );
  assert.ok(nature.includes('setWear(w: number) {') && nature.includes('for (const c of wear) c.setWear(w);'), 'NatureView.setWear drives the three clay layers');
  const tint = (name: string): number[] => {
    const m = new RegExp(`${name}\\.color\\.setRGB\\(([^)]+)\\)`).exec(nature);
    assert.ok(m, `${name} tint found`);
    return m![1]!.split(',').map(Number);
  };
  const swept = tint('swept');
  const surround = tint('surround');
  // The orange-red is baked into the mixed photo (mean 199, 87, 44 sRGB); the material colour is now only a warm
  // brightness multiplier: red >= green >= blue, near 1 on the swept court.
  for (const [name, t] of [['swept', swept], ['surround', surround]] as [string, number[]][]) {
    assert.ok(t.length === 3 && t.every((v) => Number.isFinite(v) && v > 0), `${name} tint is three positive numbers`);
    assert.ok(t[0]! >= t[1]! && t[1]! >= t[2]!, `${name} is a warm tint (red >= green >= blue)`);
    assert.ok(t[0]! > 0.3 && t[0]! <= 1.2, `${name} is a near-neutral brightness multiplier, not the old 2.9 push`);
  }
  assert.ok(swept[0]! > surround[0]!, 'playing area brightest, surround a little darker');
  // Few tiny clay-coloured clods (200, mostly in the surround), not 560 dark pebbles scattered on the court.
  assert.ok(nature.includes('const N = 200;'), '200 crumbs instead of 560');
  assert.ok(
    nature.includes('C.setRGB(0.72 * v, 0.31 * v * (0.9 + rnd() * 0.2), 0.17 * v * (0.85 + rnd() * 0.3))'),
    'crumbs are clay-coloured clods, not dark pebbles',
  );
  const court = readFileSync('src/render/court.ts', 'utf8');
  assert.ok(court.includes("clay: { surround: '#9c5443', court: '#a55c48', line: '#efe9e0', ground: 0x4a3324 }"), 'fallback palette unchanged (hidden under the photo ground)');
  assert.ok(court.includes('wearClayTape(g, lines, px, py, m, rnd)'), 'clay lines get the worn tape pass');
  // No painted streaks or pale patches on the clay any more: those read as fake streaks, pale rectangles and
  // doodles from the game cameras (owner's review 26/12). Streaks come from play (bounce and skid marks).
  for (const gone of ['Raked clay', 'Scuffed, paler zones', 'Painted wear behind both baselines', 'Cleat marks', 'rgba(255,214,176']) {
    assert.ok(!court.includes(gone), `painted clay streak removed: ${gone}`);
  }
  // Lines keep their ITF size and position: 11 rectangles, each as wide as COURT.lineWidth across.
  const lines = clayTapeLines();
  assert.equal(lines.length, 11, '4 sidelines, centre line, 2 baselines, 2 service lines, 2 centre marks');
  assert.ok(lines.every((l) => Math.abs(l.w - 0.06) < 1e-9 || Math.abs(l.d - 0.06) < 1e-9), 'every line is 6 cm wide across');
  // Worn tape: paint erased so the clay shows through, dust veil, ridges and cracks drawn over it.
  const tape = readFileSync('src/render/clayLines.ts', 'utf8');
  for (const part of ['destination-out', 'source-over', 'wearClayTape']) assert.ok(tape.includes(part), `worn tape: ${part}`);
  // Dust on bounce (clay): orange dust made of distinct grains (grainTexture rewritten 26/12: faint haze, few dozen
  // grains in three sizes), a low skirt and heavier dark grit, sizes 4-14 cm (smaller than before).
  const fx = readFileSync('src/render/effects.ts', 'utf8');
  const clayFx = fx.slice(fx.indexOf("if (surface === 'clay') {", fx.indexOf('const spawnBounce')));
  assert.ok(fx.includes('function grainTexture()') && fx.includes("surface === 'clay' ? grainTexture() : radialTexture(1, true)"), 'clay dust uses the grainy texture');
  assert.ok(fx.includes('rgba(255,255,255,0.10)') && fx.includes('for (let cl = 0; cl < 16; cl++)'), 'dust texture: only a faint haze (0.10, was 0.26) with grains grouped in clumps');
  assert.ok(clayFx.includes('const spray = Math.round(22 + 20 * k)'), 'spray particles grow with impact strength (more, smaller grains)');
  assert.ok(clayFx.includes('const skirt = Math.round(5 + 5 * k)') && clayFx.includes('const grains = Math.round(8 + 8 * k)'), 'skirt and grit grains too (grit: 8 + 8 k)');
  assert.ok(clayFx.includes('life: rnd(0.35, 0.8), s0: rnd(0.036, 0.056), s1: rnd(0.08, 0.13), g: -0.7, drag: 1.6'), 'spray sizes 4-13 cm (was 5-20 cm)');
  assert.ok(clayFx.includes('life: rnd(0.3, 0.55), s0: rnd(0.014, 0.022), s1: 0.012, g: -5.5, drag: 0.5'), 'heavy grit arcs and falls back, dark clay colour');
  assert.ok(/r: rnd\(0\.96, 1\.0\), gcol: rnd\(0\.56, 0\.66\), b: rnd\(0\.36, 0\.46\)/.test(clayFx), 'dust is pale orange-peach, lighter than the clay');
  // Bounce marks: life and max were swapped (0.72 s instead of 7 s on clay, same error on every surface).
  // 26/12 refinement: oval pressed scar along the ball direction (rot), broken-edge blotch, softer colours.
  assert.ok(fx.includes('function claySmearTexture()') && fx.includes("surface === 'clay' ? claySmearTexture() : radialTexture(0.95, true)"), 'clay mark uses the broken-edge blotch; hard/indoor keep the old round soft mark');
  assert.ok(fx.includes('setWear(w: number): void;') && fx.includes('clearMarks(): void;'), 'effects view: surface wear and re-drag mark clearing exposed to main.ts');
  assert.ok(fx.includes("g.globalCompositeOperation = 'destination-out'") && fx.includes("g.globalCompositeOperation = 'source-over'"), 'blotch: lobes added and bites removed toward the rim (no clean circle)');
  assert.ok(clayFx.includes('const halo = 0.36 + 0.10 * k;') && clayFx.includes('const crater = 0.21 + 0.07 * k;'), 'oval sizes');
  assert.ok(clayFx.includes('mark(x, z, 7, 7, halo, 0.92, 0.55, 0.34, halo * 1.5, rot)'), 'clay bounce mark: pale dust halo 1.5x longer than wide along the ball direction, 7 s');
  assert.ok(clayFx.includes('mark(x, z, 7, 7, crater, 0.6, 0.255, 0.135, crater * 1.8, rot)'), 'clay bounce mark: softer darker centre 1.8x longer (was 0.52, 0.22, 0.115 round), 7 s');
  assert.ok(clayFx.includes('mark(x - ux * 0.1, z - uz * 0.1, 7, 7, 0.055 + 0.015 * k, 0.62, 0.26, 0.14, 0.24 + 0.1 * k, rot)'), 'small trailing skid behind the contact point along the ball direction');
  assert.ok(fx.includes('const MAX_MARKS = 32;') && fx.includes('const MAX_P = 320;'), 'room for 3 mark layers per bounce and more grains');
  assert.ok(fx.includes('mark(x, z, 6, 6,') && fx.includes('mark(x, z, 1.6, 1.6,') && fx.includes('mark(x, z, 1.3, 1.3,'), 'grass 6 s, hard 1.6 s, indoor 1.3 s marks too');
  assert.ok(fx.includes('mark(cx + nx * 0.085') && fx.includes('mark(cx - nx * 0.085'), 'skid mark leaves three parallel dragged streaks');
  assert.ok(clayFx.indexOf('emit(') < clayFx.indexOf('if (marksOn) {'), 'dust is emitted before the mark');
  // The clay surface comes from nature.ts + the markings overlay only: the bowl and garden add no ground layer.
  const bowl = readFileSync('src/render/clubBowl.ts', 'utf8');
  const med = readFileSync('src/render/mediterranean.ts', 'utf8');
  assert.ok(!/ground/i.test(bowl) && !/ground/i.test(med), 'no ground plane added by the stands or the garden');
  const world = readFileSync('src/config.ts', 'utf8');
  assert.ok(world.includes('runBack: { hard: 9.5, clay: 9.75, grass: 9.0, indoor: 9.2 }'), 'clay run-off unchanged (9.75); other venues widened in Tappa 5');
  // Wear over the match: constant in config.ts, counted on the point event in main.ts, reset on a new match.
  assert.ok(world.includes('export const CLAY_WEAR = { pointsFull: 24 } as const;'), 'clay wear constant: full worn look after 24 points');
  const mainTs = readApp();
  assert.ok(mainTs.includes('pointsPlayed++;') && mainTs.includes('applySurfaceWear();'), 'every point adds wear (clay and grass, through the same helper)');
  assert.ok(mainTs.includes('const w = full > 0 ? Math.min(1, pointsPlayed / full) : 0;') && mainTs.includes('natureView.setWear(w);') && mainTs.includes('fx.setWear(w);'), 'wear 0..1 shared by the ground look and the bounce effects');
  assert.ok(mainTs.includes('pointsPlayed = 0;') && mainTs.includes('applySurfaceWear(); // freshly dragged clay / fresh lawn at the first point') && mainTs.includes('fx.clearMarks();'), 'a new match starts freshly dragged with no old marks');
  // 26/12 sera: real clay is re-dragged between sets — the court is clean again and the wear starts over from 0.
  assert.ok(
    mainTs.includes("if (e.type === 'set' && surface === 'clay' && match.score.winner === null) {") && mainTs.includes('// New set on clay (the match goes on): like real groundskeepers, the court is re-dragged during the break —'),
    'clay re-dragged in every new set: wear reset to 0 and old marks cleared; grass is not reset',
  );
  assert.ok(world.includes('export const GRASS_WEAR = { pointsFull: 40 } as const;'), 'grass wear constant: slower than clay (40 points instead of 24), never reset between sets');
  const fxTs = readFileSync('src/render/effects.ts', 'utf8');
  assert.ok(fxTs.includes('clearMarks() {') && fxTs.includes("marks[i]!.alive = false;\n        mMesh.setMatrixAt(i, ZERO);"), 'effects can clear every mark on a re-dragged court');
  // Match format: best of three sets by default (so the set break exists), ?set=1 for a single set.
  assert.ok(mainTs.includes("let setsToWin = startChoices.format === '1set' ? 1 : 2;") && mainTs.includes('newMatchState((Date.now() >>> 0) || 1, difficulty, setsToWin, surface, twoPlayer)'), 'best of three sets by default, Gioca format or ?set=1 for a single set');
  // The oval mark uses the ball direction, live and in the replay (hard/indoor colour of the mark unchanged).
  assert.ok(mainTs.includes('Math.atan2(-bv.z, bv.x) : 0)') && mainTs.includes('Math.atan2(-rvz, rvx) : 0)'), 'bounce rotation from the ball velocity in play and in the replay');
});


test('terra Tappa 10: il primo punto parte davvero spianato e ogni set ha macchie di terra diverse', () => {
  const nature = readFileSync('src/render/nature.ts', 'utf8');
  const mainTs = readApp();
  // Root cause of the owner's report (first point stained, second point suddenly clean): with ?avvio=1 the setup menu
  // never calls resetMatch, so applySurfaceWear() never ran before the first point and the clay kept the full-strength
  // photo relief and occlusion until the first point event set wear 1/24.
  const menu = mainTs.indexOf("if (query.get('avvio') !== '1') {");
  assert.ok(menu > 0, 'startup menu line found');
  const firstWear = mainTs.indexOf('applySurfaceWear();', menu);
  assert.ok(firstWear > menu && firstWear - menu < 1800 && mainTs.slice(firstWear - 1000, firstWear).includes('also the first match'), 'the first match (no menu) is initialised fresh before the game loop');
  assert.ok(mainTs.indexOf('function applySurfaceWear') < menu, 'the helper is defined before the startup call');
  // Pattern seed: a new random blend for every new match and every new set (clay re-dragged, grass keeps its wear).
  assert.ok(nature.includes('setPattern(seed: number): void;') && nature.includes('setPattern(seed: number) {\n      applyClayPattern(pat, seed);\n    },') && nature.includes('setPattern(seed: number) {\n      applyGrassPattern(pat, seed);\n      setMeadow(meadow, seed + 11, MEADOW_SCALE);\n    },'), 'both grounds expose setPattern');
  assert.ok(mainTs.includes('let patternSeed = 20251229;') && mainTs.includes('patternSeed = (Math.imul(patternSeed, 1664525) + 1013904223) >>> 0;'), 'seeded LCG for the per-set patterns (no Math.random)');
  assert.ok((mainTs.match(/natureView\.setPattern\(nextPatternSeed\(\)\)/g) ?? []).length >= 3, 'setPattern called on new match, new clay set and new grass set');
  assert.ok(mainTs.includes("if (e.type === 'set' && surface === 'clay' && match.score.winner === null) {\n        pointsPlayed = 0;\n        natureView.setPattern(nextPatternSeed()); // Tappa 10: new set, new random dirt marks on the re-dragged clay"), 'clay: new set re-drags the court and draws new dirt marks');
  assert.ok(mainTs.includes("if (e.type === 'set' && surface === 'grass' && match.score.winner === null) natureView.setPattern(nextPatternSeed());"), 'grass: the lawn blend changes with every new set too');
  // Unit check of the pattern builder: two seeds give different blends, the same seed is reproducible.
  const a = clayPattern(11);
  const b = clayPattern(12);
  const a2 = clayPattern(11);
  assert.deepEqual(a.uClayB.value.toArray(), a2.uClayB.value.toArray(), 'same seed, same blend');
  const differs = a.uClayB.value.x !== b.uClayB.value.x && a.uClayC.value.x !== b.uClayC.value.x && a.uClayBig.value.x !== b.uClayBig.value.x;
  assert.ok(differs, 'different seeds, different rotations of all three clay layers');
  for (const p of [a, b]) {
    assert.ok(p.uClayB.value.z >= 1.22 && p.uClayB.value.z <= 1.48, 'second layer scale');
    assert.ok(p.uClayC.value.z >= 0.6 && p.uClayC.value.z <= 0.88, 'third layer scale');
    assert.ok(p.uClayBig.value.z >= 0.19 && p.uClayBig.value.z <= 0.3, 'wide patch scale');
    assert.ok(p.uClayPatch.value.z >= 0.6 && p.uClayPatch.value.z <= 1.05, 'dirt patch scale');
    for (const v of [p.uClayB.value, p.uClayC.value, p.uClayBig.value]) assert.ok(Math.abs(Math.hypot(v.x, v.y) - 1) < 1e-9, 'rotation is a unit cos/sin pair');
    for (const o of [p.uClayOffB.value, p.uClayOffC.value, p.uClayBigOff.value]) assert.ok(o.x >= 0 && o.x < 1 && o.y >= 0 && o.y < 1, 'offsets in 0..1');
  }
});
