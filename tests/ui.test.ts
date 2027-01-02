// G9 UI-4..UI-8 static checks: modern theme, single CSS variables file, no NES.css/Press Start 2P, UI folders,
// single navigation manager, 44 px targets, reduced motion, pause button and shot card in play.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const read = (p: string): string => readFileSync(p, 'utf8');

test('UI-8: no NES.css or Press Start 2P; ui folders, theme.css and one navigation manager', () => {
  const pkg = JSON.parse(read('package.json')) as { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
  const deps = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
  assert.equal(deps['nes.css'], undefined, 'nes.css removed from package.json');
  assert.equal(deps['@fontsource/press-start-2p'], undefined, 'Press Start 2P removed from package.json');
  const main = read('src/main.ts');
  assert.ok(!main.includes('nes.css') && !main.includes('press-start-2p'), 'main.ts imports no arcade packages');
  assert.ok(main.includes("import './style.css';") && main.includes("import './ui/theme.css';"), 'main.ts loads base HUD and theme');
  assert.ok(existsSync('src/ui/theme.css') && existsSync('src/ui/components/dom.ts') && existsSync('src/ui/components/cursor.ts'), 'theme and components exist');
  assert.ok(existsSync('src/ui/screens/menu.ts') && existsSync('src/ui/screens/controls.ts') && existsSync('src/ui/screens/character.ts'), 'screens folder exists');
  assert.ok(existsSync('src/ui/navigation.ts'), 'single navigation manager exists');
  assert.ok(!existsSync('src/ui/creatorView.ts') && !existsSync('src/ui/trainingView.ts'), 'old dead views removed');
  const menuView = read('src/ui/menuView.ts');
  assert.ok(menuView.includes('createNavigation') && !menuView.includes('document.createElement'), 'menuView only wraps the single navigation manager');
  assert.ok(!read('src/ui/theme.css').includes('nes-'), 'no NES.css classes in the theme');
  assert.ok(!read('src/style.css').includes('nes-'), 'no NES.css classes in the HUD stylesheet');
  const app = [
    read('src/app/game.ts'),
    ...['camera/liveCamera.ts', 'input/router.ts', 'replay/replay.ts', 'ui/navigation.ts'].map((f) => read(`src/${f}`)),
  ].join('\n');
  assert.ok(app.includes("from '../ui/screens/character.ts'"), 'game uses the Personaggio screen from screens/');
});

test('UI-4: free fonts with verified licence, two weights, translucent dark panels, one accent, CSS variables in one file', () => {
  const theme = read('src/ui/theme.css');
  const style = read('src/style.css');
  const credits = read('assets/CREDITS.md');
  for (const f of ['fraunces-latin.woff2', 'fraunces-latin-ext.woff2', 'schibsted-grotesk-latin.woff2', 'schibsted-grotesk-latin-ext.woff2']) {
    assert.ok(existsSync(`public/fonts/${f}`), `${f} font file present`);
  }
  assert.ok(!existsSync('public/fonts/anybody-latin.woff2'), 'old Anybody files removed');
  assert.ok(credits.includes('Fraunces') && credits.includes('Schibsted Grotesk') && credits.includes('Open Font License'), 'font licences recorded in assets/CREDITS.md');
  assert.ok(credits.includes('NES.css') === false || credits.includes('rimoss'), 'NES.css no longer an active credit');
  assert.equal((style.match(/:root\s*\{/g) ?? []).length, 0, 'style.css has no :root variables');
  assert.equal((style.match(/@font-face/g) ?? []).length, 0, 'style.css has no @font-face');
  assert.equal((theme.match(/:root\s*\{/g) ?? []).length, 1, 'all CSS variables live in src/ui/theme.css');
  assert.equal((theme.match(/@font-face/g) ?? []).length, 4, 'latin and latin-ext faces for Fraunces and Schibsted Grotesk in theme.css');
  assert.ok(theme.includes('--font-display: "Fraunces"') && theme.includes('--font: "Schibsted Grotesk"'), 'editorial display face and clean UI face');
  assert.ok(!theme.includes('Anybody'), 'Anybody no longer used');
  assert.ok(theme.includes('--ui-weight: 500;') && theme.includes('--ui-weight-strong: 800;'), 'two weights: 500 and 800');
  assert.ok(!/font-weight:\s*(?:400|600|700)\b/.test(theme), 'theme uses only the two weights');
  assert.ok(theme.includes('--ui-panel: rgba(') && theme.includes('backdrop-filter: var(--ui-blur);'), 'translucent dark panel');
  assert.ok(theme.includes('--ui-accent: #d9e353;'), 'one accent colour');
  assert.ok(theme.includes('--ui-dur-1: 120ms;') && theme.includes('--ui-dur-2: 180ms;') && theme.includes('--ui-dur-3: 280ms;'), '120/180/280 ms durations');
  assert.ok(!/transition:[^;]*(?:color|background|width|height|top|left|filter)/.test(theme), 'transitions animate only transform and opacity');
});

test('UI-5/UI-6: spring cursor, 44 px targets, touch/mouse/keyboard/gamepad/phone, reduced motion', () => {
  const theme = read('src/ui/theme.css');
  const nav = read('src/ui/navigation.ts');
  const cursor = read('src/ui/components/cursor.ts');
  assert.ok(cursor.includes('CURSOR_SETTLE_MS = 180') && cursor.includes('springCursor'), 'damped spring cursor about 180 ms');
  assert.ok(nav.includes("root.addEventListener") === false && nav.includes("addEventListener('click'") === false, 'rows and buttons are wired by the screens');
  assert.ok(read('src/ui/screens/menu.ts').includes("addEventListener('click'"), 'pointer and touch clicks work on rows and arrows');
  assert.ok(theme.includes('--ui-tap: 48px;') && theme.includes('min-height: 52px;') && theme.includes('width: var(--ui-tap);'), 'tap targets at least 44 px');
  assert.ok(theme.includes('@media (prefers-reduced-motion: reduce)') && theme.includes('body.riduci-movimento'), 'reduced motion honoured in CSS');
  assert.ok(nav.includes('prefersReducedMotion()') && nav.includes('state?.settings.reducedMotion === true'), 'reduced motion snaps the cursor');
  const game = read('src/app/game.ts');
  assert.ok(game.includes("document.body.classList.toggle('riduci-movimento', s.reducedMotion === true);"), 'reduced motion setting applies to the page');
  assert.ok(game.includes("motion: !uiSettings.reducedMotion"), 'reduced motion stops the Home camera orbit');
  assert.ok(game.includes('if (!uiSettings.reducedMotion) cam.shotShake.kick(sf.cameraKick);'), 'reduced motion skips camera shake');
  const router = read('src/input/router.ts');
  assert.ok(router.includes('menuView.key(mk)') && router.includes('routePadEvents'), 'keyboard and gamepad drive the same menu keys');
  assert.ok(game.includes("onKey: (k) => (creatorView.open ? creatorView.key(k) : menuView.key(k))"), 'phone Menu TV keys drive the same menu keys');
});

test('UI-1/UI-2/UI-3: centred glass menu over venue clips, Gioca remembers choices, Pausa and Impostazioni required entries', () => {
  const game = read('src/app/game.ts');
  const live = read('src/camera/liveCamera.ts');
  const theme = read('src/ui/theme.css');
  const menu = read('src/ui/menu.ts');
  assert.ok(live.includes('applyMenuOrbit(camera, opts.menuT, opts.motion !== false)'), 'Home uses the slow orbit camera');
  assert.ok(theme.includes('#menu {') && theme.includes('justify-content: center') && theme.includes('align-items: center'), 'menu block is centred on screen');
  assert.ok(theme.includes('backdrop-filter: var(--ui-blur)') && theme.includes('.bg-layer') && !theme.includes('bgDrift'), 'blurred moving background, no zoom drift');
  assert.ok(!theme.includes('justify-content: flex-start') && !theme.includes('linear-gradient(90deg'), 'no left column gradient');
  assert.ok(theme.includes('body.personaggio #pair') && read('src/ui/screens/character.ts').includes("classList.add('personaggio')"), 'creator hides the pairing QR while open');
  assert.ok(game.includes('setSkyTime(startChoices.timeOfDay);'), 'time of day applies to sky and lights');
  assert.ok(game.includes('choicesFromQuery(location.search, loadPlayChoices())') && menu.includes('?avvia') === false, 'saved choices load before URL parameters');
  assert.ok(game.includes('storePlayChoices(use);') && read('src/app/settings.ts').includes('PLAY_KEY'), 'Gioca choices are stored');
  assert.ok(game.includes("if (use.surface !== surface || use.timeOfDay !== startChoices.timeOfDay || use.opponent !== startChoices.opponent)"), 'court, time of day and opponent reload the venue/models');
  assert.ok(game.includes("cmd === 'new-match'") && game.includes("cmd === 'quit'") && game.includes('menuView.openHome(currentChoices(), uiSettings);'), 'Pausa: new match and exit to Home');
  assert.ok(game.includes('if (uiSettings.replay) {'), 'Replay setting controls automatic replays');
});

test('UI-7: in play only scoreboard, pause button, shot card, point outcome and timing circle', () => {
  const html = read('index.html');
  const theme = read('src/ui/theme.css');
  const ingame = read('src/ui/ingame.ts');
  const game = read('src/app/game.ts');
  assert.ok(html.includes('id="pause-btn"') && html.includes('id="pause-btn" type="button"') === false || html.includes('id="pause-btn" type="button" aria-label="Pausa"'), 'pause button top-right in the HUD');
  assert.ok(html.includes('id="shot-note"') && html.includes('id="shot-name"') && html.includes('id="shot-quality"') && html.includes('id="shot-speed"'), 'shot card with shot name, quality and km/h');
  assert.ok(ingame.includes("document.querySelector<HTMLElement>('#shot-speed')") && ingame.includes('`${fxHit.speedKmh} km/h`'), 'shot card shows km/h');
  assert.ok(game.includes('name: shotName') && game.includes('SHOT_NAMES[e.shot]') && game.includes("flat: 'Piatto'") && game.includes("tweener: 'Colpo fra le gambe'") && game.includes("strokeNow === 'forehandStretch' && (e.shot === 'topspin' || e.shot === 'flat')") && game.includes("'Dritto in allungo'"), 'shot card gets the real shot name (volley, smash, tweener) and speed from the hit event; «Dritto in allungo» only for a stretched topspin or flat');
  assert.ok(theme.includes('body.playing .sb-clock,') && theme.includes('body.playing #server,') && theme.includes('body.playing #speed,') && theme.includes('body.playing #bottombar,') && theme.includes('body.playing #pair {'), 'clean play HUD hides clock, server line, speed, bottom bar and phone panel');
  assert.ok(!/body\.playing[^{]*#message/.test(theme), 'point outcome stays visible in play');
  assert.ok(theme.includes('#shot-note {') && theme.includes('bottom: 3.2vh;'), 'shot card bottom-left like the reference (top-right in portrait)');
  assert.ok(theme.includes('body.playing #pause-btn {') && theme.includes('display: grid;'), 'pause button visible in play');
  assert.ok(theme.includes('body.playing #serve-hint {') && theme.includes('display: none;'), 'no instruction pill in play');
  assert.ok(game.includes("document.querySelector<HTMLButtonElement>('#pause-btn')?.addEventListener('click'"), 'pause button opens the Pausa menu');
  assert.ok(game.includes('shotCues.update({') && game.includes('liveCues = !replay && !menuView.open && !creatorView.open'), 'timing circle visible only in live play');
});
