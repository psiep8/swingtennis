// Modern menu backdrop (G9 UI-1/UI-2): real in-game TV footage of the four venues.
// - Home / Impostazioni / Come si gioca: a 10 s TV clip per venue in loop, cross-faded on two <video> layers.
// - Gioca → Sede: the chosen venue clip is pinned and cross-faded as soon as the choice changes.
// - Gioca → Giornata / Partita: hidden, because the live 3D scene shows the real sky, weather and wind of the match.
// - Pausa / fine partita: hidden, so the frozen live court stays behind the panel.
// - «Riduci movimento»: clips stay paused on their poster still; the montage timer does not run.
import type { SurfaceName } from '../sim/ball.ts';
import { isLivePlayPreview, type MenuScreen, type PlayStep } from './menu.ts';
import { MONTAGE_SHOTS, MENU_SHOT_MS, assetUrl, posterFile, tvFile } from './venues.ts';

export type BackdropState = {
  open: boolean;
  screen: MenuScreen | null;
  playStep: PlayStep | null;
  surface: SurfaceName;
  reducedMotion: boolean;
};

export type MenuBackdrop = {
  /** Refresh from the current menu state (cheap: repeated calls with the same state do nothing). */
  update(state: BackdropState): void;
  dispose(): void;
};

const FADE_OUT_MS = 180;

export function createMenuBackdrop(): MenuBackdrop {
  const root = document.querySelector<HTMLElement>('#menu-backdrop');
  const layers = root ? Array.from(root.querySelectorAll<HTMLVideoElement>('.bg-layer')) : [];
  let mode: 'hidden' | 'montage' | 'pinned' = 'hidden';
  let active = 0;
  let currentFile = '';
  let montageIndex = 0;
  let timer = 0;
  let hideTimer = 0;

  const playLayer = (layer: HTMLVideoElement): void => {
    const p = layer.play();
    if (p) void p.catch(() => { /* autoplay blocked or source not ready: the poster stays */ });
  };

  const setVideo = (file: string, poster: string, play: boolean): void => {
    if (!root || layers.length < 2) return;
    const cur = layers[active]!;
    if (file === currentFile) {
      if (play) {
        if (cur.paused) playLayer(cur);
      } else {
        cur.pause();
      }
      return;
    }
    currentFile = file;
    const next = layers[1 - active]!;
    next.pause();
    next.poster = assetUrl(poster);
    if (next.dataset.file !== file) {
      next.dataset.file = file;
      next.src = assetUrl(file);
      next.load();
    }
    try { next.currentTime = 0; } catch { /* not seekable yet: it starts from the first frame anyway */ }
    // Restart the cross-fade from 0 on the incoming layer; only opacity animates.
    next.classList.remove('on');
    void next.offsetWidth;
    next.classList.add('on');
    cur.classList.remove('on');
    active = 1 - active;
    window.setTimeout(() => {
      if (!cur.classList.contains('on')) cur.pause();
    }, FADE_OUT_MS);
    if (play) playLayer(next); else next.pause();
  };

  const stopTimer = (): void => {
    if (!timer) return;
    window.clearInterval(timer);
    timer = 0;
  };

  const showMontage = (reducedMotion: boolean): void => {
    if (!root) return;
    const shot = MONTAGE_SHOTS[montageIndex]!;
    setVideo(shot.file, posterFile(shot.surface), !reducedMotion);
    if (reducedMotion) {
      stopTimer(); // «Riduci movimento»: keep the still poster, no automatic cutaways
      return;
    }
    if (timer) return;
    timer = window.setInterval(() => {
      montageIndex = (montageIndex + 1) % MONTAGE_SHOTS.length;
      if (mode !== 'montage') return;
      const next = MONTAGE_SHOTS[montageIndex]!;
      setVideo(next.file, posterFile(next.surface), true);
    }, MENU_SHOT_MS);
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
      layers.forEach((v) => v.pause());
    }, FADE_OUT_MS);
  };

  const show = (next: 'montage' | 'pinned'): void => {
    if (!root) return;
    if (hideTimer) {
      window.clearTimeout(hideTimer);
      hideTimer = 0;
    }
    root.hidden = false;
    root.classList.remove('is-fading');
    mode = next;
  };

  return {
    update(state) {
      const desired: 'hidden' | 'montage' | 'pinned' = !state.open
        ? 'hidden'
        : state.screen === 'play'
          ? (isLivePlayPreview(state.screen, state.playStep) ? 'hidden' : 'pinned')
          : state.screen === 'home' || state.screen === 'settings' || state.screen === 'controls'
            ? 'montage'
            : 'hidden';
      if (desired === 'hidden') {
        hide();
        return;
      }
      show(desired);
      if (!root) return;
      if (desired === 'pinned') {
        stopTimer();
        setVideo(tvFile(state.surface), posterFile(state.surface), !state.reducedMotion);
      } else {
        showMontage(state.reducedMotion);
      }
    },
    dispose() {
      stopTimer();
      if (hideTimer) window.clearTimeout(hideTimer);
      hideTimer = 0;
      layers.forEach((v) => v.pause());
    },
  };
}
