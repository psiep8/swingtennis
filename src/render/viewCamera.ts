// Live rig for the four manual views (keys 1-4 / ?vista=), separate from the TV rig in cameras.ts (28/12).
// 'vicina' and 'pov' follow the player at once. 'lontana' and 'media' glide after him with a critically damped spring
// (soft start and soft stop, no overshoot, same at any frame rate); a new view, reset() or a player jump bigger than
// RENDER.views.follow.jump snaps instead of swooping.
import * as THREE from 'three';
import { RENDER } from '../config.ts';
import type { SurfaceName } from '../sim/ball.ts';
import { applyCamera, type CameraMode, type CameraTarget } from './cameras.ts';
import { springStep } from './spring.ts';

export class ViewCamera {
  private mode: CameraMode = 'lontana';
  private px = 0;
  private pz = 0;
  private vx = 0;
  private vz = 0;
  private tx = 0;
  private tz = 0;
  private snap = true;

  /** Select a view: the next update starts from its exact pose. */
  setMode(mode: CameraMode): void {
    this.mode = mode;
    this.snap = true;
  }

  /** Back to the start state (new match): the next update snaps. */
  reset(): void {
    this.snap = true;
  }

  get current(): CameraMode {
    return this.mode;
  }

  /** Advance the follow by dt seconds and pose `camera`. */
  update(camera: THREE.PerspectiveCamera, dt: number, at: CameraTarget, surface: SurfaceName = 'hard'): void {
    const follows = this.mode === 'lontana' || this.mode === 'media';
    if (!follows) {
      applyCamera(camera, this.mode, at, surface);
      return;
    }
    const F = RENDER.views.follow;
    const omega = F.gain / F.tau;
    const jumped = this.snap || Math.hypot(at.playerX - this.tx, at.playerZ - this.tz) > F.jump;
    this.tx = at.playerX;
    this.tz = at.playerZ;
    if (jumped) {
      this.px = at.playerX;
      this.pz = at.playerZ;
      this.vx = 0;
      this.vz = 0;
    } else {
      [this.px, this.vx] = springStep(this.px, this.vx, at.playerX, omega, dt);
      [this.pz, this.vz] = springStep(this.pz, this.vz, at.playerZ, omega, dt);
    }
    this.snap = false;
    applyCamera(camera, this.mode, { playerX: this.px, playerZ: this.pz, ball: at.ball }, surface);
  }
}
