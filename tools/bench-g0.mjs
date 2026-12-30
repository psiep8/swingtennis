#!/usr/bin/env node
// G0 bench (docs/CONTINUAZIONE.md, PARTE A §8): the two numbers G0 asks for, with the pure sim only.
//  1) finestre di tempo: a player already in position at the baseline, topspin ball coming at 21 / 25 / 30 m/s
//     (hard court). The release of the shot key is swept in 1 ms steps; we record which releases touch the ball
//     and which ones give «Perfetto» / «Buono». Times are relative to the moment the ball reaches the contact
//     plane (x = PLAYER.x + PLAYER.contactX), negative = release before the ball arrives.
//  2) percentuale di lisci: keyboard bot with a random timing error (gaussian, like a person's delay) playing
//     whole matches against the AI (same bot, seeds and surfaces as tools/bench/matches.mjs). Counts swings
//     (colpi tentati), contacts, lisci, balls reachable on foot and balls that came within racket reach.
// Usage: node --experimental-strip-types tools/bench-g0.mjs [--matches=60] [--seed=1] [--out=docs/bench]
//        [--no-windows] [--no-matches] [--holdStill] (--holdStill = the bot before G0: it stood still while holding)
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DT } from '../src/sim/ball.ts';
import { PLAYER, SHOT } from '../src/config.ts';
import { AI_X } from '../src/sim/ai.ts';
import { newMatchState, stepMatch, drainMatchEvents } from '../src/sim/match.ts';
import { inReach } from '../src/sim/rules.ts';
import { solveShot } from '../src/sim/shot.ts';
import { runLisci } from './bench/matches.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name, def) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : def;
};
const has = (name) => process.argv.includes(`--${name}`);

const SPEEDS = [21, 25, 30];
const PLANE_X = PLAYER.x + PLAYER.contactX;
const store = (s) => structuredClone(s);

/** Incoming topspin ball from the far baseline at `speed` m/s (horizontal launch speed), landing deep on the
 *  player's side. Returns the state just after the opponent's hit. */
export function incomingBall(speed, surface = 'hard', zTarget = 0) {
  const contact = { x: AI_X - 0.3, y: 0.95, z: 0 };
  const target = { x: -10.4, z: zTarget };
  const spin = { x: 0, y: 0, z: SHOT.topspin }; // toward -x: +z spin is topspin
  const v = solveShot({ contact, target, speed, spin, surface });
  if (!v) return null;
  const s = newMatchState(1, 'normal', 1, surface, false, false);
  s.phase = 'rally';
  s.isServe = false;
  s.lastHitBy = 1;
  s.bounces = 0;
  s.playerX = PLAYER.x;
  s.playerZ = 0;
  s.ball = { p: { ...contact }, v, w: { ...spin } };
  s.prev = { p: { ...contact }, v: { ...v }, w: { ...spin } };
  return s;
}

const NO_INPUT = { move: 0, moveX: 0, auto: false, swing: false };

/** Fly the incoming ball with nobody hitting it: reference times (s) and ball state when it crosses the plane. */
function reference(s0) {
  const s = store(s0);
  let inT = null;
  let outT = null;
  let planeT = null;
  let planeVx = null;
  let planeY = null;
  for (let i = 0; i < 240 * 5; i++) {
    const x0 = s.ball.p.x;
    stepMatch(s, NO_INPUT, DT);
    drainMatchEvents(s);
    if (planeT === null && x0 > PLANE_X && s.ball.p.x <= PLANE_X) {
      planeT = s.t;
      planeVx = s.ball.v.x;
      planeY = s.ball.p.y;
    }
    if (s.bounces >= 1 && s.lastHitBy === 1 && s.ball.v.x < 0) {
      const inBox = inReach(s.ball.p.x, s.ball.p.y, s.ball.p.z, s.playerX, PLAYER.contactX, s.playerZ);
      if (inBox && inT === null) inT = s.t;
      if (inBox) outT = s.t;
    }
    if (s.phase !== 'rally') break;
  }
  return {
    planeT, planeVx, planeY,
    boxMs: inT !== null && outT !== null ? (outT - inT) * 1000 : null,
  };
}

/** Release the shot key at time tRel (s): does the racket touch the ball, and with which label? */
function releaseAt(s0, tRel) {
  const s = store(s0);
  let released = false;
  for (let i = 0; i < 240 * 5; i++) {
    let input = NO_INPUT;
    if (!released && s.t >= tRel - 1e-9) {
      // Keyboard: the key was held (chargeTime -> power 0.625), now released: the swing starts this step.
      input = { ...NO_INPUT, swing: true, swingLead: 0, shot: 'topspin', holdMs: 500 };
      released = true;
    }
    stepMatch(s, input, DT);
    for (const e of drainMatchEvents(s)) {
      if (e.type === 'hit' && e.by === 0 && !e.serve) return e.label;
      if (e.type === 'point') return null;
    }
  }
  return null;
}

/** Sweep release offsets (ms, relative to the ball reaching the contact plane) and find the windows. */
export function timingWindows(speed, surface = 'hard') {
  const s0 = incomingBall(speed, surface);
  if (!s0) return null;
  const ref = reference(s0);
  if (ref.planeT === null) return { speed, ref, error: 'ball never reaches the plane' };
  const rows = [];
  for (let ms = -500; ms <= 400; ms++) rows.push({ ms, label: releaseAt(s0, ref.planeT + ms / 1000) });
  const span = (pred) => {
    const hits = rows.filter((r) => pred(r.label));
    if (hits.length === 0) return null;
    return { from: hits[0].ms, to: hits[hits.length - 1].ms, width: hits[hits.length - 1].ms - hits[0].ms + 1, n: hits.length };
  };
  return {
    speed, surface, ref, rows,
    hit: span((l) => l !== null),
    perfect: span((l) => l === 'perfect'),
    good: span((l) => l === 'good'),
    weak: span((l) => l === 'weak'),
  };
}

const f = (v, d = 1) => (v == null || !Number.isFinite(v) ? '—' : v.toFixed(d).replace('.', ','));
const pct = (v) => (v == null ? '—' : `${f(v)}%`);

function main() {
  const outDir = resolve(root, arg('out', 'docs/bench'));
  const matchesPerMode = Number(arg('matches', 60));
  const seed = Number(arg('seed', 1));
  const t0 = Date.now();
  const result = { generatedAt: new Date().toISOString(), seed, windows: [], matches: null };

  if (!has('no-windows')) {
    console.log('1/2 finestre di tempo (palla in arrivo, topspin, cemento)...');
    for (const speed of SPEEDS) {
      const w = timingWindows(speed);
      result.windows.push(w);
      const rel = (ms) => `${ms >= 0 ? '+' : ''}${ms} ms`;
      console.log(
        `  ${speed} m/s: palla nel riquadro ${f(w.ref.boxMs, 0)} ms, al piano a ${f(-w.ref.planeVx, 1)} m/s, ` +
        `altezza ${f(w.ref.planeY, 2)} m; rilascio che colpisce ${rel(w.hit.from)}..${rel(w.hit.to)} (${w.hit.width} ms), ` +
        `Perfetto ${rel(w.perfect.from)}..${rel(w.perfect.to)} (${w.perfect.width} ms)`,
      );
    }
  }

  if (!has('no-matches') && matchesPerMode > 0) {
    console.log(`2/2 partite con il bot a ritardo casuale (tastiera, ${matchesPerMode} partite, ${has('holdStill') ? 'fermo mentre carica (prima di G0)' : 'si muove mentre carica'})...`);
    result.matches = runLisci({ matchesPerMode, seed, holdMove: !has('holdStill') });
    const m = result.matches;
    console.log(`  colpi tentati ${m.swings}, contatti ${m.hits}, lisci ${m.lisci} (${pct(m.lisciPct)}); ` +
      `palle raggiungibili ${m.reachableBalls}, non risposte ${m.reachableMissed} (${pct(m.reachableMissedPct)}), ` +
      `lisci su raggiungibili ${m.reachableLisci}/${m.reachableSwung} (${pct(m.reachableLisciPct)}); ` +
      `palle avversarie ${m.aiBalls}, raggiunte ${m.reached} (${pct(m.reachedPct)}); ` +
      `palle nel riquadro ${m.inBoxBalls}, non colpite ${m.inBoxMissed} (${pct(m.inBoxMissedPct)})`);
  }

  mkdirSync(outDir, { recursive: true });
  const elapsedS = Math.round((Date.now() - t0) / 100) / 10;
  const keep = result.matches ? { ...result.matches } : null;
  if (keep) delete keep.perMatch;
  const json = { ...result, matches: keep, elapsedS, node: process.version };
  writeFileSync(join(outDir, 'g0.json'), JSON.stringify(json, null, 2) + '\n');
  writeFileSync(join(outDir, 'g0.md'), renderG0(json));
  console.log(`Fatto in ${elapsedS} s. File: ${join(outDir, 'g0.md')}, ${join(outDir, 'g0.json')}`);
}

function renderG0(r) {
  const out = ['# Banco G0 — finestre di tempo e lisci', ''];
  out.push(`Generato da \`tools/bench-g0.mjs\`${r.generatedAt ? ` il ${r.generatedAt.slice(0, 10)}` : ''}. Seme ${r.seed}.`);
  out.push('');
  out.push('## Finestre di tempo');
  out.push('');
  out.push('Giocatore già piazzato sulla traiettoria al fondo campo (z = 0), topspin in arrivo, cemento, Arcade, difficoltà normal. Tempi in ms rispetto all\'arrivo della palla al piano di contatto (x = −11,8 m): negativi = rilascio prima dell\'arrivo. Rilascio provato a passi di 1 ms.');
  out.push('');
  out.push('| Palla m/s | Palla nel riquadro ms | Velocità al piano m/s | Altezza al piano m | Rilascio che colpisce | Rilascio «Perfetto» | «Buono» (prima del Perfetto) da | «Debole» (rilasci tardi) da |');
  out.push('| --- | --- | --- | --- | --- | --- | --- | --- |');
  const span = (s) => (s ? `${s.from >= 0 ? '+' : ''}${s.from} … ${s.to >= 0 ? '+' : ''}${s.to} ms (${s.width} ms)` : '—');
  const firstOf = (rows, label) => {
    const w = (rows || []).find((x) => x.label === label);
    return w ? `${w.ms >= 0 ? '+' : ''}${w.ms} ms` : '—';
  };
  for (const w of r.windows || []) {
    if (!w || w.error) continue;
    out.push(`| ${w.speed} | ${f(w.ref.boxMs, 0)} | ${f(Math.abs(w.ref.planeVx), 1)} | ${f(w.ref.planeY, 2)} | ${span(w.hit)} | ${span(w.perfect)} | ${firstOf(w.rows, 'good')} | ${firstOf(w.rows, 'weak')} |`);
  }
  out.push('');
  out.push('Il «Perfetto» è la finestra dello swing (|dev| ≤ 0,3 = 66 ms) che cade mentre la palla entra nel riquadro: per questo è larga sempre 66–67 ms e sta 0,14–0,22 s prima dell\'arrivo. «Debole» copre i rilasci molto anticipati (la palla arriva a swing quasi finito) e tutti quelli da quando la palla è già al piano in poi (colpo in ritardo, poi tuffo all\'indietro nella finestra `inBackReach`).');
  out.push('');
  if (r.matches) {
    const m = r.matches;
    out.push('## Lisci del bot a ritardo casuale (tastiera)');
    out.push('');
    out.push(`Bot tastiera delle partite del banco (\`tools/bench/matches.mjs\`): rilascio con errore casuale gaussiano (σ 22 ms, massimo ±60 ms), potenza e mira casuali; ${m.holdMove ? 'continua a muoversi con le frecce mentre tiene premuto il tasto del colpo' : 'fermo mentre tiene premuto il tasto del colpo (come il gioco prima di G0)'}. Difficoltà normal, 1 set, 4 superfici a giro, stesse partite del banco (seme ${r.seed}).`);
    out.push('');
    out.push('| Partite | Punti | Colpi tentati | Contatti | Lisci | Lisci % | Palle raggiungibili | Non risposte | Non risposte % | Lisci su raggiungibili | Palle avversarie | Raggiunte | Raggiunte % | Palle nel riquadro | Non colpite |');
    out.push('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
    out.push(`| ${m.complete}/${m.matches} | ${m.points} | ${m.swings} | ${m.hits} | ${m.lisci} | ${pct(m.lisciPct)} | ${m.reachableBalls} | ${m.reachableMissed} | ${pct(m.reachableMissedPct)} | ${m.reachableLisci}/${m.reachableSwung} (${pct(m.reachableLisciPct)}) | ${m.aiBalls} | ${m.reached} | ${pct(m.reachedPct)} | ${m.inBoxBalls} | ${m.inBoxMissed} (${pct(m.inBoxMissedPct)}) |`);
    out.push('');
    out.push('Definizioni: «colpo tentato» = rilascio del tasto del colpo con una palla avversaria in arrivo (ritorni di servizio compresi); «liscio» = tentativo che non tocca la palla. «Palla raggiungibile» = palla avversaria che il giocatore, da dove si trova e partendo fermo, può raggiungere in tempo con la stessa legge dei passi dei tasti (accelerazione della superficie, 7 m/s, 0,15 s di reazione), con arrivo nel riquadro di contatto in altezza e dentro i limiti laterali del campo; «non risposta» = palla raggiungibile che il bot non ha rimandato indietro (liscio o nessun tentativo). «Palla nel riquadro» = palla avversaria entrata davvero nel riquadro di contatto del giocatore (inReach) mentre era in gioco dalla sua parte.');
    out.push('');
  }
  out.push('## File');
  out.push('');
  out.push('- `g0.json`: gli stessi numeri in forma leggibile da programma (finestre, righe del rilascio).');
  out.push('');
  return out.join('\n');
}

main();
