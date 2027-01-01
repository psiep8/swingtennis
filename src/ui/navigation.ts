// Single navigation manager (G9 UI-5, UI-6, UI-8): owns the menu state, renders the active screen, slides the
// cursor with a damped spring and turns pointer, touch, keyboard, gamepad and phone keys into menu commands.
// Screen changes cross-fade (old panel fades out, new panel slides in); closing the menu fades out too.
import {
  DEFAULT_SETTINGS,
  menuBack,
  menuChoose,
  menuKey,
  menuSelect,
  newHomeMenu,
  newOverMenu,
  newPauseMenu,
  newPausedMenu,
  newPlayMenu,
  type MenuBack,
  type MenuChoices,
  type MenuCommand,
  type MenuScreen,
  type MenuSettings,
  type MenuState,
  type PlayStep,
} from './menu.ts';
import type { MenuKey } from '../net/protocol.ts';
import type { Forecast } from '../sim/forecast.ts';
import { prefersReducedMotion, springCursor } from './components/cursor.ts';
import { renderMenuScreen, type ScreenApi } from './screens/menu.ts';

export type MenuChange = {
  open: boolean;
  screen: MenuScreen | null;
  playStep: PlayStep | null;
  choices: MenuChoices | null;
  reducedMotion: boolean;
};

export type NavigationOptions = {
  root: HTMLElement;
  hud: HTMLElement | null;
  onCommand: (cmd: Exclude<MenuCommand, null>, choices: MenuChoices) => void;
  onSettings?: (settings: MenuSettings, choices: MenuChoices) => void;
  /** Called after every state change (open, screen/step, choice, close): drives the venue backdrop. */
  onChange?: (change: MenuChange) => void;
  /** Real forecast of the next match (weather + wind at kickoff), shown in Gioca → Giornata. */
  forecast?: (choices: MenuChoices) => Forecast | null;
  initialSettings?: MenuSettings;
  footer: () => HTMLElement;
};

export type Navigation = {
  readonly open: boolean;
  readonly screen: MenuScreen | null;
  readonly playStep: PlayStep | null;
  readonly choices: MenuChoices | null;
  readonly settings: MenuSettings;
  openHome(choices: MenuChoices, settings?: MenuSettings): void;
  openPlay(choices: MenuChoices, settings?: MenuSettings, step?: PlayStep): void;
  openOver(choices: MenuChoices, title: string, settings?: MenuSettings): void;
  openPaused(choices: MenuChoices, settings?: MenuSettings): void;
  openPause(choices: MenuChoices, missing: readonly number[], names: readonly [string, string]): void;
  close(): void;
  /** Escape / Indietro on sub-screens: back to the parent screen or previous Gioca step. */
  back(): void;
  /** Apply a key to the open menu. Returns the command it triggered, if any. */
  key(k: MenuKey): MenuCommand;
};

const FADE_MS = 180;
const screenKeyOf = (m: MenuState | null): string | null => (m ? `${m.screen}:${m.playStep ?? ''}` : null);

export function createNavigation(opts: NavigationOptions): Navigation {
  const { root, hud } = opts;
  let state: MenuState | null = null;
  let current: MenuSettings = { ...(opts.initialSettings ?? DEFAULT_SETTINGS) };
  let renderedKey: string | null = null;
  let cursorEl: HTMLElement | null = null;
  let cursorY = 0;
  let cursorV = 0;
  let raf = 0;
  let closeTimer = 0;

  const springReduced = (): boolean => state?.settings.reducedMotion === true || prefersReducedMotion();

  const stopSpring = (): void => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  };

  const clearCloseTimer = (): void => {
    if (closeTimer) window.clearTimeout(closeTimer);
    closeTimer = 0;
  };

  const placeCursor = (el: HTMLElement, y: number): void => {
    el.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;
  };

  const animateCursor = (el: HTMLElement, target: number): void => {
    stopSpring();
    if (Math.abs(cursorY - target) < 0.05 && Math.abs(cursorV) < 0.5) {
      cursorY = target;
      cursorV = 0;
      placeCursor(el, target);
      return;
    }
    let last = performance.now();
    const step = (now: number): void => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      const [y, v] = springCursor(cursorY, target, cursorV, dt);
      cursorY = y;
      cursorV = v;
      placeCursor(el, y);
      if (y === target && v === 0) {
        raf = 0;
        return;
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  };

  const emitChange = (): void => {
    opts.onChange?.({
      open: state !== null,
      screen: state?.screen ?? null,
      playStep: state?.playStep ?? null,
      choices: state?.choices ?? null,
      reducedMotion: state?.settings.reducedMotion === true,
    });
  };

  /** Clone the current panel as a fading ghost at the same box (only transform/opacity animate). */
  const makeGhost = (old: HTMLElement): HTMLElement => {
    const ghost = old.cloneNode(true) as HTMLElement;
    ghost.classList.remove('screen-in', 'screen-out');
    ghost.classList.add('screen-out');
    ghost.setAttribute('aria-hidden', 'true');
    ghost.inert = true;
    ghost.removeAttribute('data-screen');
    const rr = root.getBoundingClientRect();
    const or = old.getBoundingClientRect();
    ghost.style.left = `${or.left - rr.left}px`;
    ghost.style.top = `${or.top - rr.top}px`;
    ghost.style.width = `${or.width}px`;
    ghost.style.height = `${or.height}px`;
    return ghost;
  };

  const fadeOutMenu = (old: HTMLElement | null, reduced: boolean): void => {
    clearCloseTimer();
    root.classList.remove('closing');
    if (!old || reduced) {
      root.hidden = true;
      root.replaceChildren();
      return;
    }
    const ghost = makeGhost(old);
    root.replaceChildren(ghost);
    root.hidden = false;
    root.classList.add('closing'); // opacity fade on the menu overlay, 180 ms
    closeTimer = window.setTimeout(() => {
      closeTimer = 0;
      if (state !== null) return; // reopened in the meantime
      root.classList.remove('closing');
      root.hidden = true;
      root.replaceChildren();
    }, FADE_MS);
  };

  const render = (): void => {
    const oldPanel = root.querySelector<HTMLElement>('.nav-panel:not(.screen-out)');
    const nextKey = screenKeyOf(state);
    const sameKey = nextKey !== null && renderedKey === nextKey;
    const reduced = springReduced();
    stopSpring();
    hud?.toggleAttribute('inert', state !== null);
    hud?.classList.toggle('menu-open', state !== null);
    cursorEl = null;

    if (!state) {
      renderedKey = null;
      root.removeAttribute('data-screen');
      root.removeAttribute('data-step');
      cursorY = 0;
      cursorV = 0;
      fadeOutMenu(oldPanel, reduced);
      emitChange();
      return;
    }

    clearCloseTimer();
    root.classList.remove('closing');
    const m = state;
    root.hidden = false;
    root.dataset.screen = m.screen;
    if (m.playStep) root.dataset.step = m.playStep;
    else root.removeAttribute('data-step');

    if (!sameKey) {
      cursorY = 0;
      cursorV = 0; // a new screen/step starts with the cursor already on its row (the panel fades and slides in)
    }
    renderedKey = nextKey;

    const api: ScreenApi = {
      select(row) {
        if (!state) return;
        state = menuSelect(state, row);
        render();
      },
      arrow(row, dir) {
        if (!state) return;
        state = menuSelect(state, row);
        send(dir < 0 ? 'left' : 'right');
      },
      choose(row, value) {
        if (!state) return;
        const picked = menuChoose(state, row, value);
        if (picked === state) return;
        state = picked;
        render();
        notify();
      },
      action(row) {
        if (!state) return;
        state = menuSelect(state, row);
        send('ok');
      },
    };
    // The forecast of the next match is only needed in Gioca (not on Home, Pause or the other screens).
    const forecast = m.screen === 'play' ? opts.forecast?.(m.choices) ?? null : null;
    const { panel } = renderMenuScreen(m, api, opts.footer(), forecast);
    if (!sameKey) panel.classList.add('screen-in');
    const ghost = !sameKey && oldPanel && !reduced ? makeGhost(oldPanel) : null;
    root.replaceChildren(panel);
    if (ghost) {
      root.append(ghost);
      window.setTimeout(() => ghost.remove(), FADE_MS + 40);
    }
    cursorEl = panel.querySelector<HTMLElement>('.menu-cursor');
    const row = panel.querySelector<HTMLElement>('.menu-row.selected');
    if (!cursorEl || !row) {
      if (cursorEl) cursorEl.style.opacity = '0';
      emitChange();
      return;
    }
    row.scrollIntoView({ block: 'nearest' }); // long screens: keep the selected row visible
    const target = row.offsetTop;
    cursorEl.style.height = `${row.offsetHeight}px`;
    cursorEl.style.opacity = '1';
    if (!sameKey || reduced) {
      cursorY = target;
      cursorV = 0;
      placeCursor(cursorEl, target);
    } else {
      placeCursor(cursorEl, cursorY);
      animateCursor(cursorEl, target);
    }
    emitChange();
  };

  function notify(): void {
    if (!state) return;
    current = { ...state.settings };
    opts.onSettings?.(state.settings, state.choices);
  }

  function send(k: MenuKey): MenuCommand {
    if (!state) return null;
    const res = menuKey(state, k);
    state = res.menu;
    render();
    notify();
    if (res.command) opts.onCommand(res.command, state.choices);
    return res.command;
  }

  const show = (next: MenuState, settings?: MenuSettings): void => {
    if (settings) current = { ...settings };
    state = { ...next, settings: { ...next.settings } };
    render();
  };

  // Keep the cursor on its row after a window resize or rotation.
  window.addEventListener('resize', () => {
    if (!state || !cursorEl) return;
    stopSpring();
    const row = root.querySelector<HTMLElement>('.menu-row.selected');
    if (!row) return;
    cursorEl.style.height = `${row.offsetHeight}px`;
    cursorY = row.offsetTop;
    cursorV = 0;
    placeCursor(cursorEl, cursorY);
  });

  return {
    get open() {
      return state !== null;
    },
    get screen() {
      return state ? state.screen : null;
    },
    get playStep() {
      return state?.playStep ?? null;
    },
    get choices() {
      return state ? state.choices : null;
    },
    get settings() {
      return state ? state.settings : current;
    },
    openHome(choices, settings = current) {
      show(newHomeMenu(choices, settings), settings);
    },
    openPlay(choices, settings = current, step: PlayStep = 'venue') {
      show(newPlayMenu(choices, settings, 'home', undefined, step), settings);
    },
    openOver(choices, title, settings = current) {
      show(newOverMenu(choices, title, settings), settings);
    },
    openPaused(choices, settings = current) {
      show(newPausedMenu(choices, settings), settings);
      notify();
    },
    openPause(choices, missing, names) {
      show({ ...newPauseMenu(choices, missing, names), settings: { ...current } });
    },
    close() {
      state = null;
      render();
    },
    back() {
      if (!state) return;
      const next = menuBack(state);
      if (next === state) return;
      state = next;
      render();
    },
    key: send,
  };
}

export type { MenuBack };
