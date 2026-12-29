#!/usr/bin/env node
// M7 prova di durata «IA contro IA» (MOVIMENTO-REALE.md §7): migliaia di colpi in partite intere bot-contro-IA,
// Arcade e Reale, tre difficoltà, quattro superfici. A ogni passo controlla numeri finiti, palla nei limiti,
// tempo del punto e del servizio, motivi di fine punto; ogni partita deve finire. Uscita 1 se un controllo fallisce.
// Uso: node --experimental-strip-types tools/soak.mjs [--matches=3] [--seed=7] [--out=docs/bench]
//      [--modes=phone,keyboard,phone-real,keyboard-real] [--difficulties=easy,normal,hard] [--surfaces=hard,clay,grass,indoor]
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runSoak } from './bench/soak.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name, def) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : def;
};
const list = (name, def) => arg(name, def).split(',').map((s) => s.trim()).filter(Boolean);
const matches = Number(arg('matches', 3));
const seed = Number(arg('seed', 7));
const outDir = resolve(root, arg('out', 'docs/bench'));
const modes = list('modes', 'phone,keyboard,phone-real,keyboard-real');
const difficulties = list('difficulties', 'easy,normal,hard');
const surfaces = list('surfaces', 'hard,clay,grass,indoor');
if (!(matches >= 1) || !Number.isFinite(seed) || modes.length === 0 || difficulties.length === 0 || surfaces.length === 0) {
  console.error('argomenti non validi: --matches >= 1, --seed numero, liste non vuote');
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
console.log(`M7 soak: ${matches} partite per cella, ${modes.length} modalità × ${difficulties.length} difficoltà × ${surfaces.length} superfici = ${matches * modes.length * difficulties.length * surfaces.length} partite; uscita ${outDir}`);
const res = runSoak({ matches, seed, surfaces, modes, difficulties, outDir, log: console.log });
const v = res.all.violations;
console.log(`Fatto in ${res.elapsedS} s: ${res.all.matches} partite (${res.all.complete} finite), ${res.all.points} punti, ${res.all.hits} colpi, ${(res.all.simS / 60).toFixed(1)} min simulati.`);
console.log(`Controlli: nonFiniti ${v.nonFinite}, palla fuori ${v.escaped}, punti lunghi ${v.longPoints}, servizi bloccati ${v.serveStuck}, motivi ignoti ${v.otherReason}, partite non finite ${v.incomplete}; punto più lungo ${res.all.maxLiveS} s, servizio più lungo ${res.all.maxServeS} s, |x| max ${res.all.maxAbsX} m, |z| max ${res.all.maxAbsZ} m, y max ${res.all.maxY} m.`);
console.log(res.ok ? 'ESITO: OK' : 'ESITO: FALLITO');
process.exit(res.ok ? 0 : 1);
