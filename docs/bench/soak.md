# Prova di durata M7 — IA contro IA (migliaia di colpi)

Generato da `tools/soak.mjs` il 2026-12-29. Seme 7; 3 partite per ogni cella (modalità × difficoltà × superficie), 1 set, difficoltà easy, normal, hard; 96.6 s.
Totale: **144 partite**, **6582 punti**, **20673 colpi** (3,14 per punto), 841,2 minuti di partita simulati.

## Tenuta (controlli a ogni passo di simulazione)

| Controllo | Esito |
| --- | --- |
| Numeri non finiti (palla, giocatori, IA, tempo) | 0 |
| Palla fuori dai limiti mentre il punto è in gioco (|x| > 45 m, |z| > 25 m, y > 25 m o y < −1 m) | 0 |
| Punti oltre 2 minuti di palla viva | 0 |
| Servizi che non partono entro 20 s | 0 |
| Motivi di fine punto sconosciuti | 0 |
| Partite non finite (limite 30 minuti simulati) | 0 |
| Punto più lungo (s) | 50,90 |
| Attesa del servizio più lunga (s) | 2,83 |
| Palla: |x| massimo (m) | 21,35 |
| Palla: |z| massimo (m) | 9,52 |
| Palla: altezza massima (m) | 23,18 |
| Partita più lunga (min) | 18,2 |
| **Esito** | **tutti i controlli superati** |

## Per modalità e difficoltà

| Modalità | Difficoltà | Partite | Punti | Colpi | Colpi/punto | Punti vinti umano | Ace | Doppi falli | Vincenti | Fuori | Rete | Colpi scambio p50 (p25–p75) | Punto più lungo s | Partita più lunga min |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Telefono | easy | 12/12 | 351 | 1118 | 3,19 | 84,6% | 11,1% | 0,0% | 74,1% | 14,8% | 0,0% | 2,00 (1,00–3,00) | 15,68 | 5,4 |
| Telefono | normal | 12/12 | 458 | 2204 | 4,81 | 70,1% | 6,3% | 0,0% | 73,6% | 20,1% | 0,0% | 3,00 (2,00–4,00) | 35,79 | 10,9 |
| Telefono | hard | 12/12 | 722 | 4054 | 5,61 | 51,5% | 4,8% | 0,0% | 68,8% | 26,3% | 0,0% | 3,00 (1,00–5,00) | 50,90 | 18,2 |
| Tastiera | easy | 12/12 | 658 | 1564 | 2,38 | 54,1% | 20,8% | 0,0% | 65,7% | 13,5% | 0,0% | 1,00 (1,00–2,00) | 10,89 | 10,6 |
| Tastiera | normal | 12/12 | 632 | 1704 | 2,70 | 40,8% | 17,6% | 0,0% | 69,0% | 13,4% | 0,0% | 1,00 (1,00–2,00) | 14,58 | 10,0 |
| Tastiera | hard | 12/12 | 434 | 1202 | 2,77 | 27,6% | 16,8% | 0,0% | 72,4% | 10,8% | 0,0% | 1,00 (1,00–2,00) | 16,67 | 5,6 |
| Telefono Reale | easy | 12/12 | 344 | 768 | 2,23 | 85,2% | 42,2% | 0,9% | 48,8% | 8,1% | 0,0% | 1,00 (0,00–2,00) | 10,64 | 4,0 |
| Telefono Reale | normal | 12/12 | 651 | 2145 | 3,29 | 56,2% | 9,4% | 0,5% | 76,5% | 13,7% | 0,0% | 2,00 (1,00–2,00) | 21,32 | 13,1 |
| Telefono Reale | hard | 12/12 | 626 | 2246 | 3,59 | 41,4% | 8,3% | 0,2% | 74,8% | 16,8% | 0,0% | 2,00 (1,00–3,00) | 23,42 | 12,6 |
| Tastiera Reale | easy | 12/12 | 578 | 980 | 1,70 | 65,1% | 59,7% | 2,6% | 34,4% | 3,3% | 0,0% | 0,00 (0,00–1,00) | 6,87 | 6,8 |
| Tastiera Reale | normal | 12/12 | 632 | 1458 | 2,31 | 42,9% | 23,9% | 0,3% | 65,3% | 10,4% | 0,0% | 1,00 (1,00–2,00) | 7,43 | 7,9 |
| Tastiera Reale | hard | 12/12 | 496 | 1230 | 2,48 | 32,1% | 22,8% | 0,6% | 68,3% | 8,3% | 0,0% | 1,00 (1,00–2,00) | 9,75 | 6,1 |

## Per modalità (tutte le difficoltà)

| Modalità | Partite | Punti | Colpi | Colpi/punto | Punti vinti umano | Colpi scambio media / p50 (p25–p75) | Ace | Doppi falli | Punto più lungo s | Partita più lunga min |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Telefono | 36/36 | 1531 | 7376 | 4,82 | 64,7% | 3,79 / 2,00 (1,00–4,00) | 6,7% | 0,0% | 50,90 | 18,2 |
| Tastiera | 36/36 | 1724 | 4470 | 2,59 | 42,6% | 1,56 / 1,00 (1,00–2,00) | 18,6% | 0,0% | 16,67 | 10,6 |
| Telefono Reale | 36/36 | 1621 | 5159 | 3,18 | 56,6% | 2,06 / 1,00 (1,00–2,00) | 15,9% | 0,4% | 23,42 | 13,1 |
| Tastiera Reale | 36/36 | 1706 | 3668 | 2,15 | 47,2% | 1,04 / 1,00 (0,00–2,00) | 35,7% | 1,2% | 9,75 | 7,9 |

## Per superficie

| Superficie | Partite | Punti | Colpi | Colpi scambio p50 | Punti vinti umano | Punto più lungo s |
| --- | --- | --- | --- | --- | --- | --- |
| hard | 36/36 | 1673 | 5793 | 2,00 | 50,3% | 50,90 |
| clay | 36/36 | 1592 | 4519 | 1,00 | 56,0% | 35,56 |
| grass | 36/36 | 1693 | 4662 | 1,00 | 53,3% | 23,71 |
| indoor | 36/36 | 1624 | 5699 | 2,00 | 50,1% | 42,59 |

Definizioni: colpi = tiri che partono dalla racchetta (servizi e colpi di scambio, umano e IA); colpi scambio = colpi nel punto senza il servizio; punti vinti umano = quota di punti vinti dal giocatore-bot (telefono: autopilota; tastiera: tasti con carica e rilascio). File: `soak.json` (tutti i numeri).
