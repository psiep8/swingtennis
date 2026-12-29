// TV menu on screen (arcade cabinet style, NES.css): setup before the match, the manual pause with settings and
// controls, the phone wait screen and the end-of-match screen ("Ha vinto ...").
// Big rows readable from the sofa; keys come from the PC keyboard, the phone's "Menu TV" pad, the joystick or the mouse.
import {
  CONTROL_GROUPS,
  DEFAULT_SETTINGS,
  menuBack,
  menuKey,
  menuRows,
  menuSelect,
  newOverMenu,
  newPauseMenu,
  newPausedMenu,
  newSetupMenu,
  type MenuChoices,
  type MenuCommand,
  type MenuScreen,
  type MenuSettings,
  type MenuState,
} from './menu.ts';
import type { MenuKey } from '../net/protocol.ts';
import { APP_VERSION } from '../version.ts';

export type MenuView = {
  readonly open: boolean;
  readonly screen: MenuScreen | null; // null when closed
  readonly settings: MenuSettings;
  openSetup(choices: MenuChoices, settings?: MenuSettings): void;
  openOver(choices: MenuChoices, title: string, settings?: MenuSettings): void;
  openPause(choices: MenuChoices, missing: readonly number[], names: readonly [string, string]): void;
  openPaused(choices: MenuChoices, settings?: MenuSettings): void;
  close(): void;
  /** Escape / Indietro on the settings or controls sub-screens. */
  back(): void;
  /** Apply a key to the open menu. Returns the command it triggered, if any. */
  key(k: MenuKey): MenuCommand;
};

const el = (tag: string, cls: string, text?: string): HTMLElement => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Chevron icon pointing left or right, drawn as SVG in the same stroke as the phone's Menu TV pad. */
function chevron(dir: 'left' | 'right'): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', dir === 'left' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7');
  svg.append(path);
  return svg;
}

const HELP: Partial<Record<MenuScreen, string>> = {
  over: 'Frecce (o ← →): scegli · Invio oppure OK sul telefono: conferma',
  paused: 'Frecce + Invio (o joystick): scegli · Esc: riprendi',
  settings: 'Frecce ← →: cambia · Esc: indietro',
  controls: 'Esc o Invio su «Indietro»: torna alla pausa',
  setup: 'Frecce su e giù: scegli · ← →: cambia · Invio oppure OK sul telefono: conferma',
};

export function createMenuView(
  onCommand: (cmd: Exclude<MenuCommand, null>, choices: MenuChoices) => void,
  onSettings?: (settings: MenuSettings, choices: MenuChoices) => void,
  initialSettings: MenuSettings = DEFAULT_SETTINGS,
): MenuView {
  const root = document.querySelector<HTMLElement>('#menu');
  if (!root) throw new Error('#menu not found');
  const hud = document.querySelector<HTMLElement>('#hud');
  let state: MenuState | null = null;
  let current: MenuSettings = { ...initialSettings };

  const render = (): void => {
    root.replaceChildren();
    // While the menu covers the court, the HUD underneath cannot be used or read by a screen reader.
    hud?.toggleAttribute('inert', state !== null);
    hud?.classList.toggle('menu-open', state !== null);
    if (!state) {
      root.hidden = true;
      return;
    }
    const m = state;
    root.hidden = false;
    const card = el('div', `menu-card nes-container is-rounded${m.screen === 'controls' ? ' wide' : ''}`);
    const head = el('div', 'menu-head');
    head.append(el('h2', 'menu-title', m.title), el('p', 'menu-sub', m.subtitle));
    card.append(head);
    if (m.screen === 'controls') {
      const grid = el('div', 'ctrl-grid');
      for (const g of CONTROL_GROUPS) {
        const box = el('section', 'ctrl-group');
        box.append(el('h3', 'ctrl-title', g.title));
        const list = el('dl', 'ctrl-list');
        for (const [k, v] of g.rows) {
          list.append(el('dt', '', k), el('dd', '', v));
        }
        box.append(list);
        grid.append(box);
      }
      card.append(grid);
    }
    const list = el('ul', `menu-rows${m.screen === 'controls' ? ' single' : ''}`);
    menuRows(m).forEach((r, i) => {
      const disabled = r.kind === 'option' && r.disabled;
      const li = el('li', `menu-row ${r.kind}${i === m.row ? ' selected' : ''}${disabled ? ' disabled' : ''}`);
      if (r.kind === 'option') {
        li.append(el('span', 'menu-label', r.label));
        const val = el('span', 'menu-value');
        const arrow = (dir: 'left' | 'right'): HTMLButtonElement => {
          const b = el('button', 'menu-arrow nes-btn') as HTMLButtonElement;
          b.type = 'button';
          b.disabled = disabled;
          b.setAttribute('aria-label', `${dir === 'left' ? 'Diminuisci' : 'Aumenta'} ${r.label}`);
          b.append(chevron(dir));
          b.addEventListener('click', () => {
            state = menuSelect(m, i);
            send(dir);
          });
          return b;
        };
        val.append(arrow('left'), el('b', '', r.value), arrow('right'));
        li.append(val);
      } else {
        const b = el('button', `menu-action${r.id === 'resume' || r.id === 'start' ? ' primary' : ''}`, r.label) as HTMLButtonElement;
        b.type = 'button';
        b.addEventListener('click', () => {
          state = menuSelect(m, i);
          send('ok');
        });
        li.append(b);
      }
      li.addEventListener('click', (e) => {
        if ((e.target as HTMLElement).closest('button')) return; // arrows and actions handle their own clicks
        state = menuSelect(m, i);
        render();
      });
      list.append(li);
    });
    card.append(list);
    const help = m.screen === 'pause'
      ? (m.canSkip ? 'Invio oppure OK sul telefono: continua con la tastiera' : '')
      : HELP[m.screen] ?? '';
    if (help) card.append(el('p', 'menu-help', help));
    card.append(el('p', 'menu-foot', `Tennis Phone · v${APP_VERSION}`));
    root.append(card);
  };

  function notify(): void {
    if (!state) return;
    current = { ...state.settings };
    if (onSettings) onSettings(state.settings, state.choices);
  }

  function send(k: MenuKey): MenuCommand {
    if (!state) return null;
    const res = menuKey(state, k);
    state = res.menu;
    render();
    notify();
    if (res.command) onCommand(res.command, state.choices);
    return res.command;
  }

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
    openSetup(choices, settings = current) {
      state = newSetupMenu(choices, settings);
      render();
    },
    openOver(choices, title, settings = current) {
      state = newOverMenu(choices, title, settings);
      render();
    },
    openPause(choices, missing, names) {
      state = newPauseMenu(choices, missing, names);
      state = { ...state, settings: { ...current } };
      render();
    },
    openPaused(choices, settings = current) {
      current = { ...settings };
      state = newPausedMenu(choices, settings);
      render();
      notify();
    },
    close() {
      state = null;
      render();
    },
    back() {
      if (!state || (state.screen !== 'controls' && state.screen !== 'settings')) return;
      state = menuBack(state);
      render();
    },
    key: send,
  };
}
