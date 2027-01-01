// G9 UI-1/UI-2: menu backdrop — all four venues in a 10 s loop with mixed angles, real venue shots for every
// venue and time of day, modern boot screen that hides raw HUD/pairing and fades out, Gioca cards and animations.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import {
  MONTAGE_SHOTS, MENU_SHOT_MS, TIME_NOTE, VENUE_INFO, VENUE_ORDER,
  angleFile, assetUrl, montageAt, montageIndexAt, timeFile,
} from '../src/ui/venues.ts';

const read = (p: string): string => readFileSync(p, 'utf8');

test('menu backdrop: all 4 venues in loop, one shot every 10 s, every venue gets all 3 angles', () => {
  assert.equal(MENU_SHOT_MS, 10000);
  assert.equal(MONTAGE_SHOTS.length, 12, '4 venues × 3 angles');
  assert.deepEqual([...VENUE_ORDER], ['hard', 'clay', 'grass', 'indoor']);
  for (let round = 0; round < 3; round++) {
    assert.deepEqual(MONTAGE_SHOTS.slice(round * 4, round * 4 + 4).map((s) => s.surface), VENUE_ORDER, `round ${round} visits all 4 venues in a row`);
  }
  for (const venue of VENUE_ORDER) {
    const shots = MONTAGE_SHOTS.filter((s) => s.surface === venue);
    assert.equal(shots.length, 3);
    assert.deepEqual(new Set(shots.map((s) => s.angle)), new Set(['panorama', 'orizzonte', 'lato']), `${venue}: all 3 angles over the loop`);
    assert.ok(VENUE_INFO[venue].name.length > 3 && VENUE_INFO[venue].place.length > 3, `${venue}: invented name and place`);
    assert.ok(!/napoli|roma|milano|londra|parigi|new york|wimbledon|roland|us open|australian/i.test(VENUE_INFO[venue].place), 'no real venue or city names');
  }
  assert.equal(montageIndexAt(0), 0);
  assert.equal(montageIndexAt(9999), 0);
  assert.equal(montageIndexAt(10000), 1);
  assert.equal(montageAt(10000).surface, 'clay', 'every 10 s the venue changes');
  assert.equal(montageIndexAt(120000), 0, 'after 12 shots the loop starts again');
  // A venue never repeats the same angle when it comes back 40 s later.
  for (let i = 0; i < 4; i++) {
    const a = MONTAGE_SHOTS[i]!;
    const b = MONTAGE_SHOTS[i + 4]!;
    const c = MONTAGE_SHOTS[i + 8]!;
    assert.equal(a.surface, b.surface);
    assert.equal(a.surface, c.surface);
    assert.equal(new Set([a.angle, b.angle, c.angle]).size, 3, `${a.surface}: three different angles`);
  }
});

test('menu backdrop: real venue shots exist for every angle and every time of day', () => {
  const times = ['giorno', 'tramonto', 'notte'] as const;
  for (const venue of VENUE_ORDER) {
    for (const shot of MONTAGE_SHOTS.filter((s) => s.surface === venue)) {
      assert.ok(existsSync(`public/${shot.file}`), `missing ${shot.file}`);
    }
    for (const t of times) {
      assert.ok(existsSync(`public/${timeFile(venue, t)}`), `missing ${venue} ${t}`);
    }
    assert.equal(timeFile(venue, 'auto'), angleFile(venue, 'orizzonte'), 'auto uses the venue own-sky horizon shot');
  }
  for (const t of ['auto', ...times] as const) assert.ok(TIME_NOTE[t], `day choice ${t} has a short note`);
  assert.equal(assetUrl('menu/venues/hard-panorama.webp'), '/menu/venues/hard-panorama.webp');
});

test('menu backdrop: 10 s loop, pinned venue+day in Gioca, hidden in pause; slow drift only transform/opacity', () => {
  const backdrop = read('src/ui/backdrop.ts');
  const theme = read('src/ui/theme.css');
  const html = read('index.html');
  assert.ok(backdrop.includes('MENU_SHOT_MS') && backdrop.includes('setInterval') && backdrop.includes('montageIndex'), 'montage advances every 10 s');
  assert.ok(backdrop.includes("state.screen === 'play'") && backdrop.includes('timeFile(state.surface, state.timeOfDay)'), 'Gioca pins venue and time of day');
  assert.ok(backdrop.includes("desired === 'hidden'") && backdrop.includes("state.screen === 'home'"), 'other menus use the montage, pause hides it');
  assert.ok(backdrop.includes('bg-layer') && html.includes('id="menu-backdrop"') && (html.match(/class="bg-layer"/g) ?? []).length === 2, 'two layers cross-fade');
  assert.ok(theme.includes('@keyframes bgDrift') && theme.includes('transform: scale(1.06) translate3d') && theme.includes('animation: bgDrift 12000ms linear both'), 'slow drift with transform only');
  assert.ok(theme.includes('#menu-backdrop .bg-layer.on') && theme.includes('transition: opacity var(--ui-dur-3)'), 'cross-fade with opacity');
  assert.ok(!/transition:[^;]*(?:color|background|width|height|top|left|filter)/.test(theme), 'only transform/opacity transitions in the theme');
  assert.ok(read('src/app/game.ts').includes('backdrop.update({') && read('src/app/game.ts').includes('createMenuBackdrop()'), 'game drives the backdrop from menu changes');
});

test('boot screen: no raw HUD/pairing flash, staged progress, fade out, loading inside index.html', () => {
  const html = read('index.html');
  const theme = read('src/ui/theme.css');
  const boot = read('src/ui/components/boot.ts');
  const game = read('src/app/game.ts');
  assert.ok(html.includes('id="boot"') && html.includes('id="boot-bar"') && html.includes('id="boot-step"'), 'boot screen markup');
  assert.ok(html.indexOf('id="boot"') < html.indexOf('src="/src/main.ts"'), 'boot exists before the app script runs');
  assert.ok(
    html.includes('Critical boot styles') && html.includes('body:not(.pronto) #hud') && html.includes('body:not(.pronto) #pair')
    && html.indexOf('Critical boot styles') < html.indexOf('<body'),
    'critical inline CSS hides raw HUD/pairing before the JS stylesheet arrives (no old-menu flash)',
  );
  assert.ok(theme.includes('body:not(.pronto) #hud,') && theme.includes('body:not(.pronto) #pair,') && theme.includes('body:not(.pronto) #menu-backdrop'), 'raw HUD and pairing panel stay hidden until ready');
  assert.ok(theme.includes('#boot.done') && theme.includes('opacity: 0;') && theme.includes('transition: opacity var(--ui-dur-3) var(--ui-ease);'), 'boot fades out');
  assert.ok(boot.includes("document.body.classList.add('pronto')") && boot.includes('root.hidden = true'), 'ready reveals the game and hides the boot');
  assert.ok(game.includes('createBoot()') && game.includes("boot.progress(0.34, 'Preparo campo, spalti e cielo…')") && game.includes('requestAnimationFrame(() => boot.ready())'), 'game updates the loading stages and fades the boot at the end');
});

test('menu animations and Gioca cards: fade/slide, stagger, venue and day cards, step pills', () => {
  const theme = read('src/ui/theme.css');
  const screen = read('src/ui/screens/menu.ts');
  const nav = read('src/ui/navigation.ts');
  assert.ok(theme.includes('.nav-panel.screen-in .menu-row,') && theme.includes('@keyframes rowIn') && theme.includes('animation-delay: calc(var(--row-i, 0) * 26ms)'), 'rows slide in with stagger');
  assert.ok(theme.includes('.nav-panel.screen-out') && theme.includes('@keyframes navOut') && theme.includes('#menu.closing') && theme.includes('@keyframes menuOut'), 'old panel and menu fade out');
  assert.ok(theme.includes('.venue-grid') && theme.includes('.venue-card.selected') && theme.includes('.day-grid') && theme.includes('.day-card.selected'), 'venue and day cards styled');
  assert.ok(theme.includes('.play-steps') && theme.includes('.play-step.on') && theme.includes('.weather-line') && theme.includes('.match-summary'), 'step pills, weather line and summary styled');
  assert.ok(screen.includes("api.choose(0, s)") && screen.includes("api.choose(0, t)") && screen.includes('play-steps') && screen.includes('Meteo e vento reali'), 'cards pick venue and day directly and show real weather note');
  assert.ok(nav.includes('menuChoose') && nav.includes('choose(row, value)') && nav.includes('makeGhost'), 'navigation wires card choices and fading ghosts');
  assert.ok(screen.includes('renderPlaySteps') && screen.includes("'venue', 'Sede'") && screen.includes("'day', 'Giornata'") && screen.includes("'match', 'Partita'"), 'Gioca steps by priority');
});
