// Turns the bench summary object into readable Markdown (tools/bench/summary.md). No dependencies.

const f = (v, d = 2) => {
  if (v == null || !Number.isFinite(v)) return '—';
  return v.toFixed(d).replace('.', ',');
};
const p = (s, d = 2) => (s && s.n ? f(s.p50, d) : '—');
const iqr = (s, d = 2) => (s && s.n ? `${f(s.p25, d)}–${f(s.p75, d)}` : '—');
const pct = (v) => (v == null ? '—' : `${f(v, 1)}%`);
const table = (head, rows) => ['| ' + head.join(' | ') + ' |', '| ' + head.map(() => '---').join(' | ') + ' |', ...rows.map((r) => '| ' + r.join(' | ') + ' |')].join('\n');
// M7: mode names can carry the '-real' suffix (M6 Real mode).
const modeBase = (m) => (m.endsWith('-real') ? m.slice(0, -5) : m);
const modeShort = (m) => (modeBase(m) === 'phone' ? 'Telefono' : 'Tastiera') + (m.endsWith('-real') ? ' Reale' : '');
const modeLabel = (m) => {
  const b = modeBase(m) === 'phone' ? 'Telefono (autopilota, colpo al picco)' : 'Tastiera (frecce laterali, tieni e rilascia)';
  return m.endsWith('-real') ? b.replace(')', ', Reale)') : b;
};

export function renderReport(sum, meta = {}) {
  const out = [];
  out.push('# Banco colpi — riepilogo (M0)');
  out.push('');
  out.push(`Generato da \`tools/bench-shots.mjs\`${meta.date ? ` il ${meta.date}` : ''}. Seme ${sum.seed}; ${sum.shots.shotsPerSurface} colpi per superficie; ${sum.matches.matchesPerMode} partite per modalità.`);
  out.push('Definizioni: velocità di uscita = velocità orizzontale della palla (come il numero in HUD); top = rotazione attorno all\'asse laterale in giri/min (positiva = top); altezza sopra la rete = quota della palla al passaggio su x = 0 meno l\'altezza del nastro in quel punto (solo palle che superano la rete); tempo avversario = secondi dal colpo all\'arrivo della palla al piano racchetta dell\'avversario dopo il rimbalzo; distanza avversario = scostamento laterale dal centro del fondo campo; «entro 3 m dal fondo» = rimbalzo a x ≥ 8,885 m fra i colpi dentro.');
  out.push('');

  // --- 21 balls
  out.push('## Prova delle 21 palle (108 km/h, stesso angolo)');
  out.push('');
  const t21 = sum.probes.spinCarry21;
  out.push(`Contatto a fondo campo (x = ${f(t21.contact.x, 3)} m, y = ${f(t21.contact.y, 2)} m), 30 m/s. Angolo scelto perché senza spin la palla cada a 23,2 m: **${f(t21.elevationDeg, 2)}°**.`);
  out.push('');
  out.push(table(['Spin (giri/min)', 'Tipo', 'Distanza (m)', 'Rimbalzo x (m)', 'Dentro'], t21.rows.map((r) => [r.spinRpm, r.kind, f(r.carryM, 2), f(r.bounceX, 2), r.inCourt ? 'sì' : 'no'])));
  out.push('');
  out.push(`Controlli: senza spin ${f(t21.checks.noSpinM, 2)} m; 3000 top **${f(t21.checks.top3000M, 2)} m**; 1000 slice ${f(t21.checks.slice1000M, 2)} m (${t21.checks.slice1000In ? 'dentro' : 'fuori'}).`);
  out.push('');

  // --- stroke clips
  out.push('## Picchi delle clip dei colpi (`public/mocap/strokes.json`)');
  out.push('');
  out.push('Differenze fra fotogrammi consecutivi (50 fps), valore al punto medio; tempi in secondi dall\'impatto. Bacino = linea anche-anche, torace = linea spalle-spalle (piano orizzontale).');
  out.push('');
  out.push(table(
    ['Clip', 'Bacino °/s @ s', 'Torace °/s @ s', 'Mano km/h @ s', 'Racchetta km/h @ s', 'Separazione max ° @ s', 'Ordine dei picchi'],
    Object.entries(sum.probes.strokes).map(([name, c]) => [name, `${c.pelvisDegS} @ ${f(c.pelvisAtS, 2)}`, `${c.chestDegS} @ ${f(c.chestAtS, 2)}`, `${f(c.handKmh, 1)} @ ${f(c.handAtS, 2)}`, `${f(c.racketKmh, 1)} @ ${f(c.racketAtS, 2)}`, `${c.maxSeparationDeg} @ ${f(c.maxSeparationAtS, 2)}`, c.peakOrder]),
  ));
  out.push('');

  // --- gait clips
  out.push('## Andature mocap (`public/mocap/gait.json`): gambe e copertura');
  out.push('');
  out.push('Copertura = velocità massima che i piedi possono seguire (`RUN_MAX_CADENCE` × la velocità registrata; M2: 1,3×). Contatto = distanza stinco-stinco o piede-piede sotto 5 cm; incrocio = caviglia sinistra oltre 5 cm a destra della destra.');
  out.push('');
  out.push(table(
    ['Clip', 'Velocità (m/s)', 'Copertura (m/s)', 'Min stinco-stinco (cm)', 'Min piede-piede (cm)', 'Fotogrammi in contatto', 'Fotogrammi incrociati'],
    Object.entries(sum.probes.gait).map(([name, g]) => [name, f(g.speed, 2), f(g.coverMps, 2), f(g.minShinCm, 1), f(g.minFootCm, 1), `${g.contactFrames}/${g.frames}`, `${g.crossedFrames}/${g.frames}`]),
  ));
  out.push('');

  // --- shots
  out.push('## Colpi di scambio (simulati, per superficie)');
  out.push('');
  out.push(`Miscela dei colpi del giocatore-bot: ${Object.entries(sum.shots.surfaces.hard.byShot).map(([k, v]) => `${k} ${pct(v.sharePct)}`).join(', ')}.`);
  out.push('');
  const shotRows = [];
  for (const [name, s] of Object.entries(sum.shots.surfaces)) {
    shotRows.push([
      name, s.shots, pct(s.outcomes.inPct), pct(s.outcomes.netPct), pct(s.outcomes.longPct), pct(s.outcomes.widePct),
      `${p(s.exitSpeedKmh, 1)} (${iqr(s.exitSpeedKmh, 1)})`, `${p(s.exitTopspinRpm, 0)} (${iqr(s.exitTopspinRpm, 0)})`,
      `${p(s.netClearInM)} (${iqr(s.netClearInM)})`, p(s.flightS, 2), `${p(s.postBounceKmh, 1)} (${iqr(s.postBounceKmh, 1)})`,
      `${p(s.tAvailS, 2)} (${iqr(s.tAvailS, 2)})`, p(s.oppDistM), pct(s.inNearBaselinePct),
    ]);
  }
  out.push(table(
    ['Superficie', 'Colpi', 'Dentro', 'Rete', 'Lungo', 'Largo', 'Velocità uscita km/h p50 (p25–p75)', 'Top giri/min p50 (p25–p75)', 'Sopra rete m p50 (p25–p75)', 'Volo s p50', 'Dopo rimbalzo km/h p50 (p25–p75)', 'Tempo avv. s p50 (p25–p75)', 'Dist. avv. m p50', 'Entro 3 m dal fondo'],
    shotRows,
  ));
  out.push('');
  out.push('### Per tipo di colpo');
  out.push('');
  const typeRows = [];
  for (const [name, s] of Object.entries(sum.shots.surfaces)) {
    for (const [type, b] of Object.entries(s.byShot)) {
      if (b.n === 0) continue;
      typeRows.push([name, type, b.n, pct(b.inPct), p(b.speedKmh, 1), p(b.topspinRpm, 0), p(b.netClearM), p(b.tAvailS, 2)]);
    }
  }
  out.push(table(['Superficie', 'Colpo', 'n', 'Dentro', 'Velocità km/h p50', 'Top giri/min p50', 'Sopra rete m p50', 'Tempo avv. s p50'], typeRows));
  out.push('');

  // --- matches
  out.push('## Partite intere contro l\'IA (difficoltà normal, 1 set)');
  out.push('');
  const mRows = [];
  for (const [mode, m] of Object.entries(sum.matches.modes)) {
    const gs = m.groundstrokes;
    mRows.push([
      modeLabel(mode),
      `${m.matchesComplete}/${m.matches}`, m.points, pct(m.pointsWonPct),
      `${p(m.rallyHitsExclServe)} (${iqr(m.rallyHitsExclServe)})`, `${p(m.hitsInclServe)} (${iqr(m.hitsInclServe)})`,
      `${p(m.humanDistMPerPoint)} (${iqr(m.humanDistMPerPoint)})`, `${p(m.aiDistMPerPoint)} (${iqr(m.aiDistMPerPoint)})`,
      pct(m.reachedPct), pct(m.reachedRallyPct),
      // G0: lisci (swings with no contact) and reachable balls left unanswered (older summaries have no `lisci`).
      m.lisci ? `${m.lisci.lisci} (${pct(m.lisci.lisciPct)})` : '—',
      m.lisci ? `${m.lisci.reachableMissed} (${pct(m.lisci.reachableMissedPct)})` : '—',
    ]);
  }
  out.push(table(['Modalità', 'Partite', 'Punti', 'Punti vinti', 'Colpi scambio (senza servizio) p50 (p25–p75)', 'Colpi nel punto (con servizio) p50 (p25–p75)', 'Metri umano/punto p50 (p25–p75)', 'Metri IA/punto p50 (p25–p75)', 'Palle avversarie raggiunte', 'Raggiunte in scambio', 'Lisci del bot (su colpi tentati)', 'Palle raggiungibili non risposte'], mRows));
  out.push('');
  out.push('G0 (dal 30/12): «lisci» = colpi di scambio del bot umano che non toccano la palla (vedi `docs/bench/g0.md`); «palle raggiungibili non risposte» = palle avversarie che il bot poteva raggiungere correndo in tempo (stessa legge dei passi dei tasti) e che non ha rimandato indietro.');
  out.push('');
  const sRows = [];
  for (const [mode, m] of Object.entries(sum.matches.modes)) {
    const gs = m.groundstrokes;
    sRows.push([
      modeShort(mode),
      `${p(gs.vBeforeMps)} / ${p(gs.vImpactMps)} / ${p(gs.vAfterMps)}`,
      `${gs.wideN} (${pct(gs.widePct)})`,
      `${p(gs.vImpactWideMps)} (${iqr(gs.vImpactWideMps)})`,
      p(gs.quality, 2),
    ]);
  }
  out.push(table(['Modalità', 'Velocità a −0,4 s / impatto / +0,4 s (m/s, p50)', 'Colpi larghi (≥ 3 m/s a −0,4 s)', 'Velocità all\'impatto nei colpi larghi m/s p50 (p25–p75)', 'Qualità p50'], sRows));
  out.push('');
  out.push('Slittamento del piede piantato (M2, misura reale): i piedi mostrati a schermo (gambe dei colpi mocap, gambe mocap della corsa, gambe procedurali del motore di passi, con le stesse regole di player.ts: corpo girato verso la palla, preparazione del colpo ignorata mentre si corre, gambe del colpo con la dissolvenza di 0,12 s fra clip e passi) sono seguiti nello spazio del campo a 60 Hz. Un piede è piantato quando la caviglia sta entro 2 cm dalla caviglia più bassa; se resta piantato tra due campioni, lo spostamento orizzontale è slittamento. «Passi oltre 1 cm» = appoggi con più di 1 cm di slittamento totale; «campioni piantati in movimento» = campioni piantati con il piede che scorre oltre 5 cm/s. Non sono contati i tratti in scivolata (posa forzata) né i salti di reset (palla fuori gioco, salti di tempo). Le gambe mocap sono misurate nelle coordinate della clip (il retargeter riscala le proporzioni del personaggio: non modellato); la dissolvenza di 0,12 s fra corsa e posa del colpo e quella fra corsa e passo (fuori dai colpi) non sono modellate; le gambe della clip del colpo in piedi sono misurate come sono (il loro piccolo movimento a bassa velocità entra nel conto). Contatti gambe / incroci / minima distanza stinco-stinco: misurati sulle gambe mostrate (frameLegGap sul fotogramma disegnato: gambe della clip del colpo, gambe procedurali del motore di passi, incrocio fra le due fonti), a 60 Hz, in gioco, fuori da scivolate e salti; contatto = distanza sotto 5 cm, incrocio = caviglia sinistra oltre 5 cm a destra della destra. M2 (28/12/2026): i piedi piantati stanno fissi nello spazio del campo anche quando il corpo si gira verso la palla (passi di perno, un piede alla volta); il largo atterraggio dello split step resta largo e rientra solo con passi veri; la presa del piede dipende dalla superficie (FOOT_SLIP in config.ts: presa in m/s²: terra 6, erba 10, cemento 14, indoor 15; scivolamento per m/s² oltre la presa: terra 0,13, erba 0,02, cemento 0,005, indoor 0,004), quindi la terra scivola molto più delle altre superfici e alza polvere. Lo slittamento per superficie è nella tabella «Per superficie» (cm per metro e cm per appoggio: la terra è la più scivolosa in entrambe le modalità per appoggio; per metro, in tastiera, sta in testa erba perché si muove più piano, con passi più corti).');
  out.push('');
  const fRows = [];
  for (const [mode, m] of Object.entries(sum.matches.modes)) {
    const fs = m.footSlip;
    const lg = m.legs;
    fRows.push([
      modeShort(mode),
      f(fs.runM, 1), f(fs.slipM, 2), f(fs.slipCmPerMetre, 2),
      fs.plantedStances, f(fs.stanceSlipMeanCm, 2), f(fs.stanceSlipMaxCm, 1), `${fs.stepsOver1cm} (${pct(fs.stepsOver1cmPct)})`, pct(fs.plantedMovingPct),
      lg.contactEvents, lg.crossEvents, f(lg.minShinCm, 1), lg.samples60Hz,
    ]);
  }
  out.push(table(['Modalità', 'Metri corsi', 'Metri slittati', 'cm per metro corso', 'Appoggi (piedi piantati)', 'Slittamento per appoggio medio cm', 'Slittamento max per appoggio cm', 'Passi oltre 1 cm', 'Campioni piantati in movimento', 'Contatti gambe', 'Incroci', 'Min stinco-stinco cm', 'Campioni gambe (60 Hz)'], fRows));
  out.push('');
  const bRows = [];
  for (const [mode, m] of Object.entries(sum.matches.modes)) {
    bRows.push([
      modeShort(mode),
      `${p(m.netClearInM)} (${iqr(m.netClearInM)})`, `${p(m.netClearAllM)} (${iqr(m.netClearAllM)})`,
      pct(m.depth.nearBaselinePct), `${m.depth.inShots}`,
      `${p(m.spin.topspinShotsRpm, 0)} (${iqr(m.spin.topspinShotsRpm, 0)})`, `${p(m.spin.allRallyRpm, 0)} (${iqr(m.spin.allRallyRpm, 0)})`,
    ]);
  }
  out.push(table(['Modalità', 'Sopra rete, palle dentro m p50 (p25–p75)', 'Sopra rete, tutte le palle che passano m p50 (p25–p75)', 'Colpi dentro entro 3 m dal fondo', 'Colpi dentro', 'Top giri/min (colpi top) p50 (p25–p75)', 'Giri/min (tutti i colpi) p50 (p25–p75)'], bRows));
  out.push('');
  const cRows = [];
  for (const [mode, m] of Object.entries(sum.matches.modes)) {
    const h = m.shotsHuman;
    const total = ['topspin', 'slice', 'flat', 'lob', 'drop', 'serve'].reduce((a, n) => a + h[n].n, 0);
    cRows.push([
      modeShort(mode), total,
      ...['topspin', 'slice', 'flat', 'lob', 'drop', 'serve'].map((n) => `${h[n].n} (${pct(h[n].pct)})`),
    ]);
  }
  out.push('Colpi del giocatore-bot (l\'avversario gioca quasi solo top e palloncini):');
  out.push('');
  out.push(table(['Modalità', 'Colpi totali', 'Top', 'Taglio', 'Piatto', 'Palloncino', 'Smorzata', 'Servizio'], cRows));
  out.push('');
  out.push('### Per superficie');
  out.push('');
  const psRows = [];
  for (const [mode, m] of Object.entries(sum.matches.modes)) {
    for (const [surf, b] of Object.entries(m.bySurface)) {
      psRows.push([modeShort(mode), surf, b.matches, b.points, p(b.rallyShots), pct(b.reachedPct), p(b.humanDistMPerPoint), p(b.vImpactWideMps), b.footSlipCmPerMetre != null ? b.footSlipCmPerMetre.toFixed(2) : '—', b.stanceSlipMeanCm != null ? b.stanceSlipMeanCm.toFixed(1) : '—']);
    }
  }
  out.push(table(['Modalità', 'Superficie', 'Partite', 'Punti', 'Colpi scambio p50', 'Raggiunte', 'Metri umano/punto p50', 'Impatto colpi larghi m/s p50', 'Slittamento piedi cm/m', 'Slittamento per appoggio cm'], psRows));
  out.push('');
  out.push('## File');
  out.push('');
  out.push('- `shots-<superficie>.csv`: un riga per colpo (10.000 per superficie).');
  out.push('- `matches-points.csv`: una riga per punto (tutte le partite).');
  out.push('- `matches-hits.csv`: una riga per colpo di scambio del giocatore-bot.');
  out.push('- `summary.json`: tutti i numeri di questo riepilogo, in forma leggibile da programma.');
  out.push('');
  return out.join('\n');
}
