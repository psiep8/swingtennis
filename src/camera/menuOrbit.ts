// Slow camera orbit behind the Home menu (UI-1): the live stadium stays in the background with a gentle move.
import type * as THREE from 'three';

/** Pose the camera on a slow orbit around the court; t is wall time in seconds. Reduced motion keeps it still. */
export function applyMenuOrbit(camera: THREE.PerspectiveCamera, t: number, motion = true): void {
  const a = motion ? t * 0.05 : 0.35;
  camera.fov = 36;
  camera.updateProjectionMatrix();
  const r = 19.5;
  camera.position.set(Math.cos(a) * r * 0.72 - 4.2, 6.4 + Math.sin(a * 0.7) * 0.5, Math.sin(a) * r);
  camera.lookAt(1.2, 0.8, 0);
}
