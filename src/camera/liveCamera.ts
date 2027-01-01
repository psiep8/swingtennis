// Live cameras and broadcast switching (COD-1): manual views 1-4, TV direction, shot quality shake and the slow
// orbit that shows the live stadium behind the Home menu.
import * as THREE from 'three';
import { CAMERA_MODES, ShotShake, TV_SHOTS, TvCamera, type CameraMode, type TvShot } from '../render/cameras.ts';
import { ViewCamera } from '../render/viewCamera.ts';
import { Director } from '../render/director.ts';
import type { SurfaceName } from '../sim/ball.ts';
import type { MatchPhase } from '../sim/matchTypes.ts';
import type { MenuViewId } from '../ui/menu.ts';
import { applyMenuOrbit } from './menuOrbit.ts';

export type LiveTarget = {
  playerX: number;
  playerZ: number;
  ball: { x: number; y: number; z: number };
  phase: MatchPhase;
  t: number;
  serverX: number;
  serverZ: number;
};

export class LiveCamera {
  camMode: CameraMode = 'lontana';
  // 0.5.0 (CAM-1): Regia TV stays until that phase; here it is only moved out of main.ts.
  regia: 'tv' | 'manuale' = 'manuale';
  readonly tvCam = new TvCamera();
  readonly viewCam = new ViewCamera();
  readonly shotShake = new ShotShake();
  readonly director = new Director();
  readonly tvPin: TvShot | null;
  private viewButtons: HTMLButtonElement[] = [];
  private regiaBtn: HTMLButtonElement | null = null;

  constructor(search: string) {
    const tvParam = (new URLSearchParams(search).get('tv') ?? '').toLowerCase();
    this.tvPin = (TV_SHOTS as string[]).includes(tvParam) ? (tvParam as TvShot) : null;
  }

  bindButtons(viewButtons: HTMLButtonElement[], regiaBtn: HTMLButtonElement | null): void {
    this.viewButtons = viewButtons;
    this.regiaBtn = regiaBtn;
    viewButtons.forEach((b) => b.addEventListener('click', () => this.setCamMode(b.dataset.view as CameraMode)));
    regiaBtn?.addEventListener('click', () => this.setRegia(this.regia === 'tv' ? 'manuale' : 'tv'));
  }

  updateViewButtons(): void {
    const manual = this.regia === 'manuale';
    this.viewButtons.forEach((b) => b.classList.toggle('on', manual && b.dataset.view === this.camMode));
    this.regiaBtn?.classList.toggle('on', !manual);
  }

  setCamMode(m: CameraMode): void {
    this.camMode = m;
    this.viewCam.setMode(m);
    this.regia = 'manuale';
    this.updateViewButtons();
  }

  setRegia(r: 'tv' | 'manuale'): void {
    this.regia = r;
    if (r === 'tv') this.tvCam.cut(this.tvPin ?? this.director.current);
    else this.viewCam.reset();
    this.updateViewButtons();
  }

  applyView(id: MenuViewId): void {
    if (id === 'tv') this.setRegia('tv');
    else this.setCamMode(id);
  }

  /** Apply ?vista= / ?regia= / ?tv= at load; otherwise use the saved view setting. */
  applyQuery(search: string, savedView: MenuViewId): void {
    const q = new URLSearchParams(search);
    const vistaParam = (q.get('vista') ?? '').toLowerCase();
    if ((CAMERA_MODES as string[]).includes(vistaParam)) this.setCamMode(vistaParam as CameraMode);
    else if ((q.get('regia') ?? '').toLowerCase() === 'tv' || this.tvPin !== null) this.setRegia('tv');
    else this.setRegia('manuale');
    if (!q.get('vista') && !q.get('regia') && this.tvPin === null) this.applyView(savedView);
  }

  reset(): void {
    this.director.reset();
    this.tvCam.reset();
    this.viewCam.reset();
  }

  cycleMode(): void {
    this.setCamMode(CAMERA_MODES[(CAMERA_MODES.indexOf(this.camMode) + 1) % CAMERA_MODES.length]!);
  }

  /** Pose the live camera for one frame: Home orbit, TV direction or the selected view. */
  updateLive(
    camera: THREE.PerspectiveCamera,
    frameDt: number,
    target: LiveTarget,
    surface: SurfaceName,
    opts: { menuOpen: boolean; home: boolean; menuT: number; motion?: boolean },
  ): void {
    if (opts.home) {
      applyMenuOrbit(camera, opts.menuT, opts.motion !== false);
      return;
    }
    if (this.regia === 'tv') {
      // Tappa 3: automatic TV direction (no cuts during a rally) or a pinned shot for measures and screenshots.
      const shot = this.tvPin ?? (opts.menuOpen ? 'alta' : this.director.update({ phase: target.phase, t: target.t }));
      if (this.tvCam.shot !== shot) this.tvCam.cut(shot);
      this.tvCam.update(camera, opts.menuOpen ? 0 : frameDt, target, surface);
    } else {
      this.viewCam.update(camera, opts.menuOpen ? 0 : frameDt, target, surface);
    }
  }
}
