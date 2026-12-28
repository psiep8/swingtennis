#!/usr/bin/env node
// Banco di prova di MOVIMENTO-REALE.md §6 (fase M0): numeri di partenza di colpi e movimento, senza grafica.
// Uso: node --experimental-strip-types tools/bench-shots.mjs [--shots=10000] [--matches=60] [--out=docs/bench]
//      [--seed=1] [--surfaces=hard,clay,grass,indoor] [--modes=phone,keyboard] [--set=1]
// Produce: shots-<superficie>.csv, matches-points.csv, matches-hits.csv, summary.json, summary.md nella cartella di uscita.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runShots } from './bench/shots.mjs';
import { runMatches } from './bench/matches.mjs';
import { gaitClips, spinCarry21, strokeClips } from './bench/probes.mjs';
import { renderReport } from './bench/report.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name, def) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : def;
};
const shotsPerSurface = Number(arg('shots', 10000));
const matchesPerMode = Number(arg('matches', 60));
const outDir = resolve(root, arg('out', 'docs/bench'));
const seed = Number(arg('seed', 1));
const setsToWin = Number(arg('set', 1));
const surfaces = arg('surfaces', 'hard,clay,grass,indoor').split(',').map((s) => s.trim()).filter(Boolean);
const modes = arg('modes', 'phone,keyboard').split(',').map((s) => s.trim()).filter(Boolean);
if (!(shotsPerSurface >= 0) || !(matchesPerMode >= 0) || surfaces.length === 0 || modes.length === 0) {
  console.error('argomenti non validi: --shots e --matches devono essere numeri >= 0');
  process.exit(1);
}

const t0 = Date.now();
const strokes = JSON.parse(readFileSync(join(root, 'public/mocap/strokes.json'), 'utf8'));
const gait = JSON.parse(readFileSync(join(root, 'public/mocap/gait.json'), 'utf8'));
mkdirSync(outDir, { recursive: true });
console.log(`M0 banco colpi: ${shotsPerSurface} colpi per superficie (${surfaces.join(', ')}); ${matchesPerMode} partite per modalità (${modes.join(', ')}), ${setsToWin} set; uscita ${outDir}`);

console.log('1/3 prove di riferimento (21 palle, picchi delle clip, andature)...');
const probes = { spinCarry21: spinCarry21(), strokes: strokeClips(strokes), gait: gaitClips(gait) };

console.log('2/3 colpi di scambio...');
const shots = runShots({ surfaces, shotsPerSurface, outDir, seed, log: console.log });

let matches = { matchesPerMode: 0, seed, modes: {} };
if (matchesPerMode > 0 && shotsPerSurface > 0) {
  console.log('3/3 partite intere...');
  matches = runMatches({ modes, matchesPerMode, surfaces, outDir, seed, gait, strokes, setsToWin, log: console.log });
}

const elapsedS = Math.round((Date.now() - t0) / 100) / 10;
const summary = { generatedAt: new Date().toISOString(), node: process.version, elapsedS, seed, probes, shots, matches };
writeFileSync(join(outDir, 'summary.json'), JSON.stringify(summary, null, 2) + '\n');
if (shotsPerSurface > 0) {
  writeFileSync(join(outDir, 'summary.md'), renderReport(summary, { date: new Date().toISOString().slice(0, 10) }));
}
console.log(`Fatto in ${elapsedS} s. File in ${outDir}: summary.md, summary.json` + (shotsPerSurface > 0 ? ', shots-*.csv' : '') + (matchesPerMode > 0 ? ', matches-*.csv' : ''));
