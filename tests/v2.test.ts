import { readApp } from './sorgenti.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { CLOTH } from '../src/config.ts';
import {
  clothWeights, clothLocalOffset, clothDebugColor, CLOTH_ZONE,
  type ClothBones, type ClothWeightsInput,
} from '../src/render/clothWeights.ts';
import {
  createClothSprings, resetClothSprings, stepClothSprings, windToModel, CLOTH_SPRINGS,
  type ClothSpringsState, type ClothStepInput,
} from '../src/render/clothSprings.ts';
import { CLOTH_GLSL_DECL, clothVertexGlsl, CLOTH_CACHE_KEY } from '../src/render/clothShader.ts';
import { CHARACTER_MODELS } from '../src/character/character.ts';

const read = (p: string): string => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

const BONE_NAMES = [
  'Hips', 'Spine02', 'Spine01', 'Spine', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm',
  'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot', 'LeftShoulder',
  'RightShoulder', 'Head', 'neck', 'LeftToeBase', 'RightToeBase',
];
const BONES: ClothBones = {
  hips: { x: 0, y: 0.50, z: 0 }, spine02: { x: 0, y: 0.58, z: 0 }, spine: { x: 0, y: 0.66, z: 0 },
  armL: { x: 0.18, y: 0.70, z: 0 }, foreL: { x: 0.30, y: 0.62, z: 0 }, handL: { x: 0.40, y: 0.54, z: 0 },
  armR: { x: -0.18, y: 0.70, z: 0 }, foreR: { x: -0.30, y: 0.62, z: 0 }, handR: { x: -0.40, y: 0.54, z: 0 },
  upLegL: { x: 0.08, y: 0.48, z: 0 }, legL: { x: 0.09, y: 0.27, z: 0 }, footL: { x: 0.09, y: 0.08, z: 0 },
  upLegR: { x: -0.08, y: 0.48, z: 0 }, legR: { x: -0.09, y: 0.27, z: 0 }, footR: { x: -0.09, y: 0.08, z: 0 },
};
const SKIN: [number, number, number] = [205, 150, 120];
const BLUE: [number, number, number] = [60, 80, 150];
const RED: [number, number, number] = [190, 45, 50];
type V = { p: [number, number, number]; bone: string; color: [number, number, number] };
function makeInput(verts: V[]): { inp: ClothWeightsInput; at: (name: string) => number } {
  const n = verts.length;
  const pos = new Float32Array(n * 3), colors = new Uint8Array(n * 3);
  const skinIndex = new Uint16Array(n * 4), skinWeight = new Float32Array(n * 4);
  verts.forEach((v, i) => {
    pos.set(v.p, i * 3); colors.set(v.color, i * 3);
    skinIndex[i * 4] = BONE_NAMES.indexOf(v.bone); skinWeight[i * 4] = 1;
  });
  const at = (name: string): number => verts.findIndex((v) => v.bone === name);
  return { inp: { pos, colors, skinIndex, skinWeight, boneNames: BONE_NAMES, bones: BONES }, at };
}

test('V2 weights: zones, max weights and skin/head/hand/foot exclusions', () => {
  const verts: V[] = [
    { p: [0.40, 0.54, 0], bone: 'LeftHand', color: SKIN }, // skin reference
    { p: [0, 0.85, 0], bone: 'Head', color: [110, 70, 40] }, // hair highlight (would pollute the old reference)
    { p: [0, 0.86, 0.02], bone: 'Head', color: BLUE }, // head always 0
    { p: [0, 0.66, 0.05], bone: 'Spine', color: BLUE }, // torso front
    { p: [0, 0.64, -0.06], bone: 'Spine01', color: BLUE }, // torso back
    { p: [0, 0.505, 0.06], bone: 'Hips', color: BLUE }, // shirt hem front
    { p: [0, 0.505, -0.06], bone: 'Hips', color: BLUE }, // shirt hem back
    { p: [0.24, 0.66, 0], bone: 'LeftArm', color: BLUE }, // upper sleeve t = 0.5
    { p: [-0.24, 0.66, 0], bone: 'RightArm', color: BLUE },
    { p: [0.305, 0.616, 0], bone: 'LeftForeArm', color: [126, 115, 98] }, // olive long sleeve (low sat, near skin chroma)
    { p: [0.34, 0.59, 0.02], bone: 'LeftForeArm', color: SKIN }, // bare forearm skin
    { p: [0.35, 0.60, 0.03], bone: 'LeftForeArm', color: [150, 100, 70] }, // shaded skin
    { p: [0.089, 0.291, 0.02], bone: 'LeftUpLeg', color: RED }, // shorts hem left
    { p: [-0.089, 0.291, 0.02], bone: 'RightUpLeg', color: RED }, // shorts hem right
    { p: [0.09, 0.20, 0], bone: 'LeftLeg', color: RED }, // long trouser shin
    { p: [0.09, 0.20, 0.02], bone: 'LeftLeg', color: SKIN }, // bare shin skin
    { p: [0.09, 0.12, 0], bone: 'LeftLeg', color: BLUE }, // below foot cut
    { p: [0.42, 0.52, 0], bone: 'LeftHand', color: BLUE }, // hand always 0
    { p: [0.09, 0.10, 0.05], bone: 'LeftFoot', color: BLUE }, // foot always 0
  ];
  const { inp, at } = makeInput(verts);
  const r = clothWeights(inp);
  // Reference is the hand skin, not the brown hair highlight.
  for (let k = 0; k < 3; k++) assert.ok(Math.abs(r.skin[k]! - SKIN[k]!) < 1e-6, `skin ref ${r.skin}`);

  const hemF = at('Hips'); // first Hips
  assert.ok(Math.abs(r.cloth[hemF]! - 1) < 1e-5 && r.zone[hemF] === CLOTH_ZONE.hemFront);
  // torso front/back use Spine bones -> find by index in verts
  const idx = (bone: string, nth = 0): number => verts.map((v, i) => (v.bone === bone ? i : -1)).filter((i) => i >= 0)[nth]!;
  const chest = idx('Spine'), back = idx('Spine01');
  assert.ok(Math.abs(r.cloth[chest]! - CLOTH.weights.torso) < 1e-5 && r.zone[chest] === CLOTH_ZONE.hemFront);
  assert.ok(Math.abs(r.cloth[back]! - CLOTH.weights.torso) < 1e-5 && r.zone[back] === CLOTH_ZONE.hemBack);
  const hemBack = verts.findIndex((v) => v.bone === 'Hips' && v.p[2] < 0);
  assert.ok(Math.abs(r.cloth[hemBack]! - 1) < 1e-5 && r.zone[hemBack] === CLOTH_ZONE.hemBack);
  const armL = idx('LeftArm'), armR = idx('RightArm');
  assert.ok(Math.abs(r.cloth[armL]! - CLOTH.weights.sleeve) < 1e-5 && r.zone[armL] === CLOTH_ZONE.sleeveLeft);
  assert.ok(Math.abs(r.cloth[armR]! - CLOTH.weights.sleeve) < 1e-5 && r.zone[armR] === CLOTH_ZONE.sleeveRight);
  const foreCloth = idx('LeftForeArm', 0), bareSkin = idx('LeftForeArm', 1), shadedSkin = idx('LeftForeArm', 2);
  assert.ok(r.cloth[foreCloth]! > 0.3 && r.cloth[foreCloth]! <= CLOTH.weights.sleeve && r.zone[foreCloth] === CLOTH_ZONE.sleeveLeft, 'olive sleeve is cloth');
  assert.equal(r.cloth[bareSkin], 0, 'bare forearm skin is immobile');
  assert.equal(r.cloth[shadedSkin], 0, 'shaded skin is still skin');
  const shortsL = idx('LeftUpLeg'), shortsR = idx('RightUpLeg');
  assert.ok(Math.abs(r.cloth[shortsL]! - 1) < 1e-4 && r.zone[shortsL] === CLOTH_ZONE.legLeft);
  assert.ok(Math.abs(r.cloth[shortsR]! - 1) < 1e-4 && r.zone[shortsR] === CLOTH_ZONE.legRight);
  const shin = idx('LeftLeg', 0), shinSkin = idx('LeftLeg', 1), belowCut = idx('LeftLeg', 2);
  assert.ok(r.cloth[shin]! > 0.05 && r.cloth[shin]! < 1 && r.zone[shin] === CLOTH_ZONE.legLeft, 'trouser shin moves toward the knee');
  assert.equal(r.cloth[shinSkin], 0);
  assert.equal(r.cloth[belowCut], 0);
  assert.equal(r.cloth[idx('Head', 0)], 0); // head bone, even if texture were skin
  assert.equal(r.cloth[idx('Head', 1)], 0);
  assert.equal(r.cloth[verts.findIndex((v) => v.bone === 'LeftHand' && v !== verts[idx('LeftHand')])], 0);
  assert.equal(r.cloth[idx('LeftFoot')], 0);
  for (let i = 0; i < verts.length; i++) assert.ok(r.cloth[i]! >= 0 && r.cloth[i]! <= 1);
  assert.equal(at('LeftHand') >= 0, true);
});

test('V2 weights: face/neck fallback reference when no hand vertex exists', () => {
  const { inp } = makeInput([
    { p: [0, 0.85, 0.02], bone: 'Head', color: SKIN },
    { p: [0.34, 0.59, 0.02], bone: 'LeftForeArm', color: SKIN },
  ]);
  const r = clothWeights(inp);
  for (let k = 0; k < 3; k++) assert.ok(Math.abs(r.skin[k]! - SKIN[k]!) < 1e-6);
  assert.equal(r.cloth[1], 0);
});

test('V2: cm conversion to quantised local units and debug colours', () => {
  assert.equal(clothLocalOffset(0.03, 1e-6), 30000); // player.glb / opponent.glb scale
  assert.ok(Math.abs(clothLocalOffset(0.03, 1e-2) - 3) < 1e-9); // centimetre GLBs
  assert.ok(Math.abs(clothLocalOffset(1, 1e-6) / clothLocalOffset(1, 1e-2) - 1e4) < 1e-6);
  assert.ok(Number.isFinite(clothLocalOffset(0.03, 0)));
  const zero = clothDebugColor(0, 0);
  assert.ok(zero[0]! < 0.2 && zero[1]! < 0.2);
  const full = Array.from({ length: 6 }, (_, z) => clothDebugColor(1, z));
  assert.equal(new Set(full.map((c) => c.join(','))).size, 6, 'six distinct zone colours');
  const half = clothDebugColor(0.5, 0);
  assert.ok(half[0]! < full[0]![0]!, 'weight dims the debug colour');
});

test('V2: limits stay inside the roadmap (hem 3 cm, torso 1 cm, sleeve 1.5 cm, shorts 2.5 cm)', () => {
  assert.equal(CLOTH_SPRINGS, 6);
  assert.equal(CLOTH.zones.length, 6);
  const waveVec = Math.hypot(1, 0.5); // shader: ct1 * cw1 + ct2 * cw2 * 0.5
  const maxDisp = (i: number): number => (1 + 0.18) * CLOTH.zones[i]!.max + waveVec * CLOTH.waveMax;
  const tol = 1e-9;
  for (const i of [0, 1]) {
    assert.ok(maxDisp(i) <= 0.03 + tol, `hem ${maxDisp(i)}`);
    assert.ok(maxDisp(i) * CLOTH.weights.torso <= 0.01 + tol, `torso ${maxDisp(i) * CLOTH.weights.torso}`);
  }
  for (const i of [2, 3]) assert.ok(maxDisp(i) * CLOTH.weights.sleeve <= 0.015 + tol, `sleeve ${maxDisp(i) * CLOTH.weights.sleeve}`);
  for (const i of [4, 5]) assert.ok(maxDisp(i) <= 0.025 + tol, `shorts ${maxDisp(i)}`);
  const hz = [CLOTH.zones[0]!, CLOTH.zones[1]!];
  const sh = [CLOTH.zones[2]!, CLOTH.zones[3]!];
  const lg = [CLOTH.zones[4]!, CLOTH.zones[5]!];
  for (const z of hz) assert.ok(z.freq >= 2.5 && z.freq <= 4 && z.damping >= 0.35 && z.damping <= 0.5);
  for (const z of sh) assert.ok(z.freq >= 2.5 && z.freq <= 4 && z.damping >= 0.35 && z.damping <= 0.5);
  for (const z of lg) assert.ok(z.freq >= 4 && z.freq <= 6 && z.damping >= 0.35 && z.damping <= 0.5);
});

const base = (over: Partial<ClothStepInput> = {}): ClothStepInput => ({
  dt: 1 / 60, vLeft: 0, vForward: 0, windLeft: 0, windForward: 0, yawRate: 0, twistRate: 0, ...over,
});
const mags = (s: ClothSpringsState): number[] => Array.from({ length: CLOTH_SPRINGS }, (_, i) => Math.hypot(s.p[i * 2]!, s.p[i * 2 + 1]!));

test('V2 springs: idle with calm wind is almost still (zero wind = zero)', () => {
  const s = createClothSprings();
  for (let i = 0; i < 240; i++) {
    const wave = stepClothSprings(s, base());
    assert.equal(wave, 0);
  }
  for (const m of mags(s)) assert.ok(m < 1e-9, `no wind, no move: ${m}`);
  // Calm day (0-1 m/s): a couple of millimetres at most, ripple under half a millimetre.
  const c = createClothSprings();
  for (let i = 0; i < 240; i++) {
    const w = stepClothSprings(c, base({ windLeft: 0.5, windForward: 0.3 }));
    assert.ok(w > 0 && w <= 0.0004, `calm ripple ${w}`);
  }
  for (const m of mags(c)) assert.ok(m < 0.006, `calm idle too big: ${m}`);
});

test('V2 springs: running with calm air moves shirt hem and shorts backwards, bounded', () => {
  const s = createClothSprings();
  let t = 0;
  for (let i = 0; i < 24; i++) { t += 1 / 60; stepClothSprings(s, base({ vForward: Math.min(7, 17.5 * t) })); }
  let wave = 0;
  for (let i = 0; i < 180; i++) wave = stepClothSprings(s, base({ vForward: 7 }));
  const iz = (z: number): number => z * 2 + 1;
  assert.ok(s.p[iz(CLOTH_ZONE.hemFront)]! < -0.015, `hem swings back: ${s.p[iz(CLOTH_ZONE.hemFront)]}`);
  assert.ok(s.p[iz(CLOTH_ZONE.legLeft)]! < -0.01, `shorts swing back: ${s.p[iz(CLOTH_ZONE.legLeft)]}`);
  assert.ok(wave > 0.0025 && wave <= CLOTH.waveMax, `ripple at speed: ${wave}`);
  for (let i = 0; i < CLOTH_SPRINGS; i++) assert.ok(mags(s)[i]! <= CLOTH.zones[i]!.max + 1e-6);
});

test('V2 springs: braking makes hem and shorts swing forward (inertia)', () => {
  const s = createClothSprings();
  for (let i = 0; i < 120; i++) stepClothSprings(s, base({ vForward: 7 }));
  let maxForward = -Infinity;
  for (let i = 0; i < 24; i++) { // 0.4 s braking from 7 m/s to 0
    const v = 7 * (1 - (i + 1) / 24);
    stepClothSprings(s, base({ vForward: v }));
    maxForward = Math.max(maxForward, s.p[CLOTH_ZONE.hemFront * 2 + 1]!, s.p[CLOTH_ZONE.legLeft * 2 + 1]!);
  }
  for (let i = 0; i < 60; i++) {
    stepClothSprings(s, base());
    maxForward = Math.max(maxForward, s.p[CLOTH_ZONE.hemFront * 2 + 1]!, s.p[CLOTH_ZONE.legLeft * 2 + 1]!);
  }
  assert.ok(maxForward > 0.004, `braking must swing the cloth forward: ${maxForward}`);
  for (let i = 0; i < CLOTH_SPRINGS; i++) assert.ok(mags(s)[i]! <= CLOTH.zones[i]!.max + 1e-6);
});

test('V2 springs: turning and torso twist make the cloth lag to the left/right', () => {
  const s = createClothSprings();
  for (let i = 0; i < 60; i++) stepClothSprings(s, base({ yawRate: 6, twistRate: 2 })); // turn right
  assert.ok(s.p[CLOTH_ZONE.hemFront * 2]! > 0.002, `hem lags left: ${s.p[0]}`);
  assert.ok(s.p[CLOTH_ZONE.sleeveLeft * 2]! > 0.001, `sleeve lags left: ${s.p[CLOTH_ZONE.sleeveLeft * 2]}`);
  assert.ok(s.p[CLOTH_ZONE.legLeft * 2]! > 0.0004, `shorts lag left: ${s.p[CLOTH_ZONE.legLeft * 2]}`);
  for (let i = 0; i < 180; i++) stepClothSprings(s, base({ yawRate: -6, twistRate: -2 })); // turn left
  assert.ok(s.p[CLOTH_ZONE.hemFront * 2]! < -0.001, `hem then lags right: ${s.p[0]}`);
});

test('V2 springs: stable with different dt and velocity shocks, never explodes', () => {
  for (const dt of [1 / 240, 1 / 120, 1 / 60, 1 / 30, 0.1]) {
    const s = createClothSprings();
    let t = 0;
    for (let i = 0; i < Math.round(5 / dt); i++) {
      t += dt;
      const shock = i === 20 ? 60 : 0;
      const wave = stepClothSprings(s, base({
        dt, vForward: 7 * Math.sin(t * 5) + shock, vLeft: 3 * Math.cos(t * 7),
        windLeft: 9 * Math.sin(t * 2.3), windForward: 4 * Math.cos(t * 1.7),
        yawRate: 9 * Math.sin(t * 6), twistRate: 12 * Math.cos(t * 8),
      }));
      assert.ok(Number.isFinite(wave) && wave >= 0 && wave <= CLOTH.waveMax + 1e-9);
      for (let j = 0; j < CLOTH_SPRINGS; j++) {
        const m = Math.hypot(s.p[j * 2]!, s.p[j * 2 + 1]!);
        assert.ok(Number.isFinite(m) && m <= CLOTH.zones[j]!.max + 1e-6, `dt ${dt} zone ${j} m ${m}`);
        assert.ok(Number.isFinite(s.v[j * 2]!) && Number.isFinite(s.v[j * 2 + 1]!));
      }
    }
  }
  // Reset: back to rest and no acceleration kick on the first frame.
  const s = createClothSprings();
  for (let i = 0; i < 60; i++) stepClothSprings(s, base({ vForward: 7, windForward: 5 }));
  resetClothSprings(s);
  stepClothSprings(s, base({ vForward: 7, windForward: 0 }));
  assert.ok(Math.hypot(s.p[0]!, s.p[1]!) < 0.004, 'no kick after reset');
});

test('V2: world wind to model-local axes', () => {
  const a = windToModel(5, 0, Math.PI / 2); // model faces +x: a +x wind is forward
  assert.ok(Math.abs(a.left) < 1e-9 && Math.abs(a.forward - 5) < 1e-9);
  const b = windToModel(0, 3, Math.PI / 2); // world +z is the character's right = model -X
  assert.ok(Math.abs(b.left + 3) < 1e-9 && Math.abs(b.forward) < 1e-9);
  const c = windToModel(0, 5, 0); // model faces +z world
  assert.ok(Math.abs(c.forward - 5) < 1e-9);
  const d = windToModel(2, -4, 0.7);
  assert.ok(Math.abs(Math.hypot(d.left, d.forward) - Math.hypot(2, 4)) < 1e-9);
});

test('V2: cloth shader displaces after skinning, outward normals only, metres -> local units', () => {
  for (const u of ['uClothSpring', 'uClothTime', 'uClothWave', 'aCloth', 'aClothZone', 'aClothPos']) {
    assert.ok(CLOTH_GLSL_DECL.includes(u), `missing ${u}`);
  }
  assert.ok(CLOTH_GLSL_DECL.includes('uClothSpring[6]'));
  const glsl = clothVertexGlsl();
  assert.ok(glsl.includes('uClothSpring[cz]'));
  assert.ok(glsl.includes('aClothPos'));
  assert.ok(glsl.includes('uClothTime * ' + CLOTH.waveTimeRate.toFixed(1)));
  assert.ok(glsl.includes('objectNormal'));
  assert.ok(glsl.includes('if (cin < 0.0) cd -= cn * cin;'), 'cloth never goes inward along the normal');
  assert.ok(glsl.includes('transformed += cd / max(length(modelMatrix[0].xyz), 1e-12);'), 'metres -> mesh local units');
  assert.ok(CLOTH_CACHE_KEY.length > 0);
  const src = read('src/render/cloth.ts');
  assert.ok(src.includes(".replace('#include <skinning_vertex>', `#include <skinning_vertex>\\n${code}`)"));
  assert.ok(src.includes('mesh.getVertexPosition(i, tmp)'));
  assert.ok(src.includes('clothDebugColor'));
  assert.ok(src.includes('vertexColors: true'));
  assert.ok(src.includes('sampleColors(mesh, texCache)'));
});

test('V2 wiring: both players, chosen models, creator debug view and wind', () => {
  const human = read('src/render/human.ts');
  assert.ok(human.includes('setupCloth(model, { debug: opts.clothDebug === true })'));
  assert.ok(human.includes('cloth,'));
  const player = read('src/render/player.ts');
  assert.ok(player.includes('human.cloth.update('));
  assert.ok(player.includes('vLeft: -bv.right, vForward: bv.forward'));
  assert.ok(player.includes('windToModel(inp.wind.x, inp.wind.z, human.root.rotation.y)'));
  assert.ok(player.includes('human.cloth.reset()'));
  const main = readApp();
  assert.ok(main.includes("const clothDebug = query.get('debug') === 'stoffa'"));
  assert.ok((main.match(/clothDebug/g) ?? []).length >= 3, 'clothDebug on the flag and both player views');
  assert.ok((main.match(/wind: windNow/g) ?? []).length === 4, 'wind reaches the live and replay updates of both players');
  assert.ok(main.includes("const windNow = surface === 'indoor' ? { x: 0, z: 0 } : windAt("));
  const av = read('src/render/avatarPreview.ts');
  assert.ok(av.includes("get('debug') === 'stoffa'"));
  assert.ok(av.includes('setupCloth(inner, { debug: clothDebug })'));
  assert.ok(human.indexOf('setupCloth(model') < human.indexOf('root.add(model)'), 'cloth is computed before the scaled/rotated holder');
  assert.equal(CHARACTER_MODELS.length, 6);
  for (const m of CHARACTER_MODELS) assert.ok(existsSync(new URL(`../public/models/${m.file}`, import.meta.url)), `missing model ${m.file}`);
});
