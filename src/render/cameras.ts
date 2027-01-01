// Camera views for the PC game (far, medium, close, player's eyes) and the cinematic shots of the slow-motion replay.
// 'lontana' = high far telephoto (Monte Carlo-like), 'media' = the old far camera, 'vicina' = court level behind
// the player (Madrid-like), 'pov' = the player's eyes. Positions and lenses live in RENDER.views (config.ts).
// 28/12: 'lontana' and 'media' are dynamic: they follow the player (gently, with a soft spring: ViewCamera).
import * as THREE from 'three';
import { COURT, PLAYER, RENDER } from '../config.ts';
import { AI_X } from '../sim/ai.ts';
import type { SurfaceName } from '../sim/ball.ts';
import { springStep } from './spring.ts';

export type CameraMode = 'lontana' | 'media' | 'vicina' | 'pov';
export const CAMERA_MODES: CameraMode[] = ['lontana', 'media', 'vicina', 'pov'];
export const CAMERA_LABEL: Record<CameraMode, string> = {
  lontana: 'Lontana',
  media: 'Media',
  vicina: 'Vicina',
  pov: 'POV occhi',
};

export type CameraTarget = { playerX: number; playerZ: number; ball: { x: number; y: number; z: number } };

/** Live camera for the selected view. `surface` gives the tarpaulin line of the venue (A6: Vicina stays in front of it). */
export function applyCamera(camera: THREE.PerspectiveCamera, mode: CameraMode, at: CameraTarget, surface: SurfaceName = 'hard'): void {
  const V = RENDER.views;
  const fov = mode === 'pov' ? 62 : mode === 'lontana' ? V.lontana.fov : mode === 'vicina' ? V.vicina.fov : RENDER.cameraFov;
  if (camera.fov !== fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  switch (mode) {
    case 'lontana': {
      // Far telephoto, high behind the baseline: the whole venue is in view and the players are small.
      // It follows the player a little (RENDER.views.lontana.follow): slides sideways and in depth, aims with him.
      const v = V.lontana;
      const f = v.follow;
      const dx = at.playerX - PLAYER.x;
      const px = Math.min(f.xMax, Math.max(f.xMin, v.pos.x + f.posX * dx));
      camera.position.set(px, v.pos.y, v.pos.z + f.posZ * at.playerZ);
      camera.lookAt(v.look.x + f.lookX * dx, v.look.y + f.lookY * Math.min(0, dx), v.look.z + f.lookZ * at.playerZ);
      break;
    }
    case 'media': {
      // The classic match camera from config: midway between the high far view and the courtside.
      // Dynamic (28/12): it follows the player more closely than Lontana, still inside the venue limits.
      const c = RENDER.cameraPos;
      const l = RENDER.cameraLook;
      const f = V.media.follow;
      const dx = at.playerX - PLAYER.x;
      const px = Math.min(f.xMax, Math.max(f.xMin, c.x + f.posX * dx));
      camera.position.set(px, c.y, c.z + f.posZ * at.playerZ);
      camera.lookAt(l.x + f.lookX * dx, l.y + f.lookY * Math.min(0, dx), l.z + f.lookZ * at.playerZ);
      break;
    }
    case 'vicina': {
      // Court level right behind the player, at his shoulder height; it follows him forward/back and sideways.
      // A6: when the player backs up to the tarpaulin there is no room for the whole 3.3 m behind him: the camera
      // stops in front of the cloth and rises and shifts a little to keep the player and the court in view.
      const c = V.vicina;
      const limit = COURT.length / 2 + COURT.runBack[surface] - COURT.tarpGap - 0.25; // in front of the tarpaulin
      const room = Math.max(0.6, at.playerX + limit);
      const d = Math.min(c.behind, room);
      const squeezed = c.behind - d;
      camera.position.set(at.playerX - d, c.height + squeezed * 0.35, at.playerZ * c.followZ + c.sideZ + squeezed * 0.2);
      camera.lookAt(at.playerX + c.lookAhead, c.lookY, at.playerZ * c.lookSideZ);
      break;
    }
    case 'pov': {
      // Eyes of the player: 1.62 m above the ground, 0.25 m in front of the body, looking at the ball / opponent side.
      camera.position.set(at.playerX + 0.27, 1.62, at.playerZ + 0.08);
      const lookX = Math.min(AI_X, Math.max(at.playerX + 4.5, at.ball.x * 0.7 + AI_X * 0.15));
      const lookY = Math.max(0.95, Math.min(2.3, at.ball.y * 0.55 + 0.6));
      const lookZ = at.ball.z * 0.7;
      camera.lookAt(lookX, lookY, lookZ);
      break;
    }
  }
  camera.updateMatrixWorld(true);
}

// ---- Tappa 3: broadcast (TV) camera model ----
export type TvShot = 'alta' | 'bassa' | 'spalla';
export const TV_SHOTS: TvShot[] = ['alta', 'bassa', 'spalla'];
export const TV_LABEL: Record<TvShot, string> = { alta: 'TV alta', bassa: 'TV bassa', spalla: 'TV spalla' };
/** What the TV rig needs: the near player, the ball and, for the low camera, the server waiting to serve. */
export type TvTarget = CameraTarget & { serverX: number; serverZ: number };
type Vec = { x: number; y: number; z: number };

/** Frame-rate independent exponential approach: tau = time constant in seconds (0 or 0): jump straight to target. */
const ease = (cur: number, target: number, tau: number, dt: number): number =>
  tau <= 0 ? target : dt <= 0 ? cur : cur + (target - cur) * (1 - Math.exp(-dt / tau));

/**
 * Live TV camera rig: three shots of a real tennis broadcast, moved softly and cut hard. 'alta': high, fixed behind
 * the near baseline, only panning a little and zooming; 'bassa': 1.00 m beside the net, waiting with the server;
 * 'spalla': behind the near player, head to feet. Damped moves (bassa: critically damped spring, 28/12), `cut()` is a
 * hard cut, `kick()` adds a light impact shake.
 */
export class TvCamera {
  shot: TvShot = 'alta';
  private snap = true;
  private pos: Vec = { x: 0, y: 0, z: 0 };
  private look: Vec = { x: 0, y: 1, z: 0 };
  private fov = 30;
  private vp: Vec = { x: 0, y: 0, z: 0 }; // spring speeds of bassa (m/s)
  private vl: Vec = { x: 0, y: 0, z: 0 };
  private vf = 0;
  private trauma = 0;
  private time = 0;

  /** Hard cut to a shot; the next update starts from its exact pose. */
  cut(shot: TvShot): void {
    this.shot = shot;
    this.snap = true;
  }

  /** Back to the start state (new match): high camera, no shake. */
  reset(): void {
    this.shot = 'alta';
    this.snap = true;
    this.trauma = 0;
    this.time = 0;
  }

  private resetVelocity(): void {
    this.vp.x = this.vp.y = this.vp.z = 0;
    this.vl.x = this.vl.y = this.vl.z = 0;
    this.vf = 0;
  }

  /** Impact shake, strength 0..1 (the strongest wins while it lasts); it decays by itself in a fraction of a second. */
  kick(strength: number): void {
    this.trauma = Math.min(1, Math.max(this.trauma, Math.max(0, strength)));
  }

  /** Desired pose of the current shot for this target (also the pose right after a hard cut). */
  private desired(at: TvTarget, surface: SurfaceName): { pos: Vec; look: Vec; fov: number } {
    const T = RENDER.tv;
    if (this.shot === 'bassa') {
      const c = T.bassa;
      return { pos: { x: c.x, y: c.y, z: c.z }, look: { x: at.serverX, y: c.lookY, z: at.serverZ }, fov: c.fov };
    }
    if (this.shot === 'spalla') {
      const c = T.spalla;
      // A6: in front of the tarpaulin. When the player backs up to the cloth there is no room for the whole 6.2 m
      // behind him: the camera stops, rises and shifts a little, and aims closer so he stays in view.
      const limit = COURT.length / 2 + COURT.runBack[surface] - COURT.tarpGap - 0.25;
      const room = Math.max(0.6, at.playerX + limit);
      const d = Math.min(c.behind, room);
      const squeezed = c.behind - d;
      return {
        pos: { x: at.playerX - d, y: c.height + squeezed * 0.12, z: at.playerZ + c.sideZ + squeezed * 0.25 },
        look: { x: at.playerX + c.lookAhead * (d / c.behind), y: c.lookY, z: at.playerZ * c.lookSideZ },
        fov: c.fov,
      };
    }
    const c = T.alta;
    const b = at.ball;
    const sx = Math.max(-1, Math.min(1, b.x / (COURT.length / 2)));
    return {
      pos: { x: c.x, y: c.y, z: c.z },
      look: { x: c.lookX + b.x * c.panX, y: c.lookY + Math.min(3, Math.max(0, b.y)) * 0.05, z: b.z * c.panZ },
      fov: c.fov + c.zoom * Math.max(0, -sx), // far ball: base lens; ball toward the near side: a little wider
    };
  }

  /** Advance the damping by dt seconds and pose `camera`. */
  update(camera: THREE.PerspectiveCamera, dt: number, at: TvTarget, surface: SurfaceName = 'hard'): void {
    const T = RENDER.tv;
    const d = this.desired(at, surface);
    const damp = T[this.shot].damp;
    this.time += dt;
    if (this.snap) {
      this.pos = d.pos;
      this.look = d.look;
      this.fov = d.fov;
      this.resetVelocity();
      this.snap = false;
    } else if (this.shot === 'bassa') {
      // Soft pan (28/12): the low camera eases in when it leaves and eases out when it arrives (no abrupt start or stop).
      const g = T.spring;
      [this.pos.x, this.vp.x] = springStep(this.pos.x, this.vp.x, d.pos.x, g / damp.pos, dt);
      [this.pos.y, this.vp.y] = springStep(this.pos.y, this.vp.y, d.pos.y, g / damp.pos, dt);
      [this.pos.z, this.vp.z] = springStep(this.pos.z, this.vp.z, d.pos.z, g / damp.pos, dt);
      [this.look.x, this.vl.x] = springStep(this.look.x, this.vl.x, d.look.x, g / damp.look, dt);
      [this.look.y, this.vl.y] = springStep(this.look.y, this.vl.y, d.look.y, g / damp.look, dt);
      [this.look.z, this.vl.z] = springStep(this.look.z, this.vl.z, d.look.z, g / damp.look, dt);
      [this.fov, this.vf] = springStep(this.fov, this.vf, d.fov, g / damp.fov, dt);
    } else {
      this.pos.x = ease(this.pos.x, d.pos.x, damp.pos, dt);
      this.pos.y = ease(this.pos.y, d.pos.y, damp.pos, dt);
      this.pos.z = ease(this.pos.z, d.pos.z, damp.pos, dt);
      this.look.x = ease(this.look.x, d.look.x, damp.look, dt);
      this.look.y = ease(this.look.y, d.look.y, damp.look, dt);
      this.look.z = ease(this.look.z, d.look.z, damp.look, dt);
      this.fov = ease(this.fov, d.fov, damp.fov, dt);
    }
    camera.position.set(this.pos.x, this.pos.y, this.pos.z);
    camera.lookAt(this.look.x, this.look.y, this.look.z);
    if (camera.fov !== this.fov) {
      camera.fov = this.fov;
      camera.updateProjectionMatrix();
    }
    // Light impact shake: tiny yaw and pitch offsets on top of the aimed view (at most shake.deg degrees).
    const s = T.shake;
    const amp = this.trauma * this.trauma * s.deg * (Math.PI / 180);
    if (amp > 1e-7) {
      camera.rotateY(amp * Math.sin(this.time * 47.3 + 0.7));
      camera.rotateX(amp * 0.7 * Math.sin(this.time * 61.7 + 2.1));
    }
    if (dt > 0) this.trauma = Math.max(0, this.trauma - s.decay * dt);
    camera.updateMatrixWorld(true);
  }
}

/** F5: small camera jolt by shot quality, on top of any live camera (TV or manual view). Trauma 0..1 decays by itself;
 *  stronger = worse shot. The rotation is added after the camera is posed (never during menus or replays). */
export class ShotShake {
  private trauma = 0;
  private time = 0;

  kick(strength: number): void {
    this.trauma = Math.min(1, Math.max(this.trauma, Math.max(0, strength)));
  }

  reset(): void {
    this.trauma = 0;
    this.time = 0;
  }

  apply(camera: THREE.PerspectiveCamera, dt: number): void {
    this.time += dt;
    const s = RENDER.tv.shotShake;
    const amp = this.trauma * this.trauma * s.deg * (Math.PI / 180);
    if (amp > 1e-7) {
      camera.rotateY(amp * Math.sin(this.time * 53.1 + 0.9));
      camera.rotateX(amp * 0.75 * Math.sin(this.time * 67.3 + 2.3));
      camera.updateMatrixWorld(true);
    }
    if (dt > 0) this.trauma = Math.max(0, this.trauma - s.decay * dt);
  }
}

// ---- Slow-motion replay shots ----
export type ReplayShot = 'venue' | 'tv' | 'contatto' | 'contatto2' | 'semivicino' | 'court' | 'spalla' | 'gradoni';
// 'contatto' / 'contatto2' (27/12): ~1.0 m from the ball (34-36°), two sides on the +x half (the net mesh never hides it):
// seam, felt, net pocket. 'semivicino' (27/12): 2.4 m, 30°, slightly above: ball, racket, a slice of court.
// 'spalla' (29/12): the whole near player, head to feet, from behind his right shoulder; it rides with him, so the
// first step and the turnaround stay in frame (it used to chase the ball and cut the feet).
export const REPLAY_SHOTS: ReplayShot[] = ['contatto', 'contatto2', 'semivicino', 'venue', 'tv', 'court', 'spalla', 'gradoni'];
export const REPLAY_LABEL: Record<ReplayShot, string> = {
  venue: 'Venue dall’alto',
  tv: 'Ripresa TV',
  contatto: 'Primo piano palla',
  contatto2: 'Primo piano palla 2',
  semivicino: 'Mezzo primo piano',
  court: 'Campo dal lato rete',
  spalla: 'Dietro il giocatore',
  gradoni: 'Dagli spalti',
};

export type ReplayOverview = { r: number; y: number; a?: [number, number] }; // orbit radius, height and angle sweep of the 'venue' shot
const REPLAY_FOV: Record<ReplayShot, number> = { contatto: 34, contatto2: 36, semivicino: 30, spalla: 42, venue: 44, tv: 38, court: 44, gradoni: 44 };

/** Cinematic camera for a replay frame. `u` goes from 0 (start) to 1 (end) of the replay. */
export function applyReplayCamera(camera: THREE.PerspectiveCamera, shot: ReplayShot, at: CameraTarget, u: number, overview?: ReplayOverview): void {
  const fov = REPLAY_FOV[shot];
  if (camera.fov !== fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  switch (shot) {
    case 'contatto': {
      // Close on the ball, slightly behind and beside it on the +z half: the player, the strings and the felt stay in frame.
      const bx = Math.max(-10.6, Math.min(10.6, at.ball.x));
      const by = Math.max(0.25, at.ball.y);
      camera.position.set(bx + 0.62 + u * 0.12, by + 0.24, at.ball.z + 0.74);
      camera.lookAt(at.ball.x, at.ball.y + 0.02, at.ball.z);
      break;
    }
    case 'contatto2': {
      // Close on the ball from the -z side, a little lower, same side of the net: net pocket in profile, ball on the mesh.
      const bx = Math.max(-10.6, Math.min(10.6, at.ball.x));
      const by = Math.max(0.25, at.ball.y);
      camera.position.set(bx + 0.22, by + 0.16, at.ball.z - 0.9 - u * 0.1);
      camera.lookAt(at.ball.x, at.ball.y + 0.02, at.ball.z);
      break;
    }
    case 'semivicino': {
      // Semi-close, about 2.4 m from the ball, slightly above, drifting along: ball, racket and a slice of court in frame.
      const bx = Math.max(-10.4, Math.min(10.4, at.ball.x));
      camera.position.set(bx + 1.7 - u * 0.4, Math.max(1.05, at.ball.y + 0.65), at.ball.z + 1.55);
      camera.lookAt(at.ball.x, at.ball.y + 0.05, at.ball.z);
      break;
    }
    case 'venue': {
      // Slow crane/orbit above the stands, showing the whole venue and the court (above flags and roofs).
      const a = overview?.a ? overview.a[0] + u * (overview.a[1] - overview.a[0]) : -2.35 + u * 0.55;
      const r = overview?.r ?? 33;
      camera.position.set(-1.5 + Math.cos(a) * r, (overview?.y ?? 15.5) - u * 2, Math.sin(a) * r);
      camera.lookAt(-1 + at.ball.x * 0.12, 0.8, at.ball.z * 0.3);
      break;
    }
    case 'tv': {
      // Broadcast replay camera: high behind the near baseline, slow crane drift to the side; the whole court,
      // the stands and the horizon behind the far end stay in frame (the reference night replay framing).
      camera.position.set(-25.4 + u * 2.4, 8.9 + u * 0.8, 8.2 - u * 2.6);
      camera.lookAt(8.5 + at.ball.x * 0.08, 2.5, -2.6 + at.ball.z * 0.12);
      break;
    }
    case 'court': {
      // Low beside the net post on the -z side (free of the umpire chair), panning with the ball toward the +z stands.
      camera.position.set(0.9 + u * 0.6, 1.35, -8.3 + u * 0.5);
      camera.lookAt(at.ball.x * 0.8, Math.max(0.5, at.ball.y), at.ball.z * 0.85);
      break;
    }
    case 'spalla': {
      // Whole near player from behind his right shoulder: rides with him and aims at his body (not the ball), so head,
      // feet and turning legs stay in frame. Near a tarpaulin it pulls in, rises and slides aside (tightest venue lines).
      const limX = COURT.length / 2 + Math.min(...Object.values(COURT.runBack)) - COURT.tarpGap - 0.3;
      const limZ = COURT.doublesWidth / 2 + Math.min(...Object.values(COURT.runSide)) - COURT.tarpGap - 0.3;
      const d = Math.min(4.3, Math.max(0.4, at.playerX + limX)), sq = 4.3 - d;
      camera.position.set(at.playerX - d, 2.15 + sq * 0.3, Math.max(-limZ, Math.min(limZ, at.playerZ + 1.2 + sq * 0.5)));
      camera.lookAt(at.playerX + 0.1, 0.95, at.playerZ);
      break;
    }
    case 'gradoni': {
      // From the front of the stands on the +z side (clear of every venue's front row): slow dolly along the court.
      camera.position.set(-3.2 + u * 2.2, 2.15 + u * 0.35, 9.65 - u * 0.25);
      camera.lookAt(at.ball.x * 0.8, Math.max(0.6, at.ball.y * 0.8), at.ball.z * 0.9);
      break;
    }
  }
  camera.updateMatrixWorld(true);
}
