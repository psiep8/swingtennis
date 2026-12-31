// G8 — foglio di provini del personaggio nel gioco (Fase 0, punto 3 del piano docs/PIANO-G8.md).
// Stessa scena, stessi istanti: per ora il personaggio FERMO (?provino=fermo, solo sviluppo), 5 viste
// (fronte, lato, dietro, 3/4, viso) + foglio unico. Nelle fasi successive si aggiungono posa/corsa/colpi.
// Uso: node tools/foto.mjs "<url con ?provino=fermo&atleta=mpfb&qualita=alta>" <cartella uscita> [prefisso] [player|ai]
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const [url, outDir, prefix = 'gioco', target = 'player'] = process.argv.slice(2);
if (!url || !outDir) {
  console.error('uso: node tools/foto.mjs "<url>" <cartella> [prefisso] [player|ai]');
  process.exit(1);
}
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9300 + Math.floor(Math.random() * 400);
const outAbs = resolve(outDir);
mkdirSync(outAbs, { recursive: true });
const profile = resolve(process.env.TEMP || '.', `edge-foto-${PORT}`);
spawn(EDGE, [
  '--headless=new', '--no-first-run', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist',
  '--hide-scrollbars', '--force-device-scale-factor=1', `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${profile}`, '--window-size=1280,720', 'about:blank',
], { stdio: 'ignore', detached: true }).unref();

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function json(path) {
  for (let i = 0; i < 80; i++) {
    try {
      return await (await fetch(`http://127.0.0.1:${PORT}${path}`)).json();
    } catch {
      await sleep(250);
    }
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
    errors.push([d?.text, String(d?.exception?.description ?? '').split('\n')[0].slice(0, 240), `riga ${d?.lineNumber}`, d?.url].filter(Boolean).join(' '));
  }
  if (m.method === 'Runtime.consoleAPICalled' && m.params?.type === 'error') {
    errors.push((m.params.args ?? []).map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 200));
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
  return r.result?.result?.value;
};
const viewport = (w, h) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
const shot = async () => {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  return Buffer.from(r.result.data, 'base64');
};
await viewport(1280, 720);
await send('Page.enable');
await send('Runtime.enable');
await send('Page.navigate', { url });

// Attende che il gioco sia pronto (modelli caricati, provino fermo attivo).
const t0 = Date.now();
let ready = false;
while (Date.now() - t0 < 60000) {
  ready = await evaluate(`(() => { try { return !!(window.renderer && window.post && window.provino && window.views && window.match && window.quality && window.menu && !window.menu.open); } catch { return false; } })()`).catch(() => false);
  if (ready) break;
  await sleep(400);
}
if (!ready) { console.log('gioco non pronto entro 60 s'); process.exitCode = 1; }
await sleep(4000); // materiali, ombre e texture a regime

// Nasconde l'interfaccia: resta solo il canvas 3D.
await evaluate(`(() => { const c = document.querySelector('#game'); if (!c) return 0; for (const el of document.querySelectorAll('body *')) { if (el !== c && !el.contains(c)) el.style.visibility = 'hidden'; } return 1; })()`);
await evaluate(`window.provino.soggetto(${JSON.stringify(target)})`);

const VIEWS = ['fronte', 'lato', 'dietro', 'trequarti', 'viso'];
const files = [];
for (const v of VIEWS) {
  await evaluate(`window.provino.view(${JSON.stringify(v)})`);
  await sleep(800);
  const png = await shot();
  const file = join(outAbs, `${prefix}-${v}.png`);
  writeFileSync(file, png);
  files.push({ v, png: png.toString('base64') });
  console.log('scritto', file);
}
// Foglio unico: le 5 viste in fila (480x270 ciascuna) in una pagina temporanea, catturata in un PNG.
const cells = files.map((f) => `<img src="data:image/png;base64,${f.png}" style="width:480px;height:270px;display:block">`).join('');
const html = `<body style="margin:0;background:#111;display:flex">${cells}</body>`;
await viewport(2400, 270);
await send('Page.navigate', { url: 'data:text/html;base64,' + Buffer.from(html).toString('base64') });
await sleep(900);
const sheet = await shot();
const sheetPath = join(outAbs, `${prefix}-foglio.png`);
writeFileSync(sheetPath, sheet);
console.log('scritto', sheetPath, '| errori pagina:', errors.length ? errors.join(' | ') : 'nessuno');
try { await send('Browser.close'); } catch { /* già chiuso */ }
ws.close();
await sleep(400);
void dirname;
process.exit(process.exitCode ?? 0);
