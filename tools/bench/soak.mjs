// M7 soak (MOVIMENTO-REALE.md §7): thousands of shots in whole bot-vs-AI matches, Arcade and Reale, three
// difficulties, four surfaces. Every step of every match is checked (finite numbers, bounded ball, live point and
// serve clocks, valid point reasons) and every match must finish. Pure TS sim (light mode: no leg watcher), seeded RNG.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { simulateMatch } from './matches.mjs';
import { round, share, summarize } from './stats.mjs';

const MODE_BASE = { phone: 'Telefono', keyboard: 'Tastiera' };
export const modeNameLabel = (m) => {
  const real = m.endsWith('-real');
  const b = MODE_BASE[real ? m.slice(0, -5) : m] ?? m;
  return real ? `${b} Reale` : b;
};
const REASONS = ['ace', 'doubleFault', 'winner', 'out', 'net'];
const f = (v, d = 2) => (v == null || !Number.isFinite(v) ? '—' : v.toFixed(d).replace('.', ','));
const pct = (v) => (v == null ? '—' : `${f(v, 1)}%`);
const table = (head, rows) => ['| ' + head.join(' | ') + ' |', '| ' + head.map(() => '---').join(' | ') + ' |', ...rows.map((r) => '| ' + r.join(' | ') + ' |')].join('\n');

const fresh = () => ({
  matches: 0, complete: 0, points: 0, hits: 0, humanWon: 0, simS: 0, rallyHits: [], maxMatchS: 0,
  reasons: Object.fromEntries(REASONS.map((r) => [r, 0])),
  nonFinite: 0, escaped: 0, longPoints: 0, serveStuck: 0, otherReason: 0, incomplete: 0,
  maxLiveS: 0, maxServeS: 0, maxAbsX: 0, maxAbsZ: 0, maxY: 0,
});

function add(acc, run) {
  const m = run.res;
  const c = m.tot.checks;
  acc.matches++;
  if (m.tot.incomplete) acc.incomplete++;
  else acc.complete++;
  acc.points += m.points.length;
  acc.hits += Object.values(m.tot.shots).reduce((a, b) => a + b, 0);
  acc.humanWon += m.tot.humanPoints;
  acc.simS += m.tot.simS;
  if (m.tot.simS > acc.maxMatchS) acc.maxMatchS = m.tot.simS;
  for (const p of m.points) {
    acc.rallyHits.push(p.rallyHits);
    if (p.reason in acc.reasons) acc.reasons[p.reason]++;
  }
  acc.nonFinite += c.nonFinite;
  acc.escaped += c.escaped;
  acc.longPoints += c.longPoints;
  acc.serveStuck += c.serveStuck;
  acc.otherReason += c.otherReason;
  acc.maxLiveS = Math.max(acc.maxLiveS, c.maxLiveS);
  acc.maxServeS = Math.max(acc.maxServeS, c.maxServeS);
  acc.maxAbsX = Math.max(acc.maxAbsX, c.maxAbsX);
  acc.maxAbsZ = Math.max(acc.maxAbsZ, c.maxAbsZ);
  acc.maxY = Math.max(acc.maxY, c.maxY);
}

function finish(a) {
  const rally = summarize(a.rallyHits);
  return {
    matches: a.matches, complete: a.complete, incomplete: a.incomplete, points: a.points, hits: a.hits,
    hitsPerPoint: a.points > 0 ? round(a.hits / a.points, 2) : null,
    pointsWonPct: share(a.humanWon, a.points), reasons: a.reasons, reasonsPct: Object.fromEntries(REASONS.map((r) => [r, share(a.reasons[r], a.points)])),
    rallyHits: rally, simS: round(a.simS, 0), maxMatchS: round(a.maxMatchS, 0),
    violations: { nonFinite: a.nonFinite, escaped: a.escaped, longPoints: a.longPoints, serveStuck: a.serveStuck, otherReason: a.otherReason, incomplete: a.incomplete },
    maxLiveS: round(a.maxLiveS, 2), maxServeS: round(a.maxServeS, 2), maxAbsX: round(a.maxAbsX, 2), maxAbsZ: round(a.maxAbsZ, 2), maxY: round(a.maxY, 2),
  };
}

/** Play the soak grid: every mode x difficulty x surface gets `matches` whole one-set matches. */
export function runSoak({ matches = 3, seed = 7, surfaces, modes, difficulties, outDir, log = () => {} }) {
  const t0 = Date.now();
  const acc = { all: fresh(), byMode: {}, byDifficulty: {}, bySurface: {}, byModeDifficulty: {} };
  const cells = [];
  let k = 0;
  let matchNo = 0;
  let chars = 0;
  for (const modeName of modes) {
    const real = modeName.endsWith('-real');
    const mode = real ? modeName.slice(0, -5) : modeName;
    acc.byMode[modeName] ??= fresh();
    for (const difficulty of difficulties) {
      const cell = fresh();
      for (const surface of surfaces) {
        const bk = `${modeName}|${difficulty}|${surface}`;
        acc.bySurface[surface] ??= fresh();
        acc.byDifficulty[difficulty] ??= fresh();
        acc.byModeDifficulty[`${modeName}|${difficulty}`] ??= fresh();
        for (let i = 0; i < matches; i++) {
          const mSeed = ((seed * 100003 + k * 7919 + i * 101 + 3) >>> 0) || 1;
          const res = simulateMatch({ mode, real, difficulty, surface, seed: mSeed, setsToWin: 1, matchIndex: matchNo++, light: true });
          const run = { res, surface, bk };
          for (const a of [acc.all, acc.byMode[modeName], acc.byDifficulty[difficulty], acc.bySurface[surface], acc.byModeDifficulty[`${modeName}|${difficulty}`], cell]) add(a, run);
          chars += res.points.length;
        }
        k++;
      }
      cells.push({ mode: modeName, difficulty, ...finish(cell) });
      log(`  ${modeNameLabel(modeName)} · ${difficulty}: ${cell.matches} partite, ${cell.points} punti, ${cell.hits} colpi, ${round(cell.simS, 0)} s simulate`);
    }
  }
  const finishMap = (m) => Object.fromEntries(Object.entries(m).map(([key, v]) => [key, finish(v)]));
  const out = {
    generatedAt: new Date().toISOString(), seed, matchesPerCell: matches, elapsedS: round((Date.now() - t0) / 1000, 1),
    grid: { surfaces, modes, difficulties },
    all: finish(acc.all), byMode: finishMap(acc.byMode), byDifficulty: finishMap(acc.byDifficulty), bySurface: finishMap(acc.bySurface),
    byModeDifficulty: finishMap(acc.byModeDifficulty), cells,
  };
  const v = out.all.violations;
  out.ok = v.nonFinite + v.escaped + v.longPoints + v.serveStuck + v.otherReason + v.incomplete === 0;
  out.points = chars;
  if (outDir) {
    writeFileSync(join(outDir, 'soak.json'), JSON.stringify(out, null, 2) + '\n');
    writeFileSync(join(outDir, 'soak.md'), renderSoak(out, { date: new Date().toISOString().slice(0, 10) }));
  }
  return out;
}

/** Markdown report of the soak (docs/bench/soak.md). */
export function renderSoak(s, meta = {}) {
  const out = [];
  out.push('# Prova di durata M7 — IA contro IA (migliaia di colpi)');
  out.push('');
  out.push(`Generato da \`tools/soak.mjs\`${meta.date ? ` il ${meta.date}` : ''}. Seme ${s.seed}; ${s.matchesPerCell} partite per ogni cella (modalità × difficoltà × superficie), 1 set, difficoltà ${s.grid.difficulties.join(', ')}; ${s.elapsedS} s.`);
  out.push(`Totale: **${s.all.matches} partite**, **${s.all.points} punti**, **${s.all.hits} colpi** (${f(s.all.hitsPerPoint)} per punto), ${f(s.all.simS / 60, 1)} minuti di partita simulati.`);
  out.push('');
  out.push('## Tenuta (controlli a ogni passo di simulazione)');
  out.push('');
  const v = s.all.violations;
  out.push(table(['Controllo', 'Esito'], [
    ['Numeri non finiti (palla, giocatori, IA, tempo)', v.nonFinite],
    ['Palla fuori dai limiti mentre il punto è in gioco (|x| > 45 m, |z| > 25 m, y > 25 m o y < −1 m)', v.escaped],
    ['Punti oltre 2 minuti di palla viva', v.longPoints],
    ['Servizi che non partono entro 20 s', v.serveStuck],
    ['Motivi di fine punto sconosciuti', v.otherReason],
    ['Partite non finite (limite 30 minuti simulati)', v.incomplete],
    ['Punto più lungo (s)', f(s.all.maxLiveS, 2)],
    ['Attesa del servizio più lunga (s)', f(s.all.maxServeS, 2)],
    ['Palla: |x| massimo (m)', f(s.all.maxAbsX, 2)],
    ['Palla: |z| massimo (m)', f(s.all.maxAbsZ, 2)],
    ['Palla: altezza massima (m)', f(s.all.maxY, 2)],
    ['Partita più lunga (min)', f(s.all.maxMatchS / 60, 1)],
    ['**Esito**', s.ok ? '**tutti i controlli superati**' : '**FALLITO**'],
  ]));
  out.push('');
  out.push('## Per modalità e difficoltà');
  out.push('');
  out.push(table(
    ['Modalità', 'Difficoltà', 'Partite', 'Punti', 'Colpi', 'Colpi/punto', 'Punti vinti umano', 'Ace', 'Doppi falli', 'Vincenti', 'Fuori', 'Rete', 'Colpi scambio p50 (p25–p75)', 'Punto più lungo s', 'Partita più lunga min'],
    s.cells.map((c) => [
      modeNameLabel(c.mode), c.difficulty, `${c.complete}/${c.matches}`, c.points, c.hits, f(c.hitsPerPoint),
      pct(c.pointsWonPct), pct(c.reasonsPct.ace), pct(c.reasonsPct.doubleFault), pct(c.reasonsPct.winner), pct(c.reasonsPct.out), pct(c.reasonsPct.net),
      `${f(c.rallyHits.p50)} (${f(c.rallyHits.p25)}–${f(c.rallyHits.p75)})`, f(c.maxLiveS), f(c.maxMatchS / 60, 1),
    ]),
  ));
  out.push('');
  out.push('## Per modalità (tutte le difficoltà)');
  out.push('');
  out.push(table(
    ['Modalità', 'Partite', 'Punti', 'Colpi', 'Colpi/punto', 'Punti vinti umano', 'Colpi scambio media / p50 (p25–p75)', 'Ace', 'Doppi falli', 'Punto più lungo s', 'Partita più lunga min'],
    Object.entries(s.byMode).map(([m, x]) => [
      modeNameLabel(m), `${x.complete}/${x.matches}`, x.points, x.hits, f(x.hitsPerPoint), pct(x.pointsWonPct),
      `${f(x.rallyHits.mean)} / ${f(x.rallyHits.p50)} (${f(x.rallyHits.p25)}–${f(x.rallyHits.p75)})`, pct(x.reasonsPct.ace), pct(x.reasonsPct.doubleFault), f(x.maxLiveS), f(x.maxMatchS / 60, 1),
    ]),
  ));
  out.push('');
  out.push('## Per superficie');
  out.push('');
  out.push(table(
    ['Superficie', 'Partite', 'Punti', 'Colpi', 'Colpi scambio p50', 'Punti vinti umano', 'Punto più lungo s'],
    Object.entries(s.bySurface).map(([sf, x]) => [sf, `${x.complete}/${x.matches}`, x.points, x.hits, f(x.rallyHits.p50), pct(x.pointsWonPct), f(x.maxLiveS)]),
  ));
  out.push('');
  out.push('Definizioni: colpi = tiri che partono dalla racchetta (servizi e colpi di scambio, umano e IA); colpi scambio = colpi nel punto senza il servizio; punti vinti umano = quota di punti vinti dal giocatore-bot (telefono: autopilota; tastiera: tasti con carica e rilascio). File: `soak.json` (tutti i numeri).');
  out.push('');
  return out.join('\n');
}
