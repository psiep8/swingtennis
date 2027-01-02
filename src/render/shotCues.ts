// G2 in-field indicators (docs/CONTINUAZIONE.md, Parte A §5): the time ring at the player's feet, the power arc
// around it, the ground reticle at the aimed target and the impact flash. Pure drawing: the values come from
// src/sim/indicators.ts and src/main.ts. Shapes carry the colour meaning too (colour-blind rule): solid = ok /
// precise, dashed = a bit off, broken = risky.
import * as THREE from 'three';
import { INDICATORS, type IndicatorsMode } from '../config.ts';
import { CUE_COLORS, type AimCue, type CueShape, type PowerCue, type TimingCue } from '../sim/indicators.ts';

export type ShotCuesInput = {
  mode: IndicatorsMode;
  show: boolean; // live play: no replay, no menu
  feetX: number;
  feetZ: number;
  ring: TimingCue;
  arc: PowerCue;
  reticle: AimCue;
  flash: { k: number; color: string } | null; // k = 0..1 elapsed share of the flash time
};

export type ShotCuesDebug = {
  mode: IndicatorsMode;
  ring: string; // stage or 'off'
  shape: CueShape;
  ringRadius: number;
  ringColor: string;
  arc: string; // zone or 'off'
  arcPower: number;
  arcColor: string;
  reticle: string; // zone or 'off'
  reticleRadius: number;
  reticleRx: number; // GIO-4: depth semi-axis of the ground ellipse (m)
  reticleRz: number; // GIO-4: lateral semi-axis of the ground ellipse (m)
  reticleBand: number; // GIO-4 restyle: average line width of the ground ellipse (m)
  reticleDot: number; // GIO-4 restyle: centre dot radius (m)
  reticleColor: string;
  flash: boolean;
};

export type ShotCuesView = { update(i: ShotCuesInput): void; debug(): ShotCuesDebug };

// Ground sizes (m) around the player's feet and around the aim target.
const GEO = {
  fixedR: 0.6,
  outerR: 2.35,
  ringW: 0.055,
  arcIn: 0.72,
  arcOut: 0.9,
  flashR: 1.5,
  feetPlane: 5.0,
  flashPlane: 3.4,
  reticleY: 0.026,
  // GIO-4 restyle: sober ground reticle — thin line (grows a little with the radius), soft opacity, a faint interior
  // wash and a small centre dot so the aim point stays readable without painting the court. The line widths are
  // averages in metres: on court the ellipse is narrower in depth, so the drawn line is 0.68-1.32 x these values
  // (3.9-5.7 cm at the smallest reticle, 6.5-9.5 cm at the largest).
  retLineMin: 0.048, // m: average line width at the minimum radius
  retLineMax: 0.08, // m: average line width at the maximum radius
  retDot: 0.032, // m: radius of the centre dot
  retDotOpacity: 0.95,
  retOpacity: 0.82,
  retWash: 0.07, // share of retOpacity inside the ellipse (about 6% alpha)
};

const VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

// One shader for every piece: an annulus between uRIn and uROut (normalised radius, plane half-size = 1), cut by
// shape (0 solid, 1 dashed, 2 broken) and, for the power arc, filled for a fraction uFill (-1 = full ring).
const FRAG = `
varying vec2 vUv;
uniform vec3 uColor;
uniform float uOpacity;
uniform float uRIn;
uniform float uROut;
uniform float uShape;
uniform float uDashes;
uniform float uFill;
uniform float uWash;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float d = length(p);
  float aa = 0.012;
  float band = smoothstep(uRIn - aa, uRIn + aa, d) * (1.0 - smoothstep(uROut - aa, uROut + aa, d));
  float ang = fract(atan(p.y, p.x) / 6.2831853 + 0.75); // 0 at the top, grows around the ring
  float mask = 1.0;
  if (uShape > 0.5 && uShape < 1.5) mask = smoothstep(0.45, 0.55, fract(ang * uDashes));
  else if (uShape > 1.5) mask = smoothstep(0.66, 0.74, fract(ang * uDashes));
  if (uFill >= 0.0) mask *= 1.0 - smoothstep(uFill - 0.01, uFill + 0.01, ang);
  float wash = uWash * (1.0 - smoothstep(uRIn - aa, uRIn + aa, d)); // faint interior tint (reticle only)
  float al = uOpacity * (band * mask + wash);
  if (al < 0.01) discard;
  gl_FragColor = vec4(uColor, al);
}`;

function makeMat(color: string, opacity: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
      uRIn: { value: 0 },
      uROut: { value: 1 },
      uShape: { value: 0 },
      uDashes: { value: 20 },
      uFill: { value: -1 },
      uWash: { value: 0 },
    },
  });
}

function groundPlane(mat: THREE.ShaderMaterial, size: number, y: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  m.scale.set(size, size, 1);
  m.renderOrder = 3;
  m.frustumCulled = false;
  m.visible = false;
  return m;
}

/** Set an annulus (world radii in metres) on a ground plane of the given size. */
function setRing(mat: THREE.ShaderMaterial, size: number, rIn: number, rOut: number): void {
  const half = size / 2;
  mat.uniforms.uRIn.value = rIn / half;
  mat.uniforms.uROut.value = rOut / half;
}

const shapeCode = (s: CueShape): number => (s === 'dashed' ? 1 : s === 'broken' ? 2 : 0);
const dashesFor = (s: CueShape): number => (s === 'broken' ? 12 : 20);

export function createShotCues(scene: THREE.Scene): ShotCuesView {
  const feet = new THREE.Group();
  feet.position.y = 0.022;
  scene.add(feet);
  const fixedMat = makeMat(CUE_COLORS.ring.wait, 0.42);
  const fixed = groundPlane(fixedMat, GEO.feetPlane, 0);
  setRing(fixedMat, GEO.feetPlane, GEO.fixedR - GEO.ringW / 2, GEO.fixedR + GEO.ringW / 2);
  const shrinkMat = makeMat(CUE_COLORS.ring.wait, 0.95);
  const shrink = groundPlane(shrinkMat, GEO.feetPlane, 0.001);
  const arcMat = makeMat(CUE_COLORS.power.white, 0.95);
  const arc = groundPlane(arcMat, GEO.feetPlane, 0.002);
  setRing(arcMat, GEO.feetPlane, GEO.arcIn, GEO.arcOut);
  const flashMat = makeMat('#ffffff', 0.9);
  const flash = groundPlane(flashMat, GEO.flashPlane, 0.003);
  feet.add(fixed, shrink, arc, flash);
  const retMat = makeMat(CUE_COLORS.aim.precise, GEO.retOpacity);
  retMat.uniforms.uWash.value = GEO.retWash;
  const reticle = groundPlane(retMat, 1, GEO.reticleY);
  const dotMat = makeMat(CUE_COLORS.aim.precise, GEO.retDotOpacity);
  dotMat.uniforms.uRIn.value = -1; // solid disk: the band starts before the centre
  dotMat.uniforms.uROut.value = 1;
  const retDot = groundPlane(dotMat, 1, GEO.reticleY + 0.0006);
  scene.add(reticle, retDot);

  let dbg: ShotCuesDebug = {
    mode: 'full', ring: 'off', shape: 'plain', ringRadius: 0, ringColor: '', arc: 'off', arcPower: 0, arcColor: '',
    reticle: 'off', reticleRadius: 0, reticleRx: 0, reticleRz: 0, reticleBand: 0, reticleDot: 0, reticleColor: '', flash: false,
  };

  const update = (i: ShotCuesInput): void => {
    const on = i.show && i.mode !== 'none';
    const full = i.mode === 'full';
    const ringOn = on && i.ring.show;
    const arcOn = on && full && i.arc.show && i.arc.power > 0.005;
    const flashOn = on && full && i.flash !== null;
    feet.visible = ringOn || arcOn || flashOn;
    feet.position.x = i.feetX;
    feet.position.z = i.feetZ;
    fixed.visible = ringOn || arcOn;
    shrink.visible = ringOn;
    let ringRadius = 0;
    if (ringOn) {
      ringRadius = GEO.outerR + (GEO.fixedR - GEO.outerR) * i.ring.ring;
      const w = GEO.ringW;
      setRing(shrinkMat, GEO.feetPlane, ringRadius - w / 2, ringRadius + w / 2);
      shrinkMat.uniforms.uColor.value.set(CUE_COLORS.ring[i.ring.stage]);
      shrinkMat.uniforms.uShape.value = shapeCode(i.ring.shape);
      shrinkMat.uniforms.uDashes.value = dashesFor(i.ring.shape);
    }
    arc.visible = arcOn;
    if (arcOn) {
      arcMat.uniforms.uFill.value = i.arc.power;
      arcMat.uniforms.uColor.value.set(CUE_COLORS.power[i.arc.zone]);
    }
    flash.visible = flashOn;
    if (i.flash && flashOn) {
      const k = Math.min(1, Math.max(0, i.flash.k));
      const r = GEO.fixedR + 0.1 + (GEO.flashR - GEO.fixedR - 0.1) * k;
      setRing(flashMat, GEO.flashPlane, r - 0.07, r + 0.07);
      flashMat.uniforms.uColor.value.set(i.flash.color);
      flashMat.uniforms.uOpacity.value = (1 - k) * 0.9;
    }
    reticle.visible = on && full && i.reticle.show;
    retDot.visible = reticle.visible;
    let retBand = 0;
    if (reticle.visible) {
      reticle.position.x = i.reticle.x;
      reticle.position.z = i.reticle.z;
      // GIO-4: ground ellipse, semi-axes rx (depth, world x) and rz (lateral, world z). The plane is 1 x 1 and
      // rotated flat: scale.x is world x, scale.y is world z. Restyle: thin line (average 4.8-8 cm) and a centre dot.
      const A = INDICATORS.aim;
      const k = Math.min(1, Math.max(0, (i.reticle.radius - A.rMin) / (A.rMax - A.rMin)));
      retBand = GEO.retLineMin + (GEO.retLineMax - GEO.retLineMin) * k;
      const band = retBand / 2 / ((i.reticle.rx + i.reticle.rz) / 2);
      retMat.uniforms.uRIn.value = 1 - band;
      retMat.uniforms.uROut.value = 1 + band;
      reticle.scale.set(i.reticle.rx * 2, i.reticle.rz * 2, 1);
      const color = CUE_COLORS.aim[i.reticle.zone];
      retMat.uniforms.uColor.value.set(color);
      retMat.uniforms.uShape.value = shapeCode(i.reticle.shape);
      retMat.uniforms.uDashes.value = i.reticle.shape === 'broken' ? 10 : 18; // long, sparse dashes: light on court
      retDot.position.x = i.reticle.x;
      retDot.position.z = i.reticle.z;
      retDot.scale.set(GEO.retDot * 2, GEO.retDot * 2, 1);
      dotMat.uniforms.uColor.value.set(color);
    }
    dbg = {
      mode: i.mode,
      ring: ringOn ? i.ring.stage : 'off',
      shape: i.ring.shape,
      ringRadius,
      ringColor: ringOn ? CUE_COLORS.ring[i.ring.stage] : '',
      arc: arcOn ? i.arc.zone : 'off',
      arcPower: i.arc.power,
      arcColor: arcOn ? CUE_COLORS.power[i.arc.zone] : '',
      reticle: reticle.visible ? i.reticle.zone : 'off',
      reticleRadius: reticle.visible ? i.reticle.radius : 0,
      reticleRx: reticle.visible ? i.reticle.rx : 0,
      reticleRz: reticle.visible ? i.reticle.rz : 0,
      reticleBand: retBand,
      reticleDot: reticle.visible ? GEO.retDot : 0,
      reticleColor: reticle.visible ? CUE_COLORS.aim[i.reticle.zone] : '',
      flash: flashOn,
    };
  };

  return { update, debug: () => dbg };
}
