# Movimento, colpi e palla realistici

Documento per l'AI che sviluppa `tennis-phone`. Scritto il 27/12/2026 sul codice di `master` al commit `34e29b6` (252 test passati). **Aggiornato lo stesso giorno dopo aver visto i due video di riferimento: la sezione «Priorità» comanda sul resto.**

Nel repo esiste già una «Tappa 6» che parla di ambiente (`docs/REALISMO-PIANO.md`). Per non confonderle, le fasi di questo documento si chiamano **M0–M6**. Salvare il file come `docs/MOVIMENTO-REALE.md`.

## 0. Regole di lavoro

- Rispetta `AGENTS.md`: una fase alla volta, `npm test` e poi `npm run build`, non indebolire i test.
- `src/sim/ball.ts` e `scoring.ts` **non si riscrivono**. Qui si propongono solo aggiunte con parametri nuovi, da approvare prima.
- Leggi le skill `tennis-characters`, `tennis-ball-physics`, `tennis-rules`, `game-ai`.
- Ogni numero è marcato: **[V]** dichiarato nei video di riferimento, **[S]** studio o fonte citata, **[C]** misurato o letto nel codice, **[P]** proposta mia, da tarare.
- Gli studi hanno campioni piccoli (spesso 6–20 giocatori). Sono riferimenti, non leggi.
- Niente nomi di atleti o tornei reali nel gioco.

---

## PRIORITÀ (dai due video di «Tennis Ultra»)

Video 1: «Update 0.1, we rebuilt the legs». Video 2: «Behind the scenes, the science inside one tennis shot». Guardati per immagini, non ascoltati. I numeri sono **dichiarati dall'autore sul suo gioco** e marcati **[V]**: sono ottimi obiettivi, ma non sono studi. Si prendono idee e misure, non nome, grafica, campo o modelli.

### Cosa si vede

**Video 1, le gambe in quattro punti**
1. **Load, push, go.** Il corpo scende prima di partire. In sequenza: ginocchio da 42° a circa 94° di flessione, anche giù fino a 20 cm, velocità da 1,3 a 4 m/s. Entrambe le ginocchia piegano, un piede spinge, primo passo lungo e basso [V].
2. **Giunti con limiti morbidi.** La caviglia è libera, poi più rigida, poi si ferma. A schermo: piega di 23–36° [V].
3. **Colpisce in corsa, frena dopo.** Impatto a 3,0 m/s, poi appoggio del piede esterno, poi arresto [V].
4. **Gambe districate.** Su 9 partite (25 minuti): contatti tra le gambe da 1.006 a 46, piedi incrociati male da 433 a 8 [V].

Segue uno scambio intero che mostra: corsa sulla smorzata, ritorno sotto il pallonetto, volée smorzata, sprint e affondo, passante con i piedi piazzati, ultima corsa, rovescio vincente.

**Video 2, un colpo misurato**
- **Corpo:** 22 giunti a 120 campioni al secondo. Picchi del diritto: anche −125 ms (364°/s), torace −50 ms (692°/s), mano −42 ms (52 km/h), racchetta 0 ms (124 km/h). Stesso ordine in 92 diritti su 92 [V].
- **Passi:** falcate tra 0,92 e 1,55 m fino a 5,5 m/s; slittamento del piede a terra **0,00 mm** [V].
- **Palla:** nel diritto mostrato l'aria vale circa 1,3 g a 91 km/h contro 1,0 g di gravità; il top aggiunge circa 0,4 g verso il basso [V].
- **Spin:** 21 palle a 108 km/h e stesso angolo: senza spin 23,2 m, con 3000 giri di top 17,3 m, con 1000 di taglio fuori [V].
- **Numeri:** 11.914 colpi, 7,4 ore, 44,9 km di corsa; top 46%, taglio 23%, piatto 16%, servizio 10%; il 74% dei colpi di scambio dentro il campo cade a meno di 3 m dal fondo; altezza tipica sopra la rete 1,11 m [V].
- **Confronto con giocatori veri** (colpi larghi in corsa, velocità laterale all'impatto): veri 2,9 m/s, il suo gioco oggi 2,2, prima 1,1. Campione reale: 20 colpi, fonte non indicata [V].
- Si vedono anche servizio a 162 km/h, sprint a 5,7 m/s, top a 2510 giri/min [V].

### Confronto con il nostro gioco

Misurato il 27/12 su 60 partite simulate con un giocatore automatico (telefono) o a tasti, senza grafica. Non sono partite di persone.

| Misura | Tennis Ultra [V] | Noi [C] | Giudizio |
|---|---|---|---|
| 3000 giri di top a 108 km/h (angolo che dà 23,2 m senza spin) | 17,3 m | **17,2 m** | la palla è già a posto |
| Altezza sopra la rete, mediana | 1,11 m | 1,13–1,24 m | vicina |
| Colpi a meno di 3 m dal fondo | 74% | 70–71% | vicina |
| Velocità all'impatto, colpi larghi in corsa | 2,2 (veri 2,9) | **0,3–0,8** col telefono, **0–0,2** a tasti | **il problema n. 1** |
| Ordine nel diritto | anche, torace, mano, racchetta | **torace (−40 ms) prima del bacino (−20 ms)**, racchetta a +40 ms | sbagliato |
| Testa racchetta nel diritto | 124 km/h | circa 52 km/h | troppo lenta |
| Rotazione anche / torace | 364 / 692 °/s | 196 / 444 °/s | troppo lenta |
| Slittamento dei piedi | 0 mm | presente sopra circa 3 m/s | da correggere |
| Top nel diritto | circa 2250–2510 giri/min | circa 1800 | basso |

Il nostro giocatore **corre, si ferma, poi colpisce**. È questo che fa sembrare i movimenti finti, più della grafica.

La nostra resistenza dell'aria è un po' più bassa della sua (1,22 g contro circa 1,3 a 91 km/h), ma il risultato sul campo coincide. **La fisica della palla non è una priorità.**

### Le priorità, in ordine

**P1. Colpire in corsa e frenare dopo.** (`sim/autoMove.ts`, `ai.ts`)
- Oggi la velocità voluta è proporzionale alla distanza dal bersaglio (`gap * 5`): il giocatore rallenta e arriva fermo.
- Nuovo [P]: sulle palle larghe il piano è «essere sul punto all'istante dell'impatto a circa 2,5–3 m/s», poi appoggio esterno e frenata (circa 0,5 m con 8 m/s²), poi recupero.
- Sulle palle comode resta il piede piazzato.
- **Fatto quando:** mediana 2,2–2,9 m/s all'impatto nei colpi con almeno 3 m/s a −0,4 s, e percentuale di palle raggiunte non peggiore di oggi.

**P2. Piedi che non slittano e non si intrecciano.** (`render/mocapRun.ts`, `player.ts`, `retarget.ts`)
- Blocco del piede con IK (§2.5), andature laterali e sprint veri (§4).
- Controllo nuovo di distanza tra stinco e stinco e tra piede e piede: se si compenetrano, spostare l'appoggio.
- **Fatto quando:** slittamento sotto 1 cm; contatti tra gambe ridotti almeno del 90% rispetto alla prima misura.

**P3. Caricare, spingere, partire.** (`render/`, `sim/footwork.ts`)
- Prima del primo passo: ginocchia da circa 40° fino a 80–95°, anche giù di 15–20 cm, poi spinta del piede opposto e primo passo lungo. Valido dopo ogni split step.
- La profondità è proporzionale all'urgenza [P].
- **Fatto quando:** si vede a 0,25× e il tempo per raggiungere la palla non aumenta di oltre 0,05 s.

**P4. La potenza sale dal corpo.** (`render/mocapPlayer.ts`, `tools/mocap/build_clips.py`)
- Obiettivo per il diritto [V]: anche −125 ms, torace −50, mano −42, racchetta 0. Lo studio di Landlinger (§3.1) dà −75, −57, −37, 0: l'ordine è lo stesso.
- Sostituire o ritemporizzare il diritto, correggere il salto di 0,17 s (§3.5).
- **Fatto quando:** test automatico sull'ordine dei picchi per ogni clip.

**P5. Giunti con limiti morbidi.** (`render/retarget.ts`)
- Per caviglia, ginocchio, anca, gomito, polso: zona libera, zona che resiste, limite [P]: caviglia circa 25° libera e 40° limite, ginocchio 0–140°.
- Mai un arresto secco.

**P6. Misurare tutto.** Vista di debug con scheletro, impronte, lunghezza delle falcate, velocità, grafico dei picchi; banco da almeno 10.000 colpi (§6). È il modo per sapere se P1–P5 funzionano.

**Dopo:** spin e velocità «Reale» (§5.3), impatto dalla racchetta (§5.4), scritte da regia (km/h, «vincente»).

### Scambio di collaudo

Riprodurre in automatico, e riguardare a 0,25×: scambio da fondo, smorzata, pallonetto da rincorrere all'indietro, volée smorzata, sprint e affondo, passante, ultima corsa e vincente. Se una sola transizione scatta, slitta o si intreccia, la fase non è finita.

---

## 1. Dove siamo oggi

Per l'ordine di lavoro vale la sezione Priorità.

### 1.1 Cosa c'è già [C]

| Area | Stato |
|---|---|
| Aria | Resistenza (Cd fisso 0,507) e portanza Magnus che dipende da spin e velocità (`ball.ts`) |
| Rimbalzo | Restituzione e attrito per superficie, con scambio di spin |
| Gambe | Accelerazione, frenata, scivolate e perdite di appoggio per superficie (`footwork.ts`) |
| Mocap | 7 colpi (Tennis-MoCap), andature (`gait.json`), gambe in corsa durante il colpo |
| Split step | Saltello procedurale di 0,24 s quando la palla parte verso il giocatore |

**Sull'aria che «tira più della gravità»: nel tuo gioco succede già.** [C] A 27 m/s (97 km/h) la sola resistenza vale 1,39 volte la gravità. A 33 m/s con 2700 giri/min vale 2,08 volte, e la portanza 0,75 volte. La resistenza supera il peso sopra circa 23 m/s (83 km/h). Non serve rifare l'aerodinamica.

### 1.2 Cosa rompe il realismo [C], in ordine di importanza

1. **Accelerazioni da supereroe.** `PLAYER.auto.accel` è 18 m/s²; in frenata sul cemento diventa circa 30 (moltiplicatore 1,7). Un'analisi video pubblicata da [iTPA](https://www.itpamembers.org/wp-content/uploads/2020/10/ITPA-3.0-Tennis-Lateral-Movement-by-Doug-Eng-Part-1-and-2-PDF.pdf) misura picchi laterali di **4,7–4,8 m/s²** su due campioni [S, pochissimi casi].
2. **Piedi che pattinano.** Le andature laterali sono registrate a 1,52 m/s e la riproduzione è limitata a 2×: oltre circa 3 m/s i piedi non coprono la distanza percorsa. Oltre circa 3,95 m/s la corsa torna procedurale (tranne durante il colpo, dove le gambe mocap restano e scivolano). Non ho trovato nessun blocco del piede a terra.
3. **Un pezzo di colpo viene saltato.** La preparazione si ferma a −0,30 s dall'impatto (`PREP_WAIT`); quando parte lo swing la clip riprende da −0,13 s (`contactSweet`). I 170 ms in mezzo diventano una dissolvenza di 120 ms. Negli studi lì avvengono la massima rotazione di anche e spalle e la loro separazione.
4. **Le clip sono lente.** Picco della punta racchetta in `strokes.json`: diritto 14,4 m/s, rovescio 14,5–19,0, servizio 17,3. I professionisti stanno intorno a 33 m/s nel diritto e 38–47 nel servizio [S, §3]. Le cifre del file vengono da posizioni a 50 campioni al secondo, quindi il picco vero può essere un po' più alto.
5. **Palla più lenta e con meno spin.** Scambio 21–27 m/s (76–97 km/h) e circa 1800 giri/min; servizio 17–23,5 m/s e circa 670 giri/min (`SHOT`, `SERVE`).
6. **Il colpo non nasce dalla racchetta.** `shot.ts` sceglie velocità e spin fissi e poi cerca l'angolo che fa atterrare la palla sul bersaglio.
7. **Una sola clip per colpo.** Lo slice è la clip del diritto o del rovescio ritoccata; il recupero non ha mocap.

---

## 2. Piedi (la parte che si vede di più)

### 2.1 Split step

Cos'è: un saltello basso fatto mentre l'avversario colpisce, per atterrare sugli avampiedi pronti a partire (2,5–5 cm, [manuale tecnico](https://repository.bbg.ac.id/bitstream/1984/1/Tennis_skills_drills.pdf)).

Dati:
- In risposta al servizio, giocatori di livello mondiale staccano **+9 ms** dopo l'impatto del battitore e atterrano a **+152 ms**; la racchetta inizia a muoversi a +187 ms e i piedi a +266 ms ([Mecheri e altri](https://pure.port.ac.uk/ws/files/13666713/Mecheri_et_al._Accepted.pdf)) [S].
- Con lo split step si raggiunge il bersaglio prima (764 ms contro 868) ([Uzu e altri](https://informahealthcare.com/doi/abs/10.1080/02640410903233222)) [S]. Se è fuori tempo, a volte non ci si arriva.
- Il tempo cambia con la situazione di gioco ([Filipcic e altri](https://pmc.ncbi.nlm.nih.gov/articles/PMC5304278)) [S].

Da fare:
- `HOP_TIME` da 0,24 a circa **0,15 s**, partenza all'impatto avversario, altezza 3–5 cm [P].
- Fasi: piegamento, volo, atterraggio largo (piedi oltre le spalle), primo passo **dalla gamba opposta** alla direzione.
- La reazione di 0,15 s già presente in `autoMove.ts` coincide con l'atterraggio: tenerla.
- Deve esistere anche sopra le clip mocap, non solo nella posa procedurale.

### 2.2 Distanze, direzioni, velocità

- Spostamento medio tra un colpo e l'altro sul cemento: **4,5 m** uomini e 4,2 m donne; circa l'80% è entro 6 m ([Armstrong e altri, dati Hawk-Eye](https://jssm.org/jssm-23-1.xml-Fulltext)) [S].
- Circa il 70% del movimento è laterale e il 20% in avanti ([ITF Coaching Review](https://itfcoachingreview.com/index.php/journal/article/download/51/141/194)) [S].
- Velocità di picco tipica dei giocatori internazionali: **5 m/s** uomini, 4,2 donne ([rassegna con meta-analisi](https://pure.rug.nl/ws/files/838121922/s40279-022-01807-8.pdf)) [S].

Valori proposti [P]:

| Parametro | Oggi | Modalità «Reale» |
|---|---|---|
| Velocità massima | 6,0 auto / 7,0 manuale | 5,5 |
| Accelerazione | 18 | 6, con picco 7 dopo split step riuscito |
| Frenata (cemento) | circa 30 | 8 |

La velocità di 5,7 m/s vista nel video 2 [V] conferma l'ordine di grandezza.

Attenzione: con questi valori alcune palle diventano imprendibili. Vanno tarati insieme alla velocità della palla (§5) e con la prova in §6.

### 2.3 Catalogo dei passi

| Passo | Quando | Regola di scelta [P] |
|---|---|---|
| Attesa | palla lontana | piccoli appoggi continui, peso avanti |
| Split step | impatto avversario | sempre |
| Passi di aggiustamento | ultimo metro | 2–4 passetti |
| Side shuffle | fino a 2,5 m | busto verso la rete, piedi che non si incrociano |
| Passo incrociato e corsa | oltre 2,5 m | primo passo incrociato, poi corsa, anche ruotate |
| Affondo | palla al limite | ultimo passo lungo sulla gamba esterna |
| Scivolata | terra; cemento solo in allungo | gamba esterna che frena |
| Recupero | dopo il colpo | incrocio di spinta, poi shuffle verso il centro utile, mai di schiena |
| Arretramento | pallonetto | passo di lato e incroci all'indietro |

La sequenza «aggiustamento, shuffle, incrocio, sprint, stabilizzazione, recupero» segue lo schema di [Kovacs](https://www.lta.org.uk/siteassets/coach-hub/resources/off-court/mark-kovacs-movement.pdf). Le soglie in metri sono mie.

### 2.4 Appoggio al momento del colpo

Negli uomini d'élite la posizione aperta domina il diritto, ma cambia con giocatore e superficie: sulla terra 72–77% aperta; sull'erba uno dei due studiati scendeva al 34% ([Reid, Elliott, Crespo](https://pmc.ncbi.nlm.nih.gov/articles/PMC3761830), un set a testa) [S].

Regola [P]:
- in corsa laterale o sotto pressione → aperta o semi-aperta;
- palla comoda e corta → quadrata o chiusa, passo avanti;
- palla sul corpo → gira intorno con passetti;
- con tempo a disposizione il piede è fermo prima dello swing (−0,25 s); **sulle palle larghe si colpisce in corsa e si frena dopo** (P1).

### 2.5 Come impedire il pattinamento

1. **Fase legata alla distanza**, non al tempo (già così), e cambio clip prima di superare 1,3× la velocità registrata.
2. **Blocco del piede:** quando la clip dice «a terra», fissare il punto nel mondo e correggere la gamba con IK a due ossa. Descrizione pratica in [questo lavoro su motion matching](https://arxiv.org/pdf/2310.05215); [esempio in three.js](https://discourse.threejs.org/t/procedural-leg-ik-in-three-js-rapier/91203) (leggere la licenza prima di copiare).
3. **Inertialization** al posto della dissolvenza lineare tra pose: conserva il movimento quando si cambia clip ([spiegazione Ubisoft](https://montreal.ubisoft.com/?p=22999)).
4. **Motion matching** completo: solo quando ci saranno molti minuti di movimenti. Oggi le clip sono troppo poche.

**Misura di accettazione [P]:** durante l'appoggio il piede si sposta meno di 3 cm nel mondo.

---

## 3. Catena del colpo

Ordine: rotazione del busto → caricamento → spinta da terra → anche → tronco → braccio → racchetta → impatto avanti → finale.

### 3.1 Diritto: tabella dei tempi

Valori medi di giocatori professionisti, secondi rispetto all'impatto ([Landlinger e altri, 2010](https://pmc.ncbi.nlm.nih.gov/articles/PMC3761808/table/table002), 6 atleti) [S]:

| Evento | Tempo |
|---|---|
| Massima rotazione delle anche | −0,243 |
| Massima rotazione delle spalle | −0,231 |
| Massima separazione spalle-anche | −0,168 |
| Picco velocità del bacino | −0,075 |
| Picco estensione gamba posteriore | −0,069 |
| Picco velocità del tronco | −0,057 |
| Picco della spalla | −0,045 |
| Picco del gomito | −0,039 |
| Picco del polso | −0,037 |
| Racchetta, velocità orizzontale massima | −0,002 |
| Rotazione interna della spalla | +0,024 |

Angoli e traiettoria ([rassegna](https://pmc.ncbi.nlm.nih.gov/articles/PMC3761830)) [S]:
- preparazione: anche circa 90°, spalle circa 110° rispetto alla linea di fondo, separazione 20–30°;
- gomito all'impatto: circa 130° con impugnatura eastern, 100° con western;
- traiettoria della testa in salita: circa 20° piatto, 40° top, 70° pallonetto in top;
- velocità testa racchetta: 21–24 m/s amatori, circa 33 m/s professionisti.

### 3.2 Confronto con le nostre clip [C]

| Clip | Separazione massima | Bacino | Tronco | Separazione a −0,30 / −0,13 |
|---|---|---|---|---|
| diritto | 33° a +0,06 s | −0,02 s, 196°/s | −0,04 s | 16° / 1° |
| rovescio 2 mani | 35° a +0,12 s | −0,08 s | −0,04 s | 24° / 31° |
| rovescio 1 mano | 33° a −0,08 s | −0,06 s | −0,02 s | 26° / 32° |
| servizio | 46° a +0,08 s | −0,02 s | 0,00 s | 36° / 30° |

Lettura: **il diritto non mostra il caricamento** (a −0,13 s spalle e anche sono quasi allineate, e il bacino gira tardi). È la clip da sostituire o correggere per prima. Il calcolo usa le linee anche-anche e spalle-spalle, quindi è un'approssimazione: controllare a occhio in `mocap-preview.html`.

### 3.3 Servizio

Modello a 8 fasi ([Kovacs e Ellenbecker](https://pmc.ncbi.nlm.nih.gov/articles/PMC3445225)) [S]: avvio, rilascio, caricamento, armamento, accelerazione, contatto, decelerazione, finale.

Controlli:
- flessione del ginocchio nel caricamento oltre 15° (in posizione trofeo quella anteriore è in media circa 65°, [meta-analisi](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11260724/));
- estensione rapida delle ginocchia circa −0,18 s;
- massima rotazione esterna della spalla a −0,09 s (racchetta dietro la schiena);
- dall'armamento all'impatto meno di 0,01 s per l'ultima frustata;
- al contatto: tronco circa 48° sull'orizzontale, gomito flesso circa 20°;
- atterraggio dentro il campo.

Il lancio di palla deve seguire il tipo: piatto, slice, kick.

### 3.4 Gli altri colpi

- **Rovescio a due mani:** usa di più la rotazione del tronco. **A una mano:** usa di più le rotazioni del braccio, con impatto più avanti ([Genevois e altri](https://www.jssm.org/jssm-14-194.xml-Fulltext)) [S].
- **Slice:** coordinazione diversa dal top; servono clip proprie (preparazione alta, discesa, uscita lunga).
- **Volée:** preparazione corta, blocco, passo avanti; niente grande swing [P].
- **Allungo, contropiede, pallonetto, smorzata, passante in corsa:** clip proprie o varianti con busto e braccio distinti.

### 3.5 Tastiera e telefono

L'avanti reale dura circa 0,26 s; il gioco concede 0,13 s dal tasto all'impatto [C]. Soluzione senza aggiungere ritardo [P]:
- **mentre carichi**, l'animazione avanza fino alla massima separazione (circa −0,17 s) e resta lì;
- **al rilascio**, restano gli ultimi 0,13–0,17 s: bacino, tronco, braccio, racchetta;
- prima prova, piccola: `PREP_WAIT` da 0,30 a 0,17 e confronto al rallentatore.

Il telefono non sa prevedere lo swing: la preparazione parte da sola seguendo la palla, e lo swing fa partire solo l'ultima parte.

### 3.6 Dettagli che danno vita

Sguardo sulla palla fino al contatto; mano libera sul cuore della racchetta nell'attesa e distesa di lato nel diritto; impugnatura che cambia in preparazione; finale diverso per top, piatto e slice; respiro e postura che cambiano con la stanchezza; mai due punti con la stessa identica routine.

---

## 4. Da dove prendere i movimenti

| Fonte | Cosa dà | Licenza e limiti |
|---|---|---|
| [Tennis-MoCap](https://github.com/jdpulgarin/Tennis-MoCap) (già in uso; descrizione in [tennis-analyzer](https://github.com/Skchan021101/tennis-analyzer)) | 16 giocatori con file (17 etichettati; di `sgomez` non c'è nessun file), 6 colpi, 100 BVH a 100 Hz, senza racchetta | **CC BY-SA 3.0** (README e `Copyright.md` del repo; citare Pulgarin-Giraldo et al. 2017). Il 29/12 cinque delle 7 clip sono state sostituite con registrazioni con ordine dei picchi più pulito (`jpcardona_Derecha`, `jarua_Servicio`, `jpcardona_Remate`, `jpcardona_VDerecha`, `jpcardona_VReves`); restano `astrejos_Reves` e `jarua_Reves` (numeri e confronto in `docs/BASELINE.md`, fase M5) |
| MvST ([DatasetMvST](https://github.com/iasror/DatasetMvST), citato nella stessa pagina) | diritti e rovesci di 8 giocatori (scheletri MediaPipe da video) | tennis-analyzer lo dà «MIT», ma è il codice: **i dati sono CC BY-NC 4.0** (solo ricerca non commerciale). **Non usare nel gioco** |
| [THETIS](https://github.com/THETIS-dataset/dataset) | 12 colpi, 55 persone | nessun file di licenza, uso di ricerca: **non usare** |
| [Vid2Player3D](https://github.com/nv-tlabs/vid2player3d) | ricerca, tennis fisico da video TV | modelli non distribuiti per licenza, dipende da SMPL: **solo da leggere** |
| [Pose2Sim](https://pypi.org/project/pose2sim/) / [FreeMoCap](https://pypi.org/project/freemocap) | mocap con 2 o più telefoni | strumenti open source (controllare le licenze anche dei modelli usati) |

**Le due fonti citate nei crediti dei video, utili subito per le gambe:**

| Fonte | Cosa dà | Licenza |
|---|---|---|
| [100STYLE](https://ianxmason.github.io/100style) | camminata e corsa avanti, indietro e **di lato**, attese e transizioni, BVH a 60 fps | **CC BY 4.0** confermata sulla pagina; BVH scaricabili (cartelle per stile, set intero, Zenodo 8127870). Già nei crediti per camminata e corsetta indietro e laterale |
| [CMU Motion Capture](https://data.4tu.nl/datasets/0448aab2-3332-449f-a8e2-d208cb58c7df) | oltre duemila movimenti vari | uso commerciale consentito, ma vietato rivendere i dati, anche convertiti: leggere il testo prima di metterli in un repo pubblico |

Le corse laterali di 100STYLE non servono più: dalla fase M2 la corsa laterale in gioco usa i passi procedurali (`src/render/stride.ts`), non la clip `jogLeft`/`jogRight` (commit `3b49d40`).

**La strada migliore per i passi specifici del tennis: registrarli.** Un amico che gioca, 2–3 telefoni fissi, 60 fps o più, un'ora. Serve il suo consenso scritto a usare i movimenti. Foglio pratico (attrezzatura, inquadrature, registro, modello di consenso): **`docs/RIPRESE-M5.md`**.

Lista di ripresa (5 ripetizioni, destra e sinistra):
1. attesa e split step;
2. shuffle di 1, 2, 3 m;
3. incrocio, corsa e frenata di 4 e 6 m;
4. recupero dal lato;
5. arretramento per il pallonetto;
6. diritto aperto, quadrato, in corsa, in allungo;
7. rovescio topspin e slice;
8. servizio piatto, slice, kick;
9. volée alta, bassa, smash.

Non ricavare movimenti da trasmissioni TV o dal video del gioco di riferimento.

---

## 5. Palla e impatto

### 5.1 Volo

- Cd medio delle palle nuove in prove su traiettoria: 0,507, senza dipendenza chiara da spin ([TWU](https://twu.tennis-warehouse.com/learning_center/aerodynamics2.php)). Le gallerie del vento danno valori più alti, 0,6–0,7, anche crescenti con lo spin (stessa pagina) [S].
- La forma della traiettoria dipende soprattutto dalla portanza, non dalla resistenza [S].

**Proposta:** non toccare il Cd adesso. Se il banco di prova mostra traiettorie sbagliate, aggiungere un termine opzionale `Cd = base + k·S` (S = rω/v), con k = 0 di default [P]. «Cd che dipende dallo spin» è quindi un'ipotesi da provare, non un dato certo.

### 5.2 Rimbalzo

Valori di [Cross, Physics Today](https://physicstoday.aip.org/quick-study/tennis-physics-anyone) [S]:

| | Restituzione reale | Nel gioco | Attrito reale | Nel gioco |
|---|---|---|---|---|
| Terra | circa 0,85 | 0,83 | fino a 0,9 | 0,80 |
| Cemento | circa 0,75 | 0,80 | non indicato | 0,65 |
| Erba | 0,60–0,75 | 0,74 | 0,5–0,6 | 0,55 |

- Quando la palla fa presa, il coefficiente tangenziale è circa +0,1…+0,3. Nel gioco è 0 [C]. Aggiunta possibile: parametro `tangential`, default 0, poi 0,15 [P].
- Non cambiare i valori a occhio: verificare che l'ordine di velocità delle superfici resti quello dei test.

### 5.3 Velocità e spin di riferimento

- Diritto professionistico medio: circa 95–135 km/h ([riassunto di dati Australian Open](https://toomanyrackets.com/forehand-speeds-in-pro-tennis/), fonte secondaria) [S].
- Spin medio del diritto: circa 2700 giri/min ([analisi ATP riportata qui](https://aceify.me/the-ace/topspin-tennis-physics-magnus-effect/), fonte secondaria) [S].
- Servizio di uomini d'élite, studio 3D su 7 giocatori ([Yandell, Whiteside, Elliott](https://old.tennisplayer.net/members/mystheavyball/john_yandell/spin_rates_axis_of_rotation/)) [S]:

| Servizio | Velocità | Spin |
|---|---|---|
| Piatto | circa 187 km/h | circa 1200 giri/min |
| Slice | circa 167 km/h | circa 2200 giri/min |
| Kick | circa 146 km/h | circa 3200 giri/min |

L'asse di rotazione è in tutti e tre soprattutto laterale con una parte di top. Nessun servizio è «puro».

**Conflitto da decidere:** in passato hai trovato la palla troppo veloce. Proposta [P]: due modalità.
- **Arcade:** valori di oggi, predefinita.
- **Reale:** velocità e spin qui sopra (livello medio), movimento di §2.2, anticipo visivo dell'avversario più leggibile.

### 5.4 Colpo calcolato dalla racchetta

Ingressi: velocità e direzione della testa, inclinazione del piatto, punto di impatto sulle corde, palla in arrivo (v, ω).

Uscita:
- componente perpendicolare alle corde: `v_out_n = eA·|v_in_n| + (1 + eA)·V_n`, dove eA è la restituzione apparente; partire da 0,4 al centro e calare verso i bordi [P, da tarare];
- componente parallela: attrito con presa, perché sulle corde la palla arriva a rotolare durante l'impatto ([studio di laboratorio](https://www.doi.org/10.1007/BF02428179)) [S]; stessa matematica di `bounce`, applicata sul piano delle corde;
- fuori centro: meno velocità, più errore di direzione, suono diverso.

Approfondimenti: [Cross, spin dalle corde](https://www.physics.usyd.edu.au/~cross/SPIN%20GENERATION/Spin%20Generation.htm).

**Senza perdere la giocabilità [P]:** nuovo file `src/sim/impact.ts`. Il solutore attuale resta: decide dove vuoi mandare la palla. `impact.ts` decide quanta velocità e spin permettono quello swing e quel contatto; il solutore usa quei valori invece delle costanti. L'errore nasce da tempismo e punto di impatto.

---

## 6. Banco di prova (i «11.914 colpi»)

Nuovo script `tools/bench-shots.mjs`, con generatore a seme fisso (`src/sim/rng.ts`), senza grafica.

- Almeno 10.000 colpi per superficie, variando contatto, potenza, tempismo, bersaglio.
- Per ogni colpo registrare: velocità e spin in uscita, altezza sopra la rete, punto di rimbalzo, velocità dopo il rimbalzo, tempo di volo, esito (dentro, rete, lungo, largo), tempo disponibile e distanza per l'avversario.
- Uscita: CSV e un riassunto a percentili, confrontato prima/dopo ogni modifica.
- Simulare anche partite intere tra due IA: lunghezza degli scambi (riferimento circa 4,5–4,9 colpi agli Australian Open 2017, [ITF](https://itfcoachingreview.com/index.php/journal/article/download/51/141/194)), metri per spostamento (§2.2), percentuale di palle raggiunte.

Aggiungere al registro: velocità del giocatore a −0,4 s, all'impatto e a +0,4 s; slittamento dei piedi; contatti tra le gambe; ripartizione top, taglio, piatto, servizio.

Aggiungere la prova delle 21 palle: 108 km/h, angolo che senza spin dà 23,2 m, spin da 1000 di taglio a 3000 di top (oggi: 3000 → 17,2 m).

Obiettivi iniziali [P]: 0 colpi «solved» che finiscono fuori senza errore applicato; nessuna traiettoria irregolare o rimbalzo che guadagna energia; scambio medio 4–6 colpi in difficoltà normale.

---

## 7. Fasi di sviluppo

Ogni fase finisce con test, build, video al rallentatore e l'elenco di ciò che non è stato provato su TV e telefono veri.

| Fase | Priorità | Contenuto | Fatto quando |
|---|---|---|---|
| **M0** | P6 | vista di debug, replay 0,25×, `tools/bench-shots.mjs` | esistono i numeri di partenza |
| **M1** | P1 | colpo in corsa, frenata dopo, recupero; accelerazioni di §2.2 | 2,2–2,9 m/s all'impatto |
| **M2** | P2 | blocco del piede, inertialization, andature nuove, anti-intreccio, split step 0,15 s | slittamento sotto 1 cm |
| **M3** | P3 | caricamento, spinta, primo passo; scelta dei passi (§2.3) e appoggi (§2.4) | visibile a 0,25× |
| **M4** | P4, P5 | `PREP_WAIT` 0,17, diritto nuovo, ordine dei picchi, limiti morbidi; poi servizio, rovesci, slice, volée | test sull'ordine dei picchi verde |
| **M5** | dopo | riprese proprie (§4), licenze in `assets/CREDITS.md` | clip nuove nel gioco |
| **M6** | dopo | `sim/impact.ts`, modalità Reale, scritte da regia | velocità e spin di §5.3 |
| **M7** | sempre | migliaia di colpi, IA contro IA, prova con persone vere | scambio di collaudo pulito |

Se M1 da sola fa slittare di più i piedi (corrono più a lungo), unire M1 e M2 prima di giudicare.

---

## 8. Lista di controllo «sembra vero?»

Guardare a 0,25×:
- [ ] atterra dallo split step poco dopo l'impatto avversario
- [ ] nessun piede scivola (scivolate volute escluse)
- [ ] prima di partire il peso si sposta
- [ ] gli ultimi passi si accorciano
- [ ] con tempo il piede è piantato; sulle palle larghe colpisce in corsa e frena dopo
- [ ] il corpo scende prima di partire
- [ ] le gambe non si toccano né si intrecciano
- [ ] si vedono anche, poi spalle, poi braccio
- [ ] la palla tocca le corde, davanti al corpo
- [ ] il finale continua, non si blocca
- [ ] dopo il colpo recupera senza girare la schiena
- [ ] la palla in top scende di colpo e salta in avanti
- [ ] lo slice resta basso
- [ ] con la stanchezza si vede

## 9. Prompt per la tua AI

```
Leggi AGENTS.md, docs/MOVIMENTO-REALE.md (la sezione Priorità comanda)
e la skill tennis-characters.
Fai SOLO la fase M0. Non cambiare il comportamento del gioco.
Alla fine: npm test, npm run build, i numeri di partenza in docs/BASELINE.md,
e dimmi cosa non hai potuto verificare. Poi fermati.
```

Per le fasi successive cambia solo il nome della fase.
