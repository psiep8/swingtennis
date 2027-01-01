// TV settings and play choices kept between sessions (localStorage). Pure storage helpers, no game state.
import { clampVolume, decodeChoices, DEFAULT_SETTINGS, VIEW_ORDER, type MenuChoices, type MenuSettings, type MenuViewId } from '../ui/menu.ts';

export const UI_KEY = 'swingtennis.ui.v1';

export function loadUiSettings(): MenuSettings {
  try {
    const raw = JSON.parse(localStorage.getItem(UI_KEY) ?? 'null') as Partial<MenuSettings> | null;
    if (raw && typeof raw.volume === 'number' && VIEW_ORDER.includes(raw.view as MenuViewId)) {
      const indicators: MenuSettings['indicators'] = raw.indicators === 'min' || raw.indicators === 'none' ? raw.indicators : 'full';
      const windBall: MenuSettings['windBall'] = raw.windBall === 'light' || raw.windBall === 'real' ? raw.windBall : 'off';
      const replay = raw.replay !== false;
      const reducedMotion = raw.reducedMotion === true;
      const moveHelp: MenuSettings['moveHelp'] = raw.moveHelp === 'partial' || raw.moveHelp === 'manual' ? raw.moveHelp : 'full';
      return { volume: clampVolume(raw.volume), view: raw.view as MenuViewId, indicators, windBall, replay, reducedMotion, moveHelp };
    }
  } catch {
    // private mode or broken data: fall back to the defaults
  }
  return { ...DEFAULT_SETTINGS };
}

export function saveUiSettings(s: MenuSettings): void {
  try {
    localStorage.setItem(UI_KEY, JSON.stringify(s));
  } catch {
    // storage unavailable: the settings still work for this session
  }
}

/** Remembered choices of the Gioca screen (UI-2); written when the match starts. */
export const PLAY_KEY = 'swingtennis.play.v1';

export function storePlayChoices(c: MenuChoices): void {
  try {
    localStorage.setItem(PLAY_KEY, JSON.stringify(c));
  } catch {
    // storage unavailable: choices still apply to this session
  }
}

/** Saved Gioca choices (UI-2); null when nothing valid was saved or storage is unavailable. */
export function loadPlayChoices(): MenuChoices | null {
  try {
    return decodeChoices(localStorage.getItem(PLAY_KEY));
  } catch {
    return null;
  }
}
