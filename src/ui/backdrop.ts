// Modern menu backdrop (G9 UI-1/UI-2): real in-game shots of the four venues.
// - Home / Impostazioni / Come si gioca: a cutaway every 10 s through all four venues, mixed angles, slow drift.
// - Gioca: the chosen venue and time of day are pinned and cross-faded as soon as the choice changes.
// - Pausa / fine partita: hidden, so the frozen live court stays behind the panel.
import type { SurfaceName } from '../sim/ball.ts';
import type { MenuScreen, TimeOfDayChoice } from './menu.ts';
import { MONTAGE_SHOTS, MENU_SHOT_MS, TIME_NOTE, VENUE_INFO, assetUrl, timeFile } from './venues.ts';

export type BackdropState = {
  open: boolean;
  screen: MenuScreen | null;
  surface: SurfaceName;
  timeOfDay: TimeOfDayChoice;
};

export type MenuBackdrop = {
  /** Refresh from the current menu state (cheap: repeated calls with the same state do nothing). */
  update(state: BackdropState): void;
  dispose(): void;
};

const CROSSFADE_MS = 180;

export function createMenuBackdrop(): MenuBackdrop {
  const root = document.querySelector<HTMLElement>('#menu-backdrop');
  const layers = root ? Array.from(root.querySelectorAll<HTMLElement>('.bg-layer')) : [];
  const preloaded = new Set<string>();
  let mode: 'hidden' | 'montage' | 'pinned' = 'hidden';
  let active = 0;
  let currentFile = '';
  let montageIndex = 0;
  let timer = 0;
  let hideTimer = 0;

  const preload = (file: string): void => {
    if (!file || preloaded.has(file)) return;
    preloaded.add(file);
    const img = new Image();
    img.decoding = 'async';
    img.src = assetUrl(file);
  };
  // Warm the 12 montage shots right away (small local WebP files); time shots load on demand per venue.
  MONTAGE_SHOTS.forEach((s) => preload(s.file));

  const setImage = (file: string): void => {
    if (file === currentFile) return;
    currentFile = file;
    if (!layers.length) return;
    const next = layers[1 - active]!;
    const prev = layers[active]!;
    next.style.backgroundImage = `url("${assetUrl(file)}")`;
    // Restart the slow drift and fade from 0 on the incoming layer; only transform/opacity animate.
    next.classList.remove('on');
    void next.offsetWidth;
    next.classList.add('on');
    prev.classList.remove('on');
    active = 1 - active;
  };

  const stopTimer = (): void => {
    if (timer) {
      window.clearInterval(timer);
      timer = 0;
    }
  };

  const showMontage = (): void => {
    const shot = MONTAGE_SHOTS[montageIndex % MONTAGE_SHOTS.length]!;
    root!.dataset.surface = shot.surface;
    setImage(shot.file);
    if (!timer) {
      timer = window.setInterval(() => {
        montageIndex = (montageIndex + 1) % MONTAGE_SHOTS.length;
        const s = MONTAGE_SHOTS[montageIndex]!;
        if (root) root.dataset.surface = s.surface;
        setImage(s.file);
      }, MENU_SHOT_MS);
    }
  };

  const hide = (): void => {
    if (mode === 'hidden' && (!root || root.hidden)) return;
    mode = 'hidden';
    stopTimer();
    if (!root) return;
    root.classList.add('is-fading');
    if (hideTimer) window.clearTimeout(hideTimer);
    hideTimer = window.setTimeout(() => {
      hideTimer = 0;
      if (mode !== 'hidden' || !root) return;
      root.hidden = true;
      root.classList.remove('is-fading');
    }, CROSSFADE_MS);
  };

  const show = (next: 'montage' | 'pinned', surface: SurfaceName): void => {
    if (!root) return;
    if (hideTimer) {
      window.clearTimeout(hideTimer);
      hideTimer = 0;
    }
    root.hidden = false;
    root.classList.remove('is-fading');
    root.dataset.mode = next;
    mode = next;
    if (next === 'pinned') {
      root.dataset.surface = surface;
      root.dataset.venue = VENUE_INFO[surface].name;
    }
  };

  return {
    update(state) {
      const desired: 'hidden' | 'montage' | 'pinned' = !state.open
        ? 'hidden'
        : state.screen === 'play'
          ? 'pinned'
          : state.screen === 'home' || state.screen === 'settings' || state.screen === 'controls'
            ? 'montage'
            : 'hidden';
      if (desired === 'hidden') {
        hide();
        return;
      }
      show(desired, state.surface);
      if (!root) return;
      if (desired === 'pinned') {
        stopTimer();
        root.dataset.timeNote = TIME_NOTE[state.timeOfDay];
        preload(timeFile(state.surface, 'giorno'));
        preload(timeFile(state.surface, 'tramonto'));
        preload(timeFile(state.surface, 'notte'));
        setImage(timeFile(state.surface, state.timeOfDay));
      } else {
        showMontage();
      }
    },
    dispose() {
      stopTimer();
      if (hideTimer) window.clearTimeout(hideTimer);
      hideTimer = 0;
    },
  };
}
