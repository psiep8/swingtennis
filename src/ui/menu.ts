// Pure model of the TV menu (G9 UI-1..UI-3): Home, Gioca, Impostazioni, Come si gioca, Pausa, fine partita and
// the phone-wait pause. No DOM: the screens live in src/ui/screens, the single navigation manager in navigation.ts.
import type { SurfaceName } from '../sim/ball.ts';
import type { MoveHelp } from '../sim/matchTypes.ts';
import { isDifficulty, type Difficulty } from '../sim/ai.ts';
import { isRealMode } from '../sim/impact.ts';
import { AI, type IndicatorsMode } from '../config.ts';
import { QUALITY_TIERS, isQuality, type QualityTier } from '../render/quality.ts';
import type { MenuKey } from '../net/protocol.ts';
import type { WindBallMode } from '../sim/wind.ts';
import { VENUE_INFO, VENUE_ORDER } from './venues.ts';

export type MenuQuality = 'auto' | QualityTier;
// 27/12: the giant "readable" ball (12 cm) and its menu row are gone; the game always plays with the real ball.
// M6: real = modalità Reale (velocità e spin pro, impatto racchetta); false = Arcade.
export type OpponentId = 'donna' | 'uomo';
export type TimeOfDayChoice = 'giorno' | 'tramonto' | 'notte';
export type MatchFormat = '1set' | '3set';

export type MenuChoices = {
  players: 1 | 2;
  difficulty: Difficulty;
  real: boolean;
  surface: SurfaceName;
  quality: MenuQuality;
  opponent: OpponentId; // UI-2: avversario (atleta donna o uomo)
  timeOfDay: TimeOfDayChoice; // UI-2: momento della giornata scelto in Gioca (giorno, tramonto, notte)
  format: MatchFormat; // UI-2: formato della partita
};

export const DEFAULT_CHOICES: MenuChoices = {
  players: 1,
  difficulty: AI.defaultDifficulty,
  real: false,
  surface: 'hard',
  quality: 'auto',
  opponent: 'donna',
  timeOfDay: 'giorno',
  format: '3set',
};

export type MenuScreen = 'home' | 'play' | 'settings' | 'controls' | 'pause' | 'paused' | 'over';
// Gioca in steps by priority (UI-2): 1 venue, 2 time of day and weather, 3 match settings.
export type PlayStep = 'venue' | 'day' | 'match';
export type MenuCommand = 'start' | 'rematch' | 'new-match' | 'quit' | 'character' | 'resume' | 'keyboard' | null;
export type MenuViewId = 'lontana' | 'media' | 'vicina' | 'pov' | 'tv';
export type MenuSettings = {
  volume: number;
  view: MenuViewId;
  indicators: IndicatorsMode;
  windBall: WindBallMode;
  replay: boolean; // UI-3: replay automatico dopo i punti
  reducedMotion: boolean; // UI-3/UI-6: riduci movimento
  moveHelp: MoveHelp; // GIO-1: aiuto movimento (Pieno predefinito)
};
export type MenuBack = 'home' | 'play' | 'settings' | 'paused' | 'over';

export type MenuOptionId =
  | 'players' | 'difficulty' | 'mode' | 'surface' | 'quality'
  | 'volume' | 'view' | 'indicators' | 'windBall' | 'moveHelp'
  | 'opponent' | 'timeOfDay' | 'format' | 'replay' | 'reducedMotion';
export type MenuActionId =
  | 'play' | 'character' | 'settings' | 'controls' | 'start' | 'rematch' | 'to-play' | 'new-match'
  | 'quit' | 'resume' | 'back' | 'keyboard' | 'controlsTable' | 'next';

export type MenuRow =
  | { kind: 'header'; label: string }
  | { kind: 'option'; id: MenuOptionId; label: string; value: string; disabled: boolean }
  | { kind: 'action'; id: MenuActionId; label: string };

export type MenuState = {
  screen: MenuScreen;
  playStep?: PlayStep; // Gioca only: venue → day → match
  choices: MenuChoices;
  settings: MenuSettings;
  row: number; // selected row (index into menuRows; always a selectable row — never a header)
  title: string;
  subtitle: string;
  canSkip?: boolean; // phone-wait screen only: slot 0 is missing, so "Continua con la tastiera" is offered
  from?: MenuBack; // where Escape / "Indietro" goes back to
  settingsFrom?: MenuBack; // controls opened from settings: where settings came from
  overTitle?: string; // over screen title kept when going to play and back
};

export const DEFAULT_SETTINGS: MenuSettings = { volume: 90, view: 'lontana', indicators: 'full', windBall: 'off', replay: true, reducedMotion: false, moveHelp: 'full' };
export const MOVE_HELP_ORDER: MoveHelp[] = ['full', 'partial', 'manual'];
export const MOVE_HELP_LABEL: Record<MoveHelp, string> = { full: 'Pieno', partial: 'Parziale', manual: 'Manuale' };
export const VIEW_ORDER: MenuViewId[] = ['lontana', 'media', 'vicina', 'pov', 'tv'];
const VIEW_LABEL: Record<MenuViewId, string> = { lontana: 'Lontana', media: 'Media', vicina: 'Vicina', pov: 'POV occhi', tv: 'Regia TV' };
// G2: in-field indicators setting — full (ring, arc, reticle, flash, trail, text), min (ring and text), none.
export const INDICATOR_ORDER: IndicatorsMode[] = ['full', 'min', 'none'];
export const INDICATOR_LABEL: Record<IndicatorsMode, string> = { full: 'Completi', min: 'Minimi', none: 'Nessuno' };
// V6: wind on the ball, off by default (no = identical trajectories to before).
export const WINDBALL_ORDER: WindBallMode[] = ['off', 'light', 'real'];
export const WINDBALL_LABEL: Record<WindBallMode, string> = { off: 'No', light: 'Leggero', real: 'Reale' };
export const OPPONENT_ORDER: OpponentId[] = ['donna', 'uomo'];
export const OPPONENT_LABEL: Record<OpponentId, string> = { donna: 'Atleta donna', uomo: 'Atleta uomo' };
export const TIME_ORDER: TimeOfDayChoice[] = ['giorno', 'tramonto', 'notte'];
export const TIME_LABEL: Record<TimeOfDayChoice, string> = { giorno: 'Giorno', tramonto: 'Tramonto', notte: 'Notte' };
export const FORMAT_ORDER: MatchFormat[] = ['3set', '1set'];
export const FORMAT_LABEL: Record<MatchFormat, string> = { '3set': 'Al meglio dei 3 set', '1set': 'Set singolo' };
export const SURFACE_ORDER: SurfaceName[] = [...VENUE_ORDER];

/** True on the Gioca steps where the live 3D scene replaces the TV clips (Giornata and Partita). */
export function isLivePlayPreview(screen: MenuScreen | null, step?: PlayStep | null): boolean {
  return screen === 'play' && (step === 'day' || step === 'match');
}
const DIFF_ORDER: Difficulty[] = ['easy', 'normal', 'hard'];
const DIFF_LABEL: Record<Difficulty, string> = { easy: 'Facile', normal: 'Normale', hard: 'Difficile' };
const QUALITY_ORDER: MenuQuality[] = ['auto', ...QUALITY_TIERS];
const QUALITY_LABEL: Record<MenuQuality, string> = { auto: 'Auto', bassa: 'Bassa', media: 'Media', alta: 'Alta', ultra: 'Ultra' };
const YES_NO = (v: boolean): string => (v ? 'Sì' : 'No');

/** Clamp a saved or cycled volume (0..100) and snap it to steps of 10 like the settings rows. */
export function clampVolume(v: number): number {
  return Math.max(0, Math.min(100, Math.round(v / 10) * 10));
}

/** Keyboard, gamepad and phone commands shown on the Come si gioca screen. */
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

/** Court from ?superficie= (aliases: terra/clay, erba/grass, indoor, outdoor/hard; anything else = hard). */
export function surfaceFromParam(raw: string): SurfaceName {
  const s = raw.toLowerCase();
  if (s === 'terra' || s === 'clay') return 'clay';
  if (s === 'erba' || s === 'grass') return 'grass';
  if (s === 'indoor') return 'indoor';
  return 'hard';
}

/** Quality from ?qualita= (bassa|media|alta|ultra; anything else = auto, picked from the frame time). */
export function qualityFromParam(raw: string): MenuQuality {
  const q = raw.toLowerCase();
  return isQuality(q) ? q : 'auto';
}

/** Accept anything (old saves, partial literals in tests) and return valid choices with defaults for missing fields. */
export function sanitizeChoices(raw: unknown): MenuChoices {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof MenuChoices, unknown>>;
  const surface: SurfaceName = r.surface === 'clay' || r.surface === 'grass' || r.surface === 'indoor' || r.surface === 'hard' ? r.surface : 'hard';
  const quality = typeof r.quality === 'string' && (r.quality === 'auto' || isQuality(r.quality)) ? (r.quality as MenuQuality) : 'auto';
  return {
    players: r.players === 2 ? 2 : 1,
    difficulty: typeof r.difficulty === 'string' && isDifficulty(r.difficulty) ? r.difficulty : AI.defaultDifficulty,
    real: r.real === true,
    surface,
    quality,
    opponent: r.opponent === 'uomo' ? 'uomo' : 'donna',
    timeOfDay: r.timeOfDay === 'tramonto' || r.timeOfDay === 'notte' ? r.timeOfDay : 'giorno', // old 'auto' saves become 'giorno'
    format: r.format === '1set' ? '1set' : '3set',
  };
}

/** Compact text for localStorage when a save must be validated; null when the text is not a choices JSON object. */
export function decodeChoices(text: string | null): MenuChoices | null {
  if (!text) return null;
  try {
    const raw = JSON.parse(text) as unknown;
    return raw && typeof raw === 'object' ? sanitizeChoices(raw) : null;
  } catch {
    return null;
  }
}

/**
 * Choices from the address and the saved Gioca choices (UI-2 «ricorda le scelte»).
 * URL parameters present in the address win; missing ones come from `saved` (or the defaults).
 * ?giocatori=2, ?difficolta=..., ?modalita=reale, ?superficie=..., ?qualita=..., ?avversario=uomo|donna,
 * ?ora=giorno|tramonto|notte, ?set=1|formato=1set.
 */
export function choicesFromQuery(search: string, saved?: unknown): MenuChoices {
  const out = sanitizeChoices(saved);
  const q = new URLSearchParams(search);
  if (q.has('giocatori')) out.players = q.get('giocatori') === '2' ? 2 : 1;
  if (q.has('difficolta')) {
    const d = q.get('difficolta') ?? '';
    out.difficulty = isDifficulty(d) ? d : AI.defaultDifficulty;
  }
  if (q.has('modalita')) out.real = isRealMode(q.get('modalita'));
  if (q.has('superficie')) out.surface = surfaceFromParam(q.get('superficie') ?? '');
  if (q.has('qualita')) out.quality = qualityFromParam(q.get('qualita') ?? '');
  if (q.has('avversario')) out.opponent = (q.get('avversario') ?? '').toLowerCase() === 'uomo' ? 'uomo' : 'donna';
  if (q.has('ora')) {
    const t = (q.get('ora') ?? '').toLowerCase();
    out.timeOfDay = t === 'tramonto' || t === 'notte' ? t : 'giorno';
  }
  if (q.has('formato')) {
    const f = (q.get('formato') ?? '').toLowerCase();
    out.format = f === '1' || f === '1set' || f === 'singolo' ? '1set' : '3set';
  }
  if (q.has('set')) out.format = q.get('set') === '1' ? '1set' : '3set';
  return out;
}

/**
 * Address to reload the game with these choices (`?avvio=1` skips the menu at load).
 * Unrelated parameters (?nomi=, ?stadio=0, ?vista=, ...) are kept; default values are left out.
 */
export type MenuUrlOptions = { seed?: number; previewDay?: boolean };

export function menuUrl(c: MenuChoices, search: string, opts: MenuUrlOptions = {}): string {
  const ch = sanitizeChoices(c);
  const q = new URLSearchParams(search);
  q.set('avvio', '1');
  if (ch.players === 2) q.set('giocatori', '2');
  else q.delete('giocatori');
  if (ch.difficulty !== AI.defaultDifficulty) q.set('difficolta', ch.difficulty);
  else q.delete('difficolta');
  if (ch.real) q.set('modalita', 'reale');
  else q.delete('modalita');
  if (ch.surface !== 'hard') q.set('superficie', ch.surface);
  else q.delete('superficie');
  if (ch.quality !== 'auto') q.set('qualita', ch.quality);
  else q.delete('qualita');
  if (ch.opponent === 'uomo') q.set('avversario', 'uomo');
  else q.delete('avversario');
  if (ch.timeOfDay !== 'giorno') q.set('ora', ch.timeOfDay);
  else q.delete('ora');
  if (ch.format === '1set') q.set('set', '1');
  else q.delete('set');
  q.delete('formato');
  q.delete('pallareale'); // old giant-ball option (removed 27/12): never carried into the next address
  q.delete('gioca'); // internal step marker: never carried into the next address
  q.delete('previsione'); // internal forecast seed: only set here when crossing a reload
  if (opts.seed !== undefined) q.set('previsione', String(opts.seed >>> 0));
  if (opts.previewDay) {
    q.delete('avvio');
    q.set('gioca', 'giornata');
  }
  return `?${q.toString()}`;
}

const cycle = <T>(order: readonly T[], cur: T, dir: 1 | -1): T => {
  const i = Math.max(0, order.indexOf(cur));
  return order[(i + dir + order.length) % order.length]!;
};

const firstSelectable = (rows: readonly MenuRow[]): number => {
  const i = rows.findIndex((r) => r.kind !== 'header');
  return i < 0 ? 0 : i;
};

const stepSelectable = (rows: readonly MenuRow[], from: number, dir: 1 | -1): number => {
  const n = rows.length;
  if (n === 0) return 0;
  let i = from;
  for (let k = 0; k < n; k++) {
    i = (i + dir + n) % n;
    if (rows[i]!.kind !== 'header') return i;
  }
  return from;
};

/** Escape / Indietro: the controls table returns to settings or Home, settings to pause or Home. */
export function menuBack(m: MenuState): MenuState {
  if (m.screen === 'controls') {
    if (m.from === 'settings') return newSettingsMenu(m.choices, m.settings, m.settingsFrom ?? 'home');
    return newHomeMenu(m.choices, m.settings);
  }
  if (m.screen === 'settings') {
    return m.from === 'paused' ? newPausedMenu(m.choices, m.settings) : newHomeMenu(m.choices, m.settings);
  }
  if (m.screen === 'play') {
    const step = m.playStep ?? 'venue';
    if (step === 'match') return newPlayMenu(m.choices, m.settings, m.from ?? 'home', m.overTitle, 'day');
    if (step === 'day') return newPlayMenu(m.choices, m.settings, m.from ?? 'home', m.overTitle, 'venue');
    if (m.from === 'over') return newOverMenu(m.choices, m.overTitle ?? 'Partita finita', m.settings);
    return newHomeMenu(m.choices, m.settings);
  }
  return m;
}

export function menuRows(m: MenuState): MenuRow[] {
  if (m.screen === 'pause') {
    return m.canSkip ? [{ kind: 'action', id: 'keyboard', label: 'Continua con la tastiera' }] : [];
  }
  if (m.screen === 'over') {
    return [
      { kind: 'action', id: 'rematch', label: 'Rigioca' },
      { kind: 'action', id: 'to-play', label: 'Cambia impostazioni' },
    ];
  }
  if (m.screen === 'paused') {
    return [
      { kind: 'action', id: 'resume', label: 'Riprendi' },
      { kind: 'action', id: 'settings', label: 'Impostazioni' },
      { kind: 'action', id: 'new-match', label: 'Nuova partita' },
      { kind: 'action', id: 'quit', label: 'Esci' },
    ];
  }
  if (m.screen === 'home') {
    return [
      { kind: 'action', id: 'play', label: 'Gioca' },
      { kind: 'action', id: 'character', label: 'Personaggio' },
      { kind: 'action', id: 'settings', label: 'Impostazioni' },
      { kind: 'action', id: 'controls', label: 'Come si gioca' },
    ];
  }
  if (m.screen === 'settings') {
    const s = m.settings;
    const q = m.choices.quality;
    return [
      { kind: 'header', label: 'Audio' },
      { kind: 'option', id: 'volume', label: 'Volume', value: `${s.volume}%`, disabled: false },
      { kind: 'header', label: 'Comandi' },
      { kind: 'option', id: 'view', label: 'Vista', value: VIEW_LABEL[s.view], disabled: false },
      { kind: 'option', id: 'indicators', label: 'Indicatori', value: INDICATOR_LABEL[s.indicators], disabled: false },
      { kind: 'option', id: 'windBall', label: 'Vento sulla palla', value: WINDBALL_LABEL[s.windBall], disabled: false },
      { kind: 'option', id: 'moveHelp', label: 'Aiuto movimento', value: MOVE_HELP_LABEL[s.moveHelp], disabled: false },
      { kind: 'action', id: 'controlsTable', label: 'Tabella comandi' },
      { kind: 'header', label: 'Grafica' },
      { kind: 'option', id: 'quality', label: 'Qualità', value: QUALITY_LABEL[q], disabled: false },
      { kind: 'header', label: 'Replay' },
      { kind: 'option', id: 'replay', label: 'Replay automatico', value: YES_NO(s.replay), disabled: false },
      { kind: 'header', label: 'Accessibilità' },
      { kind: 'option', id: 'reducedMotion', label: 'Riduci movimento', value: YES_NO(s.reducedMotion), disabled: false },
      { kind: 'action', id: 'back', label: 'Indietro' },
    ];
  }
  if (m.screen === 'controls') {
    return [{ kind: 'action', id: 'back', label: 'Indietro' }];
  }
  const c = m.choices;
  const two = c.players === 2;
  const step = m.playStep ?? 'venue';
  if (step === 'venue') {
    return [
      { kind: 'option', id: 'surface', label: 'Sede', value: VENUE_INFO[c.surface].name, disabled: false },
      { kind: 'action', id: 'next', label: 'Avanti: giornata' },
      { kind: 'action', id: 'back', label: 'Indietro' },
    ];
  }
  if (step === 'day') {
    return [
      { kind: 'option', id: 'timeOfDay', label: 'Giornata', value: TIME_LABEL[c.timeOfDay], disabled: false },
      { kind: 'action', id: 'next', label: 'Avanti: partita' },
      { kind: 'action', id: 'back', label: 'Indietro' },
    ];
  }
  return [
    { kind: 'option', id: 'opponent', label: 'Avversario', value: OPPONENT_LABEL[c.opponent], disabled: false },
    { kind: 'option', id: 'difficulty', label: 'Difficoltà', value: two ? 'Non serve' : DIFF_LABEL[c.difficulty], disabled: two },
    { kind: 'option', id: 'format', label: 'Formato', value: FORMAT_LABEL[c.format], disabled: false },
    { kind: 'option', id: 'mode', label: 'Modalità', value: c.real ? 'Reale' : 'Arcade', disabled: false },
    { kind: 'option', id: 'players', label: 'Giocatori', value: two ? '2 giocatori' : '1 giocatore', disabled: false },
    { kind: 'action', id: 'start', label: 'Inizia' },
    { kind: 'action', id: 'back', label: 'Indietro' },
  ];
}

export function newHomeMenu(choices: MenuChoices, settings: MenuSettings = DEFAULT_SETTINGS): MenuState {
  return {
    screen: 'home',
    choices: sanitizeChoices(choices),
    settings: { ...settings },
    row: 0,
    title: 'SwingTennis',
    subtitle: 'Il tennis in TV, con il telefono come racchetta.',
  };
}

export function newPlayMenu(choices: MenuChoices, settings: MenuSettings = DEFAULT_SETTINGS, from: MenuBack = 'home', overTitle?: string, step: PlayStep = 'venue'): MenuState {
  const subtitle = step === 'venue'
    ? 'Prima la sede: quattro campi, quattro atmosfere. Lo sfondo mostra il campo scelto.'
    : step === 'day'
      ? 'Poi la giornata: cielo, luci e meteo sono quelli veri della partita. Lo sfondo è il campo dal vivo.'
      : 'Ultimi dettagli: avversario, difficoltà, formato e modalità. Le scelte restano memorizzate.';
  const m: MenuState = {
    screen: 'play',
    playStep: step,
    choices: sanitizeChoices(choices),
    settings: { ...settings },
    row: 0,
    title: 'Gioca',
    subtitle,
    from,
    overTitle,
  };
  return { ...m, row: firstSelectable(menuRows(m)) };
}

export function newOverMenu(choices: MenuChoices, title: string, settings: MenuSettings = DEFAULT_SETTINGS): MenuState {
  return { screen: 'over', choices: sanitizeChoices(choices), settings: { ...settings }, row: 0, title, subtitle: 'Vuoi giocare ancora?', overTitle: title };
}

/** Manual pause (Esc / P): resume, settings, new match with the same choices, exit to Home (UI-3). */
export function newPausedMenu(choices: MenuChoices, settings: MenuSettings = DEFAULT_SETTINGS): MenuState {
  return {
    screen: 'paused',
    choices: sanitizeChoices(choices),
    settings: { ...settings },
    row: 0,
    title: 'Pausa',
    subtitle: 'La partita è ferma. Scegli una voce o premi Esc per riprendere.',
  };
}

export function newSettingsMenu(choices: MenuChoices, settings: MenuSettings = DEFAULT_SETTINGS, from: MenuBack = 'home'): MenuState {
  const m: MenuState = {
    screen: 'settings',
    choices: sanitizeChoices(choices),
    settings: { ...settings },
    row: 0,
    title: 'Impostazioni',
    subtitle: 'Audio, comandi, grafica, replay e accessibilità si applicano subito.',
    from,
  };
  return { ...m, row: firstSelectable(menuRows(m)) };
}

export function newControlsMenu(choices: MenuChoices, settings: MenuSettings = DEFAULT_SETTINGS, from: MenuBack = 'home', settingsFrom?: MenuBack): MenuState {
  return {
    screen: 'controls',
    choices: sanitizeChoices(choices),
    settings: { ...settings },
    row: 0,
    title: 'Come si gioca',
    subtitle: 'Tastiera, joystick e telefono.',
    from,
    settingsFrom,
  };
}

/** Phone-wait pause: the match waits while a needed phone is missing; slot 0 can continue on the keyboard. */
export function newPauseMenu(choices: MenuChoices, missing: readonly number[], names: readonly [string, string]): MenuState {
  const ch = sanitizeChoices(choices);
  const two = ch.players === 2;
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
  return { screen: 'pause', choices: ch, settings: { ...DEFAULT_SETTINGS }, row: 0, title: 'Partita in pausa', subtitle, canSkip };
}

/** Pick an exact value from a card/chip click (venue, day, opponent, format); invalid values leave the menu unchanged. */
export function menuChoose(m: MenuState, row: number, value: string): MenuState {
  const r = menuRows(m)[row];
  if (!r || r.kind !== 'option' || r.disabled) return m;
  const choices = { ...m.choices };
  if (r.id === 'surface' && SURFACE_ORDER.includes(value as SurfaceName)) choices.surface = value as SurfaceName;
  else if (r.id === 'timeOfDay' && TIME_ORDER.includes(value as TimeOfDayChoice)) choices.timeOfDay = value as TimeOfDayChoice;
  else if (r.id === 'opponent' && OPPONENT_ORDER.includes(value as OpponentId)) choices.opponent = value as OpponentId;
  else if (r.id === 'format' && FORMAT_ORDER.includes(value as MatchFormat)) choices.format = value as MatchFormat;
  else return m;
  return { ...m, choices, row };
}

/** Select a row with the mouse: clamps to the nearest selectable (non-header) row. */
export function menuSelect(m: MenuState, row: number): MenuState {
  const rows = menuRows(m);
  if (rows.length === 0) return { ...m, row: 0 };
  let i = Math.max(0, Math.min(rows.length - 1, row));
  if (rows[i]!.kind === 'header') i = stepSelectable(rows, i, 1);
  return { ...m, row: i };
}

/**
 * Apply one key to the menu. Returns the new menu state and, when the key activates a command that leaves the
 * menu, that command: start, rematch, new-match, quit, character, resume or keyboard.
 */
export function menuKey(m: MenuState, key: MenuKey): { menu: MenuState; command: MenuCommand } {
  if (m.screen === 'pause') {
    const command: MenuCommand = key === 'ok' && m.canSkip ? 'keyboard' : null;
    return { menu: { ...m, choices: { ...m.choices }, settings: { ...m.settings }, row: 0 }, command };
  }
  const rows = menuRows(m);
  if (rows.length === 0) return { menu: m, command: null };
  let row = m.row;
  let screen = m.screen;
  let from = m.from;
  const choices = { ...m.choices };
  const settings = { ...m.settings };
  let command: MenuCommand = null;

  if (key === 'up') row = stepSelectable(rows, row, -1);
  else if (key === 'down') row = stepSelectable(rows, row, 1);

  if (m.screen === 'over') {
    // Two actions: left/right move between them too, OK activates the selected one.
    if (key === 'left' || key === 'right') row = stepSelectable(rows, row, 1);
    if (key === 'ok') {
      const r = rows[row]!;
      if (r.kind === 'action') {
        if (r.id === 'rematch') command = 'rematch';
        else if (r.id === 'to-play') {
          screen = 'play';
          from = 'over';
        }
      }
    }
    const next = { ...m, screen, from, choices, settings, row };
    return { menu: screen === 'play' ? newPlayMenu(choices, settings, from, m.overTitle, 'venue') : next, command };
  }

  const cur = rows[row]!;
  if (cur.kind === 'header') return { menu: m, command };
  if (cur.kind === 'action') {
    if (key === 'ok' || key === 'right') {
      if (cur.id === 'play') {
        screen = 'play';
        from = 'home';
      } else if (cur.id === 'character') command = 'character';
      else if (cur.id === 'start') command = 'start';
      else if (cur.id === 'rematch') command = 'rematch';
      else if (cur.id === 'resume') command = 'resume';
      else if (cur.id === 'new-match') command = 'new-match';
      else if (cur.id === 'quit') command = 'quit';
      else if (cur.id === 'settings') {
        screen = 'settings';
        from = m.screen === 'paused' ? 'paused' : 'home';
      } else if (cur.id === 'controls') {
        screen = 'controls';
        from = 'home';
      } else if (cur.id === 'controlsTable') {
        screen = 'controls';
        from = 'settings';
      } else if (cur.id === 'back') {
        return { menu: menuBack(m), command: null };
      } else if (cur.id === 'next') {
        const step = m.playStep ?? 'venue';
        const nextStep: PlayStep | null = step === 'venue' ? 'day' : step === 'day' ? 'match' : null;
        if (nextStep) return { menu: newPlayMenu(choices, settings, m.from ?? 'home', m.overTitle, nextStep), command: null };
      }
      if (screen !== m.screen) {
        const base = { ...m, screen, from, choices, settings };
        const fresh = screen === 'settings' ? newSettingsMenu(choices, settings, from)
          : screen === 'controls' ? newControlsMenu(choices, settings, from, m.from)
            : screen === 'play' ? newPlayMenu(choices, settings, from, m.overTitle)
              : base;
        return { menu: fresh, command: null };
      }
    }
  } else if (cur.disabled) {
    // e.g. difficulty in a two-player match: nothing to change.
  } else if (key === 'left' || key === 'right') {
    const dir = key === 'left' ? -1 : 1;
    if (cur.id === 'players') choices.players = choices.players === 1 ? 2 : 1;
    else if (cur.id === 'difficulty') choices.difficulty = cycle(DIFF_ORDER, choices.difficulty, dir);
    else if (cur.id === 'mode') choices.real = !choices.real;
    else if (cur.id === 'surface') choices.surface = cycle(SURFACE_ORDER, choices.surface, dir);
    else if (cur.id === 'timeOfDay') choices.timeOfDay = cycle(TIME_ORDER, choices.timeOfDay, dir);
    else if (cur.id === 'format') choices.format = cycle(FORMAT_ORDER, choices.format, dir);
    else if (cur.id === 'opponent') choices.opponent = cycle(OPPONENT_ORDER, choices.opponent, dir);
    else if (cur.id === 'quality') choices.quality = cycle(QUALITY_ORDER, choices.quality, dir);
    else if (cur.id === 'volume') settings.volume = clampVolume(settings.volume + dir * 10);
    else if (cur.id === 'view') settings.view = cycle(VIEW_ORDER, settings.view, dir);
    else if (cur.id === 'indicators') settings.indicators = cycle(INDICATOR_ORDER, settings.indicators, dir);
    else if (cur.id === 'windBall') settings.windBall = cycle(WINDBALL_ORDER, settings.windBall, dir);
    else if (cur.id === 'moveHelp') settings.moveHelp = cycle(MOVE_HELP_ORDER, settings.moveHelp, dir);
    else if (cur.id === 'replay') settings.replay = !settings.replay;
    else if (cur.id === 'reducedMotion') settings.reducedMotion = !settings.reducedMotion;
  } else if (key === 'ok') {
    row = stepSelectable(rows, row, 1); // OK on a choice confirms it and moves to the next row
  }
  return { menu: { ...m, screen, from, choices, settings, row }, command };
}
