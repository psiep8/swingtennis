# Banco colpi — riepilogo (M0)

Generato da `tools/bench-shots.mjs` il 2026-12-29. Seme 1; 10000 colpi per superficie; 60 partite per modalità.
Definizioni: velocità di uscita = velocità orizzontale della palla (come il numero in HUD); top = rotazione attorno all'asse laterale in giri/min (positiva = top); altezza sopra la rete = quota della palla al passaggio su x = 0 meno l'altezza del nastro in quel punto (solo palle che superano la rete); tempo avversario = secondi dal colpo all'arrivo della palla al piano racchetta dell'avversario dopo il rimbalzo; distanza avversario = scostamento laterale dal centro del fondo campo; «entro 3 m dal fondo» = rimbalzo a x ≥ 8,885 m fra i colpi dentro.

## Prova delle 21 palle (108 km/h, stesso angolo)

Contatto a fondo campo (x = -11,885 m, y = 1,00 m), 30 m/s. Angolo scelto perché senza spin la palla cada a 23,2 m: **7,61°**.

| Spin (giri/min) | Tipo | Distanza (m) | Rimbalzo x (m) | Dentro |
| --- | --- | --- | --- | --- |
| -1000 | slice | 27,79 | 15,90 | no |
| -800 | slice | 26,91 | 15,02 | no |
| -600 | slice | 26,09 | 14,20 | no |
| -400 | slice | 25,10 | 13,21 | no |
| -200 | slice | 24,17 | 12,28 | no |
| 0 | flat | 23,22 | 11,33 | sì |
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

Controlli: senza spin 23,22 m; 3000 top **17,21 m**; 1000 slice 27,79 m (fuori).

## Picchi delle clip dei colpi (`public/mocap/strokes.json`)

Differenze fra fotogrammi consecutivi (50 fps), valore al punto medio; tempi in secondi dall'impatto. Bacino = linea anche-anche, torace = linea spalle-spalle (piano orizzontale).

| Clip | Bacino °/s @ s | Torace °/s @ s | Mano km/h @ s | Racchetta km/h @ s | Separazione max ° @ s | Ordine dei picchi |
| --- | --- | --- | --- | --- | --- | --- |
| forehand | 456 @ -0,05 | 734 @ -0,05 | 31,1 @ 0,01 | 66,2 @ 0,03 | 41 @ 0,22 | pelvis > chest > hand > racket |
| backhand1 | 334 @ -0,05 | 406 @ -0,03 | 20,2 @ -0,01 | 53,1 @ 0,03 | 33 @ -0,08 | pelvis > chest > hand > racket |
| backhand2 | 371 @ -0,09 | 727 @ -0,03 | 18,5 @ -0,05 | 73,6 @ -0,01 | 46 @ 0,54 | pelvis > hand > chest > racket |
| serve | 366 @ -0,03 | 960 @ -0,01 | 39,6 @ 0,01 | 94,2 @ 0,01 | 55 @ 0,24 | pelvis > chest > hand > racket |
| smash | 334 @ -0,09 | 467 @ 0,01 | 26,6 @ 0,01 | 82,3 @ 0,05 | 37 @ 0,22 | pelvis > chest > hand > racket |
| volleyFh | 271 @ -0,07 | 404 @ -0,05 | 25,9 @ -0,03 | 67,5 @ 0,01 | 39 @ 0,12 | pelvis > chest > hand > racket |
| volleyBh | 258 @ -0,55 | 326 @ -0,53 | 23,9 @ 0,01 | 54,0 @ 0,01 | 59 @ -0,14 | pelvis > chest > hand > racket |

## Andature mocap (`public/mocap/gait.json`): gambe e copertura

Copertura = velocità massima che i piedi possono seguire (`RUN_MAX_CADENCE` × la velocità registrata; M2: 1,3×). Contatto = distanza stinco-stinco o piede-piede sotto 5 cm; incrocio = caviglia sinistra oltre 5 cm a destra della destra.

| Clip | Velocità (m/s) | Copertura (m/s) | Min stinco-stinco (cm) | Min piede-piede (cm) | Fotogrammi in contatto | Fotogrammi incrociati |
| --- | --- | --- | --- | --- | --- | --- |
| walkBack | 0,58 | 0,75 | 20,4 | 16,6 | 0/60 | 0/60 |
| jogBack | 1,06 | 1,38 | 19,0 | 17,7 | 0/34 | 0/34 |
| walkRight | 0,51 | 0,66 | 19,2 | 17,8 | 0/59 | 0/59 |
| walkLeft | 0,51 | 0,66 | 19,2 | 17,8 | 0/59 | 0/59 |
| jogLeft | 1,52 | 1,98 | 24,8 | 26,4 | 0/38 | 0/38 |
| jogRight | 1,52 | 1,98 | 24,8 | 26,4 | 0/38 | 0/38 |
| jogFwd | 5,70 | 7,41 | 22,2 | 43,6 | 0/47 | 0/47 |
| sprintFwd | 8,60 | 11,18 | 21,0 | 48,5 | 0/34 | 1/34 |
| walkFwd | 0,96 | 1,25 | 18,8 | 30,4 | 0/68 | 0/68 |
| idle | 0,00 | 0,00 | 55,6 | 65,5 | 0/126 | 0/126 |

## Colpi di scambio (simulati, per superficie)

Miscela dei colpi del giocatore-bot: topspin 51,2%, slice 25,3%, flat 17,5%, lob 3,1%, drop 3,0%.

| Superficie | Colpi | Dentro | Rete | Lungo | Largo | Velocità uscita km/h p50 (p25–p75) | Top giri/min p50 (p25–p75) | Sopra rete m p50 (p25–p75) | Volo s p50 | Dopo rimbalzo km/h p50 (p25–p75) | Tempo avv. s p50 (p25–p75) | Dist. avv. m p50 | Entro 3 m dal fondo |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| hard | 10000 | 92,7% | 0,3% | 6,6% | 0,4% | 84,4 (73,7–96,0) | 2483 (-1623–2483) | 0,64 (0,28–1,01) | 0,82 | 47,9 (38,4–54,5) | 1,02 (0,85–1,23) | 1,60 | 55,5% |
| clay | 10000 | 92,3% | 0,4% | 6,7% | 0,5% | 84,3 (73,8–96,0) | 2483 (-1623–2483) | 0,64 (0,29–1,02) | 0,82 | 47,4 (35,3–53,8) | 1,02 (0,86–1,24) | 1,60 | 54,9% |
| grass | 10000 | 92,7% | 0,3% | 6,5% | 0,5% | 84,4 (73,8–96,5) | 2483 (-1623–2483) | 0,63 (0,26–1,00) | 0,82 | 48,7 (40,3–55,3) | 1,01 (0,85–1,23) | 1,67 | 54,7% |
| indoor | 10000 | 92,8% | 0,5% | 6,2% | 0,6% | 84,3 (74,0–96,0) | 2483 (-1623–2483) | 0,64 (0,28–1,01) | 0,82 | 48,2 (39,1–54,7) | 1,02 (0,85–1,23) | 1,66 | 54,9% |

### Per tipo di colpo

| Superficie | Colpo | n | Dentro | Velocità km/h p50 | Top giri/min p50 | Sopra rete m p50 | Tempo avv. s p50 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| hard | topspin | 5116 | 93,6% | 89,5 | 2483 | 0,68 | 0,96 |
| hard | slice | 2525 | 92,2% | 72,1 | -1623 | 0,49 | 1,27 |
| hard | flat | 1749 | 88,8% | 96,9 | 573 | 0,46 | 0,91 |
| hard | lob | 309 | 97,1% | 28,1 | 1146 | 7,78 | 3,01 |
| hard | drop | 301 | 97,7% | 40,0 | -1146 | 0,21 | — |
| clay | topspin | 5084 | 93,4% | 89,1 | 2483 | 0,68 | 0,95 |
| clay | slice | 2525 | 91,0% | 72,0 | -1623 | 0,49 | 1,32 |
| clay | flat | 1773 | 88,9% | 97,1 | 573 | 0,43 | 0,92 |
| clay | lob | 301 | 98,0% | 27,6 | 1146 | 7,86 | 3,07 |
| clay | drop | 317 | 98,4% | 40,3 | -1146 | 0,15 | — |
| grass | topspin | 5033 | 93,8% | 89,6 | 2483 | 0,68 | 0,95 |
| grass | slice | 2560 | 92,1% | 72,4 | -1623 | 0,48 | 1,23 |
| grass | flat | 1783 | 88,5% | 97,6 | 573 | 0,42 | 0,90 |
| grass | lob | 296 | 97,6% | 28,1 | 1146 | 7,69 | 3,04 |
| grass | drop | 328 | 97,9% | 40,6 | -1146 | 0,13 | — |
| indoor | topspin | 5072 | 94,3% | 89,5 | 2483 | 0,69 | 0,95 |
| indoor | slice | 2604 | 91,7% | 71,8 | -1623 | 0,51 | 1,26 |
| indoor | flat | 1747 | 88,3% | 97,3 | 573 | 0,41 | 0,90 |
| indoor | lob | 310 | 99,0% | 29,0 | 1146 | 8,03 | 3,10 |
| indoor | drop | 267 | 96,3% | 39,6 | -1146 | 0,22 | — |

## Partite intere contro l'IA (difficoltà normal, 1 set)

| Modalità | Partite | Punti | Punti vinti | Colpi scambio (senza servizio) p50 (p25–p75) | Colpi nel punto (con servizio) p50 (p25–p75) | Metri umano/punto p50 (p25–p75) | Metri IA/punto p50 (p25–p75) | Palle avversarie raggiunte | Raggiunte in scambio |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Telefono (autopilota, colpo al picco) | 60/60 | 2493 | 68,4% | 3,00 (2,00–4,00) | 4,00 (3,00–5,00) | 7,62 (4,76–11,18) | 11,93 (8,10–13,97) | 75,9% | 74,1% |
| Tastiera (frecce laterali, tieni e rilascia) | 60/60 | 3133 | 40,0% | 1,00 (1,00–2,00) | 3,00 (2,00–3,00) | 2,88 (1,59–4,70) | 9,56 (3,00–12,57) | 50,3% | 45,4% |

| Modalità | Velocità a −0,4 s / impatto / +0,4 s (m/s, p50) | Colpi larghi (≥ 3 m/s a −0,4 s) | Velocità all'impatto nei colpi larghi m/s p50 (p25–p75) | Qualità p50 |
| --- | --- | --- | --- | --- |
| Telefono | 1,31 / 0,15 / 3,75 | 846 (19,3%) | 2,77 (2,45–3,54) | 0,67 |
| Tastiera | 0,93 / 0,00 / 0,00 | 63 (2,7%) | 0,07 (0,01–0,81) | 0,67 |

Slittamento del piede piantato (M2, misura reale): i piedi mostrati a schermo (gambe dei colpi mocap, gambe mocap della corsa, gambe procedurali del motore di passi, con le stesse regole di player.ts: corpo girato verso la palla, preparazione del colpo ignorata mentre si corre, gambe del colpo con la dissolvenza di 0,12 s fra clip e passi) sono seguiti nello spazio del campo a 60 Hz. Un piede è piantato quando la caviglia sta entro 2 cm dalla caviglia più bassa; se resta piantato tra due campioni, lo spostamento orizzontale è slittamento. «Passi oltre 1 cm» = appoggi con più di 1 cm di slittamento totale; «campioni piantati in movimento» = campioni piantati con il piede che scorre oltre 5 cm/s. Non sono contati i tratti in scivolata (posa forzata) né i salti di reset (palla fuori gioco, salti di tempo). Le gambe mocap sono misurate nelle coordinate della clip (il retargeter riscala le proporzioni del personaggio: non modellato); la dissolvenza di 0,12 s fra corsa e posa del colpo e quella fra corsa e passo (fuori dai colpi) non sono modellate; le gambe della clip del colpo in piedi sono misurate come sono (il loro piccolo movimento a bassa velocità entra nel conto). Contatti gambe / incroci / minima distanza stinco-stinco: misurati sulle gambe mostrate (frameLegGap sul fotogramma disegnato: gambe della clip del colpo, gambe procedurali del motore di passi, incrocio fra le due fonti), a 60 Hz, in gioco, fuori da scivolate e salti; contatto = distanza sotto 5 cm, incrocio = caviglia sinistra oltre 5 cm a destra della destra. M2 (28/12/2026): i piedi piantati stanno fissi nello spazio del campo anche quando il corpo si gira verso la palla (passi di perno, un piede alla volta); il largo atterraggio dello split step resta largo e rientra solo con passi veri; la presa del piede dipende dalla superficie (FOOT_SLIP in config.ts: presa in m/s²: terra 6, erba 10, cemento 14, indoor 15; scivolamento per m/s² oltre la presa: terra 0,13, erba 0,02, cemento 0,005, indoor 0,004), quindi la terra scivola molto più delle altre superfici e alza polvere. Lo slittamento per superficie è nella tabella «Per superficie» (cm per metro e cm per appoggio: la terra è la più scivolosa in entrambe le modalità per appoggio; per metro, in tastiera, sta in testa erba perché si muove più piano, con passi più corti).

| Modalità | Metri corsi | Metri slittati | cm per metro corso | Appoggi (piedi piantati) | Slittamento per appoggio medio cm | Slittamento max per appoggio cm | Passi oltre 1 cm | Campioni piantati in movimento | Contatti gambe | Incroci | Min stinco-stinco cm | Campioni gambe (60 Hz) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Telefono | 23316,1 | 4222,95 | 18,11 | 70258 | 5,96 | 198,8 | 27690 (39,4%) | 25,3% | 2647 | 1602 | 1,6 | 807207 |
| Tastiera | 11177,6 | 3938,41 | 35,23 | 41395 | 7,56 | 128,1 | 21796 (52,7%) | 38,6% | 964 | 4502 | 1,9 | 678195 |

| Modalità | Sopra rete, palle dentro m p50 (p25–p75) | Sopra rete, tutte le palle che passano m p50 (p25–p75) | Colpi dentro entro 3 m dal fondo | Colpi dentro | Top giri/min (colpi top) p50 (p25–p75) | Giri/min (tutti i colpi) p50 (p25–p75) |
| --- | --- | --- | --- | --- | --- | --- |
| Telefono | 0,77 (0,51–1,03) | 0,76 (0,51–1,03) | 54,8% | 3741 | 2483 (2483–2483) | 2483 (-1623–2483) |
| Tastiera | 0,80 (0,48–1,19) | 0,78 (0,47–1,16) | 52,6% | 1834 | 2483 (2483–2483) | 2483 (-1623–2483) |

Colpi del giocatore-bot (l'avversario gioca quasi solo top e palloncini):

| Modalità | Colpi totali | Top | Taglio | Piatto | Palloncino | Smorzata | Servizio |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Telefono | 5745 | 2255 (39,3%) | 1098 (19,1%) | 766 (13,3%) | 130 (2,3%) | 133 (2,3%) | 1363 (23,7%) |
| Tastiera | 4137 | 1210 (29,2%) | 594 (14,4%) | 418 (10,1%) | 55 (1,3%) | 77 (1,9%) | 1783 (43,1%) |

### Per superficie

| Modalità | Superficie | Partite | Punti | Colpi scambio p50 | Raggiunte | Metri umano/punto p50 | Impatto colpi larghi m/s p50 | Slittamento piedi cm/m | Slittamento per appoggio cm |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Telefono | hard | 15 | 740 | 3,00 | 74,6% | 8,12 | 2,76 | 16.96 | 5.7 |
| Telefono | clay | 15 | 410 | 2,00 | 83,6% | 7,02 | 1,09 | 29.15 | 8.2 |
| Telefono | grass | 15 | 570 | 2,00 | 75,6% | 7,99 | 2,77 | 16.05 | 5.3 |
| Telefono | indoor | 15 | 773 | 3,00 | 74,4% | 7,63 | 3,42 | 16.78 | 5.7 |
| Tastiera | hard | 15 | 978 | 2,00 | 57,8% | 3,16 | 0,02 | 33.10 | 7.7 |
| Tastiera | clay | 15 | 693 | 1,00 | 36,9% | 3,16 | 1,12 | 37.87 | 7.6 |
| Tastiera | grass | 15 | 608 | 1,00 | 33,0% | 2,10 | 0,70 | 39.13 | 6.7 |
| Tastiera | indoor | 15 | 854 | 2,00 | 57,9% | 3,03 | 0,01 | 34.38 | 7.8 |

## File

- `shots-<superficie>.csv`: un riga per colpo (10.000 per superficie).
- `matches-points.csv`: una riga per punto (tutte le partite).
- `matches-hits.csv`: una riga per colpo di scambio del giocatore-bot.
- `summary.json`: tutti i numeri di questo riepilogo, in forma leggibile da programma.
