# G9 — Stato dei codici

Stato di avanzamento del piano `docs/PIANO-G9.md`. Una riga per ogni codice del piano. **Le righe non si cancellano.**

## Legenda e regole

- **da fare**: non iniziato.
- **fatto**: implementato e controllato con una prova (test, screenshot, video o comando).
- **verificato**: funziona nel gioco ed è stato visto da occhi (provino, video o prova sul dispositivo vero). Test verdi da soli non bastano.
- Ogni riga porta la prova nell'ultima colonna. Se qualcosa è impossibile o manca uno strumento, si scrive qui e ci si ferma.
- Versione corrente: **0.2.0** (01/01/2027). Ramo di lavoro: **`g9`**. Punto di ritorno: tag **`v0.2.0`**.
- **Punto esatto a fine sessione (01/01/2027)**: fase **0.3.0** (REG, COD, UI) implementata sul ramo `g9`, più il secondo giro UI chiesto dall'autore (lampo del vecchio menu corretto con schermata di caricamento e stile critico in linea; sfondo con i 4 venue veri in montaggio ogni 10 s; Gioca in 3 passi Sede → Giornata → Partita; animazioni e dissolvenze). Test e build verdi, scatti guardati con occhi; **in attesa del sì dell'autore** per unione in `master`, versione 0.3.0, changelog e tag (V-4). La versione resta 0.2.0. Prossima fase dopo l'approvazione: **0.4.0** (GIO, CTL, IND).

## Prova della fase 0.3.0 (01/01/2027)

- Comandi: `npx tsc --noEmit` uscita 0; `npm test` **508/508**; `npm run build` riuscita (solo avviso Vite su chunk > 500 kB).
- Secondo giro UI (01/01/2027): scatti in `docs/g9/ui-menu/01-caricamento.png` … `07-gioca-partita.png` guardati con occhi e presi con Edge headless. Durante il caricamento HUD e pannello telefono restano nascosti (stile critico in `index.html`) e si vede solo la schermata di caricamento moderna; in Home il montaggio passa da `hard-panorama.webp` a `clay-orizzonte.webp` dopo 10 s; in Gioca lo sfondo si blocca sulla sede e sulla giornata scelte (`hard-orizzonte` → `clay-orizzonte` → `clay-giorno` → `clay-notte`); zero errori in console. Sfondo: 24 scatti veri dal gioco in `public/menu/venues/` (`tools/menu-shots.mjs`, `tools/menu-webp.py`), test in `tests/sfondo.test.ts` (4 sedi, 3 angolazioni, 10 s, 3 momenti della giornata).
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
| REG-1 | Aggiornare `AGENTS.md` dallo stile arcade allo stile moderno di G9 | verificato | `AGENTS.md` riscritto: stile moderno e minimale (Anybody 500/800, pannelli scuri traslucidi, un accento, variabili in `src/ui/theme.css`), niente NES.css/Press Start 2P/cabinato arcade; `docs/UI-MODERNO.md` al posto di `docs/UI-ARCADE.md`; `tests/regole.test.ts` |
| REG-2 | Restano obbligatorie le CONDIZIONI e le fasi di `PIANO-G8.md`; riportare qui ciò che di G8 non è ancora fatto | fatto | Sezione «G8 — cosa non è ancora fatto» qui sotto, aggiornata con C4 e Blender 5.2; `tests/regole.test.ts` |
| REG-3 | Dal gioco di riferimento si prendono solo idee: niente codice, asset, nome, logo, scritte, colori di marca o sede; i suoi video non si committano | fatto | Nessun codice, asset, nome, logo, colore o video del gioco di riferimento è nel repo; gli scatti in `docs/g9/ui-0.3.0/` vengono dal nostro gioco |
| REG-4 | Blender 5.2 e realismo umano (aggiunto dall'autore il 01/01/2027): movimenti, corpi e personaggi il più possibile simili a un essere umano reale; sorgenti e script con Blender 5.2 | fatto | Regola in `AGENTS.md`, `docs/PIANO-G8.md` (C4) e `docs/PIANO-G9.md`; Blender 5.2.6 LTS installato e verificato via MCP ufficiale; lavori su corpi, vestiti e animazioni realistici in `GIC-*`/`PER-*` (0.6.0/0.10.0), non ancora fatti |

## Sezione 2 — Menu e interfaccia

| Codice | Cosa chiede | Stato | Prova |
| --- | --- | --- | --- |
| UI-1 | Home: Gioca, Personaggio, Impostazioni, Come si gioca; sfondo con lo stadio vivo e camera lenta | verificato | Vista in `01-home.png` (quattro voci, stadio vivo dietro il pannello, sfondo che ruota lentamente) e `05-personaggio.png`; modello e navigazione in `src/ui/menu.ts`, `navigation.ts`, `menuView.ts` |
| UI-2 | Gioca: avversario, difficoltà, superficie, momento della giornata, formato, Inizia; ricorda le scelte | fatto | Righe viste in `02-gioca.png`; scelte ricordate (`tests/menu.test.ts`, `tests/g2.test.ts`); ricarica per superficie/momento/avversario (`tests/terra.test.ts`, `tests/cielo.test.ts`); non cambiato un valore a schermo per vedere la ricarica dal vivo |
| UI-3 | Impostazioni: Audio, Comandi, Grafica, Replay, Accessibilità; Pausa: Riprendi, Impostazioni, Nuova partita, Esci | fatto | Viste in `03-impostazioni.png` (tutte le sezioni, pannello scorrevole) e `06-pausa.png` (quattro voci); azioni Pausa gestite in `src/app/game.ts`; non cliccate tutte a schermo |
| UI-4 | Stile moderno e minimale: un carattere libero con licenza verificata, due pesi, pannelli scuri traslucidi, un accento, variabili CSS in un solo file | verificato | Scatti 01–08 guardati: Anybody 500/800 (OFL), pannelli scuri traslucidi, un solo accento `#d9e353`, tutte le variabili in `src/ui/theme.css`; `tests/ui.test.ts` |
| UI-5 | Cursore che scivola con molla smorzata (~180 ms); transizioni 120/180/280 ms; solo `transform` e `opacity`; 60 fps | fatto | Molla `springCursor` (`CURSOR_SETTLE_MS = 180`) in `src/ui/components/cursor.ts`, test in `tests/menu.test.ts`; transizioni solo `transform`/`opacity` (`tests/ui.test.ts`); barra selezionata vista negli scatti; 60 fps non misurati in video |
| UI-6 | Stesso comportamento con dito, mouse, tastiera, joystick e telefono; bersagli di almeno 44 px; rispetta «riduci movimento» | fatto | Eventi puntatore/tastiera/telefono/joystick uniti nella navigazione; bersagli ≥ 44 px e `prefers-reduced-motion` in `src/ui/theme.css`; `tests/ui.test.ts`; non provato su dispositivi veri |
| UI-7 | In partita solo tabellone, pausa, scheda del colpo (km/h), esito del punto, cerchio del tempismo | verificato | `07-partita.png` (solo tabellone, tasto pausa; suggerimento servizio nascosto) e `08-partita-colpo.png` (scheda «LOB | Perfetto! | 35 km/h», esito «Perfetto!», cerchio del tempismo); `tests/ui.test.ts`. Resta il misuratore del servizio mentre si serve, finché `IND-7` non lo sostituisce |
| UI-8 | Rimuovere NES.css e Press Start 2P; `src/ui/` con `screens/`, `components/`, `theme.css` e un unico gestore di navigazione | verificato | `package.json` senza `nes.css` e `@fontsource/press-start-2p`; `src/ui/screens/`, `components/`, `theme.css`, `navigation.ts`; vecchi `creatorView.ts` e `trainingView.ts` via; `tsc`, 502 test e build verdi; nuova UI caricata nel browser senza errori in console |

## Sezione 3 — Giocabilità e comandi

| Codice | Cosa chiede | Stato | Prova |
| --- | --- | --- | --- |
| GIO-1 | Movimento semiautomatico: reazione 0,15–0,3 s, corsa al contatto con passi veri, appoggio, recupero, ritorno in posizione; aiuto Pieno (predefinito su telefono), Parziale, Manuale | da fare | — |
| GIO-2 | Non arriva su tutto: accelerazione, velocità e reazione realistiche | da fare | — |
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
| AMB-1 | Nel menu: giorno, tramonto, notte (con fari); cielo, sole, ombre e colore coerenti | da fare | — |
| AMB-2 | Meteo casuale e fisso per la partita, vento casuale: non scelti dal menu | da fare | — |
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
