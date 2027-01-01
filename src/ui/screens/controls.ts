// "Come si gioca" controls table (G9 UI-1, UI-3): keyboard, gamepad and phone in three blocks.
import { CONTROL_GROUPS } from '../menu.ts';
import { el } from '../components/dom.ts';

export function renderControlsGrid(): HTMLElement {
  const grid = el('div', 'ctrl-grid');
  for (const g of CONTROL_GROUPS) {
    const box = el('section', 'ctrl-group');
    box.append(el('h3', 'ctrl-title', g.title));
    const list = el('dl', 'ctrl-list');
    for (const [k, v] of g.rows) list.append(el('dt', '', k), el('dd', '', v));
    box.append(list);
    grid.append(box);
  }
  return grid;
}
