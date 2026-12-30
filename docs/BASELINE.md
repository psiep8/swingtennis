# Baseline grafica e misure (24/12/2026, tappa 0)

Misure reali fatte nel browser dopo le correzioni della tappa 0. Servono come termine di confronto per le tappe successive: non sono un dato universale, valgono per questo computer e questo browser.

## Ambiente

- Commit di partenza: `4f4327d2a421a2eacc4795187a519ddac9e4e570`, più le modifiche della tappa 0 (regola licenze in `AGENTS.md`, avvisi di console, documenti).
- Browser: Chromium incorporato di Freebuff, GPU **Qualcomm Adreno X1-45** (ANGLE, Direct3D 11), schermo a 120 Hz.
- Server: Vite in sviluppo, `http://127.0.0.1:5173`.
- Qualità forzata `?qualita=alta` (e `media` dove indicato), vista **Lontana**, partita ferma al servizio, riquadro QR chiuso.
- FPS: media su 180–200 fotogrammi misurati con `requestAnimationFrame`; `p95` = 95% dei fotogrammi sotto questo tempo; `peggiore` = fotogramma più lento.
- Chiamate e triangoli: scena disegnata senza i passaggi a schermo intero (occlusione, antialiasing, bloom). In alta il contatore di three.js segna solo l'ultimo passaggio, quindi è stato letto con i passaggi spenti e poi riaccesi.

## 1280 × 720, qualità alta

| Superficie | FPS | Media ms | p95 ms | Peggiore ms | Chiamate | Triangoli | Geometrie | Texture |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Terra | 120,0 | 8,33 | 9,7 | 10,4 | 112 | 413.159 | 87 | 109 |
| Erba | 117,3 | 8,53 | 9,6 | — | 113 | 414.897 | 84 | 114 |
| Cemento | 119,4 | 8,38 | 9,8 | 16,6 | 117 | 474.865 | 82 | 115 |
| Indoor | 119,9 | 8,34 | 9,5 | 15,6 | 121 | 426.635 | 86 | 114 |

## 1920 × 1080 (TV), qualità alta

| Superficie | FPS | Media ms | p95 ms | Peggiore ms | Chiamate | Triangoli |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Terra | 92,0 | 10,87 | 13,2 | 14,8 | 112 | 413.159 |
| Erba | 91,1 | 10,98 | 12,4 | 67,4 | 113 | 414.897 |
| Cemento | 83,7 | 11,95 | 13,6 | 70,0 | 117 | 474.865 |
| Indoor | 92,0 | 10,86 | 13,7 | 39,0 | — | — |

- Indoor a 1920 × 1080, qualità **media** (renderer semplice): 102,5 FPS, 9,75 ms di media, p95 12,2 ms, peggiore 18,4 ms, 117 chiamate, 411.932 triangoli.
- I fotogrammi peggiori (39–70 ms) compaiono durante la misura e vanno seguiti nelle tappe successive: possono essere caricamenti o compilazione di materiali.
- Caricamento pagina (cemento, 1280 × 720): evento `load` a 231 ms; 151 risorse richieste, nessuna fallita.

## Controlli fatti

- `npm test`: 156 test, 156 passati.
- `npm run typecheck`: pulito.
- `npm run build`: pulito (avviso già noto: `mocapClips.js` 725 kB > 500 kB).
- Console: dopo le correzioni nessun errore e nessun avviso; nessuna richiesta di rete fallita.
- Schermate guardate il 24/12 a 1280 × 720, qualità alta: Terra, Erba, Cemento, Indoor (vista Lontana), replay erba «Venue dall'alto» e «Dagli spalti».
- **Difetti delle schermate del 22/12**: le bande nere seghettate lungo i lati del campo in terra e la struttura scura nel replay dell'erba **non ci sono più** nel codice attuale.

## Correzioni della tappa 0

- `src/render/pbr.ts`: `side` non passato vuoto a three.js (ora `FrontSide` di serie). Toglie due avvisi in console.
- `src/render/scene.ts`: tipo d'ombra `PCFShadowMap` (three.js 0.188 ha tolto `PCFSoftShadowMap`). Toglie un avviso in console.
- `AGENTS.md`: regola licenze aggiornata (CC0, CC BY, CC BY-SA, o nostro; preferire CC0, poi CC BY; asset realistici e personalizzabili).
- `README.md`: titolo e stato del progetto aggiornati, tolte istruzioni da kit di partenza, esempio nomi senza atleta reale.
- `docs/COLPI.md`: nota che le volée sono animate ma non ancora giocabili in partita.

## Non ancora misurato (da fare nelle prossime tappe)

- Partita in corso (scambi, replay, particelle, segni) e sessione di 10 minuti.
- Qualità bassa e media a vista su tutte le superfici; viste Vicina e POV; primi piani.
- Schermo 4K, TV vera, telefono vero (in questa fase si gioca con PC/TV e tastiera).
- Memoria GPU reale e tempo di compilazione degli shader.

---

# Fase M0 — Movimento reale: numeri di partenza (28/12/2026)

Numeri misurati con il banco `tools/bench-shots.mjs` (fase M0 di `docs/MOVIMENTO-REALE.md`). Sono il termine di confronto delle fasi successive: descrivono il gioco così com'è, **senza modifiche alla fisica né al feel**.

## Come si riproduce

- Comando: `node --experimental-strip-types tools/bench-shots.mjs --out=docs/bench` (seme 1; 10.000 colpi per superficie; 60 partite per modalità, 1 set, difficoltà normal). Durata 301,7 s su questo computer (Node v24.18.0).
- File prodotti in `docs/bench/`: `shots-hard.csv`, `shots-clay.csv`, `shots-grass.csv`, `shots-indoor.csv` (una riga per colpo), `matches-points.csv` (una riga per punto), `matches-hits.csv` (una riga per colpo di scambio del giocatore-bot), `summary.json`, `summary.md` (riepilogo leggibile). Prova rapida: `--shots=200 --matches=2` in circa 10 s.
- Il banco importa i moduli puri del gioco (`src/sim/ball.ts`, `shot.ts`, `match.ts`, `src/render/mocapClips.ts`, `mocapRun.ts`, `mocapPlayer.ts`) senza browser. I codici sono in `tools/bench/` (`stats.mjs`, `probes.mjs`, `shots.mjs`, `matches.mjs`, `report.mjs`).
- Modifiche M0 al gioco: replay automatico a **×0,25** (×0,19 sui punti persi sulla rete) e **vista di debug** (tasto `G` o `?debug=1`). Nient'altro: la fisica, i colpi, l'IA e il feel sono quelli di prima.

## Definizioni

- **Velocità di uscita**: velocità orizzontale della pallina subito dopo il colpo (la stessa del numero in HUD), km/h.
- **Top**: rotazione attorno all'asse laterale in giri/min (positiva = top, negativa = taglio).
- **Altezza sopra la rete**: quota del centro della pallina al passaggio su x = 0 meno l'altezza del nastro in quel punto; conteggiata solo per le palle che superano la rete.
- **Tempo avversario**: secondi dal colpo all'arrivo della pallina (dopo il rimbalzo) al piano racchetta dell'avversario (x = 11,8 m). «—» se la pallina non ci arriva (smorzate che rimbalzano due volte prima, pallonetti ecc.).
- **Distanza avversario**: scostamento laterale |z| del rimbalzo dal centro del fondo campo.
- **Entro 3 m dal fondo**: colpi dentro con rimbalzo a x ≥ 8,885 m (3 m prima della linea di fondo, x = 11,885 m).
- **Colpi di scambio (banco)**: 10.000 per superficie con contatto variabile (x da −10 a −1 m, y 0,45–1,65 m, z ±3,5 m), potenza 0,1–1, tempo (errore sul momento ideale ±0,95), bersaglio (profondità 7,2–10,4 m, laterale fin dentro le righe di singolo, con errore). Miscela dei tipi del bot: top 51,2%, taglio 25,3%, piatto 17,5%, palloncino 3,1%, smorzata 3,0%.
- **Partite**: 60 partite per modalità (15 per superficie) contro l'IA del gioco a difficoltà normal. Bot **telefono**: usa l'autopilota (si muove da solo, come col telefono) e colpisce al picco con errore di tempo ±0,022 s. Bot **tastiera**: si muove di lato con le frecce (7 m/s, nessun autopilota) e tiene premuto il tasto per 0,8 × potenza, rilasciandolo prima dell'ingresso della palla nella finestra di contatto.
- **Colpi larghi**: colpi di scambio con almeno 3 m/s a −0,4 s dall'impatto. La velocità all'impatto è la media su 0,05 s centrata sull'impatto.
- **Palle avversarie raggiunte**: palle dell'IA arrivate in campo e giocabili (esclusi gli ace) su cui il bot ha effettivamente colpito. «In scambio»: solo quelle dopo la risposta alla battuta.
- **Slittamento (stima)**: per ogni passo di simulazione in gioco, metri corsi dal giocatore oltre quanto i piedi possano coprire con l'andatura mocap scelta per quella direzione (copertura = 2 × velocità della clip, `RUN_MAX_CADENCE`). È una stima dal movimento del simulatore (posizione e andatura), non un contatto piede-suolo misurato nel rendering. Episodi = tratti contigui con slittamento > 0,25 m/s.
- **Contatti gambe**: campionamento a 60 Hz dei frame di corsa mocap effettivamente usati dal personaggio (peso > 0,25): distanza minima fra stinchi e fra piedi (sotto 5 cm = contatto) e incrocio delle caviglie. In modalità tastiera il campione è 0: a 7 m/s laterali il peso dell'andatura mocap è 0 (fade a 2,6 × velocità camminata) e il personaggio passa ai passi procedurali.
- **Picchi delle clip**: differenze finite fra fotogrammi consecutivi (50 fps), valore al punto medio; tempi in secondi dall'impatto.

## Prova delle 21 palle (108 km/h, stesso angolo)

Contatto a fondo campo (x = −11,885 m, y = 1,00 m), 30 m/s. Angolo scelto perché senza spin la palla cada a 23,2 m: **7,61°**.

| Spin (giri/min) | Tipo | Distanza (m) | Rimbalzo x (m) | Dentro |
| ---: | --- | ---: | ---: | --- |
| −1000 | taglio | 27,79 | 15,90 | no |
| −800 | taglio | 26,91 | 15,02 | no |
| −600 | taglio | 26,09 | 14,20 | no |
| −400 | taglio | 25,10 | 13,21 | no |
| −200 | taglio | 24,17 | 12,28 | no |
| 0 | piatto | 23,22 | 11,33 | sì |
| 200 | top | 22,25 | 10,36 | sì |
| 400 | top | 21,51 | 9,63 | sì |
| 600 | top | 20,85 | 8,96 | sì |
| 800 | top | 20,34 | 8,46 | sì |
| 1000 | top | 19,84 | 7,95 | sì |
| 1200 | top | 19,41 | 7,52 | sì |
| 1400 | top | 19,06 | 7,18 | sì |
| 1600 | top | 18,71 | 6,83 | sì |
| 1800 | top | 18,45 | 6,57 | sì |
| 2000 | top | 18,19 | 6,30 | sì |
| 2200 | top | 17,92 | 6,04 | sì |
| 2400 | top | 17,75 | 5,86 | sì |
| 2600 | top | 17,57 | 5,68 | sì |
| 2800 | top | 17,39 | 5,50 | sì |
| 3000 | top | 17,21 | 5,33 | sì |

Controlli: senza spin 23,22 m; 3000 top **17,21 m**; 1000 taglio 27,79 m (fuori, x 15,90).

## Picchi delle clip dei colpi (`public/mocap/strokes.json`)

Bacino = linea anche-anche, torace = linea spalle-spalle (piano orizzontale).

| Clip | Bacino °/s @ s | Torace °/s @ s | Mano km/h @ s | Racchetta km/h @ s | Ordine dei picchi (dal più presto) |
| --- | --- | --- | --- | --- | --- |
| forehand | 202 @ −0,01 | 451 @ −0,03 | 22,0 @ −0,01 | 53,4 @ +0,05 | torace, bacino, mano, racchetta |
| backhand1 | 334 @ −0,05 | 406 @ −0,03 | 20,2 @ −0,01 | 53,1 @ +0,03 | bacino, torace, mano, racchetta |
| backhand2 | 371 @ −0,09 | 727 @ −0,03 | 18,5 @ −0,05 | 73,6 @ −0,01 | bacino, mano, torace, racchetta |
| serve | 249 @ −0,03 | 987 @ +0,01 | 24,4 @ +0,17 | 66,8 @ +0,07 | bacino, torace, racchetta, mano |
| smash | 193 @ +0,09 | 451 @ +0,17 | 20,7 @ −0,01 | 70,8 @ +0,03 | mano, racchetta, bacino, torace |
| volleyFh | 137 @ +0,19 | 278 @ +0,13 | 17,1 @ −0,01 | 54,6 @ +0,03 | mano, racchetta, torace, bacino |
| volleyBh | 114 @ +0,27 | 238 @ −0,07 | 20,0 @ −0,01 | 48,9 @ +0,03 | torace, mano, racchetta, bacino |

## Andature mocap (`public/mocap/gait.json`): gambe e copertura

Copertura = velocità massima che i piedi possono seguire (2 × velocità registrata). Contatto = distanza stinco-stinco o piede-piede sotto 5 cm; incrocio = caviglia sinistra oltre 5 cm a destra della destra.

| Clip | Velocità (m/s) | Copertura (m/s) | Min stinco-stinco (cm) | Min piede-piede (cm) | Fotogrammi in contatto | Fotogrammi incrociati |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| walkBack | 0,58 | 1,16 | 20,4 | 16,6 | 0/60 | 0/60 |
| jogBack | 1,06 | 2,12 | 19,0 | 17,7 | 0/34 | 0/34 |
| walkRight / walkLeft | 0,51 | 1,02 | 19,2 | 17,8 | 0/59 | 0/59 |
| jogLeft / jogRight | 1,52 | 3,04 | 24,8 | 26,4 | 0/38 | 0/38 |
| jogFwd | 5,70 | 11,40 | 22,2 | 43,6 | 0/47 | 0/47 |
| sprintFwd | 8,60 | 17,20 | 21,0 | 48,5 | 0/34 | 1/34 |
| walkFwd | 0,96 | 1,92 | 18,8 | 30,4 | 0/68 | 0/68 |
| idle | 0,00 | 0,00 | 55,6 | 65,5 | 0/126 | 0/126 |

Nessuna clip pura ha contatti fra le gambe; l'unico incrocio è un fotogramma di `sprintFwd` (caviglia sinistra oltre la destra).

## Colpi di scambio simulati (10.000 per superficie)

| Superficie | Dentro | Rete | Lungo | Largo | Velocità uscita km/h p50 (p25–p75) | Top giri/min p50 (p25–p75) | Sopra rete m p50 (p25–p75) | Volo s p50 | Dopo rimbalzo km/h p50 (p25–p75) | Tempo avv. s p50 (p25–p75) | Dist. avv. m p50 | Entro 3 m dal fondo |
| --- | ---: | ---: | ---: | ---: | --- | --- | --- | ---: | --- | --- | ---: | ---: |
| hard | 90,0% | 0,4% | 7,3% | 1,5% | 84,5 (73,8–96,1) | 2483 (−1623–2483) | 0,67 (0,30–1,04) | 0,82 | 47,7 (37,9–54,1) | 1,02 (0,86–1,25) | 1,60 | 59,5% |
| clay | 89,5% | 0,6% | 7,5% | 1,6% | 84,3 (73,8–96,1) | 2483 (−1623–2483) | 0,67 (0,31–1,04) | 0,82 | 47,3 (34,4–53,7) | 1,03 (0,86–1,25) | 1,60 | 59,0% |
| grass | 89,8% | 0,3% | 7,3% | 1,7% | 84,5 (73,9–96,5) | 2483 (−1623–2483) | 0,66 (0,28–1,03) | 0,82 | 48,5 (39,9–55,0) | 1,02 (0,85–1,23) | 1,66 | 58,6% |
| indoor | 90,0% | 0,6% | 7,1% | 1,7% | 84,3 (74,0–96,0) | 2483 (−1623–2483) | 0,67 (0,30–1,03) | 0,82 | 48,0 (38,3–54,4) | 1,02 (0,86–1,24) | 1,66 | 59,1% |

Per tipo (tutte le superfici insieme, dentro %): top 92,7–93,2%, taglio 86,5–88,0%, piatto 81,7–83,1%, palloncino 97,1–99,0%, smorzata 95,3–96,3%. Velocità p50: top ~89,5, taglio ~72, piatto ~97, palloncino ~28, smorzata ~40 km/h. Giri/min p50: top 2483, taglio −1623, piatto 573, palloncino 1146, smorzata −1146.

## Partite intere contro l'IA (60 per modalità, difficoltà normal, 1 set)

| Modalità | Punti | Punti vinti | Colpi scambio p50 (p25–p75) | Colpi nel punto p50 (p25–p75) | Metri umano/punto p50 (p25–p75) | Metri IA/punto p50 (p25–p75) | Palle avversarie raggiunte | Raggiunte in scambio |
| --- | ---: | ---: | --- | --- | --- | --- | ---: | ---: |
| Telefono (autopilota, colpo al picco) | 2640 | 65,9% | 3,00 (2,00–5,00) | 4,00 (3,00–6,00) | 9,74 (6,70–14,47) | 12,18 (8,21–14,59) | 76,9% (5203/6768) | 75,1% (4146/5517) |
| Tastiera (frecce laterali, tieni e rilascia) | 4193 | 50,3% | 2,00 (1,00–3,00) | 3,00 (2,00–4,00) | 2,39 (1,46–4,00) | 10,05 (6,72–12,96) | 64,1% (5008/7813) | 54,2% (3090/5698) |

| Modalità | Velocità a −0,4 s / impatto / +0,4 s (m/s, p50) | Colpi larghi (≥ 3 m/s a −0,4 s) | Velocità all'impatto nei colpi larghi m/s p50 (p25–p75) | Qualità p50 |
| --- | --- | --- | --- | ---: |
| Telefono | 2,10 / 0,94 / 4,09 | 2093 (40,2%) | 3,00 (1,09–3,64) | 0,67 |
| Tastiera | 0,00 / 0,00 / 0,00 | 7 (0,1%) | 0,00 (0,00–0,00) | 0,77 |

| Modalità | Metri corsi | Metri slittati (stima) | cm per metro corso | Slittamento medio m/s | Slittamento max m/s | Episodi | Contatti gambe | Incroci | Min stinco-stinco cm | Campioni gambe (60 Hz) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Telefono | 25.899 | 4.766 | 18,4 | 1,52 | 7,45 | 12.812 | 0 | 20 | 19,0 | 462.740 |
| Tastiera | 3.657 | 2.069 | 56,6 | 3,96 | 3,96 | 60 | 0 | 0 | — | 0 |

| Modalità | Sopra rete, palle dentro m p50 (p25–p75) | Colpi dentro entro 3 m dal fondo | Colpi dentro | Top giri/min (colpi top) p50 | Giri/min (tutti i colpi) p50 (p25–p75) |
| --- | --- | ---: | ---: | ---: | --- |
| Telefono | 0,76 (0,50–1,02) | 53,9% | 4142 | 2483 | 2483 (−1146–2483) |
| Tastiera | 0,72 (0,43–1,06) | 53,8% | 3976 | 2483 | 2483 (−1146–2483) |

Colpi del giocatore-bot (l'avversario gioca quasi solo top e palloncini): telefono 6699 colpi — top 40,2%, taglio 19,3%, piatto 13,3%, palloncino 2,4%, smorzata 2,4%, servizio 22,3%; tastiera 7263 colpi — top 36,0%, taglio 16,8%, piatto 11,9%, palloncino 2,0%, smorzata 2,3%, servizio 31,0%.

Per superficie (telefono): raggiunte hard 82,3%, clay 75,9%, grass 71,0%, indoor 80,9%; impatto nei colpi larghi p50 2,40 / 1,63 / 3,96 / 2,44 m/s. (Tastiera): raggiunte 64,5% / 65,2% / 62,2% / 64,1%; impatto larghi 0,00 m/s (7 colpi in tutto).

## Vista di debug e replay a 0,25×

- **Replay**: `REPLAY_SPEED = 0,25` in `src/main.ts` (×0,19 sui punti persi sulla rete, `REPLAY_SPEED_NET = 0,19`); il banner e il pannello di debug mostrano «REPLAY ×0,25». Il resto del replay è invariato (finestra, inquadrature, interruzione con un colpo).
- **Vista di debug** (tasto `G`, oppure `?debug=1`; in sviluppo `window.debug` con `toggle` e `stats`): `src/render/debugView.ts` (canvas e stato: impronte, campioni, picchi), `src/render/debugMath.ts` (matematica pura: appoggi, passo, falcata, velocità angolari/lineari, picchi del colpo), `src/render/debugDraw.ts` (scheletro, mappa, pannello), `src/render/debugGraph.ts` (grafico dei picchi), `src/render/debugTheme.ts` (colori, etichette, helper). Mostra:
  - scheletro sovrapposto ai due personaggi (ossa del rig, racchetta in bianco fino alla punta);
  - mappa del campo con le impronte: ellissi piene = appoggi (piede sinistro chiaro, destro pieno), puntini = piede basso che striscia (trascinamento oltre 10 cm), linea sottile = sequenza dei passi;
  - pannello **DIAGNOSTICA**: velocità del giocatore (spostamento nella finestra di gioco), ultimo passo (piede opposto), ultima falcata (stesso piede), numero di appoggi, fase, posizione della palla;
  - pannello **PICCHI DEL COLPO**: finestra di 1,6 s con curve di anche e torace (°/s) e mano e racchetta (m/s, in legenda in km/h), linea tratteggiata all'impatto, pallini sui picchi dell'ultimo colpo, e la tabella dell'ultimo colpo con valori, tempi rispetto all'impatto e ordine dei picchi (0,35 s dopo l'impatto).
  - Durante il replay i dati sono ricalcolati dal replay stesso (allo ×0,25); a ogni nuovo punto o salto di tempo i campioni ripartono da zero.
- **Verifiche viste** (Edge headless, 1280 × 720, `?avvio=1&debug=1&qualita=bassa&set=1`, 28/12): scheletro, impronte, grafico e tabella del servizio (anche 610 °/s @ +0,09 s, torace 1081 °/s @ +0,10 s, mano 59 km/h @ +0,09 s, racchetta 113 km/h @ +0,07 s, ordine racchetta→anche→mano→torace); `G` spegne e riaccende la vista; banner e pannello dicono REPLAY ×0,25; nessun errore in console. In modalità `?debug=1` la tavola è in alto a sinistra (sotto il punteggio), i pannelli a destra della mappa, senza coprire il riquadro del telefono.
- I picchi del servizio in partita sono quelli della posa in gioco (mocap + fusione con la posa procedurale), non della clip pura della tabella sopra: per questo l'ordine può differire.

## Confronto con i riferimenti [C] di `docs/MOVIMENTO-REALE.md`

| Grandezza | Riferimento [C] | Base M0 |
| --- | --- | --- |
| Impatto nei colpi larghi, telefono | 0,3–0,8 m/s | 3,00 m/s (p25–p75 1,09–3,64) |
| Impatto nei colpi larghi, tastiera | 0–0,2 m/s | 0,00 m/s |
| Sopra la rete (palle dentro) | 1,13–1,24 m | 0,76 m |
| Colpi dentro entro 3 m dal fondo | 70–71% | 53,9% |
| Top p50 | ~1800 giri/min | 2483 giri/min |
| 3000 giri top a 108 km/h | 17,2 m | 17,21 m |
| Slittamento piedi | sopra ~3 m/s | 18,4% dei metri corsi, 1,52 m/s medi (telefono); 56,6%, 3,96 m/s (tastiera) |
| Contatti gambe | da misurare | 0 contatti; 20 incroci su 462.740 campioni |
| Scambi p50 | 4,5–4,9 colpi (Australian Open 2017) | 3,00 (telefono), 2,00 (tastiera) |

Questi scostamenti sono il punto di partenza delle fasi successive (M1+): non sono stati corretti in M0.

## Non verificato in M0

- Vista di debug e replay guardati solo in Edge headless a 1280 × 720 (qualità bassa): non a 60 Hz reali con telefono, TV o schermo intero.
- Le impronte usano le ossa delle dita dei piedi (`LeftToeBase`, `RightToeBase`) sotto 7,5 cm: la soglia non è stata tarata su tutti i tipi di corridore (solo su questo rig). Con la corsa manuale veloce (7 m/s, passi procedurali) le dita restano basse: compaiono soprattutto impronte di trascinamento e passo/falcata possono saltare gli appoggi intermedi.
- Lo slittamento è una stima dalla copertura delle andature, non una misura del piede sul terreno renderizzato; i contatti gambe vengono dai frame di andatura mocap (peso > 0,25), non dai frame di colpo.
- Il banco misura il simulatore senza rendering né audio; non include il telefono vero né la latenza di rete.

---

# Fase M1 — Colpire in corsa e frenare dopo (28/12/2026)

Fase M1 di `docs/MOVIMENTO-REALE.md` (priorità P1) più le accelerazioni di §2.2. Il banco è lo stesso di M0 (`node --experimental-strip-types tools/bench-shots.mjs --out=docs/bench`, 270,2 s): i file in `docs/bench/` ora sono la prova M1, i numeri M0 restano in questa pagina. I test esistenti non sono stati toccati.

## Cosa è cambiato

- **Legge di movimento** (`src/sim/footwork.ts`): prima la velocità voluta era `gap * 5` (rallenta e arriva fermo sul punto). Ora c'è `brakeSpeed(gap, maxV, brake)`: la velocità che permette di fermarsi sul punto frenando a `brake`. `stepSpeed` / `stepAxis` sono il controllore a un asse (avvio a `accel`, frenata a `brake`, inversione a `turn`, tutti per superficie con `moveRates`); `settleTime` dice fra quanto il giocatore è fermo sul punto. `hitRunSpeed` è il profilo della palla larga: si arriva a `hitSpeed` sugli ultimi `hitZone` metri prima del punto, poi si frena e ci si ferma `hitSpeed² / (2 · brake)` metri oltre il punto.
- **Autopilota del telefono** (`src/sim/autoMove.ts`): ogni palla nuova, dopo la reazione (0,15 s) e il primo passo più forte dopo lo split step (0,25 s), si decide se la palla è **comoda** (c'è tempo per essere fermi sul punto prima dell'impatto: `settleTime ≤ hp.t − settle`) o **larga** (no). Palla comoda: resta il piede piazzato sul punto. Palla larga: si arriva in corsa a `hitSpeed`, si frena fino al punto d'arresto naturale (`brakeZ`) e poi si recupera verso il centro. In profondità: stesso controllo verso la posizione d'attesa; dopo il colpo si frena fino all'arresto naturale e si torna a casa accelerando (prima si partiva a 7 m/s istantanei); per le palle corte il piede si ferma sulla posizione scelta in base a `settleTime` e al bordo del riquadro della racchetta.
- **IA** (`src/sim/ai.ts`): stesse leggi (curva di frenata con i suoi valori di accelerazione, palla larga con frenata oltre la riga, `stepAxis` in profondità).
- **Scivolate F9**: `planSlide` usa il `slideLead` della superficie (clay e grass 0,3 m; hard e indoor 0,8 m). Con la frenata a 8 m/s² su hard la velocità scende sotto i 4 m/s a circa 1,2 m dal punto, quindi la scivolata corta parte prima (resta 0,2–0,5 m).
- **Nuovo test** `tests/m1.test.ts`: curva di frenata (si ferma esattamente sul punto, niente sorpassi), profilo della palla larga (`hitSpeed` nella zona, frenata oltre il punto), e il giocatore del telefono su una palla larga (passa sul punto a `hitSpeed`, si ferma dopo, torna al centro) e su una comoda (piede piazzato, velocità 0).

## Parametri (`src/config.ts`)

| Parametro | M0 | M1 | §2.2 [P] |
| --- | ---: | ---: | ---: |
| Velocità massima (`speed`) | 6,0 | 6,5 | 5,5 |
| Accelerazione (`accel`) | 18 | 20 | 6 |
| Picco dopo split step (`accelPeak`, per 0,25 s) | — | 24 | 7 |
| Frenata su hard/indoor (`brake`) | ~30 (di fatto `gap * 5`) | 8 | 8 |
| Frenata clay / grass (moltiplicatori) | — | 0,6 / 0,75 (4,8 / 6 m/s²) | — |
| `hitSpeed` / `hitZone` / `settle` | — | 2,8 m/s / 0,7 m / 0,06 s | — |

**Scostamento da §2.2.** Con i valori proposti (Vmax 5,5 · accel 6 · picco 7 · frenata 8) il giocatore non arriva più su troppe palle. Misura rapida su 10 partite telefono (stesse partite della prova M0: raggiunte 78,0%, in scambio 76,0%):

| Accelerazione (Vmax 5,5) | Palle raggiunte | Raggiunte in scambio | Punti vinti | Impatto larghi p50 |
| --- | ---: | ---: | ---: | ---: |
| accel 6, picco 7 (§2.2) | 56,1% | 41,6% | 34,0% | 2,46 m/s |
| accel 10, picco 12 | 68,4% | 62,1% | 47,1% | 2,42 m/s |
| **M1: accel 20, picco 24, Vmax 6,5** | **78,3%** | **75,9%** | **71,1%** | **2,76 m/s** |

Anche i test esistenti spingono in questa direzione e non sono stati modificati: F9 vuole una scivolata su hard che parta a oltre 4 m/s (con frenata 8 e `hitZone` 0,7 la velocità supera 4 m/s solo a circa 1,2 m dal punto, da qui `slideLead` 0,8), e `movement.test.ts` vuole il ritorno a casa (4,35 m da fermo) in 1 s. La frenata invece è quella di §2.2 (8 m/s² su hard).

## Numeri: M0 → M1 (banco completo, 60 partite per modalità, 1 set, seme 1)

| Grandezza | M0 | M1 |
| --- | ---: | ---: |
| **Impatto nei colpi larghi (≥ 3 m/s a −0,4 s), p50 (p25–p75)** | **3,00 (1,09–3,64)** | **2,76 (2,34–3,41)** |
| Impatto nei colpi larghi, media (p5–p95) | 2,65 (0,45–5,10) | 2,80 (0,62–5,65) |
| Colpi larghi (telefono) | 2093 (40,2%) | 854 (20,9%) |
| Velocità a −0,4 s / impatto / +0,4 s, p50 (tutti i colpi) | 2,10 / 0,94 / 4,09 | 1,22 / 0,19 / 3,76 |
| Velocità a −0,4 s / +0,4 s nei colpi larghi, p50 | 4,90 / 3,64 | 3,96 / 2,87 |
| Palle avversarie raggiunte (telefono) | 76,9% (5203/6768) | 77,8% (4080/5242) |
| Raggiunte in scambio (telefono) | 75,1% (4146/5517) | 75,5% (3151/4176) |
| Palle avversarie raggiunte (tastiera) | 64,1% (5008/7813) | 66,8% (3896/5830) |
| Raggiunte in scambio (tastiera) | 54,2% (3090/5698) | 56,9% (2343/4121) |
| Punti vinti (telefono / tastiera) | 65,9% / 50,3% | 71,6% / 58,9% |
| Punti giocati (telefono / tastiera) | 2640 / 4193 | 2268 / 3330 |
| Colpi nello scambio p50 (telefono) | 3 | 3 |
| Qualità del colpo p50 (telefono / tastiera) | 0,674 / 0,765 | 0,669 / 0,775 |
| Metri corsi (telefono) | 25.899 | 19.410 |
| Slittamento piedi (telefono) | 18,4 cm/m; 1,52 m/s medi, 7,45 max; 12.812 episodi | 14,48 cm/m; 1,35 m/s medi, 6,84 max; 12.803 episodi |
| Slittamento piedi (tastiera) | 56,6 cm/m | 56,57 cm/m |
| Contatti gambe / incroci (telefono) | 0 / 20 | 0 / 0 |
| Min stinco-stinco / piede-piede (telefono) | 19,0 / 16,7 cm | 18,7 / 16,6 cm |
| Sopra rete, palle dentro p50 | 0,76 m | 0,75 m |
| Colpi dentro entro 3 m dal fondo | 53,9% | 55,3% |
| Metri umano/punto p50 | 9,74 | 7,88 |

Per superficie (telefono), M0 → M1:

| Superficie | Raggiunte | Impatto larghi p50 |
| --- | ---: | ---: |
| hard | 82,3% → 76,8% | 2,40 → 2,79 m/s |
| clay | 75,9% → 84,1% | 1,63 → 1,18 m/s |
| grass | 71,0% → 78,5% | 3,96 → 2,77 m/s |
| indoor | 80,9% → 75,7% | 2,44 → 2,77 m/s |

- **Fatto quando**: mediana 2,2–2,9 m/s all'impatto nei colpi con almeno 3 m/s a −0,4 s → **2,76 m/s** (dentro); palle raggiunte non peggiori di M0 → **77,8% contro 76,9%** (dentro, +0,9 punti), in scambio 75,5% contro 75,1%.
- La quota di colpi larghi scende da 40,2% a 20,9%: il giocatore frena prima, quindi a −0,4 s dall'impatto è già sotto i 3 m/s in più casi. Il clay resta basso (1,18 m/s): la scivolata lo porta quasi fermo sul punto. Clay e grass guadagnano palle raggiunte; hard e indoor perdono qualcosa (la frenata prima del punto costa tempo sulle palle di poco larghe).
- Punti vinti e punti giocati cambiano perché le partite seguono un altro ramo del seme (il movimento cambia gli scambi): non sono un confronto a coppie.

## Non verificato in M1

- Giudizio visivo a 0,25× del nuovo movimento (rincorsa, appoggio esterno, frenata, recupero): controllato solo che la partita parte, la vista di debug e il replay girano senza errori in Edge headless; non guardato a 60 Hz reali.
- TV e telefono veri, latenza di rete, sensori: il banco misura il simulatore senza rendering né audio.
- Il banco non distingue l'impatto del bot (che scatta quando la palla entra nel riquadro della racchetta) dal contatto vero della racchetta; i numeri valgono per questo banco.
- Lo slittamento dei piedi resta una stima dalle andature (come in M0), non è ancora il blocco del piede (fase M2).

  ---

# Fase M2 — Piedi che non slittano e non si intrecciano (28/12/2026)

Fase M2 di `docs/MOVIMENTO-REALE.md` (priorità P2). Banco completo rifatto (`node --experimental-strip-types tools/bench-shots.mjs --out=docs/bench`, 532,8 s su questo computer; seme 1, 60 partite per modalità, 10.000 colpi per superficie). Rispetto alla stesura precedente di M2, lo slittamento non è più una stima dalla copertura delle andature ma una misura del piede piantato, le gambe sono un motore di passi procedurale con politica mocap stretta, i tasti senza autopilota seguono la legge di movimento, e c'è la pagina `movimento.html` per provare il movimento con un pallone automatico. I 297 test esistenti più i 6 di M2 sono stati aggiornati solo dove cambia la legge (6 file: `movement`, `match`, `f4`, `f8`, `autoDepth`, `space`); 2 test nuovi (`tests/m2.test.ts`, `tests/mocapRun.test.ts`): **305 test, tutti verdi**. `npx tsc --noEmit` e `npm run build` puliti.

## Cosa è cambiato

- **Motore di passi procedurale** (nuovo `src/render/stride.ts`): i piedi procedurali sono piantati nello spazio del campo, non nel corpo. La fase del passo avanza con la distanza percorsa; anticipo, appoggio, larghezza e alzata derivano dalla velocità; il piede in volo interpola nello spazio mondo fino al punto d'atterraggio e ci arriva a velocità orizzontale zero; l'appoggio è calcolato dentro il frame (`frac = qNew / dphi`), senza salti all'atterraggio. Larghezza in coordinate del corpo (`relLand = dir·lead + side·width`): in arretramento le gambe non si scambiano più e in laterale c'è un vero shuffle fianco a fianco. IK a due ossa (`solveLeg`) con la suola a terra (`ANKLE_FLOOR = BODY.hipY − (thigh + shin)` ≈ 0,084 m) e passi di aggiustamento verso casa. `strideFrame(pose)` converte le gambe procedurali in un frame di gambe per `withLegs`.
- **Politica mocap** (`src/render/mocapRun.ts`): una clip si usa solo dentro la banda 0,55×–1,3× della velocità registrata (`RUN_MIN_CADENCE` 0,55, `RUN_MAX_CADENCE` 1,3; `cadenceWeight` vale 1 dentro e 0 fuori: niente mezze velocità). Solo clip di jog: `jogFwd` 3,14–7,41 m/s, `jogRight`/`jogLeft` 0,84–1,98 m/s. Arretramento, diagonali, avanti sotto 3,14 m/s, laterale oltre 1,98 m/s: nessuna clip, motore procedurale. Le clip di camminata, di corsa all'indietro e di sprint non sono più usate.
- **Gambe nei colpi** (`src/render/player.ts`, `src/render/poses.ts`): in movimento (velocità ≥ `RUN_MIN_SPEED` e non in scivolata) le gambe della clip del colpo lasciano il posto a mocap/`strideFrame`, con peso `u = min(1, (velocità − RUN_MIN_SPEED) / 0,3)`; da fermo restano le gambe della clip del colpo. `movePose` è esportato.
- **Tasti senza autopilota** (nuovo `stepManual` in `src/sim/footwork.ts`; `keysRates` in `autoMove.ts`; `match.ts`, `autoDepth.ts`): i tasti usano la stessa legge di piedi dell'autopilota — si parte da fermo ad `accel` (20 m/s² su hard), si frena a `brake` (8 m/s²) quando il tasto si lascia (da 7 m/s: 3,06 m di scorrimento), si inverte a `turn`. Prima la velocità diventava subito `PLAYER.speed` e si fermava di colpo. Il telefono (autopilota) non cambia: le sue partite del banco sono identiche.
- **Misura reale dello slittamento** (nuovo `src/render/footSlip.ts`; `tools/bench/matches.mjs`, `tools/bench/report.mjs`): niente più stima dalla copertura delle andature. A 60 Hz il banco ricostruisce le gambe mostrate a schermo (stesse fonti di `player.ts`: posa procedurale, mocap di corsa, clip del colpo, stride; anche la dissolvenza di 0,12 s fra corsa e posa) e segue la caviglia del piede piantato nello spazio del campo: è piantato se sta entro 2 cm dalla caviglia più bassa; lo spostamento orizzontale fra due campioni piantati è slittamento. Appoggio = tratto contiguo con lo stesso piede piantato. Non contati: scivolate (posa forzata), salti di reset (palla fuori gioco, salti di tempo), uscite di gioco. `tools/bench/footSlip.mjs` (la vecchia stima) è cancellato.

## Parametri (`src/render/stride.ts`, `src/render/mocapRun.ts`, `src/sim/footwork.ts`)

| Parametro | M2 (stesura precedente) | M2 ora | Riferimento |
| --- | ---: | ---: | --- |
| Durata split step (`HOP_TIME`) | 0,15 s | 0,15 s | §2.1: circa 0,15 s |
| Altezza split step (`HOP_LIFT`) | 4 cm | 4 cm | §2.1: 3–5 cm |
| Cadenza clip mocap (`RUN_MIN_CADENCE` .. `RUN_MAX_CADENCE`) | 0 .. 1,3× | **0,55× .. 1,3×** | §2.5: cambio clip prima di 1,3× |
| Clip di corsa usate | tutte | **solo jog** | — |
| Copertura mocap avanti / laterale | 0–7,41 / 0–1,98 m/s | **3,14–7,41 / 0,84–1,98 m/s** | — |
| Guardia gambe (distanza minima) | 5 cm (+1 cm) | 5 cm (+1 cm) | §2.5 / P2 |
| Slittamento | stima dalla copertura | **misura del piede piantato**, 60 Hz, tolleranza 2 cm | §2.5 |

### Qualità delle clip (cm di slittamento per appoggio nella banda larga 0,6×–1,3×)

| Clip | cm per appoggio | Usata in M2 |
| --- | ---: | --- |
| `walkFwd` | 12–17 | no |
| `jogFwd` | 4–6 | sì, 3,14–7,41 m/s |
| `sprintFwd` | 17–26 sotto 1,0× | no |
| `walkBack` / `jogBack` | 7–10 | no |
| `walkRight` / `walkLeft` | 16–28 | no |
| `jogRight` / `jogLeft` | 4–5,5 | sì, 0,84–1,98 m/s |

Con la banda stretta 0,55×–1,3× il watcher misura: motore procedurale **1,5–2,7 cm per appoggio** in tutte le direzioni e velocità; `jogFwd` a 4,7–6 m/s **5,0–5,5 cm**; `jogRight` a 1–1,5 m/s **4,7–5,5 cm** (prima, con le mezze velocità, le stesse clip davano 10–16 cm).

## Numeri: banco completo (60 partite per modalità, seme 1)

| Grandezza | M2 stima (prima) | M2 misura reale |
| --- | ---: | ---: |
| Slittamento piede piantato, telefono: cm per metro corso | 0 (stima) | **19,97** |
| Slittamento piede piantato, tastiera: cm per metro corso | 0 (stima; gambe non misurate) | **35,73** |
| Metri corsi / metri slittati (telefono) | 4.744,2 (solo tratto mocap) / 0 | 21.455,5 / 4.284,6 |
| Appoggi; slittamento per appoggio medio / max (telefono) | — | 48.387; 8,27 cm / 200,8 cm |
| Passi oltre 1 cm; campioni piantati in movimento (telefono) | — | 57,4%; 40,9% |
| Metri corsi / metri slittati (tastiera) | 0 / 0 | 11.087,4 / 3.961,1 |
| Appoggi; slittamento per appoggio medio / max (tastiera) | — | 39.453; 9,60 cm / 173,0 cm |
| Passi oltre 1 cm; campioni piantati in movimento (tastiera) | — | 74,8%; 41,9% |
| Contatti gambe / incroci (telefono) | 0 / 0 | **0 / 0** |
| Min stinco-stinco / piede-piede (telefono) | 18,7 / 16,6 cm | **21,0 / 26,4 cm** |
| Contatti gambe / incroci; min stinco-stinco / piede-piede (tastiera) | non misurata | 0 / 0; 24,8 / 26,4 cm |
| Campioni gambe a 60 Hz (telefono / tastiera) | 150.224 / 0 | 110.165 / 55.632 |
| Punti giocati; vinti; palle raggiunte (telefono) | 2268; 71,6%; 77,8% | 2268; 71,6%; 77,8% (identici) |
| Punti giocati; vinti; palle raggiunte (tastiera) | 3330; 58,9%; 66,8% | **3045; 39,1%; 51,0%** |

- **Da dove viene il numero.** La stima dava 0 per costruzione (misurava solo quanto la clip copriva la velocità). La misura reale conta quello che si vede a schermo: 19,97 cm per metro corso col telefono e 35,73 con la tastiera, cioè 8,27 e 9,60 cm per appoggio su circa 48.000 e 39.000 appoggi. Il motore procedurale da solo sta a 1,5–2,7 cm per appoggio e il jog mocap a circa 5 cm; il resto viene da tre fonti che il banco non corregge: (1) le gambe della clip del colpo quando il giocatore è quasi fermo, che si muovono piano per conto loro (in una prova precedente, in una partita telefono, 37,6 m di scorrimento in un solo tratto di attesa prima del colpo), (2) le dissolvenze di 0,12 s fra due clip di corsa (cambio di direzione con mocap attivo), non modellate, (3) il retargeter che riscala le proporzioni del personaggio (le caviglie mocap sono misurate nelle coordinate della clip). Non c'è più slittamento da clip riprodotta oltre la propria velocità.
- **Fatto quando**: slittamento misurato al posto della stima ✓; contatti tra gambe 0 e incroci 0 ✓ (min stinco-stinco 18,7 → 21,0 cm, piede-piede 16,6 → 26,4 cm); gambe procedurali sotto 3 cm per appoggio ✓; clip mocap entro 1,3× e solo dove sta sotto 6 cm per appoggio ✓.
- **Tastiera**: la nuova legge dei tasti cambia le partite del banco — palle raggiunte 66,8% → 51,0% (in scambio 56,9% → 46,3%), punti vinti 58,9% → 39,1%, punti giocati 3330 → 3045. La tastiera del banco preme e rilascia i tasti in modo meccanico: con partenza da fermo e frenata perde tempo sulle palle larghe (prima la velocità arrivava a 7 m/s in un solo passo di simulazione). I 6 file di test aggiornati fissano la nuova legge (rampa di partenza, frenata, limiti), non sono indeboliti. Con la tastiera il banco ora misura anche le gambe (55.632 campioni, 0 contatti, 0 incroci), prima non le misurava affatto.
- **Telefono**: partite identiche alla stesura precedente (2268 punti, 71,6% vinti, 77,8% raggiunte; sopra rete 0,75 m dentro; top 2483 giri/min): M2 non tocca la simulazione del telefono. I metri del watcher salgono da 4.744 a 21.455 perché prima contava solo il tratto con andatura mocap, ora conta tutto il movimento in gioco (scivolate escluse).

## Pagina di prova del movimento (`movimento.html`)

- Nuova pagina: `movimento.html` + `src/movimento.ts`, costanti `MACHINE` in `src/config.ts`, voce `movimento` in `vite.config.ts`. Campo in cemento; il giocatore si muove con Frecce/WASD usando la stessa legge dei tasti della partita (senza autopilota) e colpisce con Spazio/J/K/L/I; un pallone automatico sul fondo opposto lancia all'infinito palline casuali (posizione del bocchettone, punto di rimbalzo nel campo del giocatore, velocità 11,5–17 m/s, top 10–30 rad/s, effetto laterale ±6). Il lancio e il ritorno usano `solveShot` e la fisica vera della palla (`stepWithNet`); il testo dice dove rimbalzerà la palla; `C` cambia le quattro telecamere (parte da «vicina», dietro il giocatore). Nessun punteggio, nessun avversario: solo movimento e colpi.
- Guardata nel browser (Local browser, server di sviluppo): la scena si carica (campo, rete, pallone, giocatore, pallone automatico), nessun errore in console; le palline arrivano da sole (26 in circa tre minuti, il conto sale); il giocatore corre a destra con i tasti fino al limite laterale e la telecamera lo segue; un piccolo script di prova ha guidato il giocatore sul punto di rimbalzo e colpito 2 palline (ritorno sul fondo opposto, conto «colpite: 2»).

## Non fatto o non verificato in M2

- **Inertialization**: non fatta. Le dissolvenze fra pose restano lineari (`mixFrames`, `ease`).
- **Blocco del piede con IK nel rig three.js**: non fatto. Il motore di passi fa l'IK a due ossa sui punti del frame, non sulle ossa dello scheletro three.js; le gambe della clip del colpo da fermo e le dissolvenze fra clip di corsa non sono corrette.
- **Andature laterali e sprint da 100STYLE** (§4): non importate (servono download, verifica della licenza e rigenerazione di `gait.json`); le andature nuove sono procedurali.
- **Primo passo dalla gamba opposta dopo l'atterraggio** (§2.1): non implementato; l'atterraggio largo sì.
- **Split step sopra le clip mocap**: quando arriva la palla il salto usa la posa procedurale (come prima); non c'è salto sommato alla clip mocap.
- **Clip di camminata, jog indietro e sprint**: non più usate (7–26 cm di slittamento per appoggio nella banda larga); restano in `gait.json`.
- **Giudizio visivo a 0,25× in movimento continuo** (split step, shuffle, sprint, incroci, passaggio mocap → procedurale): non fatto. Nel browser sono stati visti solo fotogrammi fermati della nuova pagina (posa, corsa laterale, palla in volo).
- **Uso umano della pagina `movimento.html`**: provata con script (tasti simulati), non a mano; il giudizio sul movimento e sulla comodità dei tasti spetta a chi gioca. TV e telefono veri, latenza, sensori: non verificati.

---

# Fase M2 — aggiornamento: correzioni viste a 0,25×, giocatore che guarda la palla, tiro indietro (28/12/2026)

Dopo il giudizio visivo a 0,25× in movimento continuo (Edge headless su `movimento.html`, tempo rallentato a 0,25×, tasti veri, 38 fotogrammi) e le richieste dell'utente. Banco completo rifatto: `node --experimental-strip-types tools/bench-shots.mjs --out=docs/bench`, **241,9 s** su questo computer; seme 1, 60 partite per modalità, 10.000 colpi per superficie. **310 test, tutti verdi** (5 nuovi in `tests/m2.test.ts`); `npx tsc --noEmit` e `npm run build` puliti. Test esistente toccato dove cambia la legge: `movement` (linea di palla persa). `docs/bench/summary.md` è stato rigenerato con il testo aggiornato del watcher (`tools/bench/report.mjs`).

## Cosa è cambiato

- **Velocità diagonale**: `stepManual2D` (`src/sim/footwork.ts`), usato dai tasti del match e da `movimento.html`: la velocità totale è limitata a `PLAYER.speed` (7 m/s). In diagonale 4,95 m/s per asse, non 7 + 7 = 9,9 m/s. Con un solo asse è identico a `stepManual`.
- **Split step leggibile** (`anim.ts`, `poses.ts`, `player.ts`, `footSlip.ts`): in aria i piedi si allargano (`HOP_WIDE` 0,16 m per lato; prima l'atterraggio largo esisteva solo nella posa senza motore di passi), atterraggio con il bacino `HOP_CROUCH` 0,10 m più basso e ginocchia piegate per `HOP_LAND` 0,18 s, poi i piedi rientrano. `HOP_LIFT` resta 0,04 m.
- **Busto girato mentre corre**: la preparazione del colpo (clip mocap, busto a ~90°) viene ignorata se la velocità è ≥ `RUN_MIN_SPEED`; si vede da fermo o quando parte lo swing.
- **Dissolvenze** (`src/render/bodyFrame.ts`): 0,12 s tra gambe della clip e gambe procedurali nelle gambe del colpo (`createLegMixer`) e 0,12 s tra corsa e posa del colpo (`poseFade`).
- **Il giocatore guarda la palla** (`faceTarget` in `bodyFrame.ts`): palla che arriva a più di 2,2 m di lato → il corpo si gira verso la palla (fino a 80°) e corre frontale; sotto i 2,2 m resta lo shuffle verso la rete; palla scavalcata alle spalle (oltre ~100°) → si gira fino a 180°. Posa procedurale, stride e clip lavorano nel sistema del corpo girato; `footSlip.ts` e il banco usano le stesse regole e girano le caviglie nello spazio del campo.
- **Tiro indietro** (`inBackReach` in `rules.ts`; `PLAYER.backReachX` 1,5 m, `backReachZ` 1,3 m, `backLost` 0,2 m, `backPowerLoss` 0,4 in `config.ts`; `swingBack` in `matchTypes.ts`/`match.ts`, `movimento.ts`): lo swing iniziato quando la palla è già ai piedi o dietro (`b.p.x ≤ playerX`; uno swing normale iniziato con la palla davanti non colpisce dietro) può prendere la palla dopo il rimbalzo nella scatola dietro il giocatore (da `contactX − backReachX` = 2,05 m dietro i piedi, prima 1,10 m). Il colpo è un lob di potenza piena: la rete è a 14 m e una pallina bassa dietro il corpo la colpirebbe. Più la palla è lontana dietro, più bassa la qualità (fino a −40% al fondo della scatola). Per il giocatore la palla è persa a `max(FEED.behind, contactX + backReachX + backLost)` = **2,25 m dietro i piedi** (era 1,2 m); l'IA resta a `FEED.behind` 1,2 m. La pagina `movimento.html` accetta il colpo dietro con velocità 8,5–10,5 m/s (lob).

## Numeri: banco completo (60 partite per modalità, seme 1)

Colpi di scambio e prove di riferimento: identici alla stesura M2 precedente (le modifiche non toccano quei percorsi).

| Grandezza | M2 (misura reale) | Aggiornamento |
| --- | ---: | ---: |
| Slittamento piede piantato, telefono: cm per metro corso | 19,97 | **28,11** |
| Slittamento piede piantato, tastiera: cm per metro corso | 35,73 | **48,93** |
| Metri corsi / metri slittati (telefono) | 21.455,5 / 4.284,6 | 21.536,6 / 6.053,7 |
| Appoggi; slittamento per appoggio medio / max (telefono) | 48.387; 8,27 cm / 200,8 cm | 46.346; 11,97 cm / 262,3 cm |
| Passi oltre 1 cm; campioni piantati in movimento (telefono) | 57,4%; 40,9% | 73,1%; 62,7% |
| Metri corsi / metri slittati (tastiera) | 11.087,4 / 3.961,1 | 11.674,7 / 5.712,7 |
| Appoggi; slittamento per appoggio medio / max (tastiera) | 39.453; 9,60 cm / 173,0 cm | 38.255; 13,41 cm / 178,4 cm |
| Passi oltre 1 cm; campioni piantati in movimento (tastiera) | 74,8%; 41,9% | 88,2%; 62,1% |
| Contatti gambe / incroci (telefono / tastiera) | 0 / 0; 0 / 0 | **0 / 0; 0 / 0** |
| Min stinco-stinco / piede-piede (telefono) | 21,0 / 26,4 cm | 21,0 / 26,4 cm |
| Min stinco-stinco / piede-piede (tastiera) | 24,8 / 26,4 cm | 24,8 / 26,4 cm |
| Punti giocati; vinti; palle raggiunte (telefono) | 2268; 71,6%; 77,8% | 2268; 71,6%; 77,8% (identici) |
| Punti giocati; vinti; palle raggiunte (tastiera) | 3045; 39,1%; 51,0% | 3175; 39,0%; 50,9% |

- **Lo slittamento misurato è salito, e il banco ha ragione.** Il watcher misura le caviglie mostrate a schermo: con le regole nuove conta due movimenti nuovi dei piedi piantati. (1) L'atterraggio largo dello split step: i piedi atterrano 16 cm più larghi per lato e poi rientrano strisciando sul pavimento — una prova a parte sul watcher dà **34,6 cm per split step** (scorrimento continuo, 0,5 cm per campione a 60 Hz). (2) Il corpo che si gira verso la palla con i piedi piantati: **~40 cm** per una giravolta di ~66° verso una palla laterale, **~111 cm** per una giravolta di 180° (palla scavalcata). Con una palla in arrivo per ogni colpo questi due contributi spiegano l'aumento (circa +1.770 m col telefono e +1.750 m con la tastiera; il resto viene dalle giravolte durante la corsa e dalla dissolvenza delle gambe del colpo). Non è un ritorno dello slittamento da clip riprodotta oltre la propria velocità: motore procedurale e clip restano come prima. **Da correggere nella prossima fase**: lo stride non conosce l'atterraggio largo (i piedi dovrebbero restare larghi dopo l'atterraggio e rientrare solo con passi veri) e la giravolta non alza i piedi (servirebbe un passo di perno).
- **Tastiera**: punti giocati 3045 → 3175, raggiunte 51,0% → 50,9% (in scambio 46,3% → 45,7%), vinti 39,1% → 39,0%. Prende circa le stesse palle e ne gioca di più: metri corsi 11.087 → 11.675 (+5%), colpi nel punto con servizio p50 3,00 (prima 3,00; colpi di scambio p50 1,00 come prima). Per superficie: hard 775 → 918 punti (raggiunte 57,3% → 58,7%), indoor 888 → 890 punti (raggiunte 60,0% → 57,8%), clay 724 → 715 (36,0% → 35,6%), grass 658 → 652 (37,1% → 36,5%). Il colpo indietro dà al bot qualche punto in più (hard) ma il lob corto che ne esce è spesso attaccabile; l'effetto complessivo resta piccolo.
- **Telefono**: identico alla stesura M2 precedente (2268 punti, 71,6% vinti, 77,8% raggiunte, 854 colpi larghi): l'autopilota non usa la legge dei tasti e il bot che colpisce al picco non arriva mai al colpo indietro in queste partite.
- **Tiro indietro**: nuovo test in `tests/m2.test.ts`: palla dietro a 1,5 m (1,7 m al contatto) → lo swing la restituisce; senza swing la palla è persa a 2,25–2,35 m dietro i piedi. Prova a parte nel simulatore (palla dietro a 0,3–2 m, swing al primo passo della finestra → etichetta «weak»): lob 39–49 km/h, supera la rete di 1,3–2,6 m, rimbalza dentro il campo avversario a x 3,4–4,0 m (lob corto di recupero). Uno swing normale (palla davanti) contro una pallina veloce che passa non colpisce più dietro.
- **Giudizio visivo a 0,25×** (fatto su `movimento.html`, Edge headless): atterraggio largo visibile; corsa laterale breve con il busto verso la rete; corsa frontale girata verso una palla lontana di lato; nessun busto a 90°; palla scavalcata → il corpo si gira e si vede in faccia. Un solo errore in console (404 della favicon). Non visto in fotogrammi fissi: la dissolvenza delle gambe.

---

# Fase M2 — aggiornamento: atterraggio largo che resta, passi di perno, presa per superficie (28/12/2026)

Dopo il banco della sezione precedente (due scivolamenti misurati: rientro a piedi larghi dopo lo split step e piedi che ruotano piantati quando il corpo si gira verso la palla). Banco completo rifatto: `node --experimental-strip-types tools/bench-shots.mjs --out=docs/bench` (60 partite per modalità, 10.000 colpi per superficie, seme 1, 250 s). La simulazione non è cambiata: punti, vinti, raggiunte e colpi larghi sono identici.

## Cosa è cambiato

- **Piedi piantati in coordinate mondo** (`src/render/stride.ts`): il motore di passi lavora su `x, z, vx, vz` del campo più lo `yaw` del corpo (prima usava posizioni finte nel sistema del corpo). Un piede in appoggio resta fermo nello spazio del campo anche mentre il corpo si gira verso la palla; la "casa" del piede ruota con il corpo e, quando se ne allontana, scatta un passo di perno: un piede alla volta, sollevamento rapido (3 cm, profilo che stacca e appoggia netto) e durata proporzionale alla distanza (`homeTime` 0,16 s + 0,25 s per metro). `bodyFrame.ts`: `createLocoTracker` sostituito da `bodyVel` (solo velocità nel sistema del corpo per le clip mocap).
- **Gambe mocap della corsa spente quando il corpo gira forte** (`src/render/mocapRun.ts`): `RUN_TURN_LO` 1,5 e `RUN_TURN_HI` 5 rad/s; sopra i 5 rad/s il peso della clip è 0 e restano le gambe procedurali (che piantano i piedi nel mondo). `player.ts` e `footSlip.ts` passano il tasso di imbardata (`turn`).
- **Atterraggio largo dello split step nel motore di passi** (`stride.ts`, `poses.ts`): durante il salto (`hop > 0`) è il driver a portare i piedi fuori di `HOP_WIDE` 0,16 m per lato, in aria, ruotando con il corpo; all'atterraggio (`land > 0`) i piedi si piantano larghi nel mondo e restano larghi per tutto il tempo di atterraggio (`HOP_LAND` 0,18 s); poi rientrano a casa con passi veri (uno alla volta, in aria). La posa non aggiunge più l'offset largo né lo toglie di colpo; il bacino scende di `HOP_CROUCH` e risale.
- **Presa diversa per superficie** (`FOOT_SLIP` in `src/config.ts`, usato da `stride.ts`): un piede piantato scivola solo se l'accelerazione orizzontale del corpo supera la presa della superficie; lo scivolamento è `drag` × eccesso (m/s), applicato al piede (trascinato nella direzione della spinta). terra: presa 6 m/s², drag 0,13; erba: 10, 0,02; cemento: 14, 0,005; indoor: 15, 0,004. La terra scivola molto più delle altre; `stride.update` riporta lo slittamento del frame in `StrideFeet.slip`.
- **Polvere sui piedi che slittano** (`player.ts` `PlayerView.slip`, `main.ts`): quando un piede slitta, `fx.slideDust` emette polvere alla sua posizione, con forza `FOOT_SLIP[surface].dust` (terra 1, erba 0,5, cemento 0,3, indoor 0,2) e proporzionale alla velocità di slittamento. La polvere è solo nella scena del match (la pagina `movimento.html` non ha effetti).
- **Banco**: `tools/bench/matches.mjs` aggiunge per superficie `footSlipCmPerMetre`, `footSlipM`, `runM`, `stances`, `stanceSlipMeanCm`; `tools/bench/report.mjs` aggiunge la colonna «Slittamento per appoggio cm» alla tabella «Per superficie» e aggiorna il paragrafo del watcher.
- **Test** (`tests/m2.test.ts`): split step con i piedi dello stride riscritto (atterra largo, resta largo, rientra in aria con passi veri, 1,1 cm di slittamento in tutto il rientro); nuovo test perno (girata di 180° da fermo: 8,7 cm slittati in 4 passi di perno contro 110,8 cm di prima); nuovo test presa per superficie (stessa spinta: modello terra >> erba > cemento > indoor; watcher: terra molto sopra cemento). 312 test su 312 passano; typecheck e build puliti.

## Numeri: banco completo (60 partite per modalità, seme 1, 250 s)

| Grandezza | M2 (misura reale) | Aggiornamento precedente | Ora |
| --- | ---: | ---: | ---: |
| Slittamento piede piantato, telefono: cm per metro corso | 19,97 | 28,11 | **25,98** |
| Slittamento piede piantato, tastiera: cm per metro corso | 35,73 | 48,93 | **44,06** |
| Metri corsi / metri slittati (telefono) | 21.455,5 / 4.284,6 | 21.536,6 / 6.053,7 | 21.536,6 / 5.595,3 |
| Appoggi; slittamento per appoggio medio / max (telefono) | 48.387; 8,27 cm / 200,8 cm | 46.346; 11,97 cm / 262,3 cm | 46.197; 11,18 cm / 262,8 cm |
| Passi oltre 1 cm; campioni piantati in movimento (telefono) | 57,4%; 40,9% | 73,1%; 62,7% | 69,4%; 53,0% |
| Metri corsi / metri slittati (tastiera) | 11.087,4 / 3.961,1 | 11.674,7 / 5.712,7 | 11.674,7 / 5.143,6 |
| Appoggi; slittamento per appoggio medio / max (tastiera) | 39.453; 9,60 cm / 173,0 cm | 38.255; 13,41 cm / 178,4 cm | 38.365; 12,04 cm / 179,6 cm |
| Passi oltre 1 cm; campioni piantati in movimento (tastiera) | 74,8%; 41,9% | 88,2%; 62,1% | 84,3%; 47,7% |
| Contatti gambe / incroci (telefono / tastiera) | 0 / 0; 0 / 0 | 0 / 0; 0 / 0 | 0 / 0; 0 / 0 |
| Min stinco-stinco / piede-piede (telefono) | 21,0 / 26,4 cm | 21,0 / 26,4 cm | 21,0 / 26,4 cm |
| Min stinco-stinco / piede-piede (tastiera) | 24,8 / 26,4 cm | 24,8 / 26,4 cm | 24,8 / 26,4 cm |
| Punti giocati; vinti; palle raggiunte (telefono) | 2268; 71,6%; 77,8% | 2268; 71,6%; 77,8% | 2268; 71,6%; 77,8% (identici) |
| Punti giocati; vinti; palle raggiunte (tastiera) | 3045; 39,1%; 51,0% | 3175; 39,0%; 50,9% | 3175; 39,0%; 50,9% (identici) |

Slittamento per superficie (cm per metro corso / cm per appoggio medio), dalla tabella «Per superficie» di `docs/bench/summary.md`:

| Superficie | Telefono | Tastiera |
| --- | ---: | ---: |
| terra | 36,83 / 13,9 | 46,31 / 12,8 |
| erba | 26,81 / 10,8 | 49,96 / 10,7 |
| cemento | 23,29 / 10,6 | 41,48 / 12,2 |
| indoor | 23,84 / 10,7 | 42,92 / 12,2 |

- **Cosa dice il banco**:
  - Lo slittamento totale scende (telefono 28,11 → 25,98 cm/m, tastiera 48,93 → 44,06) anche se la terra ora scivola di più: pesano di più le due cause tolte. Sonda con il watcher, da fermo, 3 s: atterraggio largo dello split step 34,6 cm in 2 appoggi → 1,1 cm in 4 appoggi; perno di 67° verso una palla di lato 39,9 cm → 6,5 cm; perno di 180° 110,8 cm → 8,7 cm (max per appoggio 3,2 cm). I "campioni piantati in movimento" scendono dal 62,7% al 53,0% (telefono) e dal 62,1% al 47,7% (tastiera); i passi oltre 1 cm dal 73,1% al 69,4% e dall'88,2% all'84,3%.
  - La terra è la superficie che slitta di più per appoggio in entrambe le modalità (13,9 cm telefono, 12,8 tastiera) e per metro sul telefono (36,83 contro 23,29–26,81). In tastiera per metro sta in testa l'erba (49,96): lì si corre più piano (metri umano/punto p50 2,20 contro 3,08 della terra) e a passi più corti, quindi a parità di slittamento per appoggio si slitta di più per metro; per appoggio la terra resta prima (12,8 contro 10,7–12,2).
  - Il massimo per appoggio resta ~263 cm (telefono) e ~180 cm (tastiera): viene dalle gambe mocap, dalle scivolate F9 e dalle transizioni; nella sonda dei passi in appoggio il max è 3,2 cm.
  - Contatti gambe e incroci restano 0 in entrambe le modalità; minimi stinco-stinco e piede-piede invariati.
- **Cosa non è stato verificato**:
  - **A occhio**: nessun fotogramma guardato in questa tornata. La polvere sui piedi che slittano sulla terra, l'aspetto dello scivolamento nei passi di perno e nel rientro largo non sono stati visti a schermo (né a 0,25×). Da guardare con `npm run dev`, partita su terra: scatto da fermo e cambio di direzione (polvere e trascinamento del piede), split step (piedi larghi che restano e rientrano con passi), palla scavalcata (perno).
  - **Polvere nella pagina `movimento.html`**: la pagina non ha effetti, lì non c'è polvere.
  - **Valori di `FOOT_SLIP`**: scelti a mano (la terra a 0,13 per essere la più scivolosa nel banco e vedersi); non vengono da misure di campo.

---

# Fase M2 — aggiornamento: polvere visibile, passi di rientro dopo lo split step, perni nella girata (28/12/2026)

Correzioni alle tre cose strane viste a 0,25× sul movimento su terra (polvere sui piedi che slittano che non si vedeva, piedi che passavano di colpo alla posa di carica dopo l'atterraggio largo, girata indietro dopo la palla scavalcata con i piedi appaiati). La simulazione non è cambiata: il banco resta quello della sezione precedente.

## Cosa è cambiato

- **Polvere dei piedi che slittano** (`src/render/footDust.ts` nuovo, `effects.ts`): sulla terra `slideDust` aggiunge nuvole morbide (`fx-foot-dust`: InstancedMesh, 120 posti, texture a lobi con grani, partono a 0,16–0,24 m, arrivano a 0,44–0,62 m, durata 0,45–0,85 s, salgono 0,22–0,55 m, deriva 0,35–1,0 m nella direzione opposta allo slittamento, frenano e si dissolvono) più 0–2 grani `emit` (0,11–0,17 m) per emissione; le altre superfici restano come prima, il rimbalzo è invariato. Costanti in `FOOT_DUST` (`footDust.ts`).
- **Passi di rientro dopo l'atterraggio largo** (`player.ts`, `footSlip.ts`): con un fotogramma mocap (preparazione o colpo) e velocità sotto `RUN_MIN_SPEED` le gambe restano del motore di passi se il piede non è a casa o se il corpo gira oltre `RUN_TURN_LO` (1,5 rad/s); `StrideFeet.settled` (`stride.ts`) dice quando i piedi sono fermi a casa. Prima, appena iniziava la clip di preparazione, le gambe passavano subito alla posa di carica di lato. Ora: atterraggio largo tenuto, due passi di rientro (uno alla volta), poi dissolvenza di 0,12 s (traccia `legMix`) sulla posa di carica.
- **Girata indietro dopo la palla scavalcata** (`poses.ts`): l'umore `down` al punto perso prendeva anche le gambe (`moodPose`: piedi a 0,19 m, larghi quanto le anche) mentre il corpo ruotava a 9 rad/s. Ora l'umore cambia solo la parte alta e le gambe restano `strideLegs` con i piedi del motore di passi (senza `feet`, come nei test, comportamento di prima): perni piantati nel mondo, uno alla volta, fino a casa.
- **Altezza del bacino con le gambe dei passi sotto una clip** (`human.ts`, `bodyFrame.ts`, `player.ts`): il retargeter calibrava l'altezza del bacino sull'altezza caviglia della clip (0,08 m); con le gambe dei passi (caviglia a `ANKLE_FLOOR` 0,211 m) il corpo si alzava di ~13 cm. Ora `FrameOptions.ankleRest` passa l'altezza giusta: clip 0,08 m, passi `ANKLE_FLOOR`, mista durante la dissolvenza tra sorgenti (`LegMixer.w`) e anche col peso `u` della fusione tra clip del colpo e gambe (`legAnkleRest(cur, w, u)` in `bodyFrame.ts`, usata da `player.ts`). Senza il peso `u`, correndo piano (0,3–0,6 m/s, `u` < 1) il bacino restava tarato sulle sole gambe dei passi e il piede della clip affondava: a 0,45 m/s (u = 0,5) 6,5 cm sotto il suolo.
- **Tempo ripetuto a 0,25×** (`stride.ts`, `player.ts`, `footSlip.ts`): a 0,25× molti fotogrammi dello schermo non aggiungono tempo di gioco (`dtRaw = 0`); il motore di passi non li tratta più come un salto (i piedi restavano a casa a metà rientro), `dt` è limitato a 0,1 s (i fotogrammi lunghi non azzerano il motore) e `turnRate` tiene l'ultimo valore sui fotogrammi senza tempo (le gambe non lampeggiano tra clip e passi).
- **Test** (`tests/m2.test.ts`, 19 test M2): atterraggio largo con attesa, due passi di rientro e `settled`; sopravvivenza a timestamp ripetuto e fotogramma lungo 0,25 s; perno veloce 170°→0 con passi uno alla volta; umore `down` con gambe dei passi; `slidePuff`/`FOOT_DUST` (0,44–0,62 m, deriva opposta); corsa lenta 0,3–0,6 m/s con clip + passi (`legAnkleRest` e `withLegs`: il piede più basso del fotogramma misto e l'altezza del bacino coincidono per ogni peso `u` e `w`, e la vecchia formula restava 6,5 cm più in basso). 318 test su 318 passano; typecheck e build puliti.

## Prova nel browser a 0,25× (Edge headless, CDP, 1280×720, terra, qualità bassa, TV spalla, senza telefono)

- **Polvere**: slittamento attivo 0,6–2,0 m/s in corsa laterale e in frenata/girata; `fx-foot-dust` 60–115 istanze vive, dimensione massima 0,53–0,58 m, più i grani di `fx-particles`; nelle immagini le nuvole chiare seguono il piede che slitta e restano indietro, dalla parte opposta allo slittamento. Nuvole visibili anche in frenata e nella girata.
- **Split step**: piedi larghi 0,41 → 0,72 m nel salto; atterraggio tenuto a 0,72 m per ~0,25–0,30 s; passo sinistro (piede da 1,24 a 1,41 m, 0,17 m), poi passo destro con piede sollevato (da 1,97 a 1,82 m, 0,15 m); piedi a terra (caviglia 0,15–0,19 m) e solo dopo la dissolvenza alla posa di carica di lato.
- **Palla scavalcata** (corsa a rete, colpo all'indietro, palla passata di lato): il corpo gira a ~140° con passi di perno mentre suona la clip del colpo; al punto perso rientra a 0° con perni uno alla volta (piede sinistro in più passi per 0,6 m, destro che si aggiusta di 0,15 m), caviglie a 0,11–0,20 m, piedi a casa a 0,38–0,42 m. Sparito il salto in alto di ~13 cm delle gambe clip.
- **Corsa lenta 0,3–0,6 m/s con la clip del colpo** (seconda prova: 0,25×, terra, qualità alta, vista lontana, colpo di scambio in movimento): il giocatore spinge di lato fino a 0,70 m/s e frena (terra, 3,2 m/s²) attraverso la fascia 0,3–0,6 m/s mentre suona la clip del colpo. Nella fascia il piede più basso sta a 0,156–0,186 m (a riposo 0,156–0,162 m), il bacino a 0,96–0,99 m; sotto i 0,3 m/s il piede più basso resta 0,155–0,19 m. Nelle immagini (vista intera e ritaglio ×2 attorno ai piedi) il giocatore è sul campo con i piedi appoggiati e la polvere attorno. La formula di prima, a 0,45 m/s, abbassava il bacino di 6,5 cm (test).
- **Cosa non è stato verificato**: TV vera e telefono vero; qualità alta/ultra e viste diverse da TV spalla (la corsa lenta è stata vista solo in qualità alta e vista lontana); fotogrammi ogni ~40–50 ms di gioco (gli scatti del browser fermano il gioco qualche decina di ms), quindi passi molto brevi tra due fotogrammi non sono esclusi; la girata di 170° tonda non è uscita in questa prova (la palla passava a 1,8 m di lato, la girata si è fermata a ~140°: il meccanismo è lo stesso del test da 170°).

# Fase M2 — aggiornamento: la corsa laterale usa i passi, non più la clip di jog (28/12/2026)

Domanda: nella corsa laterale a 0,85–1,3 m/s la clip di jog tiene i piedi circa 7 cm sopra il campo per la fase di volo; guardare a 0,25× in qualità alta se si nota troppo e, se serve, abbassarla o usare i passi. La simulazione non è cambiata.

## Cosa c'era (prima della modifica; Edge headless, CDP, 1280×720, 0,25×, terra, qualità alta, vista lontana, senza telefono; corsa laterale con frecce a pulsazioni, 4,2 s di gioco per giro)

- **La clip** (`jogRight` in `public/mocap/gait.json`: 50 fps, 38 fotogrammi, 1,52 m/s): punta più bassa 0,005–0,028 m in appoggio e 0,095 m al picco; caviglia più bassa 0,135–0,165 m in appoggio e 0,240 m al picco; bacino 0,944–1,128 m. Il volo (punte sopra 3 cm) sono i fotogrammi 15–23: 0,18 s su 0,76 s.
- **Nel gioco, con le gambe della clip** (ossa LeftToeBase/RightToeBase, LeftFoot/RightFoot, Hips in mondo; a riposo punte 0,046–0,047 m, caviglie 0,156–0,162 m, bacino 1,001 m), a 1,15–1,45 m/s: punta più bassa 0,02–0,22 m (media 0,068 m), caviglia più bassa 0,13–0,34 m, bacino 0,80–1,11 m. Nel volo le punte stanno a 0,09–0,18 m e il bacino a 1,11 m; il bacino sale e scende di 17–18 cm a ogni passo (0,9 s di gioco, 3,6 s a 0,25×). A 1,6–1,9 m/s, finché la clip gioca, gli stessi valori (punte fino a 0,16 m, caviglia fino a 0,29 m, bacino 1,02–1,11 m). Negli scatti fermi la polvere e il ritardo dello scatto coprono i piedi: nel ritaglio ×2 del picco si vedono i piedi staccati, non una figura sospesa netta; il salto si legge nei numeri (punte 10–17 cm sul campo, bacino 0,94–1,11 m).
- **Perché**: la clip di suo salta (punte 7–9,5 cm nel volo, bacino 18 cm) e il retargeter aggiunge il sollevamento della caviglia della clip sopra il bacino della clip. Abbassarla non basta: con `ankleRest` a 0,135 (la caviglia d'appoggio della clip) si tolgono 4,7 cm fissi ma restano punte a ~0,12 m e bacino 0,90–1,01 m; fissando al suolo la caviglia più bassa a ogni fotogramma il piede che oscilla slitta in avanti di 22 + 14 cm durante il volo.

## Cosa è cambiato

- **`pickClip` (`src/render/mocapRun.ts`)**: si usa solo la clip avanti (`jogFwd`); `jogLeft`/`jogRight` non si usano più, come già `jogBack`. Laterale, arretramento e diagonali usano i passi procedurali (1,5–2,7 cm di slittamento per appoggio nel banco M2, contro 4,7–5,5 cm della clip laterale). La clip laterale resta in `gait.json` (dati non toccati); la banda 0,55×–1,3× di `cadenceWeight` è invariata per la clip in uso.
- **Test (`tests/mocapRun.test.ts`)**: il test della fusione per angolo tra due clip è sostituito (nei dati non c'è più una seconda clip: le diagonali non hanno clip e usano i passi; la clip avanti in banda resta peso 1); il test della clip laterale chiede che la corsa laterale a 0,9–1,9 m/s, a destra e a sinistra, non abbia gambe di clip; il limite 1,3× è verificato su `jogFwd`. 318 test su 318 passano; typecheck e build puliti.

## Dopo la modifica (stessi giri)

- **1,15–1,45 m/s** (350 righe in banda): punta più bassa 0,033–0,051 m nei passi, caviglia più bassa 0,130–0,166 m, altra caviglia fino a 0,213 m (passo in volo), bacino 0,91–0,98 m. Le 31 righe sopra 0,06 m di punta o 0,98 m di bacino sono l'avvio da fermo, lo split step in volo (0,15 s) e l'atterraggio largo (bacino 0,81 m), non la clip.
- **1,6–1,9 m/s** (234 righe): punta 0,020–0,047 m, caviglia più bassa 0,130–0,162 m, bacino 0,91–0,98 m nei passi; stesse eccezioni (hop e atterraggio, 25 righe).
- **Scatti** (vista intera e ritaglio ×2 attorno ai piedi): giocatore sul campo, piedi appoggiati nel passo laterale, polvere; nessun salto.
- **Cosa non è stato verificato**: TV vera e telefono vero; qualità ultra e viste diverse da lontana; il movimento continuo (giudizio su numeri e fotogrammi, non su un video riprodotto); fotogrammi tra una lettura e l'altra (~10 ms di gioco tra le letture, ~40–70 ms durante uno scatto); il comportamento a velocità fuori dalla banda laterale 0,84–1,98 m/s (già senza clip prima).

# Fase M2 — aggiornamento: la corsa in avanti usa i passi, non più la clip di jog `jogFwd` (28/12/2026)

Domanda: la corsa laterale ora usa i passi; controllare a 0,25× in qualità alta e vista lontana la corsa in avanti con la clip `jogFwd` (3,1–7,4 m/s): misurare se i piedi restano sospesi o se il bacino rimbalza troppo nella fase di volo e, se serve, correggere. La simulazione non è cambiata.

## Cosa c'era (prima della modifica; Edge headless, CDP, 1280×720, 0,25×, terra, qualità alta, vista lontana, senza telefono; corsa in avanti con ArrowUp dal fondo verso la rete, ~1,3–1,5 s di gioco per giro)

- **La clip** (`jogFwd` in `public/mocap/gait.json`: 50 fps, 47 fotogrammi, 0,92 s, 5,7 m/s): appoggio con caviglia 0,18–0,25 m e punta 0,04–0,06 m; volo (fotogrammi 10–23): caviglie 0,46–0,70 m, punte 0,29–0,43 m, bacino 0,897–1,168 m (rimbalzo 27 cm), ~0,30 s di volo su 0,92 s. Due fotogrammi corrotti: 3 (caviglia destra 1,564 m, punta 1,702 m) e 24 (ginocchio sinistro 1,10 m).
- **Nel gioco, con le gambe della clip** (ossa LeftToeBase/RightToeBase, LeftFoot/RightFoot, Hips in mondo; a riposo punte 0,046–0,047 m, caviglie 0,156–0,162 m, bacino 1,001 m), a 5–7 m/s: in appoggio punta 0,04 m (a terra), caviglia 0,15–0,23 m; in volo punte fino a 0,37–0,38 m, caviglie 0,45–0,60 m, bacino 0,89–1,09 m (rimbalzo 20 cm, ~0,3 s per ciclo). Passando i fotogrammi 3 e 24 il corpo salta a 2,14 m (bacino 1,20 → 2,14 → 1,08 m in ~0,03 s, piedi fino a 1,39 m): pop visibile 2 volte per ciclo.
- **Perché non basta abbassarla**: la clip è un balzo. Con `ankleRest` a 0,18–0,20 la punta affonda di ~6 cm in appoggio e il bacino rimbalza ancora di 16–20 cm; tenendo fissa al suolo la caviglia più bassa, il piede in volo slitta.

## Cosa è cambiato

- **`clipFor` (`src/render/mocapRun.ts`)**: nessuna clip per nessuna direzione: `jogFwd` non si usa più, come già `jogLeft`/`jogRight`/`jogBack`. Corsa in avanti, laterale, indietro e diagonali usano i passi procedurali (1,5–2,7 cm di slittamento per appoggio nel banco M2, contro 5,0–5,5 cm di `jogFwd` e 4,7–5,5 cm delle clip laterali). `createRunDriver` restituisce sempre peso 0 e `moving` falso (nessuna gamba di clip; resta il frame della posa pronta per `player.ts` e `footSlip.ts`). Togliati `pickClip`, `gaitBlend`, `blendWeight`, `gaitCoverage`; restano `cadenceWeight`, le costanti e la nuova `runSector` (i due settori cardinali più vicini). `jogFwd` resta in `gait.json` (dati non toccati).
- **Test**: `tests/mocapRun.test.ts` riscritto (3 test: nessuna clip per nessuna direzione o velocità, banda di `cadenceWeight`, `runSector`); in `tests/m2.test.ts` il test «run frames» chiede peso 0 e `moving` falso per ogni direzione e velocità, e la misura di slittamento a 5 m/s chiede i passi (sotto 4 cm per appoggio, zero appoggi da clip). 316 test su 316 passano; typecheck e build puliti.

## Dopo la modifica (stessi giri)

- **Solo passi, corsa dritta in banda 3,1–7,4 m/s** (5 giri, 426 righe senza split step e atterraggio): punta più bassa 0,01–0,05 m (piede appoggiato a terra), caviglia più bassa 0,12–0,17 m, caviglia in volo fino a 0,22–0,23 m (7–8 cm sul campo), **nessuna riga con entrambe le caviglie sopra 0,21 m** (niente volo), bacino 0,74–0,97 m: sotto 5,5 m/s 0,89–0,96 m (7 cm), a 6,5–7 m/s 0,74–0,97 m (la falcata a tutta velocità allarga i piedi a ±0,5 m e il bacino scende ~20 cm a ogni passo: è l'affondo della falcata, non un rimbalzo in volo).
- **Split step e atterraggio** (in banda, fuori dalla corsa dritta): hop 0,15 s con bacino 0,97–1,01 m e punte fino a 0,09 m; atterraggio largo con bacino 0,56–0,66 m per ~0,2 s e piedi larghi a terra (preesistente).
- **Girate veloci verso la palla** (6–7 m/s, imbardata 8–11 rad/s): bacino 0,67–0,86 m; in 2 giri su 5 la caviglia di un piede scende a −0,036 e 0,015 m (punta fino a −0,145 m) per ~0,03 s. Con i valori interni del giocatore (bersagli del motore dei passi) in quei fotogrammi i piedi sono a terra (0,21–0,24 m) e il bacino a 0,76–0,80 m: l'affondamento compare solo nelle ossa del modello. Preesistente (visto anche prima, punta −0,047), non legato alla clip, non corretto.
- **Scatti** (`full.jpg`, ritaglio ×2 `f0.jpg`, visti): giocatore in corsa alla linea di fondo, polvere; nel ritaglio un passo di corsa, piede sinistro appoggiato, destro dietro sollevato ~10–15 cm, busto eretto; nessun salto.
- **Cosa non è stato verificato**: TV vera e telefono vero; qualità ultra e viste diverse da lontana; il movimento continuo (giudizio su numeri e fotogrammi, non su un video riprodotto); fotogrammi tra una lettura e l'altra (~2–10 ms di gioco tra le letture, ~40–70 ms durante uno scatto); il comportamento in partita con l'autopilota e con il telefono; la causa dell'affondamento del piede nelle girate più brusce (visto nelle ossa, non riprodotto nella matematica pura del motore dei passi).

# Fase M2 — aggiornamento: la dissolvenza tra clip e passi mescola davvero le rotazioni (28/12/2026)

Domanda: nelle girate veloci a 6–7 m/s la caviglia di un piede scende sotto il campo di 2–4 cm per ~0,03 s, mentre i bersagli del motore dei passi sono a terra: trovare la causa e correggere, poi ricontrollare a 0,25× in qualità alta e vista lontana con test e build. La simulazione non è cambiata.

## Cosa c'era (prima della modifica; Edge headless, CDP, 1280×720, 0,25×, terra, qualità alta, vista lontana, senza telefono; corsa in avanti con ArrowUp dal fondo verso la rete, 12 giri)

- **10 giri validi** (2.472 righe in rally): **7 giri su 10** con la caviglia più bassa sotto 0,10 m (a riposo 0,156–0,162 m, punte 0,046–0,047 m): minimi −0,137, −0,057, 0,038, 0,044, 0,045, 0,046, 0,072 m, per 0,03–0,07 s (8–14 righe). Niente sotto 0,10 m negli altri 3 giri (minimo 0,114 m). Sempre a 6,2–7,0 m/s; il bacino in quelle righe sta a 0,67–0,86 m (affondo della falcata).
- **Dove e quando**: sempre nelle righe in cui il ramo della posa procedurale (`human.apply(pose, blend)`) è chiamato con `blend < 1` (`mv.blend` del driver mocap: la dissolvenza di uscita di 0,12 s quando una clip finisce; nel giro la clip del servizio finisce a ~2,74 s, in piena girata). Con `blend ≥ 1` le stesse righe danno 0,114–0,23 m.
- **Cosa si vedeva nel modello**: il bacino seguiva la posa (es. t 2,8625: bacino 0,861 m = posa), le ossa delle gambe no: caviglie 0,045/0,125 m contro 0,164/0,171 m ricalcolate dalla posa del giocatore (replica del FK del modello, verificata a 1 mm su 250 righe senza dissolvenza). La gamba era ancora quella di ~0,06 s prima (rotazioni bloccate), con il bacino già sceso: caviglia = gamba vecchia + abbassamento del bacino (0,147 − 0,10 = 0,045 m). Lo stesso nella girata laterale (t 2,87–2,92: browser 0,085/0,164 m contro 0,164/0,171 m della posa).
- **Causa**: `blendFrom` in `src/render/human.ts` faceva `b.quaternion.slerpQuaternions(s.q, b.quaternion, u)`; in three r188 `slerpQuaternions(qa, qb, t)` è `this.copy(qa).slerp(qb, t)`: con `qb === this` copia `qa` su `qb` e poi interpola `qa` con sé stesso: **restituisce sempre la rotazione salvata**. La posizione del bacino invece si interpolava: durante la dissolvenza le gambe vecchie scendevano con il bacino nuovo. Lo stesso per la racchetta (`slerpQuaternions(oldRacketQ, racketObj.quaternion, u)`).

## Cosa è cambiato

- **`blendFrom` (`src/render/human.ts`)**: si copia il quaternione bersaglio prima di interpolare (`b.quaternion.copy(s.q).slerp(target, u)`, idem racchetta). Ora la dissolvenza mescola davvero le rotazioni; vale per `apply`, `applyFrame` e `applyMix` (tutte le dissolvenze tra clip e posa).
- **Test (`tests/mocapRun.test.ts`)**: nuovo test sulla dissolvenza: il caso aliased di three resta sulla rotazione salvata, la copia + slerp dà la metà esatta; `human.ts` usa la copia (ossa e racchetta) e non chiama più `slerpQuaternions` sul bersaglio. 317 test su 317 passano; typecheck e build puliti.

## Dopo la modifica (stessi giri, 10 giri validi, 5.274 righe)

- **Nessuna riga con una caviglia sotto 0,10 m** in nessuno dei 10 giri; minimo 0,114 m (il minimo normale dei passi, anche prima del difetto).
- **Girate veloci** (velocità ≥ 6 m/s, imbardata ≥ 8 rad/s, fino a 9 rad/s: 56 righe in 4 giri): caviglia più bassa 0,123–0,142 m. Nella finestra della girata (es. 2,80–2,95 s: bacino 0,673–0,966 m, imbardata fino a 9 rad/s) le caviglie stanno a 0,129–0,222 m.
- **Dissolvenze**: ora interpolano (es. uscita dalla clip del servizio: caviglie 0,164/0,170 → 0,148/0,154 m e bacino 0,985 → 0,966 m in ~0,1 s, senza scatti; prima le rotazioni restavano ferme e saltavano a fine dissolvenza).
- **Scatti** (`full.jpg`, ritaglio ×2 `f0.jpg`, visti; 4 giri di corsa con scatti, 10.371 righe nel registro): nessuna caviglia sotto 0,10 m (minimo 0,114 m, atterraggio largo); giocatore in corsa con falcata ampia, piede sinistro appoggiato a terra, polvere; nel ritaglio i piedi vicini al campo, nessun affossamento.
- **Cosa non è stato verificato**: TV vera e telefono vero; qualità ultra e viste diverse da lontana; il movimento continuo (giudizio su numeri e fotogrammi, non su un video riprodotto); fotogrammi tra una lettura e l'altra (~2–10 ms di gioco tra le letture); la dissolvenza di uscita misurata è quella della clip del servizio (stesso ramo `human.apply` di quelle di preparazione e colpo, non misurate a parte); la dissolvenza in entrata nelle clip (`applyFrame`, a velocità di corsa) è corretta dallo stesso cambio ma non misurata a parte; il comportamento in partita con l'autopilota e con il telefono.

# Fase M2 — verifica: la dissolvenza in entrata nelle clip in corsa a 6–7 m/s (28/12/2026)

Domanda: dopo il fix della dissolvenza (commit `ea7fea6`), la caviglia resta sopra il campo anche nella dissolvenza in entrata nelle clip (preparazione e colpo) mentre si corre a 6–7 m/s, come nella dissolvenza di uscita? Misurato a 0,25×, qualità alta, vista lontana, terra, senza telefono (Edge headless, CDP, 1280×720); nessuna modifica al codice: il fix basta.

## Come è stato misurato

- **Corsa in avanti dal fondo** (ArrowUp) e colpo in piena corsa con `window.swing(0, 'topspin', { power: 0.8 })` (colpo tipo telefono: niente attesa del tasto, che con il tasto premuto frena il giocatore a 0,45× della velocità): 4 giri, 3 con la clip del colpo visibile (il quarto colpo parte con la palla ancora sul lato opposto: il colpo viene scartato come `recover` e la clip non parte). Registro delle ossa del giocatore (`LeftFoot`, `RightFoot`, `LeftToeBase`, `RightToeBase`, `Hips`, in mondo) più lo stato del ramo della clip nel giocatore (valore della dissolvenza, `poseFade`, gamba usata, `rest`).
- **Preparazione**: con velocità ≥ 0,3 m/s la clip di preparazione non si mostra (di proposito: `mv = null` in `player.ts`, righe ~185–187: il busto della preparazione girato ~90° non si vede finché il giocatore rallenta o parte il colpo). A 6–7 m/s quindi non c'è una dissolvenza in entrata della preparazione; si vede solo la posa di corsa. La sua entrata è stata misurata da fermo (servizio tenuto 1,5 s, palla di ritorno profonda, giocatore fermo al fondo): 3 giri.

## Risultati

- **Entrata nella clip del colpo in corsa** (3 giri; velocità 6,18 → 7,0 m/s per tutta la dissolvenza di 0,12 s, 24–26 righe ciascuna; `blend` da 0,004–0,014 a 0,99): caviglia più bassa 0,163 / 0,122 / 0,146 m; punta più bassa 0,047 / 0,006 / 0,031 m; **nessuna riga con una caviglia sotto 0,10 m né sotto 0,114 m** (il minimo normale dei passi è 0,114–0,121 m).
- **Uscita dalla stessa clip di colpo, negli stessi giri, a 6,5–7 m/s** (4 uscite con dissolvenza completa): caviglia più bassa 0,144 / 0,127 / 0,136 / 0,145 m; nessuna riga sotto 0,10 m. Entrata e uscita stanno negli stessi valori.
- **Corsa senza colpo** (stessi giri, 6–7 m/s): caviglia più bassa 0,116–0,121 m, punta fino a 0,006 m (la falcata a tutta velocità); il bacino scende a 0,63–0,67 m a ogni passo (affondo della falcata, anche questo preesistente). Nella dissolvenza in entrata il bacino segue il bersaglio della falcata (es. 0,709 m contro 0,639 m di bersaglio a metà dissolvenza) e i salti del bacino sono quelli della corsa stessa (fino a −0,28 m in due passi di simulazione, visti anche in corsa senza clip).
- **Entrata nella clip di preparazione da fermo** (3 giri, velocità 0, dopo l'atterraggio dello split step, 21–27 righe): caviglia più bassa 0,136 / 0,146 / 0,141 m; punta 0,025–0,033 m; nessuna riga sotto 0,114 m. Uscita dalla preparazione: 0,129–0,148 m.
- **Conclusione**: la dissolvenza in entrata mescola correttamente e la caviglia resta sopra il campo come nell'uscita; nessuna correzione necessaria. Codice invariato (solo questo documento).
- **Cosa non è stato verificato**: il colpo in corsa con una palla vera da colpire (nel banco il colpo parte con la palla lontana: stessa clip del colpo, stesse gambe di corsa, stessa dissolvenza); preparazione e colpo in corsa con il tasto (la pressione del tasto frena il giocatore: velocità 3,15 m/s, non 6–7); TV vera e telefono vero; qualità ultra e viste diverse da lontana; il movimento continuo (giudizio su numeri, non su un video riprodotto); fotogrammi tra una lettura e l'altra (~2–10 ms di gioco tra le letture).

# Fase M2 — chiusura: primo passo con la gamba opposta dopo lo split step, banco rigenerato (28/12/2026)

Domanda: chiudere la fase M2 «Movimento reale»: il primo passo dopo lo split step parte con la gamba opposta alla direzione (`MOVIMENTO-REALE.md` §2.1), rigenerare il banco dello slittamento, riportare i numeri nuovi e verificare a 0,25× in qualità alta e vista lontana con test e build. La simulazione non è cambiata.

## Cosa è cambiato

- **`src/render/stride.ts`**: nuovo stato `afterSplit` (vero sull'atterraggio dello split step, falso al primo passo e su un salto di posizione). All'avvio del movimento: `if (Math.abs(dirz) > 0.3) lastStart = (dirz > 0) !== afterSplit ? 1 : 0; afterSplit = false;`. Dopo lo split step, muovendosi verso +z (destra) parte il piede sinistro, verso −z parte il destro; avanti e indietro: piede destro. Senza split step la regola resta quella di prima (dirz > 0 → piede destro).
- **Test**: in `tests/m2.test.ts` nuovo test «split step: the first step after the landing is from the leg opposite to the lateral direction» (sollevamento e appoggio del primo piede: destra → sinistro, sinistra → destro; senza split step la regola vecchia; avanti → destro). 318 test su 318 passano; typecheck e build puliti.
- **Misura delle gambe nel banco** (`src/render/footSlip.ts`, `tools/bench/matches.mjs`, `tools/bench/report.mjs`): il banco misurava i contatti e gli incroci delle gambe solo sui fotogrammi mocap di corsa, che non esistono più (0 campioni, «—»). Ora calcola il divario fra le gambe del fotogramma **mostrato** (`frameLegGap` di `legs.ts`: gambe della clip del colpo, gambe procedurali del motore di passi, incrocio fra le due fonti), a 60 Hz, in gioco, fuori da scivolate e salti. Nuovi campi: campioni gambe, contatti (distanza sotto 5 cm), incroci (caviglia sinistra oltre 5 cm a destra della destra), minima distanza stinco-stinco e piede-piede. Frase di descrizione del riepilogo aggiornata.

## Banco dello slittamento (stessi parametri: `node --experimental-strip-types tools/bench-shots.mjs --out=docs/bench`, seme 1, 10000 colpi per superficie, 60 partite per modalità, ~250 s)

File `shots-*.csv`, `matches-points.csv`, `matches-hits.csv` identici a prima (simulazione invariata); rigenerati `summary.md` e `summary.json`.

| Voce (60 partite per modalità) | Telefono prima | Telefono dopo | Tastiera prima | Tastiera dopo |
| --- | --- | --- | --- | --- |
| Slittamento cm per metro corso | 25,98 | 22,40 | 44,06 | 33,21 |
| Slittamento per appoggio medio (cm) | 11,18 | 7,96 | 12,04 | 7,60 |
| Passi oltre 1 cm | 69,4% | 65,3% | 84,3% | 74,7% |
| Campioni piantati in movimento | 53,0% | 29,8% | 47,7% | 38,3% |
| Appoggi (piedi piantati) | 46.197 | 59.386 | 38.365 | 40.117 |
| Metri corsi | 21.536,6 | 21.536,6 | 11.674,7 | 11.674,7 |
| Palle avversarie raggiunte | 77,8% | 77,8% | 50,9% | 50,9% |
| Raggiunte in scambio | 75,5% | 75,5% | 45,9% | 45,7% |

Per superficie (slittamento cm/m; per appoggio cm):

| Modalità | Superficie | Prima | Dopo | Prima per appoggio | Dopo per appoggio |
| --- | --- | --- | --- | --- | --- |
| Telefono | hard | 23,29 | 19,91 | — | 7,5 |
| Telefono | clay | 36,83 | 37,60 | — | 12,2 |
| Telefono | grass | 26,81 | 21,44 | — | 7,2 |
| Telefono | indoor | 23,84 | 19,57 | — | 7,2 |
| Tastiera | hard | 41,48 | 28,86 | — | 7,3 |
| Tastiera | clay | 46,31 | 43,94 | — | 9,9 |
| Tastiera | grass | 49,96 | 37,83 | — | 6,2 |
| Tastiera | indoor | 42,92 | 29,63 | — | 7,4 |

Gambe mostrate (misura nuova, stessa rigenerazione): Telefono 738.266 campioni, contatti 12.351, incroci 10.715, minima stinco-stinco 0,3 cm; Tastiera 694.087 campioni, contatti 1.758, incroci 5.497, minima stinco-stinco 1,1 cm. I contatti e gli incroci non sono zero: le cause trovate (non corrette in questo turno, problema aperto) sono (1) le clip mocap dei colpi stesse, dove le caviglie sono incrociate (forehand 16 fotogrammi, backhand1 17, serve 45; minima stinco-stinco 13,8 cm nel serve) e `keepFeetApart` di `legs.ts` non è chiamato da nessun file di `src/`; (2) la dissolvenza delle gambe (`legMix`, 0,12 s) fra clip del colpo e gambe di passo, che passa per piedi vicini (fino a 0 cm).

## Verifica a 0,25× in qualità alta e vista lontana (Edge headless, CDP, 1280×720, 0,25×, terra, qualità alta, vista lontana, servizio tenuto 1,5 s)

Split step ricavato dal registro (bacino oltre 0,995 m in volo, poi sotto 0,90 m all'atterraggio); attesa 0,2 s dall'atterraggio; poi ArrowRight e ArrowLeft alternati per 0,85 s; registro delle ossa del giocatore (`Hips`, `LeftFoot`, `RightFoot`, in mondo) a ogni fotogramma. 2 tentativi completi con registro (7.021 righe, 2 mosse) più un terzo parziale.

- **Tentativo 1, verso destra (+z)** (mossa a t 2,88 s, centro 1,60 m): prima del via piedi larghi a z 1,26 (sinistro) e 1,97 (destro), cioè −0,34 e +0,37 m dal corpo. Al via si muove per primo il **piede sinistro** (z 1,26 → 1,49 → 1,52 → 1,55 → … in 3–6 letture); il destro resta a 1,99 fino a +0,23 s, quando parte anche lui (2,03 → 2,12 → …). Bacino 0,93 → minimo 0,67 m a +0,61 s (affondo della corsa).
- **Tentativo 2, verso sinistra (−z)** (mossa a t 8,42 s, centro −1,60 m): piedi larghi a −1,94 (sinistro) e −1,24 (destro) (−0,34 e +0,36 m). Al via parte per primo il **piede destro** (z −1,25 → −1,50 in 2 letture, poi −1,53 → −1,70); il sinistro resta a −1,95 fino a +0,24 s, quando parte anche lui (−2,09 → …).
- **Un salto nel primo fotogramma del passo** (preesistente): il primo piede passa da fermo a metà dello slancio in un fotogramma (0,23–0,25 m: la fase di partenza mette il piede guida già a metà oscillazione, 45%). Non corretto in questo turno; a 0,25× si vede come un passo molto rapido.
- **Scatti** (ritaglio 360×420 a ×2, a 0,09 e 0,24 s dal via, visti): giocatore di spalle in corsa laterale, gambe divaricate, nuvola di polvere; nessun incrocio visibile nel ritaglio.
- **Cosa non è stato verificato**: TV vera e telefono vero; qualità ultra e viste diverse da lontana; il movimento continuo (giudizio su numeri e fotogrammi, non su un video riprodotto); fotogrammi tra una lettura e l'altra (~2–10 ms di gioco); la causa dei contatti e incroci delle gambe mostrate (misurati, non corretti); il salto del primo fotogramma del passo (misurato, non corretto).

# Fase M3 — P3: caricare, spingere, partire dopo lo split step (28/12/2026)

Domanda: `MOVIMENTO-REALE.md` §7 P3: «Prima del primo passo: ginocchia da circa 40° fino a 80–95°, anche giù di 15–20 cm, poi spinta del piede opposto e primo passo lungo. Valido dopo ogni split step. La profondità è proporzionale all'urgenza. Fatto quando: si vede a 0,25× e il tempo per raggiungere la palla non aumenta di oltre 0,05 s.» La simulazione non è cambiata: carica, spinta e primo passo sono tutti nelle gambe disegnate.

## Cosa è cambiato

- **`src/render/stride.ts`**: dopo l'atterraggio largo dello split step il corpo scende in posizione caricata: il bacino affonda in `LOAD.time` = 0,10 s (al contatto è già a metà) fino a `loadMax = LOAD.drop` 0,15 m + `LOAD.dropK` 0,04 m × urgenza, i piedi restano piantati e la posizione si tiene mentre arriva la palla (al massimo `LOAD.hold` = 1,5 s, poi si rilascia in `LOAD.push` = 0,18 s); i passi di rientro larghi→casa del M2 restano invariati. All'avvio del movimento: spinta: il bacino risale in piano in `LOAD.push` = 0,18 s e il primo passo (sempre dalla gamba opposta alla direzione, regola M2) è più lungo: `LOAD.lead` = 0,20 m × (0,5 + 0,5 × urgenza) × quota di spinta residua. Nuova `urgencyOf(distanza palla)` = 0 sotto 0,8 m, 1 da 5,3 m in su. Con `calm` (modo, cioè fine punto) la posizione caricata si rilascia con calma. Tolto `HOP_CROUCH` (l'affondamento del bacino all'atterraggio ora viene tutto dal motore dei passi, non più da `poses.ts`).
- **`src/render/player.ts`, `src/render/footSlip.ts`**: passano `urg` = `urgencyOf` della distanza palla-giocatore (stessa formula nei due file) e `calm` (`player.ts`, da `mood`).
- **Test**: nuovo `tests/m3.test.ts` (3 test): urgenza per distanza; posizione caricata (bacino giù 15–19 cm, ginocchia 81–89°, più profonda se la palla è lontana, piedi piantati, senza split step nessuna carica, primo piede che parte subito al via); spinta (gamba opposta, primo passo più lungo con urgenza, bacino che risale di almeno 12 cm, stesso esito verso sinistra). 321 test su 321 passano; typecheck e build puliti.

## Numeri (prova diretta del motore dei passi + `poseFor`, 60 Hz, salto di 0,15 s, atterraggio 0,18 s, attesa 0,3 s)

| Caso | Bacino prima (m) | Bacino caricato (m) | Giù (cm) | Ginocchio più piegato |
| --- | --- | --- | --- | --- |
| Urgenza 0 (palla entro 0,8 m) | 0,952 | 0,802 | 15 | 81° |
| Urgenza 1 (palla da 5,3 m) | 0,952 | 0,762 | 19 | 89° |

- Dopo 1 s di attesa: 0,802 / 0,762 (78° / 87°); dopo 2 s senza muoversi la posizione si rilascia (bacino di nuovo 0,952). Senza split step: nessuna carica (bacino 0,952, primo piede a 0,017 s).
- Spinta: dal bacino caricato 0,762 il bacino arriva a 0,95 in circa 0,2 s (+19 cm); il primo passo, dalla base larga, atterra 2,3 cm (urgenza 0) o 5,9 cm (urgenza 1) davanti al centro del corpo, e il piede che parte viaggia da −0,37 a +0,02/+0,06 m.
- **Banco ridotto** (`--shots=50 --matches=2`, stessi semi del banco ridotto M2): righe dei colpi identiche; partite e palle raggiunte identiche (Telefono 79,5%, Tastiera 45,9%): il tempo per raggiungere la palla non cambia (0 s, dentro i 0,05 s chiesti). Slittamento del piede mostrato: Telefono 22,22 → 21,90 cm/m (per appoggio 7,82 → 7,70; piantati in movimento 28,4% =), Tastiera 33,57 → 33,33 cm/m (8,05 → 7,96; 41,1% =): non peggiora. Contatti / incroci: Telefono 359 → 357 / 290 → 289; Tastiera 52 → 51 / 162 → 204.
- **Verifica a 0,25× in qualità alta e vista lontana** (Edge headless, CDP, 1280×720, 0,25×, terra, qualità alta, vista lontana, servizio tenuto 1,5 s; registro delle ossa del giocatore a ogni fotogramma): 1 tentativo completo con registro (mossa verso destra a t 2,88 s; il secondo servizio non è tornato e lo script si è fermato lì). Prima del via: bacino 0,749 contro 0,966 in piedi (giù 22 cm) con i piedi ancora larghi (±0,34/0,37 m dal corpo, il rientro appena iniziato). Al via: il piede sinistro parte per primo (z 1,27 → 1,50 → 1,63 → … → 1,81 in 0,1 s, passo di 0,55 m), il destro resta piantato (z 1,99) e scivola di 8 cm sulla terra durante la spinta (slittamento della superficie già del M2: presa 6 m/s² contro 20 m/s² di partenza). Bacino: 0,749 → 0,701 al primo passo (il punto più basso, la spinta) → 0,968 a +0,3 s (+27 cm). Ritagli 360×420 ×2 a 0,09 e 0,24 s dal via (visti): a 0,09 s il giocatore è basso, gambe piegate e unite; a 0,24 s è già in corsa, gambe divaricate, polvere.
- **Cosa non è stato verificato**: in browser la direzione sinistra (solo test), TV vera e telefono vero, qualità ultra e viste diverse da lontana, il movimento continuo (giudizio su numeri e fotogrammi, non su un video riprodotto), il secondo tentativo del registro (servizio non tornato), il salto del primo fotogramma del passo (preesistente: il primo piede va da fermo a metà slancio in un fotogramma, ora 0,23 m dal via), la scelta dei passi (§2.3) e gli appoggi (§2.4) della fase M3: non iniziati. La percentuale di palle raggiunte con l'urgenza reale in partita (banco ridotto, non il banco completo).

# Fase M4 — primo passo dopo lo split senza salto, gambe mostrate che non si toccano (29/12/2026)

Domanda: il primo passo dopo lo split step parte con un salto (0,23–0,25 m in un fotogramma a 240 Hz, misurato il 28/12): farlo partire dal piede piantato e ricontrollare a 0,25×; ridurre i contatti e gli incroci delle gambe mostrate dal banco; rigenerare il banco completo. La simulazione non è cambiata: i contatti e gli incroci sono nelle gambe disegnate.

## Cosa è cambiato

- **`src/render/stride.ts`**: (1) partenza del passo senza salto: la fase di slancio parte da `startQ = stance >= 0.5 ? stance : stance + 0.45 * (1 - stance)` invece che da metà slancio (il piede parte piantato e accelera); (2) camminata laterale con tetto: `cross = |mz|`, `room = (W - STRIDE.edge) / cross` (`STRIDE.edge` 0.12), `step = min(lead + trail, min(lead + boost, room) + room, 2 * room)`: un piede non arriva oltre il centro del corpo; un passo tagliato ha un ciclo più lungo (`strideLen = max(step / stanceRaw, speed / STRIDE.cadence, 0.2)`, `STRIDE.cadence` 3.2 = 6,4 passi/s, sotto il limite di 6,5 del test) invece di un frullio di passettini; (3) primo passo incrociato dopo lo split con spinta in più non tagliata: `crossLead = LOAD.lead * CROSS_LEAD * (0.5 + 0.5 * loadUrg)`, `CROSS_LEAD` 0.35; (4) `ahead` 1 oltre 0.5 di laterale; (5) sollevamento del piede con 10% di rampa a inizio e fine slancio (`ease(min(1, sw / 0.1)) * min(1, (1 - sw) / 0.1)`); (6) la spinta del primo passo decade con `pushing / LOAD.push`, come in M3.
- **`src/render/legs.ts`**: `keepFeetApart` continua: fino a 8 giri, allarga i piedi in z finché la distanza fra stinchi o piedi e l'ordine in z delle caviglie non arrivano a `MIN_GAP + 1 cm` (spostamento massimo 12 cm per giro, si ferma sotto 0,5 mm): nessun salto nei fotogrammi vicini alla soglia.
- **`src/render/player.ts`**: `keepFeetApart` sul fotogramma delle gambe mostrate (`frame = keepFeetApart(frame)` dopo la fusione `legMix`, ramo del colpo). **`src/render/footSlip.ts`**: la stessa guardia sul ramo del colpo, così il watcher misura quello che si vede.
- **Test**: nessun test indebolito o tolto; 324 su 324 passano (3 nuovi dell'altra sessione sul menu), typecheck e build puliti.

## Banco completo (stessi parametri: `node --experimental-strip-types tools/bench-shots.mjs --out=docs/bench`, seme 1, 10000 colpi per superficie, 60 partite per modalità)

Rigenerati `summary.md` e `summary.json` (29/12/2026 00:39 UTC, 2041 s); `shots-*.csv`, `matches-points.csv`, `matches-hits.csv` identici (simulazione invariata); campioni gambe 738.266 (telefono) e 694.087 (tastiera) come prima.

| Voce | Telefono prima | Telefono ora | Tastiera prima | Tastiera ora |
| --- | ---: | ---: | ---: | ---: |
| Contatti gambe | 12.351 | **2.325** | 1.758 | **1.539** |
| Contatti per 100 m corsi | 57,35 | **10,80** | 15,06 | **13,18** |
| Incroci | 10.715 | **1.413** | 5.497 | **4.467** |
| Incroci per 100 m corsi | 49,75 | **6,56** | 47,08 | **38,26** |
| Min stinco-stinco (cm) | 0,3 | **3,4** | 1,1 | **4,6** |
| Min piede-piede (cm) | 0 | 0 | 0 | 0 |
| Slittamento piede piantato (cm/m) | 22,40 | **17,79** | 33,21 | **29,27** |
| Metri slittati | 4.823,5 | 3.831,1 | 3.877,7 | 3.417,5 |
| Appoggi; per appoggio medio (cm) | 59.386; 7,96 | 64.116; 5,92 | 40.117; 7,60 | 42.437; 6,21 |
| Per appoggio massimo (cm) | 244,3 | 178,7 | 187,2 | 152,7 |
| Passi oltre 1 cm | 38.803 (65,3%) | 24.527 (38,3%) | 29.968 (74,7%) | 22.342 (52,6%) |
| Campioni piantati in movimento | 29,8% | 26,5% | 38,3% | 40,4% |
| Metri corsi | 21.536,6 | 21.536,6 | 11.674,7 | 11.674,7 |
| Punti; vinti; palle raggiunte | 2268; 71,6%; 77,8% | 2268; 71,6%; 77,8% | 3175; 39,0%; 50,9% | 3175; 39,0%; 50,9% |

Slittamento per superficie (cm/m / cm per appoggio), dalla tabella «Per superficie» di `docs/bench/summary.md`:

| Modalità | Superficie | Prima | Ora | Prima per appoggio | Ora per appoggio |
| --- | --- | ---: | ---: | ---: | ---: |
| Telefono | hard | 19,91 | 16,47 | 7,5 | 5,7 |
| Telefono | clay | 37,60 | 27,63 | 12,2 | 8,2 |
| Telefono | grass | 21,44 | 16,09 | 7,2 | 5,4 |
| Telefono | indoor | 19,57 | 16,41 | 7,2 | 5,5 |
| Tastiera | hard | 28,86 | 27,20 | 7,3 | 6,4 |
| Tastiera | clay | 43,94 | 31,78 | 9,9 | 5,9 |
| Tastiera | grass | 37,83 | 31,94 | 6,2 | 5,2 |
| Tastiera | indoor | 29,63 | 28,86 | 7,4 | 6,8 |

- **Cosa dice il banco**:
  - Contatti giù dell'81% (telefono: 12.351 → 2.325) e del 12% (tastiera: 1.758 → 1.539); incroci giù dell'87% (10.715 → 1.413) e del 19% (5.497 → 4.467). La minima distanza stinco-stinco sale da 0,3 a 3,4 cm (telefono) e da 1,1 a 4,6 cm (tastiera). Punti, vinti e palle raggiunte identici: il tempo per arrivare alla palla non cambia.
  - Anche lo slittamento scende (telefono 22,40 → 17,79 cm/m, −21%; tastiera 33,21 → 29,27): gli appoggi sono di più (64.116 contro 59.386) e più corti (passi laterali tagliati dal tetto), lo slittamento per appoggio 7,96 → 5,92 cm, il massimo 244,3 → 178,7 cm. In tastiera i «campioni piantati in movimento» salgono un po' (38,3% → 40,4%).
  - **Residuo (misurato, non corretto)**: contatti e incroci non sono zero. La guardia lavora sul fotogramma (6 cm fra i piedi e ordine in z); il retargeter riscala le proporzioni del personaggio, quindi sulle ossa mostrate la distanza si riduce (minimo piede-piede 0). I casi visti a 0,25× sono: il primo passo dopo lo split quando la mossa parte mentre il piede in ritardo sta facendo il passo di rientro (si incrociano; piedi a 0,9–2,5 cm, stinchi ≥ 9 cm), la girata di ritorno a rete a palla morta (perno) e, in tastiera, la corsa solo laterale a 6,5–7 m/s (banco in tastiera; cadenza ferma a 3,2 cicli/s = 6,4 passi/s per il limite del test), dove i piedi passano vicini.

## Verifica a 0,25× (Edge headless, CDP, 1280×720, terra, qualità alta, vista lontana, senza telefono)

Edge headless con GPU (senza `--use-angle=swiftshader`: 35 fps; con SwiftShader 0,7 fps, inutilizzabile). Servizio tenuto 1,5 s, ritorno dell'AI, split step, ArrowRight 0,2 s dopo l'atterraggio per 0,85 s; registro delle ossa del giocatore (`Hips`, `LeftFoot`, `RightFoot`, `LeftLeg`, `RightLeg`, `LeftToeBase`, `RightToeBase`, in mondo) a ogni fotogramma.

- **Dal vivo** (~21 fps, 45 ms di gioco per riga; 3 punti con split e corsa verso destra): salto dello split 0,966 → 1,009 m (+4 cm), atterraggio e carica 0,712–0,772 m, piedi larghi ±0,34/0,38 m. Con ArrowRight parte per primo il **piede sinistro** (gamba opposta alla direzione, regola M2): z da −1,94 a −1,82 → −1,43 → … in 0,1 s; il destro resta piantato e poi corre in avanti. Min stinco-stinco 7,0–8,9 cm; nessuna riga in contatto (sotto 5 cm); righe incrociate: 1 al primo passo di un punto (sinistro +0,08, destro +0,03) e 3 nella girata di ritorno a rete a palla morta (sinistro −0,20, destro −0,30/−0,34).
- **Replay a 0,25×** (misurato 0,250×: 2,10–2,12 s di gioco in 8,38–8,47 s reali; 2 replay completi con registro):
  - Primo passo: parte il piede sinistro; z (canoniche) da −0,34: −0,31 → −0,26 → −0,14 → −0,06 → +0,01 → +0,05 → +0,08, cioè 2,3 → 5,0 → 9,9 → 7,8 → 5,4 → 3,6 → 2,1 → 0,8 m/s ogni ~11 ms di gioco: il passo (0,42 m) parte da zero e accelera; sparito il salto di 0,23–0,25 m in un fotogramma. Sonda diretta a 240 Hz: primo fotogramma 0,000–0,012 m.
  - Gambe mostrate nel replay: prima prova minima stinco-stinco 9,2 cm, piede-piede 2,1 cm, 6 righe in contatto, 1 incrociata; seconda 9,1 cm, 0,9 cm, 3 righe in contatto, 2 incrociate. In entrambe è il primo passo: il piede destro in ritardo fa un passo di rientro (z da +0,35 a +0,04) mentre il sinistro atterra a +0,10: i piedi si incrociano (0,9–2,5 cm), gli stinchi restano sopra 9 cm.
  - Il replay ricalcola le gambe dai dati registrati e non riparte da uno stato pulito (in un replay il piede destro all'inizio sta a 0,17 m da casa; in un altro all'inizio compare la posa pronta della clip): in un punto dal vivo il piede destro corre in fuori (+0,39 → +0,51 → +0,73) mentre il replay lo riporta in dentro. Quindi i numeri del replay sulle gambe sono indicativi; il riferimento sono le righe dal vivo.
- **Immagini** (2 ritagli 420×460 ingranditi ×2, dal vivo, visti): al salto dello split i piedi sono larghi in aria; ~0,3 s dopo l'atterraggio con ArrowRight i piedi sono vicini sotto il corpo, nessun incrocio visibile (il punto finisce subito dopo, la palla passa). Il dettaglio è piccolo (giocatore ~120 px nel ritaglio).
- **Cosa non è stato verificato**: la direzione sinistra in browser (solo test); TV vera e telefono vero; qualità ultra e viste diverse da lontana; il movimento continuo (giudizio su numeri e fotogrammi, non su un video riprodotto); i fotogrammi a 240 Hz fra una riga del registro e l'altra (~45 ms dal vivo, ~11 ms nel replay); il replay che non riparte da uno stato pulito (aperto: le gambe del replay non sono quelle del gioco); il residuo di contatti e incroci (misurato, non corretto); l'effetto visivo della guardia negli altri casi (lo spostamento di 6 cm sul fotogramma si riduce sulle ossa mostrate).

# Fase M4 — replay a 0,25×: avvio dallo stato registrato e gambe del replay uguali a quelle del gioco (29/12/2026)

Domanda: l'avvio del replay a 0,25× non riparte da uno stato pulito e le gambe del replay non sono quelle del gioco (in un punto il piede destro corre in fuori dal vivo e in dentro nel replay); poi ricontrollare a 0,25× il primo passo dopo lo split e le gambe mostrate. La simulazione non è cambiata.

## Cosa è cambiato

- **Stato della presentazione**: `snapshot()`/`restore()` su `StrideDriver` (`src/render/stride.ts`), `MocapDriver` (`src/render/mocapPlayer.ts`), `LegMixer` (`src/render/bodyFrame.ts`) e `PlayerView` (`src/render/player.ts`, con `reset()`, `legs()`, `setLegs()`). In `src/main.ts` ogni fotogramma dal vivo salva lo stato della vista e le gambe mostrate (`viewSnaps`, anello da 800 voci); `startReplay` ripristina lo stato registrato all'inizio della finestra (non quello lasciato alla fine), il replay riceve gli stessi ingressi registrati (modo, scivolata, palla senza offset rete, `incoming` dalla velocità della palla) e `stopReplay` rimette lo stato live di prima del replay.
- **Gambe del replay**: il replay non ricalcola più lo stride (a passi più fini la direzione del piede cambiava: scarto medio 6 cm, massimo 50–54 cm, direzione sbagliata). Ogni fotogramma dal vivo registra `Hips` (posa locale), 8 giunti mondo per gamba (anca, ginocchio, caviglia, base del piede) e lo yaw della radice; il replay li riproduce a 240 Hz: giunti interpolati in mondo, yaw della radice interpolato, caviglia sul punto registrato, ginocchio con IK a due ossa (polo dal ginocchio live, lunghezze reali). La prima versione (slerp dei quaternioni locali) aveva scarto medio 0,2–0,5 cm ma un massimo di 31 cm e un piede a −3,6 cm nel passo rapido di perno; l'interpolazione in frame del corpo dava 25 cm di scarto e piede a 3,5 cm da terra perché a fine punto il corpo gira e i piedi piantati cambiano posto nel frame del corpo. Ora l'interpolazione è in mondo e la caviglia segue il percorso live.
- **Test**: nuovo `tests/replayState.test.ts` (4 test: `snapshot`/`restore` di stride, legMixer, mocap driver e cablaggio in `main.ts`). 328 test su 328 passano; typecheck e build puliti.

## Verifica a 0,25× (Edge headless, CDP, 1280×720, terra, qualità alta, vista lontana, senza telefono)

Servizio tenuto 1,5 s, ritorno dell'AI, split step, ArrowRight 0,2 s dopo l'atterraggio per 0,85 s; registro a ogni fotogramma delle ossa del giocatore (`Hips`, `LeftLeg`, `RightLeg`, `LeftFoot`, `RightFoot`, `LeftToeBase`, `RightToeBase`, in mondo) dal vivo e nel replay. 3 tentativi buoni su 5 (2 servizi falliti scartati); il registro live è a ~40 fps (passi 25–42 ms), il replay a 240 Hz.

- **Velocità**: 0,250× in tutti e 3 i punti (2,091–2,106 s di gioco in 8,368–8,425 s reali).
- **Avvio pulito**: primo fotogramma del replay contro il live allo stesso tempo di gioco: scarto caviglie 0,00 cm a destra e a sinistra in 3/3; piede destro a r 0,209–0,210 m (live 0,209–0,210), sinistro −0,201/−0,200 (live uguali); distanza del destro da casa 0/−0,001 m (prima: 0,17 m in un replay e posa della clip in un altro).
- **Gambe del replay contro il live** (giunti in mondo, riferimento = interpolazione lineare fra due righe live):
  - caviglie: scarto 0,00 cm in tutte le righe di tutti e 3 i punti (seguono esattamente il percorso live, incluso il passo di perno da ~0,9 m in 25 ms a fine punto); ginocchia: media 0,20–0,28 cm nel gioco, massimo 4,4–5,2 cm nei passi più veloci; coda (girata a palla morta) media 0,12–0,20 cm, massimo 0,45–1,15 cm.
  - direzione del piede destro (finestre di 0,12 s, laterale nel frame del corpo): 0 inversioni su 54, 49 e 70 finestre; scarto massimo 0,5–1,0 cm. Yaw della radice del replay contro il live: massimo 5,7°/7,5°/7,7° nel gioco (prima 14° solo per lo yaw ricalcolato; ora lo yaw è registrato con le gambe).
  - pavimento: minimo y delle ossa uguale al live (0,007–0,009 m); in un punto la punta del piede destro arriva a −0,030 m nel replay e −0,031 m dal vivo nello stesso istante (carico profondo, preesistente).
  - contatti (distanza < 5 cm) e incroci nel gioco: punto 1 contatti 1/1, incroci 0/0; punto 2 contatti 0/1 (minimo 5,9 vs 4,8 cm, sulla soglia), incroci 1/1; punto 3 contatti 1/2 (minimo piede-piede 4,9 vs 1,5 cm, sulla soglia), incroci 1/1 (live/replay). Nella coda a palla morta gli incroci sono nella stessa proporzione di righe (punto 3: 6/17 righe live, 27/77 replay = 35%; punti 1–2: 0).
- **Primo passo dopo lo split**: l'atterraggio letto dal bacino cade 6–24 ms prima nel replay (240 Hz contro ~40 fps); a pari tempo di gioco, nei 0,7 s dopo l'atterraggio lo scarto massimo delle caviglie è 0,2/0,4/0,2 cm. In tutti e 3 i punti, dal vivo e nel replay, si muove prima il piede sinistro (r laterale da −0,35 verso il corpo: −0,33→−0,22 a +0,2/+0,3 s) mentre il destro resta largo (0,37–0,38) e chiude dopo (0,43–0,44 a +0,5 s, 0,09–0,21 a +0,6 s); traiettorie campionate a +0,1…+0,6 s dall'atterraggio con lo stesso ordine e valori vicini (scarto massimo 14 cm a +0,3 s nel punto 2, dove lo sfasamento di 24 ms della rilevazione dell'atterraggio coincide con lo slancio del sinistro a ~8 m/s; a pari tempo ≤ 0,4 cm).
- **Cosa non è stato verificato**: nessun nuovo banco completo (la simulazione non è cambiata); nessuna immagine o video guardati in questa verifica (solo numeri del registro ossa, nessun giudizio visivo); TV vera e telefono vero; qualità ultra e viste diverse da lontana; la direzione sinistra in browser (solo test); i fotogrammi fra due righe live consecutive; il residuo di contatti e incroci sulla soglia dei 5 cm (misurato, non corretto).
# Fase M4 — controllo visivo a 0,25×: gambe del replay contro gambe del live (29/12/2026)

Domanda: guardare il replay a 0,25× in qualità alta e vista lontana, con ritagli del primo passo dopo lo split e della girata di ritorno a rete a fine punto, per controllare a occhio che le gambe del replay siano quelle del gioco. Nessuna modifica al codice: questa volta il giudizio è visivo, non solo numerico.

## Come è stato fatto

- Edge headless con GPU (CDP, 1280×720), server Vite locale, `?avvio=1&superficie=terra&qualita=alta&set=1&vista=lontana`; qualità letta in pagina `alta`, camera `lontana`, canvas 1280×720; nessun telefono (tastiera). Il punto buono è il 4° servizio: servizio tenuto 1,5 s, ritorno dell'AI, split step, ArrowRight 0,2 s dopo l'atterraggio per 0,85 s. Atterraggio a t = 11,200 s, tasto giù a 11,454 s, punto perso 0-1, palla morta a t = 12,358 s, giocatore da z 1,60 a 5,23 m. Il punto è durato abbastanza da avere un replay (dalle 2576 alle 3086: 2,125 s di gioco, ~8,5 s reali a 0,25×).
- **Il replay del gioco non usa la vista lontana**: l'inquadratura automatica di quel punto è «Primo piano palla», che tiene la palla e lascia le gambe fuori campo. Per il controllo a occhio ho quindi fatto due cose: (a) avviato il replay vero del punto con l'inquadratura «Dagli spalti» (gradoni), l'unica che inquadra il giocatore intero; (b) allo stesso tempo di gioco del live, fermato lo stato del replay a 0,25× e ridisegnato con la stessa camera lontana del live (stessa posa, stesso zoom, stesso FOV 16,5°), per mettere live e replay nello stesso ritaglio. Il secondo è un ridisegno di verifica, non l'inquadratura del replay in partita.
- **Fotogrammi nitidi**: in qualità alta il TAA lascia scie sulle gambe in movimento; a ogni fotogramma del live il gioco è stato fermato ~0,45 s (pausa del gioco, nessun cambio di posa o camera) per far assestare l'immagine, poi è ripreso dallo stesso istante. I fotogrammi del replay sono fermati allo stesso tempo di gioco del live (il cursore del replay avanza a `speed = 0` durante la cattura). 28 fotogrammi live catturati, 13 istanti confrontati.
- **Velocità del replay**: `replay.speed` 0,25; sulle transizioni in movimento (295) la velocità misurata ha mediana 0,251× (p10–p90 0,226–0,321; la variazione è il rumore dei tempi dei fotogrammi del browser).
- **Confronto numerico di supporto** (sugli stessi 13 istanti): giunti in mondo delle gambe (anca, ginocchio, caviglia, punta) del replay contro il live, scarto massimo 0,0000 m in tutti e 13; proiezione nella camera lontana entro 1 px. Nel ritaglio ×4 la differenza media è 4,57–6,49 livelli su 255, pixel con differenza > 40: 1,4–3,7% (polvere, rumore JPEG, piccoli dettagli di busto e racchetta).

## Cosa si vede (immagini in `docs/screenshots/replay-025/`)

File: 13 coppie `primo-passo-0.06.png` … `primo-passo-0.76.png` (7) e `girata-0.07.png` … `girata-0.45.png` (6), LIVE a sinistra e REPLAY a 0,25× con la stessa camera lontana a destra, ingrandite ×4; 4 tabelle riassuntive (`tabella-primo-passo-1.jpg`, `-2.jpg`, `tabella-girata-1.jpg`, `-2.jpg`); due viste intere (`vista-lontana-intera-primo-passo.jpg` a +0,38 s, `vista-lontana-intera-girata.jpg` a +0,20 s); 3 immagini del replay vero gradoni (`replay-reale-gradoni-primo-passo.jpg`, `replay-reale-gradoni-girata.jpg`, `replay-reale-gradoni-pagina.jpg`).

- **Primo passo dopo lo split** (atterraggio +0,06/+0,19/+0,32/+0,38/+0,50/+0,63/+0,76 s): a +0,06 e +0,19 atterraggio largo, piedi larghi e ginocchia flesse; a +0,32/+0,38 il piede sinistro parte e passa sotto il corpo mentre il destro resta largo; a +0,50 il sinistro appoggia e il destro si alza; a +0,63 i piedi sono vicini; a +0,76 il destro è sollevato dietro e il sinistro piantato avanti, corpo girato a destra. In tutti e 7 i ritagli il replay mostra la stessa posa, gli stessi appoggi e gli stessi spostamenti del live: gambe, ginocchia, piedi e ombre coincidono.
- **Girata di ritorno a rete a fine punto** (+0,07/+0,13/+0,20/+0,32/+0,39/+0,45 s): a +0,07/+0,13/+0,20 la gamba sinistra è ancora distesa indietro e il piede destro piantato, con il corpo già riportato verso la rete (radice 2,13 rad a palla morta, 1,57 rad già a +0,07 s); da +0,32 a +0,45 il piede sinistro passa avanti accanto al destro, che resta piantato. Anche qui live e replay coincidono in tutti e 6 i ritagli.
- **Replay vero, inquadratura Dagli spalti**: il giocatore entra in campo alla fine del primo passo (+0,63, +0,76: piedi vicini, poi destro sollevato dietro e sinistro piantato avanti) e si vede per tutta la girata (+0,07…+0,45: gamba sinistra che prima è indietro e poi passa avanti). Pose uguali a quelle dei ritagli in vista lontana. Immagini un po' sfocate (TAA e camera del replay); il giocatore è piccolo. Nella pagina il banner «REPLAY ×0,25» non si vede perché in partita l'HUD mostra solo il punteggio (regola UI arcade), ma lo stato del gioco conferma replay attivo, inquadratura `gradoni`, velocità 0,25.
- **Differenze fuori dalle gambe**: la polvere dei piedi c'è nel live e manca o è diversa nel replay; in qualche fotogramma (+0,32, +0,50, +0,63) la racchetta o il busto sono leggermente diversi; nella vista intera la rete del fotogramma replay ridisegnato è un po' più scura (TAA non assestato nel ridisegno). Le gambe no: nessuna differenza visibile.

## Cosa non è stato verificato

- Un solo punto e un solo replay; superficie terra, corsa verso destra; niente qualità ultra, altre superfici, altre viste, TV o telefono veri.
- Nessun video: il giudizio a occhio è su 13 fotogrammi fermati, distanziati 0,06–0,10 s; fra un fotogramma e l'altro il movimento non è stato giudicato a occhio (solo dai numeri: giunti uguali e velocità 0,25×).
- Le inquadrature del replay automatico (contatto, contatto2, semivicino, venue, court, spalla) non mostrano le gambe e non sono state giudicate; il ridisegno in vista lontana è una verifica, non una modifica al replay.
- Nessuna modifica al codice; la simulazione non è cambiata, nessun nuovo banco.

Controlli dopo il controllo visivo: `npm test` 328/328 passati, `npm run build` pulito; in questo task cambiano solo questo documento e `docs/screenshots/replay-025/` (nessun file di codice).
# Fase M4 — replay automatico: l'inquadratura «Dietro il giocatore» mostra il giocatore intero nel primo passo e nella girata (29/12/2026)

Domanda: nel replay automatico «Primo piano palla» lascia le gambe fuori campo; almeno una delle inquadrature automatiche deve mostrare il giocatore intero nel primo passo dopo lo split e nella girata di ritorno a rete a fine punto; poi ricontrollo a occhio a 0,25× in qualità alta.

## Modifica

- **`src/render/cameras.ts`**: l'inquadratura di replay `spalla` non segue più la palla (era `x − 2,4; 1,35; z + 1,7`, obiettivo sulla palla: tagliava i piedi e perdeva il giocatore alla girata). Ora è **«Dietro il giocatore»** (etichetta aggiornata): camera 4,30 m dietro e 1,20 m di lato a destra del giocatore, 2,15 m da terra, obiettivo 42°, che guarda il busto del giocatore (non la palla) e si muove con lui in z; testa, piedi e gambe in girata restano in quadro per tutto il replay. Se il giocatore arretra fino al telone la camera si ferma davanti al telone di fondo (come la vista Vicina), sale e scivola di lato; resta dentro i teloni laterali. I limiti sono quelli dei teloni più stretti fra le 4 superfici (run-off di fondo 9,0 m, laterale 6,2 m: `limX = 19,385`, `limZ = 10,185`), quindi `applyReplayCamera` non ha bisogno di sapere la superficie e `src/main.ts` non cambia. I campi visivi delle 7 inquadrature stanno in una mappa `REPLAY_FOV` al posto della catena di ternari. Revisione a occhi freschi (29/12): tolti il parametro `surface` e il ramo in `main.ts`, tenuti solo i due limiti fissi e la spremitura (ritiro, salita, scivolata di lato) per il caso estremo; per il giocatore in campo normale (x > −15,1) la posa è identica a prima.
- Resta una delle 7 inquadrature della rotazione automatica (`REPLAY_SHOTS`: contatto, contatto2, semivicino, venue, court, spalla, gradoni → «spalla» è la 6ª). I replay dei punti in rete usano ancora i primi piani `contatto`/`contatto2` (e consumano comunque la rotazione); nei punti normali «Dietro il giocatore» arriva una volta ogni 7 replay. Il primo replay automatico di una partita resta «Primo piano palla».
- **Test nuovo `tests/replayCamera.test.ts`**: «spalla» è nella rotazione automatica con l'etichetta «Dietro il giocatore». Per tutte e 4 le superfici, su 7 posizioni del giocatore al suolo (atterraggio split, primo passo, corsa, palla morta, girata, lato opposto, fondo campo a x −17) con palla lontana: testa (1,85 m) e piedi in quadro con margine ≥ 10%, giocatore ≥ 38% dell'altezza quadro, gambe a ±0,95 m in quadro, camera dietro il giocatore, davanti al telone di fondo e dentro i teloni laterali di quella superficie. Al punto più profondo (xMin, z −zLimit/0/+zLimit): camera dietro il giocatore e dentro i teloni, testa e piedi in quadro (il passo largo ±0,95 m lì non è richiesto: al limite laterale un piede a 0,95 m dal corpo esce di poco in basso). Inoltre: la camera segue il giocatore in z (oltre 4,5 m per 5 m di spostamento) e non si muove se cambia solo la palla. `u` non è provato perché «spalla» non lo usa.

## Verifica a occhio (Edge headless, CDP, 1280×720, terra, qualità alta)

- URL `?avvio=1&superficie=terra&qualita=alta&set=1&vista=lontana` (vista live lontana); nessun telefono (tastiera). Punto: 2° servizio buono (il 1° è finito let/fuori), servizio tenuto 1,5 s, ritorno AI, split, ArrowRight 0,24 s dopo l'atterraggio per 0,88 s; atterraggio T = 10,550 s, palla morta T = 11,796 s, 0-1, z del giocatore da 1,60 a 6,02 m. Qualità letta in pagina `alta`, canvas 1280×720.
- **Replay automatico**: il punto è finito e il replay è partito da solo dopo la coda (nessuna chiamata `startReplay` del punto da parte dello script); stato letto: inquadratura `spalla` «Dietro il giocatore», velocità 0,25, finestra 2459–2969 (2,125 s di gioco, da T 10,25 a 12,371 s). Velocità misurata: 293 transizioni in movimento, mediana 0,250× (p10–p90 0,219–0,357). La rotazione parte da «Primo piano palla»: per avere «Dietro il giocatore» sul replay automatico di questo punto ho prima fatto avanzare la rotazione con 5 partenze/arresti di prova (contatto, contatto2, semivicino, venue, court), senza giocare; il replay del punto è poi partito da solo. In partita il banner «REPLAY ×0,25 · Dietro il giocatore» è impostato ma nascosto (regola UI arcade: in partita solo punteggio).
- **Fotogrammi**: live e replay fermati ~24 fotogrammi (pausa del gioco, nessun cambio di camera) perché il TAA si assesti; il replay è la camera vera del gioco (nessun ridisegno con un'altra camera). 28 istanti catturati per live e replay (passo 0,05–0,08 s), allo stesso tempo di gioco; il cursore del replay è stato fermato esattamente a quel tempo. In tutti i 28 istanti i giunti delle gambe (anca, ginocchio, caviglia, punta) del replay coincidono con quelli del live: scarto massimo 0,0001 m.
- **Giocatore intero**: in tutti i 28 fotogrammi del replay il giocatore (giunti gambe, testa a 1,95 m, scarpe) sta in quadro con margini minimi: sinistra 489 px, destra 494 px, alto 158 px, basso 170 px (quadro 1280×720). Nei ritagli scelti restano in quadro anche braccia, racchetta e ombra.
- **Immagini** in `docs/screenshots/replay-025/automatico-spalla/`: 16 coppie `coppia-primo-passo-*.jpg` (8: +0,06…+0,88 s dall'atterraggio) e `coppia-girata-*.jpg` (8: +0,02…+0,45 s dalla palla morta), LIVE in vista lontana a sinistra (×4) e replay automatico «Dietro il giocatore» a destra (scalato per la stessa altezza del giocatore); 4 tabelle `tabella-primo-passo-1.jpg`/`-2.jpg` e `tabella-girata-1.jpg`/`-2.jpg`; 2 tavole di fotogrammi interi del replay `replay-intero-primo-passo.jpg` e `replay-intero-girata.jpg` (8 fotogrammi ciascuna); 2 fotogrammi interi a piena risoluzione `replay-primo-passo-intero.jpg` (+0,37 s) e `replay-girata-intero.jpg` (+0,21 s).
- **Cosa si vede**: primo passo: atterraggio largo (+0,06/+0,19), piede sinistro che parte e passa sotto il corpo (+0,31/+0,37), piede sinistro piantato e destro sollevato (+0,50), piedi vicini (+0,63), passo (+0,75), falcata larga con palla in quadro (+0,88). Girata: corpo ancora lanciato a destra (+0,02), gambe spazzate a sinistra (+0,08/+0,14), piede sinistro che passa avanti accanto al destro piantato (+0,21…+0,45). In tutti i fotogrammi il replay mostra il giocatore intero, testa-piedi, e le gambe hanno la stessa posa del live (stessi appoggi, stesse ginocchia, stessi piedi). Differenze fuori dalle gambe: zolle e polvere di terra nel live e assenti nel replay; racchetta/braccia in qualche fotogramma leggermente diverse (+0,06, +0,19, +0,88, +0,02); maglia, pantaloncini e ombra uguali.
- **Cosa non è stato verificato**: un solo punto e un solo replay (terra, corsa a destra); niente qualità ultra, altre superfici, TV o telefono veri; nessun video, solo 16 istanti fermati (fra un istante e l'altro il movimento è verificato solo dai numeri); le altre inquadrature automatiche (contatto, contatto2, semivicino, venue, court, gradoni) non sono cambiate e non sono state rivalutate a occhio; il caso estremo giocatore a xMin contro il telone è coperto dal test numerico ma non guardato in gioco; i replay dei punti in rete usano ancora i primi piani.
- Controlli dopo la revisione: test mirato 2/2, `npm test` 331/331 passati (2 test nuovi), `npm run build` pulito. `src/main.ts` non ha più differenze rispetto a prima del lavoro; in `src/render/cameras.ts` restano solo il caso `spalla`, l'etichetta, `REPLAY_FOV` e commenti accorciati. La verifica a occhio non è stata rifatta: per le posizioni guardate (giocatore in campo, x −12,35) la formula dà la stessa camera di prima (d = 4,3, nessuna spremitura), quindi le immagini restano valide; il caso estremo xMin è verificato solo dal test numerico.

# Fase M5 — parte senza riprese: licenze verificate e controllo delle clip nei repository sorgente (29/12/2026)

Domanda: la fase M5 di `docs/MOVIMENTO-REALE.md` chiede riprese proprie; senza riprese si fa la parte di scrivania: verificare le licenze delle fonti di movimento, controllare se nei repository sorgente ci sono esecuzioni migliori delle 7 clip di colpo già in gioco, preparare il foglio di ripresa. Nessun file di codice toccato.

## Licenze (controllate alle fonti il 29/12/2026)

- **Tennis-MoCap** (https://github.com/jdpulgarin/Tennis-MoCap): **CC BY-SA 3.0** confermata (frase in fondo al README e in `Copyright.md`; nel repository non c'è un file LICENSE). Chiede di citare Pulgarin-Giraldo et al. 2017, già in `assets/CREDITS.md`. Dati: **16 giocatori con file** (17 etichettati in `labels.csv`; di `sgomez` non c'è nessun file), 100 BVH, 6 colpi, 100 Hz (`Frame Time: 0.010000`), nessun giunto di racchetta (come già scritto nei crediti). Alta prestazione: jarua, jduribe, jgacosta, lvargas, sgomez; donne: astrejos, jangel, mrios.
- **MvST** (https://github.com/iasror/DatasetMvST): tennis-analyzer lo elenca come «MIT», ma quel MIT copre solo il codice; i dati scheletrici sono **CC BY-NC 4.0** (uso di ricerca non commerciale). **Non si usa nel gioco.** Aggiornata la tabella §4 di `docs/MOVIMENTO-REALE.md` (con Tennis-MoCap e 100STYLE).
- **100STYLE** (https://ianxmason.github.io/100style): **CC BY 4.0** confermata sulla pagina; BVH scaricabili (link per stile, set intero, Zenodo 8127870). Già nei crediti per camminata e corsetta indietro e laterale (via rcssmonitor-web). La «prima prova per P2» con le corse laterali di 100STYLE al posto di `jogLeft`/`jogRight` è superata: dalla M2 la corsa laterale usa i passi (commit `3b49d40`).
- THETIS (nessuna licenza), Vid2Player3D (solo lettura), Pose2Sim/FreeMoCap (strumenti): invariati.

## Controllo delle clip di colpo (tutti i 100 BVH di Tennis-MoCap)

Stessa catena di `tools/mocap/build_clips.py` (scelta dello swing pulito, ricalcolo della racchetta, 50 fps, millimetri interi) e stesse sonde di `tools/bench/probes.mjs`: coincidono con i numeri di `docs/bench/summary.md` per le 7 clip in gioco. Bacino e torace in °/s, mano e racchetta in km/h, tempi in secondi dall'impatto. È un controllo **numerico**: lo stile non è stato guardato.

| Colpo | Clip in gioco | Ordine e picchi | Alternativa migliore | Ordine e picchi |
|---|---|---|---|---|
| Diritto | `* jgacosta_Derecha` (HP) | chest > pelvis > hand > racket; 202@−0.01, 451@−0.03, 22.0@−0.01, 53.4@+0.05 | `jpcardona_Derecha` (10 swing) | pelvis > chest > hand > racket; 456@−0.05, 734@−0.05, 31.1@+0.01, 66.2@+0.03 |
| Rovescio a una mano | `* astrejos_Reves` | pelvis > chest > hand > racket; 334@−0.05, 406@−0.03, 20.2@−0.01, 53.1@+0.03 | nessuna migliore (resta la migliore) | l'altro a una mano, `jsguevara_Reves_10seg`, ha 3 swing e ordine pelvis > hand > racket > chest |
| Rovescio a due mani | `* jarua_Reves` (HP) | pelvis > hand > chest > racket; 371@−0.09, 727@−0.03, 18.5@−0.05, 73.6@−0.01 | nessuna migliore (resta la migliore) | `jgacosta_Reves`: 417@−0.07, 695@−0.05, 19.6, 56.1@−0.01 (racchetta più lenta) |
| Servizio | `* jgacosta_Servicio` (HP) | pelvis > chest > racket > hand; 249@−0.03, 987@+0.01, 24.4@+0.17, 66.8@+0.07 | `jpmoreno_Servicio` (6 swing) | pelvis > chest > hand > racket; 426@−0.15, 771@−0.15, 40.2@+0.01, 143.0@+0.01 |
| Smash | `* jarua_Remate` (HP) | hand > racket > pelvis > chest; 193@+0.09, 451@+0.17, 20.7@−0.01, 70.8@+0.03 | `jpcardona_Remate` (12 swing) | pelvis > chest > hand > racket; 334@−0.09, 467@+0.01, 26.6@+0.01, 82.3@+0.05 |
| Volée di diritto | `* jarua_VDerecha` (HP) | hand > racket > chest > pelvis; 137@+0.19, 278@+0.13, 17.1@−0.01, 54.6@+0.03 | `jpcardona_VDerecha` (13 swing) | pelvis > chest > hand > racket; 271@−0.07, 404@−0.05, 25.9@−0.03, 67.5@+0.01 |
| Volée di rovescio | `* jarua_VReves` (HP) | chest > hand > racket > pelvis; 114@+0.27, 238@−0.07, 20.0@−0.01, 48.9@+0.03 | `jpcardona_VReves` (10 swing) | pelvis > chest > hand > racket; 258@−0.55, 326@−0.53, 23.9@+0.01, 54.0@+0.01 |

- **Cosa dice il controllo**: `build_clips.py` prende «uno swing tipico» di un file scelto a mano e non confronta i giocatori. Per diritto, servizio, smash, volée di diritto e volée di rovescio ci sono alternative con ordine dei picchi più pulito: in gioco, smash, volée di diritto e volée di rovescio hanno il bacino che parte dopo l'impatto. Il diritto di `jarua_Derecha_18seg` (HP, 7 swing) è un'altra alternativa forte: 377@−0.05, 705@−0.01, 31.9@+0.01, 79.9@+0.07. Per il servizio, `jpmoreno_Servicio` ha la testa di racchetta a 143 km/h contro 66,8: da guardare prima di adottarlo (un picco di 50 fps). **Nessuna clip è entrata nel gioco**: lo stile si giudica guardando (la doc del 24/12 chiede preset distinguibili a occhio) e niente è stato rigenerato; il seguito, se si vuole, è generare le candidate con `build_clips.py`, confrontarle a 0,25× e tenere le migliori o 2–3 preset per colpo.
- **Foglio di ripresa**: nuovo `docs/RIPRESE-M5.md` (attrezzatura, inquadrature, 9 voci, nomi dei file, registro, modello di consenso scritto); §4 di `docs/MOVIMENTO-REALE.md` aggiornata (licenze verificate, MvST da non usare, nota 100STYLE superata, rimando al foglio).
- **Cosa non è stato verificato**: lo stile delle clip candidate (solo numeri, nessuna conversione né visione); il consenso e le riprese con una persona vera; il testo del paper 2017 (paywall; la racchetta non è tracciata secondo il README); le licenze di 3DTennisDS, KIT e del pacchetto mocap di Rohr (fuori da §4, restano da controllare).

# Fase M5 — clip dei colpi: diritto, servizio, smash e le due volée presi da registrazioni Tennis-MoCap migliori (29/12/2026)

Domanda: generare le clip candidate emerse dal controllo dei 100 BVH (diritto `jpcardona_Derecha` o `jarua_Derecha_18seg`, servizio `jpmoreno_Servicio` o `jarua_Servicio`, smash `jpcardona_Remate`, volée `jpcardona_VDerecha` e `jpcardona_VReves`), confrontarle a rallentatore con quelle in gioco e, se sono davvero migliori, metterle nel gioco con test, build e banco rigenerato.

## Confronto a rallentatore (pagina dei movimenti del gioco, `mocap-preview.html`)

- **Come**: le candidate sono state generate con la stessa catena di `tools/mocap/build_clips.py`; poi la pagina dei movimenti del gioco (stesso modello, stesso rig, stessa racchetta) ha mostrato clip in gioco e candidate fianco a fianco, fermate a 9–11 istanti intorno all'impatto (passo 0,10–0,12 s di clip: come a 0,25×, dove ogni passo vale 0,4–0,5 s reali), viste di lato (0°), 3/4 (35°) e quasi di fronte (70°) per l'impatto del diritto. 193 fotogrammi catturati con Edge headless (CDP, 300×380). Immagini in `docs/screenshots/m5-clips/` (riga bianca = clip in gioco, righe verdi = candidate).
- **Diritto** (`diritto-1.jpg`, `diritto-2.jpg`, `diritto-impatto.jpg`): in gioco (`jgacosta_Derecha`) la racchetta resta bassa all'anca per tutta la preparazione e il colpo sembra un colpo di polso; `jpcardona_Derecha` gira le spalle con la racchetta alta dietro la testa, il braccio libero avanti e la base larga all'impatto, con appoggio che avanza; `jarua_Derecha_18seg` ha il braccio teso indietro ma meno giro. **Scelto `jpcardona_Derecha`.**
- **Servizio** (`servizio-1.jpg`, `servizio-2.jpg`, `servizio-lato-1.jpg`, `servizio-lato-2.jpg`): in gioco (`jgacosta_Servicio`) è pulito; `jpmoreno_Servicio` porta la racchetta già sopra la testa prima del lancio, inclina il busto all'impatto e finisce schiacciato in avanti: scartato nonostante i numeri (racchetta 143 km/h contro 66,8); `jarua_Servicio` ha trophy pulito, braccio teso in alto all'impatto e finale naturale come quello in gioco, con catena più pulita. **Scelto `jarua_Servicio`.**
- **Smash** (`smash-1.jpg`, `smash-2.jpg`, `smash-lato-1.jpg`, `smash-lato-2.jpg`): in gioco (`jarua_Remate`) la racchetta sale davanti al viso e non c'è carica; `jpcardona_Remate` carica con il braccio libero che indica la palla, racchetta dietro la testa, impatto ad armata tesa e finale sul lato opposto. **Scelto `jpcardona_Remate`.**
- **Volée di diritto** (`volee-diritto-1.jpg`, `volee-diritto-2.jpg`, `volee-diritto-lato-1.jpg`, `volee-diritto-lato-2.jpg`): in gioco (`jarua_VDerecha`) la racchetta sale davanti al viso con la mano sinistra ancora sulla gola; `jpcardona_VDerecha` punge con il braccio teso ad altezza spalla, braccio libero aperto e passo avanti. **Scelto `jpcardona_VDerecha`.**
- **Volée di rovescio** (`volee-rovescio-1.jpg`, `volee-rovescio-2.jpg`): in gioco (`jarua_VReves`) blocca di petto con le spalle ferme (bacino che gira dopo l'impatto); `jpcardona_VReves` gira le spalle prima, allarga i piedi e colpisce davanti con la racchetta alta. **Scelto `jpcardona_VReves`.**
- **Rovesci**: restano `astrejos_Reves` (una mano) e `jarua_Reves` (due mani).

## Cosa è cambiato

- **`tools/mocap/build_clips.py`**: tabella `STROKES` con le cinque registrazioni nuove.
- **`public/mocap/strokes.json`**: rigenerato con il comando documentato e i tre cloni (Tennis-MoCap, rcssmonitor-web, gltf-universal-animation-library) in cartelle temporanee; `gait.json` rigenerato identico (sha256 `50da54a9…`). Per le 5 clip nuove i dati coincidono con quelli mostrati nel confronto.
- **`src/render/mocapPlayer.ts`**: `aimTip` ora applica la mira piena su una copia del fotogramma e fonde gomito, polso e punta per il peso w. Prima `aimArm` aggiungeva al gomito un richiamo laterale costante non scalato da w: con le clip nuove (braccio quasi teso all'impatto) il gomito faceva uno scatto di 5,7 cm (servizio) e 5,0 cm (volée di rovescio) in un passo da 1/240 s all'apertura/chiusura della finestra di mira — misurato dal test «elbows move smoothly» (limite 5 cm). Dopo la correzione il massimo per passo è: servizio 4,2 cm, diritto 2,7, smash 3,0, volée di diritto 1,8, volée di rovescio 2,1, rovescio a una mano 1,5. A w = 1 la mira è identica a prima.
- **`tests/strokeClips.test.ts`** (nuovo, 2 test): 7 clip, 19 giunti, 50 fps, impatto dentro la clip; ordine dei picchi (stesse sonde di `tools/bench/probes.mjs`) `pelvis > chest > hand > racket` per diritto, rovescio a una mano, servizio, smash e le due volée; `pelvis > hand > chest > racket` per il rovescio a due mani.
- **`assets/CREDITS.md`**: elenco delle registrazioni di `strokes.json` aggiornato.

## Numeri (banco, `docs/bench/summary.md`; 414,3 s)

Picchi delle clip dei colpi, prima → dopo (stessi tempi in secondi dall'impatto):

| Clip | Prima | Dopo |
|---|---|---|
| forehand | 202@−0,01, 451@−0,03, 22,0@−0,01, 53,4@0,05; chest > pelvis > hand > racket | **456@−0,05, 734@−0,05, 31,1@0,01, 66,2@0,03; pelvis > chest > hand > racket** |
| serve | 249@−0,03, 987@0,01, 24,4@0,17, 66,8@0,07; pelvis > chest > racket > hand | **366@−0,03, 960@−0,01, 39,6@0,01, 94,2@0,01; pelvis > chest > hand > racket** |
| smash | 193@0,09, 451@0,17, 20,7@−0,01, 70,8@0,03; hand > racket > pelvis > chest | **334@−0,09, 467@0,01, 26,6@0,01, 82,3@0,05; pelvis > chest > hand > racket** |
| volleyFh | 137@0,19, 278@0,13, 17,1@−0,01, 54,6@0,03; hand > racket > chest > pelvis | **271@−0,07, 404@−0,05, 25,9@−0,03, 67,5@0,01; pelvis > chest > hand > racket** |
| volleyBh | 114@0,27, 238@−0,07, 20,0@−0,01, 48,9@0,03; chest > hand > racket > pelvis | **258@−0,55, 326@−0,53, 23,9@0,01, 54,0@0,01; pelvis > chest > hand > racket** |

(bacino °/s, torace °/s, mano km/h, racchetta km/h; backhand1 e backhand2 invariati.)

- `shots-*.csv`, `matches-points.csv`, `matches-hits.csv`: rigenerati **identici** (la simulazione non cambia); cambiano solo `summary.md` e `summary.json` (picchi e misure delle gambe mostrate).
- Gambe mostrate (misura reale, 60 Hz), prima → dopo — cambiano perché le gambe delle clip dei colpi sono nuove: Telefono slittamento 17,79 → 18,05 cm/m (per appoggio 5,92 → 6,00; massimo 178,7 → 195,3 cm; appoggi 64.116 → 64.252; passi oltre 1 cm 38,3% → 39,0%; piantati in movimento 26,5% → 26,1%), contatti 2.325 → 2.332, incroci 1.413 = 1.413, minimo stinco-stinco 3,4 → 2,6 cm; Tastiera slittamento 29,27 → 29,10 cm/m (per appoggio 6,21 → 6,64; massimo 152,7 → 134,1; appoggi 42.437 → 39.361; passi oltre 1 cm 52,6% → 48,4%; piantati 40,4% → 37,4%), contatti 1.539 → 1.545, incroci 4.467 = 4.467, minimo stinco-stinco 4,6 → 3,4 cm. Nessun peggioramento sostanziale; il residuo dei contatti era già misurato in M4 e non è stato corretto.

## Controlli

- Test mirato `tests/strokeClips.test.ts` 2/2; `npm test` 333/333; `npm run build` (`tsc --noEmit` + Vite) pulito.
- Banco completo rigenerato: `node --experimental-strip-types tools/bench-shots.mjs --out=docs/bench`, 414,3 s, uscita 0.

## Cosa non è stato verificato

- Nessun replay a 0,25× in una partita vera con le clip nuove: il confronto è nella pagina dei movimenti del gioco (modello, rig e racchetta veri; senza mira IK, fusione con la corsa, campo e avversario). In partita il diritto, il servizio, lo smash e le volée nuovi sono coperti dai test (mira, gomiti, presa, slittamento del banco), non guardati a occhio.
- Niente telefono o TV veri, qualità ultra, altre viste.
- Un solo giocatore per clip (`jpcardona` per quattro colpi su cinque): nessuna variante/preset; `jarua_Servicio` ha un solo swing pulito nel file (scelto fra 1).
- Il gomito della mira in partita con l'hero model (retarget + `aimRight`) non è stato guardato: il test del gomito misura il driver mocap prima del rig.

## Verifica M5 in partita a 0,25× (29/12/2026)

- Metodo: bot che gioca una partita vera (tastiera, difficoltà difficile) in Edge headless 360×420 sul server Vite di sviluppo; per ogni colpo `cam.startReplay('spalla')` fermato con il menu aperto, cursore del replay avanzato un passo (1/240 s) per volta leggendo le ossa vere (`Hips`, `RightForeArm`, `LeftForeArm`, `RightHand`); in più le stesse ossa lette dal vivo a ogni frame mostrato (`views.player.legs()` e `snapshot()`).
- Clip guardate in partita: servizio, diritto, rovescio a due mani, slice. 22 fotogrammi ogni 0,04 s da −0,40 a +0,44 s dall'impatto, vista «Dietro il giocatore»: `docs/screenshots/m5-verifica/serve.jpg`, `forehand.jpg`, `backhand.jpg`, `slice.jpg`. A 0,04 s di campionamento il gesto è continuo in tutte e quattro, senza salti di gomito o racchetta nella finestra di mira.
- Smash e volée: lo smash è uscito una volta in partita (61 km/h) ma non è stato catturato nei fotogrammi; la volée il bot non è riuscito a farla. **Non guardate in partita.**
- Gomito nella finestra di mira (driver e rig veri, sei clip, passo 1/240 s): passi massimi 4–8 cm con la racchetta in movimento, 4–6,5 cm al bordo della finestra (sT≈0,233); nessun salto nella finestra. Eccezione: **volleyBh** al primo frame di oscillazione (sT=0, passaggio attesa→colpo) il gomito sinistro salta 23,3 cm in un passo, da sistemare.
- Scatti trovati e corretti:
  - `human.ts blendFrom`: la posizione delle ossa non veniva interpolata (`lerpVectors(s.p, b.position, u)` con lo stesso oggetto come bersaglio): durante ogni dissolvenza le posizioni restavano ferme e saltavano all'ultimo frame. Ora si interpola da una copia del bersaglio.
  - `bodyFrame.ts createLegMixer`: la chiave `'clip'` era usata per due sorgenti diverse (gambe della clip del colpo da fermo e gambe della clip di corsa): il cambio non si dissolveva e il bacino saltava 15–26 cm in un frame quando il giocatore partiva o si fermava durante un colpo. Ora la posa da fermo ha chiave `'stance'`, il mixer segue l'altezza di appoggio di ogni sorgente e la fonde (`legMix.ankle`); stesso nome corretto in `footSlip.ts`.
  - `player.ts` e `human.ts applyMix`: quando la preparazione mocap si nasconde (giocatore che corre) si passava alla posa procedurale senza dissolvenza; ora la posa libera entra in 0,12 s dall'ultimo frame mocap (`freeFade`, peso esterno di `applyMix`).
- Dopo le correzioni, dal vivo: non si rivede il salto del bacino di 19 cm a fine oscillazione; restano due movimenti del sistema procedurale (M2/M3), non delle clip: l'atterraggio dello split step (il bacino scende di 15 cm, fino a ~26 cm sui frame lunghi del browser headless, nel frame d'atterraggio: carico M3, fissato dal test M2 «hips sink on the landing») e, nel follow-through con il corpo che ruota, le gambe a falcata procedurale con il bacino che oscilla ±13 cm su 2–3 frame.
- Controlli: `tests/m2.test.ts` nuovo test sul cambio di sorgente e sull'altezza di appoggio; `npm test` 334/334; `npm run build` pulito.
- Non verificato: smash e volée in partita; nessuna TV o telefono veri, altre viste, qualità ultra; i numeri del replay risentono del frame rate basso del browser headless.

# Fase M5 — servizio rifatto, smash e volée in partita a 0,25×, feedback del colpo (29/12/2026)

Domanda dell'utente: mancavano smash e volée in partita (verificarli a 0,25×); il gomito sinistro nella volée di rovescio saltava di 23 cm; rifare il servizio (palla che rimbalza, lancio con un tasto/clic, barra di precisione, frecce per la mira, tasto del tipo di servizio slice/kick/piatto, delta di atterraggio secondo la precisione); rifare il feedback del tiro caricato (piccola vibrazione dello schermo, piccolo sobbalzo della telecamera, colore poco opaco per la qualità del tiro). Poi M6.

## Cosa è cambiato

- **Gomito della volée di rovescio**: all'avvio dello swing la mira a due mani veniva tolta di colpo passando dalla preparazione `backhand2` alla volée a una mano. Ora `AimTarget.twoHandW` (in `src/render/aim.ts`) sfuma la mira a due mani in 0,12 s (`twoHandFadeT` in `src/render/mocapPlayer.ts`) e la mira emette sempre un bersaglio (anche nullo) così si azzera anche entre due smash di fila. Misurato sul rig vero: gomito sinistro 20,2 cm (prima) → 3,1–3,4 cm; gomito destro 4,7–8,5 cm; due smash di seguito: gomito destro < 8 cm (prima 28 cm).
- **Servizio**: nuova fase `serve` in `src/sim/match.ts` con `src/sim/serve.ts`: attesa (palla che rimbalza nella mano sinistra), lancio con `E`/`Invio`/clic/RB, barra di precisione (`#serve` in `index.html`/`style.css`/`hud.ts`), il tasto (`J` slice, `K` piatto, `Spazio` kick) fa partire lo swing e il momento della pressione dà `q`, le frecce spostano la mira nel riquadro diagonale; atterraggio = mira + errore gaussiano che cresce con (1 − q); secondo servizio più sicuro; lancio lasciato andare = ritorno al rimbalzo senza fallo. Fisica distinta per piatto/slice/kick (velocità, spin laterale e top). Corpo: pose `bounce` e `toss` dalla clip del servizio con il braccio sinistro che segue la palla. IA e telefono usano lo stesso percorso. Vedi `docs/COLPI.md`, sezione «Servizio: rimbalzo, lancio, barra di precisione e tipi».
- **Feedback del colpo (F5)**: `SHOT_FEEDBACK`/`shotFeedbackFor` in `src/ui/hud.ts`; velo `#shot-tint` (opacità 0,10–0,18), vibrazione `#game.shake` (2–7 px) e sobbalzo camera `ShotShake` in `src/render/cameras.ts` (0,3° massimi, decade in ~0,22 s). Colori: perfetto ciano, buono verde, debole ambra, male rosa; Presto/Tardi = male.
- Broadcast: km/h e «Vincente!» c'erano già (`hud.ts`), nessuna modifica.

## Prove automatiche

- `tests/mocapVolley.test.ts` (nuovo, 4 test): gomito sinistro della volée di rovescio < 5 cm, gomito destro < 10 cm, due smash di fila < 8 cm, mani in presa.
- `tests/serve.test.ts` (nuovo, 12 test): tempi e fisica del lancio derivati da `SERVE.toss`; tasti → tipi; mira nel riquadro; palla del rimbalzo e del lancio; servizio umano completo (attesa, `E`, frecce, `Spazio`/`J` al momento dolce, atterraggio vicino alla mira); lancio lasciato; precisione e secondo servizio (errore medio 0,13 m a q=1, 1,83 m a q=0,1, 1,26 m di secondo; 14/20 fuori a q=0,05 mirato profondo e largo); slice che piega verso il riquadro, kick che rimbalza 0,27 m più in alto, piatto il più veloce; IA (attesa `serveDelay`, poi lancio e colpo, tipi a rotazione); telefono (q = 0,75 + 0,25 × potenza); feedback; sobbalzo camera.
- Robot di prova aggiornati al nuovo servizio (`toss` + pressione al momento dolce): `tests/match.test.ts`, `tests/shots.test.ts`, `tests/twoPlayers.test.ts`; in `shots.test.ts` il seme della prova di riavvolgimento passa da 2 a 8 (con il servizio kick nuovo lo scambio del seme 2 non arriva più al riquadro di contatto).
- `npm test` 347/347; `npm run build` (`tsc --noEmit` + Vite) pulito.

## Prova nel browser (Edge headless 1280×720, dev server, eventi tastiera veri)

- **Servizio**: attesa → palla che rimbalza nella mano, anello giallo nel riquadro, suggerimento «E o clic: lancia la pallina · frecce mira», binario nascosto. `E` → lancio, barra con zone e cursore, suggerimento «J slice · K piatto · Spazio kick · frecce mira». Frecce → `aimX` 0,63 `aimY` 0,38, cursore 27,7% (`servizio-3-barra-mira.png`). `Spazio` a 1,071 s dal lancio → kick `q` 0,906, «Perfetto!», velo ciano 0,10, vibrazione; 74 km/h (`servizio-4-colpito-kick.png`). Lancio lasciato → ritorno al rimbalzo, nessun fallo. La barra e il cursore sono come nell'immagine di riferimento: `docs/screenshots/m5-verifica/servizio-1-attesa.png`, `servizio-2-tosso.png`, `servizio-3-barra-mira.png`, `servizio-4-colpito-kick.png`, `servizio-5-volo.png`.
- **Smash in partita a 0,25×**: palla alta in arrivo, `K` tenuto 0,16 s → `swingStroke = smash`, colpita, «Perfetto!», ciano 0,10, 2 px; punto «Vincente!»; replay automatico a 0,25× vista spalla catturato in 21 fotogrammi: preparazione, contatto (racchetta distesa, palla nelle corde), finale, senza scatti (`smash-025-1-preparazione.png`, `smash-025-2-contatto.png`, `smash-025-3-finale.png`).
- **Volée di rovescio in partita a 0,25×**: palla in aria, `Spazio` → `swingStroke = volleyBh`, «Perfetto!» (in una prova «Buono» verde 0,12, 3 px), punto «Vincente!», replay a 0,25× in 21 fotogrammi: preparazione a due mani, passaggio a una mano al contatto, finale; nessun salto di gomito visibile (`volee-rovescio-025-1-preparazione.png`, `volee-rovescio-025-2-contatto.png`, `volee-rovescio-025-3-finale.png`).
- **Feedback del colpo**: colpo ritardato (tocco) → «Presto!», velo rosa `rgb(255,79,121)` 0,18, vibrazione 7 px (`feedback-presto-rosa.png`); volée buona → verde 0,12, 3 px (`feedback-buono-verde.png`); perfetto → ciano 0,10, 2 px (`feedback-perfetto-ciano.png`). La telecamera: sobbalzo coperto dal test di `ShotShake`, non visibile in una foto ferma.
- Nessun errore in console. Prima di queste prove ho usato gli agganci di sviluppo (`window.match`, ecc.) per mettere la palla nella posizione voluta: gli input (tasti, frecce, clic) sono eventi veri.

## Non verificato

- Smash e volée giocati da un bot in una partita intera senza agganci: la situazione di partita è stata preparata a mano (palla in arrivo), poi il colpo, il punto e il replay sono quelli veri del gioco.
- Volée di diritto a 0,25× in partita (coperta dai test), telefono vero, joystick, due giocatori reali, TV vera, qualità ultra.
- Il colore del velo a schermo è stato letto dal DOM (`#shot-tint`, `#game`) e visto in tre foto ferme; la durata dell'animazione (0,5 s / 0,26 s) non è stata misurata a occhio.

# Fase M6 — impatto racchetta (§5.4) e modalità Reale (§5.3) (29/12/2026)

- **`src/sim/impact.ts`** (nuovo): `IMPACT` (eA 0,4 al centro → 0,22 al bordo, bordo^2; presa corde 0,5; inerzia 0,4; velocità testa racchetta 16 m/s a potenza 0,5 × fattore `SHOT_TABLE.speed`; potenza 0,7 + 0,6·potenza; spazzolata 0,25; errore fuori centro 0,8·r²; soglia suono bordo 0,35), `offCentre(qHeight, qLateral)`, `restitution(r)`, `racketHeadSpeed(shot, power)`, `racketImpact({shot, power, qHeight, qLateral, vIn, wIn, normal})` → `{vOut, wOut, speed, eA, offCentre, errMul, sound}`: componente normale `eA·|v_in_n| + (1 + eA)·V_n`, frizione delle corde come `bounce()` sul piano delle corde (punto di contatto −R·n, la palla rotola sulle corde), spazzolata basso-alto che genera topspin; `isRealMode(v)` (`?modalita=reale`, `real`, `1`).
- **Modalità Reale** (`REAL` in `src/config.ts`, `MatchState.real`, `?modalita=reale` in `src/main.ts`, resta al riavvio della partita): servizio piatto 51,9 m/s (187 km/h), slice 46,4 (167 km/h, 215 rad/s laterale), kick 40,6 (146 km/h, 335 rad/s topspin); seconda di servizio 0,95; in partita drive topspin 283 rad/s (≈ 2700 giri/min) e piatto 60 rad/s; velocità del colpo da `racketImpact`; contatto fuori centro → più errore di direzione (`errMul`). L'Arcade resta quello di prima (default).
- **`src/sim/shot.ts`**: `EL_MIN` da 1,5° a −25°: i colpi molto veloci (servizio Reale da 187 km/h, schiacciata) richiedono un angolo di lancio leggermente negativo; prima il risolutore si fermava a 1,5° e il servizio Reale finiva lungo (19,2 m).
- **Prove**: `tests/m6.test.ts` (6 test: eA centro/bordo e offCentre, formula normale con palla ferma e in arrivo, fuori centro più lento con più errore e suono diverso, frizione corde → topspin, selettore e default, servizio Reale 187/167/146 km/h con spin e rimbalzo nel riquadro, drive Reale 90–135 km/h con topspin 283 rad/s e fuori centro più lento, servizio umano Reale completo con E + Spazio). `npm test` 353/353, `npm run build` pulito.
- **Prova nel browser** (Edge headless 1280×720, dev server, `?avvio=1&modalita=reale`, tasti veri): `match.real` vero; `E` → lancio, `Spazio` a 1,069 s → kick q=0,906 «Perfetto!», 145 km/h, spin z −335 rad/s, rimbalzo nel riquadro a (4,12, −2,11), punto in gioco (`docs/screenshots/m6-verifica/reale-servizio.png`). Nessun errore in console.
- **Non verificato**: partita intera in modalità Reale giocata a mano (servizio e drive coperti da test e dalla prova del servizio nel browser); nessuna voce di menu per la modalità Reale (si sceglie con l'indirizzo); suono centro/bordo non collegato all'audio; taratura fine di eA/testa racchetta [P].


# Fase M5 — correzioni su servizio (29/12/2026)

Domanda dell'utente: il rimbalzo prima del servizio non coincide con la mano che lascia cadere la palla; la barra di precisione è troppo invasiva (più piccola e più bella, come quella del gioco di riferimento); con tastiera e joystick la freccia su / la levetta su deve alzare la pallina, poi si colpisce come ora. Il feedback va bene.

- **Mano e palla** (`src/config.ts` `SERVE.toss`: `handFront` 0,36, `handSide` 0,16 (ora verso destra: la clip alza il braccio sinistro davanti e leggermente attraverso il corpo), `bounceApex` 0,93; `src/sim/serve.ts`, `src/sim/match.ts`: la palla parte dove sta la mano della clip; `src/render/mocapPlayer.ts`: nei modi `bounce` e `toss` l'aim non mira la racchetta ma chiede `aim.hold` = punto della palla nel personaggio, con `holdW` 1 e 0 negli ultimi 8 cm prima del rilascio; `src/render/aim.ts`: nuovo `aimHold` in `createAimer` (IK a due ossa sulla mano sinistra, il palmo `hand_L` va sul punto `hold`; cercato a ogni uso perché le mani vengono agganciate dopo il retargeter; `holdW` sfuma dalla posa del clip); `src/render/human.ts`: `modelAim` converte anche `hold` e conserva i campi extra (`twoHandW`, `holdW`)). Prima il braccio della clip restava a ~0,5 m dalla palla e la "discesa" della mano spostava il polso di 3 cm sul rig. Ora: nel rimbalzo il palmo è sulla palla al vertice (4 cm sopra il centro: palla appoggiata sul palmo) e la mano resta su mentre la palla scende (spinta di 4 cm) e risale; nel lancio il palmo accompagna la palla fino a 1,85 m, poi la mano si apre e la palla vola.
- **Barra più piccola e morbida** (`src/style.css`, `index.html`: la fascia colorata è in `#serve-band` per non tagliare il bagliore del cursore; `src/ui/hud.ts`: suggerimento «↑ o cursore su: lancia la pallina · frecce mira»): da 512×27 px a 269×10 px (1280×720), pillola arrotondata (`border-radius: 999px`), una sola fascia continua rosa → ambra → verde → ciano → verde → ambra → rosa (le zone sfumano l'una nell'altra), cursore aghiella bianca di 3 px con bagliore e diamantino in cima; suggerimento a 7,7 px su fondo semi-trasparente. La barra potenza `#power` resta da cabinato.
- **Lancio con freccia su / levetta su** (`src/input/keyboard.ts`: `ArrowUp` e `W` in `TOSS_KEYS` insieme a `E`/`Enter`; `src/input/gamepad.ts`: levetta o croce direzionale in su, solo al primo movimento (bordo di salita; `prevUp`), più RB; una levetta già in su entrando in partita dal menu non lancia; `index.html`/`hud.ts`: suggerimenti aggiornati). Poi si colpisce come prima (J/K/Spazio o bottoni).
- **Prove**: `tests/serveHand.test.ts` (5 test: tastiera ↑/W/E/Enter e ripetizione tasto; joystick levetta/croce su, RB, levetta tenuta dal menu; posizione della palla = mano della clip e braccio che la raggiunge; il driver chiede `hold` su palla nel rimbalzo e nel lancio e lo toglie dopo il rilascio; sul rig vero (GLB) il palmo `hand_L` arriva a <5 cm dalla palla al vertice del rimbalzo e <6 cm per tutto il lancio). Aggiornata la formula di `tests/serve.test.ts` per `handSide` verso destra. `npm test` 358/358, `npm run build` pulito.
- **Prova nel browser** (Edge headless 1280×720, dev server, `?avvio=1&vista=spalla`, tasti veri): al rimbalzo `hand_L` a 4 cm sopra il centro della palla (palla appoggiata sul palmo), a palla bassa la mano resta su a 0,89 m; `ArrowUp` → lancio: palmo sulla palla in tutti i 29 fotogrammi misurati prima del rilascio (scarto 0,000 m); a 0,57 s mano aperta a 7,5 cm dalla palla che sale; `Spazio` → kick q=0,984, 76 km/h, «Perfetto!». Barra: binario 269×10 px, fascia 265×6 px, cursore 3 px, raggio 999 px, suggerimento 7,7 px. Nessun errore in console. Scatti: `docs/screenshots/m5-verifica/correzione-attesa.png`, `correzione-lancio.png`, `correzione-rimbalzo-mano.png`, `correzione-lancio-mano.png`, `correzione-barra.png`.
- **Non verificato**: joystick fisico (coperto dal test con gamepad simulato); mano sinistra con la clip del servizio nella vista di regia TV (vista solo dalla spalla); partita intera.

# Fase M5 — ricontrollo in regia TV e replay a 0,25× (29/12/2026)

Domanda dell'utente: ricontrollare in partita a 0,25× e nella vista di regia TV il servizio (mano sulla palla nel rimbalzo e nel lancio) e il passaggio di mano della volée di rovescio, con schermate.

- **Servizio in regia TV** (`?avvio=1&regia=tv`: telecamera `bassa` durante il servizio, `alta` durante il volo; Edge headless 1280×720, `ArrowUp` e `Spazio` veri): rimbalzo su 66 fotogrammi, palla al vertice 0,93 m con il palmo `hand_L` a 0,922 m e scarto palmo-palla 0,000 m; a palla bassa la mano resta su a 0,89 m. `ArrowUp` → lancio: 30 fotogrammi con la palla in mano, scarto massimo 0,000 m; a 0,56 s mano aperta a 6,5 cm dalla palla. `Spazio` a 1,069 s → kick q=0,958, 76 km/h, «Perfetto!»; poi la regia passa ad `alta` per il volo. Scatti in `docs/screenshots/m5-verifica-tv/`: `regia-tv-servizio-rimbalzo.png`, `regia-tv-servizio-rimbalzo-dettaglio.png`, `regia-tv-servizio-lancio.png`, `regia-tv-servizio-lancio-dettaglio.png`, `regia-tv-servizio-volo.png`.
- **Volée di rovescio in regia TV** (`spalla` in partita; palla in arrivo sul lato rovescio, `Spazio` vero tenuto 0,22 s): `swingStroke = volleyBh`, 119 km/h, «Perfetto!»; il colpo di prova è finito fuori («Fuori!») e il gioco ha avviato il replay automatico a 0,25× (`contatto`), passato subito alla telecamera `spalla` nello stesso replay. Il replay è stato fermato e avanzato a passi di 1/240 s dal punto di inizio dello swing (k = 0, 7, 14, 21, 29) per gli scatti (`replay-025-volee-00.png`, `-07.png`, `-14.png`, `-21.png`, `-29.png`, ognuno con `-dettaglio.png`). Passaggio a una mano: k=0 mano sinistra ancora vicina al manico; k=7 la sinistra è aperta e staccata; k=14 racchetta indietro a sinistra, la sinistra accompagna; k=21–29 la sinistra aperta resta di equilibrio mentre la racchetta va al contatto. Gomito sinistro (`LeftForeArm`): spostamento massimo 2,5 cm per passo di simulazione attorno all'inizio dello swing (nessun salto). Bordo del replay: «REPLAY ×0,25 · Dietro il giocatore». Altri scatti: `regia-tv-volee-spalla.png`, `replay-025-contatto-auto.png`. Nessun errore in console.
- **Non verificato**: il colpo di prova della volée è stato preparato con gli agganci di sviluppo (palla in arrivo sul lato rovescio) e con la mira laterale è finito fuori: non è una prova di punto vincente; joystick e telefono veri; partita intera.

# Fase M6 — verifica con partita intera in modalità Reale (29/12/2026)

Domanda dell'utente: verificare M6 con una partita intera in modalità Reale (servizio e drive con i tasti veri), controllando velocità, spin, messaggi e punto; dire cosa non torna. Nessuna correzione fatta.

Metodo: Edge headless, `?avvio=1&modalita=reale`; un automa invia solo tasti veri (CDP `Input.dispatchKeyEvent`: ↑, Spazio, K, A/D/S/W, rilasci reali per la carica) e legge stato e HUD. Partita A (formato normale, 2 set): fermata dal limite di 40 minuti del mio script a 1-0 (primo set 7-6 al tie-break) e 5-6 nel secondo; 282 servizi tentati dall'IA, 219 «Nastro! Si rigioca» su 365 chiamate. Partita B (`&set=1`, un set): finita 7-6(4), «Hai vinto!», in 26 minuti di orologio, di cui 7,5 di attesa per un lancio non ripetuto dall'automa (Spazio arrivato a 1,35 s, oltre la finestra: il gioco lascia cadere il lancio e aspetta il successivo, come deve). Dati sotto: partita B (112 drive) più la A (172 drive) per i casi rari.

- **Servizio umano** (kick, Spazio; 45 servizi): 142–180 km/h (media 145), precisione q 0,75–0,964, spin z −335 rad/s (≈3200 giri/min), spin laterale ±60 rad/s; 34 in gioco, 1 ace, 10 «Nastro! Si rigioca» (22%). Nessun fallo: il secondo servizio (K piatto) non è mai stato usato.
- **Drive umani** (topspin, Spazio tenuto e rilasciato; 112 + 172): 77–136 km/h (media 96,5), spin z −283 rad/s (≈2700 giri/min) in tutti; HUD km/h uguale a `lastSpeedKmh` in tutti; per potenza: 0,1–0,2 → 82–98, 0,2–0,3 → 83–103, 0,3–0,5 → 91–111, 0,5–0,7 → 92–122, 0,7–1 → 136 (un colpo). 60% dei contatti classificati volée (volleyBh 35, volleyFh 32, forehand 22, backhand2 19, recover 4): la palla veloce è colta in aria nel riquadro prima del rimbalzo. Lo spin non è mostrato nell'HUD (solo km/h).
- **Cosa non torna**:
  1. **Nastro (let) a raffica**: 101 «Nastro! Si rigioca» nella partita B; su 190 servizi (45 umani, 145 IA) 100 hanno toccato il nastro: IA 90 su 145 (62%: piatto 30/45, slice 34/48, kick 26/52), umano 10/45. Prova offline con lo stesso risolutore (bersaglio 2,6–5,6 m, q 0,9): in Reale la palla passa a 0,04–0,11 m sopra il centro del nastro (piatto 184 km/h: 0,04–0,07; slice 165: 0,06–0,11; kick 145: 0,06–0,10), in Arcade a 0,32–0,75 m con lo stesso bersaglio a 4,1 m (0,06–1,31 in tutto). Il risolutore sceglie l'arco più basso: in Reale la velocità è troppo alta per il bersaglio corto e il margine sul nastro si annulla (palla 6,7 cm + nastro ≈ 5,5 cm).
  2. **Servizi oltre la velocità dichiarata** (187/167/146 km/h): IA piatto fino a 259 km/h (22 servizi sopra 190 nella partita A, 5 nella B; 187×1,12 ≈ 209, ×1,254 ≈ 234, ×1,405 ≈ 263); umano kick fino a 180 (146×1,254 ≈ 183). Causa: `launch()` in `src/sim/matchShots.ts` riprova con velocità ×1,12 fino a tre volte quando il risolutore non trova la traiettoria.
  3. **Drive sotto i 90 km/h a potenza bassa**: 77–89 km/h con potenza 0,02–0,25; con potenza normale 91–122 km/h, massimo 136 (riferimento 90–135).
  4. **Feedback quasi sempre «Perfetto!»**: 141 «Perfetto!» e 15 «Buono» registrati su 157 colpi umani, anche a potenza 0,02 e su volée: la qualità dipende da tempo, altezza e lateralità, non dalla potenza.
- **Punto e messaggi**: «Hai vinto!» con set 7-6(4); in un set singolo «Set!» non si vede (stesso fotogramma di «Hai vinto!»); «Rete!» e «Doppio fallo» (umano) mai comparsi; 3 doppi falli dell'IA, 18 «Ace avversario», 1 «Ace!»; replay automatici a 0,25× chiusi da un tasto vero; nessun errore in console, nessun blocco del gioco.
- **Non verificato**: servizio slice (J) e piatto (K) umani, secondo servizio umano (nessun fallo), rovescio a una mano, modalità Reale nel menu (si sceglie solo dall'indirizzo), joystick e telefono.

# Fase M6 — correzione del servizio in modalità Reale (29/12/2026)

Domanda dell'utente: in modalità Reale la palla tocca il nastro troppo spesso e la velocità supera il dichiarato quando `launch()` riprova ×1,12.

- **Causa**: il risolutore (`src/sim/shot.ts`) sceglie l'arco più basso che arriva al bersaglio. Col contatto a 2,3 m e i bersagli corti (2,6–5,6 m) la palla attraversa il piano della rete a 4–11 cm sopra il centro del nastro (tocco a 6,1 cm = raggio palla 3,35 + raggio nastro 2,75); a 187 km/h piatto l'aria massima in scatola è 2–5 cm, e solo servendo verso la riga di fondo. In più `launch()` (`src/sim/matchShots.ts`) riprova a velocità ×1,12 fino a tre volte quando il risolutore non trova la traiettoria (fino a ×1,405): da qui i 259 km/h dell'IA.
- **Risolutore con margine sulla rete** (`src/sim/shot.ts`): `sampleFlight` misura l'aria tra la superficie della palla e il nastro quando la palla attraversa il piano della rete (interpolata a x = 0; negativa se tocca il nastro); `predictBounce` resta com'era (in scambio un cord non ferma il colpo); nuovo `netAir` per test e misure. `ShotRequest.minClear` (m di aria minima): sotto quel margine l'arco è bloccato, quindi la bisettrice si ferma sul primo arco pulito: la palla cade sul bersaglio o, se il bersaglio è più corto, sul punto più corto che passa pulito. Con `minClear` ogni volo di prova è già mirato al bersaglio in z (`aimed`: spire di correzione dell'azimut, tiene il tentativo più vicino quando il rimbalzo salta da un campione DT all'altro), quindi l'aria controllata è quella del lancio vero. Senza `minClear` (scambi, Arcade) la ricerca dell'elevazione resta sulla direzione diritta e l'azimut si corregge una volta alla fine: risultati identici a prima (0 differenze su 200 tiri di prova) e stesso costo (2,7 ms medi per tiro di scambio; servizio Reale 8 ms, uno per punto).
- **Reale** (`src/config.ts` `REAL`): `box` profondo (profondità 5,95 ± 0,35 m, 5,3–6,3; stessi lati del box di servizio) e `serveClear` 0,015 m (1,5 cm d'aria). `launch()` (`src/sim/matchShots.ts`) accetta `minClear`: il servizio Reale lo passa (`REAL.serveClear`) e con `minClear` la ×1,12 non riprova (la velocità resta quella dichiarata o meno; per scambi e Arcade la ×1,12 è invariata). `serveAimTarget` accetta il box e `serveAimPoint(..., real)`: il cerchio giallo in Reale mira al box profondo (`src/main.ts` passa `match.real`); l'IA in Reale serve a 5,3–6,3 m (secondo servizio 0,4 m più corto) (`src/sim/match.ts`). Un bersaglio oltre la riga resta un fallo lungo alla sua velocità.

- **Revisione a occhi freschi (29/12/2026)**: via il passo di sollevamento (0,002° × 200) che alzava l'arco dopo la correzione di azimut, con la deriva che portava (z fino a 0,34 m dal bersaglio, profondità fino a 0,5 m): ora il margine si controlla da subito sul volo mirato. Via `launchRealServe`, `BOUNCE_STEP` (0,24 m), `REAL.serveMaxLand` e `REAL.serveSlow` con il ciclo di abbassamento della velocità: in 3.600 servizi Reali non si è mai attivato (0 casi), e un arco pulito che cade oltre la riga è un normale fallo lungo, non un caso da correggere.
- **Misure offline** (risolutore vero, griglia di 8.748 servizi Reali: 3 tipi × 150 semi × 8 mire, q 1 e 0,85 più q 0,6 e 0,3 su un seme su quattro): 0 cord, 0 servizi sopra la velocità nominale, aria minima 0,015 m. Sui 3.600 servizi di q 1/0,85: 3.114 in scatola con bersaglio in scatola, 410 falli lunghi col bersaglio già oltre la riga (mira profonda o errore di precisione), 33 fuori con bersaglio a ≤ 9 cm dalla riga (mira alla riga), 6 fuori di lato; l'arco pulito più corto cade a 6,07–6,23 m (piatto), 5,40–5,65 (slice), 4,11–4,17 (kick). Solver diretto (324 casi: bersaglio a 3, 5,3 o 6,3 m, lati 0,5–3,6 m, spin laterale 0/metà/pieno, due lati del campo): bersaglio a 6,3 → atterraggio 6,37–6,44 m e z entro 0,045 m dal bersaglio; bersaglio a 5,3 o 3 → arco pulito più corto del tipo. A q = 1: piatto 186 km/h, slice 167, kick 146 (velocità orizzontale arrotondata; palla piena 187/167/146 dichiarati). Servizi IA Reale (602–614 primi e 66–160 secondi per difficoltà): 0 cord, aria minima 0,015 m, km/h massimi 185/186/186 (primo) e 174/177/177 (secondo); falli primo/secondo: facile 26,1%/8,8%, normale 18,7%/3,5%, difficile 11,0%/3,0%.
- **Test**: `tests/m6serve.test.ts` (7 test: q = 1 su 24 semi e 8 mire per tipo: aria ≥ 0,015 m, nessun cord, velocità ≤ dichiarata, in scatola; velocità piena di §5.3 a mira centrale; mira corta che non accelera e resta in scatola; q 1…0,3 senza cord; servizio IA nel ciclo vero della partita; cerchio della mira Reale e box Arcade intatto; solver diretto: mira a 6,3 m → atterraggio 6,25–6,55 m e z entro 0,1 m dal bersaglio, mira corta → arco pulito più corto del tipo, in scatola, aria ≥ 0,015 m). `npm test` 365/365, `npm run build` pulito.
- **Prova in partita (280fd20)** (Edge headless 1280×720, dev server, `?avvio=1&modalita=reale&set=1`, tasti veri: E lancio, K/J/Spazio servizio, Spazio risposta tenuto e rilasciato, A/D movimento; IA normale): set singolo finito 7-5 in 9 min 53 s. 83 servizi (umano 35: piatto 10, slice 10, kick 15, di cui 5 secondi servizi dopo fallo di primo su 25 primi; IA 48: piatto 10, slice 9, kick 29): 0 «Nastro! Si rigioca», 0 servizi sopra il dichiarato; km/h massimi umano 183/166/143, IA 186/166/145 (dichiarati 187/167/146). Prima della correzione, nella verifica del 29/12: 101 «Nastro! Si rigioca» in un set, 100 palle su 190 servizi che toccavano il nastro, IA piatto fino a 259 km/h.
- **Prova in partita dopo la revisione (35bf95f)** (stesso metodo: Edge headless 1280×720, dev server, `?avvio=1&modalita=reale&set=1`, tasti veri E/K/J/Spazio/A/D; IA normale; 11 min 19 s di gioco): set singolo finito 6-7 (games 6-6 e tiebreak 21-23, punti totali 43-43; messaggio finale «Partita persa»; «Set avversario» non si vede perché arriva nello stesso fotogramma di «Partita persa», come «Set!» con «Hai vinto!»). 112 servizi: umani 48 (piatto 16, slice 16, kick 16, tutti primi servizi, 0 falli, precisione q 0,93–0,99), IA 64 (primi 51: piatto 19, slice 17, kick 15; secondi 13 dopo 13 «Fallo!» di primo servizio: piatto 1, slice 6, kick 6). 0 cord, 0 «Nastro! Si rigioca», 0 servizi sopra il dichiarato: km/h massimi umani 186/167/146, IA primi 185/165/146, IA secondi 170/156/138 (dichiarati 187/167/146; secondi ×0,95). 98 replay chiusi con tasti veri; 0 errori in console. Messaggi visti: «Perfetto!» 129, «Ace!» 19, «Vincente!» 19, «Punto tuo» 5, «Game!» 6, «Ace avversario» 33, «Punto avversario» 9, «Game avversario» 6, «Fallo!» 13, «Doppio fallo avversario» 1, «Presto!» 1, «Buono» 1, «Partita persa» 1; nessun «Rete!», «Fuori!» o «Doppio fallo» umano.
- **Prova in partita: servizi umani a bassa precisione e secondi servizi** (stesso metodo, 2 partite di seguito nella stessa scheda: alla fine un Invio vero su «Rigioca»; 17 min 6 s): partita 1 vinta («Hai vinto!»), partita 2 persa («Ha vinto AVVERSARIO»). 182 servizi: umani 101 (primi 77: piatto 28, slice 28, kick 21, di cui 42 a bassa precisione q 0,00–0,42 — 7 per tipo presto e 7 tardi, contatto con palla alta o bassa —, 14 a q 0,57–0,67 e 21 a q 0,96–0,99; secondi 24: piatto 9, slice 6, kick 9, q 0,047–0,651, km/h massimi 171/153/134); IA 81 (primi 66, secondi 15; km/h massimi 184/166/146 e 173/155/136). Dei 42 primi servizi umani a bassa precisione 24 sono falli (57%) e 18 in; 24 secondi servizi umani (7 doppi falli); IA 15 falli e 1 doppio fallo. 0 cord, 0 «Nastro! Si rigioca», 0 servizi sopra il limite del proprio q (dichiarato × (0,9 + 0,1 q) × 0,95 sul secondo). 142 replay chiusi con tasti veri; 0 errori in console. Messaggi visti: «Fallo!» 39, «Doppio fallo» 7, «Doppio fallo avversario» 1, «Ace!» 21, «Ace avversario» 44, «Vincente!» 21, «Punto tuo» 12, «Punto avversario» 11, «Game!» 12, «Game avversario» 12, «Hai vinto!» 1, «Partita persa» 1, «Perfetto!» 83, «Buono» 26, «Debole» 54, «Tardi!» 1; nessun «Nastro! Si rigioca», «Rete!», «Fuori!», «Presto!», «Set!» o «Set avversario» (il messaggio del set arriva nello stesso fotogramma di quello finale). I conti tornano: 55 punti umani + 62 IA = 117 messaggi di punto + 24 di game + 2 finali = 143 punti (77 + 66 primi servizi).
- **Non verificato**: scambi in Reale (invariati), joystick e telefono, modalità Reale nel menu (si sceglie solo dall'indirizzo).

# Fase M6 — modalità Reale nel menu TV (29/12/2026)

Richiesta: aggiungere la modalità Reale al menu TV all'avvio, così si sceglie senza scrivere l'indirizzo; deve restare anche a fine partita con «Rigioca». Chiude il limite «modalità Reale nel menu» delle due sezioni M6 precedenti.

- **Menu** (`src/ui/menu.ts`): `MenuChoices` ha `real` (true = Reale, false = Arcade); riga «Modalità» (Arcade · Reale) subito dopo «Difficoltà», attiva anche a 2 giocatori; ← e → la cambiano. `choicesFromQuery` legge `?modalita=reale|real|1` (stessa regola `isRealMode`), `menuUrl` scrive `modalita=reale` solo in Reale e toglie il parametro in Arcade. `menuView.ts` non cambia (righe generiche).
- **Partita** (`src/main.ts`): `realMode` parte da `startChoices.real`; `currentChoices()` include `real`; `resetMatch(c)` imposta `realMode = c.real` (e `match.real = realMode` come prima). Così «Inizia a giocare», «Rigioca» e «Cambia impostazioni» portano la modalità scelta e il ricaricamento per cambio campo la conserva in `menuUrl`.
- **Test** (`tests/menu.test.ts` aggiornato: riga «Modalità» Arcade/Reale, cambio con ← e →, `?modalita=` e alias, `menuUrl` che scrive/toglie il parametro e giro completo, avvio con Reale scelto, «Rigioca» che tiene Reale). `npm test` 365/365, `npm run build` pulito.
- **Prova in partita** (Edge headless 1280×720, `https://127.0.0.1:5212/?set=1` senza `modalita`, tasti veri via CDP: nel menu frecce e Invio, in campo E/K/J/Spazio/A/D; 0 errori di pagina):
  - menu all'avvio con 7 righe (Giocatori, Difficoltà, Modalità=Arcade, Superficie, Qualità, Personaggio, Inizia a giocare); giù ×2 fino a «Modalità», → : «Reale»; giù ×4 fino a «Inizia a giocare», Invio: menu chiuso, `match.real` vero, fase servizio.
  - partita 1 in Reale giocata fino alla fine: «Ha vinto AVVERSARIO», 89 servizi (umano 44: piatto 15 max 186 km/h, slice 15 max 167, kick 14 max 146, q 0,78–0,99, 0 oltre la velocità dichiarata; IA 45: primi 39 max 185/167/146, secondi 6 max 169/152/138), 0 cord, replay chiusi 89 volte; messaggi visti: Perfetto! 99, Ace! 21, Ace avversario 25, Game! 7, Game avversario 6, Fallo! 6, Punto tuo 7, Punto avversario 13, Vincente! 9, Buono 1, Partita persa 1 (nessun doppio fallo, nessun nastro).
  - fine partita: menu con «Ha vinto AVVERSARIO» e «Rigioca» selezionata; Invio su «Rigioca»: nuova partita senza ricaricare, `match.real` ancora vero; primi servizi umani in Reale: piatto 186, slice 167, kick 146, piatto 186, slice 166 km/h (q 0,96–0,99), IA piatto 181 km/h; HUD 1-0.
- **Non verificato**: telefono e joystick veri nel menu; clic del mouse sulla riga «Modalità»; 2 giocatori in Reale in partita; «Cambia impostazioni» in Reale in partita (stesso modello di «Rigioca», coperto dai test unitari); servizi umani a bassa precisione in Reale (in questa prova q 0,78–0,99).
# Fase M7 — migliaia di colpi, IA contro IA, scambio di collaudo (29/12/2026)

Richiesta: fase M7 di `docs/MOVIMENTO-REALE.md` («sempre | migliaia di colpi, IA contro IA, prova con persone vere | scambio di collaudo pulito»). Fatto in questo turno: prova di durata automatica IA contro IA con migliaia di colpi, correzione di un difetto del banco, scambio di collaudo riproducibile in due punti scriptati («scambio» e «passante»; simulazione, test, browser a 0,25×). La prova con persone vere non si può fare da qui: lista in fondo.

- **Difetto del banco trovato e corretto** (`tools/bench/matches.mjs`). Il bot tastiera del banco non serviva più dal nuovo servizio di M5 (`df50413`, 16:48): teneva il tasto del servizio senza lanciare la palla, il servizio restava fermo e la partita non partiva (0 punti in 1800 s simulati). I numeri di `docs/bench/summary.json` committati alle 13:34 (tastiera 60/60, 3175 punti) erano di prima del refactor. Ora il bot lancia la palla e colpisce nella fase del lancio. Banco rigenerato in 221 s: Telefono 60/60, 2493 punti (68,4% vinti, palle avversarie raggiunte 75,9%; prima 2268, 71,6%, 77,8%); Tastiera 60/60, 3133 punti (40,0% vinti, raggiunte 50,3%; prima 3175, 39,0%, 50,9%). 0 controlli falliti in entrambe le modalità (numeri non finiti, palla fuori dai limiti, punti oltre 2 minuti, servizi fermi, motivi ignoti).
- **Banco esteso** (`tools/bench-shots.mjs`, `tools/bench/matches.mjs`, `tools/bench/shots.mjs`, `tools/bench/report.mjs`): `--real=1` e `--difficulty=`; le modalità Reale si chiamano `phone-real` e `keyboard-real` («Telefono Reale», «Tastiera Reale» nel riepilogo). Ogni modalità riporta i controlli M7.
- **Prova di durata IA contro IA** (`tools/soak.mjs`, `tools/bench/soak.mjs`; numeri in `docs/bench/soak.md` e `soak.json`): 144 partite (Telefono, Tastiera, Telefono Reale, Tastiera Reale × easy/normal/hard × cemento/terra/erba/indoor × 3 semi), 6582 punti, **20673 colpi** (servizi compresi), 841 minuti di partita simulati, 96,6 s di calcolo. Controlli a ogni passo di simulazione: 0 numeri non finiti; 0 palle fuori dai limiti mentre il punto è in gioco (|x| > 45 m, |z| > 25 m, y > 25 m, y < −1 m); 0 punti oltre 2 minuti di palla viva; 0 servizi che non partono entro 20 s; 0 motivi di fine punto sconosciuti; 0 partite non finite. Punto più lungo 50,9 s; attesa del servizio più lunga 2,83 s; |x| massimo 21,35 m, |z| massimo 9,52 m, altezza massima 23,18 m; partita più lunga 18,2 minuti. Punti per cella (easy/normal/hard): Telefono 351/458/722, Tastiera 658/632/434, Telefono Reale 344/651/626, Tastiera Reale 578/632/496. Punti vinti dal bot: 64,7% Telefono, 42,6% Tastiera, 56,6% Telefono Reale, 47,2% Tastiera Reale. Con `--matches=N --modes=... --difficulties=... --surfaces=...` si ripete una parte; uscita 1 se un controllo fallisce.
- **Banco colpi in Reale** (prova a parte, `node --experimental-strip-types tools/bench-shots.mjs --shots=10000 --matches=0 --real=1 --out=<cartella temporanea>`, 118,4 s; file non committati): 40 000 colpi (10 000 per superficie). Dentro: 94,1% hard, 94,0% clay, 94,3% grass, 94,1% indoor. Hard, velocità di uscita p50: top 75,4 km/h (2702 giri/min), slice 65,8, piatto 86,9, pallonetto 28,8, smorzata 39,6.
- **Scambio di collaudo** (`src/sim/checkRally.ts`, `tools/check-rally.mjs`, `tests/m7.test.ts`, indirizzo di sviluppo `?collaudo=1` per «scambio» e `?collaudo=passante` per «passante» in `src/main.ts`): il giocatore vicino è guidato da uno script puro (movimento autopilota, colpi al momento dolce, servizio kick) contro la vera IA; seme 7, cemento, difficoltà normal, Arcade. Due punti scriptati, ognuno in una partita nuova:
  - **«scambio»** (11 colpi, 0 falli o let, punto all'umano «winner» a t = 14,20 s): il punto lungo con fondo, pallonetti, smorzata al volo, sprint e volée vincente.
  - **«passante»** (7 colpi, 0 falli o let, punto all'umano «winner» a t = 10,54 s): stessa apertura (servizio, ritorno dell'IA, pallonetto con l'IA in ritirata, top da fondo), poi l'IA sale a rete e l'umano, fermo sulla riga di fondo, la passa con un top a 106 km/h.
  Lo script è deterministico: due esecuzioni danno la stessa traccia; `tools/check-rally.mjs` stampa colpi e «beat» di tutti e due i punti ed esce con 1 se ne manca uno.

Punto «scambio»:

| t (s) | chi | colpo | km/h | q | rimbalzi prima | dove | palla (x; y; z) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 2,08 | umano | servizio (kick) | 74 | 0,90 | 0 | x −12,3, fermo | (−12,1; 2,30; 1,6) |
| 3,38 | IA | top in aria | 91 | 0,78 | 1 (rimbalzo del servizio) | x 9,3, in campo | (8,2; 1,30; −2,7) |
| 4,39 | umano | pallonetto | 36 | 0,64 | 1 | x −12,3, v 2,6 m/s | (−11,3; 0,50; 3,5) |
| 7,03 | IA | top al volo | 87 | 0,58 | 0 | x 10,2, in ritirata (+5,7 m) | (9,7; 2,34; 0,4) |
| 8,13 | umano | top da fondo | 106 | 0,79 | 1 | x −12,3, fermo | (−11,4; 0,72; −0,1) |
| 8,69 | IA | top al volo | 88 | 0,57 | 0 | x 4,0, in avanti (−6,2 m) | (3,0; 1,58; −0,2) |
| 9,41 | umano | pallonetto | 39 | 0,80 | 1 | x −12,3, fermo | (−11,3; 0,74; 1,2) |
| 11,70 | IA | top al volo | 87 | 0,58 | 0 | x 9,7, in ritirata (+7,4 m) | (9,1; 2,33; −0,1) |
| 12,49 | umano | smorzata al volo in corsa | 42 | 0,74 | 0 | x −8,0, v 7,0 m/s | (−7,1; 1,29; −0,2) |
| 13,47 | IA | top basso (affondo) | 84 | 0,50 | 1 | x 3,8, in avanti (−5,9 m); palla a 0,33 m | (2,7; 0,33; 1,6) |
| 13,62 | umano | volée vincente | 111 | 0,93 | 0 | x −1,5, v 2,7 m/s | (−0,5; 1,11; 0,0) |

Punto «passante» (stesso seme 7, partita nuova): i primi 6 colpi sono gli stessi di «scambio»; al 7º l'umano, fermo sulla riga di fondo, colpisce il passante.

| t (s) | chi | colpo | km/h | q | rimbalzi prima | dove | palla (x; y; z) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 2,08 | umano | servizio (kick) | 74 | 0,90 | 0 | x −12,3, fermo | (−12,1; 2,30; 1,6) |
| 3,38 | IA | top in aria | 91 | 0,78 | 1 | x 9,3, in campo | (8,2; 1,30; −2,7) |
| 4,39 | umano | pallonetto | 36 | 0,64 | 1 | x −12,3, v 2,6 m/s; IA a x 4,5 | (−11,3; 0,50; 3,5) |
| 7,03 | IA | top al volo | 87 | 0,58 | 0 | x 10,2, in ritirata (+5,7 m) | (9,7; 2,34; 0,4) |
| 8,13 | umano | top da fondo | 106 | 0,79 | 1 | x −12,3, fermo; IA a x 6,1 | (−11,4; 0,72; −0,1) |
| 8,69 | IA | top al volo | 88 | 0,57 | 0 | x 4,0, in avanti | (3,0; 1,58; −0,2) |
| 9,41 | umano | top passante | 106 | 0,80 | 1 | x −12,3, fermo (0,0 m/s); IA a 2,28 m dalla rete | (−11,3; 0,74; 1,2) |

Punto all'umano («winner») a t = 10,54 s: la palla passa l'IA (in avvicinamento, a 2,28 m dalla rete) e muore sul fondo; l'IA non la tocca. Velocità massima dell'umano 5,75 m/s.

- **Beat della Priorità** (verificati dal test sulla traccia):
  - scambio da fondo: sì — top dell'IA da x 9,3 e 10,2, top dell'umano da x −12,35 (106 km/h, piedi fermi).
  - pallonetto da rincorrere all'indietro: sì, due volte — l'IA corre indietro di 5,7 m (4,5 → 10,2) e di 7,4 m (2,3 → 9,7) e colpisce in aria a 2,3 m.
  - smorzata / volée smorzata: sì, come smorzata al volo in corsa — l'umano parte da fondo (x −12,3) e colpisce la palla prima del rimbalzo, a 1,29 m di altezza, correndo a 7,0 m/s (x −8,0); l'IA la prende bassa (0,33 m) a 1 s dal colpo. Non è una smorzata da fermo dal fondo.
  - sprint e affondo: sì — l'IA corre in avanti di 5,9 m (9,7 → 3,8) in 1,8 s e colpisce a 0,33 m da terra.
  - corsa dell'umano verso il netto: sì — da x −12,3 a −7,1 in corsa (7,0 m/s, massima 8,5 m/s) e poi fino a −1,5: 10,9 m in totale.
  - ultima corsa e vincente: sì — volée a 111 km/h (q 0,93) in corsa (2,7 m/s) che vince il punto.
  - passante con i piedi piantati: sì, nel punto «passante» — l'umano è sulla riga di fondo (x −12,35) e fermo (0,0 m/s al colpo); top a 106 km/h (q 0,80) dopo il rimbalzo, l'IA è a 2,28 m dalla rete in avvicinamento, la palla la passa e vince il punto. Nel punto «scambio» il passante non c'è: il colpo finale è una volée dal netto.
- **Test**: `npm test` 368/368 (3 nuovi in `tests/m7.test.ts`, uno per il passante), `npm run build` pulito, `node --experimental-strip-types tools/check-rally.mjs` «ESITO: scambio di collaudo pulito».
- **Prova nel browser a 0,25×** (Edge headless 1280×720, `https://127.0.0.1:5212/?collaudo=1`; `performance.now` moltiplicato per 0,25 prima del caricamento, così anche l'orologio del gioco va a un quarto; stato letto da `window.match` ogni ~60 ms; 12 foto guardate): il gioco parte da solo senza menu, Arcade, difficoltà normal, `match.real` falso; gli stessi 11 colpi, stessi tipi e stesse velocità della simulazione (74, 91, 36, 87, 106, 88, 39, 87, 42, 84, 111 km/h), tempi entro 0,02 s (2,08; 3,38; 4,39; 7,04; 8,14; 8,70; 9,42; 11,71; 12,49; 13,47; 13,64 s); punti [1, 0] a t = 14,20, HUD 15-0; 0 errori di pagina. Nelle foto: servizio; IA dentro il campo; IA vicino al fondo che rincorre il primo pallonetto con la palla alta sopra di lei; IA a rete sotto il secondo pallonetto; umano che parte da fondo e colpisce il top; smorzata al volo in corsa con la barra del colpo; umano al netto mentre l'IA si allunga sulla palla bassa; volée vincente; palla sul fondo; 15-0. Nessuna foto mostra gambe intrecciate o giocatori che si attraversano. Le foto sono fotogrammi singoli: non provano la fluidità fra un fotogramma e l'altro.
- **Prova nel browser a 0,25× del «passante»** (stesso metodo, Edge headless 1280×720 con estensioni disattivate, `https://127.0.0.1:5212/?collaudo=passante`, orologio di pagina a un quarto, stato letto ogni ~60 ms, 8 foto guardate): parte da solo senza menu, Arcade, normal, `match.real` falso; 7 colpi con gli stessi tipi e velocità della simulazione (74, 91, 36, 87, 106, 88, 106 km/h), tempi entro 0,01 s (2,09; 3,39; 4,39; 7,03; 8,13; 8,70; 9,42 s), punto [1, 0] a t = 10,54; 0 errori di pagina. Nelle foto: servizio; IA in campo sotto il servizio; IA al fondo che rincorre il pallonetto con la palla alta; umano fermo sulla riga di fondo che colpisce il top, IA a metà campo; IA a rete che colpisce al volo; umano fermo che colpisce il passante con la barra del colpo, IA dentro il servizio; palla profonda sul lato dell'IA, IA in ritirata.
- **Replay in gioco a 0,25× dei due punti** (Edge headless 1252×625, `?collaudo=1` e `?collaudo=passante`; prima la telecamera automatica del punto, poi lo stesso punto registrato dalle altre telecamere del replay della partita (`window.cam.startReplay`), stessa finestra e stesso ×0,25 (0,25 letto da `window.cam.replay.speed`); 32 foto guardate dello «scambio» e 28 del «passante»): la finestra del replay è 510 passi (≈ 2,1 s: 1,58 s prima del punto più 0,54 s dopo), quindi mostra solo la fine del punto: nello «scambio» da 12,62 s (umano già in corsa verso la rete, IA in sprint in avanti), nel «passante» da 8,96 s (IA già verso la rete). Nelle foto non ho visto transizioni che scattano, slittano o si intrecciano: nello «scambio» l'umano passa dalla corsa all'assetto largo sul servizio con i piedi a terra, al passo della volée e all'arresto con il piede davanti fermo sulla riga; l'IA scivola nell'affondo basso (palla a 0,33 m), si rialza in assetto largo, si gira e cammina indietro; nel «passante» l'umano resta fermo sulla riga (preparazione, colpo in appoggio, piedi nella stessa posizione), l'IA si gira e corre indietro in falcata; la chiusura del punto (braccia alzate, corpo che si gira) avviene con i piedi fermi. La telecamera automatica «Primo piano palla» inquadra quasi solo la palla: per gambe e piedi ho usato le telecamere del replay «Dietro il giocatore», «Campo dal lato rete» e «Dagli spalti». 0 errori di pagina.
- **Avvio dei punti a 0,25× dal servizio al replay** (Edge headless, `?collaudo=1&tv=spalla` 1252×625 e `?collaudo=1&tv=alta` 1600×900, più `?collaudo=passante`; orologio della pagina avanzato a mano di un passo di simulazione per fotogramma mostrato = 0,25× a 60 Hz; foto ogni 10 passi (0,0417 s di gioco), più fitte (ogni 1–2 passi) intorno alle fermate; `match.t` e piedi del motore di falcata letti in ogni foto; circa 300 fotogrammi guardati, a fogli di ingrandimento): «passante» e «scambio» sono identici fino al passo 2150 (8,958 s, inizio del replay del «passante»: 186 righe di stato uguali nelle due corse e uguali alla simulazione), quindi l'avvio guardato vale per tutti e due; per lo «scambio» guardato fino al passo 3030 (12,625 s, inizio del replay). Visti: servizio e atterraggio; risposta dell'IA; shuffling all'indietro dell'umano e pallonetto; IA che si ritira sotto il pallonetto, colpisce al fondo, si gira e scatta a rete; volée e fermata a rete; secondo pallonetto e partenza dell'umano; smorzata al volo in corsa; IA che si gira e scatta in avanti fino all'inizio del replay. **Difetto visto (transizione che scatta e poi slitta), poi corretto**: fermata dell'umano dopo il recupero dello shuffling a t = 5,57 s (passo 1336): da in piedi si passa in 2 fotogrammi a un affondo laterale largo (gamba destra tesa a ~0,7 m di lato; fotogramma intermedio con gambe sdoppiate), poi il piede destro rientra strisciando sul cemento per ~0,48 m in ~0,28 s (passo di aggiustamento con sollevamento di 3 cm, che non si vede). Causa letta nello stato: il piede destro era in aria (fine del passo laterale, a ~0,14 m dal corpo) quando il corpo si è fermato; il motore di falcata lo riportava di colpo al punto in cui era piantato prima (z = 0,69 m) e da lì lo trascinava a casa; in più lo scatto di 2 cm dell'autopilot (stepAutoMove) diventava uno sprint di 4,85 m/s per un fotogramma. *Corretto* (commit successivo; test `tests/strideStop.test.ts`; foto a 0,25× ogni passo, passi 1260–1480, `tv=spalla`): la velocità della vista cambia al massimo di 60 m/s² per fotogramma (trackSpeed) e, quando il corpo si ferma con un piede in aria, quel piede atterra con il proprio passo verso la posizione di riposo partendo da dove era e portandosi dietro l'altezza che aveva. Visto dopo la correzione: fermata a 5,57 s senza scatto né fotogrammi sdoppiati; il piede destro scende e si appoggia a 0,21 m (passi 1338–1380), poi il piede sinistro fa un passettino di 10 cm fino a −0,21 m (passi 1383–1427, 3 cm di sollevamento), poi fermo; un piede appoggiato scorre al massimo di 1–2 mm per fotogramma. Le altre fermate dell'umano prima del replay (2,75; 7,56; 8,53; 9,20; 9,78 s) e la fermata dell'IA a rete (9,44 s) sono lisce (piedi vicini o già in appoggio, solo piccoli passi di aggiustamento); i giri dell'IA (4,9–5,3; 9,7–10,0 s) sono passi di perno senza incroci; nelle foto nessun incrocio di gambe e nessun altro scatto. Limiti: nella camera larga l'IA è alta ~100–130 px (piedi poco leggibili); foto a intervalli, non un video continuo; la parte dentro il replay (già guardata prima) non è stata ricontrollata a questa densità.
- **Non verificato**: prova con persone vere (lista sotto); telefono, TV e joystick veri; collaudo in modalità Reale (lo scambio scriptato gira in Arcade; dei colpi Reale ci sono solo i numeri del banco).

## Prova con persone vere (M7) — da fare con 2–3 persone

Serve: un PC con il gioco (`npm run dev`), una TV o un monitor grande, casse o cuffie, un telefono vero (vedi `docs/PROVA-TELEFONO.md`). Segnare PC, browser, telefono, difficoltà e, per ogni problema, il secondo in cui compare.

1. **Scambio di collaudo**: aprire `http://127.0.0.1:5173/?collaudo=1` (scambio lungo, 14 s) e poi `http://127.0.0.1:5173/?collaudo=passante` (passante, 10,5 s); il replay del punto parte da solo al rallentatore. Segnare ogni istante in cui un giocatore scatta, slitta o le gambe si intrecciano.
2. **Partita in Arcade**: 20–30 minuti a testa, tastiera o telefono (meglio un telefono vero); segnare colpi che sembrano falsi, scatti, piedi che scivolano, palline che spariscono.
3. **Partita in Reale**: nel menu TV scegliere Modalità → Reale, 20–30 minuti; confrontare con l'Arcade: velocità, rimbalzi, senso di peso.
4. **Telefono vero**: punti 6–15 di `docs/PROVA-TELEFONO.md` (QR, sensori, calibrazione, scambio, riconnessione).
5. **Due persone insieme** (`?giocatori=2`): una partita a testa con due telefoni o tastiera contro tastiera; segnare se il ritmo regge e se i piedi dei due personaggi si intrecciano quando si incrociano.

# Fase G0 — misure di partenza: lisci e finestre di tempo; si corre mentre si carica (30/12/2026)

Fase 1 di `docs/CONTINUAZIONE.md` (PARTE A §8). Base: `master` a `e65c5b4`, nessuna modifica precedente. Fatto solo G0: servizio, modalità Reale e fasi M0–M7 non toccati.

## Cosa è cambiato

- **`src/main.ts`** (tastiera e joystick, partita): via `move: holding ? 0 : mv` e `moveX: holding ? 0 : mvX`. Mentre il tasto del colpo è tenuto premuto le frecce (o la levetta) **continuano a muovere il giocatore**; il rallentamento al 45% (`PLAYER.chargeSlow`) lo applicava già `src/sim/match.ts` (`slow = s.holding ? PLAYER.chargeSlow : 1`), ma non si vedeva perché `main.ts` azzerava il movimento. Al rilascio parte lo swing come prima.
- **Mirino**: in scambio le frecce non spostano più `aimX`/`aimY` mentre carichi (il mirino resta dov'è). Per il servizio nulla cambia: le frecce spostano la mira nel riquadro. Il passaggio «frecce = mira quando entri nel raggio di aggancio» arriva con G1 (§3 di `CONTINUAZIONE.md`): in G0 quel raggio non esiste ancora.
- **`tools/bench/matches.mjs`**: il bot tastiera del banco ora si muove verso la linea della palla anche mentre tiene premuto (prima stava fermo, come il gioco); parametro `holdMove` (`--holdStill` rifà la misura di prima). Nuovi contatori G0 in `simulateMatch`: colpi tentati, contatti, lisci, palle raggiungibili / non risposte / lisci su raggiungibili, palle entrate nel riquadro / non colpite. `lisci` aggiunto al riepilogo di `runMatches` e a `renderReport`; nuova `runLisci` (sim leggera, solo tastiera, stesse partite del banco: seme 1, 60 partite, 4 superfici a giro, normal, 1 set).
- **`tools/bench-g0.mjs`** (nuovo): finestre di tempo e lisci; uscita in `docs/bench/g0.md` e `docs/bench/g0.json`.
- **`tests/g0.test.ts`** (nuovo, 2 test): tenendo premuto e correndo si arriva su una palla larga e la si colpisce (da fermo è liscio); finestre: rilascio che colpisce, «Perfetto» di 66 ms prima dell'arrivo, rilascio all'arrivo = debole, fuori finestra = liscio.
- Testi: suggerimento in `index.html` e riga «Spazio / J / K / L / I» nel menu Comandi (`src/ui/menu.ts`); `docs/COLPI.md` (sezione F4, aggiornata).

## Finestre di tempo (`node --experimental-strip-types tools/bench-g0.mjs --out=docs/bench`)

Giocatore già piazzato (z = 0, fondo campo), palla topspin lanciata dal fondo avversario con `solveShot` a 21/25/30 m/s e rimbalzo a 10,4 m dal fondo, cemento, Arcade, normal. Rilascio provato a passi di 1 ms; tempi in ms rispetto all'arrivo della palla al piano di contatto (x = −11,8 m, 0,55 m davanti ai piedi): negativi = rilascio prima dell'arrivo.

| Palla m/s | Palla nel riquadro ms | Al piano m/s | Altezza al piano m | Rilascio che colpisce | Rilascio «Perfetto» |
| --- | --- | --- | --- | --- | --- |
| 21 | 108 | 9,9 | 0,85 | −299 … +241 ms (541 ms) | **−224 … −159 ms (66 ms)** |
| 25 | 87 | 11,9 | 0,62 | −291 … +191 ms (483 ms) | **−216 … −150 ms (67 ms)** |
| 30 | 75 | 14,2 | 0,48 | −283 … +158 ms (442 ms) | **−208 … −142 ms (67 ms)** |

Lettura: la finestra che colpisce è larga (442–541 ms; dopo l'arrivo conta il tuffo all'indietro, `inBackReach`, per i rilasci in ritardo), ma il «Perfetto» resta una fettina di 66–67 ms — la finestra dello swing, |dev| ≤ 0,3 = 0,066 s — che cade **circa 0,14–0,22 s prima** che la palla arrivi; rilasciare quando la palla è già al piano dà «Debole». Rispetto alla tabella di `CONTINUAZIONE.md` §1 (21 m/s: −292/+212, Perfetto −217/−154) i numeri sono vicini ma non identici: lì la palla veniva costruita in un altro modo; qui il banco si rifà con un comando. La conclusione non cambia.

## Lisci del bot a ritardo casuale (tastiera, 60 partite, seme 1)

Bot del banco (`tools/bench/matches.mjs`), rilascio con errore casuale gaussiano (σ 22 ms, max ±60 ms), potenza e mira casuali. «Colpo tentato» = rilascio del tasto con una palla avversaria in arrivo (ritorni di servizio compresi); «liscio» = tentativo che non tocca la palla. «Palla raggiungibile» = palla avversaria che il giocatore, da dove sta e partendo fermo, può raggiungere in tempo con la stessa legge dei passi dei tasti (accelerazione della superficie, 7 m/s, 0,15 s di reazione) e che arriva nel riquadro di contatto in altezza e dentro i limiti laterali; «non risposta» = raggiungibile non rimandata indietro. «Nel riquadro» = entrata davvero nel riquadro di contatto del giocatore (`inReach`).

| | Prima di G0 (fermo mentre carica) | Dopo G0 (si muove mentre carica) |
| --- | --- | --- |
| Partite finite | 60/60 | 60/60 |
| Punti | 3133 | 3001 |
| Colpi tentati | 4185 | 4572 |
| Contatti | 2354 | 3288 |
| **Lisci (su colpi tentati)** | **1831 (43,8%)** | **1284 (28,1%)** |
| Palle avversarie | 4682 | 5148 |
| Raggiunte (risposte) | 2354 (50,3%) | 3288 (63,9%) |
| Palle raggiungibili | 3718 | 3981 |
| **Raggiungibili non risposte** | **1397 (37,6%)** | **756 (19,0%)** |
| Palle nel riquadro / non colpite | 2357 / 3 (0,1%) | 3290 / 2 (0,1%) |

Lettura: muoversi mentre si carica taglia i lisci di circa un terzo (43,8% → 28,1%) e le palle raggiungibili non risposte da 37,6% a 19,0%; le palle avversarie raggiunte salgono da 50,3% a 63,9% (in `docs/bench/summary.md` la Tastiera aveva 50,3%: era lo stesso bot fermo mentre carica). Chi arriva nel riquadro della racchetta la palla la colpisce quasi sempre (0,1% di lisci): il problema che resta è **arrivare** sulla palla (ritardo, profondità, aggancio): è il lavoro di G1. La soglia di G1 (lisci < 3% Facile, < 8% Normale su palle raggiungibili) con G0 non è ancora centrata.

## Controlli

- `npm test`: **373/373** (371 + 2 nuovi in `tests/g0.test.ts`).
- `npm run build` (`tsc --noEmit` + Vite): pulito.
- Banco G0: `node --experimental-strip-types tools/bench-g0.mjs --out=docs/bench` (seme 1, 60 partite), uscita 0; «prima» con `--holdStill` in una cartella temporanea (stessi semi). File: `docs/bench/g0.md`, `docs/bench/g0.json`.
- Prova nel browser (Edge headless 1280×720, server di sviluppo già attivo su `https://127.0.0.1:5173`, `?avvio=1&qualita=bassa`, eventi tastiera veri via CDP, 0 errori di pagina): in servizio `ArrowRight` 0,25 s porta `aimX` da 0 a 0,533 (mira del servizio invariata); `ArrowUp` lancia, `Spazio` a 1,02 s fa partire il servizio; palla dell'IA in arrivo (`rally`, `lastHitBy` 1): `Spazio` tenuto + freccia tenuta per 0,46 s → `holding` vero in tutti gli 11 campioni, `playerZ` da 1,60 a 0,385 m (−1,21 m in 0,46 s, in media 2,6 m/s contro i 7 m/s pieni: il rallentamento al 45% c'è), `aimX` e `aimY` fermi (0,533 e 0,15), `playerX` fermo; al rilascio `swingT` 0,07 e colpo topspin partito.

## Non verificato / da sapere

- Nessuna persona, TV o telefono veri: la sensazione («corro mentre carico») è da provare a mano.
- In G0, in scambio, il mirino non si sposta più con le frecce mentre carichi (prima sì): è voluto, perché le frecce ora muovono il giocatore; il mirino torna a muoversi con le frecce dentro il raggio di aggancio in G1. Per il servizio la mira con le frecce è invariata.
- Banco completo (`tools/bench-shots.mjs`, `summary.md`/`summary.json`) non rigenerato: il riepilogo avrà le due colonne nuove sui lisci alla prossima rigenerazione. I numeri M0–M7 in `docs/bench/summary.md` restano quelli di prima, tranne la modalità Tastiera, che con G0 cambia: i suoi numeri aggiornati sono in questa sezione.
- Il bot del banco non usa il mirino né la profondità (non si muove avanti/indietro) e gioca a difficoltà normal: i numeri valgono per quel bot, non per una persona.

# Fase G1 — ciclo del colpo: preparazione, comando armato, aggancio, swing automatico (30/12/2026)

Fase 2 di `docs/CONTINUAZIONE.md` (PARTE A §2–§3). Base: `master` a `2303f87` (G0). Fatto solo G1: servizio, modalità Reale e fasi M0–M7 non toccati. Obiettivo di G1: lisci su palle raggiungibili **< 3% in Facile** e **< 8% in Normale**.

## Cosa è cambiato

- **`src/sim/intent.ts`** (nuovo, puro: niente DOM, niente three.js, niente `Math.random`): ciclo del colpo per tastiera e joystick. `IntentState` (preparazione, comando armato, `t*`, aggancio, errore del rilascio), `idealRelease` (momento ideale `t*` = arrivo della palla al piano della racchetta − `PLAYER.swing.contactSweet`, 0,13 s), `hitSpot` (punto d'incontro previsto: `planStance` + `predictArrival`, palla lasciata 0,7 m di lato come l'autopilota), `spotDistance`, `releaseDev` (errore del rilascio → `dev` delle finestre F4), `inMemory` (memoria del comando armato, 1,2 s).
- **`src/config.ts`**: `PLAYER.chargeSlow` da 0,45 a **0,75**; nuovo `ASSIST` (tabella per difficoltà, sotto) e `INTENT` (`memory` 1,2 s, `repredict` 0,05 s, `hookEvery` 0,1 s).
- **`src/sim/match.ts`**: macchina del ciclo per il giocatore manuale (`!auto`):
  - PREPARAZIONE: tasto tenuto; fuori dall'aggancio si corre al 75%, le frecce muovono il giocatore e il mirino resta fermo;
  - ARMATO: rilascio **prima** di `t*` → il comando aspetta in memoria (1,2 s) e lo swing **parte da solo a `t*`**; l'errore giudicato è quello del rilascio;
  - tenuto premuto fino a `t*`: in Facile e Normale lo swing parte da solo, **al massimo «Buono»** (`held` → `|dev|` ≥ 0,31); in Reale nessun swing automatico: lo swing parte al rilascio, in ritardo dell'errore;
  - AGGANCIO: se il punto d'incontro previsto è entro il raggio della difficoltà, l'aiuto fa gli ultimi passi con lo **stesso motore del telefono** (`stepAutoMoveAll` con `autoMove.ts`/`footwork.ts`: stesse velocità, frenate e stanchezza; nessun vantaggio nascosto) e resta agganciato fino all'impatto; le frecce passano alla mira (`aimX`/`aimY`);
  - tasto premuto senza palla da giocare o preparazione annullata: nessuno swing;
  - l'impatto di uno swing del ciclo usa `releaseDev(err, difficoltà, held)` al posto di `timingDev(swingT)`: etichette, traiettoria e mira a tempo restano quelli di F4. Telefono, replay e collaudo (swing diretto senza tasto tenuto) restano quelli di prima.
- **`src/input/keyboard.ts`**: annullamento della preparazione con Shift o un altro tasto del colpo entro 150 ms (nessuno swing).
- **`src/main.ts`**: un clic breve inviato come tasto tenuto + rilascio (così anche il tap passa dal ciclo); frecce → `aimX`/`aimY` solo dentro l'aggancio (servizio invariato); anello della mira (mirino) visibile in scambio solo con `match.hooked` (sempre nascosto in Reale).
- Testi: suggerimento in `index.html` e menu Comandi (`src/ui/menu.ts`); `docs/COLPI.md` aggiornato.
- **Banco**: `tools/bench/matches.mjs` (bot tastiera G1: corre verso la linea della palla, tiene premuto `holdS` 0,3–0,55 s × 0,8 s prima del rilascio ideale, rilascia con errore gaussiano σ 22 ms max ±60 ms intorno a `t*`, non cancella mai la preparazione; contatori etichette e agganci); **`tools/bench-g1.mjs`** (nuovo): Facile, Normale, Reale, uscita in `docs/bench/g1.md` e `g1.json`.
- **`tests/g1.test.ts`** (nuovo, 9 test: ciclo, finestre, aggancio, memoria del comando, rilascio in ritardo) e **`tests/g1keys.test.ts`** (nuovo, 1 test: annullamento tastiera); blocco «tieni premi e rilascia» di `tests/f4.test.ts` riscritto per il ciclo G1.

## Tabella dell'aiuto (`ASSIST` in `src/config.ts`)

| Difficoltà | Raggio di aggancio | Swing automatico tenendo premuto | Rilascio «Perfetto» | Rilascio «Buono» | Si può lisciare |
| --- | --- | --- | --- | --- | --- |
| Facile (`easy`) | 2,5 m | sì (al massimo Buono) | ±100 ms | ±220 ms | solo fuori portata |
| Normale (`normal`) | 1,2 m | sì (al massimo Buono) | ±70 ms | ±160 ms | solo fuori portata |
| Reale (`hard`) | 0,3 m | no (parte al rilascio) | ±45 ms | ±110 ms | sì (anche dentro il raggio) |

## Lisci del bot a ritardo casuale (60 partite per difficoltà, seme 1, 4 superfici a giro, 1 set)

`node --experimental-strip-types tools/bench-g1.mjs --matches=60 --out=docs/bench` (319 s). Stesse definizioni di G0: «colpo tentato» = swing partito con una palla avversaria in arrivo (ritorni di servizio compresi; conta anche lo swing automatico); «liscio» = tentativo che non tocca la palla; «palla raggiungibile» = palla avversaria raggiungibile in tempo da dove il giocatore sta con la legge dei passi dei tasti (accelerazione della superficie, 7 m/s, 0,15 s di reazione) e che arriva nel riquadro in altezza.

| | Facile | Normale | Reale (informativo) |
| --- | --- | --- | --- |
| Partite finite | 60/60 | 60/60 | 60/60 |
| Colpi tentati | 2643 | 4815 | 10667 |
| Contatti | 2465 | 4323 | 8841 |
| Lisci (su colpi tentati) | 178 (6,7%) | 492 (10,2%) | 1826 (17,1%) |
| Palle raggiungibili | 2477 | 4252 | 8629 |
| **Lisci su raggiungibili** | **39 (1,6%)** | **12 (0,3%)** | **105 (1,2%)** |
| Bersaglio | **< 3% centrato** | **< 8% centrato** | — |
| Etichette Perfetto / Buono / Debole | 1294 / 1155 / 16 | 2294 / 2004 / 25 | 8424 / 390 / 27 |
| Colpi con l'aiuto agganciato | 2568 | 4067 | 981 |
| Palle avversarie raggiunte | 75,1% | 77,4% | 74,4% |

Lettura: con il ciclo G1 il bot non manca quasi più le palle raggiungibili: **1,6% in Facile** (limite 3%) e **0,3% in Normale** (limite 8%). In G0 (bot fermo rifatto: rilasciava all'arrivo, niente aggancio) la quota di palle raggiungibili non risposte era 19,0% in Normale: i numeri non sono del tutto comparabili perché il bot ora preme prima e rilascia intorno a `t*` (come chiede il ciclo), ma il salto è chiaro. I lisci che restano su tutti i colpi tentati (6,7% Facile, 10,2% Normale, 17,1% Reale) sono in gran parte palle **fuori portata** (non «raggiungibili») e, in Reale, la quota alta di tentativi viene dal bot che preme/rilascia con lo stesso ritmo anche senza aggancio. Le etichette: in Facile e Normale circa metà dei rilasci cadono dopo `t*` (tenuto premuto → Buono, `held`); in Reale il bot rilascia intorno a `t*` e prende quasi sempre Perfetto.

### Controllo con un secondo seme (seme 2, 60 partite per difficoltà)

`node --experimental-strip-types tools/bench-g1.mjs --matches=60 --seed=2 --out=…` (156 s; uscita in `docs/bench/g1-seme2.md` e `docs/bench/g1-seme2.json`):

| | Facile | Normale | Reale (informativo) |
| --- | --- | --- | --- |
| Partite finite | 60/60 | 60/60 | 60/60 |
| Colpi tentati / contatti | 2621 / 2445 | 4920 / 4391 | 10906 / 9101 |
| Lisci (su colpi tentati) | 176 (6,7%) | 529 (10,8%) | 1805 (16,6%) |
| Palle raggiungibili | 2474 | 4305 | 8933 |
| **Lisci su raggiungibili** | **45 (1,8%)** | **14 (0,3%)** | **105 (1,2%)** |
| Etichette Perfetto / Buono / Debole | 1276 / 1160 / 9 | 2270 / 2093 / 28 | 8664 / 412 / 25 |
| Colpi con l'aiuto agganciato | 2552 | 4142 | 1077 |
| Palle avversarie raggiunte | 76,2% | 76,8% | 75,2% |

Lettura: il seme 2 conferma il seme 1 (Facile 1,6% → 1,8%, Normale 0,3% → 0,3%, Reale 1,2% → 1,2%): i limiti di G1 (Facile < 3%, Normale < 8%) non erano fortuna.

## Controlli

- `npm test`: **383/383** (373 + 10 nuovi: 9 in `tests/g1.test.ts` — finestre `releaseDev` per difficoltà e memoria; comando armato che parte da solo a `t*` con «Perfetto»; tenuto premuto = Buono in Facile/Normale, niente swing automatico in Reale; aggancio che muove il giocatore e colpisce senza frecce, palla fuori raggio lisciata in Normale e presa in Facile; palla fuori portata senza aggancio, tasto senza palla e preparazione annullata senza swing; comando armato 1,0 s prima di `t*` che parte ancora e 1,35 s prima che scade senza swing; rilascio in ritardo: Normale +90 ms (swing già partito a `t*`, Buono), Reale +90 ms (Buono, parte al rilascio) e +150 ms (Debole «Tardi»); stesso ingresso → stesso esito; velocità dell'agganciata mai sopra `PLAYER.auto.speed` e stesso punto d'incontro del telefono — e 1 in `tests/g1keys.test.ts`: annullamento tastiera con Shift, altro tasto entro 150 ms, altro tasto dopo 150 ms ignorato, perdita di fuoco).
- `npm run build` (`tsc --noEmit` + Vite): pulito.
- Banco G1: `node --experimental-strip-types tools/bench-g1.mjs --matches=60 --out=docs/bench`, uscita 0. File: `docs/bench/g1.md`, `docs/bench/g1.json`.
- Prova nel browser (Edge headless 1280×720, server di sviluppo su `https://127.0.0.1:5173`, `?avvio=1&qualita=bassa`, eventi tastiera veri via CDP, 0 errori di pagina; palla in arrivo iniettata nello stato: rimbalza una volta e arriva al piano a z = 1,0 m, altezza ≈ 0,65 m; giocatore fermo a z = 2,3 m, punto d'incontro a 2,0 m → fuori dal raggio di 1,2 m di Normale): `Spazio` + `←` tenuti → nei primi 17 campioni (0,317 s) `hooked` falso, `playerZ` da 2,287 a 1,512 m con le frecce (75%), `aimX` 0, mirino spento; a `playerZ` 1,425 (distanza 1,125 m ≤ 1,2 m) `hooked` vero e **mirino acceso**; da lì `←` sposta la mira (`aimX` 0 → −0,408 → −1) mentre l'aiuto porta il giocatore a z = 0,300 e lo ferma; rilascio a t = 0,925 s (t* = 0,962 s, errore −37 ms): `holding` falso, `armed` vero, `swingT` −1; al campione dopo `swingT` 0,013, `armed` falso → **swing partito da solo a t***; impatto: **«Perfetto!»** (tono `perfect`, potenza 1, mira −1, palla rimandata a 27,25 m/s).

## Non verificato / da sapere

- Nessuna persona, TV, telefono o joystick veri: finestre (Facile ±100/±220, Normale ±70/±160, Reale ±45/±110 ms), raggio di aggancio e feel del «tieni premi, corri, rilascia» sono da provare a mano. In particolare: la finestra di rilascio di G1 è più stretta di quella di G0 (che giudicava lo swing, ±216 ms per Perfetto a 25 m/s) e in Reale il rilascio dopo `t*` fa partire lo swing in ritardo (nessuno swing automatico).
- Il bot del banco non usa `↑ ↓`, non cancella la preparazione e non mira: i numeri valgono per quel bot, non per una persona. La mira con le frecce dentro l'aggancio non è coperta dal banco (solo dal test e dalla prova nel browser).
- Banco completo (`tools/bench-shots.mjs`, `docs/bench/summary.md`) non rigenerato: il riepilogo avrà le colonne nuove alla prossima rigenerazione; i numeri M0–M7 restano quelli di prima.
- Testi del menu Comandi e suggerimento in gioco aggiornati a G1 ma non riletti a schermo in una TV vera.

## Fase G2 — Indicatori in campo (30/12)

Piano: `docs/CONTINUAZIONE.md`, Parte A §5. Obiettivo: un nuovo giocatore capisce quando rilasciare senza spiegazioni; niente barre grandi al centro dello schermo, tutto in campo attorno al giocatore.

Cosa è stato fatto:

- **`src/sim/indicators.ts`** (puro, nessun DOM / three.js): `timingCue` (anello del tempo: `ring` 0→1 negli `INDICATORS.ringLead` = 0,8 s prima di `t*`, stadi `wait` / `soon` / `ready` / `late` / `veryLate` dalle finestre `ASSIST` della difficoltà, forme `plain` / `solid` / `dashed` / `broken`), `powerCue` (arco: `holdT / 0,8 s` o `swingPower` bloccato per `flashTime` = 0,3 s; zone bianco / giallo 45% / arancione 75% / rosso > 90%), `aimCue` (mirino a terra sul bersaglio mirato: `sigma` da `humanAimError`, raggio 0,22–1,10 m, zone preciso ≤ 0,16 / medio ≤ 0,26 / rischioso; stessa forma per colore). `CUE_COLORS` con i colori; l'anello sparisce quando lo swing è partito (`swingT >= 0`).
- **`src/sim/matchShots.ts`**: formula dell'errore estratta in `aimSigma` (usata da `hitBall` e dal mirino: stessa formula, nessuna estrazione casuale), `humanAimError` (include `racketImpact` in modalità Reale), l'helper `humanImpact` (un solo `racketImpact` per colpo e mirino) e `ballView` (vista della palla per le previsioni, condivisa con `match.ts`).
- **`src/render/shotCues.ts`**: cerchio fisso, cerchio che si restringe, arco di potenza, lampo d'impatto ai piedi e mirino sul terreno; uno shader per anelli / archi / tratteggi / spezzati. `debug()` per le sonde del browser (`window.shotCues` in sviluppo).
- **`src/render/effects.ts`**: `trailTone(hex, s)` — la scia della palla prende il colore del colpo (`#rrggbb`, es. `#ff4f79`) per 0,3 s.
- **`src/main.ts`, `index.html`, `src/style.css`, `src/ui/hud.ts`**: rimossi `#power` / `#power-fill` / `#flash` (DOM, CSS, logica); `SHOT_FEEDBACK` ridotto a 0,04–0,07 (era 0,10–0,18), scossa e vibrazione invariate; nuova nota `#shot-note` vicino al giocatore (testo + km/h, 0,9 s; in POV in basso al centro), con il testo dello stesso colore di lampo e scia (Presto!/Tardi! = rosso `#ff4f79`, non più arancione; tolti `data-tone` e le quattro regole CSS); `body[data-indicators='none'] #shot-tint` spento; l'anello giallo del servizio resta solo al servizio in Facile / Normale (in rally lo sostituisce il mirino con errore, tutte le difficoltà).
- **`src/ui/menu.ts` + test**: impostazione «Indicatori» (Completi / Minimi / Nessuno; default Completi) tra Vista e Qualità, applicata a caldo (`body.dataset.indicators`) e salvata in `tennis-phone.ui.v1`.
- **`src/config.ts`**: blocco `INDICATORS` (ringLead 0,8; flashTime 0,3; noteTime 0,9; soglie arco 0,45 / 0,75 / 0,90; mirino rMin 0,22, rMax 1,1, precise 0,16, risky 0,26, refMax 0,45) e tipo `IndicatorsMode`.

Controlli:

- `npm test`: **391/391** (383 + 8 in `tests/g2.test.ts`; `tests/menu.test.ts` aggiornato per la riga Indicatori). Ritocco del 30/12: +2 test (mirino giallo tratteggiato di zona media; comando armato con anello spento e potenza / tempismo bloccati), più controlli dentro i test esistenti (arco spento al servizio e nella fase del lancio, anello spento a swing partito).
- `npm run build` (`tsc --noEmit` + Vite): pulito.
- Prova nel browser (Edge headless 1280×720, CDP, tasti veri, `?avvio=1&qualita=bassa&superficie=hard`, palla in arrivo iniettata come nella prova G1, giocatore a z = 0,3 = punto d'incontro):
  - **Completi, Normale**: in tenuta l'anello passa da grigio a giallo tratteggiato a **verde pieno** (`#58e07a`) a raggio 0,72 m; l'arco passa da bianco (potenza 0,26) a giallo (0,46) ad arancione a **rosso** (potenza 1, colore `#ff4f79`); il mirino va da **rosso spezzato** raggio 1,10 m a **giallo tratteggiato** raggio 0,59 m; `→` sposta `aimX` 0 → 0,317 e il mirino. Tenuto fino a `t*`: impatto con lampo acceso, nota «Buono» / «96 km/h» (tono `good`, posizione 637, 401 px), poi nota nascosta e indicatori spenti.
  - **Rilascio anticipato** (−45 ms): `armed` vero, anello spento; all'impatto lampo acceso, arco rosso bloccato a potenza 1, nota **«Perfetto!» / «100 km/h»** (tono `perfect`, ciano). Schermata `09-perfetto.png`.
  - **Completi, Reale** (palla dritta, giocatore sul punto d'incontro): tenendo oltre `t*` l'anello diventa **rosso spezzato** (`#ff4f79`, forma `broken`) fermo sul cerchio fisso a 0,60 m; il mirino con errore si vede anche in Reale (rosso spezzato 1,10 m).
  - **Minimi**: in tenuta solo anello (giallo tratteggiato 0,95 m) e cerchio fisso; arco e mirino spenti; all'impatto nessun lampo, nota «Buono» / «96 km/h» presente.
  - **Nessuno**: anello, arco, mirino, lampo tutti spenti; `#shot-tint` con `display: none`; dopo il colpo nessuna nota.
  - **Menu**: `Esc` → `↓` → `Invio` apre Impostazioni con la riga «Indicatori — Completi»; `↓↓` + `→` porta a «Minimi», `body.dataset.indicators` = `min` e `shotCues.debug().mode` = `min` a caldo; `←` torna a «Completi». Schermate `07` e `08`.
  - **Ritocco (30/12)**: rilascio anticipato −291 ms in Normale → comando armato, nota **«Presto!»** con testo `rgb(255, 79, 121)` (= `#ff4f79`, lo stesso rosso di lampo e scia), nessun `data-tone`, lampo acceso; in Reale rilascio +0,118 s dopo `t*` con palla lenta → **«Tardi!»** dello stesso rosso; in **POV** la nota «Buono» va in basso al centro (centro x = 468 = metà finestra, fondo 288,7 = 0,72 × 401 px); in **replay** (nota visibile prima di `startReplay`) la nota si nasconde e anello, arco, mirino e lampo sono spenti (`shotCues.debug()`), poi si torna al gioco.
  - Nessun elemento `#power` / `#flash` nella pagina; nessuna eccezione né errore di console (solo `favicon.ico` 404, uno per caricamento pagina, già presente prima).
  - Schermate in `docs/screenshots/g2/`: `01-anello-arco-mirino.png`, `02-anello-verde.png`, `03-impatto-nota.png`, `04-anello-rosso.png`, `05-minimi.png`, `06-nessuno.png`, `07-menu-impostazioni.png`, `08-menu-minimi.png`, `09-perfetto.png`.

Non verificato / da sapere:

- Nessuna persona, TV o joystick veri: dimensioni e colori in campo a distanza da TV, leggibilità di tratteggi e spezzati, dimensione della nota e dei km/h, e il punto di vista POV (posizione di ripiego verificata nel browser, da guardare a mano su una TV) sono da guardare a mano.
- Le soglie del mirino (0,16 m preciso, 0,26 m medio, 0,45 m riferimento) sono una prima scelta: con l'aggancio e potenza bassa `sigma` è ≈ 0,09–0,13 m (verde), a potenza 1 con tempismo perfetto ≈ 0,16–0,21 m (giallo), con tempismo molto sbagliato ≈ 0,7–0,8 m (rosso al massimo). Da regolare dopo la prova a mano.
- La scia e il lampo usano i quattro colori del feedback esistente (`SHOT_FEEDBACK`: ciano Perfetto, verde Buono, arancione Debole, rosso sbagliato), non solo verde / giallo / rosso.
- Con il telefono (nessuna tenuta) anello, arco e mirino restano spenti; la nota all'impatto (testo + km/h) e la scia colorata compaiono per i colpi del Posto 1 (tastiera o telefono), non per il Posto 2.
- Banco G1 non rigenerato: G2 non tocca il sim del colpo (solo letture), i numeri G1 restano quelli.

## Fase G3 — Joystick analogico e memoria del gesto (30/12)

Piano: `docs/CONTINUAZIONE.md`, Parte A §4. Obiettivo: pad con levetta analogica (muove e mira in modo continuo, scatto, vibrazione) e memoria del gesto del telefono (un gesto anticipato o poco in ritardo agganciato al contatto ideale, giudicato dal momento reale del gesto).

Cosa è stato fatto:

- **`src/config.ts`**: blocco `PAD` (dead 0,2; curve 1,3; sprintMul 1,15; rumbleMs 45; rumbleStrong 0,35; rumbleWeak 0,6), in `SWING` le finestre della memoria (`memoryEarlyMs` 400, `memoryLateMs` 120, `memoryRewindMs` 300) e `NET.rewindSteps` 48 → 96 (anello di 400 ms; `NET.rewindMs` resta 150 per i gesti vecchi).
- **`src/input/gamepad.ts`**: levetta sinistra analogica (zona morta radiale 0,2 + curva leggera; il D-pad resta digitale e vince), levetta destra analogica per la mira (`aim()`, `aimY()`; su = profondo), grilletto destro `sprint()`, `rumble()` con `vibrationActuator.playEffect('dual-rumble')` in try/catch (nessun attuatore = niente). Menu: soglia grezza 0,5 per la navigazione. Mappa bottoni, lancio (levetta/D-pad su o RB) e scorciatoie invariate.
- **`src/sim/footwork.ts`**: `stepManual2D` accetta direzioni continue (`|dir| < 1` = velocità proporzionale, frenata invariata); con −1/0/1 il comportamento è identico a prima (confronto passo-passo con `stepManual` nei test).
- **`src/sim/match.ts`, `src/sim/matchTypes.ts`**: `move`/`moveX` continui, `sprint` (maxV × 1,15 solo in movimento manuale), `swingErr` per il giocatore 0 e per `p2` (i nuovi campi `p2SwingErr`/`p2ErrBall`); il contatto usa `releaseDev(swingErr)` come un rilascio (etichetta e mira del tempo).
- **`src/sim/phoneSwing.ts`** (nuovo, puro): `phoneGesture` prevede il contatto ideale con `planStance` + `predictArrival` (altezza giocabile); per il gesto in ritardo, quando la palla ha già passato il piano, stima l'attraversamento di poco prima. Restituisce `inMemory` (−400 ms…+120 ms), `err` reale e `relT = t*`.
- **`src/sim/rewind.ts`**: `RingInput.move` continuo (il rally M0 resta digitale), `SwingSpec.err` → `swingErr`, `RingInput.swingErr`; `applySwingAt` accetta `maxRewindMs` come numero.
- **`src/main.ts`**: lettura continua di pad e frecce (levetta sinistra muove, levetta destra mira; le frecce restano digitali), `sprint`, `swingErr`; per il telefono: gesto in memoria → rewind a `t*` con `memoryRewindMs` 300 (se nel passato) oppure attesa armata che fa partire lo swing a `t*` (se anticipato); vibrazione del pad all'impatto dei colpi del Posto 1. I gesti fuori memoria seguono il percorso di prima.
- **`src/ui/menu.ts`**: righe Joystick aggiornate (levette analogiche, grilletto destro scatto, RB lancio, invito «Prima volta: premi un tasto del joystick perché il PC lo veda»).

Controlli:

- `npm test`: **400/400** (391 + 9 in `tests/g3.test.ts`): zona morta/curva, levetta e D-pad, mira destra, RT, vibrazione (anche senza attuatore o con errore), menu a soglia 0,5; `stepManual2D` digitale identico a `stepManual` e analogico proporzionale; corsa mezza/piena/scatto nel match; `phoneGesture` (finestra −0,39/−0,41, +0,11/+0,13, palla che passa il piano, palla propria, fase morta); colpo con `swingErr` (−170 ms → «Presto!» a sinistra; +118 ms in Reale → «Tardi!» a destra; senza timing aim più centrale); rewind con `err`; testo del menu.
- `npm run build` (`tsc --noEmit` + Vite): pulito.
- Prova nel browser (Edge headless 960×540, server di sviluppo, pad finto via `navigator.getGamepads`, 0 errori di pagina): pad riconosciuto; levetta destra in servizio → `aimX` 0,617 e `aimY` 0,617 in 0,3 s; in 0,5 s di corsa piena `playerZ` 2,348 m, mezza levetta 0,886 m, scatto 2,489 m, avanti mezza 0,886 m / piena 2,348 m. `window.swing` con palla in arrivo: gesto anticipato → aggancio a t*, nota **«Presto!»**, lampo, palla rimandata a 23,5 m/s con `v.z` −5,63 (a sinistra), **vibrazione** dual-rumble 45 ms; gesto 10 cm dopo il piano → rewind di memoria e **«Perfetto!»** con `v.z` +0,15 (a destra).

Non verificato / da sapere:

- Nessun pad, telefono o TV veri: zona morta 0,2, curva 1,3, scatto +15%, forza e durata della vibrazione (45 ms), e la sensazione delle levette sono da provare a mano. Su Firefox/Safari la vibrazione può mancare (nessun errore).
- La finestra della memoria (400 ms prima / 120 ms dopo) è giudicata dal gesto reale: un gesto molto presto è agganciato e colpisce, ma il tempo reale lo classifica «Presto/Debole» e la palla può finire in rete o fuori (comportamento voluto, coerente con il rilascio). Da verificare a mano con il telefono vero, insieme all'eventuale ritardo del telefono (calibrazione non fatta in G3).
- Il gesto in ritardo stima l'attraversamento del piano dal pallone corrente (entro 0,3 s); il gesto anticipato usa la previsione dell'aiuto. Con il telefono vero il percorso in memoria è coperto solo da test e browser (nessun telefono collegato qui).
- Banco G1 non rigenerato: G3 non cambia il giudizio dei colpi fuori memoria.

## G4 e G5: velocità realistiche, ritmo, precisione a 4 fattori (30/12)

Cosa è stato fatto:

- **G4 — modello di velocità Arcade** (`src/config.ts` blocco `SPEED`, `src/sim/matchShots.ts` in `hitBall`): `velocità = base(colpo) × potenza × precisione × altezza + 0,12 × velocità della palla ricevuta`. Basi in km/h: topspin 100, piatto 112, slice 78, lob 56, smorzata 36. `powerMin` 0,85 / `powerMax` 1,12; `precisionMin` 0,75 (`0,75 + 0,25 × q`); `heightMin` 0,9 (`0,9 + 0,1 × qHeight`); il bonus «Perfetto» (+4%) resta. La CPU usa lo stesso modello con `SPEED.aiPower` = 0,6. Il colpo in Reale tiene `racketImpact`; `IMPACT.headSpeed` sale da 16 a 17,5 m/s così il Reale resta sopra l'Arcade (misurato a potenza 0,5 / 1: Arcade 107 / 122 km/h, Reale 110 / 138 km/h con palla in arrivo a −16 m/s, topspin). Il servizio Arcade non cambia (M6: 25,5 m/s max).
- **G4 — ritmo di gioco** (`PACE` in `src/config.ts`, `src/main.ts`): in singolo il tempo della simulazione scorre a 0,75 (Facile), 0,85 (Normale), 1,0 (Reale); traiettorie, rimbalzi e km/h mostrati restano veri. La memoria del gesto del telefono (`G3`) converte i tempi con lo stesso ritmo. In due giocatori vale il ritmo della difficoltà scelta.
- **G5 — qualità del colpo a 4 fattori** (`src/sim/rules.ts`, `SHOT.quality`): tempo 0,40, posizione 0,35 (media di laterale e profondità nella finestra della racchetta; la profondità non va mai a zero, 0,5 al bordo), equilibrio 0,15 (velocità al contatto, `1 − 0,6 × velocità/velocità maxima`), altezza 0,10; una palla difficile riduce `q` di `0,08 × p`. `Extra` opzionali: i chiamanti vecchi (4 argomenti) restano neutri (`qPosition` con profondità 1, equilibrio 1, palla 0). Aggiornati `src/sim/match.ts` (uomo, secondo giocatore, CPU), `src/sim/rally.ts`, `src/sim/indicators.ts`.
- **G5 — palla ricevuta e preparazione** (`src/sim/ballDifficulty.ts` nuovo, puro): `incomingDifficulty(v, w, ballY, relZ)` dà `p` 0..1 con palla veloce (oltre 14 m/s), topspin pesante, palla alta sopra la spalla, slice bassa, palla sul corpo; una palla lenta o ferma non è mai difficile (`p = 0`). `prepFactor(prep)` = `1 + prepGain × (0,5 − prep)` (prep 0 = tocco ×1,10; prep 1 = carica piena ×0,90). L'errore di mira (`aimSigma` / `humanAimError`) moltiplica per `(1 + 0,3 × p)` e per `prepFactor`; la CPU ha la stessa penalità. `swingPrep` in `MatchState` prende la carica del tasto (`intentSwing`), 0,5 per i colpi diretti (telefono, collaudo, test).
- **Tarature per non rompere i test esistenti**: `SHOT.aim.ballHard` 0,3, `prepGain` 0,2, `PLAYER.auto.offset` 0,695 (da 0,7), `SPEED.aiPower` 0,6. Collaudo M7 ancora verde (servizio 74 km/h, passante 107 km/h, vincente 113 km/h).

Controlli:

- `npm test`: **408/408** (`tests/g4.test.ts` 4 test, `tests/g5.test.ts` 4 test; 400 test esistenti invariati).
- `npm run build` (`tsc --noEmit` + Vite): pulito.
- Non verificato con dispositivi veri (l'utente non è al PC): da provare a mano in partita il ritmo Facile / Normale, la sensazione di potenza e la precisione con palla difficile.

Da sapere:

- Le basi scelte sono un primo compromesso: restano un po' sotto i riferimenti ATP (topspin 100 di base, ~100–115 km/h in partita) perché più veloci rendevano il collaudo M7 e l'aggancio automatico instabili; il banco e la prova a mano diranno se alzare.

## G6: allenamento guidato di 1 minuto (30/12)

Cosa è stato fatto:

- **`src/sim/training.ts`** (nuovo, puro, nessun DOM / `Math.random`): sessione di 60 s in tre esercizi da 20 s sullo stesso motore della partita:
  1. **Tempo** — 3 colpi di scambio (servizio escluso) con «Buono» o «Perfetto»;
  2. **Preparazione** — 2 colpi «Perfetto» (carica presto);
  3. **Scambio** — 1 punto vinto.
  `newTraining`, `stepTraining(stato, dt, eventi)` (gli eventi contano per l'esercizio in corso, poi il tempo avanza; ogni 20 s l'obiettivo è valutato e si passa al successivo; a 60 s `done`), `trainingStars`, `trainingTitle`, `trainingSummary`, `clockText`. Totali di sessione: colpi buoni, perfetti, punti vinti.
- **`src/ui/menu.ts`**: riga «Allenamento guidato · 1 minuto» nel menu iniziale (fra Personaggio e Inizia a giocare) e comando `training`; aggiornato `tests/menu.test.ts` (righe e indici del menu, nuovo test del comando).
- **`src/main.ts`**: comando `training` → `startTraining()`: partita in solitaria Arcade a difficoltà Facile (ritmo 0,75) sullo stesso campo e qualità, senza fine partita sul punteggio (si gioca per 60 s); timer fermo mentre il menu è aperto; niente replay automatico durante l'allenamento; allo scadere si apre la schermata finale «Allenamento: N/3 obiettivi» con «Rigioca» (ripete l'allenamento) e «Cambia impostazioni» (ripropone le scelte di prima dell'allenamento). In sviluppo il timer e gli eventi passano da `stepTraining` ogni frame.
- **`src/ui/trainingView.ts`** + `index.html` (`#training`) + `src/style.css`: pannello arcade in alto al centro con titolo esercizio, tempo rimasto mm:ss, obiettivo, «Fatto: n/target», consiglio del coach e riepilogo a fine sessione. Nascosto fuori dall'allenamento e con il menu aperto.
- Il menu Impostazioni esistente (Volume, Vista, Indicatori, Qualità, Comandi, tutto applicato a caldo e salvato) resta quello delle fasi precedenti.

Controlli:

- `npm test`: **414/414** (`tests/g6.test.ts` 5 test; `tests/menu.test.ts` aggiornato e con il test del comando `training`).
- `npm run build` (`tsc --noEmit` + Vite): pulito.
- Non guardato in campo con una persona vera né provato con telefoni / pad veri (utente non al PC): da provare a mano durata, leggibilità del pannello dal divano e ritmo dei tre esercizi.

### Revisione G6 (30/12)

- **Timer e stato più semplici** (`src/sim/training.ts`): `TrainingState` = `t` (0–60 s), `progress[3]` (un contatore per esercizio) e `totals`; l'esercizio si ricava dal tempo (`Math.floor(t / 20)`, fermo a 60 s). Togliati `results`, `done`, `stage`, `elapsed`, il ciclo `while` e i riepiloghi separati; `trainingDone`, `trainingStars`, `trainingTitle` sono funzioni derivate.
- **Pannello più semplice**: il testo vive in `trainingPanel(stato)` (puro: esercizio, orologio, obiettivo con «Fatto n/target», consiglio); `src/ui/trainingView.ts` lo copia soltanto in 4 nodi (`#tr-stage`, `#tr-clock`, `#tr-goal`, `#tr-tip`). Togliati `#tr-progress` e `#tr-summary` (non si vedevano sotto il menu finale); a fine sessione il menu mostra il titolo «Allenamento: N/3 obiettivi».
- **Aggancio al motore più semplice** (`src/main.ts`): togliati `trainingMenuShown` e `lastTraining`; la sessione (anche conclusa) è `training`, «Rigioca» dopo l'allenamento ripete l'allenamento se `trainingDone(training)`, altrimenti parte la partita normale. Il menu aperto ferma l'orologio; l'allenamento non apre il replay automatico.
- **Test**: `tests/g6.test.ts` ora 7 test, inclusi il pannello (testo in avvio, avanzamento, cambi esercizio, fine) e il materiale HUD in `index.html` / `src/style.css` (nodi del pannello, nessun nodo vecchio, regola `#training.hidden`). `npm test`: **416/416**; `npm run build`: pulito.

## V0–V1: vento e vegetazione (30/12)

Cosa è stato fatto:

- **`WIND` in `src/config.ts`**: giorni `calmo` (media 0–1 m/s, raffica 2), `brezza` (2–4, 6), `forte` (5–8, 11); 4 periodi di raffica 3,1 / 7,1 / 13,7 / 29,1 s (pesi 0,45 / 0,30 / 0,18 / 0,07), fronte in movimento a 9 m/s, direzione che oscilla ±30° in 90–180 s, media lenta in 45–90 s; coefficiente di piega 0,00207 m/(m/s)² (2 / 8 / 25 cm in cima a un albero di 6 m a 2 / 6 / 11 m/s). Profili per pino, ulivo, latifoglia, siepe, oleandro, erba.
- **`src/sim/wind.ts`** (nuovo, puro, nessun DOM / `Math.random`): `windField`, `windDirAt`, `windMeanAt`, `windGustShape` (stessa formula dello shader), `windAt(seed, t, x, z, day)`, `windDayFromParam`, `windSeedFromParam`. Stesso seme e stessi ingressi = stessi valori.
- **Parametri URL in `src/main.ts`**: `?vento=calmo|brezza|forte` (default `brezza`), `?seedmeteo=123`; senza `seedmeteo` il seme cambia a ogni nuova partita. Indoor sempre fermo.
- **Uniform condivisi**: `src/render/windUniforms.ts` (un solo oggetto aggiornato una volta per frame), `src/render/windShader.ts` (GLSL puro: stesso fronte viaggiante, piega in metri nel mondo convertita nello spazio locale dell'istanza), `src/render/windVegetation.ts` (`applyWind(material, profilo)` che concatena l'`onBeforeCompile` esistente e la cache key, più `windDepthMaterial`).
- **V1**: vento su pini (tronco, rami, aghi), ulivi e alberi da giardino, siepi (solo i rametti, il nucleo resta fermo; Club del giardino e catino), oleandri e ciuffi d'erba; sfere di ingombro allargate. I 4 pini con ombra hanno `customDepthMaterial` con lo stesso vento, così l'ombra si muove con la chioma. Su qualità `bassa` il tremolio delle foglie è spento (`uWindFlutter` = 0).
- **Correzione necessaria per l'erba**: il GLB `grass-tufts.glb` chiama le mesh `mesh_0..3` e i nodi padre `tuft-a..d`; il codice usava il nome della mesh e nessun ciuffo veniva creato. Ora la lista si sceglie dal nodo padre: 4 liste, 5600 ciuffi, con lo shader di usura esistente concatenato al vento (`grass-tufts-wear|wind-...`).
- **Freccia di debug** in `index.html` / `src/style.css`, visibile solo con l'overlay di debug (G o `?debug=1`): direzione del vento sullo schermo, giorno e velocità in m/s, oppure «fermo (indoor)».

Controlli:

- `npm test`: **425/425** (`tests/wind.test.ts` 9 test: presets, determinismo, direzione ±30°, raffica viaggiante a 9 m/s, lull/raffiche, shader e agganci di tutte le famiglie di piante).
- `npm run build` (`tsc --noEmit` + Vite): pulito.
- Prova nel browser (Edge headless + CDP, dev server, `?seedmeteo=123&debug=1`):
  - terra, `?vento=forte`: 59 mesh con vento (pini, ulivi, oleandri), 16 mesh con ombra dei pini tutte con depth material col vento, `glError` 0, nessun errore shader; freccia «Vento: forte · 8.0 m/s», uniform media 6,18 + raffica 4,82 m/s.
  - terra, `?vento=calmo`: uniform 0,98 + 1,02 m/s, freccia «Vento: calmo · 1.0 m/s».
  - indoor, `?vento=forte`: velocità e raffica 0, freccia «Vento: fermo (indoor)», nessuna mesh con vento.
  - erba: 4 sprig delle siepi + 4 liste di ciuffi (`grass-tufts-wear|wind-...`); passando a qualità `bassa` `uWindFlutter` va a 0; nessun errore shader.
  - cemento: 4 sprig delle siepi del catino.
  - Unico avviso in console: `warning X3595` (gradient in un ciclo) già presente anche indoor senza mesh vento, non legato al vento e non bloccante.
- Non verificato a occhio: il movimento in un video di 20 s (raffica che attraversa la scena), lo spostamento delle ombre dei pini, l'ampiezza visiva dei profili. Da provare a mano con `?vento=forte&seedmeteo=123` guardando pini e ombre, siepi, oleandri ed erba; poi indoor (fermo) e `?vento=calmo`.

### Revisione V0–V1 (30/12)

- **Shader più semplice**: tolto l'uniform `uWindTravel`; la velocità del fronte (9 m/s) è una costante di `config.ts` scritta direttamente nel GLSL. Restano 6 uniform condivisi (`uWindDir`, `uWindSpeed`, `uGust`, `uTime`, `uGustPhases`, `uWindFlutter`).
- **Meno doppioni in `src/sim/wind.ts`**: tolto `windSpeedAt` (si ricava da `windAt`), tolti `day` e `travelSpeed` da `WindField`, aggiunto `windSeedFromParam`; `windDayFromParam` accetta solo `calmo`, `brezza`, `forte` (via gli alias).
- **Aggancio più corto**: `applyWind` salva la vecchia cache key prima di sostituire l'hook (niente controllo `hasOwnProperty`); in `main.ts` il seme si legge con `windSeedFromParam`, `newWindSeed` sostituisce `nextWindSeed`, la freccia di debug usa `classList.toggle` al posto del flag `windArrowShown`.
- **Profili**: restano i 6 di `config.ts` (pino, ulivo, latifoglia, siepe, oleandro, erba), ognuno usato da piante presenti; il legno usa lo stesso profilo senza tremolio foglie. Le ombre col vento restano solo sui 4 pini che proiettano sul campo: gli ulivi sono fuori dal muro e non aggiungono ombre sul campo (la specifica lo permette).
- **Verifiche**: `tests/wind.test.ts` aggiornato (10 test), `npm test` 426/426, `npm run build` pulito. Prova browser headless: terra 59 mesh col vento e 16 pini con depth material col vento; erba 4 ciuffi + 4 sprig; nessun errore shader né GL; uniform reali del modulo usato da `main.ts`: `uTime` 20,05 s (relativo), media 6,85 + raffica 4,15 m/s, freccia «Vento: forte · 10.0 m/s».
- **Cosa non coprono test e prova browser**: il giudizio visivo (raffica in un video di 20 s, ombre dei pini che seguono la chioma, ampiezza del movimento, velocità percepita) e il costo reale su TV/GPU. Serve una prova a occhio.

## V2: indumenti fase A (30/12)

Cosa è stato fatto:

- **`CLOTH` in `src/config.ts`**: 6 zone (orlo maglia davanti/dietro, manica destra/sinistra, gamba destra/sinistra), frequenza 2,75–3,8 Hz per maglia e maniche e 4,8–5 Hz per i pantaloncini, smorzamento 0,42–0,46; pesi massimi 0,35 busto e 0,7 maniche; onda 2,8 mm. Limiti di spostamento: orlo 2,8 cm, busto 0,98 cm, manica 1,46 cm, pantaloncini 2,5 cm (dentro i 3 / 1 / 1,5 / 2,5 cm della specifica).
- **`src/render/clothWeights.ts`** (nuovo, puro): `clothWeights` calcola `aCloth` (0..1) e la zona. Il riferimento pelle viene dalle mani (la faccia resta il ripiego, così i capelli non lo sporcano); classificatore pelle per cromaticità + rosso dominante; esclusi testa, mani, piedi, sotto la caviglia; maniche sulla metà alta dell'osso Arm (0,7), avambracci solo per le maniche lunghe (0,455 verso il polso), pantaloncini/pantaloni lungo UpLeg e Leg, orlo maglia nella fascia dell'osso Hips (1) e busto/schiena 0,35. Anche `clothLocalOffset` (metri → unità locali) e `clothDebugColor`.
- **`src/render/clothSprings.ts`** (nuovo, puro): `stepClothSprings` con 6 molle smorzate (semi-implicito, sotto-passi a 1/120 s, tetti su posizione, velocità e accelerazione) spinte da vento relativo (vento − velocità), inerzia dell'accelerazione locale cambiata di segno e ritardo di rotazione (yaw + torsione busto); `windToModel` porta il vento negli assi del modello. Restituisce l'ampiezza dell'onda proporzionale alla velocità relativa.
- **`src/render/clothShader.ts`** e **`src/render/cloth.ts`** (nuovi): al caricamento campiona la texture base (GLB con `flipY = false`), calcola i pesi, aggiunge `aCloth`, `aClothZone`, `aClothPos`, e inserisce dopo `#include <skinning_vertex>` lo spostamento = molla × peso + onda che scorre; la componente lungo la normale viene tolta se entra nel corpo; i metri diventano unità locali con `length(modelMatrix[0].xyz)` (GLB quantizzati/scalati). `setupCloth` gira **prima** che il modello entri nel gruppo scalato/ruotato: `SkinnedMesh.getVertexPosition` include già la trasformazione del gruppo, quindi dopo `root.add` veniva applicata due volte (trovato e corretto nella prova browser).
- **Aggancio**: `human.ts` crea `human.cloth`; `player.ts` passa velocità locale, vento del mondo, yaw e torsione del busto e azzera le molle su reset/ripristino replay; `main.ts` passa lo stesso vento (zero indoor) ai due giocatori in partita e replay. Qualità: fase A su tutti i livelli (costo basso: 6 molle e vertex shader).
- **Vista debug `?debug=stoffa`**: colora i pesi con un materiale a colori per vertice su entrambi i giocatori e su ogni modello scelto nel creatore.
- Limite: è un'illusione da camera di gioco (nessuna piega vera, nessuna collisione con capsule).

Controlli:

- `npm test`: **438/438** (`tests/v2.test.ts` 12 test: zone/pesi/esclusioni, riferimento pelle, conversione cm→unità locali, colori debug, limiti e frequenze, fermo calmo, corsa, frenata, rotazione, stabilità con dt diversi e scatti, vento→assi modello, shader e agganci).
- `npm run build` (`tsc --noEmit` + Vite): pulito.
- Prova browser (Edge headless + CDP, dev server):
  - `?debug=stoffa&vento=calmo&seedmeteo=1`, terra: giocatore 3732 vertici con peso (zone 486/547/304/342/1038/1015), avversaria 7201 (1037/2794/193/17/1561/1599); materiale `MeshBasicMaterial` con colori per vertice su entrambi (96 e 89 colori di zona); nessun errore shader o di console.
  - Creatore con `?debug=stoffa`: percorsi tutti e 6 i modelli (Teenager, Uomo in maglietta, Pugile, Atleta, Ragazza in felpa, Donna in maglione); anteprima renderizzata con colori di peso visibili in tutti (pixel con zone rosse, verdi, gialle, blu/ciano).
  - `PlayerView.update` reale con loop fermato: fermo = 0,0003 m; corsa 7 m/s = orlo −2,1 cm, pantaloncini −1,56/−1,69 cm, maniche −1,5 cm, onda 2,8 mm; frenata = richiamo in avanti fino a +2,1 cm; vento 5 m/s da fermo = orlo +2,1 cm in avanti; uniform molle aggiornati.
  - Tutti i 6 GLB: shader normale compilato e renderizzato senza errori, chiave `...|cloth-a`, pesi colorati in debug.
- Non verificato a occhio: il movimento in partita reale (corsa, frenata, servizio), l'assenza di buchi o compenetrazioni, la resa dalla camera TV e gli fps su TV/telefono. Da provare a mano: `?debug=stoffa` su giocatore, avversaria e creatore; poi partita normale correndo e frenando (maglia e pantaloncini si muovono indietro in corsa e in avanti in frenata), da fermo con `?vento=calmo` quasi nulla, pelle/testa/scarpe ferme, ogni personaggio scelto, indoor.

## V3: meteo variabile, cielo pulito e nuvole (30/12)

Cosa è stato fatto:

- **Cielo pulito**: `public/sky/day.hdr` torna Kloofendal 43d Clear (Poly Haven CC0, 2K, 6.141.844 byte, 5,86 MB; credito in `assets/CREDITS.md`); sole misurato 42,9° / 36,2°, rotazione −23,8° → azimut mondo 60,0°; `SKIES.grass` aggiornato (background 0,55, environment 0,45, esposizione 0,90, chiave 60°/42,9° colore 0xfff8e6 2,6). `skySunDir` dà la direzione del sole della foto. `tests/sky.test.ts` aggiornato ai nuovi valori misurati, senza togliere controlli (file, budget 16 MB, allineamento sole–chiave, tono, veli).
- **Meteo** (`WEATHER` in `src/config.ts`, `src/sim/weather.ts` puro): `weatherAt(seed, t)` deterministico e continuo; stati sereno 0,05–0,20 / poco nuvoloso 0,25–0,45 / nuvoloso 0,50–0,80; durata 120–360 s, transizione 30–90 s smoothstep; stato successivo casuale (mai uguale, pesato dalla giornata); giornata serena/instabile/ventosa dal seme; nuvole nella stessa direzione del vento a terra (stesso seme) e velocità 10–20 m/s × 0,85/1/1,3 (minimo 8,5 > 8 del giorno forte). `weatherFor` mette a zero copertura e velocità indoor; `weatherModeFromParam` legge `?meteo=sereno|nuvoloso|variabile`.
- **Campo nuvole condiviso** (`CLOUDS`, `src/sim/cloudField.ts` puro): texture rumore RGBA 128 px tileabile e deterministica (R cumuli, G veli, B variazione), copia 64 px (metà risoluzione) per bassa, campionamento bilineare CPU uguale al filtro GPU, UV piano nuvole, soglia 0,85→0,10 con la copertura, deriva uv = velocità × tempo / 950 m; `copertoSole` = media su centro + 8 direzioni attorno al sole (6°) su copia addolcita 16 px dello stesso campo; la luce è mediata sugli ultimi 4,5 s (13 campioni). `sunCoverSmoothed` = 0 per hard e indoor.
- **Cupola nuvole** (`src/render/cloudDome.ts`): sfera BackSide raggio 650 m che segue la camera, sfuma all'orizzonte, non scrive profondità; shader con 2 strati su alta/ultra (cumuli lenti + veli alti, scala 1,85 e deriva più rapida), 1 strato su media e bassa; bassa anche mesh a metà segmenti (325 contro 1225 vertici) e texture 64 px; bordo illuminato verso il sole, bagliore vicino al sole, colori bianchi in sereno, grigi in copertura, scuri e leggeri (opacità 0,42) su hard.
- **Luce** (`src/render/weatherLight.ts`): solo erba e terra (chiave = sole): chiave 100% → 30% (specifica 25–40%), colore caldo → 0xe2ecf8 neutro/freddo, `scene.environmentIntensity` 100% → 115% (mappa HDRI mai rigenerata), esposizione +7% (5–8%), `shadow.radius` 2 → 5, nebbia azzurra → grigio-azzurra (0x8fa2b6 erba, 0x9aa8b8 terra), sfondo ×0,90; transizione 4,5 s dal campione `copertoSole`. Cemento (fari) e indoor invariati.
- **Aggancio** (`src/main.ts`): `?meteo=` con il seme del vento (`?seedmeteo`), tempo partita `dbgT` (uguale in replay: stesso cielo e stessa luce registrati), `weatherView.update` + `applyWeatherLight` prima del render, qualità via callback (`weatherView.setQuality`), stato di debug `window.weather`; senza `seedmeteo` il seme cambia a ogni partita.
- **Bug ciuffi d'erba corretto** (`src/render/nature.ts`): il GLB quantizzato (posizioni 0..16383, scala nodo ~6,1e-5) veniva usato senza la matrice del nodo: i 5600 ciuffi erano enormi (riquadro ±7,7 km, 3,6 km in alto) e una coltre verde copriva il cielo del Club del giardino. Ora la geometria viene clonata con `applyMatrix4(m.matrixWorld)`: riquadro ±20,8 m, ciuffi bassi sul prato.

Controlli:

- `npm test`: **445/445** (`tests/v3.test.ts` 7 test: determinismo/limiti/continuità/ordine casuale, `?meteo` e indoor zero, direzione/velocità nuvole e semi diversi, texture tileabile/metà risoluzione/UV/opacità, `copertoSole` e transizione 2–5 s, miscela luce e nessuna rigenerazione della mappa, agganci cielo/qualità/ciuffi; `tests/sky.test.ts` aggiornato alla HDRI pulita).
- `npm run build` (`tsc --noEmit` + Vite): pulito (solo avviso chunk >500 kB già presente).
- Prova browser (Edge headless + CDP, dev server, 480×270):
  - erba `?meteo=sereno&seedmeteo=7`: copertura 0,16; `copertoSole` 0 → chiave 2,6 colore fff8e6, ombra 2, esposizione 0,90, ambiente 0,45, nebbia b4cde6; cupola visibile, texture 128, 1225 vertici; schermata cielo pulito azzurro con cumuli bianchi e sole.
  - erba `?meteo=nuvoloso&seedmeteo=6` (fino a `copertoSole` 0,856): copertura 0,687; chiave 1,041 (×0,40), colore e6eef6, ombra 4,57, esposizione 0,954 (×1,06), ambiente 0,508 (×1,128), nebbia 95a9be; cielo grigio coperto; a `copertoSole` 1 (seed 7, t = 10,1): chiave 0,78 (×0,30), colore e2ecf8, ombra 5, esposizione 0,963 (×1,07), ambiente 0,517 (×1,15), nebbia 8fa2b6.
  - terra `?meteo=nuvoloso&seedmeteo=2` (0,856): copertura 0,664; chiave 1,384 (×0,401), colore e6e9ee, ombra 4,57, esposizione 0,996, ambiente 0,542, nebbia a9afb6; schermata con nuvole grigie.
  - cemento `?seedmeteo=7` (variabile, 0,404): chiave 3,3 colore f2f7ff, ombra 2, esposizione 1, ambiente 0,16, nebbia a8523a invariati; cupola opacità 0,42, nuvole scure leggere sul tramonto; campo blu invariato.
  - indoor `?seedmeteo=7`: copertura 0, velocità 0, cupola nascosta, chiave 1,8, ambiente 0,55, esposizione 1,02, nebbia 0a0f1c invariati.
  - qualità (e callback `quality.set('alta')`): bassa texture 64 px / 325 vertici / 0 veli; media 128 / 1225 / 0; alta e ultra 128 / 1225 / 1 (due strati).
  - modulo reale nel browser: seme 42 in 10 minuti → sereno e poco nuvoloso (2 stati); indoor 0; `sunCoverSmoothed` 0,046 ms/frame; due semi 101/202 → giornata serena / poco nuvoloso 0,361 contro instabile / sereno 0,171; nessun errore console o shader (solo favicon.ico 404, preesistente).
  - costo cupola in headless software (480×270, media): 335,2 ms/frame con materiale visibile contro 333,7 ms senza = **+0,4%** (un solo disegno in più; il frame assoluto è lento perché software). Alta/ultra a due strati e fps reali su TV/telefono non misurati.
- Non verificato a occhio: transizione reale di 10 minuti con cambio stato, movimento continuo delle nuvole, due partite di seguito, fps su TV con GPU vera. Da provare a mano.

## V4: ombre delle nuvole sul campo (30/12)

Cosa è stato fatto:

- **Config** (`CLOUD_SHADOWS` in `src/config.ts`): `maxDark` 0,7 (sotto nuvola piena resta il 30% della luce diretta, = `WEATHER.light.keyMin`), piano nuvole `slopeScale × tileMeters` = 123,5 m (lo stesso della cupola), `minSunY` 0,12, penombra `edgeSoftness` 0,24 centrata sul bordo della nuvola in cielo, gradi: bassa 0 (spenta), media 1 (texture 64 px, ombra più semplice), alta/ultra 2 (128 px).
- **Campo puro** (`src/sim/cloudField.ts`): `cloudShadowUV(x, z, sole, deriva)` = (punto + piano × sole.xz / max(sole.y, minSunY)) / 950 − deriva: la nuvola che copre il sole nel cielo è la stessa che ombreggia l'origine del campo. `cloudShadowOpacity` = rampa smoothstep larga 0,24 centrata sul bordo della nuvola; `cloudShade` = 1 − 0,7 × opacità (1 senza sole, indoor, copertura 0). Stesso rumore R, stessa soglia e stessa deriva della cupola; deterministico.
- **Bug deriva V3 corretto** (`src/sim/weather.ts`, `src/sim/cloudField.ts`): la deriva ruotava con la direzione istantanea del vento a terra e dopo qualche minuto l'intero spostamento accumulato scorreva di lato a centinaia di m/s (salto 0,699 in 0,1 s a t≈526 s). Ora `Weather.direzioneNubiBase` è la direzione base del seme e `cloudDrift` punta lì a velocità esatta `velocitaNubi`; il vento a terra continua a oscillare ±30° attorno a essa (`direzioneNubi` invariata, test V3 verdi).
- **Helper** (`src/render/cloudShadow.ts`, dopo la revisione): uniform condivisi (`uCloudShTex/Drift/Sun/Coverage/Strength`); `applyCloudShadow(mat)` concatena gli `onBeforeCompile` esistenti (usura erba/terra, stoffa, vento) e la cache key; nel vertex `vCloudWPos` dopo `#include <worldpos_vertex>` (skinning, istanze, batching); nel fragment, dopo `#include <lights_fragment_end>`, moltiplica SOLO `reflectedLight.directDiffuse` e `directSpecular` (ambiente intatto) e campiona solo se `uCloudShStrength > 0,001`. Il codice GLSL è costruito una volta sola all'avvio (costanti di modulo, non funzioni); la texture del campo viene creata solo quando serve con `cloudTexture` di `cloudDome.ts` (condivisa con la cupola). `createCloudShadows` espone solo `attach`, `setQuality`, `update`, `level`, `patched`: `level` (0 spento, 1 metà risoluzione, 2 piena) decide texture e forza; niente texture costruite su cemento e indoor. Collega la scena (119 materiali standard/physical in partita: terreno, spalti, alberi, pubblico, giocatori, palla) e aggiorna le uniform dal meteo e dal tempo partita (stessa ombra nei replay). Solo erba e terra; cemento (fari) e indoor mai.
- **Niente doppio scurimento** (`src/render/weatherLight.ts`): `weatherLightMix(spec, surface, cover, cloudShadow)` con ombra attiva lascia `keyMul` = 1 (chiave al 100%: la luce diretta cala per pixel sotto le nuvole); con l'ombra spenta (bassa) resta il calo globale V3 al 30%. Ambiente, esposizione, colore, ombra morbida, nebbia e sfondo seguono ancora `copertoSole`.
- **Aggancio** (`src/main.ts`): `createCloudShadows`, `cloudShadows.attach(stage.scene)` dopo il caricamento di venue, giocatori e pubblico, `setQuality` nel callback qualità, `cloudShadows.update(weatherNow, dbgT, weatherSun)` prima di `applyWeatherLight`; il sole della foto (`weatherSun`) è calcolato una volta sola all'avvio (prima era ricalcolato a ogni fotogramma). Nessun campo ombra duplicato in `window.weather`: la vista `window.cloudShadows` espone `level` e `patched`.

Controlli:

- `npm test`: **452/452** (`tests/v4.test.ts` 7 test: config/limiti, deriva fissa, campo puro e avvezione, bordo sul campo/continuità/limpido contro coperto, luce senza doppio calo, helper shader e concatenazione, aggancio e gradi).
- `npm run build` (`tsc --noEmit` + Vite): pulito (solo avviso chunk >500 kB già presente).
- Prova browser dopo la revisione (Edge headless + CDP, dev server, 480×270):
  - erba alta variabile seme 14, loop reale: t 2,78 → copertura 0,690, `copertoSole` 0,226, keyMul 1, ambiente 0,4653, esposizione 0,9142, raggio ombra 2,68, `cloudShadows` livello 2, 119 materiali, nessun errore GL.
  - scatti con post e TAA stabilizzato (30 fotogrammi, luce meteo V3 con keyMul 1), luminanza dell'erba a bande: t 1,5 (schiarita, campo al sole) 102,6 (100–113); t 8 (ombra piena) 92,8 (71–101); t 12 (bordo attraverso il campo: mappa pura 38 caselle al sole, 56 in ombra) metà lontana 91–101, metà vicina 112–114. Stesso disegno della mappa pura (t 1,5 tutto ≥ 0,9; t 8 quasi tutto < 0,4; t 12 sinistra al sole, destra in ombra con penombra).
  - numeri puri (invariati): variazione massima 0,206 in 0,1 s, 0,014 a t≈500 s dopo la correzione della deriva; il bordo percorre i 36 m di campo più margine in 4,24 s nel caso più lento (nuvole 8,5 m/s) e 1,4–3,6 s nei casi tipici; sereno media 0,978, nuvoloso media 0,649 (min 0,300, max 1,000).
  - qualità e venue: bassa nuvoloso seme 2 → livello 0, 119 materiali, keyMul 0,947 a `copertoSole` 0,076 (resta il calo globale V3), 0 errori; terra alta seme 14 → livello 2, 132 materiali, keyMul 1, ambiente 0,5178, esposizione 0,9745, 0 errori; cemento nuvoloso → livello 0, 102 materiali, chiave/ambiente/esposizione/nebbia invariati (keyMul 1), 0 errori; indoor → livello 0, 79 materiali, valori invariati (keyMul 1), 0 errori.
  - unico avviso del compilatore D3D (X3595, ciclo con istruzioni di gradiente) comparso sui passi del post (N8AO) alla prima pagina alta; lo shader delle ombre non ha cicli e non dà errori né avvisi.
- Non verificato: fps con GPU vera (costo: 1 campione di texture per pixel illuminato, solo su media/alta/ultra), resa a occhio in partita per 10 minuti, terra e replay a occhio (aggancio e stessa ombra coperti dai test e dal tempo partita). Da provare a mano.

## Revisione V4 (30/12)

- **Helper più corto** (`src/render/cloudShadow.ts`, 192 → 151 righe): il GLSL è costruito una volta all'avvio (costanti di modulo) invece che a ogni materiale; `createCloudShadows` espone solo `attach`, `setQuality`, `update`, `level`, `patched` (via `active`, `strength`, `coverage`, `textureSize`, ridondanti); un solo `level` (0/1/2) decide se l'ombra è accesa e quale texture usare; le texture si creano solo quando servono (nessuna su cemento/indoor/bassa) con `cloudTexture`, ora condivisa con `cloudDome.ts` (prima `dataTexture` era duplicata).
- **Campo puro** (`src/sim/cloudField.ts`): una sola rampa `ramp(n, lo, larghezza)` per `cloudOpacity` e `cloudShadowOpacity` (stessa formula di prima, stessi valori).
- **Aggancio** (`src/main.ts`): tolti i 5 campi ombra duplicati da `weatherState` (la vista `window.cloudShadows` dà livello e materiali); `weatherSun` (sole della foto) calcolato una volta all'avvio invece che a ogni fotogramma; `initialTier` calcolato una volta.
- **Test**: `tests/v4.test.ts` adeguato alla superficie ridotta (il test dello shader legge ora il codice prodotto dall'hook reale invece delle funzioni esportate); stessi controlli, 452/452 verdi, build pulita.
- **Cosa resta fuori dai test e dalla prova headless**: la compilazione reale del GLSL è coperta solo dalla prova browser (nessun errore; shader concatenato con usura/stoffa/vento compilato), non da un test automatico; fps e resa a occhio su TV/telefono restano da provare a mano.

## V5: bandiere, teloni, ombrelloni, palme, polvere, suoni (30/12)

Cosa è stato fatto:

- **Config e formule pure** (`WIND_PROPS` in `src/config.ts`, `src/sim/windProps.ts` nuovo): bandiera (afflosciata fino a 0,6 m/s, distesa da 4 m/s; onda al bordo libero fino a 0,22 m, nulla sotto 1 m/s; frequenza 1,6 → 4,2 Hz), telone (rigonfiamento 1–4 cm), ombrellone (vibrazione max 2,5 cm), rete (fremito max 2,5 mm, specifica 2–3 mm), polvere rossa (soglia 3 m/s, max 0,07 folate/s = una ogni ~14 s), volume vento (max 0,30; indoor sempre 0). `WIND_PROPS.palm` = altezza 1,72, stelo 0,4 / fronde 0,6 / punta 0,35.
- **Shader condiviso** (`src/render/windProps.ts` nuovo): `applyPropWind` concatena gli `onBeforeCompile` esistenti, inietta gli uniform di vento e `windSpeedAt()` (stessa formula di `windAt`, generata in `windShader.ts` con gli stessi periodi/pesi di `WIND`); `flagWindGlsl` (istanze, direzione `uWindDir`, afflosciamento), `tarpWindGlsl` (attributo `aTarp` = metri lungo il telo + peso 0 su pali, fondo e corrimano), `umbrellaWindGlsl` (peso per raggio: palo fermo), `palmWindGlsl` (peso `(y/1,72)²`: stelo appena, fronde forti, punta), `netWindGlsl` (peso per altezza: nastro in cima, corda bassa quasi ferma). Tutto a zero con vento zero (indoor).
- **Oggetti**: `flags.ts` riscritto con InstancedMesh per cella d'atlas (a cemento 4 celle × 7 = 28 bandiere; tolta l'onda fissa cotta nei vertici); `tarps.ts` aggiunge `aTarp` e l'hook; `courtside.ts` aggancia ombrelloni e foglie della palma (vaso, monstera, giudici e panchine no); `netMesh.ts` aggancia corde, nastro e striscia (velo lontano no); `bowl.ts` chiamata aggiornata.
- **Polvere** (`effects.ts`, `footDust.ts`): i granelli seguono il vento (0,3 per tutti) e le folate di polvere seguono il vento (0,55); sulla terra, raramente, una piccola folata rossa parte da un punto a caso del campo (`dustPuffRate`), bassa e allungata lungo il vento.
- **Suono** (`tools/audio-venues.mjs`, `tools/make-audio.mjs`, `src/audio/mix.ts`, `game-audio.ts`): nuovo giro `wind_loop` (6 s, sintetizzato da noi: rombo basso + fruscio di foglie, CC0), sprite rigenerato (38 suoni, 51,63 s); `windAudioLevel(surface, speed)` dà il volume dallo stesso vento; il loop gira sempre e sfuma con la raffica; indoor 0.
- **Aggancio** (`src/main.ts`): `fx.update(..., windNow)` in partita e replay; `audio.tick(..., wind: |windNow|)`.

Controlli:

- `npm test`: **456/456** (`tests/v5.test.ts` 4 test; `tests/audio.test.ts` aggiornato a 38 suoni con `wind_loop`); `npm run build` pulito.
- Prova browser (Edge headless + CDP, dev server, 960×540):
  - cemento vento forte, alta: 4 InstancedMesh `bowl-flags` × 7 istanze con chiave `|windprop-flag|cloud-shadow-1`; telone `|windprop-tarp|cloud-shadow-1` con attributo `aTarp`; ombrellone `|windprop-umbrella|cloud-shadow-1`; palma: foglie `|windprop-palm|cloud-shadow-1`, vaso solo `cloud-shadow-1`; monstera, giudici e panchine senza hook vento; rete corde/nastro/striscia `|windprop-net|cloud-shadow-1`, velo senza hook; 80 programmi, 0 errori GL; audio sbloccato: `amb hard`, volume vento 0,242.
  - cemento vento calmo: volume vento 0,0002 (quasi muto), 0 errori.
  - erba vento forte variabile alta: stessi hook più ombra nuvole V4 concatenata, nessun errore; volume vento 0,147.
  - indoor vento forte: nessuna bandiera, palma agganciata ma vento zero, monstera ferma, volume vento 0.
  - schermate guardate (cemento, erba): nessun artefatto; le bandiere sono in cima al catino, fuori dalla camera TV, quindi non viste a occhio.
- Non verificato: movimento a occhio di bandiere, teloni, ombrelloni, palme, rete e polvere; ascolto del giro vento/foglie; fps su TV/telefono. Da provare a mano.

## Revisione V5 (30/12)

- **Shader e formule più corti** (`src/render/windProps.ts`, 128 → 121 righe; `src/sim/windProps.ts`, helper `unit(speed, full)` per le tre risposte lineari): tolto `normalize(uWindDir)` (è già unitario), tolto il fremito verticale della bandiera (una sola onda laterale), la rete si muove solo di lato (un seno, 2,5 mm), la palma legge l'altezza dalla config (via `HEIGHT.palm!`); l'espressione della raffica in `windShader.ts` è una sola, usata da `windVertexGlsl` e `windSpeedGlsl` (output di `windVertexGlsl` invariato).
- **Config**: un solo blocco palma (`WIND_PROPS.palm` con `height`, tolto `WIND.profiles.palm`); telone con `speedMin`/`speedMax` (0,7–1,6 m/s) al posto di `travel`, stessa velocità d'onda.
- **Agganci**: rete: il velo lontano (MeshBasicMaterial, pochi pixel a 8+ m) non è più agganciato (un programma in meno: 80 → 79 su cemento); polvere: tolto `windK` per particella (un solo accoppiamento 0,3 per tutti i granelli), `footDust.gust` senza parametro `k` (sempre 3 granelli); teloni: `tie` calcolato una volta; bandiere: tolto `castShadow = false` (già il default).
- **Test**: `tests/v5.test.ts` adeguato ai token nuovi e all'assenza del velo agganciato; stessi confini (bandiera, telone, ombrellone e rete dentro i limiti, palma, polvere, audio); 456/456 verdi, build pulita.
- **Prova browser ripetuta** dopo la revisione (cemento forte/calmo, indoor): stessi hook e attributi, velo senza hook, 0 errori GL, 79 programmi; volume vento 0,144 (forte), 0,0003 (calmo), 0 (indoor). Erba non ripetuta: gli stessi hook sono già provati con `cloud-shadow-1` concatenato su cemento.
- **Bastano test e prova browser?** Sì per formule, limiti numerici, iniezione di uniform/shader, concatenazione con ombra nuvole e hook esistenti, aggancio nel sorgente, sprite audio, compilazione GLSL vera in partita, volume del vento per forte/calmo/indoor e assenza di errori GL. No per la resa: non dicono se il movimento si vede bene dalla TV (afflosciamento e onda della bandiera, rigonfiamento del telone, frange dell'ombrellone, fronde della palma, fremito della rete), se il giro vento/foglie suona bene, se la folata rossa sulla terra è rara ma visibile, né gli fps su TV/telefono. Serve una prova a occhio e orecchio di 2–3 minuti (`?superficie=cemento&vento=forte&seedmeteo=14` contro `vento=calmo`, una partita su terra) e fps misurati sulla TV.

## V6: vento sulla pallina (30/12)

Cosa è stato fatto:

- **Forza dell'aria** (`src/sim/ball.ts`): `acceleration(v, w, wind?)`, `step(..., wind?)` e `stepWithNet(..., wind?)` accettano un vento opzionale; resistenza e Magnus si calcolano sulla velocità relativa `v − vento`. Senza vento (o con vettore zero) i risultati sono identici a prima, verificato con uguaglianza esatta.
- **Scala No / Leggero / Reale** (`WIND_BALL` in `config.ts`: 0 / 0,35 / 1; `windBallScale` e `windBallModeFromParam` in `sim/wind.ts`): indoor sempre 0; spento di default.
- **Un solo vento per palla, IA, mira e previsioni**: lo stato partita ha il dato semplice `wind: { seed, day, scale } | null` (`BallWindSpec`), campionato con `ballWindAt` (palla) e `ballWindFn` (previsioni). `matchShots.ts` (mira e `ballView`), `shot.ts` (risolutore con vento e tempo `t0`), `ai.ts` (`predictArrival`/`predictLanding` con vento e tempo), `autoMove.ts`, `autoDepth.ts`, `intent.ts` e `match.ts` passano lo stesso campo. Test: il risolutore con vento fa cadere la palla sul bersaglio sotto lo stesso vento, e previsione e volo reale coincidono al millimetro.
- **Replay**: il vento nello stato è dato semplice, così gli snapshot della cronologia (`structuredClone`) lo copiano. Con una funzione dentro lo stato il gioco si fermava al primo passo (`DataCloneError` nella cronologia replay): trovato con la prova browser, corretto con il dato semplice e aggiunto un test di regressione su `saveMatch`/`loadMatch`.
- **Impostazione e freccia**: riga «Vento sulla palla» nel menu Impostazioni (No / Leggero / Reale, default No, salvata con le altre impostazioni) e parametro `?ventopalla=no|leggero|reale`; freccia piccola nel punteggio (`#sb-wind`, tessera gialla «Vento ▲» accanto al tempo, visibile in partita quando l'effetto è attivo e il vento è almeno 0,15 m/s, ruotata verso la direzione del vento; nascosta se spento, indoor o calma).
- **`main.ts`**: `syncBallWind()` imposta `match.wind` da seme, giornata e scala; chiamata all'avvio, al cambio impostazioni e a ogni nuova partita; `hud.setWind(ballWind ? windNow : null)` ogni fotogramma.

Controlli:

- `npm test`: **461/461** (`tests/v6.test.ts` 5 test: vento zero identico, testa/coda/laterale, risolutore + previsioni + volo coerenti, partita deterministica + snapshot replay, impostazione/menu/freccia); `tests/menu.test.ts` aggiornato per la nuova riga; `npm run build` pulito.
- Prova browser (Edge headless, dev server, 960×540), 4 casi:
  - cemento forte `?ventopalla=reale`: `match.wind = { seed: 14, day: 'forte', scale: 1 }`, rapporto col campo di vento 1; freccia visibile («Vento 7,4 m/s», ruotata −56,6°); menu Impostazioni mostra «Vento sulla palla Reale»; 0 errori e 0 eccezioni; schermata guardata: tessera «Vento ▼» visibile in partita sopra il punteggio.
  - leggero: scala 0,35, rapporto 0,35, freccia visibile, riga «Leggero».
  - spento (default): `match.wind = null`, freccia nascosta, riga «No».
  - indoor forte con reale: `match.wind = null`, freccia nascosta, riga «Reale».
- Non verificato: effetto a occhio sulla traiettoria in una partita vera (vento forte contro calmo), sensazione con la freccia, fps. Da provare a mano.

## Revisione V6 (30/12)

- **Previsioni più semplici** (`ai.ts`): `predictArrival` e `predictLanding` non prendono più vento e tempo come ultimi parametri (arrivavano a 10 parametri): li leggono dalla vista (`v.wind`, `v.windT`, ora in `FlightView`). Tolti gli argomenti extra da `ai.ts`, `autoMove.ts`, `autoDepth.ts`, `intent.ts`; `AutoMoveView` porta già vento e tempo.
- **Niente stato doppio** (`main.ts`): tolta la variabile `ballWind`; `match.wind` è l'unica fonte (impostata da `syncBallWind`, letta da `hud.setWind(match.wind ? windNow : null)`).
- **Casi tolti**: `netAir` torna senza vento e tempo (non usato con vento; il solver usa `sampleFlight`); `predictBounce` li tiene perché serve al test del risolutore.
- **Test**: `tests/v6.test.ts` aggiornato ai nuovi controlli (la vista porta il vento; niente argomenti extra in autopilota e aggancio; niente stato doppio in `main.ts`); `npm test` 462/462 verdi (comprende un test nuovo non mio arrivato dalle modifiche LAN in corso nella stessa cartella), `npx tsc --noEmit` pulito, `npm run build` pulito.
- **Prova browser ripetuta** dopo la revisione (dev server ora HTTP, 4 casi): reale (scala 1, freccia visibile, riga «Reale»), leggero (0,35, riga «Leggero»), spento (null, freccia nascosta, riga «No»), indoor (null, freccia nascosta, riga «Reale»); 0 eccezioni, 0 errori GL.
- **Bastano test e prova browser?** Sì per uguaglianza col vento zero, effetto di testa/coda/laterale, coerenza risolutore/previsioni/volo, determinismo, snapshot del replay, impostazione/menu/freccia, aggancio nel sorgente e assenza di eccezioni in partita. No per la sensazione di gioco: non dicono se lo spostamento della palla è credibile con vento forte o «leggero», se la freccia si legge dal divano, né gli fps. Da provare a mano.

## Suoni veri (30/12)

Cosa è stato fatto:

- **Registrazioni reali** (`assets/audio/real/*.wav`, 32 voci, 960 KB): colpi (perfetto, buono, debole, slice), rimbalzi per superficie, nastro e rete, passi per superficie, tre applausi. Tagliate dalle anteprime HQ di Freesound (18 registrazioni), portate a 32 kHz mono 16 bit con dissolvenze, normalizzate e compresse leggermente (tanh) per riavvicinare il corpo dei suoni sintetici; le varianti «debole» derivano dai colpi reali (velocità 0,86×, passa-basso 900 Hz), i rimbalzi indoor dal rimbalzo reale su cemento (0,94×, passa-basso 3,2 kHz). Licenze verificate sulle pagine Freesound il 30/12/2026: 16 registrazioni CC0 1.0, 2 CC BY 4.0 (NovaSoundTechnology per lo scricchiolio indoor, CGEffex per il boato grande); autori, titoli e link in `assets/CREDITS.md`.
- **Anelli sintetizzati invariati** (`tools/audio-venues.mjs`): ambienza dei quattro stadi, `wind_loop` e `music_indoor` restano nostri (CC0); il riverbero del Palazzetto resta la coda sintetica in `game-audio.ts`.
- **Generatore** (`tools/make-audio.mjs`, 141 righe): legge i 32 clip reali e li unisce ai 6 anelli sintetizzati; sprite di 38 suoni, 52,58 s; rigenera `public/audio/tennis.wav/.ogg/.m4a` e `src/audio/sprite.ts`.
- **Volumi** (`src/audio/mix.ts`, `src/audio/game-audio.ts`): nuovo `stepLevel(surface, speed)` con guadagni per superficie (`STEP_GAIN`: terra 0,8, indoor 0,8, cemento 1,05, erba 1,1) perché i clip reali hanno corpi diversi; passi 0,17 + 0,036·v, tetto 0,45. Colpi: perfetto 0,92, buono 0,84 (era 0,78), debole 0,68, slice 0,68; rimbalzi 0,6 + 0,4·k (tetto 1,0); nastro 0,85, rete 0,8; applausi normalizzati a RMS 0,085/0,085/0,10 con i volumi per stadio invariati (0,65/0,82/0,95).

Controlli:

- `npm test`: **464/464** (`tests/audio.test.ts` nuovo test: ogni voce one-shot dello sprite coincide campione per campione con `assets/audio/real/<nome>.wav`; `tests/audioMix.test.ts` nuovo test su `stepLevel`/`STEP_GAIN`); `npx tsc --noEmit` pulito; `npm run build` pulito.
- Prova browser (Edge headless, dev server HTTP, 960×540): `window.audio.stats()` dopo un tasto vero → `loaded: true`, `unlocked: true`, `reverbOn: true`; chiamati 4 colpi (perfetto/buono/debole/slice), 8 rimbalzi (2 per superficie), nastro e rete, 5 passi su tutte le superfici, 3 applausi: contatori aggiornati, ambienza cambiata hard → indoor → hard, 0 eccezioni e 0 errori di console.
- Non verificato: l'ascolto a orecchio (bilanciamento, realismo, volume dei passi e del pubblico in partita, sovrapposizione fra suoni). Il browser headless conferma solo caricamento e riproduzione senza errori. Da provare a mano.

## Revisione suoni veri (30/12)

Cosa è stato trovato e corretto:

- **Nastro doppio** (`cord0`): il primo taglio partiva 15 ms prima del colpo principale e prendeva un piccolo attacco precedente (picco principale a 45 ms). Ritagliato dalla stessa registrazione (Freesound 788265, da 3,540 s): attacco singolo pulito, picco a 15 ms, 0,42 s, rms 0,052.
- **Varianti sbilanciate**: misurando l'RMS, alcune voci della stessa famiglia differivano di 5–7 dB (`hit_p0` 0,158 contro `hit_p1` 0,080 e `hit_p2` 0,093; `hit_w0` 0,095 contro `hit_w1` 0,056; passi hard 0,032/0,060, erba 0,026/0,057, indoor 0,036 contro lo scricchiolio 0,086). Portate tutte allo stesso RMS di famiglia: colpi perfetti 0,100, colpi deboli 0,065, passi hard 0,048, erba 0,045, indoor 0,045 (compressione morbida dove il picco restava, calo di guadagno dove serviva). Nessun clip, bordi a zero, componente continua ≤ 0,004; durate, picchi e spettri invariati.
- **Volumi in un solo posto** (`src/audio/mix.ts`): spostati lì anche i livelli di colpi, rimbalzi e rete: `SHOT_LEVEL` (perfetto 0,92, buono 0,84, debole 0,68, slice 0,68), `bounceLevel(strength)` (0,6 + 0,4·k, tetto 1), `NET_LEVEL` (nastro 0,85, rete 0,8), oltre a `stepLevel`/`STEP_GAIN` aggiornato (cemento 1,0, terra 0,75, erba 1,15, indoor 1,15). `game-audio.ts` chiama solo queste funzioni.
- **Crediti** (`assets/CREDITS.md`): tolta la frase confusa sul «corpo dei rimbalzi»; aggiunti i ritocchi di livello; titoli esatti `.wav` e modifiche per le due voci CC BY. Licenze ricontrollate il 30/12 sulle pagine Freesound: 16 CC0 1.0 e 2 CC BY 4.0 (NovaSoundTechnology 698409, CGEffex 99966), tutte corrispondenti a titoli, autori e link in crediti.

Controlli:

- `npx tsc --noEmit` pulito; `npm test`: **465/465** (nuovo test su `SHOT_LEVEL`, `bounceLevel`, `NET_LEVEL`; aggiornato quello su `STEP_GAIN`); `npm run build` pulito.
- Prova browser ripetuta (Edge headless, dev server HTTP): audio caricato e sbloccato, 4 colpi, 8 rimbalzi, nastro e rete, 5 passi, 3 applausi, 0 eccezioni e 0 errori di console.

Bastano test, build e prova browser? Per la parte meccanica sì: verificano che lo sprite contenga esattamente i 32 clip reali, che i suoni non siano muti o a fondo scala, che gli anelli siano intatti, che i livelli e i passi rispettino l'ordine e i tetti, che tutto compili e che Howler carichi e riproduca lo sprite senza errori. No per l'ascolto: nessun test dice se i volumi suonano giusti, se il nastro sembra davvero il nastro, se lo scricchiolio indoor è fastidioso o se il boato copre il gioco. Serve una prova a orecchio sul PC/TV:
  1. partita su cemento: colpi perfetti, buoni, deboli e slice (volume e varietà);
  2. rimbalzi sulle quattro superfici e passi (terra più piena, erba più secca, indoor con scricchiolio);
  3. palla sul nastro e sulla rete;
  4. applausi dopo uno scambio corto e dopo uno lungo;
  5. volume generale e convivenza con vento e ambienza.
