// G9 menu backdrops: real in-game TV footage of the four venues, recorded frame by frame in FULL HD.
// Home / Sede: 4 clips (10 s each, loop matches MENU_SHOT_MS) with 3 camera shots and hard TV cuts (one per venue).
// 1/1/2027: the old MediaRecorder capture (1280x720, ~1 Mbps VP9, variable timestamps) looked blurry. Now every
// frame is rendered offline at 1920x1080, 30 fps exact, saved as a high-quality JPEG and encoded by ffmpeg to
// H.264 MP4 (libx264, High@4.0, 2-pass 3.5 Mbps, yuv420p, BT.709 primaries/transfer/matrix, faststart, 30 fps): sharp clips with the same
// camera moves and the same empty venue, about 4.4 MB each instead of 6-18 MB AV1 WebM, and every browser and TV
// plays H.264 without needing AV1. Output: public/menu/venues/{venue}-tv.mp4.
// The recorded venue is EMPTY and unused: players, ball, aim ring and every in-field indicator are hidden before
// recording, and no HUD/menu element is in frame. Gioca → Giornata shows the live 3D scene.
// Uses the running dev server and Edge headless.
// Dopo: node tools/menu-shots.mjs <base> <out> <venue|''> giornata e python tools/menu-webp.py rifanno le miniature.
// Uso: node tools/menu-videos.mjs [http://127.0.0.1:5173/] [hard|clay|grass|indoor] [hard-tv|clay-tv|...]
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const BASE = process.argv[2] || 'http://127.0.0.1:5173/';
const ONLY_VENUE = (process.argv[3] || '').toLowerCase();
const ONLY_CLIP = (process.argv[4] || '').toLowerCase();
const OUT = resolve('public/menu/venues');
const TMP = resolve('.freebuff/clips');
const W = 1920;
const H = 1080;
const FPS = 30;
mkdirSync(OUT, { recursive: true });
mkdirSync(TMP, { recursive: true });
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9300 + Math.floor(Math.random() * 400);
const profile = resolve(process.env.TEMP || '.', `edge-menu-video-${PORT}`);
spawn(EDGE, [
  '--headless=new', '--no-first-run', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist',
  '--hide-scrollbars', '--force-device-scale-factor=1', `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${profile}`, `--window-size=${W},${H}`, 'about:blank',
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
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });

// Camera shots: every move starts and ends on a proven camera pose of the venue.
// kind: venue = crane/orbit overview; gradoni = side-stand dolly; court = low net-side pan; tv = broadcast replay
// camera behind the baseline; horizon = side crane showing the sky/stands.
const HOME_SHOTS = {
  hard: [
    { kind: 'tv', dur: 3.6, u0: 0.0, u1: 1.0 },
    { kind: 'gradoni', dur: 3.2, u0: 0.0, u1: 1.0 },
    { kind: 'court', dur: 3.2, u0: 0.0, u1: 1.0 },
  ],
  clay: [
    { kind: 'horizon', dur: 3.4, dir: -1 },
    { kind: 'venue', dur: 3.8, u0: 0.05, u1: 0.75 },
    { kind: 'gradoni', dur: 2.8, u0: 0.15, u1: 1.0 },
  ],
  grass: [
    { kind: 'gradoni', dur: 3.2, u0: 0.2, u1: 1.0 },
    { kind: 'horizon', dur: 3.2, dir: 1 },
    { kind: 'tv', dur: 3.6, u0: 0.0, u1: 1.0 },
  ],
  indoor: [
    { kind: 'venue', dur: 3.8, u0: 0.05, u1: 0.95 },
    { kind: 'court', dur: 2.8, u0: 0.0, u1: 1.0 },
    { kind: 'horizon', dur: 3.4, dir: -1 },
  ],
};
const CLIPS = [];
for (const venue of ['hard', 'clay', 'grass', 'indoor']) {
  CLIPS.push({ name: `${venue}-tv`, venue, shots: HOME_SHOTS[venue] });
}
const todo = CLIPS.filter((c) => (!ONLY_VENUE || c.venue === ONLY_VENUE) && (!ONLY_CLIP || c.name === ONLY_CLIP));

for (const clip of todo) {
  const total = clip.shots.reduce((s, x) => s + x.dur, 0);
  const frameCount = Math.round(total * FPS);
  const q = new URLSearchParams({ avvio: '1', qualita: 'media', superficie: clip.venue });
  const t0 = Date.now();
  await send('Page.navigate', { url: `${BASE}?${q.toString()}` });
  const ready = await waitFor('!!(window.menu && window.renderer && window.match && window.menu.open === false && window.views)', 120000);
  if (!ready) { console.log('TIMEOUT', clip.name); continue; }
  await sleep(1800);
  const setup = await evaluate(`(async () => {
    const canvas = document.querySelector('#game');
    document.querySelectorAll('#hud,#pair,#menu,#creator,#message,#training,#shot-tint,#wind-arrow,#replay-banner,#replay-btn,#views,#regia-btn,#hint').forEach((n) => { n.style.display = 'none'; });
    window.renderer.setAnimationLoop(null);
    // Empty venue: no players, no ball, no shadows or field indicators (timing ring, power arc, aim reticle, flash).
    window.views.player.root.visible = false;
    window.views.ai.root.visible = false;
    window.views.ball.setVisible(false);
    window.aimMark.visible = false;
    const contact = window.scene.getObjectByName('contact-shadows');
    if (contact) contact.visible = false;
    // No match officials on court either: seated umpire, line judges and ball kids (their chair, benches and props stay).
    window.scene.traverse((o) => {
      if (o.name === 'umpire' || o.name.startsWith('judge-') || o.name === 'courtProp-ballkid-a' || o.name === 'courtProp-ballkid-b') o.visible = false;
    });
    window.shotCues.update({ show: false, mode: 'none', feetX: 0, feetZ: 0, ring: { show: false }, arc: { show: false, power: 0 }, reticle: { show: false }, flash: null });
    const cams = await import('/src/render/cameras.ts');
    const venues = await import('/src/render/venues/index.ts');
    const cam = window.camera;
    const m = window.match;
    const at = { playerX: m.playerX, playerZ: m.playerZ, ball: { x: 0, y: 1, z: 0 } };
    const overview = venues.VENUES[${JSON.stringify(clip.venue)}].overview;
    const shots = ${JSON.stringify(clip.shots)};
    const ease = (t) => t * t * (3 - 2 * t);
    const pose = (shot, k, t) => {
      if (shot.kind === 'venue') cams.applyReplayCamera(cam, 'venue', at, shot.u0 + (shot.u1 - shot.u0) * k, overview);
      else if (shot.kind === 'gradoni') cams.applyReplayCamera(cam, 'gradoni', at, shot.u0 + (shot.u1 - shot.u0) * k);
      else if (shot.kind === 'court') cams.applyReplayCamera(cam, 'court', at, shot.u0 + (shot.u1 - shot.u0) * k);
      else if (shot.kind === 'tv') cams.applyReplayCamera(cam, 'tv', at, shot.u0 + (shot.u1 - shot.u0) * k);
      else {
        const a = (shot.dir ?? 1) >= 0 ? k : 1 - k;
        cam.fov = 42; cam.updateProjectionMatrix();
        cam.position.set(-24.2 + a * 3.2, 7.3 - a * 1.2, 15.2 - a * 2.0);
        cam.lookAt(12.0 + a * 2.5, 3.2 - a * 0.6, -5.5 - a * 1.3);
        cam.updateMatrixWorld(true);
      }
      // Light handheld sway, like a real broadcast camera.
      cam.rotateY(Math.sin(t * 0.8 + 0.7) * 0.0017);
      cam.rotateX(Math.sin(t * 0.6 + 2.1) * 0.0010);
      cam.updateMatrixWorld(true);
    };
    const renderAt = (t) => {
      let acc = 0, shot = shots[shots.length - 1];
      for (const s of shots) { if (t < acc + s.dur) { shot = s; break; } acc += s.dur; }
      const local = Math.min(1, Math.max(0, (t - acc) / shot.dur));
      pose(shot, ease(local), t);
      window.post.render();
    };
    window.__menuFrame = (t) => {
      renderAt(t);
      return canvas.toDataURL('image/jpeg', 0.95);
    };
    renderAt(0);
    return { w: canvas.width, h: canvas.height, shots: shots.length, total: ${total} };
  })()`);
  const dir = join(TMP, clip.name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  console.log('START', clip.name, `${setup.w}x${setup.h}`, `${frameCount} frames @ ${FPS} fps`, `${total}s`);
  for (let f = 0; f < frameCount; f++) {
    const t = f / FPS;
    const url = await evaluate(`window.__menuFrame(${t})`);
    if (typeof url !== 'string' || !url.startsWith('data:image/jpeg')) throw new Error(`frame ${f}: bad capture`);
    writeFileSync(join(dir, `f${String(f).padStart(4, '0')}.jpg`), Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
    if (f % 60 === 59) console.log('  frame', f + 1, '/', frameCount);
  }
  const rawOut = join(OUT, `${clip.name}.mp4`);
  const passlog = join(dir, 'x264pass');
  const src = ['-framerate', String(FPS), '-i', join(dir, 'f%04d.jpg')];
  const common = ['-c:v', 'libx264', '-preset', 'slow', '-b:v', '3500k', '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-color_range', 'tv', '-colorspace', 'bt709', '-x264-params', 'colorprim=bt709:transfer=bt709:colormatrix=bt709', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-g', '60', '-an'];
  const pass1 = spawnSync('ffmpeg', ['-y', '-v', 'error', ...src, ...common, '-pass', '1', '-passlogfile', passlog, '-f', 'null', '-'], { encoding: 'utf8' });
  const pass2 = pass1.status === 0
    ? spawnSync('ffmpeg', ['-y', '-v', 'error', ...src, ...common, '-pass', '2', '-passlogfile', passlog, '-profile:v', 'high', '-level', '4.0', '-movflags', '+faststart', '-map_metadata', '-1', rawOut], { encoding: 'utf8' })
    : pass1;
  if (pass2.status !== 0) { console.log('FFMPEG ERR', clip.name, String(pass2.stderr).slice(0, 300)); continue; }
  rmSync(dir, { recursive: true, force: true });
  console.log('CLIP', clip.name, `${setup.w}x${setup.h}`, `${frameCount} frames`, 'size', Math.round(statSync(rawOut).size / 1024) + 'KB', `${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
console.log('ERRORI:', JSON.stringify(errors.slice(0, 5)));
await send('Browser.close').catch(() => {});
ws.close();
process.exit(0);
