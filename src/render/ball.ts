// Ball mesh: imported high-detail tennis ball (CC0, see assets/CREDITS.md) plus a blob shadow that is always visible.
// 27/12 notte: the ball must read strong yellow on every court, with NO lighting or shadow tricks on it:
//  - felt: unlit MeshBasicMaterial (no scene lights, no shadows); its texture is regraded to optic yellow with a bold
//    white seam, and the material colour is boosted past 1 (HDR) so that after the venue tone mapping the ball lands
//    on a vivid, saturated yellow on hard, clay, grass and indoor courts alike;
//  - fur: custom shader with a fixed fake light (0.90..1.06, never dark), per-tuft brightness/tint variation and
//    paler tips (soft downy rim) instead of hard speculars: softer and less "computer" in the slow-motion replays.
// Falls back to the procedural felt ball if the model file cannot be loaded. The radius is passed in by main.ts
// (the real ball, 6.7 cm diameter: the giant readable ball was removed on 27/12, see config.ts).
import * as THREE from 'three';
import { gltfLoader } from './gltf.ts';
import { BALL_RADIUS } from '../sim/ball.ts';
import { RENDER } from '../config.ts';
import { identityQ, stepQuat, visualSpin, type V3 } from './ballSpin.ts';

// (x, y, z) position; `spin` = true angular velocity w from the sim (rad/s) and `dt` the seconds to turn for:
// the ball rolls on screen at SPIN_VISUAL_SCALE of the true spin about the same axis (see ballSpin.ts).
export type BallView = {
  update(x: number, y: number, z: number, spin?: V3, dt?: number): void;
  /** Show or hide the ball and its ground blob (unused-venue previews hide gameplay objects). */
  setVisible(visible: boolean): void;
};

function feltTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#e9f12b';
  g.fillRect(0, 0, 128, 64);
  g.strokeStyle = '#ffffff';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(0, 18);
  g.quadraticCurveTo(32, 52, 64, 32);
  g.quadraticCurveTo(96, 12, 128, 46);
  g.stroke();
  g.beginPath();
  g.moveTo(0, 46);
  g.quadraticCurveTo(32, 12, 64, 32);
  g.quadraticCurveTo(96, 52, 128, 18);
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Soft round contact shadow: dark centre, transparent rim. */
function blobTexture(): THREE.CanvasTexture {
  const S = 64;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const g = cv.getContext('2d')!;
  const grad = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  grad.addColorStop(0, 'rgba(0,0,0,0.62)');
  grad.addColorStop(0.5, 'rgba(0,0,0,0.3)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function proceduralBall(radius: number): THREE.Mesh {
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 24, 16),
    new THREE.MeshBasicMaterial({ map: feltTexture() }),
  );
  ball.castShadow = true;
  return ball;
}

/** Fur shader: yellow and soft, never dark. `ballR` and `furLen` are in geometry units (radius of the felt ball, and
 * (fur tip radius / felt radius) - 1, so vR runs from 0 on the felt to about 1 at the tip of each hair). */
function furMaterial(ballR: number, furLen: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      // Linear colours chosen for the venue tone mapping (ACES filmic): brighter inputs wash out to pale lemon,
      // these land on a deep, saturated optic yellow (~#c8d030 on screen); tips only a little lighter.
      uBase: { value: new THREE.Color().setRGB(0.51, 0.635, 0.001) },
      uTip: { value: new THREE.Color().setRGB(0.59, 0.7, 0.028) },
      uLight: { value: new THREE.Vector3(0.28, 0.85, 0.44).normalize() }, // fixed fake light: same on every court
      uRadius: { value: ballR > 0 ? ballR : 1 },
      uFur: { value: Math.max(0.01, furLen) },
    },
    vertexShader: `
      uniform float uRadius; uniform float uFur;
      varying vec3 vNw; varying vec3 vQ; varying float vR;
      void main() {
        vQ = (position / uRadius) * 34.0;
        vR = (length(position) / uRadius - 1.0) / uFur;
        vNw = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uBase; uniform vec3 uTip; uniform vec3 uLight;
      varying vec3 vNw; varying vec3 vQ; varying float vR;
      void main() {
        // Soft noise in object space: every tuft gets its own slight brightness and tint, stable while the ball spins.
        float n = sin(vQ.x * 1.7 + sin(vQ.z * 0.9)) * sin(vQ.y * 1.9 + 1.3) * sin(vQ.z * 2.3 + 2.1);
        float n2 = sin(vQ.x * 4.3 + 0.5) * sin(vQ.y * 5.1 + vQ.z * 3.7);
        float var = 0.55 * n + 0.45 * n2;
        // Fixed fake light: 0.90..1.06, never dark.
        float nl = dot(normalize(vNw), uLight);
        float shade = 0.9 + 0.16 * clamp(nl * 0.5 + 0.5, 0.0, 1.0);
        // Lighter yellow tips (outer end of each hair): soft halo like real felt fluff, never white.
        float tip = smoothstep(0.5, 1.05, vR);
        vec3 col = mix(uBase, uTip, tip * 0.45) * (shade + 0.1 * var);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.DoubleSide,
  });
}

// Linear targets (before the venue tone mapping) for the unlit ball materials: on screen (ACES) they land on the same
// deep optic yellow as the default ball (~#c5ce42); white seams stay clearly lighter than the felt.
const OPTIC_R = 0.5, OPTIC_G = 0.6, OPTIC_B = 0.006;
const SEAM_LIN = 0.45; // blue of the white seams
const WHITE_FALLBACK = [0.62, 0.62, 0.58] as const; // seam-only textures, white flat materials
const FLAT_YELLOW = [0.51, 0.635, 0.001] as const; // texture-less balls (sf-simple, 3dassets): felt parts

/** Colour for the unlit felt material of any selectable ball: read the baseColour texture and compute the multiplier
 * that brings its average felt to the optic-yellow target and keeps its white seams near white. */
function feltTint(old: THREE.MeshStandardMaterial): THREE.Color {
  const fallback = new THREE.Color().setRGB(0.58, 0.66, 0.46);
  try {
    const img = old.map?.image as CanvasImageSource | undefined;
    if (!img) return fallback;
    const S = 48;
    const c = document.createElement('canvas');
    c.width = S;
    c.height = S;
    const g = c.getContext('2d', { willReadFrequently: true });
    if (!g) return fallback;
    g.drawImage(img, 0, 0, S, S);
    const d = g.getImageData(0, 0, S, S).data;
    const lin = (v: number): number => (v / 255) ** 2.2;
    const stats = (skipAlpha: boolean) => {
      let fr = 0, fg = 0, fb = 0, fn = 0, wb = 0, wn = 0, ar = 0, ag = 0, ab = 0, an = 0;
      for (let i = 0; i < d.length; i += 4) {
        if (skipAlpha && d[i + 3]! < 200) continue; // alpha-zero pixels are not part of the UV islands
        const r8 = d[i]!, g8 = d[i + 1]!, b8 = d[i + 2]!;
        const mx = Math.max(r8, g8, b8), mn = Math.min(r8, g8, b8);
        const sat = (mx - mn) / Math.max(1, mx);
        const r = lin(r8), gg = lin(g8), b = lin(b8);
        ar += r; ag += gg; ab += b; an++;
        if (mx > 50 && sat > 0.35) { fr += r; fg += gg; fb += b; fn++; }
        if (mx > 140 && sat < 0.25) { wb += b; wn++; }
      }
      return { fr, fg, fb, fn, wb, wn, ar, ag, ab, an };
    };
    // Some textures (alpha-masked seam strips) carry their alpha channel in the mask: if almost nothing is opaque,
    // read every pixel instead.
    let st = stats(true);
    if (st.an < S * S * 0.2) st = stats(false);
    const { fr, fg, fb, fn, wb, wn, ar, ag, ab, an } = st;
    if (an < 20) return fallback;
    const k = (v: number): number => Math.min(6, Math.max(0.05, v));
    if (fn >= an * 0.08) {
      // Felt texture: average felt -> optic yellow; blue from the white seams when there are enough of them.
      const kB = wn >= an * 0.01 ? SEAM_LIN / (wb / wn) : OPTIC_B / (fb / fn);
      return new THREE.Color().setRGB(k(OPTIC_R / (fr / fn)), k(OPTIC_G / (fg / fn)), k(Math.min(kB, 1.2)));
    }
    // No felt pixels in the texture: the surface colour comes from the material factor times the (white/grey) map.
    // Yellow factor (e.g. sf-tentrox shell): treat it as felt and bring it to optic yellow; otherwise make it white.
    const mr = ar / an, mg = ag / an, mb = ab / an;
    const er = mr * old.color.r, eg = mg * old.color.g, eb = mb * old.color.b;
    const emx = Math.max(er, eg, eb), emn = Math.min(er, eg, eb);
    if (emx > 0.1 && (emx - emn) / emx > 0.3 && eb < emx * 0.5) {
      return new THREE.Color().setRGB(k(OPTIC_R / mr), k(OPTIC_G / mg), k(OPTIC_B / mb));
    }
    // Seam-only or white texture: render it as a clean bright white.
    return new THREE.Color().setRGB(k(WHITE_FALLBACK[0] / mr), k(WHITE_FALLBACK[1] / mg), k(WHITE_FALLBACK[2] / mb));
  } catch {
    return fallback; // texture not readable as pixels: keep the default tint
  }
}

/** Loads the GLB ball, centres it on its own box, scales it to the visual radius and swaps in the unlit materials. */
async function modelBall(url: string, radius: number): Promise<THREE.Group> {
  const gltf = await gltfLoader().loadAsync(url);
  const o = gltf.scene;
  o.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(o);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  o.position.copy(center).multiplyScalar(-1);
  const meshes: THREE.Mesh[] = [];
  o.traverse((n) => {
    const m = n as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow = true;
    m.geometry.computeBoundingSphere();
    meshes.push(m);
  });
  const matOf = (m: THREE.Mesh): THREE.MeshStandardMaterial => (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.MeshStandardMaterial;
  const hasMap = meshes.some((m) => !!matOf(m).map);
  // Fur (only the default Arman model): untextured meshes inside a model that has the textured felt.
  const felt = meshes.filter((m) => !!matOf(m).map);
  const fur = hasMap ? meshes.filter((m) => !matOf(m).map) : [];
  let furMat: THREE.ShaderMaterial | null = null;
  if (fur.length) {
    const rb = felt[0]?.geometry.boundingSphere?.radius ?? 0;
    const rf = fur[0]?.geometry.boundingSphere?.radius ?? 0;
    furMat = furMaterial(rb, rb > 0 && rf > rb ? rf / rb - 1 : 0.05);
  }
  const tints = new Map<THREE.Texture, THREE.Color>();
  for (const m of meshes) {
    const old = matOf(m);
    if (old.map) {
      let tint = tints.get(old.map);
      if (!tint) {
        tint = feltTint(old);
        tints.set(old.map, tint);
      }
      m.material = new THREE.MeshBasicMaterial({ map: old.map, color: tint, side: THREE.DoubleSide, fog: false });
    } else if (furMat) {
      m.material = furMat;
    } else {
      // Texture-less balls: flat colours from the model (yellow felt + white seam) brought to the same optic yellow.
      const c = old.color;
      const mx = Math.max(c.r, c.g, c.b), mn = Math.min(c.r, c.g, c.b);
      const yellow = mx > 0.2 && (mx - mn) / mx > 0.3 && c.b < mx * 0.5;
      const rgb = yellow ? FLAT_YELLOW : WHITE_FALLBACK;
      m.material = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(rgb[0], rgb[1], rgb[2]) });
    }
  }
  const holder = new THREE.Group();
  holder.scale.setScalar((radius * 2) / Math.max(size.x, size.y, size.z));
  holder.add(o);
  return holder;
}

export async function createBallView(scene: THREE.Scene, url?: string, radius: number = RENDER.ballRealRadius): Promise<BallView> {
  let mesh: THREE.Object3D | null = null;
  if (url) {
    try {
      mesh = await modelBall(url, radius);
    } catch {
      mesh = null;
    }
  }
  const ball = mesh ?? proceduralBall(radius);
  scene.add(ball);

  // Soft contact shadow of the ball (Tappa 1): radial gradient, a little wider and fainter as the ball rises.
  const blob = new THREE.Mesh(
    new THREE.PlaneGeometry(0.36, 0.36),
    new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, opacity: 0.6, depthWrite: false }),
  );
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.012;
  blob.renderOrder = 1;
  scene.add(blob);

  let q = identityQ();
  return {
    update(x, y, z, spin, dt) {
      ball.position.set(x, y, z);
      if (spin && dt && dt > 0) {
        q = stepQuat(q, visualSpin(spin), dt);
        ball.quaternion.set(q.x, q.y, q.z, q.w);
      }
      blob.position.set(x, 0.012, z);
      const h = Math.max(0, y - BALL_RADIUS);
      const k = 1 + h * 0.12;
      blob.scale.set(k, k, k);
      (blob.material as THREE.MeshBasicMaterial).opacity = 0.62 * Math.max(0.25, 1 - h / 7);
    },
    setVisible(visible) {
      ball.visible = visible;
      blob.visible = visible;
    },
  };
}
