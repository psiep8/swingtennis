// Renders one menu screen (Home, Gioca in steps, Impostazioni, Come si gioca, Pausa, fine partita, attesa telefono).
// Pure view: the navigation manager owns the state and passes pointer/touch intentions through ScreenApi.
import { menuRows, TIME_LABEL, TIME_ORDER, type MenuState, type PlayStep, type TimeOfDayChoice } from '../menu.ts';
import type { SurfaceName } from '../../sim/ball.ts';
import { VENUE_INFO, VENUE_ORDER, TIME_NOTE, angleFile, assetUrl, thumbFile } from '../venues.ts';
import { forecastText, type Forecast } from '../../sim/forecast.ts';
import { chevron, el } from '../components/dom.ts';
import { renderControlsGrid } from './controls.ts';

export type ScreenApi = {
  /** Select (highlight) a row from a pointer/touch click on the row. */
  select(row: number): void;
  /** Change an option value with the arrow buttons (left = -1, right = +1). */
  arrow(row: number, dir: -1 | 1): void;
  /** Set an option to an exact value from a card/chip click (venue, day, ...). */
  choose(row: number, value: string): void;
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

const PLAY_STEPS: [PlayStep, string][] = [['venue', 'Sede'], ['day', 'Giornata'], ['match', 'Partita']];

function playHelp(step: PlayStep): string {
  if (step === 'venue') return '← →: cambia sede · Invio: avanti · Esc: indietro';
  if (step === 'day') return '← →: cambia giornata · Invio: avanti · Esc: indietro';
  return HELP.play;
}

function withIndex<T extends HTMLElement>(node: T, i: number): T {
  node.style.setProperty('--row-i', String(i));
  return node;
}

type CardSpec = {
  kind: 'venue' | 'day';
  selected: boolean;
  index: number;
  data: ['surface' | 'time', string];
  file: string;
  body: HTMLElement;
  onPick: () => void;
};

/** Shared venue/day pick card: thumbnail, body, pressed state and stagger index. */
function choiceCard(spec: CardSpec): HTMLButtonElement {
  const card = el('button', `${spec.kind}-card${spec.selected ? ' selected' : ''}`) as HTMLButtonElement;
  card.type = 'button';
  card.dataset[spec.data[0]] = spec.data[1];
  card.setAttribute('aria-pressed', String(spec.selected));
  const thumb = el('span', `${spec.kind}-thumb`);
  thumb.style.backgroundImage = `url("${assetUrl(spec.file)}")`;
  thumb.setAttribute('aria-hidden', 'true');
  card.append(thumb, spec.body);
  card.addEventListener('click', (e) => {
    e.stopPropagation();
    spec.onPick();
  });
  return withIndex(card, spec.index);
}

function renderPlaySteps(step: PlayStep): HTMLElement {
  const list = el('ol', 'play-steps');
  list.setAttribute('aria-label', 'Passi di Gioca');
  const current = PLAY_STEPS.findIndex(([id]) => id === step);
  PLAY_STEPS.forEach(([, label], i) => {
    const li = el('li', `play-step${i === current ? ' on' : ''}${i < current ? ' done' : ''}`);
    if (i === current) li.setAttribute('aria-current', 'step');
    li.append(el('span', 'play-step-num', String(i + 1)), el('span', '', label));
    list.append(withIndex(li, i));
  });
  return list;
}

function renderVenueStep(m: MenuState, api: ScreenApi): HTMLElement {
  const c = m.choices;
  const wrap = el('div', 'step-body');
  const grid = el('div', 'venue-grid');
  VENUE_ORDER.forEach((s: SurfaceName, i) => {
    const info = VENUE_INFO[s];
    const selected = c.surface === s;
    const body = el('span', 'venue-card-body');
    body.append(el('span', 'venue-kicker', info.surface), el('strong', 'venue-name', info.name), el('span', 'venue-place', info.place));
    grid.append(choiceCard({
      kind: 'venue', selected, index: i, data: ['surface', s], file: angleFile(s, info.cardAngle), body,
      onPick: () => api.choose(0, s),
    }));
  });
  wrap.append(grid);
  const info = VENUE_INFO[c.surface];
  const caption = withIndex(el('div', 'venue-caption'), 4);
  const head = el('span', 'venue-caption-head');
  head.append(el('strong', '', info.name), el('span', 'venue-caption-meta', `${info.surface} · ${info.character}`));
  caption.append(head, el('p', 'venue-caption-desc', info.description));
  wrap.append(caption);
  return wrap;
}

function renderDayStep(m: MenuState, api: ScreenApi, forecast: Forecast | null): HTMLElement {
  const c = m.choices;
  const info = VENUE_INFO[c.surface];
  const wrap = el('div', 'step-body');
  const weather = withIndex(el('div', 'weather-line'), 0);
  weather.append(el('span', 'weather-dot'));
  if (forecast) {
    const ft = forecastText(forecast);
    const title = el('span', 'weather-title');
    title.append(el('strong', '', ft.title));
    if (!forecast.indoor) {
      const arrow = el('i', 'weather-arrow', '▲');
      arrow.setAttribute('aria-hidden', 'true');
      arrow.style.transform = `rotate(${ft.arrowDeg.toFixed(0)}deg)`;
      title.append(arrow);
    }
    weather.append(title, el('span', 'weather-meta', `${info.name} · ${ft.detail}`));
  } else {
    weather.append(el('strong', '', `${info.name} · ${info.surface}`), el('span', 'weather-meta', 'Previsione della prossima partita'));
  }
  wrap.append(weather);
  const grid = el('div', 'day-grid');
  TIME_ORDER.forEach((t: TimeOfDayChoice, i) => {
    const selected = c.timeOfDay === t;
    const body = el('span', 'day-card-body');
    body.append(el('strong', 'day-name', TIME_LABEL[t]), el('span', 'day-note', TIME_NOTE[t]));
    grid.append(choiceCard({
      kind: 'day', selected, index: i + 1, data: ['time', t], file: thumbFile(c.surface, t), body,
      onPick: () => api.choose(0, t),
    }));
  });
  wrap.append(grid);
  return wrap;
}

function renderMatchSummary(m: MenuState, forecast: Forecast | null): HTMLElement {
  const c = m.choices;
  const info = VENUE_INFO[c.surface];
  const summary = withIndex(el('div', 'match-summary'), 0);
  summary.append(
    el('span', 'summary-kicker', 'Sede e giornata'),
    el('strong', 'summary-value', `${info.name} · ${TIME_LABEL[c.timeOfDay]}`),
    el('span', 'summary-extra', `${info.surface} · ${info.place}`),
  );
  if (forecast) summary.append(el('span', 'summary-weather', forecastText(forecast).title));
  return summary;
}

export function renderMenuScreen(m: MenuState, api: ScreenApi, footer: HTMLElement, forecast: Forecast | null = null): RenderedScreen {
  const panel = el('div', 'nav-panel');
  panel.dataset.screen = m.screen;
  const head = el('header', 'nav-head');
  head.append(el('h2', 'nav-title', m.title), el('p', 'nav-sub', m.subtitle));
  const playStep: PlayStep | null = m.screen === 'play' ? (m.playStep ?? 'venue') : null;
  if (playStep) head.append(renderPlaySteps(playStep));
  panel.append(head);
  if (m.screen === 'controls') panel.append(renderControlsGrid());
  else if (m.screen === 'play' && playStep === 'venue') panel.append(renderVenueStep(m, api));
  else if (m.screen === 'play' && playStep === 'day') panel.append(renderDayStep(m, api, forecast));
  else if (m.screen === 'play' && playStep === 'match') panel.append(renderMatchSummary(m, forecast));

  const list = el('ul', 'menu-rows');
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', m.title);
  const cursor = el('li', 'menu-cursor');
  cursor.setAttribute('aria-hidden', 'true');
  list.append(cursor);

  menuRows(m).forEach((r, i) => {
    if (r.kind === 'header') {
      const li = withIndex(el('li', 'menu-group', r.label), i);
      li.setAttribute('role', 'presentation');
      list.append(li);
      return;
    }
    const selected = i === m.row;
    const disabled = r.kind === 'option' && r.disabled;
    const li = withIndex(el('li', `menu-row ${r.kind}${selected ? ' selected' : ''}${disabled ? ' disabled' : ''}`), i);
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

  const help = m.screen === 'pause'
    ? (m.canSkip ? HELP.pause : '')
    : playStep ? playHelp(playStep) : HELP[m.screen];
  if (help) panel.append(el('p', 'menu-help', help));
  panel.append(footer);
  return { panel };
}
