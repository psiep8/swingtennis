# G9: la simulazione di tennis completa

Per l'AI che esegue (DeepSeek). Base: master 28899d9, versione 0.1.0, `npm test` 494/494, build riuscita (01/01/2027).

## MANDATO
Lavora al **massimo dell'impegno**. Obiettivo dell'autore: la più bella simulazione di tennis giocabile in un browser.
- **Tutto** ciò che è in questo documento va implementato. Niente «versione semplificata», segnaposto, TODO, funzioni vuote o voci di menu finte.
- Ogni punto ha un codice (es. `CAM-3`). Tieni `docs/G9-STATO.md` con una riga per codice: da fare / fatto / verificato, e la prova (test, screenshot, video). Non si cancellano righe.
- «Fatto» significa visto funzionare nel gioco. Test verdi non bastano.
- Se qualcosa è impossibile o manca uno strumento (Blender, un dispositivo, un asset libero), **fermati e dillo**. Non sostituirlo in silenzio.
- Se finisce la sessione, scrivi in `G9-STATO.md` il punto esatto e riparti da lì.
- Lavora a fasi. Alla fine di ognuna ti fermi e mostri il risultato.
- Unica esclusione voluta: modalità Torneo, Carriera, Allenamento, Guarda, e Tutorial. Non ora.

## V. VERSIONAMENTO (prima di toccare qualsiasi codice)
Segui `docs/VERSIONE.md`.
- `V-1` Lavoro pulito: `git status` senza modifiche ai file tracciati, test e build verdi.
- `V-2` Fissa lo stato attuale come **0.2.0**: `src/version.ts`, `package.json`, `package-lock.json`, `CHANGELOG.md` (atleta in Blender e ciò che è entrato dopo la 0.1.0), `README.md`, `VERSIONE.md`.
- `V-3` Commit, tag annotato `v0.2.0`, push di master e tag. È il punto di ritorno.
- `V-4` Da qui lavora sul ramo `g9`. Ogni fase chiusa e approvata: unione in master e versione minore nuova (0.3.0, 0.4.0, ...) con changelog e tag. Correzioni: 0.x.y. La **1.0.0** solo con tutto provato su telefono, TV, PC e joystick veri.

## 0. Regole
- AGENTS.md, TypeScript strict, `src/sim` puro, non riscrivere `ball.ts` e `scoring.ts`, non indebolire i test, numeri in `src/config.ts`, nessun motore o framework UI, solo asset con licenza libera in `assets/CREDITS.md`.
- `REG-1` AGENTS.md chiede lo stile arcade: aggiornalo allo stile moderno di questo documento.
- `REG-2` Restano obbligatorie le CONDIZIONI e le fasi di `PIANO-G8.md` (personaggio in Blender, umano, personalizzabile, movimenti registrati, nessuna toppa sulla mesh). Riporta in `G9-STATO.md` ciò che di G8 non è ancora fatto.
- `REG-3` Dal gioco di riferimento si prendono **idee**: niente suo codice, asset, nome, logo, scritte, colori di marca o sede. I suoi video non si committano.
- `REG-4` **Blender 5.2 e realismo umano** (aggiunto dall'autore il 01/01/2027): movimenti, corpi umani e personaggi devono essere il più possibile simili a un essere umano reale (condizione C4 di `docs/PIANO-G8.md`); sorgenti, script ed esportazioni usano Blender 5.2.

## 1. Cosa mostrano i video di riferimento (agitennis.online)
Tre video: partita orizzontale su terra (15 s), filmato promozionale (49 s), partita su telefono in verticale (20 s). Le durate indicate sono stime.

**Cerchio del tempismo (il cuore)**
1. Quando la palla arriva, attorno ai piedi appare un grande cerchio bianco sottile, appiattito in prospettiva, con un piccolo cerchio fisso al centro.
2. Il cerchio grande si stringe verso quello piccolo in circa 0,7-1 s: quando coincidono è il momento giusto.
3. Caricando, un arco **giallo** più spesso si riempie lungo il cerchio; vicino al momento buono compare un filo verde.
4. Al colpo, un cerchietto breve nel punto di contatto e una parola piccola sopra il campo: «Early» (rosa salmone) o «Perfect» (verde), che sale e sfuma in circa 1 s.
5. Nel campo avversario un piccolo anello segna un punto a terra (rimbalzo o bersaglio).
Nessuna barra, nessun pannello.

**Movimento**
Il giocatore corre da solo verso la palla con passi d'aggiustamento, si apre di fianco, piega molto le gambe, pianta il piede, colpisce, recupera con incroci e torna verso il centro. In attesa tiene la racchetta a due mani davanti. Si vedono affondi, scivolate, dritto in allungo, rovescio a una mano, smorzata, smash, colpo fra le gambe.

**Camera**
Alta dietro il giocatore, segue di lato e in profondità con molta morbidezza; il campo ruota leggermente in prospettiva. In verticale il giocatore sta nel terzo basso e si vede sopra lo skyline. In certi momenti si abbassa e si alza lo sguardo in modo continuo, senza stacchi.

**Riprese del filmato**
Dal basso sul servizio con sole in controluce; carrello laterale sul dritto in corsa; a livello rete sullo smash; verticale dall'alto sul servizio (erba consumata sulla riga); primo piano del viso; pubblico che applaude dietro la rete; arbitro seduto; rimbalzo sulla riga a pochi centimetri; panoramiche veloci con scia di movimento fra due inquadrature; sfondo sfocato; didascalia in basso a sinistra con nome del colpo e velocità.

**Interfaccia**
Tabellone piccolo in alto a sinistra; pausa in alto a destra; scheda del colpo (nome, chi, giri, velocità grande, una lineetta) in basso a sinistra in orizzontale, in alto a destra in verticale; esito in grande («Net», «Winner») con sotto a chi va il punto. Menu: colonna a sinistra sopra la scena viva, riga scelta evidenziata a fondo chiaro, valori con frecce. Schermata giocatore: elenco a sinistra, atleta in posa a destra. Carattere senza grazie, largo e netto.

**Mondo**
Palla con scia sottile che segue la traiettoria; giorno, mezzogiorno, tramonto, notte con fari; terra con segni di scivolata, erba consumata; raccattapalle e giudici in piedi; maglie con orlo e maniche che si muovono.

**Cosa i video non mostrano:** il dito sul telefono, i tasti, la close call con la distanza. I comandi della sezione 3 sono quindi una proposta, da provare.

## 2. Menu e interfaccia
- `UI-1` Home: Gioca, Personaggio, Impostazioni, Come si gioca (pagina dei comandi). Sfondo: lo stadio vivo con camera lenta.
- `UI-2` Gioca: avversario, difficoltà, superficie, momento della giornata, formato, Inizia. Ricorda le scelte.
- `UI-3` Impostazioni: Audio, Comandi, Grafica, Replay, Accessibilità. Pausa: Riprendi, Impostazioni, Nuova partita, Esci.
- `UI-4` Stile moderno, minimale, non arcade: un carattere libero (verificare la licenza), due pesi, pannelli scuri traslucidi, **un accento tuo**, variabili CSS in un solo file.
- `UI-5` Cursore che scivola fra le voci con molla smorzata (circa 180 ms); transizioni 120/180/280 ms; solo `transform` e `opacity`; 60 fps.
- `UI-6` Identico con dito, mouse, tastiera, joystick, telefono. Bersagli di almeno 44 px. Rispetta «riduci movimento».
- `UI-7` In partita solo: tabellone, pausa, scheda del colpo (km/h), esito del punto, cerchio del tempismo.
- `UI-8` Rimuovi NES.css e Press Start 2P; `src/ui/` con `screens/`, `components/`, `theme.css`, un unico gestore di navigazione.

## 3. Giocabilità
- `GIO-1` **Movimento semiautomatico**: reazione 0,15-0,3 s, corsa al punto di contatto con passi veri, appoggio, recupero, ritorno in posizione. Aiuto: Pieno (predefinito su telefono), Parziale, Manuale.
- `GIO-2` Non arriva su tutto: accelerazione, velocità e reazione realistiche.
- `GIO-3` **Carica** tenendo premuto (mentre corre), **mira** durante la carica, **rilascio** a tempo.
- `GIO-4` Ellisse d'errore della mira che cresce con corsa, allungo, potenza, palla difficile, fatica.
- `GIO-5` Colpi: piatto, top, slice, lob, smorzata, volée, smash, tre servizi, dritto in allungo, colpo fra le gambe (solo di recupero con palla alle spalle).
- `GIO-6` Qualità del contatto dipende da tempo ed equilibrio, e **si vede** nell'animazione.

| Azione | Telefono (proposta) | Tastiera | Joystick |
|---|---|---|---|
| Carica | appoggia e tieni | J/K/L/I/Spazio | tasti frontali |
| Mira | trascina | frecce | stick destro |
| Rilascio | alza il dito | lascia | lascia |
| Piatto / top | su corto / lungo | tasti distinti | tasti distinti |
| Slice / smorzata | giù lungo / corto | tasti distinti | tasti distinti |
| Lob | su e tieni | tasto | tasto |
| Correzione piedi | secondo dito | frecce fuori carica | stick sinistro |
| Servizio | tieni (lancio), swipe al culmine | due pressioni | due pressioni |

- `CTL-1` Mobile giocabile da solo, verticale e orizzontale (`src/input/touch.ts`).
- `CTL-2` PC con tastiera. `CTL-3` Joystick. `CTL-4` Estrema: telefono come racchetta, mantenuta e verificata.
- `CTL-5` Tutti producono lo stesso `MatchInput`.

## 4. Indicatori
- `IND-1` Cerchio che si stringe, come in sezione 1, legato al tempo reale di arrivo della palla nella simulazione.
- `IND-2` Chiusura con moto «a molla» `p = 0.5 - 0.5*cos(PI*t/T)`; prova anche il moto lineare e tieni quello che si legge meglio.
- `IND-3` Arco di carica giallo; filo verde nella zona perfetta.
- `IND-4` Parola «Presto / Perfetto / Tardi» che sale e sfuma; cerchietto al contatto.
- `IND-5` Segno di rimbalzo previsto o bersaglio, disattivabile.
- `IND-6` **Il «boom» attuale, legato a tipo di colpo e qualità, resta.**
- `IND-7` Un unico sistema: via arco, barre e scritte vecchie che duplicano.

## 5. Camera
- `CAM-1` Elimina «Regia TV», la doppia modalità, il tasto e i parametri `regia`.
- `CAM-2` Camera unica dinamica, alta dietro il giocatore, molla critica su posizione e sguardo.
- `CAM-3` Palla e avversario sempre inquadrati, in verticale e orizzontale (test su funzione pura).
- `CAM-4` Più bassa sul servizio, si alza sul lob, stringe sui colpi forti, panorama tra i punti.
- `CAM-5` Opzione «camera ferma».

## 6. Replay da televisione
- `REP-1` Riprese dinamiche (carrello, orbita, braccio che sale, zoom lento), fuoco sul soggetto, sfondo sfocato, mai una camera immobile.
- `REP-2` Catalogo: dal basso in controluce, laterale basso, livello rete, dall'alto, primo piano viso, dietro la palla, sul rimbalzo, sui piedi, pubblico, arbitro.
- `REP-3` Rallentatore variabile dentro la stessa ripresa: 0,25x al contatto, 0,6x prima e dopo, rampe morbide.
- `REP-4` Transizioni con panoramica veloce; didascalia con colpo e km/h.
- `REP-5` Regia per evento (ace, vincente, scambio lungo, recupero, rete, game, set), senza ripetere; 3-6 s; salta con un tocco; frequenza regolabile.

## 7. Close call
- `CC-1` Entro 30 mm dalla riga: zoom dall'alto, impronta ellittica, «FUORI di 4 mm» / «DENTRO di 2 mm».
- `CC-2` Toccare la riga è dentro; decide solo la simulazione. Test a -1, 0, +1 mm.

## 8. Segni e scia
- `SEG-1` Terra: impronta della palla secondo angolo e velocità, orme, strisciate. Persistono nel set.
- `SEG-2` Erba: usura che cresce a fondocampo. Cemento: nessun segno.
- `SCI-1` Scia sottile che segue la traiettoria recente e sfuma; tinta diversa per tipo di rotazione; nessun bagliore grande.

## 9. Ambiente
- `AMB-1` Nel menu: giorno, tramonto, notte (con fari); cielo, sole, ombre e colore coerenti.
- `AMB-2` Meteo casuale e fisso per la partita, vento casuale: **non** scelti dal menu.
- `AMB-3` Le sedi e le superfici attuali restano (sono migliori del riferimento).
- `AMB-4` Palla e righe leggibili in ogni combinazione.

## 10. Persone vive
- `PUB-1` Personaggi in Blender: pubblico, raccattapalle, giudici, arbitro, con varietà di corpo e vestiti.
- `PUB-2` Teste e busto seguono la palla; applauso, alzarsi, delusione, conversazione; silenzio prima del servizio; fasi sfalsate.
- `PUB-3` Arbitro annuncia; giudici col braccio; raccattapalle corrono, si inginocchiano, porgono palle.
- `PUB-4` Istanze e animazione cotta per i lontani; scheletro per i vicini; sotto 2 ms per fotogramma.

## 11. Giocatori
- `GIC-1` Correggi colletto, capelli a scodella, mani rigide, maglia che di spalle diventa grigia.
- `GIC-2` Movimenti registrati per tutte le azioni della sezione 1 (elenco clip in PIANO-G8).
- `GIC-3` Maglietta, maniche e pantaloncini: pieghe in normal map e ossa a molla; seguono corsa, torsione e vento senza compenetrare.
- `GIC-4` Piedi che non scivolano (sotto 3 cm), ombre di contatto.

## 12. Personalizzazione
- `PER-1` Schermata con atleta in posa che ruota col dito, elenco a lato.
- `PER-2` Nome, uomo/donna, altezza, corporatura, viso, pelle, capelli e colore, barba, rovescio a una o due mani, mano.
- `PER-3` Almeno 6 maglie, 5 pantaloncini o gonne, 4 scarpe, fascia, cappello, polsini, racchette; colori e motivi originali senza marchi.
- `PER-4` Completi pronti, casuale, salvataggio in `aspetto.json`; avversari diversi tra loro.
- `PER-5` Uno scheletro, shape key comuni, maschera del corpo per capo, LOD, caricamento solo dei pezzi usati.

## 13. Codice e prestazioni
- `COD-1` Dividi `main.ts` in `app/`, `input/`, `camera/`, `replay/`, `ui/`, prima senza cambiare comportamento.
- `COD-2` Via codice e asset morti.
- `PRE-1` 60 fps su PC, almeno 30 su telefono medio e TV; livelli di qualità automatici.
- `PRE-2` Annota tempo di primo caricamento e peso di `dist` a ogni versione.

## 14. Fasi
| Versione | Contenuto |
|---|---|
| 0.2.0 | sezione V |
| 0.3.0 | REG, COD, UI |
| 0.4.0 | GIO, CTL (tastiera, joystick), IND |
| 0.5.0 | CTL (telefono ed Estrema), CAM |
| 0.6.0 | GIC e fasi aperte di G8 |
| 0.7.0 | SEG, SCI, CC |
| 0.8.0 | REP |
| 0.9.0 | AMB, PUB |
| 0.10.0 | PER |
| 1.0.0 | PRE, tutto `G9-STATO.md` verificato su dispositivi veri |

## 15. Consegna di ogni fase
Elenco dei codici chiusi, test e build, screenshot prima e dopo, video breve di gioco, cosa non è stato provato e perché. Poi fermati.
