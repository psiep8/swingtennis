// Renders one menu screen (Home, Gioca, Impostazioni, Come si gioca, Pausa, fine partita, attesa telefono).
// Pure view: the navigation manager owns the state and passes pointer/touch intentions through ScreenApi.
import { menuRows, type MenuState } from '../menu.ts';
import { chevron, el } from '../components/dom.ts';
import { renderControlsGrid } from './controls.ts';

export type ScreenApi = {
  /** Select (highlight) a row from a pointer/touch click on the row. */
  select(row: number): void;
  /** Change an option value with the arrow buttons (left = -1, right = +1). */
  arrow(row: number, dir: -1 | 1): void;
  /** Activate an action row (click on its label). */
  action(row: number): void;
};

export type RenderedScreen = { panel: HTMLElement };

const HELP: Record<MenuState['screen'], string> = {
  home: 'Frecce: scegli · Invio oppure OK sul telefono: conferma · Mouse o dito: tocca una voce',
  play: 'Su e giù: scegli · ← →: cambia valore · Invio: conferma · Esc: indietro',
  settings: 'Su e giù: scegli · ← →: cambia valore · Invio: conferma · Esc: indietro',
  controls: 'Esc oppure «Indietro»: torna',
  paused: 'Frecce + Invio (o joystick): scegli · Esc: riprendi',
  over: 'Frecce (o ← →): scegli · Invio oppure OK sul telefono: conferma',
  pause: 'Invio oppure OK sul telefono: continua con la tastiera',
};

export function renderMenuScreen(m: MenuState, api: ScreenApi, footer: HTMLElement): RenderedScreen {
  const panel = el('div', 'nav-panel');
  panel.dataset.screen = m.screen;
  const head = el('header', 'nav-head');
  head.append(el('h2', 'nav-title', m.title), el('p', 'nav-sub', m.subtitle));
  panel.append(head);
  if (m.screen === 'controls') panel.append(renderControlsGrid());

  const list = el('ul', 'menu-rows');
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', m.title);
  const cursor = el('li', 'menu-cursor');
  cursor.setAttribute('aria-hidden', 'true');
  list.append(cursor);

  menuRows(m).forEach((r, i) => {
    if (r.kind === 'header') {
      const li = el('li', 'menu-group', r.label);
      li.setAttribute('role', 'presentation');
      list.append(li);
      return;
    }
    const selected = i === m.row;
    const disabled = r.kind === 'option' && r.disabled;
    const li = el('li', `menu-row ${r.kind}${selected ? ' selected' : ''}${disabled ? ' disabled' : ''}`);
    li.dataset.row = String(i);
    li.setAttribute('role', 'option');
    li.setAttribute('aria-selected', selected ? 'true' : 'false');
    if (r.kind === 'option') {
      li.append(el('span', 'menu-label', r.label));
      const val = el('span', 'menu-value');
      const arrow = (dir: -1 | 1): HTMLButtonElement => {
        const b = el('button', 'menu-arrow') as HTMLButtonElement;
        b.type = 'button';
        b.disabled = disabled;
        b.setAttribute('aria-label', `${dir < 0 ? 'Diminuisci' : 'Aumenta'} ${r.label}`);
        b.append(chevron(dir < 0 ? 'left' : 'right'));
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          api.arrow(i, dir);
        });
        return b;
      };
      val.append(arrow(-1), el('b', '', r.value), arrow(1));
      li.append(val);
    } else {
      const primary = r.id === 'start' || r.id === 'resume' || r.id === 'rematch';
      const b = el('button', `menu-action${primary ? ' primary' : ''}`, r.label) as HTMLButtonElement;
      b.type = 'button';
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        api.action(i);
      });
      li.append(b);
    }
    li.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('button')) return; // arrows and actions handle their own clicks
      api.select(i);
    });
    list.append(li);
  });
  panel.append(list);

  const help = m.screen === 'pause' ? (m.canSkip ? HELP.pause : '') : HELP[m.screen];
  if (help) panel.append(el('p', 'menu-help', help));
  panel.append(footer);
  return { panel };
}
