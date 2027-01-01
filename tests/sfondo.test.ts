// G9 UI-1/UI-2: menu backdrop — real TV clips of all four venues in a 10 s loop, pinned venue in Gioca → Sede,
// live 3D scene in Giornata/Partita (real forecast weather), low blur, narrow QR layout, modern boot screen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import {
  MONTAGE_SHOTS, MENU_SHOT_MS, TIME_NOTE, VENUE_INFO, VENUE_ORDER,
  angleFile, assetUrl, montageAt, montageIndexAt, posterFile, thumbFile, tvFile,
} from '../src/ui/venues.ts';

const read = (p: string): string => readFileSync(p, 'utf8');
const isMp4 = (p: string): boolean => {
  const b = readFileSync(p);
  // MP4 with ftyp before moov (faststart) and H.264 avc1 sample entry, no AV1 (av01): every browser and TV can play it.
  return b.length > 250_000 && b.subarray(4, 8).toString('latin1') === 'ftyp'
    && b.subarray(0, 65_536).includes(Buffer.from('moov')) && b.subarray(0, 65_536).includes(Buffer.from('avc1'))
    && !b.subarray(0, 65_536).includes(Buffer.from('av01'));
};

test('menu backdrop: all 4 venues in loop, one TV clip every 10 s, three day choices with notes', () => {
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
  for (const t of ['giorno', 'tramonto', 'notte'] as const) assert.ok(TIME_NOTE[t], `day choice ${t} has a short note`);
  assert.equal('auto' in TIME_NOTE, false, 'no «Come la sede» choice any more');
});

test('menu backdrop: 4 moving H.264 MP4 TV clips, light and without AV1, no duplicated day clips; thumbnails exist', () => {
  let totalBytes = 0;
  for (const venue of VENUE_ORDER) {
    assert.equal(posterFile(venue), angleFile(venue, VENUE_INFO[venue].cardAngle));
    const clip = `public/${tvFile(venue)}`;
    assert.ok(clip.endsWith('-tv.mp4'), `${venue}: MP4 clip, no AV1 WebM`);
    assert.ok(existsSync(clip) && isMp4(clip), `missing or invalid H.264 MP4 TV clip ${clip}`);
    assert.equal(existsSync(`public/menu/venues/${venue}-tv.webm`), false, `${venue}: old AV1 WebM removed`);
    const size = statSync(clip).size;
    assert.ok(size <= 6_000_000, `${venue}: clip stays under 6 MB (${Math.round(size / 1024)} KB)`);
    totalBytes += size;
    for (const angle of ['panorama', 'orizzonte', 'lato'] as const) {
      assert.ok(existsSync(`public/${angleFile(venue, angle)}`), `missing ${angle} thumbnail for ${venue}`);
    }
    for (const t of ['giorno', 'tramonto', 'notte'] as const) {
      assert.ok(existsSync(`public/${thumbFile(venue, t)}`), `missing day thumbnail ${venue} ${t}`);
      const dayClip = `public/menu/venues/${venue}-${t}-tv.mp4`;
      assert.equal(existsSync(dayClip), false, `day clip ${dayClip} is no longer used: Giornata shows the live scene`);
    }
  }
  assert.ok(totalBytes <= 24_000_000, `all 4 clips together stay light (${(totalBytes / 1_000_000).toFixed(1)} MB)`);
  assert.equal(assetUrl(tvFile('hard')), '/menu/venues/hard-tv.mp4');
  assert.equal(statSync(`public/${tvFile('hard')}`).isFile(), true);
});

test('menu backdrop: clips in Home, pinned venue in Sede, hidden for the live Giornata/Partita preview, reduced motion pauses', () => {
  const backdrop = read('src/ui/backdrop.ts');
  const theme = read('src/ui/theme.css');
  const html = read('index.html');
  const game = read('src/app/game.ts');
  assert.ok((html.match(/<video class="bg-layer"/g) ?? []).length === 2 && html.includes('id="menu-backdrop"'), 'two video layers');
  assert.ok(backdrop.includes('MENU_SHOT_MS') && backdrop.includes('setInterval') && backdrop.includes('montageIndex'), 'montage advances every 10 s');
  assert.ok(backdrop.includes("state.screen === 'play'") && backdrop.includes('isLivePlayPreview(state.screen, state.playStep)'), 'Giornata/Partita use the live scene instead of clips');
  assert.ok(backdrop.includes('tvFile(state.surface)') && !backdrop.includes('timeFile'), 'Sede pins the chosen venue clip only');
  assert.ok(backdrop.includes("desired === 'hidden'") && backdrop.includes("state.screen === 'home'"), 'other menus use the montage, pause hides it');
  assert.ok(backdrop.includes('.play()') && backdrop.includes('.pause()'), 'clips play and pause');
  assert.ok(backdrop.includes('state.reducedMotion') && game.includes('reducedMotion: change.reducedMotion'), 'Riduci movimento pauses the montage');
  assert.ok(game.includes('playStep: change.playStep') && game.includes('createMenuBackdrop()'), 'game passes the Gioca step to the backdrop');
  assert.ok(theme.includes('#menu-backdrop .bg-layer') && theme.includes('object-fit: cover;') && theme.includes('transition: opacity var(--ui-dur-3)'), 'video fills the frame and cross-fades with opacity');
  assert.ok(!theme.includes('bgDrift') && !theme.includes('scale(1.06) translate3d'), 'no zoom/drift on the venue footage');
  assert.ok(!/transition:[^;]*(?:color|background|width|height|top|left|filter)/.test(theme), 'only transform/opacity transitions in the theme');
});

test('menu blur: minimal glass blur so the venue behind the panel stays readable', () => {
  const theme = read('src/ui/theme.css');
  assert.ok(theme.includes('--ui-blur: blur(2px) saturate(1.02);'), 'menu glass blurs only 2 px');
  assert.ok(theme.includes('backdrop-filter: var(--ui-blur);'), 'panels use the shared blur variable');
  assert.equal(theme.includes('blur(10px)'), false, 'no strong entrance blur left');
  assert.equal(theme.includes('blur(16px)'), false, 'no older strong glass blur left');
  const backdrop = read('index.html');
  assert.ok(!backdrop.includes('blur(16px)') && !backdrop.includes('blur(10px)'), 'boot screen uses no strong blur either');
});

test('narrow layout under 900 px: QR sits outside the card, never overlapping the menu', () => {
  const html = read('index.html');
  const theme = read('src/ui/theme.css');
  assert.ok(html.indexOf('id="pair"') < html.indexOf('id="menu"'), 'pairing panel comes before the menu, so the sibling selector works');
  assert.equal(theme.includes('~ #menu #menu['), false, 'no broken duplicate-ID selector');
  const css = theme.replace(/\r/g, '');
  const block = css.slice(css.indexOf('@media (max-width: 900px)'), css.indexOf('@media (max-width: 760px)'));
  assert.ok(block.length > 200, 'narrow media block exists');
  assert.ok(block.includes('#pair:not(.collapsed) ~ #menu') && block.includes('padding-bottom: 190px;'), 'menu leaves room for the open QR bar');
  assert.ok(block.includes('#pair:not(.collapsed) ~ #menu .nav-panel') && block.includes('max-height: calc(100vh - 202px);'), 'panel height stops above the QR bar');
  assert.ok(block.includes('#pair {\n    top: auto;\n    right: 12px;\n    bottom: 12px;\n    left: 12px;'), 'QR panel becomes a bottom bar');
  assert.ok(block.includes('grid-template-columns: 84px minmax(0, 1fr);') && block.includes('width: 84px !important;') && block.includes('height: 84px !important;'), 'compact square 84 px QR beside the text');
  assert.ok(block.includes('#pair.collapsed') && block.includes('right: 12px;\n    left: auto;'), 'collapsed pill stays bottom-right');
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

test('menu animations and Gioca cards: dissolve, stagger, venue and day cards, step pills, forecast line', () => {
  const theme = read('src/ui/theme.css');
  const screen = read('src/ui/screens/menu.ts');
  const nav = read('src/ui/navigation.ts');
  assert.ok(theme.includes('.nav-panel.screen-in .menu-row,') && theme.includes('@keyframes rowIn') && theme.includes('animation-delay: calc(var(--row-i, 0) * 18ms)'), 'rows fade in with stagger');
  assert.ok(theme.includes('@keyframes navIn') && theme.includes('filter: blur(4px)') && !theme.includes('translate3d(-14px'), 'new screen dissolves from a slight blur, no left slide');
  assert.ok(theme.includes('.nav-panel.screen-out') && theme.includes('@keyframes navOut') && theme.includes('#menu.closing') && theme.includes('@keyframes menuOut'), 'old panel and menu dissolve out');
  assert.ok(theme.includes('.venue-grid') && theme.includes('.venue-card.selected') && theme.includes('.day-grid') && theme.includes('.day-card.selected'), 'venue and day cards styled');
  assert.ok(theme.includes('.play-steps') && theme.includes('.play-step.on') && theme.includes('.weather-line') && theme.includes('.match-summary'), 'step pills, weather line and summary styled');
  assert.ok(screen.includes('api.choose(0, s)') && screen.includes('api.choose(0, t)') && screen.includes('play-steps') && screen.includes('forecastText(forecast)') && screen.includes('weather-title'), 'cards pick venue and day directly and show the real forecast line');
  assert.ok(nav.includes('menuChoose') && nav.includes('choose(row, value)') && nav.includes('makeGhost'), 'navigation wires card choices and fading ghosts');
  assert.ok(nav.includes("m.screen === 'play' ? opts.forecast?.(m.choices) ?? null : null"), 'forecast is computed only in Gioca');
  assert.ok(screen.includes('renderPlaySteps') && screen.includes("'venue', 'Sede'") && screen.includes("'day', 'Giornata'") && screen.includes("'match', 'Partita'"), 'Gioca steps by priority');
});
