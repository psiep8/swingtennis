// Development provini camera (G8): ?provino=fermo frames the athlete from fixed angles around him.
import * as THREE from 'three';
import type { Object3D } from 'three';

const PROVINO_VIEWS: Record<string, [number, number, number, number]> = {
  fronte: [4.4, 1.0, 0, 26], lato: [0, 1.0, 4.4, 26], dietro: [-4.4, 1.0, 0, 26],
  trequarti: [3.1, 1.25, 3.1, 26], viso: [1.9, 0, 0.05, 11],
};

export class ProvinoCamera {
  view = 'fronte';
  target: 'player' | 'ai' = 'player';
  intero = false; // vista larga: inquadra tutto il corpo anche con braccio e racchetta alzati (servizio)

  apply(camera: THREE.PerspectiveCamera, playerRoot: Object3D, aiRoot: Object3D, mpfb: boolean): void {
    const isPlayer = this.target === 'player';
    const v = PROVINO_VIEWS[this.view] ?? PROVINO_VIEWS.fronte!;
    const h = mpfb ? (isPlayer ? 1.85 : 1.75) : 1.8;
    const eye = this.view === 'viso';
    // La posa di attesa (mocap) gira il bacino di lato: la direzione del personaggio si legge dalla linea tra le anche
    // delle braccia (LeftArm - RightArm: nel rig game_engine le clavicole partono vicino al collo).
    // braccio sinistro - braccio destro = verso sinistra del personaggio; avanti = sinistra x alto.
    const rootP = isPlayer ? playerRoot : aiRoot;
    rootP.updateMatrixWorld(true);
    const boneAt = (n: string): THREE.Vector3 => rootP.getObjectByName(n)!.getWorldPosition(new THREE.Vector3());
    const ls = boneAt('LeftArm');
    const rs = boneAt('RightArm');
    const hipsP = boneAt('Hips');
    const headP = boneAt('Head');
    const up = new THREE.Vector3(0, 1, 0);
    const left = ls.clone().sub(rs);
    left.y = 0;
    const fwd = new THREE.Vector3().crossVectors(left, up);
    if (left.lengthSq() < 1e-6 || fwd.lengthSq() < 1e-6) {
      left.set(0, 0, 1);
      fwd.set(isPlayer ? 1 : -1, 0, 0);
    }
    left.normalize();
    fwd.normalize();
    camera.fov = v[3];
    camera.updateProjectionMatrix();
    if (eye) {
      const ty = headP.y + 0.10;
      camera.position.set(headP.x + fwd.x * v[0] + left.x * v[2], ty + 0.03, headP.z + fwd.z * v[0] + left.z * v[2]);
      camera.lookAt(headP.x, ty, headP.z);
    } else {
      const k = this.intero ? 1.6 : 1; // vista larga: distanza x1,6, camera un po' piu' alta, bersaglio a 0,70 h
      const cy = this.intero ? 1.35 : v[1];
      camera.position.set(hipsP.x + (fwd.x * v[0] + left.x * v[2]) * k, cy, hipsP.z + (fwd.z * v[0] + left.z * v[2]) * k);
      camera.lookAt(hipsP.x, h * (this.intero ? 0.70 : 0.5), hipsP.z);
    }
  }
}
