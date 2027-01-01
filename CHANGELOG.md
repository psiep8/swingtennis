# Changelog — SwingTennis

Le versioni numerate del gioco, dalla più recente. La versione corrente è in `src/version.ts` (la stessa in `package.json`); le regole sono in `docs/VERSIONE.md`.

## [0.2.0] — 01/01/2027

Versione di partenza del piano G9 (`docs/PIANO-G9.md`): tutto ciò che è entrato dopo la 0.1.0, fino all'atleta nuovo fatto in Blender.

- Atleta nuovo fatto in Blender (MPFB): uomo e donna adulti con scheletro unico (59 ossa), stessa posa di riposo per mesh, vestiti e scheletro, massimo 4 ossa per vertice, 4 shape key (altezza, peso, muscolo, viso), tre livelli di dettaglio (alta, media, bassa) e parti intercambiabili (corpo, capelli, maglia, pantaloncini, scarpe).
- Atleta nuovo predefinito in campo (uomo il giocatore, donna l'avversaria), con `?atleta=base` per i vecchi modelli; 8 pose estreme provate in Blender e provini in azione nel gioco (`docs/g8/`).
- Eliminati `poseFix.ts` e `bodyMask.ts`: il gioco non modifica più i vertici della mesh.
- TAA spento (niente scie); gradazione broadcast e profondità di campo leggera su alta/ultra.
- Meteo e vento (cielo, nuvole, ombre sul campo, vegetazione mossa, pallina con vento spento di default) e indumenti con molle.
- 32 suoni veri CC0/CC BY al posto dei suoni sintetizzati; mix ripulito.
- Mira, braccia in corsa, atterraggio dello split-step e recupero rifiniti; movimento reale M0–M7, modalità Reale, replay e viste.
- Rinomina del progetto in SwingTennis, sito nuovo in anteprima, tabellone a schede aggiornato su terra ed erba.
- 494 test automatici (erano 287 nella 0.1.0).

## [0.1.0] — 28/12/2026

Prima versione numerata: il gioco com'è dopo la Tappa 13.

- Quattro superfici: cemento, terra, erba, indoor (Palazzetto notturno).
- Quattro viste (Lontana, Media, Vicina, POV occhi), Regia TV e replay al rallentatore.
- Quattro livelli di qualità (bassa, media, alta, ultra) con scelta automatica.
- Telefono come racchetta: accoppiamento con codice QR, colpi con i sensori di movimento, scivolate come riserva, vibrazione e suono.
- Uno o due giocatori, ognuno con il proprio telefono; pausa automatica se un telefono si scollega.
- Menu TV all'avvio e a fine partita, da tastiera o dal telefono; personaggio personalizzabile.
- Stadi, pubblico, luci e audio sintetizzato; nessun nome o marchio reale.
- 287 test automatici (`npm test`) e build con `npm run build`.
