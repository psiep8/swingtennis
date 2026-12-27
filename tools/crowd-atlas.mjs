// Rigenera l'atlante del pubblico (public/models/crowd/atlas.webp) dalle scansioni in public/models/people/.
// Griglia 10 x 9 celle da 192 x 240 (vedi tools/crowd-atlas.html per l'elenco delle celle): scansioni sedute,
// busti delle scansioni in piedi, pose con le braccia (mani in testa, braccia in su, applauso) e standing ovation.
// Serve un server statico locale (questo file), Edge headless pilotato via DevTools Protocol (niente dipendenze)
// e ffmpeg con libwebp per comprimere in WebP con trasparenza.
// Uso: node tools/crowd-atlas.mjs [--persone=<cartella>]
// --persone: cartella con scansioni a pieno dettaglio (un <id>.glb per scansione). Per ogni id si usa il file
// della cartella se c'è, altrimenti quello in public/models/people/. Serve per le scansioni restore50 e per le
// due con scheletro: i GLB della dieta (7aec71b, ~1.000 triangoli) hanno le UV rovinate dalla semplificazione,
// quindi l'atlante si rigenera dai GLB a pieno dettaglio di prima della dieta:
//   mkdir -p .freebuff/persone; for id in seated windowpane phone leather cane burgundy denim casual stride groom dennis nathan sophia fabienne; do
//     git show "7aec71b^:public/models/people/$id.glb" > ".freebuff/persone/$id.glb"; done
//   node tools/crowd-atlas.mjs --persone=.freebuff/persone
import { createServer } from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, statSync, rmSync, existsSync } from 'node:fs';
import { basename, extname, resolve, normalize } from 'node:path';
import { tmpdir } from 'node:os';

const ROOT = resolve(import.meta.dirname, '..');
const OUT = resolve(ROOT, 'public/models/crowd/atlas.webp');
const PEOPLE = resolve(ROOT, 'public/models/people');
const argPersone = process.argv.slice(2).find((a) => a.startsWith('--persone='));
// Cartella delle scansioni a pieno dettaglio: un id senza file lì ricade su public/models/people.
const ALT = argPersone ? resolve(argPersone.slice('--persone='.length)) : null;
function scanFile(id) {
  const full = ALT && resolve(ALT, `${id}.glb`);
  if (full && full.startsWith(ALT) && existsSync(full)) return full;
  const own = resolve(PEOPLE, `${id}.glb`);
  return existsSync(own) ? own : null;
}
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const QUALITY = '82'; // libwebp: 82 tiene le sfumature dei vestiti senza gonfiare il file
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.glb': 'model/gltf-binary',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.json': 'application/json',
};

const server = createServer((req, res) => {
  try {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const scan = p.startsWith('/scans/') ? scanFile(basename(p, '.glb')) : null;
    if (p.startsWith('/scans/') && !scan) {
      res.writeHead(404);
      res.end();
      return;
    }
    const file = scan ?? resolve(ROOT, '.' + normalize(p));
    if (!file.startsWith(ROOT) && !file.startsWith(ALT ?? '\0')) {
      res.writeHead(403);
      res.end();
      return;
    }
    const data = readFileSync(file);
    res.writeHead(200, { 'Content-Type': MIME[extname(file)] ?? 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const DEBUG_PORT = 9300 + Math.floor(Math.random() * 400);
const profile = resolve(tmpdir(), `edge-atlas-${DEBUG_PORT}`);
const edge = spawn(
  EDGE,
  [
    '--headless=new',
    '--no-first-run',
    '--use-angle=d3d11',
    '--enable-gpu',
    '--ignore-gpu-blocklist',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    `--remote-debugging-port=${DEBUG_PORT}`,
    `--user-data-dir=${profile}`,
    '--window-size=1100,900',
    'about:blank',
  ],
  { stdio: 'ignore', detached: false },
);

async function json(path) {
  for (let i = 0; i < 80; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${DEBUG_PORT}${path}`);
      return await r.json();
    } catch {
      await sleep(250);
    }
  }
  throw new Error('Edge non risponde');
}
await json('/json/version');
const list = await json('/json/list');
const target = list.find((t) => t.type === 'page') ?? (await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/new?about:blank`, { method: 'PUT' })).json());
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r, j) => {
  ws.onopen = r;
  ws.onerror = j;
});
let id = 0;
const pending = new Map();
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) {
    pending.get(m.id)(m);
    pending.delete(m.id);
  }
};
const send = (method, params = {}) =>
  new Promise((r) => {
    const n = ++id;
    pending.set(n, r);
    ws.send(JSON.stringify({ id: n, method, params }));
  });
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.text);
  return r.result?.result?.value;
};
await send('Page.enable');
await send('Runtime.enable');
await send('Page.navigate', { url: `http://127.0.0.1:${port}/tools/crowd-atlas.html` });

let png = null;
const t0 = Date.now();
while (Date.now() - t0 < 150000) {
  const err = await evaluate('window.__atlasError || ""');
  if (err) throw new Error(`errore nella pagina: ${err}`);
  const ok = await evaluate('window.__atlas ? window.__atlas.cells : 0');
  if (ok) {
    png = await evaluate('window.__atlas.png');
    break;
  }
  await sleep(400);
}
const logs = await evaluate('JSON.stringify(window.__log || [])');
for (const line of JSON.parse(logs || '[]')) console.log(' ', line);
if (!png) throw new Error('atlante non prodotto entro il tempo');
try {
  await send('Browser.close');
} catch {}
ws.close();
server.close();
await sleep(400);

const pngFile = resolve(tmpdir(), `crowd-atlas-${Date.now()}.png`);
writeFileSync(pngFile, Buffer.from(png.replace(/^data:image\/png;base64,/, ''), 'base64'));
const ff = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', pngFile, '-c:v', 'libwebp', '-q:v', QUALITY, '-preset', 'picture', '-compression_level', '6', OUT], { encoding: 'utf8' });
if (ff.status !== 0) {
  console.error('ffmpeg libwebp non riuscito:', ff.stderr);
  process.exit(1);
}
const pngBytes = statSync(pngFile).size;
rmSync(pngFile, { force: true });
rmSync(profile, { recursive: true, force: true });
try {
  edge.kill();
} catch {}
console.log(`atlante scritto: ${OUT} (${(statSync(OUT).size / 1024).toFixed(1)} KB, PNG sorgente ${(pngBytes / 1024).toFixed(1)} KB)`);
process.exit(0);
