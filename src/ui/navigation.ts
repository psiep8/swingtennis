// Single navigation manager (G9 UI-5, UI-6, UI-8): owns the menu state, renders the active screen, slides the
// cursor with a damped spring and turns pointer, touch, keyboard, gamepad and phone keys into menu commands.
import {
  DEFAULT_SETTINGS,
  menuBack,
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
} from './menu.ts';
import type { MenuKey } from '../net/protocol.ts';
import { prefersReducedMotion, springCursor } from './components/cursor.ts';
import { renderMenuScreen, type ScreenApi } from './screens/menu.ts';

export type NavigationOptions = {
  root: HTMLElement;
  hud: HTMLElement | null;
  onCommand: (cmd: Exclude<MenuCommand, null>, choices: MenuChoices) => void;
  onSettings?: (settings: MenuSettings, choices: MenuChoices) => void;
  initialSettings?: MenuSettings;
  footer: () => HTMLElement;
};

export type Navigation = {
  readonly open: boolean;
  readonly screen: MenuScreen | null;
  readonly settings: MenuSettings;
  openHome(choices: MenuChoices, settings?: MenuSettings): void;
  openPlay(choices: MenuChoices, settings?: MenuSettings): void;
  openOver(choices: MenuChoices, title: string, settings?: MenuSettings): void;
  openPaused(choices: MenuChoices, settings?: MenuSettings): void;
  openPause(choices: MenuChoices, missing: readonly number[], names: readonly [string, string]): void;
  close(): void;
  /** Escape / Indietro on sub-screens: back to the parent screen. */
  back(): void;
  /** Apply a key to the open menu. Returns the command it triggered, if any. */
  key(k: MenuKey): MenuCommand;
};

export function createNavigation(opts: NavigationOptions): Navigation {
  const { root, hud } = opts;
  let state: MenuState | null = null;
  let current: MenuSettings = { ...(opts.initialSettings ?? DEFAULT_SETTINGS) };
  let renderedScreen: MenuScreen | null = null;
  let cursorEl: HTMLElement | null = null;
  let cursorY = 0;
  let cursorV = 0;
  let raf = 0;

  const springReduced = (): boolean => state?.settings.reducedMotion === true || prefersReducedMotion();

  const stopSpring = (): void => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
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

  const render = (): void => {
    const sameScreen = state !== null && renderedScreen === state.screen;
    stopSpring();
    root.replaceChildren();
    // While the menu covers the court, the HUD underneath cannot be used or read by a screen reader.
    hud?.toggleAttribute('inert', state !== null);
    hud?.classList.toggle('menu-open', state !== null);
    cursorEl = null;
    if (!state) {
      root.hidden = true;
      root.removeAttribute('data-screen');
      renderedScreen = null;
      cursorY = 0;
      cursorV = 0;
      return;
    }
    const m = state;
    root.hidden = false;
    root.dataset.screen = m.screen;
    if (!sameScreen) {
      cursorY = 0;
      cursorV = 0; // a new screen starts with the cursor already on its row (only the panel fades in)
    }
    renderedScreen = m.screen;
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
      action(row) {
        if (!state) return;
        state = menuSelect(state, row);
        send('ok');
      },
    };
    const { panel } = renderMenuScreen(m, api, opts.footer());
    if (!sameScreen) panel.classList.add('screen-in');
    root.append(panel);
    cursorEl = panel.querySelector<HTMLElement>('.menu-cursor');
    const row = panel.querySelector<HTMLElement>('.menu-row.selected');
    if (!cursorEl || !row) {
      if (cursorEl) cursorEl.style.opacity = '0';
      return;
    }
    row.scrollIntoView({ block: 'nearest' }); // long screens (Impostazioni, Come si gioca): keep the selected row visible
    const target = row.offsetTop;
    cursorEl.style.height = `${row.offsetHeight}px`;
    cursorEl.style.opacity = '1';
    if (!sameScreen || springReduced()) {
      cursorY = target;
      cursorV = 0;
      placeCursor(cursorEl, target);
    } else {
      animateCursor(cursorEl, target);
    }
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
    get settings() {
      return state ? state.settings : current;
    },
    openHome(choices, settings = current) {
      show(newHomeMenu(choices, settings), settings);
    },
    openPlay(choices, settings = current) {
      show(newPlayMenu(choices, settings), settings);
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
