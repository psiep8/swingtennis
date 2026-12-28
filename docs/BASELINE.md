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

Fase M2 di `docs/MOVIMENTO-REALE.md` (priorità P2). Banco completo rifatto (`node --experimental-strip-types tools/bench-shots.mjs --out=docs/bench`, 407,1 s su questo computer). M2 tocca solo animazione e banco, non la simulazione: `matches-points.csv`, `matches-hits.csv` e `shots-*.csv` sono identici a M1; cambiano solo `summary.json`/`summary.md` (slittamento, gambe, copertura delle andature). I 297 test esistenti non sono stati toccati; 6 test nuovi in `tests/m2.test.ts` (303 in tutto).

## Cosa è cambiato

- **Split step** (`src/render/anim.ts`, `src/render/poses.ts`): `HOP_TIME` da 0,24 a **0,15 s** e nuova costante `HOP_LIFT` = 0,04 m (4 cm, dentro i 3–5 cm di §2.1). Parte all'impatto avversario (quando `incoming` diventa vero, come prima), alza il corpo di 4 cm e allarga i piedi in atterraggio (±0,1 rad di roll); tolto il piegamento extra delle ginocchia in volo, che abbassava il bacino.
- **Andature procedurali** (`src/render/poses.ts`): sopra i 4 m/s laterali (dove prima c'erano passi incrociati in avanti) c'è un passo laterale più largo e veloce, con i piedi mai incrociati; lo sprint in avanti sopra il 70% della velocità massima (4,55 m/s) ha falcata più lunga, frequenza più alta, ginocchio più alto e busto più inclinato.
- **Anti-intreccio** (nuovo `src/render/legs.ts`; `legGap`/`spreadLegs` in `anim.ts`; `frameLegGap`/`keepFeetApart` in `legs.ts`): misura della distanza stinco-stinco e piede-piede (soglia 5 cm, come il banco) e dell'incrocio delle caviglie. Sull'andatura procedurale, se i piedi scendono sotto 6 cm o si incrociano, `spreadLegs` sposta l'appoggio (roll esterno delle due gambe) finché restano distanti e nell'ordine giusto. Sui frame mocap fusi (direzione + velocità) `keepFeetApart` sposta caviglia e punta di quel tanto che basta.
- **Andatura mocap entro la copertura** (`src/render/mocapRun.ts`, `src/render/player.ts`): `RUN_MAX_CADENCE` da 2 a **1,3** (§2.5: cambio clip prima di superare 1,3× la velocità registrata); l'andatura procedurale subentra esattamente dove i piedi mocap non coprono più la velocità (peso del mocap da 1 a 0 fra 1,0× e 1,3×; prima restava sopra 0 fino a 2,6× mentre la clip andava al massimo a 2× → slittamento). Anche dentro il colpo le gambe di corsa sono usate solo con il peso dell'andatura (`withLegs` × `r.weight`).
- **Banco** (`tools/bench/matches.mjs`, `tools/bench/probes.mjs`, `tools/bench/report.mjs`): la stima di slittamento usa lo stesso peso del gioco (anche dentro il colpo); la copertura delle andature è `RUN_MAX_CADENCE` × velocità registrata.

## Parametri (`src/render/anim.ts`, `src/render/mocapRun.ts`)

| Parametro | M1 | M2 | Riferimento |
| --- | ---: | ---: | --- |
| Durata split step (`HOP_TIME`) | 0,24 s | 0,15 s | §2.1: circa 0,15 s |
| Altezza split step (`HOP_LIFT`) | ~9 cm | 4 cm | §2.1: 3–5 cm |
| Cadenza massima clip mocap (`RUN_MAX_CADENCE`) | 2× | 1,3× | §2.5: cambio clip prima di 1,3× |
| Copertura jog laterale (jogLeft/Right, 1,52 m/s) | 3,04 m/s | 1,98 m/s | — |
| Copertura jogFwd / sprintFwd | 11,4 / 17,2 m/s | 7,41 / 11,18 m/s | — |
| Distanza minima fra le gambe (guardia) | — | 5 cm (+1 cm di margine) | §2.5 / P2 |

## Numeri: M1 → M2 (banco completo, 60 partite per modalità, seme 1)

| Grandezza | M1 | M2 |
| --- | ---: | ---: |
| Slittamento piedi, telefono (stima): cm per metro corso | 14,48 | **0** |
| Metri slittati / episodi (telefono) | 2.810,6 m / 12.803 | **0 m / 0** |
| Slittamento medio / max m/s (telefono) | 1,35 / 6,84 | **0 / 0** |
| Metri corsi con andatura mocap (telefono) | 19.409,9 | 4.744,2 |
| Slittamento piedi, tastiera: cm per metro corso | 56,57 | **0** |
| Contatti gambe / incroci (telefono) | 0 / 0 | 0 / 0 |
| Min stinco-stinco / piede-piede (telefono) | 18,7 / 16,6 cm | 18,7 / 16,6 cm |
| Campioni gambe a 60 Hz (telefono / tastiera) | 336.406 / 0 | 150.224 / 0 |

Le partite sono identiche a M1 (2268 punti telefono, 71,6% vinti, raggiunte 77,8%, impatto larghi p50 2,76 m/s; tastiera 3330 punti, 66,8% raggiunte): l'animazione non entra nella simulazione.

- **Fatto quando**: slittamento sotto 1 cm → **0 cm per metro** nella stima del banco (prima 14,48 cm/m): la clip mocap non viene mai riprodotta oltre la propria copertura, quindi nel tratto mocap i piedi restano fermi come nella ripresa; sopra la copertura si usa l'andatura procedurale (shuffle laterale largo fino a 4 m/s, poi shuffle più veloce non incrociato; corsa e sprint in avanti). Contatti tra gambe ridotti almeno del 90% rispetto alla prima misura → **0 contatti e 0 incroci** (M0: 0 contatti, 20 incroci; −100%).
- I metri corsi con andatura mocap scendono da 19.410 a 4.744 perché il mocap ora si usa solo dove copre (laterale fino a 1,98 m/s, camminata indietro fino a 1,38, jog indietro fino a 1,38, avanti fino a 7,41).

## Non fatto o non verificato in M2

- **Inertialization**: non fatta. Le dissolvenze fra pose restano lineari (`mixFrames`, `ease`).
- **Blocco del piede con IK nel rig three.js**: non fatto. Lo slittamento è tolto alla radice (mocap mai oltre la copertura, poi andatura procedurale) e l'anti-intreccio sposta caviglia e punta nei frame, ma l'IK a due ossa sullo scheletro three.js e la misura diretta del piede piantato nel rendering (impronte) non ci sono.
- **Andature laterali e sprint da 100STYLE** (§4): non importate (servono download, verifica della licenza e rigenerazione di `gait.json`); le andature nuove sono procedurali.
- **Primo passo dalla gamba opposta dopo l'atterraggio** (§2.1): non implementato; l'atterraggio largo sì.
- **Split step sopra le clip mocap**: quando arriva la palla il salto usa la posa procedurale (come prima); non c'è salto sommato alla clip mocap.
- **Giudizio visivo a 0,25×** (split step, shuffle, sprint, incroci, passaggio mocap → procedurale): da fare nel browser; verificato solo con test e banco in Node.
- TV e telefono veri, latenza: non verificati.
