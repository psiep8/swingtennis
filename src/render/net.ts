// Tennis net (27/12 notte, milestone "rete custom"): no imported model any more — the whole net is built in code
// (netMesh.ts + netTex.ts): knotted square mesh of round black cords with a knot on every crossing, white stitched
// top tape, black centre strap, round wooden posts on steel feet. Everything bends on hits with the netMotion offsets:
// the cords swallow the ball pocket, the tape dips and whips. From far away (TV camera) a tiled net-cloth veil fades
// in beyond ~8 m and the thin cords hide under it; close up the veil is off and the cords and knots show.
import * as THREE from 'three';
import { buildNetPieces, cordY } from './netMesh.ts';
import {
  ballPocketX, makeImpulse, netOffset, postTilt, stepImpulses,
  type NetHitInfo, type NetImpulse, type NetOffset,
} from './netMotion.ts';

const VEIL_FAR_IN = 8; // camera distance where the veil starts to fade in (m)
const VEIL_FAR_FULL = 14; // camera distance where the veil is full and the thin cords hide (m)

export type NetView = {
  group: THREE.Group;
  /** Start the wobble of a net, tape or post contact (see match.netPing). */
  hit(hit: NetHitInfo): void;
  /** Advance the wobble by dt seconds; restores the resting shape when everything has settled. `camera` drives the far veil fade. */
  update(dt: number, camera?: THREE.Camera): void;
  /** Shift along x for the ball while it presses into the net pocket (0 otherwise). */
  ballOffsetX(y: number, z: number): number;
  /** The net is built in code (no imported file since 27/12 notte). */
  readonly source: 'custom';
};

export function createNet(): NetView {
  const group = new THREE.Group();
  group.name = 'net';
  const pieces = buildNetPieces();
  for (const p of pieces.soft) group.add(p.mesh);
  for (const p of pieces.posts) {
    group.add(p.pivot);
    group.add(p.foot);
  }
  group.add(pieces.veil);
  const { veil, veilMat, cords } = pieces;
  const veilPos = veil.geometry.attributes.position as THREE.BufferAttribute;
  const veilRest = (veilPos.array as Float32Array).slice();

  let imps: NetImpulse[] = [];
  let deformed = false;
  const off: NetOffset = { dx: 0, dy: 0 };

  // Same displacement field for cords, knots, tape, strap and veil: offset at (z, y) from netMotion.
  const bend = (pos: THREE.BufferAttribute, rest: Float32Array): void => {
    const a = pos.array as Float32Array;
    for (let i = 0; i < pos.count; i++) {
      const o = i * 3;
      const y = rest[o + 1]!;
      const z = rest[o + 2]!;
      const top = cordY(z);
      netOffset(imps, z, y > top ? top : y, top, off);
      a[o] = rest[o]! + off.dx;
      a[o + 1] = y + off.dy;
    }
    pos.needsUpdate = true;
  };
  const restore = (): void => {
    for (const p of pieces.soft) {
      const pos = p.mesh.geometry.attributes.position as THREE.BufferAttribute;
      (pos.array as Float32Array).set(p.rest);
      pos.needsUpdate = true;
    }
    (veilPos.array as Float32Array).set(veilRest);
    veilPos.needsUpdate = true;
    for (const p of pieces.posts) p.pivot.rotation.z = 0;
    deformed = false;
  };

  return {
    group,
    source: 'custom',
    hit(hit) {
      imps.push(makeImpulse(hit));
      if (imps.length > 4) imps = imps.slice(-4);
    },
    update(dt, camera) {
      // Far fade: beyond ~8 m the tiled veil fades in; at 14 m it is full and the thin cords hide (no aliasing dashes).
      let far = 0;
      if (camera) far = Math.min(1, Math.max(0, (camera.position.distanceTo(pieces.center) - VEIL_FAR_IN) / (VEIL_FAR_FULL - VEIL_FAR_IN)));
      veil.visible = far > 0.02;
      veilMat.opacity = far;
      cords.visible = far < 0.98;
      if (imps.length === 0) {
        if (deformed) restore();
        return;
      }
      imps = stepImpulses(imps, dt);
      if (imps.length === 0) {
        restore();
        return;
      }
      for (const p of pieces.soft) {
        if (p.mesh === cords && !cords.visible) continue;
        bend(p.mesh.geometry.attributes.position as THREE.BufferAttribute, p.rest);
      }
      for (const p of pieces.posts) p.pivot.rotation.z = postTilt(imps, p.z);
      if (veil.visible) bend(veilPos, veilRest);
      deformed = true;
    },
    ballOffsetX(y, z) {
      return imps.length === 0 ? 0 : ballPocketX(imps, z, y);
    },
  };
}
