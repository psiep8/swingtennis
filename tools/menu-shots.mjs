// G9 menu card thumbnails: real in-game stills of the four venues.
// Per venue: panorama / orizzonte / lato with the venue's own sky, plus the 12 Gioca day-card thumbnails
// (venue × giorno/tramonto/notte) captured from the live scene with the real sky, stars and floodlights.
// The moving Home/Sede backdrops come from tools/menu-videos.mjs.
// Uses the running dev server and Edge headless.
// Uso: node tools/menu-shots.mjs [http://127.0.0.1:5173/] [public/menu/venues] [hard|clay|grass|indoor|''] [giornata]
// Scrive PNG 1600x900: dopo, python tools/menu-webp.py converte in WebP 640 px e toglie i PNG.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const BASE = process.argv[2] || 'http://127.0.0.1:5173/';
const OUT = resolve(process.argv[3] || 'public/menu/venues');
const ONLY = (process.argv[4] || '').toLowerCase();
const ONLY_DAY = (process.argv[5] || '').toLowerCase() === 'giornata';
mkdirSync(OUT, { recursive: true });
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9300 + Math.floor(Math.random() * 400);
const profile = resolve(process.env.TEMP || '.', `edge-menu-${PORT}`);
spawn(EDGE, [
  '--headless=new', '--no-first-run', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist',
  '--hide-scrollbars', '--force-device-scale-factor=1', `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${profile}`, '--window-size=1600,900', 'about:blank',
], { stdio: 'ignore', detached: true }).unref();

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function json(path) {
  for (let i = 0; i < 100; i++) {
    try { return await (await fetch(`http://127.0.0.1:${PORT}${path}`)).json(); } catch { await sleep(250); }
  }
  throw new Error('Edge non risponde');
}
await json('/json/version');
const list = await json('/json/list');
let tab = list.find((t) => t.type === 'page');
if (!tab) tab = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0;
const pending = new Map();
const errors = [];
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.method === 'Runtime.exceptionThrown') {
    const d = m.params?.exceptionDetails;
    errors.push([d?.text, String(d?.exception?.description ?? '').split('\n')[0].slice(0, 180)].join(' '));
  }
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
};
const send = (method, params = {}) => new Promise((r) => {
  const n = ++id;
  pending.set(n, r);
  ws.send(JSON.stringify({ id: n, method, params }));
});
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.text + ' ' + (r.result.exceptionDetails.exception?.description ?? ''));
  return r.result?.result?.value;
};
const waitFor = async (expr, ms) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try { if (await evaluate(expr)) return true; } catch { /* page loading */ }
    await sleep(500);
  }
  return false;
};
await send('Page.enable');
await send('Runtime.enable');

// Same three angle shots for every venue; id in the file name picks the venue.
const SHOTS = [
  { name: 'panorama', kind: 'venue', u: 0.5 },
  { name: 'orizzonte', kind: 'horizon' },
  { name: 'lato', kind: 'gradoni', u: 0.5 },
];
const VENUES = ['hard', 'clay', 'grass', 'indoor'].filter((id) => !ONLY || id === ONLY);

// Camera for one menu still (JS code run in the page, with cams/venues/cam/at in scope).
// Hard panorama/day: inside-bowl view (full court and two rings, no fake skyline).
// Grass panorama/day: replay TV camera (court, stands, clock tower, no tower in front).
const cameraFor = (venue, kind, u = 0.5) => {
  if (kind === 'venue') {
    if (venue === 'hard') return 'cam.fov = 50; cam.updateProjectionMatrix(); cam.position.set(0, 20, 26); cam.lookAt(-4, 2, -4);';
    if (venue === 'grass') return "cams.applyReplayCamera(cam, 'tv', at, 0.5);";
    return `cams.applyReplayCamera(cam, 'venue', at, ${u}, venues.VENUES[${JSON.stringify(venue)}].overview);`;
  }
  if (kind === 'gradoni') return `cams.applyReplayCamera(cam, 'gradoni', at, ${u});`;
  if (kind === 'horizon') return 'cam.fov = 42; cam.updateProjectionMatrix(); cam.position.set(-23, 6.8, 14.5); cam.lookAt(13, 2.8, -6);';
  if (kind === 'day') {
    // Sunset/night cards: hard uses its TV replay camera (never a roof slab); others use the tuned free camera.
    if (venue === 'hard') return "cams.applyReplayCamera(cam, 'tv', at, 0.5);";
    return 'cam.fov = 42; cam.updateProjectionMatrix(); cam.position.set(-24.2, 7.3, 15.2); cam.lookAt(12.0, 3.2, -5.5);';
  }
  throw new Error(`cameraFor: unknown kind ${kind}`);
};

for (const venue of VENUES) {
  if (!ONLY_DAY) for (const shot of SHOTS) {
    const q = new URLSearchParams({ avvio: '1', qualita: 'media', superficie: venue });
    const url = `${BASE}?${q.toString()}`;
    const t0 = Date.now();
    await send('Page.navigate', { url });
    const ready = await waitFor('!!(window.menu && window.renderer && window.match && window.menu.open === false && window.views)', 120000);
    if (!ready) { console.log('TIMEOUT', venue, shot.name); continue; }
    await sleep(2200);
    const file = join(OUT, `${venue}-${shot.name}.webp`);
    const res = await evaluate(`(async () => {
      document.querySelectorAll('#hud,#pair,#menu,#creator,#message,#training,#shot-tint,#wind-arrow,#replay-banner,#replay-btn,#views,#regia-btn,#hint').forEach((n) => { n.style.display = 'none'; });
      window.renderer.setAnimationLoop(null);
      // Unused venue: no players, ball, officials, contact shadows or field indicators.
      if (window.views?.player?.root) window.views.player.root.visible = false;
      if (window.views?.ai?.root) window.views.ai.root.visible = false;
      window.views?.ball?.setVisible?.(false);
      if (window.aimMark) window.aimMark.visible = false;
      const contact = window.scene.getObjectByName('contact-shadows');
      if (contact) contact.visible = false;
      window.scene.traverse((o) => {
        if (o.name === 'umpire' || o.name.startsWith('judge-') || o.name === 'courtProp-ballkid-a' || o.name === 'courtProp-ballkid-b') o.visible = false;
      });
      window.shotCues?.update({ show: false, mode: 'none', feetX: 0, feetZ: 0, ring: { show: false }, arc: { show: false, power: 0 }, reticle: { show: false }, flash: null });
      const cams = await import('/src/render/cameras.ts');
      const venues = await import('/src/render/venues/index.ts');
      const cam = window.camera;
      const m = window.match;
      const at = { playerX: m.playerX, playerZ: m.playerZ, ball: { x: 0, y: 1, z: 0 } };
      ${cameraFor(venue, shot.kind, shot.u)}
      cam.updateMatrixWorld(true);
      window.post.render();
      return 'ok';
    })()`);
    await sleep(350);
    const png = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(file.replace(/\.webp$/, '.png'), Buffer.from(png.result.data, 'base64'));
    console.log('SCATTO', venue, shot.name, res, `${((Date.now() - t0) / 1000).toFixed(1)}s`);
  }
}
// Gioca → Giornata cards: one live frame per venue and time of day (same seed as the old clips: varied sky).
const TIMES = ['giorno', 'tramonto', 'notte'];
for (const venue of VENUES) {
  for (const time of TIMES) {
    const q = new URLSearchParams({ avvio: '1', qualita: 'media', superficie: venue, ora: time, meteo: 'variabile', seedmeteo: '7' });
    const t0 = Date.now();
    await send('Page.navigate', { url: `${BASE}?${q.toString()}` });
    const ready = await waitFor(`(() => { try { return window.surface === ${JSON.stringify(venue)} && document.body.classList.contains('pronto') && window.menu.open === false && !!window.views; } catch { return false; } })()`, 120000);
    if (!ready) { console.log('TIMEOUT', venue, time); continue; }
    await sleep(1800);
    await evaluate(`(async () => {
      document.querySelectorAll('#hud,#pair,#menu,#creator,#message,#training,#shot-tint,#wind-arrow,#boot,#replay-banner,#replay-btn,#views,#regia-btn,#hint').forEach((n) => { n.style.display = 'none'; });
      window.renderer.setAnimationLoop(null);
      // Unused venue: hide players, ball, contact shadows and field indicators.
      if (window.views?.player?.root) window.views.player.root.visible = false;
      if (window.views?.ai?.root) window.views.ai.root.visible = false;
      window.views?.ball?.setVisible?.(false);
      if (window.aimMark) window.aimMark.visible = false;
      const contact = window.scene.getObjectByName('contact-shadows');
      if (contact) contact.visible = false;
      // No match officials on court either: seated umpire, line judges and ball kids.
      window.scene.traverse((o) => {
        if (o.name === 'umpire' || o.name.startsWith('judge-') || o.name === 'courtProp-ballkid-a' || o.name === 'courtProp-ballkid-b') o.visible = false;
      });
      window.shotCues?.update({ show: false, mode: 'none', feetX: 0, feetZ: 0, ring: { show: false }, arc: { show: false, power: 0 }, reticle: { show: false }, flash: null });
      const cams = await import('/src/render/cameras.ts');
      const venues = await import('/src/render/venues/index.ts');
      const cam = window.camera;
      const m = window.match;
      const at = { playerX: m.playerX, playerZ: m.playerZ, ball: { x: 0, y: 1, z: 0 } };
      ${cameraFor(venue, time === 'giorno' ? 'venue' : 'day')}
      cam.updateMatrixWorld(true);
      window.post.render();
      return 'ok';
    })()`);
    await sleep(350);
    const png = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(OUT, `${venue}-${time}.png`), Buffer.from(png.result.data, 'base64'));
    console.log('GIORNATA', venue, time, `${((Date.now() - t0) / 1000).toFixed(1)}s`);
  }
}
console.log('ERRORI:', JSON.stringify(errors.slice(0, 5)));
await send('Browser.close').catch(() => {});
ws.close();
process.exit(0);
