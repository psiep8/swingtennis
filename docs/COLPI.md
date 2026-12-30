# Colpi e animazioni (Tappa 3)

> Nota (24/12, tappa F6): le volée ora si giocano. Vedi la sezione «Volée, schiacciata e gioco a rete» in fondo.
> Nota (24/12, tappa F4; aggiornata il 30/12 con G0 e G1): tieni premuto il tasto del colpo per caricare, corri con le frecce e rilascia per colpire. Dal 30/12 (G1) le frecce muovono il giocatore al 75% della velocità finché sei lontano dalla palla; quando entri nel raggio di aggancio l'aiuto fa gli ultimi passi e le frecce passano alla mira; il rilascio intorno al momento ideale (o tenerlo premuto in Facile/Normale) fa partire lo swing. Vedi «Mira, potenza e tempismo» in fondo.

Dieci colpi, ognuno con preparazione, impatto e finale. Il tipo di colpo lo decide la simulazione quando parte lo swing (`src/sim/stroke.ts`, campo `swingStroke` / `aiStroke` in `match.ts`); il personaggio lo segue usando i punti chiave della racchetta in `src/render/strokes.ts`. Il nome resta fissato per tutta l'animazione, anche nel replay.

## Ordine di scelta (`chooseStroke`)
1. Servizio → `serve`
2. Palla sopra 1,80 m → `smash` (`STROKE.smashHeight`)
3. Palla senza rimbalzo → volée di diritto o di rovescio (`volleyFh`, `volleyBh`)
4. Palla oltre 0,85 m di lato → `recover` (`STROKE.recoverLateral`), dal lato della palla
5. Colpo `slice` o `drop` → diritto o rovescio slice (`forehandSlice`, `backhandSlice`)
6. Palla sul rovescio → `backhand1` o `backhand2` secondo `backhand`
7. Altrimenti → `forehand`

## Parametro
- `?rovescio=1` rovescio a una mano; `?rovescio=2` (predefinito) rovescio a due mani.

## Gambe
- Sotto 4 m/s passi laterali, sopra passi incrociati (`CROSS_STEP_SPEED` in `src/render/anim.ts`).
- Corsa in avanti e passi indietro (usa anche `vx`; attivi dal 23/12 con il movimento avanti/indietro: vedi `docs/MOVIMENTO-E-VISTE.md`).

## Screenshot
In `docs/screenshots/strokes/` ogni tavola mostra il colpo a preparazione, impatto (con la palla nelle corde) e finale; per il servizio ci sono anche la partenza e la trophy pose.

| Colpo | File |
|---|---|
| Diritto | `01-diritto.webp` |
| Diritto slice | `02-diritto-slice.webp` |
| Rovescio a una mano | `03-rovescio-una-mano.webp` |
| Rovescio a due mani | `04-rovescio-due-mani.webp` |
| Rovescio slice | `05-rovescio-slice.webp` |
| Schiantata | `06-schiantata.webp` |
| Volée di diritto | `07-volee-dritto.webp` |
| Volée di rovescio | `08-volee-rovescio.webp` |
| Recupero | `09-recupero.webp` |
| Servizio | `10-servizio.webp` |

## Volée, schiacciata e gioco a rete (F6, 24/12)

- **Dove arriva il giocatore**: con `↑` (o `W`) si arriva fino a **−1,0 m dalla rete** (`PLAYER.xMax` in `src/config.ts`); prima ci si fermava alla linea di servizio (−6,4 m).
- **Volée senza rimbalzo**: la racchetta colpisce anche una palla che non è ancora rimbalzata (`bounces === 0`), purché non sia un servizio (il servizio va lasciato rimbalzare) e purché la palla sia dalla propria parte del campo: non si colpisce oltre la rete. L'animazione è `volleyFh` o `volleyBh` (regola 3 di `chooseStroke`).
- **Schiacciata**: palla sopra 1,80 m all'inizio dello swing → `smash`, anche a rete in volée.
- **Carica e mira (F4, G1)**: valgono anche per la volée. Tieni premuto il tasto del colpo, corri con le frecce e rilascia; con G1 il rilascio ideale `t*` è 0,13 s prima dell'arrivo della palla e dentro l'aggancio le frecce mirano (vedi «Mira, potenza e tempismo» in fondo).
- **IA a rete** (`AI.net` in `src/config.ts`, logica in `src/sim/ai.ts`):
  - se una palla dell'umano rimbalza corta sul lato IA (entro 7,4 m dalla rete), l'IA sceglie di attaccare la rete;
  - sceglie il punto d'incontro più avanzato che riesce a raggiungere in tempo (volée in aria o colpo dopo il rimbalzo) e colpisce lì; quando la palla è andata via corre al posto di rete (2,2 m dalla rete);
  - se l'umano sta a rete (più vicino di −4,0 m), l'IA risponde con un **passante** sul lato libero (profondità 7,2–10,2 m, lato 2,4–3,9 m) oppure, nel 40% dei casi, con un **pallonetto** alto e profondo (10,2–11,2 m);
  - se il pallonetto la supera, l'IA arretra e lo va a riprendere; su un pallonetto abbastanza alto da superare i 2,35 m resta a rete e lo guarda passare.
  - L'IA continua a giocare topspin dal fondo come prima; il sorteggio dei colpi non cambia quando l'umano non è a rete.
- **Telefono, movimento in profondità** (completamento F6, 24/12; `stepAutoMoveAll` in `src/sim/autoMove.ts`): con il solo telefono il personaggio **si avvicina da solo alle palle corte** (palla che rimbalza entro 6,6 m dalla rete, cioè dentro o subito dietro la linea di servizio; `PLAYER.auto.shortX`). Sceglie il punto d'incontro più avanzato dietro il rimbalzo che riesce a raggiungere in tempo (stessa idea dell'IA a rete), ci arriva di corsa e aspetta la palla lì; la mira laterale (0,7 m di lato) si calcola su quel punto. Dopo il colpo, o se la palla è fuori portata, **rientra a fondo campo** a 7,0 m/s; a ogni nuovo punto riparte da −12,35. Il servizio non lo fa avanzare (si risponde dal fondo). I tasti `↑`/`↓` vincono sempre sull'automatico. In due giocatori lo stesso automatico vale anche per il Posto 2.

### Prove fatte (24/12)
- `tests/netPlay.test.ts`, 9 test: volée di diritto e di rovescio prima del rimbalzo (e la palla atterra dentro), niente volée sul servizio, niente racchetta oltre la rete, schiacciata su palla alta, volée dell'IA a rete, IA che attacca la rete su palla corta e colpisce in avanzata (e si ferma al posto di rete), palla profonda che tiene l'IA al fondo, scelta passante/pallonetto e traiettoria sopra la rete, arretramento dell'IA sul pallonetto.
- `tests/autoDepth.test.ts`, 5 test (completamento F6): con il telefono su una palla corta il personaggio avanza e incontra la palla dentro il campo; con la sola tastiera resta in fondo; una palla profonda lo tiene in fondo e un servizio nel riquadro non lo tira avanti; dopo il colpo rientra a −12,35; i tasti vincono sull'automatico; prova diretta di `stepAutoMoveAll` (attesa, posizione d'incontro, ritorno).
- `tests/movement.test.ts` aggiornato: il limite in avanti ora è −1,0 m; la palla sintetica di quel test è corta, quindi con il telefono il personaggio avanza (lo dice il test stesso).
- `tests/match.test.ts`: il robot di prova ora prevede l'arrivo al piano della racchetta del giocatore (che con l'automatico può essere avanti) invece che alla linea di fondo fissa; la prova del rewinds usa `inReach` con la posizione reale del giocatore.
- `tests/match.test.ts`: lo scambio lungo con l'IA controlla la pallina in gioco a ogni passo (prima guardava solo l'ultimo istante, quando la palla morta può già rotolare fuori).

## Mira, potenza e tempismo (F4, 24/12)

Vale per chi gioca con la tastiera (Posto 1; in due giocatori anche il Posto 2 ha potenza e tempo, senza mira). Anche il telefono usa gli stessi campi: vedi «Telefono: potenza, mira e tempismo (F7)» in fondo. Il joystick arriverà con F3.

- **Tieni premuto, corri, rilascia** (G0, 30/12): tieni premuto `Spazio` (topspin), `J` (slice), `K` (piatto), `L` (pallonetto) o `I` (palla corta). Mentre tieni premuto:
  - la barra di potenza in basso si riempie in 0,8 s (`SHOT.power.chargeTime`); a 0,8 s è al massimo;
  - **le frecce (`← →`, `↑ ↓`) continuano a muovere il giocatore** (prima lo fermavano): il personaggio va al 75% della velocità (`PLAYER.chargeSlow`, in `src/sim/match.ts`; era il 45% in G0); in `src/main.ts` non c'è più `move: holding ? 0 : mv`;
  - fuori dal raggio di aggancio il mirino resta dov'è (le frecce non lo spostano);
  - **aggancio (G1, 30/12)**: quando il punto d'incontro previsto è dentro il raggio della difficoltà (Facile 2,5 m, Normale 1,2 m, Reale 0,3 m; `ASSIST` in `src/config.ts`), l'aiuto fa gli ultimi passi con lo stesso motore del telefono (`autoMove.ts`, `footwork.ts`: stesse velocità, frenate e stanchezza, nessun vantaggio nascosto) e le frecce passano alla mira: spostano il cursore (`← →`, `↑ ↓`) e compare l'anello giallo nel punto mirato (solo Facile e Normale; in Reale l'anello resta nascosto). Resta agganciato fino all'impatto;
  - **ciclo del colpo** (`src/sim/intent.ts`): preparazione (tasto giù) → armato (rilascio prima di `t*`, comando in memoria 1,2 s) → swing (parte da solo a `t*` = arrivo della palla − 0,13 s) → impatto → recupero. Il tempismo si giudica sull'errore del **rilascio** rispetto a `t*`: Facile ±100 ms Perfetto / ±220 ms Buono, Normale ±70 / ±160, Reale ±45 / ±110. Tenere premuto fino a `t*` fa partire lo swing da solo in Facile e Normale, al massimo «Buono»; in Reale lo swing parte solo al rilascio (se tardi, in ritardo). Un tasto premuto senza palla da giocare non fa partire niente; Shift o un altro tasto del colpo entro 150 ms annulla la preparazione. Un clic breve (`Spazio` giù e su) è un colpo normale con potenza 0,5.
  Per il servizio le frecce continuano a spostare la mira (invariato).
  Numeri: con G1 i lisci su palle raggiungibili scendono a 1,6% in Facile e 0,3% in Normale (60 partite, seme 1; in G0 in Normale erano il 19,0%); numeri in `docs/BASELINE.md`, fase G1.
- **Mira** (`aimTarget` in `src/sim/matchShots.ts`): il mirino parte al centro; la profondità parte da quella naturale del colpo (la media tra profondità minima e massima del tipo di colpo) e si sposta di ±1,8 m con `↑ ↓` (da 1,2 a 11,0 m dalla rete); l'angolo si sposta di ±3,1 m con `← →`. Il bersaglio non è casuale: lo decide la mira.
- **Potenza**: da 0 (tocco) a 1 (0,8 s). A 0,5 la velocità è quella di sempre; a 1 è il 20% più veloce, a 0 il 20% più lento (`velocità × (1 + 0,4 × (potenza − 0,5))`). Più potenza = più veloce ma più errore; meno potenza = più sicura ma più attaccabile. La barra diventa arancione sopra l'80%.
- **Errore**: `errore = base(0,085) × difficoltà × (1 + tempismo² × 3) × (1 + potenza² × 0,8) × scomodità`. Difficoltà: Facile 0,85, Normale 1, Difficile 1,15. Scomodità: `1 + 0,5 × (1 − qualità in altezza) + 0,5 × (1 − qualità laterale)`. La stanchezza arriverà con F8 (per ora il fattore è 1). L'errore è una deviazione gaussiana attorno al punto mirato: con tempismo perfetto e stessa mira la palla cade entro 0,5 m dal punto mirato a ogni prova (misurato: al massimo 0,30 m a potenza 0,5, 0,41 m a potenza 0,8).
- **Tempismo** (`timingDev` in `src/sim/rules.ts`): `dev` va da −1 (rilascio al primo istante utile, 0,02 s) a +1 (rilascio a 0,24 s); 0 è l'impatto dolce (0,13 s).
  - `|dev| ≤ 0,3` → **Perfetto**: scritta «Perfetto!», lampo bianco sullo schermo, suono dedicato, velocità ×1,04 ed errore minimo.
  - `0,3 < |dev| < 0,45` → **Buono**: nessuna scritta, errore intermedio.
  - `|dev| ≥ 0,45` → **Debole** con scritta **«Presto!»** (rilascio anticipato) o **«Tardi!»** (ritardato); la palla viene tirata di lato dal lato del tempismo sbagliato.
  - `|dev| > 0,6` → l'angolo di lancio cambia: **presto** la palla scende (spesso in rete), **tardi** sale (spesso fuori). A `dev` −1 finisce in rete 30 volte su 30, a +1 fuori 30 volte su 30; a ±0,8 resta dentro quasi sempre, a ±0,4 sempre.
- **HUD** (`src/ui/hud.ts`, `index.html`, `src/style.css`): barra di potenza `#power`/`#power-fill` (visibile mentre tieni premuto e fino a 0,2 s dopo l'impatto), lampo `#flash`, messaggi «Presto!», «Tardi!», «Perfetto!» dal feedback dei colpi (solo per chi colpisce).
- **Tastiera** (`src/input/keyboard.ts`): dal 30/12 (G1) lo swing parte al rilascio, o da solo a `t*` se il comando è armato o tenuto premuto (Facile e Normale); una preparazione annullata (Shift, altro tasto del colpo entro 150 ms, finestra che perde il fuoco) o un tasto senza palla non fanno partire lo swing; un solo tasto di colpo per volta; `holdMs` misura quanto è durata la pressione.

### Prove fatte (24/12)
- `tests/f4.test.ts`, 5 test: con tempismo perfetto e stessa mira la palla cade entro 0,5 m dal punto mirato a ogni prova (270 prove); la difficoltà scala l'errore e ogni tipo di colpo tiene la sua profondità; la potenza aumenta velocità ed errore e il tempo di pressione la imposta attraverso `stepMatch`; uno swing vero attraverso `stepMatch` dà Presto/Tardi, sposta la palla di lato e con tempismo molto sbagliato trova rete o fuori; il feedback HUD legge Presto/Tardi/Perfetto solo per chi colpisce.
- Prova nel browser (Chromium, 1280×720, dev server, tastiera vera con eventi `keydown`/`keyup`): partita senza telefono, palla in arrivo, `Spazio` tenuto 0,53 s con `←` e `↑` → barra al 66%, mirino giallo a fondo campo sinistro, personaggio fermo sulla mira; al rilascio destro a 104 km/h con «Perfetto!», lampo e mirino nascosto. Con rilascio anticipato (0,16 s di carica): «Presto!» e palla in rete. A difficoltà Difficile la barra si riempie ma il mirino resta nascosto.
- **Non provato nel browser**: un telefono vero che usa potenza e mira (F7), il joystick (F3), una TV vera.

### Prove fatte (G1, 30/12)
- `tests/g1.test.ts`, 9 test, e `tests/g1keys.test.ts`, 1 test (annullamento tastiera: Shift, altro tasto del colpo entro 150 ms, altro tasto dopo 150 ms ignorato, perdita di fuoco): finestre `releaseDev` per difficoltà (Perfetto/Buono/Debole, segno anticipo/ritardo, tenuto premuto = almeno 0,31) e memoria del comando; rilascio anticipato di 30 ms → comando armato, swing da solo a `t*`, «Perfetto»; comando armato 1,0 s prima di `t*` che parte ancora (Debole «Presto») e 1,35 s prima che scade (nessuno swing, palla persa); tenuto premuto → Buono in Facile/Normale con swing automatico a `t*`, in Reale nessuno swing automatico (rilascio 20 ms dopo `t*` → Perfetto, mai rilasciato → palla persa; rilascio 90 ms dopo → Buono al rilascio, 150 ms dopo → Debole «Tardi»; in Normale un rilascio 90 ms dopo `t*` non cambia lo swing già partito → Buono); aggancio che porta il giocatore sul punto d'incontro e colpisce senza frecce (0,7 m di lato), palla a 1,3 m dal punto in Normale lisciata da fermo e presa in Facile; palla fuori portata senza aggancio, tasto senza palla e preparazione annullata senza swing; stesso ingresso → stesso stato ed eventi; velocità dell'agganciato mai sopra `PLAYER.auto.speed` e stesso punto d'incontro del telefono. Blocco «tieni premuto» di `tests/f4.test.ts` riscritto per il ciclo G1.
- Prova nel browser (Edge headless 1280×720, CDP, eventi tastiera veri, 0 errori): palla in arrivo iniettata (z = 1,0 m, giocatore a z = 2,3 m, punto d'incontro a 2,0 m → fuori dal raggio di 1,2 m di Normale). `Spazio` + `←`: fuori raggio il giocatore corre con le frecce (2,287 → 1,512 m in 0,317 s), mira ferma, mirino spento; a 1,125 m dal punto (`hooked` vero) il mirino si accende e `←` sposta `aimX` (0 → −0,408 → −1) mentre l'aiuto porta il giocatore a z = 0,300; rilascio a −37 ms da `t*` → `armed` vero, poi `swingT` 0,013 senza premere altro, «Perfetto!» (potenza 1, mira −1, palla a 27,25 m/s).
- **Non verificato**: persona, TV, joystick e telefono veri; finestre e raggio di aggancio da provare a mano; il banco non usa `↑ ↓` né la mira dentro l'aggancio.

### Indicatori in campo (G2, 30/12)
Sostituiscono la barra di potenza DOM e il lampo a schermo intero nel gioco con tastiera / joystick (`src/sim/indicators.ts` puro, `src/render/shotCues.ts` disegno, costanti `INDICATORS` in `src/config.ts`). Tutto si disegna in campo, attorno al giocatore e sul mirino; si vede solo in gioco (spento in replay e nei menu).
- **Anello del tempo** ai piedi: cerchio grigio fisso (raggio 0,6 m) e cerchio che si restringe da 2,35 m a 0,6 m negli 0,8 s prima di `t*` (`INDICATORS.ringLead`). Colori e forme (per chi non distingue i colori): grigio pieno = aspetta; giallo tratteggiato = un po' presto; verde pieno = rilascia ora (dentro la finestra Perfetto della difficoltà, ±100/±70/±45 ms); giallo tratteggiato = un po' tardi; rosso spezzato = molto tardi (oltre la finestra Buono, ±220/±160/±110 ms). Dopo `t*` l'anello resta sul cerchio fisso; quando parte lo swing (tenuto fino a `t*` in Facile e Normale) sparisce.
- **Arco di potenza** attorno all'anello (0,72–0,90 m): si riempie con la tenuta (`holdT / 0,8 s`): bianco, giallo da 45%, arancione da 75%, rosso sopra il 90% (rischio: più errore). Resta 0,3 s dopo l'impatto con la potenza bloccata.
- **Mirino con errore** sul bersaglio mirato (tutte le difficoltà, anche Reale; solo con aggancio attivo e tasto premuto o comando armato): il raggio dipende dall'errore `sigma` previsto con la **stessa formula del colpo** (`aimSigma` / `humanAimError` in `matchShots.ts`: base × difficoltà × (1 + tempismo²×3) × (1 + potenza²×0,8) × stanchezza × scomodità × impatto, senza estrazioni casuali), con il contatto previsto (arrivo al piano racchetta, altezza, punto d'incontro dell'aggancio). Piccolo verde pieno fino a 0,16 m (preciso), giallo tratteggiato fino a 0,26 m, grande rosso spezzato sopra (fino a 1,1 m con `sigma` ≥ 0,45 m). Prima del rilascio parte grande (tempismo ancora sbagliato) e si restringe avvicinandosi a `t*`; troppa potenza lo allarga.
- **All'impatto (0,3 s)**: anello-lampo che si allarga ai piedi del colore del colpo (ciano Perfetto, verde Buono, arancione Debole, rosso sbagliato), scia della palla dello stesso colore (`fx.trailTone(hex, s)` in `effects.ts`), e una nota piccola vicino al giocatore (`#shot-note`) con «Perfetto!/Buono/Debole/Presto!/Tardi!» e sotto i km/h; resta 0,9 s. Il testo della nota ha lo stesso colore di lampo e scia (Presto!/Tardi! rossi `#ff4f79`, non più arancioni). In POV la nota va in basso al centro.
- **Lampo a schermo intero**: `SHOT_FEEDBACK` ridotto a 0,04–0,07 di opacità (era 0,10–0,18); scossa e vibrazione della camera invariate; con Indicatori «Nessuno» sparisce anche il velo. Rimossi `#power`, `#power-fill` e `#flash` da pagina, HUD e CSS. L'anello giallo del servizio resta solo al servizio e solo in Facile e Normale.
- **Impostazione «Indicatori»** nel menu Pausa → Impostazioni (tra Vista e Qualità): **Completi** (tutto), **Minimi** (solo anello del tempo e nota/km/h), **Nessuno** (niente, nemmeno il velo). Si applica subito e si salva in `tennis-phone.ui.v1` (default Completi).
- **Prove fatte (G2, 30/12)**: `tests/g2.test.ts`, 8 test (finestre e forme dell'anello per difficoltà e in volo reale in Normale e Reale, avanzamento 0→1 a `t*`, anello spento a swing partito; zone dell'arco, potenza bloccata, arco spento nella fase del servizio; mirino: stessa formula senza caso, cresce con tempismo e potenza, verde piccolo → giallo tratteggiato medio → rosso grande, la mira sposta il bersaglio, nascosto senza aggancio; comando armato con anello spento e potenza / tempismo bloccati; menu Indicatori; velo ridotto ≤ 0,1 con alpha crescente). `tests/menu.test.ts` aggiornato (riga Indicatori). Prova nel browser (Edge headless 1280×720, CDP, tasti veri, palla in arrivo iniettata): anello grigio → giallo tratteggiato → verde pieno a 0,72 m, arco bianco → giallo → arancione → rosso, mirino rosso grande 1,1 m → giallo tratteggiato 0,59 m; rilascio anticipato −45 ms → comando armato, impatto con lampo, «Perfetto!» 100 km/h; tenuto fino a `t*` → «Buono» 96 km/h; Reale: anello rosso spezzato a raggio 0,6 m; Minimi: solo anello e nota; Nessuno: niente, nessun velo, nessuna nota; menu: Indicatori Completi → Minimi → Completi a caldo. Ritocco (30/12): «Presto!» (rilascio anticipato) e «Tardi!» (rilascio in ritardo in Reale) con testo rosso `#ff4f79` come lampo e scia; POV: nota in basso al centro; replay: nota nascosta e indicatori spenti. Schermate in `docs/screenshots/g2/`. 0 errori di pagina (solo `favicon.ico` 404, già prima).
- **Non verificato**: persona, TV e joystick veri; leggibilità in TV (dimensioni e colori a distanza); soglie `sigma` 0,16 / 0,26 / 0,45 da regolare a mano.

## Telefono: potenza, mira e tempismo (F7, 24/12; rifatto come da piano MD)

Il telefono è la racchetta: si gioca muovendo il braccio con il telefono in mano verso la TV; il personaggio si muove da solo (F6). Niente dito sullo schermo: il dito serve solo per il «Menu TV» e per le scivolate di ripiego.

- **Potenza dallo swing**: la velocità del gesto rispetto alle 3 prove di calibrazione (`SwingDetector.powerReference`) dà `power` (0..1), come la carica del tasto: più forte = più veloce ma più errore.
- **Tipo di colpo dal gesto** (`classifyShot` in `src/controller/swing.ts`, tabella del piano F7): basso → alto topspin; alto → basso slice; dritto veloce piatto; dal basso lento pallonetto; breve e leggero palla corta. Il **servizio** arriva quando tocca servire; la **schiacciata** quando la palla è alta all'inizio dello swing (sopra 1,80 m); la **volée** quando si colpisce prima del rimbalzo (F6). Diritto o rovescio lo decide il lato della palla.
- **Mira col tempismo, come Wii Sports** (piano F7): in anticipo = incrociata (a sinistra per un destro), al momento giusto = centro, in ritardo = lungolinea (a destra). Nel codice: `dev` (`timingDev`) × `SHOT.aim.timingAim` (1,6) si somma alla mira del colpo, quindi |dev| 0,3 dà ±0,5 di lato e da 0,62 in poi tutto il lato (±3,1 m). `swingTimingAim` (`MatchInput` / `SwingSpec`) accende la mira a tempo solo per i colpi del telefono: la tastiera resta col mirino. I colpi molto sbagliati restano come in F4: «Presto!» abbassa la traiettoria, «Tardi!» la alza.
- **Correzione del 24/12: prima il telefono mirava solo a destra o al centro.** Il riavvolgimento faceva partire lo swing dal picco, con il punto dolce sul picco (`swingT = contactSweet` già al passo del picco): il contatto cadeva sempre dopo il picco (`dev ≥ 0`) e la palla andava solo a destra o al centro. Ora `applySwingAt` in `src/sim/rewind.ts` fa ripartire lo swing da `contactSweet` (0,13 s) **prima** del picco, cioè dal passo registrato che copre l'inizio dello swing (almeno il passo 1; se la storia è più corta di 0,13 s + 0,15 s lo swing parte già iniziato dal passo più vecchio, con lo stesso timer che arriva a `contactSweet` esattamente al picco). Così la palla può essere colpita **prima del picco** (contatto in anticipo nello swing, `dev` negativo → «Presto!», palla a sinistra) oppure **dopo il picco** (`dev` positivo → «Tardi!», palla a destra); picco sull'ingresso della palla nel riquadro → «Perfetto!», al centro. Se il picco è nel futuro o la storia è troppo corta (`pending` in `main.ts`) lo swing parte al passo dopo con `lead = contactSweet − quanto manca al picco` (mai sotto 0): anche lì l'anticipo può ancora colpire prima del picco.
- **Direzione del gesto, al massimo 30%**: la calibrazione è di 3 swing guidati — a sinistra, al centro, a destra (`CALIB_PROMPTS`). `calibrateDirection` usa il valore grezzo di `direction` dei tre swing: sinistra = estremo sinistro, destra = estremo destro, centro = zero; se sinistra e destra differiscono meno di 2 × 0,12 la calibrazione si spegne (nessuna correzione). A ogni swing `directionOffset` dà −1..1 (zona morta 0,15) e il PC lo moltiplica per `SHOT.aim.dirAim` = 0,3: al massimo il 30% del lato.
- **Cosa viaggia**: la potenza live va ogni 50 ms sul canale inaffidabile (barra sul telefono; il PC non ne ha bisogno); lo swing va sul canale affidabile con picco `t`, potenza, direzione calibrata e tipo di colpo. Il PC riavvolge al picco (al massimo 150 ms) con `{ shot, power, aimX: direzione × 0,3, aimY: 0, timingAim: true }` e rigioca dal passo dell'inizio dello swing (0,13 s prima del picco, dentro la storia di 200 ms); se il picco è nel futuro lo swing parte subito, con l'anticipo che resta fino al picco.
- **Posto 2 (due giocatori)**: il secondo telefono usa lo stesso percorso (`p2Power`, `p2AimX`, `p2.timingAim`).
- **Scivolate (senza sensori)**: scivola il dito in alto (topspin), in basso (slice), di lato (la componente orizzontale dà la direzione, fino al 30%); la velocità della scivolata dà la potenza. Anche qui la mira principale è il tempismo.
- **Cosa è stato tolto**: la tenuta del dito con carica e cerchio «mira» della prima versione F7 non c'è più. Anche il conflitto tra potenza live dei sensori e tenuta sparisce: la tenuta non esiste. `holdAimX/Y` restano nel sim per compatibilità, nessuno li manda.

### Prove fatte (24/12)
- `tests/f7.test.ts`, 7 test: protocollo (messaggi vecchi ancora validi, campi opzionali mira/tenuta, valori tagliati, tipi errati rifiutati); calibrazione direzione (sinistra = −1, centro = 0, destra = +1, metà = 0,5, limiti, spenta se i tre swing si somigliano); mira col tempismo (anticipo → sinistra, ritardo → destra, dolce → centro; tastiera invariata; etichette Perfetto/Presto/Tardi); potenza → velocità, direzione ≤ 30%, tipo di colpo (palla corta corta, topspin profondo); riavvolgimento che porta potenza, direzione e mira a tempo nel colpo (e default del vecchio comando); **riavvolgimento con palla in arrivo: picco 55 ms dopo l'ingresso nel riquadro → «Presto!», palla a sinistra; picco 55 ms prima → «Tardi!», palla a destra; picco sull'ingresso → «Perfetto!», al centro (tutti in campo)**; secondo telefono con potenza e mira a tempo.
- **Prova nel browser** (Chromium, 1280×720, dev server, telefono simulato con gli stessi ingressi del link): pagina di gioco, colpo dolce con direzione +0,3 → `aimX` 0,09, 113 km/h, «Perfetto!», palla a destra (vz +0,19); direzione −0,3 → vz −0,32; colpo slice → tipo `slice`, 80 km/h. **Prova della correzione (palla in arrivo a 4 m/s, picco 50 ms prima del messaggio): palla che entra nel riquadro prima del picco → «Presto!», debole, vz −3,65, atterra a z −3,14 (sinistra, in campo); palla che entra dopo il picco → «Tardi!», debole, vz +2,79, atterra a z +2,38 (destra, in campo); palla che entra sul picco → «Perfetto!», vz −0,22, atterra a z −0,12 (centro), 103 km/h.** Pagina telecomando in modalità scivolate: niente cerchio mira né puntino nel DOM, nuovo suggerimento; scivolata in alto a destra → «Topspin · 93% · verso destra»; in basso a sinistra → «Slice · 77% · verso sinistra»; in alto corta → «Palla corta · 60%»; barra a zero dopo il rilascio.
- **Non provato**: un telefono vero (sensori, calibrazione sinistra/centro/destra col braccio, direzione reale, mira a tempo in partita), una TV vera. Checklist in `docs/PROVA-TELEFONO.md`.

## Stamina (F8, 24/12)

Valore 0–100 per entrambi i giocatori (`src/sim/stamina.ts`, costanti `STAMINA` in `src/config.ts`). Lo stato è in `match.stamina[0]` (tu) e `match.stamina[1]` (avversario o Posto 2); il riavvolgimento lo salva e lo ripristina con il resto dello stato.

- **Cala**:
  - **metri corsi**: 0,7 per metro (`drainRun` in `stepMatch`, per il giocatore e per l'IA/Posto 2); **scatto** sopra 5 m/s = il doppio per metro;
  - **colpi a piena potenza**: potenza ≥ 0,9 → 1,5 (`drainSwing` in `hitBall`; l'IA non ha potenza);
  - **allunghi**: qualità laterale del contatto < 0,45 → 1,5 (umano e IA);
  - **scambi oltre 8 colpi**: ogni colpo dal 9° in poi → 0,6;
  - **scivolate**: 1,2 (`drainSlide`; dal 24/12 usata da F9, vedi `docs/MOVIMENTO-E-VISTE.md`);
  - **superficie**: terra ×1,25, cemento/indoor ×1, erba ×0,80 su ogni costo.
- **Recupera**: tra un punto e l'altro +15, ai cambi campo +35 (fine game con totale game dispari, in `awardPoint`), a ogni set tutto pieno; a inizio partita e dopo «Rigioca» 100. Il recupero vale per entrambi.
- **Effetti sotto 60** (`fatigue = (60 − valore) / 60`):
  - velocità di movimento fino a −20% e partenza più lenta (accelerazione −20%): `speedMul` passata a `stepAutoMoveAll` (nuovo parametro `vig`) e alla corsa manuale; IA: `stepAi(..., speedMul)` scala velocità e accelerazione;
  - errore di mira fino a +60% (`errorMul` in `hitBall`, umano e IA);
  - potenza massima fino a −12%: `powerCap` taglia `swingPower` e `p2Power` al momento dello swing.
- **Sotto 30**: il giocatore si piega in avanti con le mani vicino alle ginocchia e respira tra i punti (`Mood = 'tired'` in `anim.ts`, posa in `poses.ts` con oscillazione del busto; `tiredMood` in `main.ts` la mostra nelle fasi `dead` e `serve`).
- **HUD**: barra piccola sotto ogni nome nella placca (`#sb-stam-0/1` in `index.html`, `.sb-stam` in `style.css`, aggiornata in `hud.ts`); sotto 30 diventa arancione (`.low`).

### Prove fatte (24/12)
- `tests/f8.test.ts`, 6 test: effetti sotto 60 (velocità −20%, partenza, errore +60%, potenza −12%, superfici); costi (metri, scatto doppio, piena potenza, allungo, colpi oltre l'8°, scivolata) e recuperi (+15, +35, set pieno, tetto 100); partita: scambio duro di 20 colpi → entrambi sotto 60 (umano più stanco dell'IA), punto +15, cambio campo +35, set a 100; effetti in partita: potenza tagliata e palla più lenta, errore più largo sotto 60 e identico a 60/100; corsa all'80% a stanchezza 0 e IA più lenta con `speedMul`; posa «stanco» piegata e con respiro, altre pose invariate.
- **Prova nel browser** (Chromium, 1280×720, dev server): la scheda era in secondo piano (niente frame automatici), quindi la placca è stata aggiornata chiamando `hud.update` e la posa disegnata con `views.player.update` più un render manuale. Barra di TU a 22% con classe `low` (arancione sotto 30), AVVERSARIO a 48% senza `low`; schermata con il giocatore piegato in avanti, racchetta bassa vicino al ginocchio. Nessun errore in console.
- **Non provato**: una partita giocata in diretta con lo scambio da 20 colpi (la scheda non era visibile: il ciclo del gioco non girava), il respiro in movimento, una TV vera.

## Servizio: rimbalzo, lancio, barra di precisione e tipi (M5, 29/12)

Rifatto tutto il servizio (logica, HUD, movimenti del corpo). File nuovi: `src/sim/serve.ts` (tempi, precisione, tipi, mira, palla del servizio); toccati `src/sim/match.ts` (fase `serve`), `src/sim/matchShots.ts` (`launchServe`), `src/config.ts` (`SERVE.toss`, `SERVE.types`, `SERVE.box`), `src/render/mocapPlayer.ts` (mode `bounce` e `toss`), `src/input/keyboard.ts`/`gamepad.ts` (tasto lancio), `src/ui/hud.ts`/`index.html`/`src/style.css` (barra), `src/render/cameras.ts` (`ShotShake`).

- **Attesa (bounce)**: la palla rimbalza tra terra e mano sinistra (`serveBounceBall`), periodo 0,85 s (`SERVE_T.bouncePeriod`), cima 0,92 m (`SERVE.toss.bounceApex`), davanti a sinistra del servitore. Il corpo fa la posa `bounce` (clip del servizio a −1,46 s, gomito e polso sinistro seguono la palla). I tasti dei colpi non fanno niente: prima si lancia.
- **Lancio**: `E`, `Invio` o un clic sul campo (joystick: RB/R1) → `input.toss`; il lancio parte alla cima del rimbalzo successivo (al massimo un periodo dopo). Il braccio sinistro sale con la clip del servizio (`toss`, da −1,30 a −0,16 s), la palla lascia la mano a 0,6 s (`releaseDelay`) a 1,85 m (`releaseY`) con v0 ≈ 3,77 m/s e arriva a 2,30 m (`hitHeight`) dopo 0,62 s (`flight`): punto dolce a 1,22 s dal lancio (`SERVE_T.sweet`), cima 2,57 m. Palla del rimbalzo e del lancio calcolata da `serveBounceBall`/`serveTossBall` (stessa gravità del gioco), con una leggera deriva verso il punto d'impatto (0,30 m davanti, sulla linea del corpo).
- **Barra di precisione**: binario scuro `#serve-track` centrato in basso, zone colorate simmetriche attorno al centro (dove sta il cursore al momento dolce): ciano `#3fe3ff` perfetto (`q ≥ 0,8`), verde `#58e07a` buono (`≥ 0,5`), ambra `#ffb43f` debole (`≥ 0,25`), rosa `#ff4f79` male. Il cursore bianco scorre da sinistra a destra in 0,44 s (`SERVE_T.bar0..bar1`). Sotto: suggerimenti («E o clic: lancia la pallina · frecce mira» / «J slice · K piatto · Spazio kick · frecce mira»).
- **Il tasto decide il tipo, il momento decide la precisione**: durante il lancio, `J` = slice, `K` = piatto, `Spazio` (topspin) = kick (pallonetto e palla corta contano come kick). La pressione fa partire subito lo swing (`startServeSwing`); `q = 1 − |serveToss − swingStart| / window` (finestra 0,16 s, `precisionAt`). Lo swing colpisce a 0,13 s (`contactSweet`): la palla è dove è (in anticipo più alta, in ritardo più bassa).
- **Fisica dei tipi** (`SERVE.types`): piatto 19,5–25,5 m/s, poco spin (35 top, 12 lato); slice 18–24 m/s, lato 150 rad/s che piega verso il riquadro; kick 16–21,5 m/s, top 170 rad/s (rimbalzo più alto). Verificato: slice con portanza laterale verso il riquadro, kick che rimbalza 0,27 m più in alto di piatto/slice, piatto il più veloce.
- **Mira e delta di atterraggio**: le frecce spostano `aimX`/`aimY` (−1..1) e l'anello giallo dentro il riquadro di servizio diagonale (`serveAimTarget`: profondità 4,1 ± 1,6 m, lato 2,05 ± 1,6 m → 2,5–5,7 m e 0,45–3,65 m, tutti dentro il riquadro). Atterraggio = punto mirato + errore gaussiano `baseError + (1 − q) × errorX/Z` (base 0,10/0,08 m; a q=0: 1,7/1,35 m). Secondo servizio: errore × (1 − 0,35). Misurato su 40 semi: errore medio 0,13 m con q=1, 1,83 m con q=0,1 (1,26 m di secondo). Con q=0,05 mirato profondo e largo: 14 servizi su 20 fuori.
- **Lancio lasciato andare**: se non si preme entro `SERVE_T.drop` (1,56 s) la palla torna nella mano e ricomincia il rimbalzo: nessun fallo, come un lancio raccolto.
- **IA** (`stepServeAi`): rimbalza per `serveDelay` (facile 1,6 s, normale 1,3 s, difficile 1,1 s), poi lancia, oscilla e colpisce con la stessa fisica; qualità = abilità + gaussiana; tipo a rotazione piatto/slice/kick secondo `ballId`; mira nella fascia di prima.
- **Telefono e Posto 2**: il telefono non ha un tasto di lancio; lo swing del telefono in fase di servizio fa partire il lancio e lo swing al momento dolce, con `q = 0,75 + 0,25 × potenza` (niente riavvolgimento in questa fase, `main.ts`).
- **Feedback del colpo (F5)**: per ogni colpito umano (Posto 1, o Posto 2 in due giocatori) `shotFeedbackFor` in `src/ui/hud.ts` dà colore, opacità, vibrazione e sobbalzo camera: perfetto ciano 0,10 / 2 px / 0,22, buono verde 0,12 / 3 px / 0,40, debole ambra 0,15 / 5 px / 0,65, male (Presto/Tardi) rosa 0,18 / 7 px / 0,90. Schermo: velo `#shot-tint` che sfuma in 0,5 s e `#game.shake` (0,26 s); telecamera: `ShotShake` in `src/render/cameras.ts` (rotazione massima 0,3°, decade in ~0,22 s). Anche i servizi contano. La scritta «Vincente!» e i km/h in regia c'erano già.
- **Prove**: `tests/serve.test.ts` (12 test: tempi e fisica del lancio, tipi, mira, palla del rimbalzo/lancio, servizio umano completo con tasto E e J, lancio lasciato, precisione/secondo servizio, fisica slice/kick/piatto, IA, telefono, feedback, sobbalzo camera), `tests/mocapVolley.test.ts` (gomito della volée di rovescio: prima 20,2 cm in un passo all'avvio dello swing, ora 3,1–3,4 cm; niente salto di 28 cm al secondo smash), aggiornati i robot di `tests/match.test.ts`, `tests/shots.test.ts`, `tests/twoPlayers.test.ts`. `npm test` 347/347, `npm run build` pulito.
- **Prova nel browser** (Edge headless 1280×720, dev server, eventi tastiera veri): attesa con palla che rimbalza e anello giallo (`docs/screenshots/m5-verifica/servizio-1-attesa.png`), `E` → lancio con barra e suggerimenti (`servizio-2-tosso.png`), frecce → `aimX` 0,63 `aimY` 0,38 e cursore al 27,7% (`servizio-3-barra-mira.png`), `Spazio` a 1,071 s dal lancio → kick q=0,906 «Perfetto!», velo ciano 0,10 e vibrazione (`servizio-4-colpito-kick.png`, `servizio-5-volo.png`), lancio lasciato → ritorno al rimbalzo senza fallo. Smash e volée di rovescio in partita a 0,25× (vista spalla, replay automatico): smash vincente (`smash-025-*.png`), volée di rovescio vincente (`volee-rovescio-025-*.png`), passaggio di mano fluido senza salti di gomito; velo rosa con «Presto!» 7 px (`feedback-presto-rosa.png`), ciano con «Perfetto!» 2 px (`feedback-perfetto-ciano.png`), verde con «Buono» 3 px (`feedback-buono-verde.png`). Nessun errore in console.
- **Non verificato**: telefono vero (lo swing che serve senza tasto di lancio è coperto solo dal test), joystick, due telefoni veri, TV vera; il sobbalzo di camera non si vede in una foto ferma (coperto dal test di `ShotShake`).

## Impatto racchetta e modalità Reale (M6, 29/12)

- `src/sim/impact.ts`: `racketImpact` dà velocità e spin del colpo dalle corde (§5.4): `eA` 0,4 al centro → 0,22 al bordo, presa delle corde 0,5 (stessa legge del rimbalzo), spazzolata basso-alto, più errore di direzione e suono diverso fuori centro.
- `?modalita=reale` (o `real`/`1`): modalità Reale (§5.3) con servizio 187 km/h piatto, 167 slice, 146 kick, drive topspin ≈ 2700 giri/min. Senza parametro resta l'Arcade.
- `EL_MIN` −25° in `shot.ts`: anche i colpi molto veloci (servizio Reale, schiacciata) ora possono partire leggermente verso il basso e cadere nel campo.


## Correzioni M5: mano e palla, barra piccola, lancio con ↑ / levetta su (29/12)

- **Mano e palla**: `SERVE.toss.handFront` 0,36, `handSide` 0,16 (verso destra: la clip del servizio alza il braccio sinistro davanti e leggermente attraverso il corpo), `bounceApex` 0,93. Il driver `bounce`/`toss` non piega più il frame: chiede all'aimer (`aim.ts`, `aimHold`) di portare il palmo sinistro (`hand_L`) sul punto della palla (`hold`, `holdW`); a palla bassa la mano resta su e lascia cadere la palla; negli ultimi 8 cm del lancio `holdW` va a 0 e la mano si apre. `human.ts` `modelAim` converte anche `hold` e conserva `twoHandW`/`holdW`.
- **Barra**: pillola 269×10 px (1280×720) in basso, fascia continua rosa → ambra → verde → ciano → verde → ambra → rosa, ago bianco con bagliore e diamantino; suggerimento piccolo. Vedi `docs/screenshots/m5-verifica/correzione-barra.png`.
- **Lancio**: tastiera `↑` (o `W`, oltre a `E`/`Invio`); joystick levetta o croce direzionale in su (solo all'inizio del movimento), oltre a RB. Poi si colpisce con J/K/Spazio (o ✕/○/□/△).

## G3: joystick analogico e memoria del gesto (30/12)

- **Joystick**: levetta sinistra analogica per muoversi (mezza levetta = mezza velocità, zona morta 0,2 e curva leggera), levetta destra analogica per mirare (su = profondo), D-pad digitale che vince, grilletto destro RT = scatto (+15% in corsa manuale), RB o levetta su = lancio del servizio. Vibrazione breve (45 ms) all'impatto dei colpi del Posto 1, dove il browser la supporta. Nel menu la levetta naviga oltre 0,5; prima volta: premere un tasto del joystick perché il PC lo veda.
- **Memoria del gesto (telefono)**: un gesto fino a 400 ms prima del contatto ideale, o fino a 120 ms dopo, viene agganciato al momento ideale t*; il tempo che giudica e mira resta quello reale del gesto (prima = sinistra, dopo = destra). Anello storico a 400 ms, rewind memoria 300 ms; i gesti più vecchi seguono il percorso di prima.
- **Verifiche**: `tests/g3.test.ts` (9 test), `npm test` 400/400, build pulita; prova nel browser con pad finto e `window.swing` (levette, scatto, mira, vibrazione, gesto anticipato «Presto!» a sinistra, gesto in ritardo «Perfetto!»). Da provare a mano su pad, telefono e TV veri.

## G4 e G5: velocità, ritmo, precisione (30/12)

- **Velocità Arcade**: `base(colpo) × potenza × precisione × altezza + 0,12 × palla ricevuta` (`SPEED` in `config.ts`); basi 100 topspin, 112 piatto, 78 slice, 56 lob, 36 smorzata; potenza 0,85–1,12; precisione 0,75–1; altezza 0,9–1. Reale resta sul colpo di racchetta (`IMPACT.headSpeed` 17,5).
- **Ritmo**: `PACE` 0,75 Facile / 0,85 Normale / 1 Reale, applicato al tempo della simulazione in `main.ts` (anche alla memoria del gesto).
- **Qualità a 4 fattori**: tempo 0,40, posizione 0,35, equilibrio 0,15, altezza 0,10; palla difficile −8% × `p`. Palla veloce / topspin / alta / slice bassa / sul corpo alzano l'errore di mira `(1 + 0,3 × p)`; preparazione presto ×0,90 nell'errore, tocco ×1,10.
- **Verifiche**: `tests/g4.test.ts`, `tests/g5.test.ts`; `npm test` 408/408, build pulita. Da provare a mano.

## G6: allenamento guidato di 1 minuto (30/12)

- Voce «Allenamento guidato · 1 minuto» nel menu iniziale: partita solitaria Arcade Facile con pannello in alto (tempo, esercizio, obiettivo, Fatto n/target, consiglio). Tre esercizi da 20 s: 3 colpi Buono/Perfetto, 2 colpi Perfetto, 1 punto vinto; allo scadere «Allenamento: N/3 obiettivi» con Rigioca (ripete l'allenamento) e Cambia impostazioni.
- **Verifiche**: `tests/g6.test.ts`, `tests/menu.test.ts`; `npm test` 414/414, build pulita. Da provare a mano.

- **Revisione G6 (30/12)**: stato allenamento ridotto a tempo + 3 contatori, testo del pannello in `trainingPanel` (puro), view su 4 nodi, aggancio `main.ts` senza flag extra; `tests/g6.test.ts` 7 test (pannello e nodi HUD compresi), `npm test` 416/416.

## V0–V1: vento e vegetazione (30/12)

- **Vento** (`src/sim/wind.ts`, `WIND` in `config.ts`): giorni calmo (0–1 / raffica 2 m/s), brezza (2–4 / 6), forte (5–8 / 11); 4 sinusoidi di raffica non multiple (3,1 / 7,1 / 13,7 / 29,1 s), fronte viaggiante a 9 m/s, direzione ±30° in 90–180 s, media 45–90 s; piega 0,00207 m/(m/s)² (2 / 8 / 25 cm in cima a 6 m con 2 / 6 / 11 m/s). Stesso seme = stessi valori.
- **URL**: `?vento=calmo|brezza|forte` (default brezza), `?seedmeteo=123`; senza seed nuovo seme a ogni partita. Indoor fermo. Freccia di debug con l'overlay (G / `?debug=1`).
- **Vegetazione mossa** (`applyWind` in `src/render/windVegetation.ts` + `windShader.ts`, uniform in `windUniforms.ts`): pini, ulivi/alberi da giardino, sprig delle siepi (nucleo fermo), oleandri, ciuffi d'erba; ombre dei pini con `customDepthMaterial` col vento; flutter foglie spento su qualità bassa.
- **Bug ciuffi d'erba corretto**: il GLB ha mesh `mesh_0..3` sotto nodi `tuft-a..d`: la lista si sceglie dal nodo padre (prima nessun ciuffo veniva creato).
- **Verifiche**: `tests/wind.test.ts` (9 test), `npm test` 425/425, build pulita; prova browser headless su terra/erba/cemento/indoor e qualità bassa (uniform, mesh con vento, ombre, freccia, nessun errore shader). Da provare a occhio: raffica in video, ombre in movimento, ampiezza.

### Revisione V0–V1 (30/12)

- Semplificati shader e vento: tolto `uWindTravel` (9 m/s scritto nel GLSL), tolti `windSpeedAt` e i campi `day`/`travelSpeed` da `WindField`, URL solo `calmo|brezza|forte`, `windSeedFromParam`, cache key di `applyWind` più corta, seme e freccia di debug più semplici in `main.ts`. Profili restano 6 (tutti usati); ombre col vento solo sui pini che ombreggiano il campo.
- **Verifiche**: `npm test` 426/426, build pulita, prova browser headless (uniform reali: `uTime` 20,05 s relativo, media 6,85 + raffica 4,15 m/s, nessun errore shader/GL). Da provare a occhio: raffica, ombre in movimento, ampiezza e fluidità.

## V2: indumenti fase A (30/12)

- **Pesi** (`src/render/clothWeights.ts` puro): `aCloth` 0..1 + zona (orlo davanti/dietro, manica destra/sinistra, gamba destra/sinistra) calcolati al caricamento dalla texture base e dalle ossa; riferimento pelle dalle mani; testa, mani, piedi e scarpe a 0; orlo maglia 1, busto 0,35, maniche 0,7 (avambracci solo maniche lunghe), pantaloncini 1.
- **Molle** (`src/render/clothSprings.ts` puro): 6 molle smorzate (2,75–3,8 Hz maglia/maniche, 4,8–5 Hz pantaloncini, smorzamento 0,42–0,46) spinte da vento relativo, inerzia dell'accelerazione e rotazione busto; sottopassi e tetti; onda proporzionale alla velocità relativa. `CLOTH` in `src/config.ts`.
- **Shader** (`src/render/clothShader.ts`, `src/render/cloth.ts`): dopo `#include <skinning_vertex>`, molla × `aCloth` + onda, normale solo verso l'esterno, conversione metri → unità locali con `modelMatrix` (GLB quantizzati/scalati). `setupCloth` gira prima del gruppo scalato/ruotato (corretto il doppio trasformo di `getVertexPosition`). Fase A su tutte le qualità.
- **Debug e agganci**: `?debug=stoffa` colora i pesi su entrambi i giocatori e nel creatore per ogni modello scelto; vento (zero indoor) passato a entrambi i giocatori in partita e replay; reset molle su reset/ripristino.
- **Verifiche**: `tests/v2.test.ts` (12 test), `npm test` 438/438, `npm run build` pulito; prova browser headless: pesi corretti sui 6 modelli (giocatore 3732 vertici, avversaria 7201), debug colorato visibile in partita e nel creatore su tutti e 6, shader compilato senza errori su tutti i 6, corsa −2,1 cm / frenata +2,1 cm / vento +2,1 cm, fermo 0,0003 m. Da provare a occhio: movimento reale in corsa e frenata, nessun buco, resa da camera TV e fps su TV/telefono.
