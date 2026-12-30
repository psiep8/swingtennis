// Pure model of the TV menu: choices (players, difficulty, mode, surface, quality), rows, key navigation and the
// address used to reload the game on another court. No DOM: the screen part lives in menuView.ts.
import type { SurfaceName } from '../sim/ball.ts';
import { isDifficulty, type Difficulty } from '../sim/ai.ts';
import { isRealMode } from '../sim/impact.ts';
import { AI, type IndicatorsMode } from '../config.ts';
import { QUALITY_TIERS, isQuality, type QualityTier } from '../render/quality.ts';
import type { MenuKey } from '../net/protocol.ts';
import type { WindBallMode } from '../sim/wind.ts';

export type MenuQuality = 'auto' | QualityTier;
// 27/12: the giant "readable" ball (12 cm) and its menu row are gone; the game always plays with the real ball.
// M6: real = modalità Reale (velocità e spin pro, impatto racchetta); false = Arcade.
export type MenuChoices = { players: 1 | 2; difficulty: Difficulty; real: boolean; surface: SurfaceName; quality: MenuQuality };
export type MenuScreen = 'setup' | 'over' | 'pause' | 'paused' | 'settings' | 'controls';
export type MenuCommand = 'start' | 'training' | 'rematch' | 'to-setup' | 'keyboard' | 'character' | 'resume' | null;
export type MenuViewId = 'lontana' | 'media' | 'vicina' | 'pov' | 'tv';
export type MenuSettings = { volume: number; view: MenuViewId; indicators: IndicatorsMode; windBall: WindBallMode };
export type MenuBack = 'paused' | 'settings' | 'controls';

export type MenuRow =
  | { kind: 'option'; id: 'players' | 'difficulty' | 'mode' | 'surface' | 'quality' | 'volume' | 'view' | 'indicators' | 'windBall'; label: string; value: string; disabled: boolean }
  | { kind: 'action'; id: 'start' | 'training' | 'rematch' | 'to-setup' | 'keyboard' | 'character' | 'resume' | 'settings' | 'controls' | 'back' | 'abandon'; label: string };

export type MenuState = {
  screen: MenuScreen;
  choices: MenuChoices;
  settings: MenuSettings;
  row: number; // selected row (index into menuRows)
  title: string;
  subtitle: string;
  canSkip?: boolean; // pause screen only: slot 0 is missing, so "Continua con la tastiera" is offered
  from?: MenuBack; // sub-screen only: where Escape / "Indietro" goes back to
};

export const DEFAULT_SETTINGS: MenuSettings = { volume: 90, view: 'lontana', indicators: 'full', windBall: 'off' };
export const VIEW_ORDER: MenuViewId[] = ['lontana', 'media', 'vicina', 'pov', 'tv'];
const VIEW_LABEL: Record<MenuViewId, string> = { lontana: 'Lontana', media: 'Media', vicina: 'Vicina', pov: 'POV occhi', tv: 'Regia TV' };
// G2: in-field indicators setting — full (ring, arc, reticle, flash, trail, text), min (ring and text), none.
export const INDICATOR_ORDER: IndicatorsMode[] = ['full', 'min', 'none'];
export const INDICATOR_LABEL: Record<IndicatorsMode, string> = { full: 'Completi', min: 'Minimi', none: 'Nessuno' };
// V6: wind on the ball, off by default (no = identical trajectories to before).
export const WINDBALL_ORDER: WindBallMode[] = ['off', 'light', 'real'];
export const WINDBALL_LABEL: Record<WindBallMode, string> = { off: 'No', light: 'Leggero', real: 'Reale' };

/** Clamp a saved or cycled volume (0..100) and snap it to steps of 10 like the settings rows. */
export function clampVolume(v: number): number {
  return Math.max(0, Math.min(100, Math.round(v / 10) * 10));
}

/** Keyboard, gamepad and phone commands shown on the Comandi screen (arcade pause menu). */
export const CONTROL_GROUPS: { title: string; rows: [string, string][] }[] = [
  {
    title: 'Tastiera',
    rows: [
      ['Frecce', 'Muovi il giocatore e mira il colpo'],
      ['Spazio / J / K / L / I', 'Tieni premuto: corri con le frecce; vicino alla palla le frecce mirano; rilascia (tenuto: colpo sicuro, al massimo Buono)'],
      ['1-4 / C', 'Cambia vista'],
      ['0 / T', 'Regia TV automatica'],
      ['R', 'Replay slow motion'],
      ['Esc / P', 'Pausa e impostazioni'],
    ],
  },
  {
    title: 'Joystick',
    rows: [
      ['Levetta sinistra / D-pad', 'Muovi (analogico: mezza levetta = mezza velocità) e scegli nel menu'],
      ['Levetta destra', 'Mira il colpo (analogico)'],
      ['X / A / B / Y', 'Top, slice, flat, lob (tieni premuto)'],
      ['L1', 'Drop shot'],
      ['Grilletto destro', 'Scatto'],
      ['RB', 'Lancio del servizio'],
      ['Start / Select', 'Regia TV e viste'],
      ['Prima volta', 'Premi un tasto del joystick perché il PC lo veda'],
      ['Esc', 'Pausa; nel menu: Indietro'],
    ],
  },
  {
    title: 'Telefono',
    rows: [
      ['Muovi il telefono', 'Colpisci con il gesto giusto'],
      ['Pulsanti sullo schermo', 'Colpi, servizio e Menu TV'],
      ['Inquadra il QR', 'Ricollega un telefono caduto'],
    ],
  },
];

export const MENU_KEY_BY_CODE: Record<string, MenuKey> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  Enter: 'ok',
  NumpadEnter: 'ok',
};

const SURFACES: { id: SurfaceName; label: string }[] = [
  { id: 'hard', label: 'Cemento' },
  { id: 'clay', label: 'Terra' },
  { id: 'grass', label: 'Erba' },
  { id: 'indoor', label: 'Indoor' },
];
const DIFF_ORDER: Difficulty[] = ['easy', 'normal', 'hard'];
const DIFF_LABEL: Record<Difficulty, string> = { easy: 'Facile', normal: 'Normale', hard: 'Difficile' };
const QUALITY_ORDER: MenuQuality[] = ['auto', ...QUALITY_TIERS];
const QUALITY_LABEL: Record<MenuQuality, string> = { auto: 'Auto', bassa: 'Bassa', media: 'Media', alta: 'Alta', ultra: 'Ultra' };

/** Court from ?superficie= (aliases: terra/clay, erba/grass, indoor, outdoor/hard; anything else = hard). */
export function surfaceFromParam(raw: string): SurfaceName {
  const s = raw.toLowerCase();
  if (s === 'terra' || s === 'clay') return 'clay';
  if (s === 'erba' || s === 'grass') return 'grass';
  if (s === 'indoor') return 'indoor';
  return 'hard';
}

/** Quality from ?qualita= (bassa|media|alta; anything else = auto, picked from the frame time). */
export function qualityFromParam(raw: string): MenuQuality {
  const q = raw.toLowerCase();
  return isQuality(q) ? q : 'auto';
}

/** Initial choices from the address: ?giocatori=2&difficolta=easy|normal|hard&modalita=reale&superficie=...&qualita=... */
export function choicesFromQuery(search: string): MenuChoices {
  const q = new URLSearchParams(search);
  const d = q.get('difficolta') ?? '';
  return {
    players: q.get('giocatori') === '2' ? 2 : 1,
    difficulty: isDifficulty(d) ? d : AI.defaultDifficulty,
    real: isRealMode(q.get('modalita')),
    surface: surfaceFromParam(q.get('superficie') ?? ''),
    quality: qualityFromParam(q.get('qualita') ?? ''),
  };
}

/**
 * Address to reload the game with these choices (`?avvio=1` skips the menu at load).
 * Unrelated parameters (?nomi=, ?stadio=0, ?vista=, ...) are kept; default values are left out.
 */
export function menuUrl(c: MenuChoices, search: string): string {
  const q = new URLSearchParams(search);
  q.set('avvio', '1');
  if (c.players === 2) q.set('giocatori', '2');
  else q.delete('giocatori');
  if (c.difficulty !== AI.defaultDifficulty) q.set('difficolta', c.difficulty);
  else q.delete('difficolta');
  if (c.real) q.set('modalita', 'reale');
  else q.delete('modalita');
  if (c.surface !== 'hard') q.set('superficie', c.surface);
  else q.delete('superficie');
  if (c.quality !== 'auto') q.set('qualita', c.quality);
  else q.delete('qualita');
  q.delete('pallareale'); // old giant-ball option (removed 27/12): never carried into the next address
  return `?${q.toString()}`;
}

const cycle = <T>(order: readonly T[], cur: T, dir: 1 | -1): T => {
  const i = Math.max(0, order.indexOf(cur));
  return order[(i + dir + order.length) % order.length]!;
};

export function menuRows(m: MenuState): MenuRow[] {
  if (m.screen === 'pause') {
    return m.canSkip ? [{ kind: 'action', id: 'keyboard', label: 'Continua con la tastiera' }] : [];
  }
  if (m.screen === 'over') {
    return [
      { kind: 'action', id: 'rematch', label: 'Rigioca' },
      { kind: 'action', id: 'to-setup', label: 'Cambia impostazioni' },
    ];
  }
  if (m.screen === 'paused') {
    return [
      { kind: 'action', id: 'resume', label: 'Riprendi' },
      { kind: 'action', id: 'settings', label: 'Impostazioni' },
      { kind: 'action', id: 'controls', label: 'Comandi' },
      { kind: 'action', id: 'abandon', label: 'Esci dalla partita' },
    ];
  }
  if (m.screen === 'settings') {
    const s = m.settings;
    return [
      { kind: 'option', id: 'volume', label: 'Volume', value: `${s.volume}%`, disabled: false },
      { kind: 'option', id: 'view', label: 'Vista', value: VIEW_LABEL[s.view], disabled: false },
      { kind: 'option', id: 'indicators', label: 'Indicatori', value: INDICATOR_LABEL[s.indicators], disabled: false },
      { kind: 'option', id: 'windBall', label: 'Vento sulla palla', value: WINDBALL_LABEL[s.windBall], disabled: false },
      { kind: 'option', id: 'quality', label: 'Qualità', value: QUALITY_LABEL[m.choices.quality], disabled: false },
      { kind: 'action', id: 'controls', label: 'Comandi' },
      { kind: 'action', id: 'back', label: 'Indietro' },
    ];
  }
  if (m.screen === 'controls') {
    return [{ kind: 'action', id: 'back', label: 'Indietro' }];
  }
  const c = m.choices;
  const two = c.players === 2;
  return [
    { kind: 'option', id: 'players', label: 'Giocatori', value: two ? '2 giocatori' : '1 giocatore', disabled: false },
    { kind: 'option', id: 'difficulty', label: 'Difficoltà', value: two ? 'Non serve' : DIFF_LABEL[c.difficulty], disabled: two },
    { kind: 'option', id: 'mode', label: 'Modalità', value: c.real ? 'Reale' : 'Arcade', disabled: false },
    { kind: 'option', id: 'surface', label: 'Superficie', value: SURFACES.find((s) => s.id === c.surface)!.label, disabled: false },
    { kind: 'option', id: 'quality', label: 'Qualità', value: QUALITY_LABEL[c.quality], disabled: false },
    { kind: 'action', id: 'character', label: 'Personaggio' }, // F10: opens the character creator
    { kind: 'action', id: 'training', label: 'Allenamento guidato · 1 minuto' }, // G6: one-minute guided drills
    { kind: 'action', id: 'start', label: 'Inizia a giocare' },
  ];
}

export function newSetupMenu(choices: MenuChoices, settings: MenuSettings = DEFAULT_SETTINGS): MenuState {
  return {
    screen: 'setup',
    choices: { ...choices },
    settings: { ...settings },
    row: 0,
    title: 'Tennis Phone',
    subtitle: 'Scegli come giocare e premi «Inizia a giocare».',
  };
}

export function newOverMenu(choices: MenuChoices, title: string, settings: MenuSettings = DEFAULT_SETTINGS): MenuState {
  return { screen: 'over', choices: { ...choices }, settings: { ...settings }, row: 0, title, subtitle: 'Vuoi giocare ancora?' };
}

/** Manual pause (Esc / P): arcade game pad with resume, settings, controls and quit to the setup menu. */
export function newPausedMenu(choices: MenuChoices, settings: MenuSettings = DEFAULT_SETTINGS): MenuState {
  return {
    screen: 'paused',
    choices: { ...choices },
    settings: { ...settings },
    row: 0,
    title: 'Pausa',
    subtitle: 'Partita ferma. Scegli una voce o premi Esc per riprendere.',
  };
}

export function newSettingsMenu(choices: MenuChoices, settings: MenuSettings = DEFAULT_SETTINGS, from: MenuBack = 'paused'): MenuState {
  return {
    screen: 'settings',
    choices: { ...choices },
    settings: { ...settings },
    row: 0,
    title: 'Impostazioni',
    subtitle: 'Volume, vista, indicatori, vento sulla palla e qualità si applicano subito.',
    from,
  };
}

export function newControlsMenu(choices: MenuChoices, settings: MenuSettings = DEFAULT_SETTINGS, from: MenuBack = 'paused'): MenuState {
  return {
    screen: 'controls',
    choices: { ...choices },
    settings: { ...settings },
    row: 0,
    title: 'Comandi',
    subtitle: 'Tastiera, joystick e telefono.',
    from,
  };
}

/** Escape / Indietro on a sub-screen: controls and settings go back to where they were opened. */
export function menuBack(m: MenuState): MenuState {
  if (m.screen === 'controls') return m.from === 'settings' ? newSettingsMenu(m.choices, m.settings) : newPausedMenu(m.choices, m.settings);
  if (m.screen === 'settings') return newPausedMenu(m.choices, m.settings);
  return m;
}

/**
 * Automatic pause while a phone the match needs is missing. `missing` lists the empty slots (0 = Posto 1, 1 = Posto 2);
 * `names` are the two scoreboard names. "Continua con la tastiera" is offered only when slot 0 is the missing phone.
 */
export function newPauseMenu(choices: MenuChoices, missing: readonly number[], names: readonly [string, string]): MenuState {
  const two = choices.players === 2;
  const canSkip = missing.length === 1 && missing[0] === 0; // player 1 can play on the keyboard
  const again = 'Inquadra di nuovo lo stesso QR con quel telefono: la partita riprende da sola.';
  let subtitle: string;
  if (missing.length === 2) {
    subtitle = 'Servono due telefoni: inquadra il QR con entrambi (Posto 1 e Posto 2). La partita riprende da sola quando sono collegati.';
  } else if (missing[0] === 1) {
    subtitle = `Manca il telefono del Posto 2 (${names[1]}): il giocatore 2 non ha la tastiera. ${again}`;
  } else if (two) {
    subtitle = `Manca il telefono del Posto 1 (${names[0]}). ${again} Oppure premi Invio (o OK sul telefono del Posto 2) per continuare con la tastiera.`;
  } else {
    subtitle = `Il telefono si è scollegato. ${again} Oppure premi Invio (o OK sul telefono) per continuare con la tastiera.`;
  }
  return { screen: 'pause', choices: { ...choices }, settings: { ...DEFAULT_SETTINGS }, row: 0, title: 'Partita in pausa', subtitle, canSkip };
}

/** Select a row with the mouse. */
export function menuSelect(m: MenuState, row: number): MenuState {
  const n = menuRows(m).length;
  return { ...m, row: Math.max(0, Math.min(n - 1, row)) };
}

/**
 * Apply one key to the menu. Returns the new menu state and, when the key activates an action, the command:
 * 'start' (setup: begin the match), 'rematch' (over: play again), 'to-setup' (over: back to the choices).
 */
export function menuKey(m: MenuState, key: MenuKey): { menu: MenuState; command: MenuCommand } {
  if (m.screen === 'pause') {
    // One possible action ("Continua con la tastiera"); without it the screen just waits for the phone.
    const command: MenuCommand = key === 'ok' && m.canSkip ? 'keyboard' : null;
    return { menu: { ...m, choices: { ...m.choices }, settings: { ...m.settings }, row: 0 }, command };
  }
  const rows = menuRows(m);
  let row = m.row;
  let screen = m.screen;
  let from = m.from;
  const choices = { ...m.choices };
  const settings = { ...m.settings };
  let command: MenuCommand = null;
  if (rows.length === 0) return { menu: m, command };
  if (key === 'up') row = (row - 1 + rows.length) % rows.length;
  else if (key === 'down') row = (row + 1) % rows.length;

  if (m.screen === 'over') {
    // Two actions: left/right move between them too, OK activates the selected one.
    if (key === 'left' || key === 'right') row = (row + 1) % rows.length;
    if (key === 'ok') {
      const r = rows[row]!;
      if (r.kind === 'action') command = r.id === 'rematch' ? 'rematch' : 'to-setup';
    }
    return { menu: { ...m, choices, row }, command };
  }

  const cur = rows[row]!;
  if (cur.kind === 'action') {
    if (key === 'ok' || key === 'right') {
      if (cur.id === 'character') command = 'character';
      else if (cur.id === 'training') command = 'training';
      else if (cur.id === 'start') command = 'start';
      else if (cur.id === 'resume') command = 'resume';
      else if (cur.id === 'abandon') command = 'to-setup';
      else if (cur.id === 'settings') {
        screen = 'settings';
        row = 0;
      } else if (cur.id === 'controls') {
        from = m.screen === 'settings' ? 'settings' : 'paused';
        screen = 'controls';
        row = 0;
      } else if (cur.id === 'back') {
        return { menu: menuBack(m), command: null };
      }
    }
  } else if (cur.disabled) {
    // e.g. difficulty in a two-player match: nothing to change.
  } else if (key === 'left' || key === 'right') {
    const dir = key === 'left' ? -1 : 1;
    if (cur.id === 'players') choices.players = choices.players === 1 ? 2 : 1;
    else if (cur.id === 'difficulty') choices.difficulty = cycle(DIFF_ORDER, choices.difficulty, dir);
    else if (cur.id === 'mode') choices.real = !choices.real; // two values: left or right both switch
    else if (cur.id === 'surface') choices.surface = cycle(SURFACES.map((s) => s.id), choices.surface, dir);
    else if (cur.id === 'quality') choices.quality = cycle(QUALITY_ORDER, choices.quality, dir);
    else if (cur.id === 'volume') settings.volume = clampVolume(settings.volume + dir * 10);
    else if (cur.id === 'view') settings.view = cycle(VIEW_ORDER, settings.view, dir);
    else if (cur.id === 'indicators') settings.indicators = cycle(INDICATOR_ORDER, settings.indicators, dir);
    else if (cur.id === 'windBall') settings.windBall = cycle(WINDBALL_ORDER, settings.windBall, dir);
  } else if (key === 'ok') {
    row = (row + 1) % rows.length; // OK on a choice confirms it and moves to the next row
  }
  return { menu: { ...m, screen, from, choices, settings, row }, command };
}
