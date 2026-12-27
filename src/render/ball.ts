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
export type BallView = { update(x: number, y: number, z: number, spin?: V3, dt?: number): void };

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

/** Loads the GLB ball, centres it on its own box, scales it to the visual radius and swaps in the unlit materials. */
async function modelBall(url: string, radius: number): Promise<THREE.Group> {
  const gltf = await gltfLoader().loadAsync(url);
  const o = gltf.scene;
  o.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(o);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  o.position.copy(center).multiplyScalar(-1);
  const felt: THREE.Mesh[] = [];
  const fur: THREE.Mesh[] = [];
  o.traverse((n) => {
    const m = n as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow = true;
    const old = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.MeshStandardMaterial;
    (old.map ? felt : fur).push(m);
    m.geometry.computeBoundingSphere();
  });
  // Radii in geometry units: the ball surface is the textured felt mesh, the fur sticks out a little beyond it.
  const rb = felt[0]?.geometry.boundingSphere?.radius ?? 0;
  const rf = fur[0]?.geometry.boundingSphere?.radius ?? 0;
  const furLen = rb > 0 && rf > rb ? rf / rb - 1 : 0.05;
  for (const m of felt) {
    const old = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.MeshStandardMaterial;
    // Unlit felt; the colour multiplier brings the regraded texture to the same deep optic yellow as the fur
    // after the venue tone mapping (see furMaterial).
    m.material = new THREE.MeshBasicMaterial({ map: old.map, color: new THREE.Color().setRGB(0.58, 0.66, 0.5), side: THREE.DoubleSide, fog: false });
  }
  const furMat = furMaterial(rb, furLen);
  for (const m of fur) m.material = furMat;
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
  };
}
