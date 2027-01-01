// In-game overlays tied to the 3D scene (COD-1, UI-7): the bottom-left shot card (name, quality, km/h) and the
// debug wind arrow.
import type * as THREE from 'three';
import type { SurfaceName } from '../sim/ball.ts';
import { windAt, type WindDay } from '../sim/wind.ts';

export type HitFx = { at: number; text: string; color: string; speedKmh: number; name: string };

/** G2/UI-7: shot card (shot name, quality word and km/h) in the corner, for noteTime s. */
export function createShotNote(): { update(fxHit: HitFx | null): void } {
  const noteEl = document.querySelector<HTMLElement>('#shot-note')!;
  const noteName = document.querySelector<HTMLElement>('#shot-name')!;
  const noteQuality = document.querySelector<HTMLElement>('#shot-quality')!;
  const noteSpeed = document.querySelector<HTMLElement>('#shot-speed')!;
  let noteShown: HitFx | null = null;
  function update(fxHit: HitFx | null): void {
    if (!fxHit) {
      if (noteShown) { noteEl.classList.add('hidden'); noteShown = null; }
      return;
    }
    if (noteShown !== fxHit) {
      noteShown = fxHit;
      noteName.textContent = fxHit.name;
      noteQuality.textContent = fxHit.text;
      noteQuality.style.color = fxHit.color; // G2: same colour as the ring flash and the ball trail
      noteSpeed.textContent = `${fxHit.speedKmh} km/h`;
    }
    noteEl.classList.remove('hidden');
  }
  return { update };
}

/** V0: debug wind arrow (bottom right, only with the debug overlay): screen direction and current speed. */
export function createWindArrow(): {
  update(visible: boolean, surface: SurfaceName, windDay: WindDay, windSeed: number, t: number, camera: THREE.PerspectiveCamera): void;
} {
  const windArrowEl = document.querySelector<HTMLElement>('#wind-arrow')!;
  const windArrowIcon = document.querySelector<HTMLElement>('#wind-arrow-icon')!;
  const windArrowText = document.querySelector<HTMLElement>('#wind-arrow-text')!;
  function update(visible: boolean, surface: SurfaceName, windDay: WindDay, windSeed: number, t: number, camera: THREE.PerspectiveCamera): void {
    windArrowEl.classList.toggle('hidden', !visible);
    if (!visible) return;
    if (surface === 'indoor') {
      windArrowIcon.style.transform = 'rotate(0deg)';
      windArrowText.textContent = 'Vento: fermo (indoor)';
      return;
    }
    const w = windAt(windSeed, t, 0, 0, windDay);
    const e = camera.matrixWorld.elements;
    const rightX = e[0]!, rightZ = e[2]!; // camera right on the ground
    const fwdX = -e[8]!, fwdZ = -e[10]!; // camera forward on the ground
    const sx = w.x * rightX + w.z * rightZ;
    const su = w.x * fwdX + w.z * fwdZ;
    const speed = Math.hypot(w.x, w.z);
    const deg = speed > 0.01 ? (Math.atan2(sx, su) * 180) / Math.PI : 0;
    windArrowIcon.style.transform = `rotate(${deg.toFixed(1)}deg)`;
    windArrowText.textContent = `Vento: ${windDay} · ${speed.toFixed(1)} m/s`;
  }
  return { update };
}
