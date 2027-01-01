import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  choicesFromQuery,
  clampVolume,
  CONTROL_GROUPS,
  decodeChoices,
  DEFAULT_SETTINGS,
  MENU_KEY_BY_CODE,
  menuBack,
  menuChoose,
  menuKey,
  menuRows,
  menuSelect,
  menuUrl,
  newControlsMenu,
  newHomeMenu,
  newOverMenu,
  newPauseMenu,
  newPausedMenu,
  newPlayMenu,
  newSettingsMenu,
  qualityFromParam,
  sanitizeChoices,
  surfaceFromParam,
  type MenuChoices,
  type MenuState,
} from '../src/ui/menu.ts';
import { CURSOR_OMEGA, CURSOR_SETTLE_MS, springCursor } from '../src/ui/components/cursor.ts';
import { parseMessage, type MenuKey } from '../src/net/protocol.ts';

const base: MenuChoices = {
  players: 1, difficulty: 'normal', real: false, surface: 'hard', quality: 'auto',
  opponent: 'donna', timeOfDay: 'giorno', format: '3set',
};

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

const rowId = (r: ReturnType<typeof menuRows>[number]): string => (r.kind === 'header' ? `#${r.label}` : r.id);
const optionValue = (m: MenuState, id: string): string | undefined => {
  const r = menuRows(m).find((x) => x.kind === 'option' && x.id === id);
  return r && r.kind === 'option' ? r.value : undefined;
};

test('menu: choices from the address, with defaults, aliases and UI-2 fields', () => {
  assert.deepEqual(choicesFromQuery(''), base);
  assert.deepEqual(choicesFromQuery('?giocatori=2&difficolta=hard&superficie=terra&qualita=alta'), {
    ...base, players: 2, difficulty: 'hard', surface: 'clay', quality: 'alta',
  });
  // M6: the mode comes from ?modalita=reale (aliases real, 1) or the TV menu row «Modalità».
  assert.deepEqual(choicesFromQuery('?giocatori=2&difficolta=hard&modalita=reale&superficie=terra&qualita=alta'), {
    ...base, players: 2, difficulty: 'hard', real: true, surface: 'clay', quality: 'alta',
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
  // UI-2: opponent, time of day and match format.
  assert.equal(choicesFromQuery('?avversario=uomo').opponent, 'uomo');
  assert.equal(choicesFromQuery('?avversario=donna').opponent, 'donna');
  assert.equal(choicesFromQuery('?avversario=altro').opponent, 'donna');
  assert.equal(choicesFromQuery('?ora=giorno').timeOfDay, 'giorno');
  assert.equal(choicesFromQuery('?ora=tramonto').timeOfDay, 'tramonto');
  assert.equal(choicesFromQuery('?ora=notte').timeOfDay, 'notte');
  assert.equal(choicesFromQuery('?ora=mattina').timeOfDay, 'giorno');
  assert.equal(choicesFromQuery('?ora=auto').timeOfDay, 'giorno', 'old auto value falls back to giorno');
  assert.equal(choicesFromQuery('?set=1').format, '1set');
  assert.equal(choicesFromQuery('?set=3').format, '3set');
  assert.equal(choicesFromQuery('?formato=1set').format, '1set');
  assert.equal(choicesFromQuery('?formato=singolo').format, '1set');
  // Unknown values fall back to the defaults; ultra is a valid quality tier.
  assert.deepEqual(choicesFromQuery('?giocatori=3&difficolta=impossible&superficie=luna&qualita=impossibile'), base);
  assert.equal(choicesFromQuery('?qualita=ultra').quality, 'ultra');
  assert.equal(surfaceFromParam('ERBA'), 'grass');
  assert.equal(qualityFromParam('Media'), 'media');
  assert.equal(qualityFromParam('Ultra'), 'ultra');
  assert.equal(qualityFromParam(''), 'auto');
});

test('menu: saved Gioca choices fill missing URL parameters; URL parameters win (UI-2 «ricorda le scelte»)', () => {
  const saved = sanitizeChoices({
    players: 2, difficulty: 'easy', real: true, surface: 'grass', quality: 'media',
    opponent: 'uomo', timeOfDay: 'notte', format: '1set',
  });
  assert.deepEqual(choicesFromQuery('', saved), saved);
  assert.deepEqual(choicesFromQuery('?difficolta=hard', saved), { ...saved, difficulty: 'hard' });
  assert.deepEqual(choicesFromQuery('?superficie=indoor&ora=giorno&avversario=donna', saved), {
    ...saved, surface: 'indoor', timeOfDay: 'giorno', opponent: 'donna',
  });
  // decodeChoices validates localStorage text; partial or broken data never throws.
  assert.deepEqual(decodeChoices(JSON.stringify(saved)), saved);
  assert.deepEqual(decodeChoices('{"surface":"clay"}'), { ...base, surface: 'clay' });
  assert.equal(decodeChoices('not json'), null);
  assert.equal(decodeChoices('null'), null);
  assert.equal(decodeChoices(''), null);
  assert.equal(decodeChoices(null), null);
  // sanitizeChoices ignores unknown fields (old saves with the removed giant-ball option).
  assert.deepEqual(sanitizeChoices({ ...base, pallareale: 1, surface: 'clay' }), { ...base, surface: 'clay' });
});

test('menu: menuUrl writes the choices with avvio=1 and keeps unrelated parameters', () => {
  const full: MenuChoices = {
    players: 2, difficulty: 'hard', real: false, surface: 'clay', quality: 'bassa',
    opponent: 'uomo', timeOfDay: 'tramonto', format: '1set',
  };
  const url = menuUrl(full, '?nomi=MARCO,GIULIA&stadio=0&avvio=1&modalita=reale');
  const q = new URLSearchParams(url.slice(1));
  assert.equal(q.get('avvio'), '1');
  assert.equal(q.get('giocatori'), '2');
  assert.equal(q.get('difficolta'), 'hard');
  assert.equal(q.get('superficie'), 'clay');
  assert.equal(q.get('qualita'), 'bassa');
  assert.equal(q.get('avversario'), 'uomo');
  assert.equal(q.get('ora'), 'tramonto');
  assert.equal(q.get('set'), '1');
  assert.equal(q.has('modalita'), false, 'Arcade drops the mode parameter');
  assert.equal(q.get('nomi'), 'MARCO,GIULIA');
  assert.equal(q.get('stadio'), '0');
  assert.equal(q.has('pallareale'), false, 'no giant-ball parameter any more');
  // Old ?pallareale is dropped, the ball model parameter (?palla=) is kept.
  const old = new URLSearchParams(menuUrl(base, '?palla=3dassets&pallareale=1').slice(1));
  assert.equal(old.has('pallareale'), false, 'old giant-ball parameter removed');
  assert.equal(old.get('palla'), '3dassets', 'ball model parameter kept');
  const clean = new URLSearchParams(menuUrl(base, '?avvio=1').slice(1));
  for (const k of ['giocatori', 'difficolta', 'modalita', 'superficie', 'qualita', 'avversario', 'ora', 'set', 'formato']) {
    assert.equal(clean.has(k), false, `default choice ${k} is not written`);
  }
  // Round-trip, Arcade and Reale, and the new UI-2 choices.
  const c: MenuChoices = { ...base, players: 2, difficulty: 'easy', real: true, surface: 'grass', quality: 'media', opponent: 'uomo', timeOfDay: 'notte', format: '1set' };
  assert.equal(new URLSearchParams(menuUrl(c, '').slice(1)).get('modalita'), 'reale');
  assert.deepEqual(choicesFromQuery(menuUrl(c, '')), c);
  const arcade: MenuChoices = { ...c, real: false };
  assert.deepEqual(choicesFromQuery(menuUrl(arcade, '')), arcade);
  // Internal preview reload: ?gioca=giornata&previsione=<seed> reopens Gioca at Giornata with the forecast seed.
  const prev = new URLSearchParams(menuUrl(full, '?nomi=MARCO&gioca=giornata&previsione=99&avvio=1', { seed: 42, previewDay: true }).slice(1));
  assert.equal(prev.get('previsione'), '42');
  assert.equal(prev.get('gioca'), 'giornata');
  assert.equal(prev.has('avvio'), false, 'preview reload stays in the menu');
  assert.equal(prev.get('nomi'), 'MARCO');
  const normal = new URLSearchParams(menuUrl(full, '?gioca=giornata&previsione=99', { seed: 7 }).slice(1));
  assert.equal(normal.get('previsione'), '7');
  assert.equal(normal.has('gioca'), false, 'match load clears the preview step');
  assert.equal(normal.get('avvio'), '1');
  const noSeed = new URLSearchParams(menuUrl(full, '?gioca=giornata&previsione=99').slice(1));
  assert.equal(noSeed.has('previsione'), false, 'no preview seed is carried without the option');
  assert.equal(sanitizeChoices({ timeOfDay: 'auto' }).timeOfDay, 'giorno', 'old auto saves become giorno');
});

test('menu: Home has Gioca, Personaggio, Impostazioni, Come si gioca; Gioca opens the play screen', () => {
  const home = newHomeMenu(base);
  assert.equal(home.screen, 'home');
  assert.equal(home.title, 'SwingTennis');
  assert.deepEqual(menuRows(home), [
    { kind: 'action', id: 'play', label: 'Gioca' },
    { kind: 'action', id: 'character', label: 'Personaggio' },
    { kind: 'action', id: 'settings', label: 'Impostazioni' },
    { kind: 'action', id: 'controls', label: 'Come si gioca' },
  ]);
  const play = press(home, 'ok');
  assert.equal(play.state.screen, 'play');
  assert.equal(play.command, null);
  assert.equal(press(home, 'down', 'ok').command, 'character');
  assert.equal(press(home, 'down', 'down', 'ok').state.screen, 'settings');
  assert.equal(press(home, 'down', 'down', 'down', 'ok').state.screen, 'controls');
  assert.equal(press(home, 'down', 'down', 'down', 'ok', 'ok').state.screen, 'home');
});

const toDay = (m: MenuState): MenuState => press(m, 'down', 'ok').state;
const toMatch = (m: MenuState): MenuState => press(toDay(m), 'down', 'ok').state;

test('menu: Gioca is in 3 steps by priority (venue, day, match) with venue names and day cards', () => {
  const venue = newPlayMenu(base);
  assert.equal(venue.screen, 'play');
  assert.equal(venue.playStep, 'venue');
  assert.deepEqual(menuRows(venue).map(rowId), ['surface', 'next', 'back']);
  assert.deepEqual(menuRows(venue).map((r) => (r.kind === 'option' ? r.value : r.label)), [
    'Grande catino', 'Avanti: giornata', 'Indietro',
  ]);
  const day = toDay(venue);
  assert.equal(day.playStep, 'day');
  assert.deepEqual(menuRows(day).map(rowId), ['timeOfDay', 'next', 'back']);
  assert.deepEqual(menuRows(day).map((r) => (r.kind === 'option' ? r.value : r.label)), [
    'Giorno', 'Avanti: partita', 'Indietro',
  ]);
  assert.equal(press(day, 'right').state.choices.timeOfDay, 'tramonto', 'right: giorno → tramonto');
  assert.equal(press(day, 'left').state.choices.timeOfDay, 'notte', 'left wraps to notte');
  const match = toMatch(venue);
  assert.equal(match.playStep, 'match');
  assert.deepEqual(menuRows(match).map(rowId), ['opponent', 'difficulty', 'format', 'mode', 'players', 'start', 'back']);
  assert.deepEqual(menuRows(match).map((r) => (r.kind === 'option' ? r.value : r.label)), [
    'Atleta donna', 'Normale', 'Al meglio dei 3 set', 'Arcade', '1 giocatore', 'Inizia', 'Indietro',
  ]);
  assert.ok(!menuRows(match).some((r) => r.kind !== 'header' && (r.id as string) === 'ball'), 'the giant ball option is gone from the menu');
  const real = newPlayMenu({ ...base, real: true }, DEFAULT_SETTINGS, 'home', undefined, 'match');
  assert.deepEqual(menuRows(real)[3], { kind: 'option', id: 'mode', label: 'Modalità', value: 'Reale', disabled: false });
  const step = (s: MenuState['playStep'], c: MenuChoices) => newPlayMenu(c, DEFAULT_SETTINGS, 'home', undefined, s);
  assert.equal(optionValue(step('venue', { ...base, surface: 'grass' }), 'surface'), 'Club del giardino');
  assert.equal(optionValue(step('day', { ...base, timeOfDay: 'notte' }), 'timeOfDay'), 'Notte');
  assert.equal(optionValue(step('match', { ...base, format: '1set' }), 'format'), 'Set singolo');
  assert.equal(optionValue(step('match', { ...base, opponent: 'uomo' }), 'opponent'), 'Atleta uomo');
});

test('menu: Gioca direct card choices (venue, day) and step-by-step back navigation', () => {
  const venue = newPlayMenu(base);
  const clay = menuChoose(venue, 0, 'clay');
  assert.equal(clay.choices.surface, 'clay');
  assert.equal(clay.playStep, 'venue');
  assert.equal(menuChoose(venue, 0, 'luna').choices.surface, 'hard', 'invalid venue is ignored');
  const day = toDay(clay);
  const night = menuChoose(day, 0, 'notte');
  assert.equal(night.choices.timeOfDay, 'notte');
  assert.equal(menuChoose(day, 0, 'domani').choices.timeOfDay, 'giorno', 'invalid day is ignored');
  const match = press(night, 'down', 'ok').state;
  assert.equal(match.choices.surface, 'clay');
  assert.equal(match.choices.timeOfDay, 'notte');
  // Indietro / Esc goes back one step: match → day → venue → Home.
  assert.equal(press(match, 'down', 'down', 'down', 'down', 'down', 'down', 'ok').state.playStep, 'day');
  assert.equal(menuBack(match).playStep, 'day');
  assert.equal(menuBack(menuBack(match)).playStep, 'venue');
  assert.equal(menuBack(menuBack(menuBack(match))).screen, 'home');
});

test('menu: Gioca left/right cycles every option on its step and wraps around', () => {
  const venue = newPlayMenu(base);
  // Step 1: surface hard → clay → indoor (left wraps to the last).
  assert.equal(press(venue, 'right').state.choices.surface, 'clay');
  assert.equal(press(venue, 'left').state.choices.surface, 'indoor');
  // Step 2: time of day giorno → tramonto; left wraps to notte.
  const day = toDay(venue);
  assert.equal(press(day, 'right').state.choices.timeOfDay, 'tramonto');
  assert.equal(press(day, 'left').state.choices.timeOfDay, 'notte');
  // Step 3: opponent, difficulty, format, mode and players.
  const m = toMatch(venue);
  assert.equal(press(m, 'right').state.choices.opponent, 'uomo');
  assert.equal(press(m, 'left').state.choices.opponent, 'uomo');
  assert.equal(press(m, 'down', 'right').state.choices.difficulty, 'hard');
  assert.equal(press(m, 'down', 'left').state.choices.difficulty, 'easy');
  assert.equal(press(m, 'down', 'down', 'right').state.choices.format, '1set');
  assert.equal(press(m, 'down', 'down', 'left').state.choices.format, '1set');
  assert.equal(press(m, 'down', 'down', 'down', 'right').state.choices.real, true);
  assert.equal(press(m, 'down', 'down', 'down', 'left').state.choices.real, true);
  assert.equal(press(m, 'down', 'down', 'down', 'right', 'right').state.choices.real, false);
  assert.equal(press(m, 'down', 'down', 'down', 'down', 'right').state.choices.players, 2);
});

test('menu: Gioca OK on «Inizia» starts the match with the chosen values; Personaggio returns from Play', () => {
  const m = newPlayMenu(base);
  // surface clay, time tramonto, difficulty hard, format 1set, mode Reale, 2 players.
  const r = press(
    m,
    'right', // venue hard → clay
    'down', 'ok', // step 2 (day)
    'right', // giorno → tramonto
    'down', 'ok', // step 3 (match)
    'down', 'right', // difficulty hard
    'down', 'right', // format 1set
    'down', 'right', // real
    'down', 'right', // 2 players
    'down', // Inizia
  );
  assert.equal(r.state.row, 5);
  assert.equal(r.command, null);
  assert.deepEqual(r.state.choices, {
    ...base, difficulty: 'hard', surface: 'clay', timeOfDay: 'tramonto', format: '1set', real: true, players: 2,
  });
  assert.equal(press(r.state, 'ok').command, 'start');
  assert.equal(press(r.state, 'right').command, 'start');
  // Indietro from the match step goes back to day, then venue, then Home.
  assert.equal(press(r.state, 'down', 'ok').state.playStep, 'day');
  // Home → Personaggio opens the character screen (F10).
  assert.equal(press(newHomeMenu(base), 'down', 'ok').command, 'character');
});

test('menu: with 2 players the difficulty row is disabled («Non serve») and does not change', () => {
  let s = press(toMatch(newPlayMenu(base)), 'down', 'down', 'down', 'down', 'right').state; // 2 players
  s = menuSelect(s, 1); // difficulty row
  const row = menuRows(s)[1];
  assert.equal(row?.kind === 'option' && row.value, 'Non serve');
  assert.equal(row?.kind === 'option' && row.disabled, true);
  const after = press(s, 'left', 'right', 'ok').state;
  assert.equal(after.choices.difficulty, 'normal');
  assert.equal(after.row, 1); // OK on a disabled row stays there
  // Mode stays selectable with 2 players; the choices keep the disabled value when back to 1 player.
  assert.equal(menuRows(s).length, 7);
});

test('menu: up/down move with wrap and skip headers; OK on an option confirms and goes to the next row', () => {
  const play = newPlayMenu(base, DEFAULT_SETTINGS, 'home', undefined, 'match');
  assert.equal(press(play, 'up').state.row, 6);
  assert.equal(press(play, 'down', 'up').state.row, 0);
  assert.equal(press(play, 'ok').state.row, 1);
  assert.equal(menuSelect(play, 99).row, 6);
  assert.equal(menuSelect(play, -3).row, 0);
  // Settings: a header is never selected.
  const s = newSettingsMenu(base);
  assert.equal(s.row, 1, 'first selectable row after the Audio header');
  assert.equal(menuSelect(s, 0).row, 1, 'selecting the header lands on Volume');
  assert.equal(menuSelect(s, 2).row, 3, 'selecting the Comandi header lands on Vista');
});

test('menu: end-of-match screen offers Rigioca and Cambia impostazioni; Cambia opens Gioca and back returns here', () => {
  const over = newOverMenu(base, 'Ha vinto MARCO');
  assert.equal(over.screen, 'over');
  assert.deepEqual(menuRows(over), [
    { kind: 'action', id: 'rematch', label: 'Rigioca' },
    { kind: 'action', id: 'to-play', label: 'Cambia impostazioni' },
  ]);
  const rematch = press(over, 'ok');
  assert.equal(rematch.command, 'rematch');
  assert.deepEqual(rematch.state.choices, base);
  // Rigioca keeps the mode chosen for the match (Reale stays Reale).
  const realOver = newOverMenu({ ...base, real: true }, 'Hai vinto!');
  assert.equal(press(realOver, 'ok').state.choices.real, true);
  // Down, up, left or right move between the two actions; OK on the second opens the Gioca screen.
  for (const keys of [['down'], ['right'], ['left'], ['up']] as MenuKey[][]) {
    const r = press(over, ...keys, 'ok');
    assert.equal(r.command, null);
    assert.equal(r.state.screen, 'play');
    assert.equal(r.state.from, 'over');
  }
  // From Gioca, Indietro returns to the end-of-match screen with the same title.
  const play = press(over, 'down', 'ok').state;
  assert.equal(menuBack(play).screen, 'over');
  assert.equal(menuBack(play).title, 'Ha vinto MARCO');
  // Starting from that Gioca screen: venue → day → match steps, then 5 rows down to «Inizia».
  assert.equal(press(play, 'down', 'ok', 'down', 'ok', 'down', 'down', 'down', 'down', 'down', 'ok').command, 'start');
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

test('menu: Pausa offers Riprendi, Impostazioni, Nuova partita, Esci (UI-3)', () => {
  const m = newPausedMenu(base);
  assert.equal(m.screen, 'paused');
  assert.deepEqual(menuRows(m), [
    { kind: 'action', id: 'resume', label: 'Riprendi' },
    { kind: 'action', id: 'settings', label: 'Impostazioni' },
    { kind: 'action', id: 'new-match', label: 'Nuova partita' },
    { kind: 'action', id: 'quit', label: 'Esci' },
  ]);
  assert.equal(press(m, 'ok').command, 'resume');
  assert.equal(press(m, 'down', 'ok').state.screen, 'settings');
  assert.equal(press(m, 'down', 'down', 'ok').command, 'new-match');
  assert.equal(press(m, 'down', 'down', 'right').command, 'new-match');
  assert.equal(press(m, 'down', 'down', 'down', 'ok').command, 'quit');
  assert.equal(press(m, 'down', 'down', 'down', 'right').command, 'quit');
  // Closing a sub-menu with Escape / Indietro returns to the pause, keeping the settings.
  assert.equal(menuBack(newSettingsMenu(base, { ...DEFAULT_SETTINGS, volume: 60, view: 'pov' }, 'paused')).screen, 'paused');
  assert.equal(menuBack(newSettingsMenu(base, DEFAULT_SETTINGS, 'paused')).screen, 'paused');
  assert.equal(menuBack(newSettingsMenu(base)).screen, 'home');
  assert.equal(menuBack(newControlsMenu(base, DEFAULT_SETTINGS, 'settings', 'paused')).screen, 'settings');
  const backToPaused = menuBack(menuBack(newControlsMenu(base, DEFAULT_SETTINGS, 'settings', 'paused')));
  assert.equal(backToPaused.screen, 'paused');
  // Escape on Pausa itself does nothing (the router resumes with resumeFromPause).
  assert.equal(menuBack(m), m);
});

test('menu: Impostazioni has Audio, Comandi, Grafica, Replay, Accessibilità and changes apply live (UI-3, UI-4)', () => {
  const p = newPausedMenu(base);
  const s = press(p, 'down', 'ok').state;
  assert.equal(s.screen, 'settings');
  assert.deepEqual(menuRows(s).map(rowId), [
    '#Audio', 'volume', '#Comandi', 'view', 'indicators', 'windBall', 'moveHelp', 'controlsTable',
    '#Grafica', 'quality', '#Replay', 'replay', '#Accessibilità', 'reducedMotion', 'back',
  ]);
  assert.equal(optionValue(s, 'indicators'), 'Completi');
  assert.equal(optionValue(s, 'replay'), 'Sì');
  assert.equal(optionValue(s, 'reducedMotion'), 'No');
  // Volume steps of 10 clamped to 0..100.
  assert.equal(clampVolume(-20), 0);
  assert.equal(clampVolume(137), 100);
  assert.equal(press(s, 'left').state.settings.volume, 80);
  assert.equal(press({ ...s, settings: { ...s.settings, volume: 0 } }, 'left').state.settings.volume, 0);
  assert.equal(press({ ...s, settings: { ...s.settings, volume: 100 } }, 'right').state.settings.volume, 100);
  // Row after Volume is Vista (headers are skipped while moving).
  const onView = press(s, 'down').state;
  assert.equal(rowId(menuRows(onView)[onView.row]!), 'view');
  assert.equal(press(onView, 'right').state.settings.view, 'media');
  assert.equal(press(onView, 'left').state.settings.view, 'tv');
  const onInd = press(onView, 'down').state;
  assert.equal(rowId(menuRows(onInd)[onInd.row]!), 'indicators');
  assert.equal(press(onInd, 'right').state.settings.indicators, 'min');
  assert.equal(press(onInd, 'right', 'right').state.settings.indicators, 'none');
  assert.equal(press(onInd, 'left').state.settings.indicators, 'none');
  assert.equal(press(onInd, 'left', 'left').state.settings.indicators, 'min');
  // V6: wind-on-ball row cycles No / Leggero / Reale.
  const onWind = press(onInd, 'down').state;
  assert.equal(press(onWind, 'right').state.settings.windBall, 'light');
  assert.equal(press(onWind, 'left').state.settings.windBall, 'real');
  // GIO-1: movement help cycles Pieno, Parziale, Manuale (Pieno by default).
  const onHelp = press(onWind, 'down').state;
  assert.equal(rowId(menuRows(onHelp)[onHelp.row]!), 'moveHelp');
  assert.equal(optionValue(onHelp, 'moveHelp'), 'Pieno');
  assert.equal(press(onHelp, 'right').state.settings.moveHelp, 'partial');
  assert.equal(press(onHelp, 'right', 'right').state.settings.moveHelp, 'manual');
  assert.equal(press(onHelp, 'right', 'right', 'right').state.settings.moveHelp, 'full');
  // Controls table opens from the settings; back returns to the settings.
  const c = press(onHelp, 'down', 'ok').state;
  assert.equal(c.screen, 'controls');
  assert.deepEqual(menuRows(c).map(rowId), ['back']);
  assert.equal(press(c, 'ok').state.screen, 'settings');
  const back = press(c, 'ok').state;
  assert.equal(back.settings.volume, s.settings.volume);
  // Grafica → Qualità cycles auto, bassa, media, alta, ultra.
  const onQuality = press(onHelp, 'down', 'down').state;
  assert.equal(rowId(menuRows(onQuality)[onQuality.row]!), 'quality');
  assert.equal(press(onQuality, 'right').state.choices.quality, 'bassa');
  assert.equal(press(onQuality, 'left').state.choices.quality, 'ultra');
  const q = press(onQuality, 'right', 'right', 'right', 'right', 'right').state;
  assert.equal(q.choices.quality, 'auto');
  // Replay toggle and Accessibilità → Riduci movimento.
  const onReplay = press(onQuality, 'down').state;
  assert.equal(rowId(menuRows(onReplay)[onReplay.row]!), 'replay');
  assert.equal(press(onReplay, 'right').state.settings.replay, false);
  assert.equal(press(onReplay, 'right', 'right').state.settings.replay, true);
  const onMotion = press(onReplay, 'down').state;
  assert.equal(rowId(menuRows(onMotion)[onMotion.row]!), 'reducedMotion');
  assert.equal(press(onMotion, 'right').state.settings.reducedMotion, true);
  assert.equal(press(onMotion, 'right', 'right').state.settings.reducedMotion, false);
  // Indietro from the settings goes back to the pause.
  const onBack = press(onMotion, 'down').state;
  assert.equal(rowId(menuRows(onBack)[onBack.row]!), 'back');
  assert.equal(press(onBack, 'ok').state.screen, 'paused');
  // Impostazioni opened from Home returns to Home with Indietro / Esc.
  const homeSettings = press(newHomeMenu(base), 'down', 'down', 'ok').state;
  assert.equal(homeSettings.screen, 'settings');
  assert.equal(homeSettings.from, 'home');
  assert.equal(menuBack(homeSettings).screen, 'home');
});

test('menu: the Come si gioca screen lists keyboard, joystick and phone controls (pause on Esc)', () => {
  assert.deepEqual(CONTROL_GROUPS.map((g) => g.title), ['Tastiera', 'Joystick', 'Telefono']);
  const text = CONTROL_GROUPS.flatMap((g) => g.rows.flat()).join(' | ');
  assert.ok(text.includes('Esc / P') && text.includes('Pausa'), 'pause key documented');
  assert.ok(text.includes('Spazio / J / K / L / I'), 'shot keys documented');
  assert.ok(text.includes('L1') && text.includes('Drop shot'), 'pad drop shot documented');
  assert.ok(text.includes('QR'), 'phone pairing documented');
});

test('menu: cursor spring settles in about 180 ms without overshoot (UI-5)', () => {
  assert.equal(CURSOR_SETTLE_MS, 180);
  assert.ok(CURSOR_OMEGA >= 35 && CURSOR_OMEGA <= 45);
  // Simulate 60 fps frames from 0 to 180 ms.
  let y = 0;
  let v = 0;
  const target = 100;
  for (let i = 0; i < 11; i++) {
    [y, v] = springCursor(y, target, v, 1 / 60);
    assert.ok(y <= target + 1e-6, 'critically damped: never overshoots the target');
  }
  assert.ok(Math.abs(y - target) < target * 0.02, `after 180 ms the cursor is near the target (${y.toFixed(2)} / ${target})`);
  // More time snaps exactly to rest.
  for (let i = 0; i < 60; i++) [y, v] = springCursor(y, target, v, 1 / 60);
  assert.equal(y, target);
  assert.equal(v, 0);
  // Zero dt changes nothing; dt above the 50 ms frame clamp is split in small stable steps.
  assert.deepEqual(springCursor(12, 50, 0, 0), [12, 0]);
  const big = springCursor(0, 100, 0, 0.05);
  assert.ok(big[0] > 0 && big[0] < 100 && Number.isFinite(big[1]));
});
