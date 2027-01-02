# G9 — Stato dei codici

Stato di avanzamento del piano `docs/PIANO-G9.md`. Una riga per ogni codice del piano. **Le righe non si cancellano.**

## Legenda e regole

- **da fare**: non iniziato.
- **fatto**: implementato e controllato con una prova (test, screenshot, video o comando).
- **verificato**: funziona nel gioco ed è stato visto da occhi (provino, video o prova sul dispositivo vero). Test verdi da soli non bastano.
- Ogni riga porta la prova nell'ultima colonna. Se qualcosa è impossibile o manca uno strumento, si scrive qui e ci si ferma.
- Versione corrente: **0.2.0** (01/01/2027). Ramo di lavoro: **`g9`**. Punto di ritorno: tag **`v0.2.0`**.
- **Punto esatto a fine sessione (01/01/2027)**: fase **0.3.0** (REG, COD, UI) implementata sul ramo `g9`, più il secondo, il terzo e il **quarto giro UI** chiesti dall'autore: schermata di caricamento e stile critico in linea; riprese TV vere dei 4 venue in loop in Home/Sede; **anteprima viva e previsione reale in Gioca → Giornata** (meteo, vento e raffiche uguali alla partita); **menu centrale in vetro con sfocatura minima (2 px)**; font **Fraunces + Schibsted Grotesk**; **notte vera in partita** (cielo stellato, 4 torri con riflettori forti per ogni sede all'aperto, indoor invariato come luci) su tutte le 4 sedi; niente «Come la sede»; **layout stretto sotto 900 px** con QR in barra compatta in basso, mai sopra la scheda. Test e build verdi, scatti guardati con occhi; **quinto giro**: clip del menu con **venue vuota** (niente giocatori, palla, arbitro, giudici, raccattapalle né indicatori), **notte illuminata su tutto il campo** (luce artificiale diffusa, pubblico scurito, luci calde all'orizzonte), **orizzonte terra corretto** (banca del mare tinta di notte/tramonto, nuvole sfumate prima dell'orizzonte) e nuova **ripresa replay TV** alta dietro la base; **in attesa del sì dell'autore** per unione in `master`, versione 0.3.0, changelog e tag (V-4). La versione resta 0.2.0. Prossima fase dopo l'approvazione: **0.4.0** (GIO, CTL, IND).

## Prova della fase 0.4.0 (02/01/2027)

- **GIO-1 — Aiuto movimento (Pieno, Parziale, Manuale):**
  - Impostazioni → Comandi ha la voce «Aiuto movimento» (Pieno / Parziale / Manuale, predefinita Pieno, salvata in `swingtennis.ui.v1` con `src/app/settings.ts`). In `src/sim/match.ts` il livello `moveHelp` decide il movimento a ogni passo: **Pieno** = autopilota laterale + profondità (come prima col telefono), **Parziale** = autopilota solo laterale e profondità manuale, **Manuale** = nessun movimento automatico; `auto` resta il flag telefono/tastiera e i vecchi input senza `moveHelp` mantengono il comportamento di prima. Nuovi test `tests/gio1.test.ts` (5 test) e riga «Aiuto movimento» aggiornata in `tests/menu.test.ts`.
  - In Edge (Home → Impostazioni) la voce si vede e cambia da «Pieno» a «Parziale» salvando `moveHelp: partial`; in una partita avviata dal menu, con la stessa pallina diritta sul giocatore, con **Pieno** il giocatore passa da x −12,35 a −8,26 e da z 1,6 a 2,11 (lato + avanti), con **Parziale** x resta −12,35 e z passa da 1,6 a 2,11 (solo lato). Schermate di Impostazioni e partita guardate; zero errori in console. **Manuale** verificato con i test di simulazione e il ciclo del menu.
  - Comandi: `npx tsc --noEmit` 0; `npm test` **524/524**; `npm run build` riuscita.
- **GIO-2 — Movimento realistico (reazione 0,20 s, accelerazione 6/7 m/s², velocità 5,5 m/s, frenata 8 m/s²):**
  - `src/config.ts`: `PLAYER.speed` e `PLAYER.auto.speed` 5,5 m/s, `auto.reaction` 0,20 s, `auto.accel` 6, `auto.accelPeak` 7 (per `splitBurst` 0,25 s), `auto.brake` 8; sprint joystick `PAD.sprintMul` 1,08 → 5,94 m/s (sotto 6). `src/sim/footwork.ts` (`limitPlanarAccel`, usato da `stepManual2D`, `stepAutoMoveAll` e dal ramo Parziale di `match.ts`): un solo tetto per tutto il piano in **ogni passo** — partenza, movimento misto (un asse spinge, l'altro frena) e frenata — sulla variazione vettoriale di velocità, pari al tasso più forte usato dagli assi in quel passo (6 m/s² normale, 7 m/s² durante lo split step, 8 m/s² in frenata, tasso di inversione in virata), più il tetto di velocità totale 5,5 m/s; così la diagonale non supera né 5,5 m/s né 8 m/s² (prima 10 m/s² nei misti e 11,31 m/s² in frenata diagonale). Arrivo (snap sul punto) e scivolata F9 restano con le loro curve di arresto. Dopo la revisione di `f23bac1`: in un passo limitato la posizione segue la velocità limitata ma resta tra il punto di partenza e il passo grezzo (che già rispetta i limiti), quindi non supera più il bordo campo (in Parziale con corsa diagonale al limite il giocatore usciva fino a 8,40 m invece di 8,20); lo snap di un asse resta fuori dal tetto di accelerazione e dallo spostamento dell'altro asse (prima lo snap di z a 8,20 frenava x da 5,30 a 3,85 m/s, ~350 m/s²), e i tasti manuali in diagonale (`stepManual2D`) fermano anche la posizione sul limite come `stepManual`. L'IA avversaria non cambia: usa i valori della difficoltà, non è un aiuto del giocatore.
  - Autopilota allineato al tetto (`src/sim/autoMove.ts`, `src/sim/autoDepth.ts`): quando servono entrambi gli assi i controller usano la curva di frenata condivisa (1/√2 per asse) e il tetto riparte la spinta in proporzione; `settleTime2D` simula lo stesso controllore limitato; `planStance` usa i tassi vivi (fatica, split step) e la velocità viva, e su palla corta continua a cercare la posizione indietro fino alla base invece di rinunciare; `applyPrediction` decide palla larga e punto di arresto con il piano a due assi solo quando la profondità è dell'autopilota (con i tasti di profondità premuti pianifica solo il lato).
  - Nuovo `tests/gio2.test.ts` (7 test): valori del muro, reazione misurata 0,204 s (nessun movimento prima di 0,20 s), picco 7 m/s² dopo lo split step e 6 m/s² normale, top speed 5,5 m/s e rampa 0,92 s dell'autopilota e dei tasti, frenata 8 m/s² e spazio di arresto 1,89 m. File a parte `tests/gio2limits.test.ts` (6 test, per tenere i file sotto ~300 righe): diagonale limitata in velocità nei tre aiuti, accelerazione totale in diagonale limitata a 6 m/s² nei tre aiuti e 7/6 m/s² con split step, movimento misto (un asse accelera, l'altro frena) limitato a 8 m/s² nei tre aiuti, frenata diagonale limitata a 8 m/s² (7,5 con la virata su cemento) con arresto in v²/(2·8) m in Manuale, autopilota Pieno su palla diagonale in arrivo entro 8 m/s² nei passi misti e di frenata, palla larga a 2,9 m dal giocatore al piano racchetta non raggiungibile; più i due test dalla revisione di `f23bac1`: corsa diagonale con i tasti che tiene i limiti di lato e di profondità nei tre aiuti (falliva sul codice vecchio con z fino a 8,397 m in Parziale) e snap di un asse che non frena l'altro asse nei tre aiuti (falliva sul codice vecchio: 350 m/s² su x allo snap di z); il filtro dello snap nel test dell'autopilota Pieno ora esclude solo l'asse che fa snap, non tutto il passo. Adeguati `tests/match.test.ts` (palla larga in allungo dentro la portata della racchetta, palle comode ancora a 0,7 m di lato) e il collaudo `src/sim/checkRally.ts` (lob più profondo, drop più morbida; scambio e passante ancora verdi; arresto di recupero del collaudo «scambio» con piede che rientra senza salti né slittamenti, `tests/strideStop.test.ts`).
  - In Edge (partita vera avviata con `?avvio=1&qualita=bassa&difficolta=normal`, `window.match`, verifica sulla versione `b1229a9` prima del tetto totale): a una palla in arrivo il primo movimento è a 0,204 s, spinta 7 m/s² poi 6 m/s², velocità mai oltre 5,5 m/s; nel ritorno a casa da bordo campo (z 8,2) la velocità arriva a 5,5 m/s (campo e posizione) a 0,917 s con accelerazione 6 m/s²; zero errori in console. Schermate guardate: partita all'avvio e partita in corsa verso la palla. Il tetto totale in ogni passo e l'allineamento dell'autopilota non sono stati rifatti in Edge: prove con i test e la build.
  - Comandi: `npx tsc --noEmit` 0; `npm test` **537/537**; `npm run build` riuscita.

## Prova della fase 0.3.0 (01/01/2027)

- **Settimo giro (01/01/2027, richieste dell'autore: clip del menu più leggere e senza dipendenza da AV1; togliere lo skyline finto da `hard-panorama`/`hard-giorno` e la torre da `grass-panorama`):**
  - **Clip H.264 MP4:** `tools/menu-videos.mjs` codifica 1920×1080, 30 fps esatti, 300 fotogrammi in **H.264 MP4** (`libx264` High@4.0, 2 passate a 3,5 Mbps, yuv420p, color range tv, primari/trasferimento/matrice BT.709, faststart, niente AV1); `src/ui/venues.ts` punta a `*-tv.mp4`; rimosse le 4 vecchie WebM AV1. Pesi: hard 4,20 MB, clay 4,40 MB, grass 4,36 MB, indoor 4,43 MB (~17,4 MB in totale, prima ~50 MB). `tests/sfondo.test.ts` aggiornato al nuovo formato (MP4 `ftyp`/`moov`/`avc1`, niente `av01`, max 6 MB per clip e 24 MB totali, niente WebM). Verificato con `ffprobe` (h264 High, 1920×1080, yuv420p tv, BT.709 completo, 300 fotogrammi, 30/1, 10 s) e con la riproduzione in Edge di tutte e 4 le clip e della Home (schermata guardata, zero errori); H.264 non richiede AV1 ed è letto da Chrome, Edge, Firefox e Safari.
  - **Miniature:** in `tools/menu-shots.mjs` la panoramica e la carta Giorno di hard usano una vista interna del catino (pos 0,20,26; look −4,2,−4; FOV 50) senza skyline; quelle di grass usano la camera replay `tv` senza torre in primo piano (sistemate anche `grass-giorno`). Rigenerate con `tools/menu-shots.mjs` + `tools/menu-webp.py` e guardate: `hard-panorama`, `hard-giorno`, `grass-panorama`, `grass-giorno`.
  - **Controlli:** `npx tsc --noEmit` 0; `npm test` **519/519**; `npm run build` riuscita. Limite: su questa macchina c'era solo Edge, quindi non ho potuto provare un secondo browser; il formato scelto è H.264 MP4, che non richiede AV1.
- **Sesto giro (01/01/2027, richieste dell'autore: cieli, stelle e nuvole reali; clip del menu nitide come le miniature; eliminare le due fasce all'orizzonte su erba e terra in ogni ora; secondo anello di tribune sul campo di terra, solo due anelli bassi su hard con near chiuso e corridoio d'ingresso):**
  - **Cieli reali:** `src/render/sky.ts` mostra il cielo con la sfera `sky-hdri` (shader equirettangolare, clamp sotto l'orizzonte della foto); 4 HDRI **pure-sky** Poly Haven CC0 (day Kloofendal 48d Partly Cloudy Pure Sky 2K, afternoon Kloppenheim 06 Pure Sky 2K, dusk Table Mountain 1 Pure Sky 2K, night Kloppenheim 02 Pure Sky **4K** con stelle e luna vere); rimossi `src/render/cloudDome.ts` (cupola nuvole finta) e `src/render/stars.ts` (1500 stelle procedurali); sole/luna allineati; restano le ombre nuvole del meteo (`cloudShadow.ts`). Crediti in `assets/CREDITS.md`.
  - **Orizzonte erba/terra:** `src/render/parkland.ts` colline basse 4–16 m (niente fascia di colline alte); `src/render/sea.ts` rimossa la banca `sea-horizon`, il mare sfuma nell'orizzonte del cielo; in `src/render/backdrop.ts` luci notturne clay ridotte a 22 punti bassi (h 0,8–3 m) a r 520–580; controllate catture live giorno/tramonto/notte per erba e terra.
  - **Tribune:** `src/render/clubBowl.ts` due anelli con soletta intermedia (`tiers=2`, `fascia`, `setback`); `src/render/venues/clay.ts` quattro lati `tiers:2` (far/left/right 9+9 righe, near 5+5), panoramica `overview` r82 y44 a[-3.42,-2.92]; piante in `pines.ts`, `olives.ts`, `mediterranean.ts` spostate fuori dal nuovo bowl. `src/render/venues/hard.ts` quattro lati 12 righe su 2 anelli (eliminato il terzo), `corridor` sul lato near taglia le due edge centrali in `bowl.ts` e aggiunge il tunnel scuro `bowl-tunnel`, `ads.ts` salta i banner del corridoio; nuovo muro/screen.
  - **Clip menu nitide:** `tools/menu-videos.mjs` riscritto: 1920×1080, 30 fps esatti, fotogrammi deterministici rese con `window.post.render()` + `canvas.toDataURL('image/jpeg', 0.95)`, codifica ffmpeg **AV1 WebM CRF 40** (libsvtav1 preset 6); 4 clip da 10 s `{hard,clay,grass,indoor}-tv.webm`; menu invariato (stesse clip in Home e Sede). Verificate con `ffprobe` (1920×1080, 30/1, 300 fotogrammi) e riproduzione in Edge.
  - **Miniature, crediti e docs:** 24 miniature `*.webp` rigenerate con `tools/menu-shots.mjs` + `tools/menu-webp.py` (cieli e tribune nuovi); aggiornati `assets/CREDITS.md`, `docs/UI-MODERNO.md`, questo file.
  - **Controlli:** `npx tsc --noEmit` 0; `npm test` **519/519**; `npm run build` riuscita; catture live Edge (zero errori) per cieli, orizzonti, tribune e clip.
- **Quinto giro (01/01/2027, richieste dell'autore: clip del menu senza giocatori/indicatori e venue inutilizzata; notte illuminata su tutto il campo con ambiente ricco all'orizzonte; orizzonte terra senza banda chiara; riprese/replay stile riferimento AGI Tennis, solo idee):**
  - **Clip e miniature con venue vuota:** `tools/menu-videos.mjs` nasconde giocatori, palla e blob (`BallView.setVisible(false)` in `src/render/ball.ts`), ombre di contatto, `aimMark`, anello/arco/retino (`shotCues.update({show:false,…})`), arbitro seduto, giudici di linea e raccattapalle (`umpire`, `judge-*`, `courtProp-ballkid-*`), più HUD/DOM; stesso nascondimento in `tools/menu-shots.mjs` per le 12 miniature Giornata e i 12 angoli. Rigenerate le 4 clip `hard-tv/clay-tv/grass-tv/indoor-tv.webm` (VP9 1280×720, ~10 s, 1,1–1,4 MB l'una) e tutte le 24 miniature WebP (640 px). Fotogrammi estratti con ffmpeg e guardati con occhi: campo e spalti senza persone né indicatori, solo crowd e attrezzatura della sede.
  - **Notte illuminata su tutto il campo:** `src/render/sky.ts` aggiunge `fill` (HemisphereLight notturna: cielo 0xdce8ff, terra 0x59665f, intensità 0,58; environment 0,12, esposizione 0,72, key 0,45, cielo visibile 0,08) e `src/render/venue.ts` lo applica a `hemi`; le `SpotLight` 2,4 restano sul campo. `Crowd.setNight` scurisce le card non illuminate del pubblico (`0.29, 0.33, 0.41`), esposto da `StadiumView.setNight`. Catture live Edge headless su tutte e 4 le sedi: hard, clay, grass con gradoni, alberi, muri e cielo leggibili e skyline/ambiente non più nero; indoor invariato.
  - **Orizzonte terra e nuvole:** `src/render/sea.ts` aggiunge `setSeaMood` (banca `sea-horizon` resta `MeshBasicMaterial` con `material.color`: giorno bianca, tramonto calda, notte blu scura 0.018/0.032/0.072; isole e barche seguite); `src/render/backdrop.ts` rende le colline sfumate `hazeCopy` in `MeshStandardMaterial` (non più piatte e chiare di notte), aggiunge luci calde notturne originali oltre l'acqua e sul paese (finestre della club house di erba emissive), pulsanti in `setBackdropMood` (chiamato all'avvio e a ogni cambio cielo anche giorno↔tramonto). In `src/config.ts` le nuvole sfumano all'orizzonte tra 0,06 e 0,22 (prima 0,015–0,11): il rumore proiettato a pelo d'orizzonte creava colonne rettangolari sopra la banca del mare. Catture clay giorno/tramonto/notte prima e dopo: banda chiara e colonne sparite, banca liscia con luci costiere notturne.
  - **Ripresa replay TV:** nuova ripresa `tv` in `src/render/cameras.ts` (`Ripresa TV`, FOV 38, camera alta dietro la base vicina con carrello lento, campo e orizzonte in quadro), aggiunta a `REPLAY_SHOTS`; test in `tests/replayCamera.test.ts` su tutte le sedi.
  - **Test:** aggiornati `tests/cielo.test.ts`, `tests/notte.test.ts` (fill notturno, pubblico, banca del mare, luci orizzonte, clip vuote), `tests/replayCamera.test.ts`; `npx tsc --noEmit` 0, `npm test` **520/520**, `npm run build` riuscita; zero errori in console Edge headless.
- Comandi (dopo il quarto giro): `npx tsc --noEmit` uscita 0; `npm test` **517/517**; `npm run build` riuscita (solo avviso Vite su chunk > 500 kB).
- **Quarto giro UI (01/01/2027, richieste dell'autore: meteo e vento veri in Giornata, pulizia del commit `53d3f4f`, sfocature minime, notte con stelle e riflettori forti in partita, QR fuori dalla scheda sotto 900 px):**
  - **Gioca → Giornata viva:** rimossi 12 clip WebM dei giorni e 12 miniature vecchie; rimasti 4 `{sede}-tv.webm` per Home/Sede (28 file totali in `public/menu/venues/`, 12 miniature Giornata rifatte dalla scena viva). `src/sim/forecast.ts` (`forecastFor`, `forecastText`, `windCompass`) calcola all'inizio partita stato del cielo, vento in km/h, raffiche e direzione con lo stesso seme/modalità/vento della partita; la riga in Giornata e il riepilogo mostrano valori identici a `window.weather` (seme 7: «Poco nuvoloso · vento 11 km/h da E», raffiche 22 km/h). In Giornata i video si nascondono: si vede la scena 3D viva con orbita lenta; cambiando scheda Giorno/Tramonto/Notte cambiano dal vivo cielo, stelle e riflettori; cambiando sede si ricarica in modo morbido conservando seme e momento (`?previsione`, poi rimosso dall'URL); Inizia conserva lo stesso seme. Rimossi `auto` e «Come la sede» (scelte solo Giorno/Tramonto/Notte, predefinito Giorno; vecchi salvataggi e `?ora=auto` tornano a Giorno).
  - **Notte AMB-1 in partita:** `SkyMood` in `src/render/sky.ts`, nuvole lunari in `src/render/cloudDome.ts`, nuova cupola di 1500 stelle procedurali in `src/render/stars.ts`, nuove torri con `SpotLight` (intensità 2,4), pannelli bianchi su entrambe le facce e alone in `src/render/floodlights.ts` per tutte le sedi all'aperto (4 torri anche su terra, prima assenti); di giorno le torri restano spente; indoor tiene le luci del salone ma cambia cielo/nuvole. Fotogrammi di tutte e 4 le sedi × giorno/tramonto/notte guardati con occhi: notte con stelle, torri, pannelli bianchi e alone; campo illuminato.
  - **Sfocatura minima:** `--ui-blur: blur(2px) saturate(1.02)`, pannello `rgba(7, 14, 16, 0.58)`, entrata pannello `navIn` da `blur(4px)`; il venue dietro resta leggibile; rimosso il no-op `font-stretch` anche dalla pagina telefono.
  - **Layout stretto (< 900 px):** QR in barra compatta in basso (`#pair` fissa, QR 84×84 con `!important` perché la libreria QR scrive 200 px inline, stato sotto); scheda con `padding-bottom: 190px` e `max-height: calc(100vh - 202px)`. Controllato a 860×640, 760×620 e 700×880 su Home, Impostazioni e Giornata: scheda sopra la barra QR, nessuna sovrapposizione.
  - **Pulizia e strumenti:** rimossi `timeFile`, `TIME_SHOTS`, `tools/menu-thumbnails.py`; `tools/menu-videos.mjs` registra solo le 4 clip Home/Sede; `tools/menu-shots.mjs` cattura anche le 12 miniature Giornata dalla scena viva; aggiornati `docs/UI-MODERNO.md`, `DESIGN.md`, `AGENTS.md`. Nuovi test `tests/forecast.test.ts` e `tests/notte.test.ts`; aggiornati `tests/sfondo.test.ts`, `tests/menu.test.ts`, `tests/cielo.test.ts` e gli altri.
  - **Controlli:** `npx tsc --noEmit`, `npm test` 517/517, `npm run build`; Edge headless su gioco vivo con zero errori in console (previsione = meteo partita, cambio giorno/sede, avvio partita, layout stretto).
- Secondo giro UI (01/01/2027, storico: superato dal terzo giro per sfondo, font e layout): scatti in `docs/g9/ui-menu/` presi con Edge headless; durante il caricamento HUD e pannello telefono restano nascosti (stile critico in `index.html`) e si vede solo la schermata di caricamento moderna; Gioca in 3 passi; zero errori in console. Sfondo di allora: 24 scatti fissi in `public/menu/venues/` (`tools/menu-shots.mjs`).
- Terzo giro UI (01/01/2027, richiesta dell'autore: «non voglio foto zoomate, voglio riprese dinamiche vere come una ripresa TV per tutti i venue in loop; font particolare non da AI slop; menu tutto centrale con sfocature e opacità; minimal, ordinato, elegante»):
  - **Video:** 16 clip WebM VP9 1280×720 in `public/menu/venues/` (~14 MB) registrate dal canvas WebGL vivo del gioco con Edge headless + MediaRecorder e rimuxate con ffmpeg (`tools/menu-videos.mjs`): 4 `{sede}-tv.webm` da 10 s con 3 inquadrature e stacchi duri per il loop di Home/Impostazioni/Come si gioca, più 12 `{sede}-{giorno,tramonto,notte}-tv.webm` da 6 s con 2 inquadrature per Gioca. `src/ui/backdrop.ts` usa due `<video muted playsinline loop preload="auto">` in `#menu-backdrop` con dissolvenza in opacità di 280 ms, poster mentre carica, loop ogni 10 s (visto: `clay-tv.webm` → `hard-tv.webm` → `grass-tv.webm`, `currentTime` che avanza), blocco su sede+giornata in Gioca (`hard-tv` → `clay-tv` → `clay-notte-tv`), niente zoom/deriva CSS; «Riduci movimento» mette in pausa sul poster (tempo fermo a 3,16 s). 24 miniature WebP da 640 px: 12 angoli (`tools/menu-shots.mjs` + `tools/menu-webp.py`), 12 Giornata estratte dalle clip vere (`tools/menu-thumbnails.py`).
  - **Cielo dell'ora scelta:** corretto `src/render/sky.ts` (`TIME_SKIES`) e `src/render/cloudDome.ts` (colori nuvole giorno/tramonto/notte): prima le clip giorno/tramonto/notte erano tutte diurne; ora giorno chiaro, tramonto ambrato con ombre lunghe, notte blu scura con nuvole lunari e fari più bassi. Fotogrammi di tutte e 4 le sedi guardati con occhi.
  - **Font e vetro:** Anybody rimosso; **Fraunces** 500 per i titoli e **Schibsted Grotesk** 500/800 per il resto (OFL, crediti in `assets/CREDITS.md`; anche pagina telefono). `#menu` centrato su entrambi gli assi con `backdrop-filter: blur(16px) saturate(1.06)`, card in vetro scuro traslucido, raggi 24 px, metodo di prova: centro scheda a (720, 450) a 1440×900, (640, 360) a 1280×720, (512, 384) a 1024×768; QR a destra mai sovrapposto; Impostazioni e Come si gioca senza scorrimento (`scroll = 0`); QR nascosto mentre Personaggio è aperto. Dissolvenze con sfocatura (`navIn`/`navOut`), cascata righe 18 ms, niente scorrimento laterale.
  - **Scatti:** `docs/g9/ui-menu/01-caricamento.png` … `10-personaggio.png` rifatti e guardati con occhi (in più Impostazioni, Come si gioca, Personaggio); zero errori in console.
  - **Storico:** questi scatti e i limiti del terzo giro (sfocatura 16 px, clip dei giorni con meteo registrato) sono superati dal quarto giro qui sopra.
  - **Comandi finali:** `npx tsc --noEmit` 0; `npm test` **508/508**; `npm run build` riuscita. Test aggiornati in `tests/sfondo.test.ts` (16 clip WebM reali, 10 s, niente zoom/deriva, due livelli video, pausa con Riduci movimento), `tests/ui.test.ts` (font, vetro centrato, QR mai sopra Personaggio; regole UI-7 intatte).
  - **Limiti:** le clip sono registrazioni del nostro gioco, non riprese esterne; il meteo dentro le clip è quello della registrazione (in partita resta dinamico). Da provare su dispositivi veri: telefono, TV, joystick, 60 fps del cursore in video, lettore di schermo.
- Gioco nel browser (Edge headless, server Vite `127.0.0.1:5173`, finestra 1440×900, `?qualita=bassa`), **zero errori in console**: scatti in `docs/g9/ui-0.3.0/01-home.png` … `08-partita-colpo.png`. Guardati con occhi: Home, Gioca, Impostazioni, Come si gioca, Personaggio, Pausa, partita (solo tabellone e tasto pausa) e partita con scheda del colpo «LOB | Perfetto! | 35 km/h», esito «Perfetto!» e cerchio del tempismo. Lo scatto ha mostrato che `#creator.creator` copriva l'attributo `hidden`: corretto con `#creator.creator[hidden] { display: none; }` e scatti rifatti. In partita il suggerimento testuale del servizio è nascosto (`body.playing #serve-hint`); il misuratore di precisione resta mentre si serve.
- Non provato: telefono, TV, joystick e tocco su schermo veri; 60 fps del cursore a molla misurati in video (solo test della funzione pura e riga selezionata negli scatti); i tre cieli del momento della giornata a schermo (test unitario `tests/cielo.test.ts`); lettore di schermo.
- Richiesta dell'autore — MCP ufficiale di Blender: server Blender Lab `blender_mcp` in `C:\Users\peppa\blender_mcp`, add-on `mcp` 1.0.3 in Blender 5.2.6 LTS, prova end-to-end `execute_blender_code` → `VERSION 5.2.6 LTS`; configurazione in `.agents/mcp.json` e `C:\Users\peppa\.agents\mcp.json`. Manca solo il clic di approvazione in Freebuff Desktop (Integrations → Custom → Needs approval → Review → «Run it and show me its tools»).

## Prova della sezione V (versione 0.2.0)

- `V-1`: controllato il 01/01/2027. Prima delle modifiche: `git status` senza modifiche ai file tracciati (c'era solo `docs/PIANO-G9.md`, file nuovo in attesa di commit), `npm test` 494/494, `npm run build` riuscita.
- `V-2`: 0.2.0 in `src/version.ts`, `package.json`, `package-lock.json` (radice e pacchetto `""`), `CHANGELOG.md` (voce 0.2.0 con l'atleta in Blender e ciò che è entrato dopo la 0.1.0), `README.md`, `docs/VERSIONE.md`; `tests/versione.test.ts` aggiornato a 0.2.0.
- `V-3`: commit su `master`, tag annotato `v0.2.0`, push di `master` e del tag su `origin`.
- `V-4`: ramo `g9` creato da `master` dopo il tag. Le fasi successive si chiudono ognuna con unione in `master`, versione minore nuova, changelog e tag.

## Sezione V — Versionamento

| Codice | Cosa chiede | Stato | Prova |
| --- | --- | --- | --- |
| V-1 | Lavoro pulito: `git status` senza modifiche ai file tracciati, test e build verdi | verificato | 01/01/2027: `git status` pulito sui file tracciati; `npm test` 494/494; `npm run build` riuscita |
| V-2 | Fissa lo stato attuale come 0.2.0 in `src/version.ts`, `package.json`, `package-lock.json`, `CHANGELOG.md`, `README.md`, `docs/VERSIONE.md` | verificato | 0.2.0 allineato in tutti i file; `tests/versione.test.ts` aggiornato; `npx tsc --noEmit`, `npm test` 494/494, `npm run build` riuscite |
| V-3 | Commit, tag annotato `v0.2.0`, push di `master` e del tag | fatto | Commit di versione su `master`, tag annotato `v0.2.0`, push di `master` e del tag su `origin`; controllati i riferimenti su `origin` |
| V-4 | Lavorare sul ramo `g9`; ogni fase chiusa e approvata: unione in `master`, versione minore nuova, changelog e tag; 1.0.0 solo con prova su dispositivi veri | fatto | Ramo locale `g9` creato da `master` dopo il tag `v0.2.0`; prossima fase 0.3.0 non iniziata, in attesa del sì dell'autore |

## Sezione 0 — Regole

| Codice | Cosa chiede | Stato | Prova |
| --- | --- | --- | --- |
| REG-1 | Aggiornare `AGENTS.md` dallo stile arcade allo stile moderno di G9 | verificato | `AGENTS.md` aggiornato al quarto giro: stile moderno e minimale (Fraunces + Schibsted Grotesk 500/800, vetro con sfocatura minima 2 px, riprese TV in Home/Sede e scena 3D viva in Gioca → Giornata, meteo/vento veri, stelle e riflettori di notte, menu centrale, un accento, variabili in `src/ui/theme.css`), niente NES.css/Press Start 2P/cabinato arcade; `docs/UI-MODERNO.md` e `DESIGN.md` aggiornati; `tests/regole.test.ts` e `tests/ui.test.ts` |
| REG-2 | Restano obbligatorie le CONDIZIONI e le fasi di `PIANO-G8.md`; riportare qui ciò che di G8 non è ancora fatto | fatto | Sezione «G8 — cosa non è ancora fatto» qui sotto, aggiornata con C4 e Blender 5.2; `tests/regole.test.ts` |
| REG-3 | Dal gioco di riferimento si prendono solo idee: niente codice, asset, nome, logo, scritte, colori di marca o sede; i suoi video non si committano | fatto | Nessun codice, asset, nome, logo, colore o video del gioco di riferimento è nel repo; gli scatti in `docs/g9/ui-0.3.0/` vengono dal nostro gioco |
| REG-4 | Blender 5.2 e realismo umano (aggiunto dall'autore il 01/01/2027): movimenti, corpi e personaggi il più possibile simili a un essere umano reale; sorgenti e script con Blender 5.2 | fatto | Regola in `AGENTS.md`, `docs/PIANO-G8.md` (C4) e `docs/PIANO-G9.md`; Blender 5.2.6 LTS installato e verificato via MCP ufficiale; lavori su corpi, vestiti e animazioni realistici in `GIC-*`/`PER-*` (0.6.0/0.10.0), non ancora fatti |

## Sezione 2 — Menu e interfaccia

| Codice | Cosa chiede | Stato | Prova |
| --- | --- | --- | --- |
| UI-1 | Home: Gioca, Personaggio, Impostazioni, Come si gioca; sfondo con lo stadio vivo e camera lenta | verificato | Terzo giro: Home al centro in vetro su riprese TV vere dei 4 venue in loop ogni 10 s (`02-home.png`; ora `clay-tv.mp4` → `hard-tv.mp4` → `grass-tv.mp4` misurato nel browser), Personaggio in `10-personaggio.png`; modello e navigazione in `src/ui/menu.ts`, `navigation.ts`, `menuView.ts`, sfondo in `venues.ts`/`backdrop.ts` |
| UI-2 | Gioca: avversario, difficoltà, superficie, momento della giornata, formato, Inizia; ricorda le scelte | verificato | Quarto giro: Gioca in 3 passi (Sede → Giornata → Partita) con scelta Giorno/Tramonto/Notte (niente «Come la sede»), previsione reale di meteo/vento/raffiche uguale alla partita e anteprima 3D viva che cambia dal vivo con cielo, stelle e riflettori; cambio sede morbido con seme conservato; scelte ricordate (`tests/menu.test.ts`, `tests/g2.test.ts`, `tests/forecast.test.ts`); verificato nel browser con `window.weather` e zero errori; ricarica dal vivo coperta da `tests/cielo.test.ts` e `tests/terra.test.ts` |
| UI-3 | Impostazioni: Audio, Comandi, Grafica, Replay, Accessibilità; Pausa: Riprendi, Impostazioni, Nuova partita, Esci | fatto | Viste in `03-impostazioni.png` (tutte le sezioni, pannello scorrevole) e `06-pausa.png` (quattro voci); azioni Pausa gestite in `src/app/game.ts`; non cliccate tutte a schermo |
| UI-4 | Stile moderno e minimale: un carattere libero con licenza verificata, due pesi, pannelli scuri traslucidi, un accento, variabili CSS in un solo file | verificato | Quarto giro: Fraunces 500 (titoli) + Schibsted Grotesk 500/800 (OFL, crediti in `assets/CREDITS.md`), menu centrale in vetro con sfocatura minima `backdrop-filter: blur(2px) saturate(1.02)` e pannello `rgba(7, 14, 16, 0.58)` (il venue resta leggibile), un solo accento `#d9e353`, tutte le variabili in `src/ui/theme.css`; `tests/ui.test.ts`, `tests/sfondo.test.ts` |
| UI-5 | Cursore che scivola con molla smorzata (~180 ms); transizioni 120/180/280 ms; solo `transform` e `opacity`; 60 fps | fatto | Molla `springCursor` (`CURSOR_SETTLE_MS = 180`) in `src/ui/components/cursor.ts`, test in `tests/menu.test.ts`; transizioni `transform`/`opacity` più dissolvenza sfocata `filter` autorizzata dal terzo giro per i cambi schermata (`navIn`/`navOut`), verificata da `tests/sfondo.test.ts` e `tests/ui.test.ts`; barra selezionata vista negli scatti; 60 fps non misurati in video |
| UI-6 | Stesso comportamento con dito, mouse, tastiera, joystick e telefono; bersagli di almeno 44 px; rispetta «riduci movimento» | fatto | Eventi puntatore/tastiera/telefono/joystick uniti nella navigazione; bersagli ≥ 44 px e `prefers-reduced-motion` in `src/ui/theme.css`; `tests/ui.test.ts`; non provato su dispositivi veri |
| UI-7 | In partita solo tabellone, pausa, scheda del colpo (km/h), esito del punto, cerchio del tempismo | verificato | `07-partita.png` (solo tabellone, tasto pausa; suggerimento servizio nascosto) e `08-partita-colpo.png` (scheda «LOB | Perfetto! | 35 km/h», esito «Perfetto!», cerchio del tempismo); `tests/ui.test.ts`. Resta il misuratore del servizio mentre si serve, finché `IND-7` non lo sostituisce |
| UI-8 | Rimuovere NES.css e Press Start 2P; `src/ui/` con `screens/`, `components/`, `theme.css` e un unico gestore di navigazione | verificato | `package.json` senza `nes.css` e `@fontsource/press-start-2p`; `src/ui/screens/`, `components/`, `theme.css`, `navigation.ts`; vecchi `creatorView.ts` e `trainingView.ts` via; `tsc`, 502 test e build verdi; nuova UI caricata nel browser senza errori in console |

## Sezione 3 — Giocabilità e comandi

| Codice | Cosa chiede | Stato | Prova |
| --- | --- | --- | --- |
| GIO-1 | Movimento semiautomatico: reazione 0,15–0,3 s, corsa al contatto con passi veri, appoggio, recupero, ritorno in posizione; aiuto Pieno (predefinito su telefono), Parziale, Manuale | fatto | `tests/gio1.test.ts` (5 test) + `tests/menu.test.ts`; Edge: voce in Impostazioni, Pieno e Parziale provati in partita con schermate guardate (Manuale coperto da test); `npx tsc --noEmit` 0, `npm test` 524/524, `npm run build` ok |
| GIO-2 | Non arriva su tutto: accelerazione, velocità e reazione realistiche | fatto | `tests/gio2.test.ts` (7 test) + `tests/gio2limits.test.ts` (6 test) + test adeguati; Edge su `b1229a9`: reazione 0,204 s, spinta 7/6 m/s², top 5,5 m/s, zero errori, schermate guardate; tetto totale in partenza, misti e frenata, limiti laterali e snap senza frenate sull'altro asse e autopilota allineato coperti dai test; `npx tsc --noEmit` 0, `npm test` 537/537, `npm run build` ok |
| GIO-3 | Carica tenendo premuto mentre si corre, mira durante la carica, rilascio a tempo | da fare | — |
| GIO-4 | Ellisse d'errore della mira che cresce con corsa, allungo, potenza, palla difficile e fatica | da fare | — |
| GIO-5 | Colpi: piatto, top, slice, lob, smorzata, volée, smash, tre servizi, dritto in allungo, colpo fra le gambe (solo di recupero con palla alle spalle) | da fare | — |
| GIO-6 | La qualità del contatto dipende da tempo ed equilibrio e si vede nell'animazione | da fare | — |
| CTL-1 | Mobile giocabile da solo, verticale e orizzontale (`src/input/touch.ts`) | da fare | — |
| CTL-2 | PC con tastiera | da fare | — |
| CTL-3 | Joystick | da fare | — |
| CTL-4 | Estrema: telefono come racchetta, mantenuto e verificato | da fare | — |
| CTL-5 | Tutti i comandi producono lo stesso `MatchInput` | da fare | — |

## Sezione 4 — Indicatori

| Codice | Cosa chiede | Stato | Prova |
| --- | --- | --- | --- |
| IND-1 | Cerchio che si stringe, legato al tempo reale di arrivo della palla nella simulazione | da fare | — |
| IND-2 | Chiusura con moto a molla `p = 0.5 - 0.5*cos(PI*t/T)`; provare anche il lineare e tenere il più leggibile | da fare | — |
| IND-3 | Arco di carica giallo; filo verde nella zona perfetta | da fare | — |
| IND-4 | Parola «Presto / Perfetto / Tardi» che sale e sfuma; cerchietto al contatto | da fare | — |
| IND-5 | Segno di rimbalzo previsto o bersaglio, disattivabile | da fare | — |
| IND-6 | Il «boom» attuale, legato al tipo di colpo e alla qualità, resta | da fare | — |
| IND-7 | Un unico sistema: via arco, barre e scritte vecchie che duplicano | da fare | — |

## Sezione 5 — Camera

| Codice | Cosa chiede | Stato | Prova |
| --- | --- | --- | --- |
| CAM-1 | Eliminare «Regia TV», doppia modalità, tasto e parametri `regia` | da fare | — |
| CAM-2 | Camera unica dinamica, alta dietro il giocatore, molla critica su posizione e sguardo | da fare | — |
| CAM-3 | Palla e avversario sempre inquadrati, in verticale e in orizzontale (test su funzione pura) | da fare | — |
| CAM-4 | Più bassa sul servizio, si alza sul lob, stringe sui colpi forti, panorama tra i punti | da fare | — |
| CAM-5 | Opzione «camera ferma» | da fare | — |

## Sezione 6 — Replay da televisione

| Codice | Cosa chiede | Stato | Prova |
| --- | --- | --- | --- |
| REP-1 | Riprese dinamiche (carrello, orbita, braccio che sale, zoom lento), fuoco sul soggetto, sfondo sfocato, mai una camera immobile | da fare | — |
| REP-2 | Catalogo: dal basso in controluce, laterale basso, livello rete, dall'alto, primo piano viso, dietro la palla, sul rimbalzo, sui piedi, pubblico, arbitro | da fare | — |
| REP-3 | Rallentatore variabile nella stessa ripresa: 0,25x al contatto, 0,6x prima e dopo, rampe morbide | da fare | — |
| REP-4 | Transizioni con panoramica veloce; didascalia con colpo e km/h | da fare | — |
| REP-5 | Regia per evento (ace, vincente, scambio lungo, recupero, rete, game, set), senza ripetere; 3–6 s; salta con un tocco; frequenza regolabile | da fare | — |

## Sezione 7 — Close call

| Codice | Cosa chiede | Stato | Prova |
| --- | --- | --- | --- |
| CC-1 | Entro 30 mm dalla riga: zoom dall'alto, impronta ellittica, «FUORI di 4 mm» / «DENTRO di 2 mm» | da fare | — |
| CC-2 | Toccare la riga è dentro; decide solo la simulazione; test a −1, 0, +1 mm | da fare | — |

## Sezione 8 — Segni e scia

| Codice | Cosa chiede | Stato | Prova |
| --- | --- | --- | --- |
| SEG-1 | Terra: impronta della palla secondo angolo e velocità, orme, strisciate; persistono nel set | da fare | — |
| SEG-2 | Erba: usura che cresce a fondocampo; cemento: nessun segno | da fare | — |
| SCI-1 | Scia sottile che segue la traiettoria recente e sfuma; tinta diversa per tipo di rotazione; nessun bagliore grande | da fare | — |

## Sezione 9 — Ambiente

| Codice | Cosa chiede | Stato | Prova |
| --- | --- | --- | --- |
| AMB-1 | Nel menu: giorno, tramonto, notte (con fari); cielo, sole, ombre e colore coerenti | fatto | Quarto e quinto giro: vale anche in partita e nell'anteprima di Giornata su tutte e 4 le sedi. `SkyMood` in `src/render/sky.ts` e nuvole in `src/render/cloudDome.ts` (giorno chiaro, tramonto ambrato, notte profonda con nuvole lunari); di notte cupola di 1500 stelle (`src/render/stars.ts`), 4 torri con `SpotLight` forti, pannelli bianchi e alone (`src/render/floodlights.ts`) più luce diffusa `fill` su tutto il campo (`venue.ts`), pubblico scurito (`crowd.ts`) e luci calde all'orizzonte (`backdrop.ts`); banca del mare e colline sfumate seguono il momento (`sea.ts`, `setBackdropMood`); nuvole sfumate prima dell'orizzonte (`config.ts`); indoor tiene le luci del salone; fotogrammi 4 sedi × 3 momenti guardati con occhi; ripresa replay `tv` in `cameras.ts`; `tests/cielo.test.ts`, `tests/notte.test.ts`, `tests/replayCamera.test.ts` verdi. Resta da rifinire il resto dell'ambiente (paesaggi esterni, `AMB-3`/`AMB-4`) |
| AMB-2 | Meteo casuale e fisso per la partita, vento casuale: non scelti dal menu | fatto | Meteo e vento casuali con seme fisso per la partita (`weatherFor`, `windAt`, `windDay`), non scelti dal menu; da `src/sim/forecast.ts` la schermata Giornata mostra la previsione reale all'inizio partita (stato, vento km/h, raffiche, direzione) e la partita usa lo stesso seme; `tests/forecast.test.ts`, `tests/wind.test.ts`, verifica nel browser |
| AMB-3 | Le sedi e le superfici attuali restano | da fare | — |
| AMB-4 | Palla e righe leggibili in ogni combinazione | da fare | — |

## Sezione 10 — Persone vive

| Codice | Cosa chiede | Stato | Prova |
| --- | --- | --- | --- |
| PUB-1 | Personaggi in Blender: pubblico, raccattapalle, giudici, arbitro, con varietà di corpo e vestiti | da fare | — |
| PUB-2 | Teste e busto seguono la palla; applauso, alzarsi, delusione, conversazione; silenzio prima del servizio; fasi sfalsate | da fare | — |
| PUB-3 | Arbitro annuncia; giudici col braccio; raccattapalle corrono, si inginocchiano, porgono palle | da fare | — |
| PUB-4 | Istanze e animazione cotta per i lontani; scheletro per i vicini; sotto 2 ms per fotogramma | da fare | — |

## Sezione 11 — Giocatori

| Codice | Cosa chiede | Stato | Prova |
| --- | --- | --- | --- |
| GIC-1 | Correggere colletto, capelli a scodella, mani rigide, maglia che di spalle diventa grigia | da fare | — |
| GIC-2 | Movimenti registrati per tutte le azioni della sezione 1 (elenco clip in `PIANO-G8.md`) | da fare | — |
| GIC-3 | Maglietta, maniche e pantaloncini: pieghe in normal map e ossa a molla; seguono corsa, torsione e vento senza compenetrare | da fare | — |
| GIC-4 | Piedi che non scivolano (sotto 3 cm), ombre di contatto | da fare | — |

## Sezione 12 — Personalizzazione

| Codice | Cosa chiede | Stato | Prova |
| --- | --- | --- | --- |
| PER-1 | Schermata con atleta in posa che ruota col dito, elenco a lato | da fare | — |
| PER-2 | Nome, uomo/donna, altezza, corporatura, viso, pelle, capelli e colore, barba, rovescio a una o due mani, mano | da fare | — |
| PER-3 | Almeno 6 maglie, 5 pantaloncini o gonne, 4 scarpe, fascia, cappello, polsini, racchette; colori e motivi originali senza marchi | da fare | — |
| PER-4 | Completi pronti, casuale, salvataggio in `aspetto.json`; avversari diversi tra loro | da fare | — |
| PER-5 | Uno scheletro, shape key comuni, maschera del corpo per capo, LOD, caricamento solo dei pezzi usati | da fare | — |

## Sezione 13 — Codice e prestazioni

| Codice | Cosa chiede | Stato | Prova |
| --- | --- | --- | --- |
| COD-1 | Dividere `main.ts` in `app/`, `input/`, `camera/`, `replay/`, `ui/`, prima senza cambiare comportamento | verificato | `src/main.ts` solo avvio; `src/app/game.ts`, `src/app/settings.ts`, `src/camera/`, `src/replay/replay.ts`, `src/input/router.ts`, `src/ui/ingame.ts`, `src/ui/screens/character.ts`, `src/ui/navigation.ts`; `tests/sorgenti.ts`; `tsc`, 502 test e build verdi; partita di collaudo giocata nel browser (scatto 08) senza errori |
| COD-2 | Via codice e asset morti | fatto | Rimossi `src/ui/creatorView.ts`, `src/ui/trainingView.ts`, CSS arcade e dipendenze NES.css/Press Start 2P; resta solo `#training` in HTML/CSS e `src/sim/training.ts` perché richiesti dai test di G6 e dall'Allenamento futuro; `tests/ui.test.ts` |
| PRE-1 | 60 fps su PC, almeno 30 su telefono medio e TV; livelli di qualità automatici | da fare | — |
| PRE-2 | Annotare tempo di primo caricamento e peso di `dist` a ogni versione | da fare | — |

## G8 — cosa non è ancora fatto (REG-2)

Ricontrollato il 01/01/2027 su `docs/PIANO-G8.md`, `docs/SCHELETRO.md`, `docs/g8/`, `tools/blender/`, `src/` e `public/models/characters/g8/`. Le condizioni C1–C4 restano obbligatorie.

**Fatto e presente in repo:**
- Fase 1 (corpo in Blender): sorgente `art/atleta.blend`, script ripetibili `tools/blender/atleta.py`, `g8_*.py`, `pose.py`; donna e uomo adulti; scheletro unico MPFB `game_engine` con 6 ossa di torsione (59 ossa, `docs/SCHELETRO.md`); stessa posa di riposo per mesh, vestiti e scheletro; zona del corpo nascosta per ogni capo; massimo 4 ossa per vertice; 4 shape key (`altezza`, `peso`, `muscolo`, `viso`); LOD alta/media/bassa entro i budget (29.098 / 18.995 / 9.494 triangoli uomo); 8 pose estreme in `docs/g8/blender/pose/`; `poseFix.ts` e `bodyMask.ts` eliminati (`tests/mpfb.test.ts`); atleta nuovo predefinito in gioco con `?atleta=base` per tornare ai vecchi modelli; provini in `docs/g8/gioco/` (5 viste del fermo e azioni uomo/donna).
- Fase 0 (in parte): `tools/foto.mjs` e i provini ci sono; TAA spento. Il predefinito però è l'atleta nuovo MPFB, non `base` come chiedeva il punto 1 (scelta successiva, commit `4066634`).
- Parti esportate in `public/models/characters/g8/parti/<uomo|donna>/`: corpo, capelli, maglia, pantaloncini, scarpe.

**Non ancora fatto (da completare nelle fasi G9 indicate):**
- **Fase 2 (vestiti, viso, capelli) — parziale.** Mancano: calze, polsini, fascia, gonna; normal map cotta per pieghe e cuciture; roughness distinta per cotone, pelle e gomma; colore pelle/divisa come parametro dal menu (oggi i colori stanno in `art/aspetto.json` e i GLB sono già costruiti); sudore legato alla fatica; occhi che seguono la palla; capelli a card in un solo materiale; barba. Il menu creatore che scrive `aspetto.json` non c'è (G9: `PER-1`…`PER-5`).
- **Fase 3 (movimenti, sorgenti e preparazione) — da fare.** `tools/blender/clips.py` non esiste; non c'è il GLB unico di animazioni con le clip dell'elenco completo (attesa, partenze, corsa, frenate, dritto, rovescio, gioco a rete, servizio, recupero, tra i punti), né i marcatori `appoggioSx`, `appoggioDx`, `contatto` a 60 fps. Le clip oggi in gioco sono quelle esistenti (mocap Tennis-MoCap e altre) e non coprono tutto l'elenco.
- **Fase 4 (sistema di animazione nel gioco) — da fare.** Nel codice non c'è `THREE.AnimationMixer` e non c'è il parametro `?anim=vecchia`: le pose sono ancora costruite dal codice. Mancano i 6 passi del sistema di animazione (spostamento, colpo, tempo, IK braccio, IK piedi, testa/occhi), le transizioni 0,08–0,20 s e il divieto per altri moduli di scrivere sulle ossa.
- **Fase 5 (spostamenti) — parziale.** Passi, split-step e scivolate esistono già (fasi M0–M7), ma `src/sim/footSlip.ts` non c'è e i valori della tabella G8 (accelerazione, frenata, scivolata per cemento, terra, erba; velocità massima 6,5 m/s; passi di aggiustamento negli ultimi 0,4 s; inclinazione del bacino; slittamento sotto 3 cm) non sono applicati e verificati come da piano.
- **Fase 6 (i colpi) — parziale.** I colpi funzionano, ma i cinque momenti visibili per colpo (preparazione, caricamento, accelerazione, contatto, finale) e la scelta della variante in equilibrio / in corsa / in allungo vanno completati e provati con i provini.
- **Fase 7 (giocabilità e interfaccia) — parziale.** Il banco automatico dei lisci c'è (G1); in 0.3.0 sono arrivati menu moderno, cursore a molla e navigazione unica (`UI-1`…`UI-8`, `UI-5`); mancano comandi unificati e giocabilità nuova (`GIO-*`, `CTL-*`, `IND-*`).
- **Punto di controllo G8.** I provini del personaggio fermo (fronte, lato, dietro, 3/4, primo piano) sono in `docs/g8/blender/` e `docs/g8/gioco/`; l'approvazione dell'autore va richiesta prima di animare (fase GIC / `0.6.0`).
- **C3 (personalizzabile) — strutturato, non pilotato.** Le shape key non sono ancora mosse in gioco e i pezzi si caricano tutti insieme; la scelta dinamica dei pezzi è in `PER-5`.
- **C4 (somiglianza con un essere umano reale) e Blender 5.2 — da fare (fase 0.6.0).** La regola è registrata in `AGENTS.md`, `docs/PIANO-G8.md` (C4) e `REG-4`; sulla macchina c'è Blender 5.2.6 LTS con l'MCP ufficiale verificato. I GLB attuali sono ancora costruiti con Blender 4.5.9 LTS: corpo, volto, mani, vestiti, postura, corsa e colpi non sono ancora stati rifatti con 5.2 né portati alla somiglianza realistica richiesta (fasi GIC/PER, 0.6.0/0.10.0).
