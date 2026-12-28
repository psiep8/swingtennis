// Tappa 2 — live state map on the cement floors (hard, indoor).
// The court canvas (court.ts) carries the paint, the surround and the white lines; the state map (stateMap.ts) adds
// live footfalls, slides and ball bounces. Tappa 6 (owner's photos): the asphalt photo is not applied at all any
// more — no colour, no normal map, no roughness map: even its relief and sheen still read as wavy dark streaks on
// the cement floors of hard and indoor. Clay and grass get the no-op: their photographed GLB grounds already carry
// full PBR maps.
import * as THREE from 'three';
import { courtWorld } from '../config.ts';
import type { SurfaceName } from '../sim/ball.ts';
import { StateMap } from './stateMap.ts';

// How each kind of mark shows on the floor. radius (m) and strength (0..1) go into the state map; paint (albedo
// darkening) and rough (roughness shift) are the weights of the floor shader. Owner's review 28/12: the bounce
// marks were far too visible (dark dots everywhere), so they are now a faint small dot; footfalls and slide
// scuffs stay soft.
const LOOK = {
  foot: { radius: 0.28, strength: 0.5, paint: 0.2, rough: 0.06 },
  scuff: { radius: 0.16, strength: 0.9, paint: 0.3, rough: -0.04 },
  bounce: { radius: 0.12, strength: 0.7, paint: 0.07, rough: 0 },
} as const;
// The glossy indoor floor reflects much of the hall lights, so the same paint change reads weaker there: every
// shader weight is doubled indoors (cement 1). PAINT_FLOOR keeps overlapping saturated marks from going pure black.
const STATE_GAIN = { hard: 1, indoor: 1.3 } as const;
const PAINT_FLOOR = 0.08;

export type FloorDetail = {
  /** Soft mark from a real event: a footfall ('foot') or a ball bounce ('bounce'). */
  stamp(kind: 'foot' | 'bounce', x: number, z: number): void;
  /** Rubber scuff streak along a slide from (x0, z0) to (x1, z1). */
  scuff(x0: number, z0: number, x1: number, z1: number): void;
  update(dt: number): void;
};

const noop: FloorDetail = { stamp() {}, scuff() {}, update() {} };

/** GLSL shared by hard and indoor floors: the state map darkens the albedo and shifts the roughness. */
function hook(mat: THREE.MeshStandardMaterial, state: StateMap, gain: number): void {
  const uniforms = { tState: { value: state.tex } };
  // The shader gets the weights already scaled by the stage gain (GLSL needs float literals).
  const lit = (n: number) => n.toFixed(3);
  const scaled = (n: number) => lit(n * gain);
  const rgb = (c: { foot: number; scuff: number; bounce: number }) => `vec3(${scaled(c.foot)}, ${scaled(c.scuff)}, ${scaled(c.bounce)})`;
  const paint = rgb({ foot: LOOK.foot.paint, scuff: LOOK.scuff.paint, bounce: LOOK.bounce.paint });
  const rough = `vec2(${scaled(LOOK.foot.rough)}, ${scaled(LOOK.scuff.rough)})`;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D tState;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        // State map only: real footfalls, slides and bounces darken the paint slightly (no photo modulation and no
        // extra texture that can read as streaks). State map over the whole court world (vMapUv follows the plane:
        // v grows toward -z).
        {
          vec3 st = texture2D(tState, vec2(vMapUv.x, 1.0 - vMapUv.y)).rgb;
          diffuseColor.rgb *= max(${lit(PAINT_FLOOR)}, 1.0 - dot(st, ${paint}));
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        {
          vec3 st = texture2D(tState, vec2(vMapUv.x, 1.0 - vMapUv.y)).rgb;
          roughnessFactor = clamp(roughnessFactor + dot(st.rg, ${rough}), 0.05, 1.0);
        }`,
      );
  };
  mat.customProgramCacheKey = () => `floor-state-${gain}`; // one program for each gain
  mat.needsUpdate = true;
}

/** Attach the live state map to the cement floor (hard, indoor; no-op on clay and grass). */
export function dressFloorDetail(court: THREE.Group, surface: SurfaceName): FloorDetail {
  if (surface !== 'hard' && surface !== 'indoor') return noop;
  const floor = court.getObjectByName('court-floor') as THREE.Mesh | undefined;
  const mat = floor?.material as THREE.MeshStandardMaterial | undefined;
  if (!floor || !mat) return noop;
  const { w, d } = courtWorld(surface);
  const state = new StateMap(w, d);
  hook(mat, state, STATE_GAIN[surface]);
  return {
    stamp(kind, x, z) {
      state.stamp(kind, x, z, LOOK[kind].radius, LOOK[kind].strength);
    },
    scuff(x0, z0, x1, z1) {
      state.stampLine('scuff', x0, z0, x1, z1, LOOK.scuff.radius, LOOK.scuff.strength);
    },
    update(dt) {
      state.update(dt);
    },
  };
}
