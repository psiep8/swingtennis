import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  choicesFromQuery,
  clampVolume,
  CONTROL_GROUPS,
  DEFAULT_SETTINGS,
  MENU_KEY_BY_CODE,
  menuBack,
  menuKey,
  menuRows,
  menuSelect,
  menuUrl,
  newControlsMenu,
  newOverMenu,
  newPauseMenu,
  newPausedMenu,
  newSettingsMenu,
  newSetupMenu,
  qualityFromParam,
  surfaceFromParam,
  type MenuChoices,
  type MenuState,
} from '../src/ui/menu.ts';
import { parseMessage, type MenuKey } from '../src/net/protocol.ts';

const base: MenuChoices = { players: 1, difficulty: 'normal', real: false, surface: 'hard', quality: 'auto' };

const press = (m: MenuState, ...keys: MenuKey[]) => {
  let state = m;
  let command: ReturnType<typeof menuKey>['command'] = null;
  for (const key of keys) {
    const res = menuKey(state, key);
    state = res.menu;
    command = res.command;
  }
  return { state, command };
};

test('menu: choices from the address, with defaults and aliases', () => {
  assert.deepEqual(choicesFromQuery(''), { players: 1, difficulty: 'normal', real: false, surface: 'hard', quality: 'auto' });
  assert.deepEqual(choicesFromQuery('?giocatori=2&difficolta=hard&superficie=terra&qualita=alta'), {
    players: 2, difficulty: 'hard', real: false, surface: 'clay', quality: 'alta',
  });
  // M6: the mode comes from ?modalita=reale (aliases real, 1) or from the TV menu row «Modalità».
  assert.deepEqual(choicesFromQuery('?giocatori=2&difficolta=hard&modalita=reale&superficie=terra&qualita=alta'), {
    players: 2, difficulty: 'hard', real: true, surface: 'clay', quality: 'alta',
  });
  assert.equal(choicesFromQuery('?modalita=real').real, true);
  assert.equal(choicesFromQuery('?modalita=1').real, true);
  assert.equal(choicesFromQuery('?modalita=arcade').real, false);
  assert.equal(choicesFromQuery('?modalita=REALE').real, false);
  // 27/12: the giant "readable" ball and its row are gone; the old ?pallareale parameter is ignored.
  assert.deepEqual(choicesFromQuery('?pallareale=1'), base);
  assert.deepEqual(choicesFromQuery('?pallareale=0'), base);
  assert.equal(choicesFromQuery('?superficie=clay').surface, 'clay');
  assert.equal(choicesFromQuery('?superficie=grass').surface, 'grass');
  assert.equal(choicesFromQuery('?superficie=indoor').surface, 'indoor');
  assert.equal(choicesFromQuery('?superficie=outdoor').surface, 'hard');
  // Unknown values fall back to the defaults; ultra is a valid quality tier.
  assert.deepEqual(choicesFromQuery('?giocatori=3&difficolta=impossible&superficie=luna&qualita=impossibile'), base);
  assert.equal(choicesFromQuery('?qualita=ultra').quality, 'ultra');
  assert.equal(surfaceFromParam('ERBA'), 'grass');
  assert.equal(qualityFromParam('Media'), 'media');
  assert.equal(qualityFromParam('Ultra'), 'ultra');
  assert.equal(qualityFromParam(''), 'auto');
});

test('menu: menuUrl writes the choices with avvio=1 and keeps unrelated parameters', () => {
  const url = menuUrl({ players: 2, difficulty: 'hard', real: false, surface: 'clay', quality: 'bassa' }, '?nomi=MARCO,GIULIA&stadio=0&avvio=1&modalita=reale');
  const q = new URLSearchParams(url.slice(1));
  assert.equal(q.get('avvio'), '1');
  assert.equal(q.get('giocatori'), '2');
  assert.equal(q.get('difficolta'), 'hard');
  assert.equal(q.get('superficie'), 'clay');
  assert.equal(q.get('qualita'), 'bassa');
  assert.equal(q.has('modalita'), false, 'Arcade drops the mode parameter');
  assert.equal(q.get('nomi'), 'MARCO,GIULIA');
  assert.equal(q.get('stadio'), '0');
  assert.equal(q.has('pallareale'), false, 'no giant-ball parameter any more');
  // Old ?pallareale is dropped, the ball model parameter (?palla=) is kept.
  const old = new URLSearchParams(menuUrl(base, '?palla=3dassets&pallareale=1').slice(1));
  assert.equal(old.has('pallareale'), false, 'old giant-ball parameter removed');
  assert.equal(old.get('palla'), '3dassets', 'ball model parameter kept');
  const d = new URLSearchParams(menuUrl(base, '?giocatori=2&difficolta=hard&superficie=indoor&qualita=alta&pallareale=1').slice(1));
  assert.equal(d.get('avvio'), '1');
  for (const k of ['giocatori', 'difficolta', 'superficie', 'qualita', 'pallareale']) assert.equal(d.has(k), false);
  // Round-trip, Arcade and Reale.
  const c: MenuChoices = { players: 2, difficulty: 'easy', real: true, surface: 'grass', quality: 'media' };
  assert.equal(new URLSearchParams(menuUrl(c, '').slice(1)).get('modalita'), 'reale');
  assert.deepEqual(choicesFromQuery(menuUrl(c, '')), c);
  const arcade: MenuChoices = { ...c, real: false };
  assert.deepEqual(choicesFromQuery(menuUrl(arcade, '')), arcade);
});

test('menu: setup rows list players, difficulty, mode, surface, quality, character, training and start (no ball row)', () => {
  const rows = menuRows(newSetupMenu(base));
  assert.deepEqual(rows.map((r) => r.id), ['players', 'difficulty', 'mode', 'surface', 'quality', 'character', 'training', 'start']);
  assert.deepEqual(rows.map((r) => (r.kind === 'option' ? r.value : r.label)), ['1 giocatore', 'Normale', 'Arcade', 'Cemento', 'Auto', 'Personaggio', 'Allenamento guidato · 1 minuto', 'Inizia a giocare']);
  assert.ok(!rows.some((r) => (r.id as string) === 'ball'), 'the giant ball option is gone from the menu');
  assert.deepEqual(rows[2], { kind: 'option', id: 'mode', label: 'Modalità', value: 'Arcade', disabled: false });
  assert.deepEqual(menuRows(newSetupMenu({ ...base, real: true }))[2], { kind: 'option', id: 'mode', label: 'Modalità', value: 'Reale', disabled: false });
  assert.deepEqual(menuRows(newSetupMenu({ ...base, quality: 'ultra' }))[4], { kind: 'option', id: 'quality', label: 'Qualità', value: 'Ultra', disabled: false });
});

test('menu: left/right cycles every option and wraps around', () => {
  const m = newSetupMenu(base);
  assert.equal(press(m, 'right').state.choices.players, 2);
  assert.equal(press(m, 'right', 'right').state.choices.players, 1);
  assert.equal(press(m, 'down', 'right').state.choices.difficulty, 'hard');
  assert.equal(press(m, 'down', 'left').state.choices.difficulty, 'easy');
  // Modalità Arcade/Reale: left and right both switch; two presses bring it back.
  assert.equal(press(m, 'down', 'down', 'right').state.choices.real, true);
  assert.equal(press(m, 'down', 'down', 'left').state.choices.real, true);
  assert.equal(press(m, 'down', 'down', 'right', 'right').state.choices.real, false);
  assert.equal(press(m, 'down', 'down', 'down', 'right').state.choices.surface, 'clay');
  assert.equal(press(m, 'down', 'down', 'down', 'left').state.choices.surface, 'indoor');
  assert.equal(press(m, 'down', 'down', 'down', 'down', 'left').state.choices.quality, 'ultra'); // auto wraps back to ultra
  assert.equal(press(m, 'down', 'down', 'down', 'down', 'right').state.choices.quality, 'bassa');
  assert.equal(press(m, 'down', 'down', 'down', 'down', 'right', 'right').state.choices.quality, 'media');
});

test('menu: up/down move with wrap; OK on an option confirms and goes to the next row', () => {
  const m = newSetupMenu(base);
  assert.equal(press(m, 'up').state.row, 7);
  assert.equal(press(m, 'down', 'down').state.row, 2);
  assert.equal(press(m, 'ok').state.row, 1);
  assert.equal(menuSelect(m, 99).row, 7);
  assert.equal(menuSelect(m, -3).row, 0);
});

test('menu: OK or right on «Inizia a giocare» starts the match with the chosen values', () => {
  const m = newSetupMenu(base);
  // difficulty=hard, mode=Reale, surface=clay, quality=bassa, then down past character to the start row.
  const r = press(m, 'down', 'right', 'down', 'right', 'down', 'right', 'down', 'right', 'down', 'down', 'down');
  assert.equal(r.state.row, 7);
  assert.equal(r.command, null);
  assert.deepEqual(r.state.choices, { players: 1, difficulty: 'hard', real: true, surface: 'clay', quality: 'bassa' });
  assert.equal(press(r.state, 'ok').command, 'start');
  assert.equal(press(r.state, 'right').command, 'start');
  // 2 players: difficulty stays as it was, the mode stays selectable.
  const two = press(m, 'right').state;
  assert.deepEqual(two.choices, { ...base, players: 2 });
  assert.deepEqual(press(two, 'down', 'down', 'right').state.choices, { ...base, players: 2, real: true });
});

test('menu: the «Personaggio» row opens the character creator (F10)', () => {
  const m = newSetupMenu(base);
  const r = press(m, 'down', 'down', 'down', 'down', 'down');
  assert.equal(r.state.row, 5);
  assert.equal(press(r.state, 'ok').command, 'character');
  assert.equal(press(r.state, 'right').command, 'character');
});

test('menu: the «Allenamento guidato» row starts the one-minute training (G6)', () => {
  const m = newSetupMenu(base);
  const r = press(m, 'down', 'down', 'down', 'down', 'down', 'down');
  assert.equal(r.state.row, 6);
  assert.equal(press(r.state, 'ok').command, 'training');
  assert.equal(press(r.state, 'right').command, 'training');
  const row = menuRows(r.state)[6];
  assert.ok(row?.kind === 'action' && row.label.includes('Allenamento'));
});

test('menu: with 2 players the difficulty row is disabled («Non serve») and does not change', () => {
  let s = press(newSetupMenu(base), 'right').state; // 2 players
  s = press(s, 'down').state;
  const row = menuRows(s)[1];
  assert.equal(row?.kind === 'option' && row.value, 'Non serve');
  assert.equal(row?.kind === 'option' && row.disabled, true);
  const after = press(s, 'left', 'right', 'ok').state;
  assert.equal(after.choices.difficulty, 'normal');
  assert.equal(after.row, 1); // OK on a disabled row stays there
});

test('menu: end-of-match screen offers Rigioca and Cambia impostazioni', () => {
  const over = newOverMenu(base, 'Ha vinto MARCO');
  assert.equal(over.screen, 'over');
  assert.deepEqual(menuRows(over), [
    { kind: 'action', id: 'rematch', label: 'Rigioca' },
    { kind: 'action', id: 'to-setup', label: 'Cambia impostazioni' },
  ]);
  const rematch = press(over, 'ok');
  assert.equal(rematch.command, 'rematch');
  assert.deepEqual(rematch.state.choices, base);
  // Rigioca keeps the mode chosen for the match (Reale stays Reale).
  const realOver = newOverMenu({ ...base, real: true }, 'Hai vinto!');
  assert.equal(press(realOver, 'ok').state.choices.real, true);
  assert.equal(press(realOver, 'down', 'ok').state.choices.real, true);
  // Down, up, left or right move between the two actions; OK on the second goes back to the setup menu.
  assert.equal(press(over, 'down', 'ok').command, 'to-setup');
  assert.equal(press(over, 'right', 'ok').command, 'to-setup');
  assert.equal(press(over, 'left', 'ok').command, 'to-setup');
  assert.equal(press(over, 'up', 'ok').command, 'to-setup');
  assert.equal(press(over, 'down', 'down', 'ok').command, 'rematch');
});

test('menu: pause screen when the slot-0 phone is missing offers the keyboard', () => {
  const names: [string, string] = ['MARCO', 'GIULIA'];
  const one = newPauseMenu(base, [0], names);
  assert.equal(one.screen, 'pause');
  assert.equal(one.title, 'Partita in pausa');
  assert.ok(one.subtitle.includes('QR') && one.subtitle.includes('tastiera'));
  assert.deepEqual(menuRows(one), [{ kind: 'action', id: 'keyboard', label: 'Continua con la tastiera' }]);
  assert.equal(menuKey(one, 'ok').command, 'keyboard');
  // Arrows do nothing on the pause screen.
  assert.equal(menuKey(one, 'up').command, null);
  assert.equal(menuKey(one, 'down').menu.row, 0);
  assert.equal(menuKey(one, 'left').command, null);
  assert.equal(menuKey(one, 'right').command, null);
  // Two players, slot 0 missing: names in the text, keyboard continues for player 1.
  const two = newPauseMenu({ ...base, players: 2 }, [0], names);
  assert.ok(two.subtitle.includes('Posto 1') && two.subtitle.includes('MARCO'));
  assert.equal(menuKey(two, 'ok').command, 'keyboard');
});

test('menu: pause screen without slot 0 only waits for the phone', () => {
  const names: [string, string] = ['MARCO', 'GIULIA'];
  const two: MenuChoices = { ...base, players: 2 };
  const only1 = newPauseMenu(two, [1], names);
  assert.ok(only1.subtitle.includes('Posto 2') && only1.subtitle.includes('GIULIA'));
  const both = newPauseMenu(two, [0, 1], names);
  assert.ok(both.subtitle.includes('due telefoni'));
  for (const m of [only1, both]) {
    assert.deepEqual(menuRows(m), []);
    assert.equal(menuKey(m, 'ok').command, null);
    assert.equal(menuKey(m, 'right').command, null);
    assert.equal(menuSelect(m, 5).row, 0);
  }
});

test('menu: keyboard codes map to menu keys; the key message is validated on the wire', () => {
  assert.equal(MENU_KEY_BY_CODE.ArrowUp, 'up');
  assert.equal(MENU_KEY_BY_CODE.ArrowDown, 'down');
  assert.equal(MENU_KEY_BY_CODE.ArrowLeft, 'left');
  assert.equal(MENU_KEY_BY_CODE.ArrowRight, 'right');
  assert.equal(MENU_KEY_BY_CODE.Enter, 'ok');
  assert.equal(MENU_KEY_BY_CODE.NumpadEnter, 'ok');
  assert.equal(MENU_KEY_BY_CODE.Space, undefined);

  assert.deepEqual(parseMessage(JSON.stringify({ v: 1, type: 'key', seq: 7, key: 'ok' })), { v: 1, type: 'key', seq: 7, key: 'ok' });
  for (const key of ['up', 'down', 'left', 'right'] as const) {
    assert.deepEqual(parseMessage(JSON.stringify({ v: 1, type: 'key', seq: 1, key })), { v: 1, type: 'key', seq: 1, key });
  }
  assert.equal(parseMessage(JSON.stringify({ v: 1, type: 'key', seq: 2, key: 'fire' })), null);
  assert.equal(parseMessage(JSON.stringify({ v: 1, type: 'key', seq: 3 })), null);
  assert.equal(parseMessage(JSON.stringify({ v: 1, type: 'key', seq: 4, key: 12 })), null);
});

test('menu: manual pause offers Riprendi, Impostazioni, Comandi and Esci', () => {
  const m = newPausedMenu(base);
  assert.equal(m.screen, 'paused');
  assert.deepEqual(menuRows(m).map((r) => r.id), ['resume', 'settings', 'controls', 'abandon']);
  assert.equal(press(m, 'ok').command, 'resume');
  assert.equal(press(m, 'down', 'down', 'down', 'ok').command, 'to-setup');
  assert.equal(press(m, 'down', 'down', 'down', 'right').command, 'to-setup');
  // Closing the sub-menu with Escape / Indietro returns to the pause, keeping the settings.
  assert.equal(menuBack(newSettingsMenu(base, { volume: 60, view: 'pov', indicators: 'full', windBall: 'off' })).screen, 'paused');
  assert.equal(menuBack(newControlsMenu(base, DEFAULT_SETTINGS, 'settings')).screen, 'settings');
  assert.equal(menuBack(newControlsMenu(base, DEFAULT_SETTINGS, 'paused')).screen, 'paused');
});

test('menu: pause opens Impostazioni (volume, vista, indicatori, qualita) and Comandi; changes apply live in the state', () => {
  const p = newPausedMenu(base);
  const s = press(p, 'down', 'ok').state;
  assert.equal(s.screen, 'settings');
  assert.deepEqual(menuRows(s).map((r) => r.id), ['volume', 'view', 'indicators', 'windBall', 'quality', 'controls', 'back']);
  assert.equal(menuRows(s).find((r) => r.id === 'indicators')!.label, 'Indicatori');
  const indRow = menuRows(s).find((r) => r.id === 'indicators')!;
  assert.equal(indRow.kind === 'option' && indRow.value, 'Completi');
  // Volume steps of 10 clamped to 0..100.
  assert.equal(clampVolume(-20), 0);
  assert.equal(clampVolume(137), 100);
  assert.equal(press(s, 'left').state.settings.volume, 80);
  assert.equal(press({ ...s, settings: { ...s.settings, volume: 0 } }, 'left').state.settings.volume, 0);
  assert.equal(press({ ...s, settings: { ...s.settings, volume: 100 } }, 'right').state.settings.volume, 100);
  // View cycles through the four cameras and TV direction; indic. through Completi / Minimi / Nessuno; quality auto..ultra.
  assert.equal(press(s, 'down', 'right').state.settings.view, 'media');
  assert.equal(press(s, 'down', 'left').state.settings.view, 'tv');
  assert.equal(press(s, 'down', 'down').state.settings.indicators, 'full', 'landing on a row changes nothing');
  const ind = press(s, 'down', 'down', 'right');
  assert.equal(ind.state.settings.indicators, 'min');
  assert.equal(press(ind.state, 'right').state.settings.indicators, 'none');
  assert.equal(press(ind.state, 'left').state.settings.indicators, 'full');
  assert.equal(press(s, 'down', 'down', 'down', 'down', 'right').state.choices.quality, 'bassa');
  // V6: wind-on-ball row cycles No / Leggero / Reale.
  assert.equal(press(s, 'down', 'down', 'down', 'right').state.settings.windBall, 'light');
  assert.equal(press(s, 'down', 'down', 'down', 'left').state.settings.windBall, 'real');
  // Controls row opens the Comandi screen from the settings; back returns to the settings.
  const c = press(s, 'down', 'down', 'down', 'down', 'down', 'ok').state;
  assert.equal(c.screen, 'controls');
  assert.deepEqual(menuRows(c).map((r) => r.id), ['back']);
  const back = press(c, 'ok').state;
  assert.equal(back.screen, 'settings');
  assert.equal(back.settings.volume, s.settings.volume);
  // Indietro from the settings goes back to the pause.
  assert.equal(press(s, 'down', 'down', 'down', 'down', 'down', 'down', 'ok').state.screen, 'paused');
  // Pause entry Comandi goes straight to the controls and back to the pause.
  const c0 = press(p, 'down', 'down', 'ok').state;
  assert.equal(c0.screen, 'controls');
  assert.equal(press(c0, 'ok').state.screen, 'paused');
  // Choices and settings are preserved when going back and forth.
  const changed = press(s, 'left', 'down', 'right', 'down', 'right', 'down', 'right', 'down', 'right').state;
  assert.equal(changed.settings.volume, 80);
  assert.equal(changed.settings.view, 'media');
  assert.equal(changed.settings.indicators, 'min');
  assert.equal(changed.settings.windBall, 'light');
  assert.equal(changed.choices.quality, 'bassa');
  assert.equal(menuBack(changed).settings.volume, 80);
});

test('menu: the Comandi screen lists keyboard, joystick and phone controls (pause on Esc)', () => {
  assert.deepEqual(CONTROL_GROUPS.map((g) => g.title), ['Tastiera', 'Joystick', 'Telefono']);
  const text = CONTROL_GROUPS.flatMap((g) => g.rows.flat()).join(' | ');
  assert.ok(text.includes('Esc / P') && text.includes('Pausa'), 'pause key documented');
  assert.ok(text.includes('Spazio / J / K / L / I'), 'shot keys documented');
  assert.ok(text.includes('L1') && text.includes('Drop shot'), 'pad drop shot documented');
  assert.ok(text.includes('QR'), 'phone pairing documented');
});
