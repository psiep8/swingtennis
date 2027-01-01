// Global input routing (COD-1): keyboard shortcuts, phone "Menu TV" keys, joystick buttons and court clicks.
// The game loop and menus only receive the resulting events; no DOM listeners live in main.ts.
import { CAMERA_MODES, type CameraMode } from '../render/cameras.ts';
import type { MenuKey } from '../net/protocol.ts';
import type { PadEvent } from './gamepad.ts';
import type { LiveCamera } from '../camera/liveCamera.ts';
import { MENU_KEY_BY_CODE } from '../ui/menu.ts';

export type RouterDeps = {
  canvas: HTMLCanvasElement;
  creatorView: { readonly open: boolean; key(k: MenuKey): void; cancel(): void };
  menuView: { readonly open: boolean; key(k: MenuKey): unknown };
  debug: { readonly visible: boolean; toggle(): void };
  cam: LiveCamera;
  handleMenuBack(): void;
  openManualPause(): void;
  toggleUi(): void;
  toggleReplay(): void;
  onToss(): void;
};

export function installKeyRouter(deps: RouterDeps): void {
  const { creatorView, menuView, debug, cam } = deps;
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (creatorView.open) {
      // Character creator: arrows, Enter and OK from the phone drive it; Esc cancels without saving.
      const mk = MENU_KEY_BY_CODE[e.code];
      if (mk) {
        e.preventDefault();
        creatorView.key(mk);
      } else if (e.code === 'Escape') {
        e.preventDefault();
        creatorView.cancel();
      }
      return;
    }
    if (menuView.open) {
      // While the TV menu is open the arrows and Enter drive it, like the phone's "Menu TV" pad; Esc goes back.
      if (e.code === 'Escape') {
        e.preventDefault();
        deps.handleMenuBack();
        return;
      }
      const mk = MENU_KEY_BY_CODE[e.code];
      if (mk) {
        e.preventDefault();
        menuView.key(mk);
      }
      return;
    }
    const digit = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code);
    if (digit >= 0) cam.setCamMode(CAMERA_MODES[digit]!);
    else if (e.code === 'KeyC') cam.cycleMode();
    else if (e.code === 'Digit0' || e.code === 'KeyT') cam.setRegia('tv');
    else if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault();
      deps.openManualPause();
    } else if (e.code === 'KeyH') deps.toggleUi(); // legacy toggle (the bar and hints stay hidden in play)
    else if (e.code === 'KeyG') debug.toggle(); // P6 debug view (skeleton, footprints, speeds, peaks)
    else if (e.code === 'KeyR') deps.toggleReplay();
  });
  // M5 serve: a click (or tap) on the court tosses the ball when a human serves and no menu is open.
  deps.canvas.addEventListener('pointerdown', () => {
    if (menuView.open || creatorView.open) return;
    deps.onToss();
  });
}

/** Joystick / gamepad events from one poll: menu keys go to the open menu or creator, shortcuts act in play. */
export function routePadEvents(events: PadEvent[], deps: RouterDeps): void {
  const { creatorView, menuView, cam } = deps;
  for (const ev of events) {
    if (creatorView.open) {
      if (ev.kind === 'menu') creatorView.key(ev.key);
      else if (ev.kind === 'back') creatorView.cancel();
      continue;
    }
    if (menuView.open) {
      if (ev.kind === 'menu') menuView.key(ev.key);
      else if (ev.kind === 'back') deps.handleMenuBack();
      continue;
    }
    if (ev.kind !== 'action') continue;
    if (ev.action === 'camNext') cam.cycleMode();
    else if (ev.action === 'tv') cam.setRegia(cam.tvPin !== null ? cam.regia : 'tv');
    else if (ev.action === 'replay') deps.toggleReplay();
    else if (ev.action === 'toggleUi') deps.toggleUi();
  }
}

export type { CameraMode };
