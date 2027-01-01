# G9 — Stato dei codici

Stato di avanzamento del piano `docs/PIANO-G9.md`. Una riga per ogni codice del piano. **Le righe non si cancellano.**

## Legenda e regole

- **da fare**: non iniziato.
- **fatto**: implementato e controllato con una prova (test, screenshot, video o comando).
- **verificato**: funziona nel gioco ed è stato visto da occhi (provino, video o prova sul dispositivo vero). Test verdi da soli non bastano.
- Ogni riga porta la prova nell'ultima colonna. Se qualcosa è impossibile o manca uno strumento, si scrive qui e ci si ferma.
- Versione corrente: **0.2.0** (01/01/2027). Ramo di lavoro: **`g9`**. Punto di ritorno: tag **`v0.2.0`**.
- **Punto esatto a fine sessione**: sezione V chiusa. Prossima fase: **0.3.0** (REG, COD, UI), non ancora iniziata, in attesa del sì dell'autore.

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
| REG-1 | Aggiornare `AGENTS.md` dallo stile arcade allo stile moderno di G9 | da fare | — |
| REG-2 | Restano obbligatorie le CONDIZIONI e le fasi di `PIANO-G8.md`; riportare qui ciò che di G8 non è ancora fatto | da fare | Sezione «G8 — cosa non è ancora fatto» qui sotto |
| REG-3 | Dal gioco di riferimento si prendono solo idee: niente codice, asset, nome, logo, scritte, colori di marca o sede; i suoi video non si committano | da fare | — |

## Sezione 2 — Menu e interfaccia

| Codice | Cosa chiede | Stato | Prova |
| --- | --- | --- | --- |
| UI-1 | Home: Gioca, Personaggio, Impostazioni, Come si gioca; sfondo con lo stadio vivo e camera lenta | da fare | — |
| UI-2 | Gioca: avversario, difficoltà, superficie, momento della giornata, formato, Inizia; ricorda le scelte | da fare | — |
| UI-3 | Impostazioni: Audio, Comandi, Grafica, Replay, Accessibilità; Pausa: Riprendi, Impostazioni, Nuova partita, Esci | da fare | — |
| UI-4 | Stile moderno e minimale: un carattere libero con licenza verificata, due pesi, pannelli scuri traslucidi, un accento, variabili CSS in un solo file | da fare | — |
| UI-5 | Cursore che scivola con molla smorzata (~180 ms); transizioni 120/180/280 ms; solo `transform` e `opacity`; 60 fps | da fare | — |
| UI-6 | Stesso comportamento con dito, mouse, tastiera, joystick e telefono; bersagli di almeno 44 px; rispetta «riduci movimento» | da fare | — |
| UI-7 | In partita solo tabellone, pausa, scheda del colpo (km/h), esito del punto, cerchio del tempismo | da fare | — |
| UI-8 | Rimuovere NES.css e Press Start 2P; `src/ui/` con `screens/`, `components/`, `theme.css` e un unico gestore di navigazione | da fare | — |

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
| COD-1 | Dividere `main.ts` in `app/`, `input/`, `camera/`, `replay/`, `ui/`, prima senza cambiare comportamento | da fare | — |
| COD-2 | Via codice e asset morti | da fare | — |
| PRE-1 | 60 fps su PC, almeno 30 su telefono medio e TV; livelli di qualità automatici | da fare | — |
| PRE-2 | Annotare tempo di primo caricamento e peso di `dist` a ogni versione | da fare | — |

## G8 — cosa non è ancora fatto (REG-2)

Ricontrollato il 01/01/2027 su `docs/PIANO-G8.md`, `docs/SCHELETRO.md`, `docs/g8/`, `tools/blender/`, `src/` e `public/models/characters/g8/`. Le condizioni C1–C3 restano obbligatorie.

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
- **Fase 7 (giocabilità e interfaccia) — parziale.** Il banco automatico dei lisci c'è (G1); mancano cursore a molla, menu moderno e comandi unificati, che arrivano con G9 (`UI-5`, `UI-6`, `GIO-*`, `CTL-*`).
- **Punto di controllo G8.** I provini del personaggio fermo (fronte, lato, dietro, 3/4, primo piano) sono in `docs/g8/blender/` e `docs/g8/gioco/`; l'approvazione dell'autore va richiesta prima di animare (fase GIC / `0.6.0`).
- **C3 (personalizzabile) — strutturato, non pilotato.** Le shape key non sono ancora mosse in gioco e i pezzi si caricano tutti insieme; la scelta dinamica dei pezzi è in `PER-5`.
