// TV menu view (G9 UI-1..UI-8): wraps the single navigation manager with the #menu root and the version footer.
import { APP_VERSION } from '../version.ts';
import { createNavigation, type MenuChange, type Navigation } from './navigation.ts';
import { DEFAULT_SETTINGS, type MenuChoices, type MenuCommand, type MenuSettings } from './menu.ts';
import type { Forecast } from '../sim/forecast.ts';
import { el } from './components/dom.ts';

export type MenuView = Navigation;

export function createMenuView(
  onCommand: (cmd: Exclude<MenuCommand, null>, choices: MenuChoices) => void,
  onSettings?: (settings: MenuSettings, choices: MenuChoices) => void,
  initialSettings: MenuSettings = DEFAULT_SETTINGS,
  onChange?: (change: MenuChange) => void,
  forecast?: (choices: MenuChoices) => Forecast | null,
): MenuView {
  const root = document.querySelector<HTMLElement>('#menu');
  if (!root) throw new Error('#menu not found');
  const hud = document.querySelector<HTMLElement>('#hud');
  return createNavigation({
    root,
    hud,
    onCommand,
    onSettings,
    onChange,
    forecast,
    initialSettings,
    footer: () => el('p', 'menu-foot', `SwingTennis · v${APP_VERSION}`),
  });
}
