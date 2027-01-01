// G8 — foglio di provini del personaggio nel gioco (PIANO-G8, Fase 0 punto 3).
// Due modi, stessa scena e stessi istanti:
//  - fermo (predefinito): ?provino=fermo, 5 viste (fronte, lato, dietro, 3/4, viso) + foglio unico (PNG);
//  - azione: ?provino=fermo&collaudo=1: il gioco gioca lo scambio di collaudo; quando arriva il momento
//    (servizio, attesa, dritto, rovescio, corsa, volée) si mette in pausa (Esc: la partita si ferma), si girano
//    4 viste attorno al soggetto (servizio con vista larga) e si riprende. Salva 4 scatti JPEG per momento + foglio.
//    Per l'avversaria (ai) i momenti sono attesa, corsa e i primi colpi di ogni tipo.
// Uso: node tools/foto.mjs "<url>" <cartella uscita> [prefisso] [player|ai] [fermo|azione]
//   fermo:  "http://127.0.0.1:5180/?provino=fermo&atleta=mpfb&qualita=alta"
//   azione: "http://127.0.0.1:5180/?provino=fermo&collaudo=1&atleta=mpfb&qualita=alta"
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const [url, outDir, prefix = 'gioco', target = 'player', modo = 'fermo'] = process.argv.slice(2);
if (!url || !outDir || !['fermo', 'azione'].includes(modo)) {
  console.error('uso: node tools/foto.mjs "<url>" <cartella> [prefisso] [player|ai] [fermo|azione]');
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
const setHtml = async (html) => { // pagina foglio: niente data URL (con 20+ immagini è troppo lungo), documento sostituito via CDP
  const r = await send('Page.getFrameTree');
  await send('Page.setDocumentContent', { frameId: r.result.frameTree.frame.id, html });
};
const shot = async (fmt = 'png') => {
  const r = await send('Page.captureScreenshot', fmt === 'jpeg' ? { format: 'jpeg', quality: 82 } : { format: 'png' });
  return Buffer.from(r.result.data, 'base64');
};
await viewport(1280, 720);
await send('Page.enable');
await send('Runtime.enable');
await send('Page.navigate', { url });

// Attende che il gioco sia pronto (modelli caricati, provino attivo).
const t0 = Date.now();
let ready = false;
while (Date.now() - t0 < 60000) {
  ready = await evaluate(`(() => { try { return !!(window.renderer && window.post && window.provino && window.views && window.match && window.quality && window.menu && window.creator && !window.menu.open && !window.creator.open); } catch { return false; } })()`).catch(() => false);
  if (ready) break;
  await sleep(400);
}
if (!ready) { console.log('gioco non pronto entro 60 s'); process.exit(1); }
await sleep(modo === 'azione' ? 300 : 4000); // in azione subito: il servizio arriva dopo ~1 s

// Nasconde l'interfaccia: resta solo il canvas 3D.
await evaluate(`(() => { const c = document.querySelector('#game'); if (!c) return 0; for (const el of document.querySelectorAll('body *')) { if (el !== c && !el.contains(c)) el.style.visibility = 'hidden'; } return 1; })()`);
await evaluate(`window.provino.soggetto(${JSON.stringify(target)})`);

if (modo === 'fermo') {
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
  await setHtml(html);
  await sleep(900);
  const sheet = await shot();
  const sheetPath = join(outAbs, `${prefix}-foglio.png`);
  writeFileSync(sheetPath, sheet);
  console.log('scritto', sheetPath, '| errori pagina:', errors.length ? errors.join(' | ') : 'nessuno');
  try { await send('Browser.close'); } catch { /* già chiuso */ }
  ws.close();
  await sleep(400);
  process.exit(0);
}

// ---- modo azione ----
const VISTE = ['fronte', 'lato', 'dietro', 'trequarti'];
const pressEsc = async () => {
  const k = { code: 'Escape', key: 'Escape', windowsVirtualKeyCode: 27 };
  await send('Input.dispatchKeyEvent', { type: 'keyDown', ...k });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', ...k });
};
const state = () => evaluate(`(() => { const m = window.match; return JSON.stringify({
  t: +m.t.toFixed(2), phase: m.phase, st: m.swingT < 0 ? -1 : +m.swingT.toFixed(3), stroke: m.swingStroke, hitBy: m.lastHitBy,
  px: +m.playerX.toFixed(2), pz: +m.playerZ.toFixed(2), ast: m.ai.swingT < 0 ? -1 : +m.ai.swingT.toFixed(3),
  astroke: m.aiStroke, ax: +m.ai.x.toFixed(2), az: +m.ai.z.toFixed(2) }); })()`);
const cattura = async (nome, larga) => {
  await pressEsc(); // pausa: la partita si ferma
  await sleep(120);
  if (await evaluate('window.menu.open === true') !== true) { errors.push(`pausa non aperta: ${nome}`); return null; }
  const t1 = JSON.parse(await state()).t;
  await sleep(160);
  const t2 = JSON.parse(await state()).t;
  if (t1 !== t2) errors.push(`partita non ferma in pausa: ${nome}`);
  const cells = [];
  for (const v of VISTE) {
    await evaluate(`window.provino.view(${JSON.stringify(v)}); window.provino.intero(${larga ? 'true' : 'false'}); 1`);
    await sleep(140);
    const jpg = await shot('jpeg');
    const file = join(outAbs, `${prefix}-${nome}-${v}.jpg`);
    writeFileSync(file, jpg);
    cells.push({ v, b64: jpg.toString('base64') });
  }
  console.log('momento', nome, 'fermo a t=', t1);
  await pressEsc(); // riprende
  await sleep(120);
  if (await evaluate('window.menu.open === false') !== true) errors.push(`pausa non chiusa: ${nome}`);
  return { nome, cells };
};
const righe = [];
if (target === 'player') {
  // Ordine cronologico dello scambio di collaudo (seme fisso): serve, attesa, rovescio, dritto, corsa al netto, volée.
  const MOMENTI = [
    { nome: 'servizio', cond: "m.swingT >= 0.08 && m.swingStroke === 'serve'", larga: true },
    { nome: 'attesa', cond: "m.t >= 6.0 && m.phase === 'rally' && m.swingT < 0 && m.lastHitBy === 0" },
    { nome: 'rovescio', cond: "m.swingStroke === 'backhand2' && m.swingT >= 0.10" },
    { nome: 'dritto', cond: "m.swingStroke === 'forehand' && m.swingT >= 0.10" },
    { nome: 'corsa', cond: "m.swingT < 0 && m.playerX > -9 && m.playerX < -8" },
    { nome: 'volée', cond: "(m.swingStroke === 'volleyFh' || m.swingStroke === 'volleyBh') && m.swingT >= 0.08" },
  ];
  for (const m of MOMENTI) {
    let ok = false;
    const inizio = Date.now();
    while (Date.now() - inizio < 30000) {
      if (await evaluate(`(() => { const m = window.match; return !!(${m.cond}); })()`) === true) { ok = true; break; }
      await sleep(10);
    }
    if (!ok) { errors.push(`momento non trovato: ${m.nome}`); continue; }
    const r = await cattura(m.nome, !!m.larga);
    if (r) righe.push(r);
  }
} else {
  // Avversaria: attesa in risposta, corsa e il primo colpo di ogni tipo che fa nello scambio.
  const fatti = new Set();
  let prev = JSON.parse(await state());
  let prevMs = Date.now();
  for (let i = 0; i < 2500; i++) { // ~45 s
    await sleep(12);
    const s = JSON.parse(await state());
    const now = Date.now();
    const speed = Math.hypot(s.ax - prev.ax, s.az - prev.az) / Math.max(0.001, (now - prevMs) / 1000);
    prev = s; prevMs = now;
    if (s.phase === 'dead' || s.phase === 'over') break;
    let nome = null, larga = false;
    if (!fatti.has('attesa') && s.phase === 'serve' && s.t >= 0.4 && s.st < 0) nome = 'attesa';
    else if (s.ast >= 0.10 && !fatti.has('colpo-' + s.astroke)) nome = 'colpo-' + s.astroke;
    else if (!fatti.has('corsa') && s.phase === 'rally' && s.st < 0 && speed > 3.5) nome = 'corsa';
    if (!nome) continue;
    fatti.add(nome);
    if (['colpo-smash', 'colpo-serve'].includes(nome)) larga = true;
    const r = await cattura(nome, larga);
    if (r) righe.push(r);
    if (['attesa', 'corsa'].every((k) => fatti.has(k)) && [...fatti].filter((k) => k.startsWith('colpo-')).length >= 3) break;
  }
  righe.sort((a, b) => (a.nome === 'attesa' ? 0 : a.nome === 'corsa' ? 1 : 2) - (b.nome === 'attesa' ? 0 : b.nome === 'corsa' ? 1 : 2));
}

// Foglio unico: una riga per momento, 4 viste affiancate, didascalia sotto ogni scatto (JPEG).
const rowsHtml = righe.map((r) => `<div class="r">${r.cells.map((c) => `<figure><img src="data:image/jpeg;base64,${c.b64}"><figcaption>${r.nome} · ${c.v}</figcaption></figure>`).join('')}</div>`).join('');
const html = `<!doctype html><style>body{margin:0;background:#111;color:#eee;font:bold 15px Arial,sans-serif}.r{display:flex}figure{margin:0;width:480px}img{display:block;width:480px;height:270px}figcaption{padding:4px 6px;height:20px}</style>${rowsHtml}`;
if (righe.length > 0) {
  await viewport(1920, righe.length * (270 + 28));
  await setHtml(html);
  await evaluate(`Promise.all([...document.images].map((i) => i.decode().catch(() => 0))).then(() => 1)`).catch(() => 0);
  await sleep(400);
  const sheetPath = join(outAbs, `${prefix}-foglio.jpg`);
  writeFileSync(sheetPath, await shot('jpeg'));
  console.log('scritto', sheetPath);
}
console.log('momenti:', righe.map((r) => r.nome).join(', ') || 'nessuno', '| errori:', errors.length ? errors.join(' | ') : 'nessuno');
if (errors.length > 0) process.exitCode = 1;
try { await send('Browser.close'); } catch { /* già chiuso */ }
ws.close();
await sleep(400);
process.exit(process.exitCode ?? 0);
