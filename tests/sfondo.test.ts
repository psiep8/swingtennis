// G9 UI-1/UI-2: menu backdrop — real TV clips of all four venues in a 10 s loop, day clips, modern boot
// screen that hides raw HUD/pairing, Gioca cards and dissolve/blur animations.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import {
  MONTAGE_SHOTS, MENU_SHOT_MS, TIME_NOTE, VENUE_INFO, VENUE_ORDER,
  angleFile, assetUrl, montageAt, montageIndexAt, posterFile, thumbFile, timeFile, tvFile,
} from '../src/ui/venues.ts';

const read = (p: string): string => readFileSync(p, 'utf8');
const isWebm = (p: string): boolean => {
  const b = readFileSync(p);
  // Real VP9 clips: EBML header and at least 250 KB (dark night clips compress smaller than 500 KB).
  return b.length > 250_000 && b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3;
};

test('menu backdrop: all 4 venues in loop, one TV clip every 10 s, day clips for every venue', () => {
  assert.equal(MENU_SHOT_MS, 10000);
  assert.equal(MONTAGE_SHOTS.length, 4, 'one TV clip per venue');
  assert.deepEqual(MONTAGE_SHOTS.map((s) => s.surface), VENUE_ORDER);
  assert.deepEqual([...VENUE_ORDER], ['hard', 'clay', 'grass', 'indoor']);
  for (const venue of VENUE_ORDER) {
    assert.ok(VENUE_INFO[venue].name.length > 3 && VENUE_INFO[venue].place.length > 3, `${venue}: invented name and place`);
    assert.ok(!/napoli|roma|milano|londra|parigi|new york|wimbledon|roland|us open|australian/i.test(VENUE_INFO[venue].place), 'no real venue or city names');
  }
  assert.equal(montageIndexAt(0), 0);
  assert.equal(montageIndexAt(9999), 0);
  assert.equal(montageIndexAt(10000), 1);
  assert.equal(montageAt(10000).surface, 'clay', 'every 10 s the venue changes');
  assert.equal(montageAt(20000).surface, 'grass');
  assert.equal(montageAt(30000).surface, 'indoor');
  assert.equal(montageIndexAt(39999), 3);
  assert.equal(montageIndexAt(40000), 0, 'after the fourth venue the loop starts again');
  for (const t of ['auto', 'giorno', 'tramonto', 'notte'] as const) assert.ok(TIME_NOTE[t], `day choice ${t} has a short note`);
});

test('menu backdrop: real moving TV clips (WebM) and card thumbnails exist for every venue and day', () => {
  for (const venue of VENUE_ORDER) {
    assert.equal(timeFile(venue, 'auto'), tvFile(venue));
    assert.equal(thumbFile(venue, 'auto'), angleFile(venue, 'orizzonte'));
    assert.equal(posterFile(venue), angleFile(venue, VENUE_INFO[venue].cardAngle));
    const clip = `public/${tvFile(venue)}`;
    assert.ok(existsSync(clip) && isWebm(clip), `missing or too small TV clip ${clip}`);
    for (const angle of ['panorama', 'orizzonte', 'lato'] as const) {
      assert.ok(existsSync(`public/${angleFile(venue, angle)}`), `missing ${angle} thumbnail for ${venue}`);
    }
    for (const t of ['giorno', 'tramonto', 'notte'] as const) {
      const dayClip = `public/${timeFile(venue, t)}`;
      assert.ok(existsSync(dayClip) && isWebm(dayClip), `missing or too small day clip ${dayClip}`);
      assert.ok(existsSync(`public/${thumbFile(venue, t)}`), `missing day thumbnail ${venue} ${t}`);
      assert.equal(posterFile(venue, t), thumbFile(venue, t));
    }
  }
  assert.equal(assetUrl(tvFile('hard')), '/menu/venues/hard-tv.webm');
  assert.equal(statSync(`public/${tvFile('hard')}`).isFile(), true);
});

test('menu backdrop: <video> layers cross-fade, no zoom/drift, pinned venue+day, hidden in pause, reduced motion pauses', () => {
  const backdrop = read('src/ui/backdrop.ts');
  const theme = read('src/ui/theme.css');
  const html = read('index.html');
  assert.ok((html.match(/<video class="bg-layer"/g) ?? []).length === 2 && html.includes('id="menu-backdrop"'), 'two video layers');
  assert.ok(backdrop.includes('MENU_SHOT_MS') && backdrop.includes('setInterval') && backdrop.includes('montageIndex'), 'montage advances every 10 s');
  assert.ok(backdrop.includes("state.screen === 'play'") && backdrop.includes('timeFile(state.surface, state.timeOfDay)'), 'Gioca pins venue and time of day');
  assert.ok(backdrop.includes("desired === 'hidden'") && backdrop.includes("state.screen === 'home'"), 'other menus use the montage, pause hides it');
  assert.ok(backdrop.includes('.play()') && backdrop.includes('.pause()'), 'clips play and pause');
  assert.ok(backdrop.includes('state.reducedMotion') && read('src/app/game.ts').includes('reducedMotion: change.reducedMotion'), 'Riduci movimento pauses the montage');
  assert.ok(theme.includes('#menu-backdrop .bg-layer') && theme.includes('object-fit: cover;') && theme.includes('transition: opacity var(--ui-dur-3)'), 'video fills the frame and cross-fades with opacity');
  assert.ok(!theme.includes('bgDrift') && !theme.includes('scale(1.06) translate3d'), 'no zoom/drift on the venue footage');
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

test('menu animations and Gioca cards: dissolve/blur, stagger, venue and day cards, step pills', () => {
  const theme = read('src/ui/theme.css');
  const screen = read('src/ui/screens/menu.ts');
  const nav = read('src/ui/navigation.ts');
  assert.ok(theme.includes('.nav-panel.screen-in .menu-row,') && theme.includes('@keyframes rowIn') && theme.includes('animation-delay: calc(var(--row-i, 0) * 18ms)'), 'rows fade in with stagger');
  assert.ok(theme.includes('@keyframes navIn') && theme.includes('filter: blur(10px)') && !theme.includes('translate3d(-14px'), 'new screen dissolves from blur, no left slide');
  assert.ok(theme.includes('.nav-panel.screen-out') && theme.includes('@keyframes navOut') && theme.includes('#menu.closing') && theme.includes('@keyframes menuOut'), 'old panel and menu dissolve out');
  assert.ok(theme.includes('.venue-grid') && theme.includes('.venue-card.selected') && theme.includes('.day-grid') && theme.includes('.day-card.selected'), 'venue and day cards styled');
  assert.ok(theme.includes('.play-steps') && theme.includes('.play-step.on') && theme.includes('.weather-line') && theme.includes('.match-summary'), 'step pills, weather line and summary styled');
  assert.ok(screen.includes('api.choose(0, s)') && screen.includes('api.choose(0, t)') && screen.includes('play-steps') && screen.includes('Meteo e vento reali'), 'cards pick venue and day directly and show real weather note');
  assert.ok(nav.includes('menuChoose') && nav.includes('choose(row, value)') && nav.includes('makeGhost'), 'navigation wires card choices and fading ghosts');
  assert.ok(screen.includes('renderPlaySteps') && screen.includes("'venue', 'Sede'") && screen.includes("'day', 'Giornata'") && screen.includes("'match', 'Partita'"), 'Gioca steps by priority');
});
