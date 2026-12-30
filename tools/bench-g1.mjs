#!/usr/bin/env node
// G1 bench (docs/CONTINUAZIONE.md, PARTE A §8): the number that closes G1 is the share of missed swings (lisci) on the
// balls reachable on foot, for Facile (easy, target < 3 %) and Normale (normal, target < 8 %); Reale (hard) is
// printed for information. Same keyboard bot, seeds, surfaces and reachability rule as the G0 bench
// (tools/bench/matches.mjs, runLisci): the bot releases around the ideal release time with a random error
// (gaussian, sigma 22 ms, max +-60 ms), holds the shot key before the release and runs with the arrow keys.
// Usage: node --experimental-strip-types tools/bench-g1.mjs [--matches=60] [--seed=1] [--out=docs/bench]
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runLisci } from './bench/matches.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name, def) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : def;
};
const f = (v, d = 1) => (v == null || !Number.isFinite(v) ? '—' : v.toFixed(d).replace('.', ','));
const pct = (v) => (v == null ? '—' : `${f(v)}%`);

const NAME = { easy: 'Facile', normal: 'Normale', hard: 'Reale' };
const TARGET = { easy: 3, normal: 8, hard: null };
const LEVELS = ['easy', 'normal', 'hard'];

function main() {
  const outDir = resolve(root, arg('out', 'docs/bench'));
  const matchesPerMode = Number(arg('matches', 60));
  const seed = Number(arg('seed', 1));
  const t0 = Date.now();
  const result = { generatedAt: new Date().toISOString(), seed, matchesPerMode, levels: {} };
  for (const difficulty of LEVELS) {
    const t = Date.now();
    const m = runLisci({ matchesPerMode, seed, difficulty });
    delete m.perMatch;
    result.levels[difficulty] = m;
    console.log(
      `${NAME[difficulty]} (${difficulty}): ${m.complete}/${m.matches} partite, colpi tentati ${m.swings}, contatti ${m.hits}, ` +
      `lisci ${m.lisci} (${pct(m.lisciPct)}); raggiungibili ${m.reachableBalls}, non risposte ${m.reachableMissed} ` +
      `(${pct(m.reachableMissedPct)}), lisci su raggiungibili ${m.reachableLisci}/${m.reachableSwung} (${pct(m.reachableLisciPct)}); ` +
      `etichette perfetto ${m.labels.perfect}, buono ${m.labels.good}, debole ${m.labels.weak}; agganciate ${m.reachableHooked}; ` +
      `palle avversarie raggiunte ${pct(m.reachedPct)} — ${Math.round((Date.now() - t) / 100) / 10} s`,
    );
  }
  const elapsedS = Math.round((Date.now() - t0) / 100) / 10;
  const json = { ...result, elapsedS, node: process.version };
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'g1.json'), JSON.stringify(json, null, 2) + '\n');
  writeFileSync(join(outDir, 'g1.md'), renderG1(json));
  console.log(`Fatto in ${elapsedS} s. File: ${join(outDir, 'g1.md')}, ${join(outDir, 'g1.json')}`);
}

function renderG1(r) {
  const out = ['# Banco G1 — lisci del bot tastiera con il ciclo del colpo nuovo', ''];
  out.push(`Generato da \`tools/bench-g1.mjs\`${r.generatedAt ? ` il ${r.generatedAt.slice(0, 10)}` : ''}. Seme ${r.seed}, ${r.matchesPerMode} partite per difficoltà, 4 superfici a giro, 1 set, Arcade.`);
  out.push('');
  out.push('Bot tastiera del banco (`tools/bench/matches.mjs`, `runLisci`): tiene premuto il tasto del colpo partendo `holdS` secondi prima del rilascio ideale, rilascia con un errore casuale gaussiano (σ 22 ms, massimo ±60 ms) intorno al momento ideale di rilascio (`t*`), corre con le frecce verso la linea della palla, potenza, tipo di colpo e mira casuali. Motore: `src/sim/intent.ts` + `src/sim/match.ts` (preparazione, comando armato, aggancio, swing automatico).');
  out.push('');
  out.push('| Difficoltà | Partite | Colpi tentati | Contatti | Lisci | Lisci % | Raggiungibili | Non risposte | Lisci su raggiungibili | Bersaglio | Perfetto / Buono / Debole | Palle avversarie raggiunte |');
  out.push('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const d of LEVELS) {
    const m = r.levels[d];
    if (!m) continue;
    const tgt = TARGET[d] == null ? '—' : `< ${TARGET[d]}%`;
    out.push(`| ${NAME[d]} (${d}) | ${m.complete}/${m.matches} | ${m.swings} | ${m.hits} | ${m.lisci} | ${pct(m.lisciPct)} | ${m.reachableBalls} | ${m.reachableMissed} (${pct(m.reachableMissedPct)}) | ${m.reachableLisci}/${m.reachableSwung} (${pct(m.reachableLisciPct)}) | ${tgt} | ${m.labels.perfect} / ${m.labels.good} / ${m.labels.weak} | ${pct(m.reachedPct)} |`);
  }
  out.push('');
  out.push('Definizioni (le stesse di G0): «colpo tentato» = swing partito con una palla avversaria in arrivo (ritorni di servizio compresi; conta anche lo swing automatico); «liscio» = tentativo che non tocca la palla; «palla raggiungibile» = palla avversaria che il giocatore, da dove si trova quando l\'avversario colpisce, può raggiungere in tempo con la legge dei passi dei tasti (accelerazione della superficie, 7 m/s, 0,15 s di reazione) e che arriva nel riquadro di contatto in altezza; «lisci su raggiungibili» = lisci diviso colpi tentati su palle raggiungibili. «Etichette» = esito dei colpi umani di scambio (finestre di rilascio: Facile ±100/±220 ms, Normale ±70/±160 ms, Reale ±45/±110 ms; tenuto premuto fino al momento ideale: al massimo Buono in Facile e Normale).');
  out.push('');
  out.push('Limiti: il bot non usa le frecce in avanti/indietro (si muove solo di lato, come in G0) e non cancella mai la preparazione; la mira è lo stesso tasto delle frecce che dentro l\'aggancio muove il mirino. I numeri valgono per questo bot, non per una persona.');
  out.push('');
  return out.join('\n');
}

main();
