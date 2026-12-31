// Broadcast finish of the frame (post.ts, tiers with grade / dof): two light full-screen passes on the linear HDR
// image, placed after TAA and before OutputPass. Input is linear light, before the venue tone mapping.
// - GradePass: saturation, contrast around linear mid grey and a gentle cool-shadow / warm-highlight split tone.
//   The venues were tuned against real photos, so the grade stays subtle (GRADE in aaa.ts).
// - DofPass: almost invisible depth of field. Only points farther than DOF.focusNear (far trees, hills, sky)
//   soften by at most DOF.maxBlurPx; the court and the players stay sharp. It reads the scene depth of the beauty
//   draw that N8AO made this frame (AaaShared.depth); sharp foreground taps never bleed into a far pixel.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { DOF, GRADE } from './aaa.ts';
import type { AaaShared } from './postAaa.ts';

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const GRADE_FRAG = /* glsl */ `
uniform sampler2D tDiffuse;
uniform float uSaturation;
uniform float uContrast;
uniform float uPivot;
uniform float uSplit;
varying vec2 vUv;
void main() {
  vec3 c = max(texture2D(tDiffuse, vUv).rgb, 0.0);
  float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(lum), c, uSaturation);
  // Power curve around mid grey: works in HDR (values above 1 stay above 1).
  c = uPivot * pow(max(c / uPivot, vec3(0.0)), vec3(uContrast));
  // 0 in the shadows, 1 in the highlights: shadows lean cool, highlights lean warm.
  float k = lum / (lum + uPivot);
  c += uSplit * mix(vec3(-0.003, 0.0, 0.006), vec3(0.008, 0.003, -0.004), k);
  gl_FragColor = vec4(max(c, 0.0), 1.0);
}`;

const DOF_FRAG = /* glsl */ `
uniform sampler2D tDiffuse;
uniform sampler2D tDepth;
uniform float uNear;
uniform float uFar;
uniform vec2 uPx;
uniform float uFocusNear;
uniform float uFocusFar;
uniform float uMaxBlur;
varying vec2 vUv;

// Metres from the camera of a perspective depth sample (negative view-space z inverted).
float distOf(float d) {
  return -(uNear * uFar) / ((uFar - uNear) * d - uFar);
}

void main() {
  vec4 base = texture2D(tDiffuse, vUv);
  float d = texture2D(tDepth, vUv).x;
  float dist = d >= 0.99999 ? 1.0e6 : distOf(d);
  float coc = smoothstep(uFocusNear, uFocusFar, dist) * uMaxBlur;
  if (coc < 0.05) { gl_FragColor = base; return; }
  vec3 sum = base.rgb;
  float wsum = 1.0;
  for (int i = 0; i < SAMPLES; i++) {
    float fi = float(i) + 0.5;
    float a = fi * 2.3999632; // golden angle: even disc without a pattern
    float r = sqrt(fi / float(SAMPLES)) * coc;
    vec2 suv = clamp(vUv + vec2(cos(a), sin(a)) * r * uPx, vec2(0.0), vec2(1.0));
    float sd = texture2D(tDepth, suv).x;
    float sdist = sd >= 0.99999 ? 1.0e6 : distOf(sd);
    // Sharp foreground (tap nearer than the far field) keeps its weight down, so no dark halo round trees and stands.
    float w = smoothstep(uFocusNear * 0.5, uFocusNear, sdist);
    sum += texture2D(tDiffuse, suv).rgb * w;
    wsum += w;
  }
  gl_FragColor = vec4(sum / wsum, base.a);
}`;

/** Colour grade of the broadcast look (GRADE in aaa.ts). Cheap: one pass, no textures. */
export class GradePass extends Pass {
  private readonly quad: FullScreenQuad;
  private readonly mat: THREE.ShaderMaterial;

  constructor() {
    super();
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        uSaturation: { value: GRADE.saturation },
        uContrast: { value: GRADE.contrast },
        uPivot: { value: GRADE.pivot },
        uSplit: { value: GRADE.split },
      },
      vertexShader: VERT,
      fragmentShader: GRADE_FRAG,
      depthTest: false,
      depthWrite: false,
    });
    this.quad = new FullScreenQuad(this.mat);
  }

  render(renderer: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget): void {
    this.mat.uniforms.tDiffuse!.value = readBuffer.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }

  dispose(): void {
    this.mat.dispose();
    this.quad.dispose();
  }
}

/** Light depth of field on the far background (DOF in aaa.ts). Needs the scene depth handed over by N8AO. */
export class DofPass extends Pass {
  private readonly quad: FullScreenQuad;
  private readonly mat: THREE.ShaderMaterial;

  constructor(private readonly shared: AaaShared, camera: THREE.PerspectiveCamera) {
    super();
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        tDepth: { value: null },
        uNear: { value: camera.near },
        uFar: { value: camera.far },
        uPx: { value: new THREE.Vector2(1, 1) },
        uFocusNear: { value: DOF.focusNear },
        uFocusFar: { value: DOF.focusFar },
        uMaxBlur: { value: DOF.maxBlurPx },
      },
      defines: { SAMPLES: DOF.samples },
      vertexShader: VERT,
      fragmentShader: DOF_FRAG,
      depthTest: false,
      depthWrite: false,
    });
    this.quad = new FullScreenQuad(this.mat);
  }

  /** Render size in pixels: texel size for the taps and the blur radius scaled from 1080p. */
  setSize(width: number, height: number): void {
    if (width <= 0 || height <= 0) return;
    (this.mat.uniforms.uPx!.value as THREE.Vector2).set(1 / width, 1 / height);
    this.mat.uniforms.uMaxBlur!.value = DOF.maxBlurPx * (height / 1080);
  }

  render(renderer: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget): void {
    const u = this.mat.uniforms;
    u.tDiffuse!.value = readBuffer.texture;
    u.tDepth!.value = this.shared.depth;
    if (!this.shared.depth) {
      // No depth this frame: copy the image untouched.
      u.uFocusNear!.value = 1.0e9;
      u.uFocusFar!.value = 2.0e9;
    } else {
      u.uFocusNear!.value = DOF.focusNear;
      u.uFocusFar!.value = DOF.focusFar;
    }
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }

  dispose(): void {
    this.mat.dispose();
    this.quad.dispose();
  }
}
