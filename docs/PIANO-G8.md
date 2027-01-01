# G8: personaggio reale, movimenti reali, colpi reali

Base: master 6ba6e2b. Screenshot del 31/12: vista Vicina, qualità alta, rendering software (quindi lento). Immagini in `docs/g8/`.

## CONDIZIONI OBBLIGATORIE (vengono prima di tutto il resto)
Se una sola non è rispettata, il lavoro **non è accettato**, anche con tutti i test verdi.

### C1. Il personaggio nasce in Blender
- Il modello, lo scheletro, i pesi, i vestiti e i capelli si fanno e si correggono **solo in Blender**. In repo ci sono il sorgente `art/atleta.blend` (o Git LFS) e gli script in `tools/blender/` che da quello esportano i GLB.
- Il gioco carica il GLB e **non modifica mai la mesh**: niente correzioni di vertici a runtime.
- Se Blender non è disponibile sulla macchina, **fermati e dillo**. Vietato sostituirlo con forme costruite dal codice o con toppe.

### C2. Deve sembrare un essere umano che gioca a tennis
Tutte vere, guardando i provini:
- corpo adulto atletico, proporzioni umane, collo, spalle, gomiti, polsi, mani con cinque dita, ginocchia e caviglie riconoscibili;
- viso con occhi, naso, bocca, orecchie, sopracciglia; pelle con colore e rilievo, non una tinta piatta;
- capelli che sembrano capelli;
- abbigliamento da tennis con pieghe, orli puliti, calze e scarpe;
- impugnatura vera: le dita chiudono il manico;
- posa di attesa, corsa e colpi che un tennista riconosce: ginocchia piegate, peso sugli avampiedi, spalle e anche che ruotano, braccio libero che equilibra;
- nessun foro, arto dentro il corpo o racchetta dentro le gambe.

Prova del nove: in un fermo immagine da vicino, una persona che non conosce il gioco dice subito «è un tennista».

### C3. Personalizzabile in futuro
- **Uno scheletro unico** per tutti: le animazioni valgono per ogni personaggio. Nomi delle ossa fissi e scritti in `docs/SCHELETRO.md`.
- Corporatura con forme (shape key) glTF: altezza, peso, muscolatura, viso. I vestiti hanno **le stesse forme**, così seguono il corpo.
- Parti intercambiabili, ognuna un GLB: corpo, testa, capelli, maglia, pantaloncini o gonna, scarpe, fascia, polsini, racchetta. Ogni capo dichiara quale zona di corpo nasconde.
- Colori di pelle, capelli e divisa come parametri, non come texture duplicate.
- Un file `aspetto.json` descrive il personaggio; il menu di creazione scrive solo quello.
- Per ora bastano un uomo e una donna fatti bene. La struttura sopra va prevista subito; il menu completo dopo.

### C4. Somiglianza con un essere umano reale (aggiornamento 01/01/2027)
- **Movimenti, corpi umani e personaggi devono essere il più possibile simili a un essere umano reale**: proporzioni, volto, occhi, mani, pelle, abbigliamento, postura, corsa e colpi credibili; niente pose legnose, forme stilizzate o manichini.
- Vale per giocatori, pubblico, raccattapalle, giudici e arbitro (G9: `PUB-1`…`PUB-4`, `GIC-1`…`GIC-4`, `PER-1`…`PER-5`).
- Si lavora con **Blender 5.2** (aggiornato dall'autore il 01/01/2027; sulla macchina 5.2.6 LTS). I provini si rifanno a ogni fase.
- Prova: fermo immagine da vicino e clip in movimento; una persona che non conosce il gioco deve riconoscere subito un tennista / una persona vera.

### Punto di controllo
Prima di animare, mostrami **solo il personaggio fermo**: fronte, lato, dietro, 3/4 e primo piano del viso, renderizzato sia in Blender sia nel gioco. Vai avanti solo dopo il mio sì.

## 0. Obiettivo e regole
Un tennista adulto, intero in ogni posa, con proporzioni vere, piedi che non scivolano, colpi che partono dalle gambe. Riferimenti: `docs/SCHELETRO.md` e i provini in `docs/g8/`.
Onestà: con asset liberi e un browser non si arriva al fotorealismo da console; un essere umano credibile, intero e fluido è invece il minimo richiesto. Prima l'integrità, poi la bellezza.

Regole: AGENTS.md; TypeScript strict; `src/sim` puro; non riscrivere `ball.ts` e `scoring.ts`; non indebolire i test; numeri in `src/config.ts`; asset CC0, CC BY, CC BY-SA o MIT in `assets/CREDITS.md`. Una fase, un commit, screenshot, stop. **Una fase è finita quando lo dicono le immagini, non solo i test** (485 test passano e il personaggio è rotto).

## 1. Diagnosi (cosa si vede)
| # | Difetto | Dove si vede | Gravità |
|---|---|---|---|
| D1 | Un avambraccio attraversa il busto ed esce dalla schiena | attesa, vista da dietro | blocca |
| D2 | Spalle e parte alta delle braccia spariscono nella maglietta; fori al collo e alle spalle | di profilo, servizio | blocca |
| D3 | Busto deformato, pantaloncini con bordo a denti e fianchi gonfi | servizio, corsa | alta |
| D4 | Maglietta bianca senza pieghe, pelle piatta e scura, viso senza dettaglio | sempre | alta |
| D5 | Immagini doppie di racchetta e corpo (scie trasparenti) | qualità alta, anche col vecchio personaggio | alta |
| D6 | Racchetta che compenetra cosce e pantaloncini | attesa al servizio | alta |
| D7 | Corsa con busto rigido e braccia in posa | spostamenti | alta |

Il vecchio personaggio (`?atleta=base`) è intero e nettamente migliore, pur essendo più un ragazzo che un atleta.

**Cause probabili (da confermare, non sono dimostrate):**
- `athlete-m.glb` ha il corpo in posa A e lo scheletro in posa T. `poseFix.ts` prova a indovinare e ruotare i vertici a runtime, `bodyMask.ts` schiaccia il corpo sotto i vestiti. Sono due toppe su un file sbagliato.
- 52 ossa senza clip proprie: le pose sono ricostruite da `human.ts`, `aim.ts`, `retarget.ts`, `hands.ts`, `stride.ts`, `poses.ts` (oltre 3000 righe con i file di contorno), che si sovrascrivono a vicenda.
- D5: l'anti-aliasing temporale usa solo il movimento della camera; le parti che si muovono da sole lasciano scie. Il mio rendering lento le accentua.

## Fase 0: fermare il danno (mezza giornata)
1. In `src/main.ts` il predefinito torna `base`; l'atleta nuovo solo con `?atleta=mpfb`.
2. Confronta qualità alta con `?qualita=media` su un PC vero. Se le scie spariscono, spegni l'anti-aliasing temporale (usa SMAA) finché non ci sono i vettori di movimento per le mesh animate.
3. Crea `tools/foto.mjs`: stessa scena, stessi istanti, 4 angoli (fronte, lato, dietro, 3/4) per attesa, corsa, dritto, rovescio, servizio, volée. Salva un foglio di provini. Si rifà a ogni fase.

## Fase 1: corpo, in Blender
Serve **Blender 5.2** (aggiornato dall'autore il 01/01/2027; 5.2.6 LTS sulla macchina) con MPFB. Tutto da script ripetibile: `blender -b -P tools/blender/atleta.py`.
1. Corpo maschile e femminile adulti, atletici: altezza 1,85 e 1,75 m, spalle più larghe dei fianchi, circa 7,5 teste.
2. Scheletro **game engine** di MPFB, con ossa di torsione per braccio, avambraccio e coscia.
3. Posa di riposo **identica** per mesh e scheletro (applica la posa come riposo prima di esportare). Scala e rotazioni applicate, unità in metri.
4. Per ogni capo, un gruppo di vertici del corpo da nascondere (vale C3: i capi si cambiano). Il taglio si decide in Blender.
5. Pesi: controllo a mano su spalle, ascelle, gomiti, anche, ginocchia. Massimo 4 ossa per vertice.
6. Forme di correzione per spalla alzata, gomito piegato, anca flessa.
7. **Elimina `poseFix.ts` e `bodyMask.ts`.**

Verifica in Blender prima di esportare, con 8 pose estreme: servizio a braccio alto, caricamento del dritto, rovescio a due mani incrociato, affondo, scivolata, braccia conserte, accovacciato, torsione del busto a 60°. Nessun foro, nessuna compenetrazione.

Budget di partenza (da misurare): alta 35k triangoli e texture 2K; media 20k e 1K; bassa 10k e 512; al massimo 3 materiali. Esporta GLB con Meshopt e WebP.

## Fase 2: vestiti, viso, capelli
- Maglietta tecnica aderente con maniche vere, colletto chiuso, pantaloncini al ginocchio con orlo pulito, polsini, calze, scarpe con suola e lacci.
- Pieghe e cuciture in normal map cotta da una mesh ad alta risoluzione; roughness diversa per cotone, pelle, gomma.
- Colori divisa scelti dal menu come tinta, non come texture separate.
- Pelle: colore, normal, roughness, variazione su viso, collo, braccia. Sudore: roughness che scende con la fatica.
- Occhi che seguono la palla, sopracciglia, capelli a card in un solo materiale.

## Fase 3: movimenti, sorgenti e preparazione
**Sorgenti.** Colpi attuali: clip BVH da registrazioni di studenti, corte (56-111 fotogrammi). Restano come base solo se superano i provini. Spostamenti: 100STYLE (CC BY 4.0), CMU, Universal Animation Library di Quaternius. Servizio: il dataset dell'Università di Bath (doi 10.15125/BATH-01454, CC BY 4.0, motion capture a marker); controllare formato e contenuto. 3DTennisDS (dritto, rovescio, volée): verificare che i dati siano scaricabili e con quale licenza. Se una sorgente manca, la clip si anima a mano in Blender sopra un video di riferimento **girato da te**. Non usare Mixamo nel repo pubblico.

**Preparazione in Blender** (`tools/blender/clips.py`): riadattamento allo scheletro, pulizia dei tremolii, piedi bloccati negli appoggi, velocità della radice estratta, marcatori `appoggioSx`, `appoggioDx`, `contatto`, 60 fps. Tutte in un GLB di animazioni condiviso.

**Elenco clip**
| Gruppo | Clip |
|---|---|
| Attesa | posizione di attesa, saltello sul posto, split-step |
| Partenze | primo passo destro, sinistro, avanti, indietro, incrocio |
| Corsa | aggiustamento laterale, corsa avanti, scatto, indietro, incrocio lungo |
| Frenate | stop destro, stop sinistro, inversione, scivolata terra, scivolata cemento |
| Dritto | neutro, aperto in corsa, in avanzamento, in allungo, slice |
| Rovescio | due mani, una mano, in corsa, slice, in allungo |
| Gioco a rete | volée dritto e rovescio, smash, smorzata, lob |
| Servizio | routine, piatto, slice, kick, ricaduta |
| Recupero | ritorno incrociato, rialzo dopo tuffo |
| Tra i punti | esultanza, delusione, camminata, asciugarsi |

## Fase 4: sistema di animazione nel gioco
Sostituisce la costruzione delle pose a mano. Usa `THREE.AnimationMixer`, nessuna dipendenza nuova.
Ordine di calcolo, uno solo, ogni fotogramma:
1. **Spostamento**: miscela per velocità e direzione, allineata sulla fase del passo.
2. **Colpo**: strato sulla parte alta mentre si corre; a tutto il corpo quando il giocatore si pianta.
3. **Tempo**: la clip viene accelerata o rallentata (0,85-1,15) perché `contatto` cada nell'istante della simulazione.
4. **Contatto**: IK sul braccio destro di pochi gradi per portare le corde sulla palla (massimo 20°; oltre si sceglie un'altra clip).
5. **Piedi**: IK con blocco durante l'appoggio e altezza del bacino adattata.
6. **Testa e occhi** sulla palla; mano sinistra sulla racchetta quando serve.
Transizioni di 0,08-0,20 s. Nessun altro file può scrivere sulle ossa. I vecchi moduli restano dietro `?anim=vecchia` finché i provini nuovi non sono migliori.

## Fase 5: spostamenti
Valori di partenza, da tarare.
| Superficie | Accelerazione m/s² | Frenata m/s² | Scivolata |
|---|---|---|---|
| Cemento | 7 | 9 | corta, solo in recupero |
| Terra | 6 | 5 | 0,6-1,5 m, controllata |
| Erba | 5 | 5 | rara, con perdita d'appoggio |
- Velocità massima indicativa 6,5 m/s; il primo passo dipende dallo split-step fatto a tempo.
- Cambiare direzione richiede frenata, appoggio esterno, ripartenza: niente inversioni istantanee.
- Negli ultimi 0,4 s: passi corti di aggiustamento e piede d'appoggio piantato.
- Il bacino si inclina in accelerazione e in frenata; scivolamento dei piedi sotto 3 cm (`footSlip.ts`).

## Fase 6: i colpi
Ogni colpo ha cinque momenti, visibili nei provini.
| Colpo | Preparazione | Caricamento | Accelerazione | Contatto | Finale |
|---|---|---|---|---|---|
| Dritto | spalle ruotate, sinistra avanti | peso sulla gamba destra, ginocchia piegate | anche, poi busto, poi braccio | davanti al corpo, braccio quasi disteso | sopra la spalla sinistra |
| Rovescio 2 mani | unità spalle-racchetta | gamba sinistra | anche e due braccia insieme | davanti al fianco destro | sopra la spalla destra |
| Servizio | lancio con il sinistro disteso | posizione a trofeo | spinta delle gambe | il punto più alto | ricaduta sul piede sinistro in campo |
| Volée | racchetta già davanti | passo incontro | minima | davanti | corto, senza ampiezza |
(Descrizione per un destrimano; il mancino è speculare.)

La qualità della simulazione sceglie la variante: in equilibrio, in corsa, in allungo. Un colpo in ritardo si deve **vedere** in ritardo.

## Fase 7: giocabilità e interfaccia
- Tieni premuto mentre corri, rilascia a tempo, mira durante la preparazione.
- Cursore a molla (lento, veloce, lento): `p = 0.5 - 0.5*cos(PI*t/T)`, per servizio, tempismo e anello.
- Menu: un cursore che scivola fra le voci (circa 180 ms), solo `transform` e `opacity`, 60 fps.
- Banco automatico: i lisci non devono aumentare.

## Accettazione (per ogni fase)
- Foglio di provini prima e dopo, da 4 angoli.
- Zero fori, zero arti dentro il corpo, zero racchetta dentro le gambe, in tutti i fotogrammi dei provini.
- Video di uno scambio di 20 secondi visto a 0,25x.
- fps misurati su PC (obiettivo 60) e TV (almeno 30 in bassa); peso di `dist` annotato.
- Se il risultato è peggiore di prima, non si unisce a master.

## Ordine
0, 1, 2 (corpo presentabile), **punto di controllo**, poi 3, 4 (movimento vero), poi 5, 6, 7. La Fase 6 si fa un colpo alla volta, partendo dal dritto.
