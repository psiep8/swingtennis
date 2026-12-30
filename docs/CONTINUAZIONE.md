# CONTINUAZIONE LAVORI: Tennis Phone

Stato al 30/12/2026, `master` al commit `e65c5b4`. `npm test`: 371 su 371. `npm run build`: riuscito.
Salvalo in `docs/CONTINUAZIONE.md`. Questo è il documento da leggere per primo.

**Obiettivo del proprietario: la simulazione di tennis più reale possibile.** Prima la giocabilità, poi vento e meteo, poi il resto.

---

## 1. Ultimi lavori (dal 28/12)

| Lavoro | Cosa è cambiato |
|---|---|
| M2 e M3 | passi procedurali, piedi piantati, carica dopo lo split step |
| M4 | primo passo senza salto, gambe mostrate più pulite, replay a 0,25× uguale al gioco |
| M5 | nuove clip per diritto, servizio, smash e volée; **servizio rifatto** (rimbalzo, lancio, barra di precisione, piatto/slice/kick, mira); lampo colorato sulla qualità del colpo |
| M6 | impatto racchetta e **modalità Reale** con velocità da professionisti, anche nel menu TV |
| M7 | migliaia di colpi simulati, partite IA contro IA, scambio di collaudo, controllo dei replay |
| Fermata del giocatore | tolto lo scatto con strisciata del piede |
| Telefono | QR sull'indirizzo di rete del PC, HTTPS in sviluppo, scivolate se i sensori sono bloccati |
| Interfaccia | stile arcade, pausa con impostazioni e comandi |

Le tappe grafiche (`docs/REALISMO-TAPPE.md`) erano già state fatte prima.

## 2. Stato reale, controllato

| Area | Stato | Nota |
|---|---|---|
| Fisica, punteggio | fatto | |
| Movimento M0–M7 | **fatto secondo `BASELINE.md`** | manca la prova con persone e dispositivi veri |
| Servizio | **fatto** | da provare a mano in tutti i tipi |
| Modalità Reale | **fatta** | velocità realistiche; Arcade resta la predefinita |
| Grafica dei campi | in gran parte fatta | |
| Carica senza fermarsi, aggancio, swing automatico | **da fare** | il problema dei lisci è ancora nel codice |
| Anello del tempo, arco di potenza, mirino | **da fare** | c'è il lampo colorato dopo il colpo, non un segnale prima |
| Joystick analogico, memoria del gesto | **da fare** | |
| Vento, meteo, indumenti | **da fare** | nessun codice presente |
| Suoni veri | **fatta** | 32 effetti e pubblico reali (CC0/CC BY 4.0) in `assets/audio/real/`; anelli, vento e musica sintetizzati; volumi in `mix.ts`/`game-audio.ts`; fonti in `assets/CREDITS.md` |

## 3. Numeri che guidano le priorità

Dal banco (`docs/bench/summary.md`, giocatore simulato, quindi indicativi):

| | Tastiera | Telefono |
|---|---|---|
| Palle avversarie raggiunte | **50,3%** | 75,9% |
| Colpi di scambio per punto (mediana) | **1** | 3 |
| Contatti / incroci fra le gambe | 964 / 4.502 | 2.647 / 1.602 |

- In `src/main.ts` c'è ancora `move: holding ? 0 : mv`: **mentre carichi il colpo il giocatore è fermo.**
- Il rilascio «Perfetto» ha ancora una finestra di 67 ms, circa 0,17 s prima dell'arrivo della palla (rimisurato).

## 4. Considerazioni, in ordine di importanza

1. **La giocabilità blocca tutto il resto.** Con movimenti, servizio e modalità Reale pronti, il limite è arrivare sulla palla e capire quando colpire.
2. **La modalità Reale rende il problema più grave**: palle più veloci. Va tarata dopo G1 e G2.
3. **Le scritte Presto / Tardi / Perfetto restano nascoste in partita.** Il lampo colorato aiuta, ma arriva dopo: serve l'anello del tempo.
4. **Gambe**: contatti e incroci sono molto diminuiti ma non a zero. Controllarli a occhio in partita.
5. **Prova con persone, TV, telefono e joystick veri**: secondo i documenti di lavoro non è ancora stata fatta.
6. **Suoni veri**: grande salto di realismo con poco lavoro (solo CC0 o CC BY).
7. **Pubblico ed erba**: nelle schermate fatte prima di questo aggiornamento sembravano troppo uniformi.
8. **Indumenti**: per stoffe vere servono modelli con maglia e pantaloncini separati.

## 5. Piano unico

Una fase alla volta. Dopo ognuna: `npm test`, `npm run build`, prova, ok del proprietario.

| # | Fase | Riferimento | Fatta quando |
|---|---|---|---|
| 1 | G0: misure dei lisci; muoversi mentre si carica | Parte A | prima/dopo in `BASELINE.md` |
| 2 | G1: comando in memoria, istante ideale, swing e aggancio | Parte A | lisci sotto 3% (Facile) e 8% (Normale) su palle raggiungibili |
| 3 | G2: anello del tempo, arco di potenza, mirino | Parte A | si capisce quando rilasciare |
| 4 | G3: joystick e telefono | Parte A | provato su dispositivi veri |
| 5 | G4 e G5: ritmo, taratura di Arcade e Reale, precisione | Parte A | scambi più lunghi senza palle più lente in Reale |
| 6 | Ultimi contatti fra le gambe | §4.4 | verificato a occhio e nel banco |
| 7 | V0–V1: vento e vegetazione | Parte B | raffica visibile, ombre che si muovono |
| 8 | V2: indumenti (modelli attuali) | Parte B | si muovono in corsa e frenata |
| 9 | Suoni veri e G6 (menu, allenamento) | §4.6, Parte A | |
| 10 | V3–V7: nuvole, luce, arredi, vento sulla palla, indumenti veri | Parte B | |

## 6. Regole fisse

- Rispondere in italiano, in parole semplici.
- `src/sim` puro: niente DOM, three.js o `Math.random`; passo fisso.
- Non riscrivere `ball.ts` né `scoring.ts`; non indebolire i test.
- Stile arcade per TV e menu; in partita solo il punteggio.
- Nessun nome di torneo, atleta o marca vera. Asset solo con licenza libera e annotata.
- Niente pioggia né neve; indoor senza vento.

## 7. Prompt da lanciare

```
Leggi AGENTS.md e docs/CONTINUAZIONE.md per intero, poi docs/MOVIMENTO-REALE.md e le sezioni M5-M7 di docs/BASELINE.md.
Controlla git log: se il codice è cambiato rispetto a e65c5b4, dimmelo.
Rispondimi in italiano. Fai SOLO la fase 1 (G0), poi fermati.
Alla fine: npm test, npm run build, file toccati, numeri prima/dopo, come provare
e cosa devo verificare io.
Non rifare servizio, modalità Reale e fasi M0-M7 già fatte. Aspetta il mio "ok" prima della fase successiva.
```

---

## PARTE A: giocabilità (priorità)

I numeri «§» qui sotto sono interni alla Parte A. Le misure delle finestre di tempo sono valide a `e65c5b4`. **Aggiornamento:** servizio (§4) e modalità Reale sono già stati fatti dopo la stesura: non rifarli. I valori del §7 «Cosa c'è oggi» e il modello proposto valgono per la modalità Arcade; per la Reale usare `REAL` in `config.ts`. In partita vale la regola del punteggio soltanto: gli indicatori si disegnano in campo.

### 0. Obiettivo

Come in Top Spin: **premi e tieni il colpo mentre la palla arriva, il giocatore va sulla palla, al momento giusto parte il colpo**. Sbagliare deve dare un colpo peggiore, non quasi sempre un liscio. La velocità dipende da tipo di colpo, palla ricevuta, precisione e superficie.

Priorità: 1) avvicinamento alla palla; 2) impatto senza lisci; 3) grafica di potenza e precisione; 4) velocità realistiche.

### 1. Perché oggi si liscia (dal codice)

1. **Mentre carichi sei fermo.** In `src/main.ts`, con un tasto colpo premuto, `move` e `moveX` valgono 0 e le frecce muovono solo il mirino. `PLAYER.chargeSlow` (0,45) così non ha effetto. Chi carica in anticipo resta dove si trova.
2. **Con tastiera e joystick non c'è nessun aiuto** di posizione (`auto` è vero solo col telefono).
3. **Il colpo parte al rilascio**, e il momento «Perfetto» è controintuitivo. Misura fatta sulla simulazione (giocatore già piazzato, topspin, cemento):

| Palla | Rilascio che colpisce (rispetto all'arrivo) | Rilascio «Perfetto» |
|---|---|---|
| 21 m/s | da −292 a +212 ms | da −217 a −154 ms (67 ms) |
| 25 m/s | da −283 a +179 ms | da −208 a −146 ms (67 ms) |
| 30 m/s | da −279 a +146 ms | da −204 a −142 ms (67 ms) |

   Il «Perfetto» richiede di rilasciare circa 0,17 s **prima** che la palla arrivi, in una finestra di 67 ms e senza alcun segnale a schermo che dica quando.
4. Nessuna memoria del comando: un colpo partito troppo presto finisce nel vuoto e blocca per 0,42 s.
5. Il joystick viene ridotto a −1/0/1 (`gamepad.ts`): niente mezze velocità né mira fine.

Il punto 1 è quasi certamente la causa principale.

### 2. Il nuovo ciclo del colpo (uguale per tutti i controlli)

```
LIBERO → PREPARAZIONE (premi) → ARMATO (rilasci presto) → SWING (parte da solo) → IMPATTO → RECUPERO
```

Nuovo modulo puro `src/sim/intent.ts`; lo usano tastiera, joystick e telefono.

- **PREPARAZIONE**: parte il backswing, la potenza si carica in 0,8 s. Il giocatore **continua a muoversi**.
- **Istante ideale `t*`**: la simulazione prevede quando la palla sarà nel punto di contatto migliore (usare `predictArrival` / `autoDepth.ts`). Lo swing parte a `t* − contactSweet`, così l'impatto coincide con l'animazione.
- **ARMATO**: se rilasci prima, il comando resta in memoria (fino a 1,2 s) e parte da solo a `t*`.
- **Se tieni ancora premuto a `t*`**: in modalità Assistita il colpo parte lo stesso, con qualità al massimo «Buono».
- **Il «Perfetto»** si ottiene rilasciando nel segnale verde. Così colpire è facile, colpire bene è abilità.
- Premere quando la palla non c'è non deve far partire uno swing a vuoto (solo preparazione, annullabile con un altro tasto).

#### Aiuto al colpo (impostazione)

| | Facile | Normale | Reale |
|---|---|---|---|
| Aggancio automatico alla palla | fino a 2,5 m | fino a 1,2 m | 0,3 m |
| Swing automatico se tieni premuto | sì | sì | no |
| Si può lisciare | solo fuori portata | solo fuori portata | sì |
| Finestra «Perfetto» | ±100 ms | ±70 ms | ±45 ms |
| Finestra «Buono» | ±220 ms | ±160 ms | ±110 ms |

Numeri di partenza, da tarare giocando. L'errore di tempo si misura **rispetto al momento ideale di rilascio**, non all'inizio dello swing.

### 3. Avvicinamento alla palla (priorità 1)

Non teletrasportare e non far scivolare il giocatore: riusare **lo stesso motore di passi** (`autoMove.ts`, `footwork.ts`) che hai già per il telefono, con split step, frenata per superficie e colpo in corsa.

Regola per tastiera e joystick mentre il colpo è premuto:
- se il punto d'impatto è **oltre** il raggio di aggancio: le frecce/stick muovono ancora (75% della velocità);
- quando entri nel raggio: l'aiuto fa gli ultimi passi e frecce/stick passano alla **mira**. Compare il mirino, così capisci che sei in mira. Il passaggio vale fino all'impatto, senza tornare indietro;
- col joystick, lo stick destro (se usato) mira sempre e il sinistro muove sempre.

La posizione ideale lascia la palla di lato (circa 0,7 m, `PLAYER.auto.offset`), mai addosso al corpo. Palla irraggiungibile: allungo o recupero, non aggancio.

### 4. Comandi

#### Tastiera
| Azione | Tasto |
|---|---|
| Movimento / mira | frecce o WASD |
| Top / Slice / Piatto / Lob / Smorzata | Spazio / J / K / L / I (come ora) |
| Annulla preparazione | altro tasto colpo entro 150 ms, o Shift |

Tocco breve = colpo di controllo. Tenuto = colpo di potenza.

#### Joystick (Gamepad API)
- Movimento e mira **analogici** (zona morta 0,2, curva leggera): portare `move` e `aim` da −1/0/1 a numeri continui.
- A/✕ top, B/○ slice, X/□ piatto, Y/△ lob, LB/L1 smorzata (come ora).
- Grilletto destro: scatto. Vibrazione breve sull'impatto dove il browser la supporta.

#### Telefono (racchetta)
Con lo swing **non puoi correre**: le gambe sono automatiche (come ora). Tu controlli tempo, potenza, tipo, direzione e tattica.
- Potenza = velocità del gesto. Tipo = traiettoria del gesto (come ora).
- **Memoria del gesto**: uno swing fatto fino a 400 ms in anticipo, o 120 ms in ritardo, viene agganciato a `t*`.
- Il tempo che **mira** (anticipo/ritardo) va calcolato dal momento reale del gesto, non da quello corretto, altrimenti si perde la direzione.
- Facoltativo: pollice sullo schermo prima del gesto = «preparo» (backswing visibile in TV e potenza stabile).
- Vibrazione e suono sul telefono al momento dell'impatto.
- Latenza reale da misurare su telefono e TV veri, con una piccola calibrazione (media di 5 colpi a tempo).

#### Servizio (tutti)
Premi = lancio palla; tieni = carica; rilascia nel verde. Frecce/stick scelgono al T, al corpo o esterno. Seconda palla più sicura e più lenta.

### 5. Grafica: capire senza essere invasivi (priorità 3)

Tutto disegnato **in campo**, sotto il giocatore e sul bersaglio. Niente barre grandi al centro dello schermo.

1. **Anello del tempo** (ai piedi): un cerchio si stringe su un cerchio fisso. Grigio = aspetta; **verde** quando è il momento di rilasciare; giallo = un po' presto o tardi; rosso = molto in ritardo.
2. **Arco di potenza** (intorno all'anello): bianco → giallo → arancio; oltre il 90% diventa rosso = rischio errore.
3. **Mirino a terra**: la **grandezza è l'errore previsto** (calcolato con la stessa formula del colpo, senza estrarre il numero casuale). Piccolo e verde = preciso; grande e rosso = rischioso.
4. **All'impatto** (0,3 s): lampo sull'anello e scia della palla verde / giallo / rosso, con «Presto», «Tardi» o «Perfetto» piccolo vicino al giocatore.
5. **Velocità in km/h** piccola, a fine colpo.

Per chi distingue male i colori: verde = anello pieno, giallo = tratteggiato, rosso = spezzato. Impostazione «Indicatori: completi / minimi / nessuno». Togliere o attenuare l'attuale lampo a tutto schermo. Sostituire la barra di potenza DOM con l'arco.

### 6. Precisione: cosa conta

Qualità del colpo `q` da 0 a 1:

| Fattore | Peso | Come si misura |
|---|---|---|
| tempo | 0,40 | distanza dal rilascio ideale |
| posizione | 0,35 | distanza laterale e di profondità dal punto ideale |
| equilibrio | 0,15 | velocità e inversione di marcia al contatto |
| altezza | 0,10 | distanza da 0,95 m (diversa per smash e volée) |

La **palla ricevuta** rende più difficile: veloce (finestra più stretta), molto topspin e alta sopra la spalla, slice bassa, palla sul corpo. L'errore di mira cresce con: `q` bassa, potenza alta, stanchezza, righe cercate, difficoltà della palla. Una preparazione iniziata presto riduce l'errore; all'ultimo istante lo aumenta.

Esito graduale: colpo buono → più corto o più centrale → rete o fuori → (solo fuori portata o in modalità Reale) liscio. Anche il «telaio» (palla corta e lenta) è un buon sostituto del liscio.

### 7. Velocità della palla realistiche

#### Cosa c'è oggi
Uscita mediana dal banco (`docs/bench/summary.md`): topspin circa 89 km/h, piatto 97, slice 72. Il servizio va da 17 a 23,5 m/s, cioè **61–85 km/h**.

Riferimenti: medie ATP 2024 di circa 117 km/h per il diritto e 106–109 km/h per il rovescio ([Sinner](https://www.atptour.com/en/news/sinner-2024-insights), [Medvedev](https://www.atptour.com/en/news/medvedev-infosys-atp-beyond-the-numbers-september-2024)). Top del diritto maschile medio circa 2.300 giri/min ([Lane e altri, ATP 250 sul cemento](https://core.ac.uk/download/288373955.pdf)).

#### Modello
```
velocità = base(colpo) × potenza × precisione × altezza + 0,12 × velocità della palla ricevuta
potenza    = 0,85 (tocco) … 1,12 (piena)
precisione = 0,75 + 0,25 × q
```

| Colpo | Base di partenza (km/h) | Top (giri/min) |
|---|---|---|
| diritto top | 105 | 2.500 |
| rovescio top | 96 | 2.000 |
| piatto | 115 | 700 |
| slice | 80 | −1.600 |
| lob | 60 | 1.200 |
| smorzata | 50 | −1.200 |
| prima di servizio | 165–195 | basso/laterale |
| seconda (kick) | 130–150 | alto |

I valori base sono proposte: aggiungendo palla ricevuta e potenza, la media deve avvicinarsi ai riferimenti. Verificare tutto con il banco.

Attenzioni:
- A velocità alte il risolutore (`shot.ts`) può non trovare un arco dentro il campo: ridurre la velocità o aggiungere top, **mai** accettare in silenzio una palla lunga.
- Il servizio veloce non entra colpendo a 2,3 m (`SERVE.hitHeight`): provare 2,75–2,9 m, con animazione coerente.

#### Ritmo di gioco
Palle più veloci = più difficile. Invece di falsare la fisica, rallentare **il tempo** in singolo: Facile 0,75, Normale 0,85, Reale 1,0. Traiettorie e rimbalzi restano veri, hai più tempo per reagire. I km/h mostrati sono quelli reali. In due giocatori: stesso ritmo per entrambi.

#### Superfici
La fisica del rimbalzo è già differenziata (`SURFACES` in `ball.ts`). Con la formula della Court Pace Rating dell'ITF (`100×(1−attrito) + 150×(0,81−restituzione)`) i valori attuali danno circa: terra 17, cemento 36, indoor 40, erba 55. L'ordine è giusto: **non cambiarli per regolare la difficoltà**. Riferimento: [classificazione ITF](https://www.itftennis.com/en/about-us/tennis-tech/classified-surfaces/).

Da aggiungere nel gioco, non nella fisica: terra = scambi lunghi, scivolata e kick alto; erba = slice che resta bassa e finestra più stretta; cemento/indoor = ripartenze secche.

### 8. Fasi (una alla volta)

| Fase | Contenuto | Fatta quando |
|---|---|---|
| G0 | misure: percentuale di lisci e finestre di tempo (bot con ritardo casuale); ci si muove mentre si carica | numeri salvati in `docs/BASELINE.md` |
| G1 | `intent.ts`, memoria del comando, `t*`, swing automatico, aggancio con i passi veri | lisci: Facile < 3%, Normale < 8% con palle raggiungibili |
| G2 | anello, arco, mirino con errore, feedback all'impatto | un nuovo giocatore capisce quando rilasciare senza spiegazioni |
| G3 | joystick analogico; memoria del gesto sul telefono | provato con un pad vero e un telefono vero |
| G4 | velocità nuove, servizio, ritmo di gioco | banco vicino ai riferimenti, percentuale «dentro» non peggiorata |
| G5 | precisione a 4 fattori e difficoltà della palla ricevuta | colpi piazzati e in equilibrio visibilmente migliori |
| G6 | menu impostazioni, allenamento guidato di 1 minuto | |

Ogni fase: `npm test`, `npm run build`, prova manuale.

#### Test automatici
- stesso input → stesso esito (replay e rewind del telefono compresi);
- tenendo premuto ci si muove; il colpo armato parte a `t*`;
- palla raggiungibile + tasto premuto = impatto in Facile e Normale;
- palla fuori portata = niente aggancio;
- la CPU non ha vantaggi nascosti: stesse velocità e stessa formula di errore.

#### Da verificare a mano
Sensazione del rilascio, leggibilità degli anelli dal divano, latenza telefono-TV, vibrazione, che l'aiuto non sembri «il gioco che gioca da solo».

---

## PARTE B: vento e meteo variabile

I numeri «§» qui sotto sono interni alla Parte B. L'inventario del codice è del commit `a4da5c6`: ricontrollarlo prima di iniziare.

### 0. Obiettivo e priorità

Il campo all'aperto deve sembrare vivo: rami, foglie, cespugli e soprattutto maglie e pantaloncini si muovono; il cielo passa da soleggiato a nuvoloso in modo sempre diverso, con nuvole che si spostano. **Niente pioggia, niente neve.** Il palazzetto (indoor) resta senza vento e senza meteo.

Priorità:
1. un vento unico, condiviso da tutto;
2. vegetazione (rami, foglie, siepi, ombre);
3. **indumenti** (subito sui modelli attuali, poi su indumenti veri);
4. cielo, nuvole, luce e ombre delle nuvole;
5. arredi (bandiere, teloni, ombrelloni, palme, polvere);
6. effetto sulla pallina (opzionale).

### 1. Cosa c'è oggi nel gioco (controllato sul codice)

| Elemento | Stato | File |
|---|---|---|
| Sistema di vento | non esiste | |
| Abeti (Circolo dei Pini) | `InstancedMesh`, normalizzati alti 1 m; una parte proietta ombra | `src/render/pines.ts` |
| Ulivi e latifoglie | `InstancedMesh`, normalizzati alti 1 m; **nessuna ombra proiettata** | `src/render/olives.ts` |
| Siepi | nucleo fuso + rametti istanziati (3 piani incrociati) | `src/render/hedges.ts` |
| Oleandri | un `InstancedMesh` | `src/render/mediterranean.ts` |
| Ciuffi d'erba | istanziati, già con `onBeforeCompile` per l'usura | `src/render/nature.ts` |
| Alberi e ombrelloni disegnati | mesh fuse con colori per vertice (verificare dove si vedono) | `src/render/garden.ts` |
| Bandiere | onda **ferma**, calcolata una volta sola | `src/render/flags.ts` |
| Teloni | pieghe **ferme** | `src/render/tarps.ts` |
| Cielo | foto HDRI: le nuvole sono **stampate nella foto** e non si possono muovere | `src/render/sky.ts` |
| Nuvole a sprite | usate solo se manca l'HDRI | `src/render/backdrop.ts` |
| Ombre | una sola luce direzionale, PCF | `src/render/scene.ts` |

#### I GLB, e cosa significa per l'animazione

- `models/nature/`: abeti, ulivo, latifoglie (con versioni `-lo`). **Nessuno scheletro, nessuna animazione**: il movimento va fatto nel vertex shader.
- Gli abeti hanno un attributo `COLOR_1`, ma su rametti, corteccia e rami secchi è **tutto zero**: non usarlo come peso. I pesi vanno calcolati da altezza e distanza dal tronco.
- `player.glb` (21.040 triangoli) e `opponent.glb` (24.000): **un'unica mesh con un unico materiale**. Maglia e pantaloncini non sono pezzi separati, quindi oggi non si può "simulare la maglia": si possono solo dare pesi ai vertici (vedi §4).
- `characters/athlete-m.glb` e `athlete-o.glb` (MPFB) hanno maglietta e pantaloni separati, ma oggi si usano solo con `?atleta=mpfb`, perché con il retargeting attuale si deformavano male.
- `courtside/palm.glb` e `umbrella.glb`: statici, animabili con shader.

### 2. Il vento: una sola fonte per tutto

Se ogni oggetto oscilla per conto suo, si vede subito che è finto. Serve **un campo di vento unico**.

#### 2.1 `src/sim/wind.ts` (puro, senza three.js)

`windAt(seed, t, x, z) → { x, z }` in m/s. Funzione del tempo, senza stato: replay e test danno sempre lo stesso risultato.

- **Direzione base** scelta dal seme, che deriva lentamente (±30° in 1–3 minuti).
- **Forza base**: rumore lento tra il minimo e il massimo della giornata.
- **Raffiche**: somma di 3–4 sinusoidi con periodi non multipli (circa 3, 7, 13, 29 s) e fasi casuali dal seme.
- **Raffiche che viaggiano**: valutare il tempo come `t - dot(posizione, direzione) / velocità`. La raffica arriva prima agli alberi sopravento, poi al campo, poi agli altri: è il dettaglio che fa più "vero".

| Giornata | Vento medio | Raffiche |
|---|---|---|
| calmo | 0–1 m/s | 2 |
| brezza | 2–4 m/s | 6 |
| ventoso | 5–8 m/s | 11 |

Sono valori di partenza da mettere in `src/config.ts` e tarare guardando il gioco.

Il seme cambia a ogni partita (scelto fuori da `src/sim`, dove `Math.random` è permesso, e poi passato dentro). Parametri URL per provare: `?vento=calmo|brezza|forte&seedmeteo=123`.

#### 2.2 `src/render/windUniforms.ts`

Un solo oggetto di uniform (`uWindDir`, `uWindSpeed`, `uGust`, `uTime`) aggiornato una volta a fotogramma e **condiviso** da tutti i materiali. Nessun calcolo CPU per vertice sulla vegetazione.

### 3. Vegetazione

Metodo di riferimento: [GPU Gems 3, cap. 16 (Crysis)](https://developer.nvidia.com/gpugems/GPUGems3/gpugems3_ch16.html), che separa la **flessione principale** della pianta intera dalla **flessione di dettaglio** delle foglie. Vedi anche il [cap. 6 sugli alberi su GPU](https://developer.nvidia.com/gpugems/gpugems3/part-i-geometry/chapter-6-gpu-generated-procedural-wind-animations-trees).

#### 3.1 Tre movimenti sovrapposti

1. **Tronco**: lento (0,3–0,8 Hz), peso = altezza al quadrato. La base non si muove mai.
2. **Rami**: medio (1–2 Hz), peso = distanza dal tronco × altezza, fase diversa per zona.
3. **Foglie**: fremito rapido (3–6 Hz), piccolo, fase per posizione del vertice.

Ogni albero deve avere una fase sua (presa dalla posizione dell'istanza), così non oscillano in coro.

#### 3.2 Funzione riusabile: `applyWind(material, profilo)`

Schema per gli alberi (altezza locale 0..1, come in `pines.ts` e `olives.ts`):

```glsl
// dopo #include <begin_vertex>, solo per USE_INSTANCING
mat3 m = mat3(instanceMatrix);
vec3 base = instanceMatrix[3].xyz;
float phase = dot(base.xz, vec2(0.37, 0.61));
float h = clamp(transformed.y, 0.0, 1.0);
float r = length(transformed.xz);
float g = gustAt(base.xz, uTime);                      // stessa formula di wind.ts

vec3 dirW = vec3(uWindDir.x, 0.0, uWindDir.y);
vec3 bend = dirW * g * uTrunk * h * h * (0.7 + 0.3 * sin(uTime * 2.6 + phase));
vec3 branch = vec3(0.0, sin(uTime * 8.0 + phase + r * 9.0), 0.0) * g * uBranch * r * h;
vec3 flutter = vec3(sin(uTime * 27.0 + dot(transformed, vec3(31.0, 17.0, 23.0)))) * g * uLeaf;

// spostamento in metri (mondo) -> spazio locale dell'istanza
vec3 scale2 = vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2]));
transformed += ((bend + branch + flutter) * m) / scale2;
```

Attenzioni:
- `modelMatrix` del campo deve essere senza rotazione (verificare).
- Se il materiale ha già un `onBeforeCompile` (erba, terra, pubblico) va **concatenato**, non sostituito, e va aggiornato `customProgramCacheKey`.
- Allargare le `boundingSphere` di qualche decimo di metro, altrimenti le chiome spariscono ai bordi.
- `uLeaf` agisce sul materiale delle foglie; sul tronco è zero. Tronco, rami e foglie usano la **stessa** flessione principale, altrimenti le foglie si staccano.

#### 3.3 Profili

| Pianta | Tronco | Rami | Foglie | Note |
|---|---|---|---|---|
| abete | poco | poco | minimo | rigido |
| ulivo | poco | medio | forte | chioma argentata che freme |
| latifoglia | medio | forte | medio | |
| siepe (rametti) | zero | zero | medio | peso = altezza locale del rametto; il nucleo resta fermo |
| oleandro | medio | medio | medio | |
| ciuffi d'erba | — | — | punta | peso = altezza, unito allo shader di usura |
| palma | stelo appena | fronde forti | punta | vaso fermo (materiale separato) |

Ampiezza della cima di un albero di 6 m, punto di partenza: calmo 2 cm, brezza 8 cm, ventoso 25 cm. Se sembra gomma, ridurre.

#### 3.4 Ombre che si muovono

È l'effetto più visibile da una camera di gioco.
- Ogni mesh che proietta ombra deve avere un `customDepthMaterial` (con `alphaTest` e mappa delle foglie) con **la stessa** modifica dei vertici; altrimenti l'albero si muove e l'ombra resta ferma.
- Gli ulivi oggi non proiettano ombra: attivarla solo su quelli la cui ombra arriva davvero sul campo o a bordo campo, e solo in alta e ultra.

### 4. Indumenti (la priorità)

Il vento sui vestiti di un tennista conta poco quando è fermo: conta il **vento relativo** = vento − velocità del giocatore. Quando corre, frena o ruota il busto, la maglia deve muoversi anche con aria calma.

#### Fase A: sui modelli attuali, senza nuovi asset

**Pesi calcolati al caricamento** (funzione pura, testabile) in un attributo `aCloth`, da 0 a 1, più un indice di zona:

| Zona | Come si riconosce | Peso massimo | Spostamento massimo |
|---|---|---|---|
| orlo maglia | ossa `Hips`/`Spine02`, fascia di altezza del fondo maglia | 1,0 | 3 cm |
| busto e schiena | ossa `Spine*` | 0,35 | 1 cm |
| maniche | `LeftArm`/`RightArm`, metà alta | 0,7 | 1,5 cm |
| orlo pantaloncini | `UpLeg`, parte verso il ginocchio | 1,0 | 2,5 cm |
| pelle, testa, mani, scarpe | colore della texture e ossa | 0 | 0 |

Il colore della texture base serve a separare stoffa da pelle. Controllare i pesi con una vista di debug `?debug=stoffa` che li colora, su **entrambi** i modelli e su ogni modello scelto dal giocatore.

**Molle smorzate per zona** (orlo davanti, orlo dietro, manica destra e sinistra, gamba destra e sinistra): 6 molle in CPU, passate allo shader come uniform. Ogni molla è spinta da:
- vento relativo;
- accelerazione del bacino o del busto cambiata di segno (inerzia);
- rotazione del busto (la maglia "segue in ritardo" nel diritto e nel servizio).

Rigidità indicativa: 4–6 Hz per i pantaloncini, 2,5–4 Hz per l'orlo maglia, smorzamento 0,35–0,5.

**Nello shader**, dopo `#include <skinning_vertex>`:
- spostamento = direzione della molla × `aCloth` + piccola onda che scorre sul tessuto, con ampiezza proporzionale alla velocità relativa;
- la parte lungo la normale va **solo verso l'esterno**, così la stoffa non entra nel corpo;
- le posizioni dei GLB sono quantizzate e scalate: convertire i centimetri nelle unità locali della mesh e verificarlo con un test.

Limite da dire chiaramente: è un'illusione convincente da camera di gioco, non una simulazione. Non crea pieghe vere.

#### Fase B: indumenti veri (futuri)

Specifiche da rispettare quando li scegli o li crei:
- mesh separate `maglia` e `pantaloncini` (poi `gonna`), 2.000–5.000 triangoli ciascuna;
- **stesso scheletro** del giocatore (pesi trasferiti dal corpo con Data Transfer di Blender);
- colore per vertice: R = libertà di movimento (0 su colletto, spalle e vita; 1 sugli orli);
- corpo sotto i vestiti cancellato o nascosto, per evitare compenetrazioni;
- licenza annotata in `assets/CREDITS.md`.

Dove cercare: i [pacchetti di MakeHuman](https://static.makehumancommunity.org/assets/assetpacks.html). Gli asset di sistema sono CC0; i pacchetti degli utenti sono in parte CC BY (per esempio quello dei pantaloni corti `pants03`), quindi controllare **ogni singolo pezzo**.

Animazione: 6–8 "ossa a molla" sugli orli (maglia davanti, dietro, fianchi; una per coscia; manica). Riferimento di algoritmo: [three-vrm spring bone](https://github.com/pixiv/three-vrm/tree/dev/packages/three-vrm-springbone) (controllare la licenza nel repo). Per questo gioco basta un piccolo modulo proprio, senza adottare il formato VRM. Collisioni: capsule su bacino, cosce e braccia.

#### Fase C: stoffa simulata (solo ultra, solo se la B non basta)

- PBD/Verlet solo sulla parte bassa di maglia e pantaloncini, 300–600 punti per indumento;
- ogni punto ha una **distanza massima** dalla posizione skinnata (zero al colletto, qualche cm all'orlo);
- vincoli a lungo raggio contro l'effetto elastico: [Long Range Attachments, Müller e altri](https://matthias-research.github.io/pages/publications/sca2012cloth.pdf). Esiste un brevetto NVIDIA collegato ([US9070220](https://patents.google.com/patent/US9070220)): da valutare prima di una pubblicazione commerciale.

[three-drape](https://github.com/serdarozturk/three-drape) (Apache 2.0) fa vestiti veri su personaggi animati, ma richiede **WebGPU** (senza, ha solo un solutore CPU lento), mentre il gioco usa `WebGLRenderer`. Guardalo come riferimento, non adottarlo ora.

### 5. Meteo variabile (campi all'aperto)

#### 5.1 `src/sim/weather.ts`

`weatherAt(seed, t) → { copertura, velocitaNubi, direzioneNubi, giornata }`.

- Stati: sereno (copertura 0,05–0,2), poco nuvoloso (0,25–0,45), nuvoloso (0,5–0,8).
- Ogni stato dura un tempo casuale (2–6 minuti), la transizione 30–90 secondi, senza scatti.
- Il passaggio successivo è casuale: non sempre nello stesso ordine.
- Anche la giornata è estratta a caso a inizio partita (più serena, più instabile, più ventosa).
- Le nuvole in quota hanno direzione simile al vento a terra, ma sono più veloci.
- Funzione del tempo, così il replay mostra lo stesso cielo di prima.

Parametro di prova: `?meteo=sereno|nuvoloso|variabile`.

#### 5.2 Cielo

La foto attuale ha nuvole ferme. Proposta:
1. per i campi con meteo, usare un HDRI di paesaggio **con cielo pulito**, per esempio [Kloofendal 43d Clear](https://polyhaven.com/a/kloofendal_43d_clear) (Poly Haven, CC0). Rimisurare la posizione del sole come già fatto in `sky.ts`;
2. sopra, una **cupola di nuvole** con shader proprio: rumore frattale da texture, due strati (cumuli lenti e velature alte), soglia legata alla copertura, bordo illuminato verso il sole, sfumatura all'orizzonte.

Alternativa da provare in un prototipo: l'addon `Sky.js` della versione di three.js già installata ha le nuvole integrate (`cloudCoverage`, `cloudDensity`, `cloudSpeed`, `time`). Però sostituisce il cielo fotografico, e con lui il paesaggio all'orizzonte: tenerlo solo se si vede meglio.

Cemento serale: vento sì, nuvole scure leggere sì, ma la luce principale sono i fari e non cambia.

#### 5.3 La luce cambia davvero

Calcolare `copertoSole` (0..1) campionando **la stessa nuvola** nella direzione del sole: se sullo schermo la nuvola copre il sole, il campo si scurisce.

| Parametro | Sole pieno | Sole coperto |
|---|---|---|
| luce principale | 100% | 25–40% |
| colore | caldo | più neutro/freddo |
| luce d'ambiente | 100% | 110–120% |
| ombre (`shadow.radius`) | nette | più morbide |
| esposizione | base | +5–8% |
| colore della nebbia e del cielo | azzurro | grigio-azzurro |

Transizioni su 2–5 secondi. Non rigenerare la mappa d'ambiente a ogni fotogramma: basta `environmentIntensity`.

#### 5.4 Ombre delle nuvole sul campo

Una funzione `cloudShade(posizioneMondo)` che moltiplica **solo la luce diretta** di terra, erba, cemento, spalti, alberi e giocatori, con lo stesso scorrimento delle nuvole. Il bordo dell'ombra deve attraversare il campo in qualche secondo. Farlo con un unico helper che concatena gli `onBeforeCompile` esistenti. Se l'ombra della nuvola è attiva sul materiale, non applicare anche il calo globale della luce principale (altrimenti si scurisce due volte).

Nota onesta: le camere di gioco guardano in basso e di cielo se ne vede poco. Quello che si nota sono **luce e ombre**: vanno curate prima della forma delle nuvole.

### 6. Arredi

- **Bandiere**: oggi l'onda è fissa. Ogni bandiera deve ruotare verso il vento (istanze con perno sul palo), ondeggiare con ampiezza e frequenza legate alla forza, e afflosciarsi se è calmo.
- **Teloni**: leggero rigonfiamento che viaggia lungo il telo (1–4 cm), fissi su pali e corrimano.
- **Ombrelloni**: frange e bordo che vibrano; palo fermo.
- **Palme**: profilo di §3.3.
- **Polvere sulla terra**: le particelle di `effects.ts` derivano col vento; raramente una piccola folata di polvere rossa.
- **Rete**: al massimo un fremito di 2–3 mm, solo grafico, senza toccare le collisioni.
- **Suono**: fruscio di foglie e vento in loop, volume legato alle raffiche (stessa funzione). Solo file con licenza CC0 o CC BY verificata.
- **Monstera e tutto l'indoor**: fermi.

### 7. Effetto sulla pallina (opzionale, spento di default)

- Resistenza e Magnus si calcolano sulla velocità **relativa** `v − vento`. Il principio è quello usato negli studi sulla palla da tennis, per esempio [questo lavoro in galleria del vento](https://ojs.ub.uni-konstanz.de/cpa/article/view/1221/1108).
- **Estendere** `acceleration()` in `ball.ts` con un parametro vento opzionale, senza riscriverla. Con vento zero i risultati devono restare identici.
- CPU avversaria, mira e previsioni devono usare lo stesso vento, altrimenti sbagliano.
- Mostrare una piccola freccia del vento nel punteggio. Impostazione: "Vento influisce sulla palla: no / leggero / reale".

### 8. Qualità e prestazioni

| | bassa | media | alta | ultra |
|---|---|---|---|---|
| tronco e rami | sì | sì | sì | sì |
| fremito foglie | no | sì | sì | sì |
| ombre mosse | no | pochi alberi | sì | sì |
| indumenti | solo orli | fase A | fase A/B | fase B/C |
| nuvole | 1 strato, mezza risoluzione | 1 strato | 2 strati | 2 strati |
| ombre nuvole | no (solo luce globale) | semplici | sì | sì |

Obiettivo: non perdere più del 10% di fps in media rispetto a oggi. Misurare prima e dopo su ogni campo.

### 9. Fasi (una alla volta)

| Fase | Contenuto | Fatta quando |
|---|---|---|
| V0 | `wind.ts`, uniform condivisi, parametri URL, freccia di debug | stesso seme = stessi valori; test passano |
| V1 | alberi, siepi, oleandri, erba, ombre mosse | in un video di 20 s si vede una raffica attraversare la scena; nessuna ombra ferma sotto una chioma che si muove |
| V2 | **indumenti fase A** | in corsa e frenata maglia e pantaloncini si muovono; da fermi con calma quasi nulla; pelle e scarpe immobili; nessun buco |
| V3 | `weather.ts`, cielo pulito + nuvole, luce | in 10 minuti si vedono almeno due stati diversi, senza scatti; due partite di seguito sono diverse |
| V4 | ombre delle nuvole | il bordo d'ombra attraversa il campo; niente doppio scurimento |
| V5 | bandiere, teloni, ombrelloni, palme, polvere, suoni | tutto punta nella stessa direzione |
| V6 | vento sulla pallina | con vento zero traiettorie identiche |
| V7 | indumenti veri (fase B) | quando ci sono gli asset |

Ogni fase: `npm test`, poi `npm run build`, poi prova nel browser e **su TV o telefono veri** (fps e resa si giudicano solo lì).

#### Test automatici
- `windAt` e `weatherAt` deterministici, continui nel tempo (nessun salto), dentro i limiti di config;
- indoor: vento e copertura sempre zero;
- pesi stoffa: zero su testa, mani, piedi; massimo sugli orli;
- molle: stabili con `dt` diversi, non esplodono con scatti di velocità;
- vento zero: traiettorie della palla identiche a oggi.

### 10. Errori da evitare
- Tutto che oscilla insieme come un metronomo.
- Tronchi che si piegano come gomma o si staccano dal terreno.
- Ombre ferme sotto alberi in movimento.
- Vestiti che tremano di continuo anche da fermi.
- Nuvole che si ripetono a vista d'occhio.
- Luce che "lampeggia" al passaggio delle nuvole.
