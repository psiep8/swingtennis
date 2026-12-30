# Banco G1 — lisci del bot tastiera con il ciclo del colpo nuovo

Generato da `tools/bench-g1.mjs` il 2026-12-30. Seme 2, 60 partite per difficoltà, 4 superfici a giro, 1 set, Arcade.

Bot tastiera del banco (`tools/bench/matches.mjs`, `runLisci`): tiene premuto il tasto del colpo partendo `holdS` secondi prima del rilascio ideale, rilascia con un errore casuale gaussiano (σ 22 ms, massimo ±60 ms) intorno al momento ideale di rilascio (`t*`), corre con le frecce verso la linea della palla, potenza, tipo di colpo e mira casuali. Motore: `src/sim/intent.ts` + `src/sim/match.ts` (preparazione, comando armato, aggancio, swing automatico).

| Difficoltà | Partite | Colpi tentati | Contatti | Lisci | Lisci % | Raggiungibili | Non risposte | Lisci su raggiungibili | Bersaglio | Perfetto / Buono / Debole | Palle avversarie raggiunte |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Facile (easy) | 60/60 | 2621 | 2445 | 176 | 6,7% | 2474 | 45 (1,8%) | 45/2474 (1,8%) | < 3% | 1276 / 1160 / 9 | 76,2% |
| Normale (normal) | 60/60 | 4920 | 4391 | 529 | 10,8% | 4305 | 14 (0,3%) | 14/4305 (0,3%) | < 8% | 2270 / 2093 / 28 | 76,8% |
| Reale (hard) | 60/60 | 10906 | 9101 | 1805 | 16,6% | 8933 | 105 (1,2%) | 105/8933 (1,2%) | — | 8664 / 412 / 25 | 75,2% |

Definizioni (le stesse di G0): «colpo tentato» = swing partito con una palla avversaria in arrivo (ritorni di servizio compresi; conta anche lo swing automatico); «liscio» = tentativo che non tocca la palla; «palla raggiungibile» = palla avversaria che il giocatore, da dove si trova quando l'avversario colpisce, può raggiungere in tempo con la legge dei passi dei tasti (accelerazione della superficie, 7 m/s, 0,15 s di reazione) e che arriva nel riquadro di contatto in altezza; «lisci su raggiungibili» = lisci diviso colpi tentati su palle raggiungibili. «Etichette» = esito dei colpi umani di scambio (finestre di rilascio: Facile ±100/±220 ms, Normale ±70/±160 ms, Reale ±45/±110 ms; tenuto premuto fino al momento ideale: al massimo Buono in Facile e Normale).

Limiti: il bot non usa le frecce in avanti/indietro (si muove solo di lato, come in G0) e non cancella mai la preparazione; la mira è lo stesso tasto delle frecce che dentro l'aggancio muove il mirino. I numeri valgono per questo bot, non per una persona.
