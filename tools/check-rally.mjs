#!/usr/bin/env node
// M7 «scambio di collaudo» (MOVIMENTO-REALE.md): plays the fixed scripted points in the pure sim and prints trace and
// beats. Exit 1 if any beat is missing. Uso: node --experimental-strip-types tools/check-rally.mjs
import { CHECK_RALLY, CHECK_RALLIES, RALLY_BEATS, runCheckRally } from '../src/sim/checkRally.ts';

const f = (v, d = 2) => (typeof v === 'number' && Number.isFinite(v) ? v.toFixed(d) : String(v));
let all = true;
for (const kind of CHECK_RALLIES) {
  const { trace, peakSpeed, beats, ok } = runCheckRally(kind);
  all = all && ok;
  console.log(`\nScambio di collaudo «${kind}» (seme ${CHECK_RALLY.seed}, ${CHECK_RALLY.surface}, ${CHECK_RALLY.difficulty}, ${CHECK_RALLY.real ? 'Reale' : 'Arcade'})`);
  for (const h of trace.hits) {
    const where = h.by === 0 ? `umano x=${f(h.px, 2)} z=${f(h.pz, 1)} v=${f(h.speed, 1)} m/s` : `IA x=${f(h.ax, 2)} z=${f(h.az, 1)} (${h.tactic})`;
    console.log(`  t=${f(h.t)}  ${h.by === 0 ? 'UMANO' : 'IA   '}  ${h.serve ? 'servizio' : h.shot.padEnd(7)}  ${String(Math.round(h.kmh)).padStart(3)} km/h  q=${f(h.quality)}  rimbalzi=${h.bouncesBefore}  palla (${f(h.bx, 1)}, ${f(h.byY, 2)}, ${f(h.bz, 1)})  ${where}`);
  }
  console.log(`  punto: ${trace.point ? `${trace.point.winner === 0 ? 'umano' : 'IA'} vince (${trace.point.reason}) a t=${f(trace.point.t)}` : 'non finito'} | colpi ${trace.hits.length} | falli/let ${trace.calls.length} | velocità massima umano ${f(peakSpeed, 2)} m/s`);
  console.log('  Beats:');
  for (const k of RALLY_BEATS[kind]) console.log(`    ${beats[k].ok ? 'OK ' : 'NO '} ${k}: ${JSON.stringify(beats[k])}`);
  console.log(ok ? '  Esito: pulito' : '  Esito: beats mancanti');
}
console.log(all ? '\nESITO: scambio di collaudo pulito' : '\nESITO: beats mancanti');
process.exit(all ? 0 : 1);
