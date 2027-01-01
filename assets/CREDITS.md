# Crediti degli asset di terze parti

Tutti gli asset elencati qui sono rilasciati con licenza **CC0 1.0** (pubblico dominio) tranne quelli marcati **CC BY**: per quelli la licenza richiede di citare autore e fonte (basta questa pagina). I modelli Mint sono generati con AI e pubblicati come CC0 da Mint. I crediti sono riportati anche per gli asset CC0, per trasparenza.

Tutti i modelli qui sotto sono stati ricompressi nella dieta S4 (24/12): meshopt + quantizzazione (gltfpack), texture WebP 512–1024 px, mesh decimate (i triangoli indicati nelle note sono quelli dei file originali; dopo la dieta i GLB in `public/models` pesano in tutto circa 10 MB). I file non più caricati dal gioco sono stati tolti dalle tabelle; le sezioni storiche più sotto ricordano ancora qualche file poi rimosso (`pieces/`, `net/`, `stands/`, `arena/`).

## Personaggi

| File nel progetto | Modello | Autore / fonte | Licenza | Modifiche fatte |
| --- | --- | --- | --- | --- |
| `public/models/player.glb` | Teenager (rigged) | Grab3D — https://grab3d.com/models/characters/teen-character/ | CC0 1.0 | Giocatore con maglietta, pantaloncini, calze e scarpe da ginnastica; mesh semplificata (300k → 50k triangoli), texture ridotte a 1024 px WebP, clip walk/run rimosse, scheletro (24 ossa, stessi nomi) guidato dal codice |
| `public/models/opponent.glb` | Female Athlete (rigged) | Grab3D — https://grab3d.com/models/characters/female-athlete/ | CC0 1.0 | Mesh semplificata (490k → 61k triangoli), texture ridotte a 1024 px WebP, clip walk/run rimosse, scheletro guidato dal codice |
| `public/models/characters/man-in-tshirt.glb` | Man in T-Shirt (rigged) | Grab3D — https://grab3d.com/models/characters/man-in-t-shirt/ | CC0 1.0 | F10, modello «Uomo in maglietta» del creatore: maglietta grigia, jeans blu, sneakers. 300k → 9k triangoli, texture 432 px WebP, meshopt + quantizzazione, animazioni walk/run rimosse, stesse 24 ossa del gioco (0,20 MB) |
| `public/models/characters/boxer.glb` | Boxer (rigged) | Grab3D — https://grab3d.com/models/characters/boxer/ | CC0 1.0 | F10, modello «Pugile» del creatore: pantaloncini rossi, fasce e scarpe rosse. 300k → 9k triangoli, texture 432 px WebP, meshopt + quantizzazione, animazioni rimosse, stesse 24 ossa (0,21 MB) |
| `public/models/characters/teen-girl.glb` | Teen Girl (rigged) | Grab3D — https://grab3d.com/models/characters/teen-girl/ | CC0 1.0 | F10, modello «Ragazza in felpa» del creatore: felpa verde salvia, pantaloni cargo grigi, sneakers, zaino. 300k → 9k triangoli, texture 432 px WebP, meshopt + quantizzazione, animazioni rimosse, stesse 24 ossa (0,25 MB) |
| `public/models/characters/woman-in-sweater.glb` | Woman in Sweater (rigged) | Grab3D — https://grab3d.com/models/characters/woman-in-sweater/ | CC0 1.0 | F10, modello «Donna in maglione» del creatore: maglione giallo senape a trecce, jeans blu, sneakers bianche, capelli ricci raccolti. 300k → 18k triangoli, texture 432 px WebP, meshopt + quantizzazione, animazioni rimosse, stesse 24 ossa (0,44 MB) |

### Valutati e non usati (F10, 24/12)

| Modello | Autore / fonte | Licenza | Perché non è in gioco |
| --- | --- | --- | --- |
| Universal Base Characters [Standard] (2 corpi FullBody Superhero uomo/donna + 8 acconciature, glTF/FBX, 128 MB) | Quaternius — https://quaternius.itch.io/universal-base-characters (pagina: https://quaternius.com/packs/universalbasecharacters.html) | CC0 1.0 | Scaricato il 24/12 e scartato: stile cartoon; nella versione Standard gratis ci sono solo 2 corpi in mutande, senza Regular/Teen e senza vestiti; scheletro stile Unreal (`root`, `pelvis`, `upperarm_l`, ...) diverso dalle 24 ossa del gioco; 14–15 mila triangoli per corpo più texture 1–4 MB l'una. Nessun file è stato copiato in `public/models` né nel progetto. |
| Mens Tennis Uniforms Set1 e Womens Tennis Uniforms Set1 (Paradoox Studio / paradoox-fashion, 16,5k e 19k poligoni, GLTF/FBX/BLEND, texture 4K) | CGTrader — https://www.cgtrader.com/free-3d-models/character/clothing/mens-tennis-uniforms-set1 e https://www.cgtrader.com/free-3d-models/character/clothing/womens-tennis-uniforms-set1 | **Royalty Free License (no AI)** — non open source | Valutati il 24/12 e non usati: licenza CGTrader Royalty Free (non CC0/CC BY, non si può ridistribuire il modello), download solo con account CGTrader (il sito blocca gli scaricatori automatici), e sono vestiti **statici senza scheletro**: per metterli su un personaggio servirebbe Blender per agganciarli alle 24 ossa e nascondere i vestiti già dipinti nel corpo Grab3D. Nessun file è stato scaricato né copiato nel progetto. |

## Mani articolate (A1, 24/12)

| File nel progetto | Modello | Autore / fonte | Licenza | Modifiche fatte |
| --- | --- | --- | --- | --- |
| `public/models/characters/hands.glb` | Female Hand Pair Rigged (All-Quad PBR) | Rogue Developer — https://sketchfab.com/3d-models/female-hand-pair-rigged-all-quad-pbr-38194bb6ddf842d58c9f3d3894ca5fc3 | **CC BY 4.0** — "Female Hand Pair Rigged (All-Quad PBR)" by Rogue Developer | Coppia di mani (destra e sinistra) con scheletro delle dita delle mani, 89 KB, ricavata con `tools/hands/build_hands.py`: normalizzata (mano lunga 0,19 m dal polso alla punta del medio), posa di presa cotta nelle ossa delle dita (A1: attorno a un manico tondo di 3,5 cm; A2: ricalcolata attorno al manico a 8 facce della racchetta, apotema 1,62 cm, destra risolta e sinistra specchiata), texture WebP ridotte. Il file GLB non è cambiato in A2 (solo le rotazioni delle ossa in `src/render/grip.ts`). In gioco le mani si agganciano agli ossi `RightHand`/`LeftHand` dei 6 personaggi (`src/render/hands.ts`) e stringono il manico della racchetta GLB; i vecchi poligoni delle mani dei personaggi non vengono disegnati. |

## Palline da tennis

| File nel progetto | Modello | Autore / fonte | Licenza | Modifiche fatte |
| --- | --- | --- | --- | --- |
| `public/models/balls/ball-grab3d.glb` | Tennis Ball | Grab3D — https://grab3d.com/models/sports/tennis-ball | CC0 1.0 | Texture 1024 WebP; in gioco viene ricentrata e scalata a 0,12 m. `?palla=grab3d` |
| `public/models/balls/ball-mint67.glb` | Tennis ball 67 mm | Mint — https://mint.gg/examples/free-model-options/tennis-ball-67mm.glb | CC0 1.0 | Texture 1024 WebP; ricentrata e scalata a runtime. Attivabile con `?palla=mint67` |
| `public/models/balls/ball-3dassets.glb` | Tennis Ball (low poly) | 3dassets.dev — https://3dassets.dev/assets/tennis-club-and-courts-tennis-ball-0f02a733 | CC0 1.0 | Nessuna. Attivabile con `?palla=3dassets` |

## Racchette

Tutte le racchette giocabili sono state normalizzate fuori dal gioco (impugnatura a y = 0, lunghezza 0,685 m, piatto corde lungo Z) e ricompresse in WebP 1024; in gioco l'impugnatura sta nel palmo della mano articolata (socket `gripSocketR/L`, tappa A1) e il centro della testa cade sul punto di contatto del colpo. Dalla tappa A1 il gioco usa solo racchette GLB reali: non c'è più una racchetta disegnata dal codice.

| File nel progetto | Modello | Autore / fonte | Licenza | Note |
| --- | --- | --- | --- | --- |
| `public/models/rackets/racket-grab3d.glb` | Tennis Racket (azzurra, corde gialle) | Grab3D — https://grab3d.com/models/sports/tennis-racket | CC0 1.0 | 12.888 triangoli. `?racchetta=grab3d` |
| `public/models/rackets/racket-mint.glb` | Tennis Racket (nera/rossa) | Mint — https://mint.gg/free-3d-models/tennis-racket | CC0 1.0 | 19.956 triangoli. `?racchetta=mint` |
| `public/models/rackets/racket-mint-cartoon.glb` | Cartoon Tennis Racket | Mint — https://mint.gg/free-3d-models/cartoon-tennis-racket | CC0 1.0 | 19.260 triangoli. `?racchetta=mint-cartoon`, `?avversaria=mint-cartoon` |
| `public/models/rackets/racket-vinish.glb` | Tennis Racket (nera/lime) | vinish.dev — https://vinish.dev/free-3d-models/tennis-and-racket-sports | **CC BY 4.0** — "Tennis Racket" by vinish.dev | 2.594 triangoli. `?racchetta=vinish` |
| `public/models/rackets/racket-3dassets.glb` | Tennis Racket (low poly) | 3dassets.dev — https://3dassets.dev/assets/tennis-club-and-courts-tennis-racket-ba639ca5 | CC0 1.0 | 520 triangoli. Ruotata di 180° e riposizionata (era con la testa in basso e spostata). `?racchetta=3dassets` |
| `public/models/rackets/racket-polypizza.glb` | Tennis racket (arancione) | Poly by Google, via Poly Pizza — https://poly.pizza/m/72XCHXgHlg7 | **CC BY 3.0** — "Tennis racket" by Poly by Google | 3.136 triangoli. `?racchetta=polypizza` |

Altre racchette CC BY 4.0 di qualità disponibili su Sketchfab (richiedono un account Sketchfab per il download, non incluse): "Tennis Racket" di olifta.animator (74,9k triangoli), "Tennis Racket" di rhcreations (4,6k), "Tennis racket" di noxygrimm (18,5k), "Tennis Racket & Ball" di gozdemrl (8,7k). Vedi `docs/STADI-E-REPLAY.md`.

## Rete

| File nel progetto | Modello | Autore / fonte | Licenza | Modifiche fatte |
| --- | --- | --- | --- | --- |
| — (nessun file: rete costruita in codice) | Rete da tennis procedurale | Nostra geometria e nostre texture — `src/render/netMesh.ts`, `src/render/netTex.ts`, `src/render/net.ts` | Nostra opera (nessun asset esterno) | **In gioco dal 27/12 notte fonda** (sostituisce `tennis-net.glb`, rimosso). Maglia quadrata di 5,7 cm di cordini neri tondi (4 facce) con nodo a diamante su ogni incrocio e celle leggermente irregolari (69.904 triangoli); nastro bianco da 5,5 cm con profilo arrotondato, texture di tessuto con due file di cuciture (2.304 triangoli); fascia centrale nera con manicotto sul nastro; pali rotondi in legno (venatura procedurale, cima arrotondata) su piedino d'acciaio (piastra + collarino); da 8 a 14 m un velo di tela a maglia (texture 5×5 quadretti con nodi) sostituisce le corde sottili. Tutto generato da noi: nessuna licenza di terzi. |
| ~~`public/models/net/tennis-net.glb`~~ (rimosso) | Tennis Court | Grab3D — https://grab3d.com/models/sports/tennis-court | CC0 1.0 | **Non più nel progetto dal 27/12 notte fonda**: la maglia di corde nere ritagliata dal campo Grab3D (12.576 triangoli, 48 KB, prima predefinita) è stata sostituita dalla rete costruita in codice qui sopra. Resta citata come riferimento storico; il file è stato cancellato da `public/models/net/`. |

Campi Sketchfab valutati per la rete il 27/12 su indicazione del proprietario (tutti CC BY 4.0, scaricati con l'API Sketchfab solo per confronto: **nessun file nel gioco**; anteprime in `docs/screenshots/realismo/rete-reale/candidati-sketchfab/`):

| Modello | Autore | URL | Perché scartato |
| --- | --- | --- | --- |
| Tennis court | local.yany | https://sketchfab.com/3d-models/tennis-court-f1c54efcb46f4fb39609f24a8113d2bf | Campo completo da 492.764 triangoli (GLB 23,5 MB); la rete sono cartoncini con texture alfa (Net_01_4096, Net_02_2048): di profilo spariscono, niente spessore né maglia da deformare. |
| Red clay tennis court | giovax1 | https://sketchfab.com/3d-models/red-clay-tennis-court-c629d27c111d477f95a56cc41b93c477 | Campo stilizzato da 77.706 triangoli; rete fuori misura (24,4 × 2,2 m), pannelli neri pieni con nastro bianco, maglia non riprodotta. |
| Tennis-court-cement | giovax1 | https://sketchfab.com/3d-models/tennis-court-cement-9f9191f458324df2a357e608a0019547 | Stessa rete stilizzata del campo in terra (77.712 triangoli). |

Reti da tennis 3D cercate in tutto il web il 27/12 (Sketchfab, vinish.dev, mint.gg, getcarve.app, 3dassets.dev, GitHub 3DFreeland, CGTrader, Free3D, TurboSquid, Blend Swap, 3D Warehouse, Poly Haven, OpenGameArt, Printables/Cults3D). Scaricate e guardate solo per confronto: **nessun file nel gioco**; anteprime con la stessa luce in `docs/screenshots/realismo/reti-confronte/` (galleria `index.html`):

| Modello | Autore / fonte | URL | Licenza | Com'è fatta / esito |
| --- | --- | --- | --- | --- |
| Outdoor Tennis Court Half-Module with Net, Umpire Chair & Fence (parte rete) | 최건주 (3DFreeland) — GitHub rjswnto789-sketch/3dfreeland-assets | https://github.com/rjswnto789-sketch/3dfreeland-assets/releases/tag/arch-22-tennis-court-net-umpire-chair | CC BY 4.0 | Vera maglia 3D (129 corde verticali + 9 orizzontali, ~2.400 triangoli dentro un modulo da 21.620, GLB 6,6 MB): quadretti 9 cm, corde ~2 cm, più grossolana di Grab3D. Non usata. |
| Tennis Court Net | vinish.dev | https://vinish.dev/free-3d-models/tennis-and-racket-sports | CC BY 4.0 | 1.364 triangoli, 12,92 m: la rete è un telo piatto con disegno ritagliato (alpha MASK, PNG 453 byte), sfarfalla. Non usata. |
| Tennis Net And Posts (Tennis Club and Courts) | 3dassets.dev | https://3dassets.dev/assets/tennis-club-and-courts-tennis-net-and-posts-9d48dd1c | CC0 1.0 | 2.784 triangoli, 13,1 m: geometria 3D vera ma a barre, quadretti ~35 cm, nessuna texture; il sito dichiara uso di AI (Claude Opus 5). Non usata. |
| Tennis Net (Athletics) | Carve — getcarve.app | https://www.getcarve.app/assets/athletics-tennis-net | CC0 1.0 | 988 triangoli, 12,88 m: low-poly, nastri, quadretti ~20 cm, colore per vertice. Non usata. |
| Tennis Net | Mint — mint.gg | https://mint.gg/free-3d-models/tennis-net | CC0 1.0 | 19.452 triangoli, 3 texture 1024: bella rete con pali verdi e nastro, ma 1,91 × 0,58 m (misura mini-tennis/badminton), non da campo intero. Non usata. |
| Tennis net | aledisalva — Sketchfab | https://sketchfab.com/3d-models/tennis-net-db238b82aba345cba2c819d2eb25bdfd | CC BY 4.0 | 280.658 triangoli, fatta con AI (Meshy), download disattivato: non scaricabile. |
| Tennis Net (a pagamento) | CGTrader, Free3D, TurboSquid | https://www.cgtrader.com/3d-models/sports/equipment/tennis-net · https://free3d.com/3d-model/tennis-net-6377.html · https://www.turbosquid.com/3d-models/tennis-net-1474532 | licenze commerciali a pagamento (10–39 $) | Non scaricati: il progetto usa solo asset aperti. |
| Tennis net | 3D Warehouse (SketchUp) | https://3dwarehouse.sketchup.com/model/fbe320d5-5c6e-424e-abb2-2c0eeab4c840/Tennis-net | licenza SketchUp (non CC) | Non usata: licenza fuori dalle regole del progetto. |

Su Poly Haven, OpenGameArt e Blend Swap non c'è nessuna rete da tennis; su Printables e Cults3D solo accessori da stampa 3D (ganci, reti per tavolo) o modellini per bambole. Su Sketchfab l'unica rete con nome dedicato è quella di aledisalva; le altre sono campi interi.

## Sedia arbitro

| File nel progetto | Modello | Autore / fonte | Licenza | Modifiche fatte |
| --- | --- | --- | --- | --- |
| `public/models/umpire-chair/chair-mint.glb` | Tennis Umpire Chair | Mint — https://mint.gg/free-3d-models/tennis-umpire-chair | CC0 1.0 | Texture 1024 WebP, scalata a 2,35 m, messa a lato del palo rete. **In gioco** come sedia dell'Arena antica (tinta calda), del Club del giardino (verde naturale) e del Palazzetto (tinta grafite); `?sedia=mint` la forza in ogni stadio |

## Kit di partenza per stadi e pubblico (non ancora in gioco)

| File nel progetto | Modello | Autore / fonte | Licenza | Note |
| --- | --- | --- | --- | --- |
| `public/models/stadium/scoreboard-3dassets.glb` | Court Scoreboard | 3dassets.dev — https://3dassets.dev/assets/tennis-club-and-courts-court-scoreboard-b636b534 | CC0 1.0 | 156 triangoli. **In gioco**: tabellone segnapunti alto 3 m, su un palo dietro la tribuna di fondo (outdoor) o sulla parete di fondo della sala (indoor), rivolto verso il campo |
| `public/models/stadium/stand-vinish-stadium-floodlight-tower.glb` | Stadium Floodlight Tower | vinish.dev — https://vinish.dev/free-3d-models/stadiums-and-arenas | **CC BY 4.0** — "Stadium Floodlight Tower" by vinish.dev | 7.329 triangoli, 45,8 m. **In gioco**: 4 torri faro alte 27 m agli angoli dello stadio, lampade rivolte al campo, disegnate a istanza (solo outdoor; in indoor la sala ha le strisce di luce sul soffitto) |

## Sketchfab (scaricati con il token dell'utente, tutti CC BY 4.0)

La licenza "CC Attribution" di Sketchfab corrisponde a **CC BY 4.0**: si possono usare e modificare citando autore e fonte (basta questa pagina). Tutti i file sono stati ricompressi (texture WebP 1024, mesh semplificate dove indicato); le racchette e la sedia sono state normalizzate (impugnatura/piedi a terra, misure reali). Dopo il controllo visivo in anteprima, tre racchette Sketchfab (olifta, zoinks, bull) sono state ruotate di 180° perché la testa era in basso e l'impugnatura in alto.

### Palline
| File nel progetto | Modello | Autore / fonte | Licenza | Modifiche |
| --- | --- | --- | --- | --- |
| `public/models/balls/ball-sf-arman.glb` | Tennis Ball | Arman.Abgaryan — https://sketchfab.com/3d-models/8f1cbc19dc414ad89097eabe063ada88 | CC BY 4.0 | **Predefinita dal 27/12 (pomeriggio)** (`?palla=sf-arman`). Ricostruita dal sorgente (1.277.630 triangoli: sfera base 10.240 + 153 ciuffi di pelo 8.330): sfera base intera con la sua texture (1024 WebP), pelo unito, saldato e semplificato con `MeshoptSimplifier` a 42.000 triangoli (errore 0,0026), normali radiali; `gltfpack -cc -kn`. **27/12 notte fonda**: texture modificata da noi (feltro verso il giallo ottico, nucleo della cucitura bianca allargato a 252,252,247; WebP 1024, 203 KB, immagine messa in coda al BIN senza toccare la geometria meshopt) → 887 KB; in gioco il feltro usa un materiale non illuminato e il pelo uno shader dedicato (colori scelti per il tone mapping ACES; il colore del pelo del modello non è più usato). Download: API Sketchfab |
| `public/models/balls/ball-sf-artel.glb` | Tennis Ball 🎾 | ARTEL_3D_STUDIO — https://sketchfab.com/3d-models/tennis-ball-889e6d3764b34f808cd3b9ba03b536a3 | CC BY 4.0 | In gioco dal 27/12, alternativa `?palla=sf-artel` (predefinita fino al pomeriggio, poi sostituita dalla Arman). Da 500.000 a 49.962 triangoli (gltfpack, conserva cucitura e rilievo del feltro), materiale convertito da SpecularGlossiness a baseColor + normal map, 3 texture 1024 ridotte a 2 WebP (diffuse e normal), colore del feltro schiarito verso il giallo-verde ottico (canali R×1,12 G×1,07 B×0,80), 497 KB. In gioco viene ricentrata e scalata a 6,7 cm; ruota secondo lo spin della simulazione. Download: API Sketchfab |
| ~~`public/models/balls/ball-sf-cecile.glb`~~ | tennisball | Cécile Amstad — https://sketchfab.com/3d-models/83915826ee2d4fb79a6a28ee8ea4d0dc | CC BY 4.0 | **Tolta il 27/12**: il file non si caricava più (buffer meshopt rovinato dalla ricompressione WebP del 24/12) e il gioco ripiegava sulla pallina disegnata in codice; sostituita da `ball-sf-artel.glb` |
| `public/models/balls/ball-sf-tentrox.glb` | Tennis Ball | Tentrox — https://sketchfab.com/3d-models/edc344dcc65440ea97b5eae84f1957a4 | CC BY 4.0 | 1.520 triangoli, texture WebP. `?palla=sf-tentrox` |
| `public/models/balls/ball-sf-simple.glb` | Simple Tennis Ball | photogrammetryblender3D — https://sketchfab.com/3d-models/1d1deedefdfe47e9835f0703957e576e | CC BY 4.0 | 1.600 triangoli. `?palla=sf-simple` |

**Materiali in gioco (28/12 notte)**: per tutte le palline selezionabili `src/render/ball.ts` sostituisce i materiali originali con materiali non illuminati e ricalibra il colore sulla texture (o sui colori piatti del modello) per portare il feltro al giallo ottico di riferimento; i file GLB non sono stati modificati. Dettagli in `docs/REALISMO-TAPPE.md`.

### Racchette
| File nel progetto | Modello | Autore / fonte | Licenza | Triangoli / ID |
| --- | --- | --- | --- | --- |
| `public/models/rackets/racket-sf-olifta.glb` | Tennis Racket | olifta.animator — https://sketchfab.com/3d-models/edeedfedaabe4ef0b978ec4b319b4fca | CC BY 4.0 | 74.936 → 38.518. Ruotata di 180° (testa in basso). `?racchetta=sf-olifta` |
| `public/models/rackets/racket-sf-yanez.glb` | Tennis Racket | Yanez Designs — https://sketchfab.com/3d-models/c314dcce06ba488ca624957f579b8196 | CC BY 4.0 | 16.294. **In gioco**: racchetta del giocatore e dell'anteprima del creatore (`?racchetta=sf-yanez`); il telaio (materiale `02_-_Default`) viene ricolorato col colore scelto nel creatore. Anche telaio ricolorabile per `racket-vinish.glb` (`Frame_Lime`), `racket-sf-turtlemode.glb` (`MainPlasticMat`), `racket-sf-olifta.glb` (`material`) |
| `public/models/rackets/racket-sf-zoinks.glb` | Tennis Racket | Zoinks360 — https://sketchfab.com/3d-models/0825c82b87644a16a4852a40528b8c01 | CC BY 4.0 | 7.305. Ruotata di 180° (testa in basso). `?racchetta=sf-zoinks` |
| `public/models/rackets/racket-sf-rhcreations.glb` | Tennis Racket | rhcreations — https://sketchfab.com/3d-models/2204bf0424494174be995416891dcd13 | CC BY 4.0 | 2.881. **Predefinita dell'avversaria** (`?racchetta=sf-rhcreations`, `?avversaria=sf-rhcreations`) |
| `public/models/rackets/racket-sf-jakob.glb` | Tennis Racquet | Jakob Henerey — https://sketchfab.com/3d-models/8145070b505c4d16aff1c46b026c3cd3 | CC BY 4.0 | 3.559. `?racchetta=sf-jakob` |
| `public/models/rackets/racket-sf-turtlemode.glb` | Tennis racket | turtlemode — https://sketchfab.com/3d-models/a79f01ba56774f61bbe5a3196e2d7cf4 | CC BY 4.0 | 1.932. `?racchetta=sf-turtlemode` |
| `public/models/rackets/racket-sf-bull.glb` | Racket | Bull — https://sketchfab.com/3d-models/7523bb40c8f04b8a978323e4f1277f39 | CC BY 4.0 | 1.108. Ruotata di 180° (testa in basso); testa molto grande (41 cm), aspetto da pala. `?racchetta=sf-bull` |

### Sedia arbitro
| File nel progetto | Modello | Autore / fonte | Licenza | Modifiche |
| --- | --- | --- | --- | --- |
| `public/models/umpire-chair/chair-sf.glb` | umpire chair | Batrish — https://sketchfab.com/3d-models/e5b3666377ad45f4b45bf18ec2874e76 | CC BY 4.0 | 536 triangoli, texture WebP; normalizzata a 2,48 m con i piedi a terra. **In gioco** come sedia del Grande catino (blu, con il piccolo tetto parasole); `?sedia=sketchfab` la forza in ogni stadio |

### Kit stadi, campi e pubblico
| File nel progetto | Modello | Autore / fonte | Licenza | Note |
| --- | --- | --- | --- | --- |
| ~~`spectator-sf-girl.glb`~~ | Spectator Girl Free | Ilya.Anchouz.Danilov — https://sketchfab.com/3d-models/6882f8b3a9f74180bbb3575c0949898e | CC BY 4.0 | **Rimossa** (22/12): sostituita da persone realistiche, vedi sotto |
| `public/models/people/sophia.glb` | Sophia Animated 003 - Animated 3D Woman | Renderpeople — https://sketchfab.com/3d-models/dc448c3be0e74f96a55fb475a13433cf | CC BY 4.0 | 16.475 → 14.485 triangoli, texture 1024 WebP, 1 animazione (idle). **In gioco**: 12 spettatrici realistiche animate sulle tribune, alte 1,66 m |
| `public/models/people/nathan.glb` | Nathan Animated 003 - Walking 3D Man | Renderpeople — https://sketchfab.com/3d-models/143a2b1ea5eb4385ae90a73657aca3bc | CC BY 4.0 | 21.506 → 19.458 triangoli, texture 1024 WebP. **In gioco**: 8 spettatori realistici, ognuno congelato in un punto diverso del ciclo di cammino (pose diverse), alti 1,78 m |
| ~~`public/models/people/crowd.glb`~~ | Low Detail Animated Crowd | Shahriar Shahrabi — https://sketchfab.com/3d-models/4fe76fdec12d456f9b0db06b45cc53d6 | CC BY 4.0 | **Rimossa** (22/12, terzo blocco): il pubblico è fatto solo di persone realistiche, vedi sotto |
| `public/models/crowd/atlas.webp` | Atlante foto del pubblico (fatto da noi; 23/12 prima versione, 26/12 seconda, **28/12 terza: 14 scansioni, 90 celle**) | ricavato dalle scansioni già elencate: restore50 (`people/seated`, `windowpane`, `phone`, `leather` sedute; `cane`, `burgundy`, `denim`, `casual`, `stride`, `groom` in piedi) — https://sketchfab.com/restore50 — e Renderpeople (`dennis`, `nathan`, `sophia`, `fabienne`) — vedi le righe sopra | CC BY 4.0 | 1920×2160, 90 celle 192×240: 4 persone sedute × 5 angoli (0–19); 10 persone a busto × 3–4 angoli (20–52: cane, burgundy, denim, casual, stride, groom, dennis, nathan, sophia, fabienne); pose di nathan e sophia con mani sulla testa, braccia alzate e battimani (53–62); 6 celle vuote (63–69); 10 tipi in piedi × 2 angoli per la standing ovation (70–89). Sfondo trasparente, WebP 250 KB (prima 1920×1200, 50 celle, 143 KB). Rigenerato da `tools/crowd-atlas.mjs` + `tools/crowd-atlas.html` (three.js in Edge headless, ffmpeg libwebp). **In gioco**: cartoncini del pubblico (`src/render/crowd.ts`, una chiamata di disegno, celle base 0–52 e celle delle reazioni scelte nel vertex shader). Le scansioni restore50 per l'atlante sono i GLB a 12.000 triangoli di prima della dieta (vedi la nota in fondo alla sezione restore50) |
| ~~`public/models/stadium/canopy-sf.glb`~~ | TC-GA1S Gull-Wing Arched Tennis Court Canopy | Jutent Tensile Structure — https://sketchfab.com/3d-models/b866d88af91a4b5eb0b01f4db6abfde9 | CC BY 4.0 | 42.139 triangoli. **Rimosso** (22/12, terzo blocco): dietro gli spalti non ci sono più altri campi né spazi inutili |
| ~~`public/models/stadium/umpire-figure-sf.glb`~~ | Umpire | kurtkz — https://sketchfab.com/3d-models/6d4a3a0e3f78452dab0cffbff3bc69d9 | CC BY 4.0 | 2.498 triangoli. **Rimosso** (28/12, Tappa 3): l'omino low-poly in piedi accanto alla sedia è sostituito dall'arbitro seduto vero (`people/seated.glb`); il file è stato cancellato da `public/models/stadium/` |

### Persone e terreno naturale (22/12)
| File nel progetto | Modello | Autore / fonte | Licenza | Modifiche |
| --- | --- | --- | --- | --- |
| `public/models/people/sophia.glb` | Sophia Animated 003 - Animated 3D Woman | Renderpeople — https://sketchfab.com/3d-models/dc448c3be0e74f96a55fb475a13433cf | CC BY 4.0 | Scansione reale animata: 14.485 triangoli, texture 1024 WebP. Vedi sopra, sezione persone |
| `public/models/people/nathan.glb` | Nathan Animated 003 - Walking 3D Man | Renderpeople — https://sketchfab.com/3d-models/143a2b1ea5eb4385ae90a73657aca3bc | CC BY 4.0 | 19.458 triangoli, texture 1024 WebP. Vedi sopra |
| ~~`public/models/nature/grass-pack.glb`~~ | Grass pack (lowpoly, game-ready) | LOLIPOP (@lolipop_1707) — https://sketchfab.com/3d-models/422f42f618d342c6958b02613dc57403 | CC BY 4.0 | **Rimosso** (22/12, quinto blocco): l'erba piatta con ciuffi solo ai lati non bastava; sostituito dal terreno fotografico Poly Haven, vedi sotto |
| ~~`public/models/nature/grass-tuft.glb`~~ | Tuft of grass from Poly by Google | IronEqual (Poly by Google) — https://sketchfab.com/3d-models/5c0ea9bd09d244fbb1b58fc6d47e81a7 | CC BY 4.0 | **Rimosso** (22/12, quinto blocco): sostituito dai ciuffi fotografici `grass-tufts.glb`, vedi sotto |
| ~~`public/models/nature/clay-soil.glb`~~ | Moist clayey soil full of straw | Tijerín Art Studio — https://sketchfab.com/3d-models/9dd25876ea8e4f7b9ca5863ebd75092a | CC BY 4.0 | **Rimosso** (22/12, quinto blocco): i dischi di terra sembravano buchi nel campo; sostituito dal terreno fotografico Poly Haven, vedi sotto |

### Terreno fotografato Poly Haven (22/12, quinto blocco)

Tutti **CC0 1.0** (pubblico dominio), da https://polyhaven.com — gli unici asset nativi GLB con photoscans PBR del terreno. Scaricati con l'API pubblica di Poly Haven, ricostruiti come piani 2 × 2 m con sole texture (nessuna mesh inutile) e ricompressi in WebP: base color 2048 px, normal 1024 px, arm (occlusione/rugosità/metallo) 1024 px.

| File nel progetto | Modello | Autore / fonte | Licenza | Modifiche / uso |
| --- | --- | --- | --- | --- |
| `public/models/nature/ground-clay.glb` | Manto di terra battuta mescolato (revisione 26/12; prima solo Red Sand, alle origini Red Dirt Mud 01 di Rob Tuytel): Red Sand + Red Mud Stones + Red Clay Soil | Red Sand: Rohit Seervi — https://polyhaven.com/a/red_sand · Red Mud Stones: Rob Tuytel — https://polyhaven.com/a/red_mud_stones · Red Clay Soil: Meshy, generata con IA e rilasciata CC0 con licenza nel pacchetto — https://www.meshy.ai/textures/ground/red-clay-soil | CC0 1.0 (tutte e tre) | Manto 2048 px mescolato da `tools/build_clay.py` (in luce lineare: luminanza Red Sand 0,22, Red Mud Stones 0,66 con sassi e crepe limitati a ±28%, Red Clay Soil 0,50 con zolle limitate a ±22%; colore medio arancio-rosso 200, 88, 44 sRGB; normali e ARM da Red Mud Stones), impacchettato in un piano 2 × 2 m da `tools/build_ground.py` e compresso con `gltfpack -cc` (1,42 MB: colore 2048 WebP, normali e ARM 1024). **In gioco (solo terra)**: ripetuto ogni 2,6 m (`repeat` riportato a 1: il `KHR_texture_transform` ×16 di gltfpack faceva ripetere la foto ogni 15 cm), più una seconda lettura della stessa foto 4,3 volte più larga per le macchie morbide di secco/umido (`clayPatches` in `src/render/nature.ts`); l'overlay trasparente ha solo le righe consumate, nessuna striscia dipinta: i segni vengono da rimbalzi e scivolate (`effects.ts`), più 200 zolle 3D piccole color terra |
| `public/models/nature/ground-lawn.glb` | Leafy Grass | Charlotte Baglioni — https://polyhaven.com/a/leafy_grass | CC0 1.0 | Prato vero fotografato con trifoglio e fili secchi (scan 2 m). **In gioco (solo erba)**: piano 2 × 2 m ripetuto ogni 2 m su campo (verde tagliato) e prato esterno (verde scuro), con mappe normal e rugosità; sopra, overlay con strisce di taglio, zone consumate alle basi e righe bianche |
| `public/models/nature/fir-tree-a.glb`, `fir-tree-b.glb`, `fir-tree-c.glb` | Abeti del Circolo dei Pini (Tappa 6, 29/12; prima c'erano i pini EZ-Tree, rimossi): **Fir Tree 01**, tre alberi a/b/c nello stesso pacchetto | Rob Tuytel, Rico Cilliers — Poly Haven | https://polyhaven.com/a/fir_tree_01 | **CC0 1.0** (pubblico dominio) | Foto-scan Poly Haven, pacchetto glTF 1k (6.982.937 triangoli in tre alberi, 478 MB): separati in tre file con `.freebuff/split_fir.py`, semplificati con `gltfpack -si 0.038 / 0.038 / 0.022 -cc -kn -se 1` (156.768 / 86.401 / 88.779 triangoli), texture 1024 px convertite in WebP con `tools/glb-webp.py` (2,75 / 2,22 / 2,33 MB). 29/12 sera (budget alzato, richiesta del proprietario): prima erano 0,025/0,025/0,012 (102k / 57k / 48k); in `pines.ts` le foglie sono anche allargate del 16% in orizzontale (`LEAF_WIDEN`). **In gioco (solo terra)**: 23 alberi in `src/render/pines.ts`, `InstancedMesh` per legno e foglie (materiale `twig`), ombre vere sulla terra. 29/12 notte (Tappa 8): copie leggere `fir-tree-a-lo.glb`, `fir-tree-b-lo.glb`, `fir-tree-c-lo.glb` (102.454 / 56.565 / 47.644 triangoli, 2,41 / 2,03 / 2,03 MB, `gltfpack -si 0.025 / 0.025 / 0.012` + WebP 1024) usate a qualità bassa e media; le chiome piene solo ad alta e ultra (`src/render/treeQuality.ts`). |
| `public/models/nature/grass-tufts.glb` | Grass Medium 01 (solo le texture) | Rob Tuytel (fotografia), Rico Cilliers (modello) — https://polyhaven.com/a/grass_medium_01 | CC0 1.0 | Atlante 1024 RGBA 2 × 2 ritagliato dall'atlante del ciuffo (4 ciuffi: 3 corti + 1 di fili lunghi), RGB riempito sotto il trasparente e schiarito per non annerire con i mipmap. **In gioco (solo erba)**: 4 mesh a croce (4 piani × 2 facce, 16 triangoli, normali verso l'alto), circa 15.000 istanze via `InstancedMesh`: ~8.300 ciuffi corti sul campo (diradati nelle zone consumate) + 1.600 lungo le righe, 4.200 sul bordo, 800 fili lunghi sul prato esterno |

### Tennis Arena (22/12, secondo blocco)

### Tribune e spalti (22/12, terzo blocco)

Tutti i modelli sono usati in modo diverso in ogni venue: vedi `docs/ASSETS.md`. Il fronte di ogni tribuna (il lato basso con i sedili) viene trovato da una mappa di altezza del modello (`detectFacing` in `src/render/stands.ts`): la rotazione è `yaw − atan2(fx, fz)` e lunghezza/profondità sono misurate perpendicolarmente e lungo il fronte, così ogni tribuna guarda il campo. I modelli iyaroslavm, lifty e Fridqeir vengono ricolorati in codice clonando i materiali: seggiolini (`PlasticRAL3018`) e telaio (`MetalPaint…`, senza la texture RAL originale) ricevono il colore della venue.

### Persone realistiche (22/12, terzo blocco)
| File nel progetto | Modello | Autore / fonte | Licenza | Modifiche |
| --- | --- | --- | --- | --- |
| ~~`public/models/people/mei.glb`~~ | Mei Posed 001 - Female Walking Business Model | Renderpeople — https://sketchfab.com/3d-models/07f308b81bc045c8917104a72ce2ffe4 | CC BY 4.0 | **Rimossa** (22/12, quarto blocco): materiale unlit che in gioco rendeva il corpo quasi bianco; sostituita dalle scansioni restore50 |
| `public/models/people/dennis.glb` | Dennis Posed 004 - Male Standing Business Model | Renderpeople — https://sketchfab.com/3d-models/e211ffd52a96416e89c0cc415a388d61 | CC BY 4.0 | 99.964 → 12.000 → **7.218 triangoli, 90 KB** (28/12, Tappa 3: sorgente pre-dieta, texture PNG 378 KB ricompressa in WebP 80 da 43 KB, `gltfpack -cc -kn -si 0.6 -slb`). Uomo in abito scuro con cravatta. **In gioco**: giudice di linea in tutte e quattro le venue (`officials.ts`) e fino a 3 spettatori per venue |
| `public/models/people/fabienne.glb` | Fabienne & Percy 001 - Mother and Child | Renderpeople — https://sketchfab.com/3d-models/8c9bfd4fb8a444b3a42a4fc31935a2fb | CC BY 4.0 | 199.850 → ~39.000 triangoli, texture 1024 WebP. **In gioco**: 2 mamme con bimbo in braccio per venue |
| ~~`public/models/people/elderly.glb`~~ | An Elderly Man | BELAZ — https://sketchfab.com/3d-models/60cca77799e249e39ef53e3112baa4a7 | CC BY 4.0 | **Rimosso** (22/12, quarto blocco): materiali senza texture (erano in `KHR_materials_pbrSpecularGlossiness`, non esportato) → in gioco appariva bianco; sostituito dalle scansioni restore50 |

#### Scansioni restore50 dalla collezione Body Scans di bonku (22/12, quarto blocco)

Collezione: https://sketchfab.com/bonku/collections/body-scans-622d050296f5403198f245f025d41481 — autore **restore50** (https://sketchfab.com/restore50), licenza **CC BY 4.0**. Scansioni fotogrammetriche di persone vere con vestiti e pelle fotografati: normalizzate a 1,9 m (2,0 per la coppia), semplificate a 12–14 mila triangoli, una texture base color 1024 WebP (il bagliore emissivo e le mappe normal/roughness originali sono stati tolti; la texture del colore è quella base). Tutte in gioco nel pubblico (2–3 copie ciascuna, 21 persone su 32 per venue):

| File nel progetto | Modello | Autore / fonte | Licenza | Modifiche / uso |
| --- | --- | --- | --- | --- |
| `public/models/people/cane.glb` | Cane and Confidence | restore50 — https://sketchfab.com/3d-models/ff15dd6423504e0d8b799e12ed5f2244 | CC BY 4.0 | 233.748 → 12.000 triangoli. Anziano con bastone bianco e occhiali scuri, in piedi |
| `public/models/people/seated.glb` | Seated Gentleman in Suede Jacket | restore50 — https://sketchfab.com/3d-models/8b1101c090d4454caf9f311b3c008946 | CC BY 4.0 | 350.198 → 12.000 → **7.200 triangoli, 167 KB** (28/12, Tappa 3: ripristinata la qualità piena dal sorgente pre-dieta con `gltfpack -cc -kn -si 0.6 -slb`, UV sane, texture originale 91 KB). Signore in giacca scamosciata, seduto con le mani in grembo. **In gioco**: arbitro di sedia su entrambe le sedie arbitro in tutte e quattro le venue (`src/render/officials.ts`, `court.ts`), e nella folla (2–3 copie per venue, abbassato di 0,44 m per stare sul seggiolino) |
| `public/models/people/burgundy.glb` | Hotel Staff in Burgundy | restore50 — https://sketchfab.com/3d-models/84cf7de032964017890b5071e70c4108 | CC BY 4.0 | 277.394 → 14.293 → **8.575 triangoli, 166 KB** (28/12, Tappa 3: qualità piena dal sorgente pre-dieta, `gltfpack -cc -kn -si 0.6 -slb`, UV sane, texture originale 82 KB). Camicia bianca, cravatta e pantaloni bordeaux. **In gioco**: giudice di linea in tutte e quattro le venue (`officials.ts`, ordine in `Style.court.judges`) e nella folla (fino a 4 copie per venue) |
| `public/models/people/denim.glb` | Casual Denim Layered Look | restore50 — https://sketchfab.com/3d-models/f4a0825fb0e64d7998b7b669bf0dea79 | CC BY 4.0 | 267.096 → 12.000 triangoli. Giacca di jeans e camicia a quadri |
| `public/models/people/windowpane.glb` | Windowpane Confidence | restore50 — https://sketchfab.com/3d-models/910b329f69114830b757ab85a9b141af | CC BY 4.0 | 320.874 → 13.784 triangoli. Abito a quadri, seduto a gambe incrociate |
| `public/models/people/casual.glb` | Casual Confidence | restore50 — https://sketchfab.com/3d-models/3f528cdae58c4cd2a1d6e86e5cf6338d | CC BY 4.0 | 313.596 → 13.834 triangoli. Giacca di pelle nera e t-shirt bianca |
| `public/models/people/phone.glb` | Focused on the Phone | restore50 — https://sketchfab.com/3d-models/511b3ff5093c424e8c2456ecfc5dc69b | CC BY 4.0 | 295.529 → 12.000 triangoli. Seduto con un ginocchio alzato, guarda il telefono |
| `public/models/people/stride.glb` | Stride Forward | restore50 — https://sketchfab.com/3d-models/adfa2206a63d4dae8b7f8b8ca1922e66 | CC BY 4.0 | 282.505 → 13.516 triangoli. Uomo che cammina in pantaloncini |
| `public/models/people/groom.glb` | Groom in a Grey Suit | restore50 — https://sketchfab.com/3d-models/87543da8744447768b1ff9aae00c1165 | CC BY 4.0 | 169.914 → 11.999 → **7.199 triangoli, 159 KB** (28/12, Tappa 3: qualità piena dal sorgente pre-dieta, `gltfpack -cc -kn -si 0.6 -slb`, UV sane, texture originale 86 KB). Abito grigio con fiore all'occhiello. **In gioco**: giudice di linea in tutte e quattro le venue (`officials.ts`) e nella folla (fino a 3 copie per venue) |
| `public/models/people/leather.glb` | Leather Jacket Portrait | restore50 — https://sketchfab.com/3d-models/e4b6a08211c746fe932e0d5041d28812 | CC BY 4.0 | 260.744 → 12.000 triangoli. Giacca di pelle marrone, seduto a gambe incrociate |
| `public/models/people/hands.glb` | Holding Hands on a Casual Walk | restore50 — https://sketchfab.com/3d-models/6853d534e6a440c2b1c00d5e40fc468a | CC BY 4.0 | 415.813 → 14.264 triangoli. Coppia che cammina tenendosi per mano |

Scartati dopo il controllo visivo: `character boy #1/#2` di BELAZ (stile anime), `old russian` (in mutande) e `oldcoat` (posa a T).

**Nota (26/12)**: dopo la dieta (commit `7aec71b`) i GLB restore50 in `public/models/people/` hanno circa 1.000 triangoli e le UV rovinate dalla semplificazione (la texture esce a mosaico, verificato rigenerando l'atlante). L'atlante del pubblico si rigenera quindi dai GLB a 12.000 triangoli di prima della dieta (`git show "7aec71b^:public/models/people/<id>.glb"`, opzione `--persone` di `tools/crowd-atlas.mjs`). Le scansioni Renderpeople (`dennis`, `nathan`, `sophia`, `fabienne`) non hanno il problema.

**Nota (28/12, Tappa 3)**: i scansioni usate a bordo campo sono state riportate alla qualità piena dai sorgenti pre-dieta (stesso commit `7aec71b^`), semplificate con `gltfpack -cc -kn -si … -slb` (blocca i bordi UV, niente mosaico) e con texture originale: `people/seated.glb` (arbitro di sedia), `people/burgundy.glb`, `people/groom.glb`, `courtside/ballkid-a.glb` e `ballkid-b.glb` (6.000 e 5.999 triangoli, 274 e 300 KB); per `people/dennis.glb` la texture PNG 378 KB è stata ricompressa in WebP 80 (43 KB). Le altre scansioni restore50 in `people/` restano quelle leggere della dieta.

Altri tre link forniti lo stesso giorno e non usati: **TennisGameAssets** (TGamesAssets, https://sketchfab.com/3d-models/8d63d3a78d354316bf65ffee4b8eff06) ha licenza "Editorial" e non è scaricabile; **Tennis Props - PolyPack** (alstrainfinite, https://sketchfab.com/3d-models/5ff1ba02828f4ce6b11565881f7eb288) non è scaricabile e non dichiara una licenza; **Tennis Court** (spark-games, https://sketchfab.com/3d-models/58a30dc8f68843fb9b42e644e040919d) era già stato scaricato in precedenza come `court-sf-spark.glb` (archivio, non in gioco).

Scaricati e **non** importati perché troppo pesanti anche dopo la compressione: Tennis Bag (nastimafia, 430k triangoli, 11,7 MB), Tennis Ball (amhyde, 10,9 MB), Realistic Tennis Racket and Ball (ronildo.facanha, 36 MB), local.yany, Tennis Arena (xabokhlo). Estadio Parque Roca (A1905), all'inizio scartato, è poi entrato in gioco nel sesto blocco come tralicci e sedie a bordo campo (vedi sotto).

### Spalti deframmentati da 5 stadi Sketchfab (22/12, sesto blocco)

Richiesta: ritagliare dai 5 modelli indicati **solo gli spalti** (seggiolini, gradoni, ringhiere; niente canopia, tetto o pareti), usare pezzi di entrambi gli anelli di tutte le venue per riempire i 4 campi (ogni lato coperto) cambiando i colori, e aggiungere paesaggi lontani offuscati dalla nebbia per i campi non in cemento. Tutti i modelli sono **CC BY 4.0**; nessun logo o marchio, solo geometrie degli spalti. Ritaglio con `cut.mjs`: piano di taglio, weld, semplificazione meshoptimizer, texture WebP 512, ruoli materiale `seats` / `frame` / `rail` (ricolorati in codice).

| Modello sorgente | Autore / fonte | Licenza | Da cosa è stato ricavato (solo spalti) |
| --- | --- | --- | --- |
| Estadio Parque Roca (1,33 M triangoli, 78 MB) | A1905 — https://sketchfab.com/3d-models/35eff25bb57f4cf1b8209e6fd2abc164 | CC BY 4.0 | `roca-frame.glb` (traliccio d'acciaio, 2.244 triangoli). Canopia, travi e campo scartati. Scartato anche `roca-chairs.glb` (616 triangoli): il ritaglio credeva di prendere una fila di sedie a bordo campo, ma era una fila di cunei triangolari; tolto dal gioco il 22/12 |
| UFC MMA Octogon Stadium v.2. model (2,90 M triangoli, 108 MB) | migueltaran — https://sketchfab.com/3d-models/e5760405f04d49008fc99c0eceae7401 | CC BY 4.0 | `ufc-grand.glb` (gradinata ripida d'angolo dell'anello inferiore, 9.897), `ufc-upper.glb` (fila dell'anello superiore, 6.159), `ufc-floor.glb` (sedie a terra, 5.238). Anello inferiore intero e ringhiere scartati |
| Soccer Stadium (399 k triangoli, 44 MB, unità in cm) | R-LAB — https://sketchfab.com/3d-models/61b7c6e3361b49b1a76c033ff40ea859 | CC BY 4.0 | `soccer-bowl.glb` (tribuna doppio anello visto da dietro con ringhiere, 12.553 + 2.010) e `soccer-corner.glb` (angolo curvo doppio anello, 9.896 + 1.073, materiali `seats` + `Rails`) |
| Sndoor Stadium (676 k triangoli, 42 MB) | NGUYENNGHIAKK — https://sketchfab.com/3d-models/6b205fde04a3473fa12f9b30be4f1470 | CC BY 4.0 | `sndoor-stand.glb` (blocco tribuna su due livelli con ringhiere: frame 4.925 + seats 7.015 + rail 56). Tetto e pareti esterne esclusi (taglio a `wy < 16`), testata scartata dopo la prova |
| Houston Rockets Basketball Stadium (143 k triangoli, 9 MB) | alplaleli — https://sketchfab.com/3d-models/b341e223883c43b98d0671bed1dd9670 | CC BY 4.0 | `hou-stand-a.glb` (blocco sedute impilate, 10.344) e `hou-stand-b.glb` (blocco opposto, 9.983) dai 24 blocchi di sedute. Nessun logo |

Pezzi in gioco (9 file in `public/models/pieces/`, 2,4 MB in totale) e dove sono messi (`src/render/stands.ts`):

| File | Pezzo | Triangoli | In gioco |
| --- | --- | --- | --- |
| `soccer-bowl.glb` | tribuna doppio anello con ringhiere | 14.563 | terra, lato −x dietro il campo (temp. crema, telaio rosso mattone); indoor, lato +z a destra (blu, telaio antracite) |
| `soccer-corner.glb` | angolo curvo doppio anello | 10.969 | terra, angolo −x/+z (crema/rosso); indoor, lato +z a sinistra (blu/antracite); erba, angolo −x/−z (verde/bianco) |
| `ufc-grand.glb` | gradinata ripida d'angolo | 9.897 | outdoor, fondo −x dentro l'anello (grigio ardesia); terra, angolo −x/−z (bronzo scuro) |
| `ufc-upper.glb` | fila dell'anello superiore | 6.159 | terra, angolo +x/−z (bronzo); erba, fondo −x (telaio bianco, sedili crema) |
| `ufc-floor.glb` | sedie a terra | 5.238 | indoor, lato −z a destra (blu) |
| `sndoor-stand.glb` | blocco tribuna due livelli con ringhiere | 12.000 | indoor, lato −z a sinistra (blu/antracite, ringhiere argento); erba, angolo −x/+z (crema/bianco, ringhiere verdi) |
| `hou-stand-a.glb` | blocco sedute impilate | 10.344 | outdoor, lato +x (azzurro); terra, angolo +x/+z (verde acqua); erba, angolo +x/+z (verde acqua) |
| `hou-stand-b.glb` | blocco sedute impilate opposto | 9.983 | erba, angolo +x/−z (arancione) |
| `roca-frame.glb` | traliccio d'acciaio | 2.244 | terra, +z dietro le file (bronzo scuro); erba, +z dietro la quercia (verde scuro) |

#### Sfondi lontani per i campi non in cemento (22/12, sesto blocco, `public/models/backdrop/`)

Tutti CC BY 4.0, ottimizzati con `optg.mjs` (texture 1024):

| File in gioco | Modello | Autore / fonte | Licenza | Triangoli | Uso |
| --- | --- | --- | --- | --- | --- |
| `hills.glb` | The Hills | mhart — https://sketchfab.com/3d-models/6d7faf10658e44279da7356cbe749d56 | CC BY 4.0 | 8.192 | colline della terraferma nel Circolo dei Pini; nel Club del giardino due anelli di colli bassi con foschia: verde a 124–142 m, azzurro a 190–218 m (Tappa 8) |
| `city-night.glb` | Low Poly Night City Building Skyline | 99.Miles — https://sketchfab.com/3d-models/b0035b8713b048bb8ddf311ee67c28c8 | CC BY 4.0 | 6.078 | skyline notturno fuori dalle finestre della sala indoor (finestre emissive accese) |
| `village.glb` | simple low poly village buildings | jeebs — https://sketchfab.com/3d-models/e38eae59fb714c9fa56e55f24298a566 | CC BY 4.0 | 36.128 | paese costiero della terraferma (solo Circolo dei Pini, terra) |
| `tree.glb` | Cypress Tree - Low Poly | Alan Zimmerman — https://sketchfab.com/3d-models/2c596282c551468ea6c6a129405e6b68 | CC BY 4.0 | 1.594 | alberi costieri della terraferma (solo Circolo dei Pini, terra) |

Rimosso il 29/12 notte (Tappa 8): `mountains.glb` (Mountain Range, MangoBuffalo9682, CC BY 4.0, https://sketchfab.com/3d-models/e4afc45b55134219811ba1228b39a21d, 780 triangoli) — le vette a punta non sono più usate in nessuna venue e il file è stato tolto da `public/models/backdrop/`.

Scaricati e non usati: Terrain Low-poly PBR (MaX3Dd, https://sketchfab.com/3d-models/bd6ba272eb7b446ca103a0915f936d2a), il pezzo di testata di Sndoor (`sndoor-end`) e Stylized Clouds Pack - Vol 09 (PolyOne Studio, https://sketchfab.com/3d-models/d9c1ff67f80841c6b1d8229dca5495a5): le nuvole low-poly sembravano lastre spigolose, quindi sono state tolte e sostituite da nuvole morbide dipinte su canvas (sprite) in `src/render/backdrop.ts`.

### Arredo a bordo campo (22/12, nono blocco, `public/models/courtside/`)

Tutti CC BY 4.0, ottimizzati con `optg.mjs` (texture WebP 1024, semplificazione meshoptimizer; la fioriera, la palma e la monstera sono state alleggerite il 22/12 con `mysimp.mjs`: saldatura per sola posizione, semplificazione meshopt in due passate, vertici compattati — fioriera 43.192 → 18.074, palma 17.618 → 8.120, monstera 9.298 → 3.679; i due ragazzi usano la mappa base originale come albedo, l'emissiva nera viene tolta in codice):

| File in gioco | Modello | Autore / fonte | Licenza | Triangoli | Uso |
| --- | --- | --- | --- | --- | --- |
| `bench.glb` | Park Bench | DutraBR98 — https://sketchfab.com/3d-models/84426d6537ac4cdc837d602ccabe7036 | CC BY 4.0 | 16.000 | panchina in legno e ferro: 2 per venue (angoli +x/+z e −x/−z) |
| `umbrella.glb` | White outdoor Umbrella | Ngo.Phuoc.Truong — https://sketchfab.com/3d-models/d6c9705a4f8e421ea473196ab9910088 | CC BY 4.0 | 1.650 | ombrellone da giardino: 2 per venue, accanto alle panchine |
| `planter.glb` | Brutal outdoor concrete hexagon flower pot | matousekfoto — https://sketchfab.com/3d-models/e408169d3d3944f0a2e4488b3be25570 | CC BY 4.0 | 18.074 | fioriera esagonale in cemento: 2 per venue |
| `palm.glb` | [FREE] Dyspis Lutescens - Potted Palm | AllQuad — https://sketchfab.com/3d-models/92f75abd656049608248cf76a8c88136 | CC BY 4.0 | 8.120 | palma in vaso: 2 per venue |
| `monstera.glb` | Monstera Deliciosa Potted | Giora — https://sketchfab.com/3d-models/1ab9bf841df04c07b1819be596327629 | CC BY 4.0 | 3.679 | monstera in vaso: 2 per venue, dietro la sedia dell'arbitro |
| `camera.glb` | Studio Camera | GeniusPilot2016 — https://sketchfab.com/3d-models/5f1bcd2fdb3c41668a868357054f7203 | CC BY 4.0 | 12.176 | telecamera su cavalletto (corpo tinto grafite in codice): 1 per venue, angolo +x/−z |
| `ballkid-a.glb` | Kid Pointing to the Sky | restore50 — https://sketchfab.com/3d-models/bbaf700d91114bb7ba38692b5bf92e38 | CC BY 4.0 | 12.000 → **6.000 triangoli, 274 KB** (28/12, Tappa 3: ripristinata la qualità piena dal sorgente pre-dieta con `gltfpack -cc -kn -si 0.5 -slb`, UV sane, texture originali 121+8+20 KB). Ragazzo in maglietta blu e jeans che indica in su: raccattapalle al palo rete lato +z, scalato a 1,46 m e rivolto al centro campo |
| `ballkid-b.glb` | Joyful Runner | restore50 — https://sketchfab.com/3d-models/bc7f80ac652345ed86d7b43f8d83f861 | CC BY 4.0 | 11.999 → **5.999 triangoli, 300 KB** (28/12, Tappa 3: come sopra, `-si 0.5 -slb`, texture originali 129+14+2+24 KB). Ragazzo in maglietta azzurra e pantaloncini verdi di corsa: raccattapalle al palo rete lato −z, 1,46 m, rivolto al centro campo |

Cartelli a bordo campo: disegnati in codice su canvas (`TENNIS`, `FAIR PLAY`), nessun marchio. Scaricati e scartati: Cafe umbrella with chairs (myhalchuk2000, https://sketchfab.com/3d-models/59328da272ba4aa1b814cd704047cc7d — bounding box nulla, modello rotto), CitrusTV Camera Model (gbradbury99, https://sketchfab.com/3d-models/c59303dfc78f480cbf10c2eceb825f20 — scansione con lastra di muro), Patio Umbrella (Andreea.Radion, https://sketchfab.com/3d-models/53f6b514220a4a6ea055c31e56ea4290 — 581 k facce, scartato per l'ombrellone bianco più pulito), Parasol Open Close (Sungebob, https://sketchfab.com/3d-models/8a7e221fcc434c2e8013a6466878a59b — aperto e chiuso insieme).

## Movimenti (motion capture, 23/12, `public/mocap/`)

File generati da `tools/mocap/build_clips.py` con `tools/mocap/bvh.py` (codice nostro, nessuna dipendenza oltre a numpy). I file BVH e glTF di origine non sono copiati nel progetto: gli script li leggono da cloni temporanei dei tre repository indicati.

| File in gioco | Contenuto | Fonte | Licenza | Obblighi / note |
| --- | --- | --- | --- | --- |
| `public/mocap/strokes.json` | 7 colpi: diritto, rovescio a una mano, rovescio a due mani, servizio, smash, volée di diritto e di rovescio (registrazioni `jpcardona_Derecha`, `astrejos_Reves`, `jarua_Reves`, `jarua_Servicio`, `jpcardona_Remate`, `jpcardona_VDerecha`, `jpcardona_VReves`; scelte il 29/12/2026 fra i 100 file Tennis-MoCap, vedi `docs/BASELINE.md` fase M5) | **Tennis-MoCap** — https://github.com/jdpulgarin/Tennis-MoCap | **CC BY-SA 3.0** | Cita Pulgarin-Giraldo et al., 2017 (https://doi.org/10.1007/978-3-319-52277-7_38). Il file derivato `strokes.json` resta CC BY-SA 3.0. Nella cattura non ci sono marcatori di racchetta: la racchetta è ricostruita in codice da `RACKET_AT_CONTACT` e dal polso registrato |
| `public/mocap/gait.json` (camminata e corsetta indietro e laterale) | `walkBack`, `jogBack`, `walkRight`, `walkLeft`, `jogLeft`, `jogRight` | **100STYLE** di Ian Mason — https://ianxmason.github.io/100style/ ; cicli BVH ritagliati in **rcssmonitor-web** — https://github.com/hidehisaakiyama/rcssmonitor-web (`src/view/render3d/figures/models/`) | **CC BY 4.0** | Cita Ian Mason, 100STYLE. Da `rcssmonitor-web` sono presi solo i file BVH: il suo codice è GPL-3.0 e non è stato copiato |
| `public/mocap/gait.json` (camminata, corsa, scatto in avanti, attesa) | `walkFwd`, `jogFwd`, `sprintFwd`, `idle` | **Universal Animation Library** di Quaternius — https://quaternius.com/packs/universalanimationlibrary.html ; copia glTF https://github.com/J-Ponzo/gltf-universal-animation-library (`AnimationLibrary_Godot_Standard.gltf`) | **CC0 1.0** | Nessun obbligo di attribuzione (citato per cortesia) |

## Cieli HDRI e materiali PBR (24/12, tappa S4 §3.5; cieli rifatti il 1°/1/2027)

Tutti **CC0 1.0** (nessun obbligo di attribuzione, citati per cortesia). Cieli in `public/sky/` (Radiance `.hdr` equirettangolari), texture in `public/textures/` (WebP 1024 px ricavati dai JPG 1K originali).

Il 1°/1/2027 i quattro cieli sono stati sostituiti con **foto pure-sky reali** (senza paesaggio, senza cupola di nuvole o stelle disegnate in codice): la sfera `sky-hdri` di `src/render/sky.ts` mostra la foto così com'è, con il sole/luna allineati e la metà sotto l'orizzonte tagliata sull'orizzonte della foto.

| File in gioco | Cosa | Fonte | Licenza |
| --- | --- | --- | --- |
| `public/sky/dusk.hdr` (2K, 5,18 MB) | Cielo reale del Grande catino (cemento): alba/tramonto con nuvole vere e sole basso | **Poly Haven** — Table Mountain 1 (Pure Sky), https://polyhaven.com/a/table_mountain_1_puresky (Greg Zaal; ritocco cielo Jarod Guest) | CC0 1.0 |
| `public/sky/afternoon.hdr` (2K, 4,43 MB) | Cielo reale del Circolo dei Pini (terra rossa) e dell'ora «Tramonto»: luce calda con nuvole vere | **Poly Haven** — Kloppenheim 06 (Pure Sky), https://polyhaven.com/a/kloppenheim_06_puresky (Greg Zaal; ritocco cielo Jarod Guest) | CC0 1.0 |
| `public/sky/day.hdr` (2K, 5,45 MB) | Cielo reale del Club del giardino (erba) e dell'ora «Giorno»: mezzogiorno parzialmente nuvoloso, nuvole e sole veri | **Poly Haven** — Kloofendal 48d Partly Cloudy (Pure Sky), https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky (Greg Zaal; ritocco cielo Jarod Guest) | CC0 1.0 |
| `public/sky/night.hdr` (4K, 21,97 MB) | Cielo notturno reale del Palazzetto e dell'ora «Notte»: 4096×2048, stelle vere e luna con alone | **Poly Haven** — Kloppenheim 02 (Pure Sky), https://polyhaven.com/a/kloppenheim_02_puresky (Greg Zaal; ritocco cielo Jarod Guest) | CC0 1.0 |
| `public/textures/concrete-color.webp`, `-normal.webp`, `-rough.webp` | Cemento: gradoni, muri, panche di pietra, grembiule dei due cementi | **ambientCG** — Concrete034 (1K-JPG), https://ambientcg.com/view?id=Concrete034 | CC0 1.0 |
| `public/textures/brick-color.webp`, `-normal.webp`, `-rough.webp` | Mattoni: muri e arcate dell'Arena antica | **Poly Haven** — Red Brick 03, https://polyhaven.com/a/red_brick_03 | CC0 1.0 |
| `public/textures/metal-color.webp`, `-normal.webp`, `-rough.webp` | Lamiera grecata: pensilina del Grande catino e tettoie del Club del giardino | **Poly Haven** — Corrugated Iron, https://polyhaven.com/a/corrugated_iron | CC0 1.0 |
| `public/textures/plaster-color.webp`, `-normal.webp`, `-rough.webp` | Intonaco grezzo bianco (tinto crema): pareti, timpani, comignoli e torre della club house del Club del giardino (Tappa 9, 29/12 notte) | **Poly Haven** — White Stucco 02, https://polyhaven.com/a/white_stucco_02 (1K, WebP 1024) | CC0 1.0 |
| `public/textures/slate-color.webp`, `-normal.webp`, `-rough.webp` | Ardesia: falde del tetto e cuspide della torre della club house | **Poly Haven** — Grey Roof Tiles 02, https://polyhaven.com/a/grey_roof_tiles_02 (1K, WebP 1024) | CC0 1.0 |
| `public/textures/stone-color.webp`, `-normal.webp`, `-rough.webp` | Arenaria a blocchi: zoccolo, basamento della torre e cappelli dei comignoli | **Poly Haven** — White Sandstone Bricks 03, https://polyhaven.com/a/white_sandstone_bricks_03 (1K, WebP 1024) | CC0 1.0 |
| `public/textures/planks-color.webp`, `-normal.webp`, `-rough.webp` | Assi dipinte di bianco (tinte verdi scure per porta, colmo e cornici; bianche per fascioni, infissi e cornice della torre) | **Poly Haven** — White Planks Clean, https://polyhaven.com/a/white_planks_clean (1K, WebP 1024) | CC0 1.0 |
| `public/textures/hedgeleaf-color.webp`, `-normal.webp` | Tessera di foglie per il corpo delle siepi 3D del Club del giardino: nove foglie vere ritagliate dall'atlante di Shrub 04 (maschera ovale), ruotate, scalate e impacchettate in 1024 px; normali calcolate dalla luminanza | **Poly Haven** — Shrub 04 (foglie), https://polyhaven.com/a/shrub_04 | CC0 1.0 | composito fatto da noi con `.freebuff/hedge_tile.py` (prima `python .freebuff/get_tree.py shrub_04 .freebuff/shrub4`) |
| `public/textures/hedgespray-color.webp` | Atlante 2 × 2 di ciuffi fitti di foglie piccole per le carte 3D delle siepi (quattro varianti). **Tappa 11, 29/12 notte**: rifatto (prima erano rametti radi con foglie grandi): quattro finestre della tessera `hedgeleaf` con contorno irregolare e terreno scuro reso trasparente, canale alpha | **Poly Haven** — Shrub 04 (foglie), https://polyhaven.com/a/shrub_04 | CC0 1.0 | composito fatto da noi con `.freebuff/hedge_spray2.py` (Tappa 11; prima `.freebuff/hedge_spray.py`) |
| `public/textures/tarp-color.webp`, `-normal.webp`, `-rough.webp` | Tela di tessuto a trama fitta dei teloni perimetrali dei tre campi all'aperto (terra, erba, cemento), tinta nel colore di ogni circolo (Tappa 10, 29/12 notte; nessun telone indoor) | **ambientCG** — Fabric030 (1K-JPG), https://ambientcg.com/view?id=Fabric030 | CC0 1.0 | colore 1024 px, normali e ruvidità 512 px, WebP (script `.freebuff/tarp_tex.py`; zip `https://ambientcg.com/get?file=Fabric030_1K-JPG.zip`) |
| `public/textures/soil-color.webp`, `-normal.webp`, `-rough.webp` (512 px, 81 + 104 + 31 KB) | Terreno scuro pacciamato delle aiuole fiorite agli angoli del Club del giardino (Tappa 11, 29/12 notte) | **Poly Haven** — Brown Mud Leaves 01, https://polyhaven.com/a/brown_mud_leaves_01 | CC0 1.0 | 1K → 512 px WebP con `.freebuff/get_tex.py brown_mud_leaves_01 soil` |
| `public/textures/park-grass.webp` (512 px, 73 KB) | Prato fotografico della campagna e delle colline attorno al Club del giardino (Tappa 11, 29/12 notte): ritagliato dalla stessa foto Leafy Grass già usata per il campo in `ground-lawn.glb` | **Poly Haven** — Leafy Grass, https://polyhaven.com/a/leafy_grass (via `public/models/nature/ground-lawn.glb`) | CC0 1.0 | ridotto a 512 px WebP; tinta per campo nel terreno `parkland.ts` |

## Materiali e campo (Tappa 2, 25/12; Tappa 13, `public/textures/`)

| File in gioco | Cosa | Fonte | Licenza |
| --- | --- | --- | --- |
| `public/textures/steel-color.webp`, `-normal.webp`, `-rough.webp` (18 + 1,5 + 7 KB) | Acciaio graffiato: capriate, arcarecci, tiranti, lampade, portale, binari e condotti del tunnel, telai delle suite (tinto scuro) | **ambientCG** — Metal038 (1K-JPG), https://ambientcg.com/view?id=Metal038 | CC0 1.0 | colore 1024 px, normali e ruvidità 512 px, WebP (script `.freebuff/arena_tex.py`; zip in `.freebuff/fab/`, non tracciato) |
| `public/textures/roofdeck-color.webp`, `-normal.webp`, `-rough.webp` (33 + 5 + 11 KB) | Lamiera grecata scura: manto del tetto del Palazzetto e tetto del tunnel | **ambientCG** — CorrugatedSteel009 (1K-JPG), https://ambientcg.com/view?id=CorrugatedSteel009 | CC0 1.0 | colore 1024 x 512 px, normali e ruvidità 512 x 256 px (lastra 2:1), WebP (stesso script) |
| `public/textures/fabric-color.webp`, `-normal.webp`, `-rough.webp` (327 + 30 + 9 KB) | Tessuto a trama: pannelli acustici, griglie delle casse, moquette, vestiti degli ospiti e dei pannelli del tunnel | **ambientCG** — Fabric066 (1K-JPG), https://ambientcg.com/view?id=Fabric066 | CC0 1.0 | colore 1024 px, normali e ruvidità 512 px, WebP (stesso script) |

## Foto di riferimento per il confronto (A1, 24/12, solo documentazione)

Scaricate da Wikimedia Commons per le immagini di confronto in `docs/screenshots/A1-*.png` (foto vera a sinistra, scena del gioco a destra). Il gioco non le carica: servono solo come riferimento visivo per l'impugnatura. Le foto sono ritagliate e ridimensionate a 640 × 720; le parti foto restano con la licenza indicata.

| Immagine | Foto | Autore | Fonte | Licenza |
| --- | --- | --- | --- | --- |
| `docs/screenshots/A1-diritto.png` | Andy Murray 2010 Forehand (2) | johnwnguyen | https://commons.wikimedia.org/wiki/File:Andy_Murray_2010_Forehand_(2).jpg | **CC BY 2.0** |
| `docs/screenshots/A1-rovescio-una-mano.png` | Alex Peya (19047661010) | Carine06 | https://commons.wikimedia.org/wiki/File:Alex_Peya_(19047661010).jpg | **CC BY-SA 2.0** |
| `docs/screenshots/A1-rovescio-due-mani.png` | 2014 US Open (Tennis) - Tournament - Ajla Tomljanovic (14948238927) | Steven Pisano | https://commons.wikimedia.org/wiki/File:2014_US_Open_(Tennis)_-_Tournament_-_Ajla_Tomljanovic_(14948238927).jpg | **CC BY 2.0** |
| `docs/screenshots/A1-servizio.png` | 2021 Montevideo Open (tennis) - Semifinals Diane Parry vs Ekaterine Gorgodze - 01 | NaBUru38 | https://commons.wikimedia.org/wiki/File:2021_Montevideo_Open_(tennis)_-_Semifinals_Diane_Parry_vs_Ekaterine_Gorgodze_-_01.jpg | **CC BY-SA 4.0** |
| `docs/screenshots/A1-volee.png` | Colin Fleming volley | Carine06 | https://commons.wikimedia.org/wiki/File:Colin_Fleming_volley.jpg | **CC BY-SA 2.0** |

## Foto di riferimento per il confronto (Tappa 1, 25/12, solo documentazione)

Scaricate da Wikimedia Commons per le immagini di confronto in `docs/screenshots/realismo/tappa1/confronto-*.jpg` (scena del gioco a sinistra, foto vera a destra) e in `docs/screenshots/realismo/riferimenti/`. Il gioco non le carica: servono solo come riferimento visivo per luce e colore. Le foto sono state ridimensionate a 1280 px (e ritagliate a 960 × 540 nel confronto); le parti foto restano con la licenza indicata.

| Immagine | Foto | Autore | Fonte | Licenza |
| --- | --- | --- | --- | --- |
| `docs/screenshots/realismo/riferimenti/hard.jpg` | LitTennisCourtInOwenParkAB-crppd-byVernBarber | Villwock | https://commons.wikimedia.org/wiki/File:LitTennisCourtInOwenParkAB-crppd-byVernBarber.jpg | **CC0 1.0** |
| `docs/screenshots/realismo/riferimenti/clay.jpg` | Tennis court, Miesenbach bei Birkfeld | Herzi Pinki | https://commons.wikimedia.org/wiki/File:Tennis_court,_Miesenbach_bei_Birkfeld.jpg | **CC BY-SA 3.0** |
| `docs/screenshots/realismo/riferimenti/grass.jpg` | Longwood Cricket Club, Chestnut Hill MA | John Phelan | https://commons.wikimedia.org/wiki/File:Longwood_Cricket_Club,_Chestnut_Hill_MA.jpg | **CC BY-SA 3.0** |
| `docs/screenshots/realismo/riferimenti/indoor.jpg` | AEC Indoor Tennis Courts | Seyhan668 | https://commons.wikimedia.org/wiki/File:AEC_Indoor_Tennis_Courts.jpg | **CC BY-SA 4.0** |

## Atleta realistico R1 (25/12 notte) — MPFB2 / MakeHuman, CC0

Creato con **Blender 4.5.9 LTS** (portable, in `C:\Users\peppa\tools`, non incluso nel gioco) e **MPFB 2.0.18** (GPL-3.0, solo strumento). Tutti i pezzi dell'atleta vengono dai pacchetti **CC0** di MakeHuman Community; il file è ottimizzato con gltf-transform (meshopt + WebP).

| File | Pezzo | Autore / fonte | Licenza |
| --- | --- | --- | --- |
| `public/models/characters/athlete-m.glb` | Giocatore: uomo adulto atleta — mesh base MakeHuman, pelle `young_caucasian_male`, occhi `low-poly`, sopracciglia `eyebrow001`, ciglia `eyelashes01`, capelli `short02` ([MakeHuman system assets](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html)), t-shirt `elvs_crude_t-shirt_male` (shirts01), pantaloncini da `cortu_cargo_pants` tagliati a metà coscia (pants01), scarpe `shoes01` (shoes01). Colori del completo (bianco/blu) dati da noi nel materiale, non dal pacchetto. Mani native del modello | MakeHuman Community e autori dei pacchetti — https://static.makehumancommunity.org/assets/assetpacks/ | CC0 1.0 |
| `public/models/characters/athlete-o.glb` | Avversario: corporatura più asciutta e bassa, sopracciglia `eyebrow002`, capelli `short03`, scarpe `shoes02`, stesso kit (t-shirt blu, pantaloncini bianchi). Tutti i pezzi dai pacchetti CC0 sopra | MakeHuman Community e autori dei pacchetti | CC0 1.0 |

## Foto di riferimento per il Circolo dei Pini (Tappa 4, 26/12, solo documentazione)

Scaricate da Wikimedia Commons per i confronti in `docs/screenshots/realismo/tappa4/confronto-pines-*.jpg` (gioco a sinistra, foto vera a destra) e in `docs/screenshots/realismo/riferimenti/pines-*.jpg`. Il gioco non le carica. Foto ridimensionate a 1280 px (e ritagliate a 960 × 540 nel confronto); le parti foto restano con la licenza indicata.

| File | Didascalia originale | Autore | URL | Licenza |
| --- | --- | --- | --- | --- |
| `docs/screenshots/realismo/riferimenti/pines-club.jpg` | Tennisplatz (circolo in terra rossa a Kolbnitz) | Kmarka | https://commons.wikimedia.org/wiki/File:Tennisplatz.JPG | **CC BY-SA 3.0** |
| `docs/screenshots/realismo/riferimenti/pines-shadows.jpg` | Tereni teniskog kluba Franjo Punčec, Čakovec (campi in terra con ombre di conifere) | Silverije | https://commons.wikimedia.org/wiki/File:Tereni_teniskog_kluba_Franjo_Pun%C4%8Dec,_%C4%8Cakovec.JPG | **CC BY-SA 4.0** |

## Foto di riferimento del proprietario (26/12/2026, solo documentazione interna)

22 foto fornite dal proprietario in chat, divise per tipo di campo in `docs/screenshots/realismo/riferimenti/proprietario-26-12/` (`terra/` 8, `erba/` 7, `indoor/` 3, `hard/` 4; descrizioni in `INDICE.md` nella stessa cartella). **Non sono asset di gioco**: il gioco non le carica. Provenienza e licenza non dichiarate dal proprietario: restano solo riferimento interno e non vanno ridistribuite. Alcune mostrano marchi o nomi di tornei reali: non vanno copiati. Elenco delle fonti asset scelte per i venue: `docs/REALISMO-ASSET.md`.

## Foto di riferimento per la regia TV (Tappa 3, 25/12, solo documentazione)

Scaricate da Wikimedia Commons per le immagini di confronto in `docs/screenshots/realismo/tappa3/confronto-tv-*.jpg` (fotogramma del gioco a sinistra, foto vera a destra) e in `docs/screenshots/realismo/riferimenti/tv-*.jpg`. Il gioco non le carica: servono solo come riferimento visivo per le inquadrature delle telecamere TV (alta dietro il fondo, bassa a 1 m vicino alla rete, bassa vicino al giocatore). Foto ridimensionate a 1280 px (e ritagliate a 960 × 540 nel confronto); le parti foto restano con la licenza indicata.

| Immagine | Foto | Autore | Fonte | Licenza |
| --- | --- | --- | --- | --- |
| `docs/screenshots/realismo/riferimenti/tv-alta.jpg` | Murray's serve V Nadal | Madeleine Ball | https://commons.wikimedia.org/wiki/File:Murray%27s_serve_V_Nadal.jpg | **CC BY-SA 2.0** |
| `docs/screenshots/realismo/riferimenti/tv-bassa.jpg` | Tennis court (net) | Jim | https://commons.wikimedia.org/wiki/File:Tennis_court_(net).jpg | **CC BY-SA 2.0** |
| `docs/screenshots/realismo/riferimenti/tv-spalla.jpg` | Ernests Gulbis Serve 01 | IvanAndreevich | https://commons.wikimedia.org/wiki/File:Ernests_Gulbis_Serve_01.jpg | **CC BY 3.0** (anche GFDL 1.2) |

## Vegetazione del Circolo dei Pini (26/12/2026, nostra)

## Alberi del giardino del Circolo dei Pini (29/12/2026, Tappa 6)

Tutti **CC0 1.0** (pubblico dominio), da Poly Haven: foto-scan scaricati con l'API pubblica, semplificati con gltfpack (`-cc -kn -se 1`, meshopt) e convertiti in WebP con `tools/glb-webp.py`.

| File | Modello | Autore | Fonte | Licenza | Note |
| --- | --- | --- | --- | --- | --- |
| `public/models/nature/olive-tree.glb` | Island Tree 02 (ulivo) | Rob Tuytel, Rico Cilliers — Poly Haven | https://polyhaven.com/a/island_tree_02 | **CC0 1.0** | 1.072.213 triangoli originali, 40,7 MB di geometria: `gltfpack -si 0.055 -cc -kn -se 1` → 57.203 triangoli, WebP 1024, file 1,87 MB (29/12: prima 0,035 → 35.499; budget alzato e foglie allargate del 16% in `olives.ts`, `LEAF_WIDEN`). **In gioco (solo terra)**: 14 ulivi (`OLIVE_SPOTS` in `src/render/olives.ts`), fuori dalle mura verdi del bowl e dentro la terrazza. Copia leggera `olive-tree-lo.glb` (35.499 triangoli, 1,56 MB) per bassa e media (29/12 notte, Tappa 8). (28/12 Tappa 5: il file usciva rotto da `tools/glb-webp.py`, che non aggiornava gli offset `EXT_meshopt_compression`: gli ulivi non comparivano in gioco; bug corretto il 29/12.) |
| `public/models/nature/tree-01.glb` | Island Tree 01 (latifoglia mediterranea) | Rob Tuytel, Rico Cilliers — Poly Haven | https://polyhaven.com/a/island_tree_01 | **CC0 1.0** | 1.599.403 triangoli originali: `gltfpack -si 0.055` → 84.347 triangoli, WebP 1024, file 2,36 MB (29/12: prima 0,035 → 53.215). **In gioco (solo terra)**: 16 alberi del giardino (`GARDEN_TREES`, tipo `b`, `src/render/olives.ts`); copia leggera `tree-01-lo.glb` (53.215 triangoli, 1,92 MB) per bassa e media (Tappa 8). |
| `public/models/nature/tree-03.glb` | Island Tree 03 (ulivo secolare, chioma larga) | Rob Tuytel, Rico Cilliers — Poly Haven | https://polyhaven.com/a/island_tree_03 | **CC0 1.0** | 2.085.320 triangoli originali: `gltfpack -si 0.055` → 111.931 triangoli, WebP 1024, file 2,76 MB (29/12: prima 0,035 → 67.640). **In gioco (solo terra)**: 14 alberi del giardino (`GARDEN_TREES`, tipo `c`). Insieme a `tree-01.glb` prendono il posto dei vecchi cipressi e delle palme a ventaglio dipinti su cartoncino (`mediterranean.ts`), rimossi il 29/12. Copia leggera `tree-03-lo.glb` (67.640 triangoli, 2,14 MB) per bassa e media (Tappa 8). |
| `public/models/nature/flowers-celandine.glb` | Celandine 01 (cinque piantine, fiorellini gialli) | Poly Haven | https://polyhaven.com/a/celandine_01 | **CC0 1.0** | 1K glTF: 8.966 triangoli → `gltfpack -si 0.2 -cc -kn` → 2.071 (5 varianti); WebP 512; 76 KB. Aiuole degli angoli (`src/render/flowers.ts`), Tappa 11 |
| `public/models/nature/flowers-periwinkle.glb` | Periwinkle Plant (sei piantine, fiorellini viola-blu) | Poly Haven | https://polyhaven.com/a/periwinkle_plant | **CC0 1.0** | 1K glTF: 34.350 triangoli → `gltfpack -si 0.1 -cc -kn` → 3.427 (6 varianti); WebP 512; 81 KB. `src/render/flowers.ts`, Tappa 11 |
| `public/models/nature/flowers-gazania.glb` | Flower Gazania (otto piantine, margherite arancio) | Poly Haven | https://polyhaven.com/a/flower_gazania | **CC0 1.0** | 1K glTF: 14.340 triangoli → `gltfpack -si 0.2 -cc -kn` → 4.311 (8 varianti); WebP 512; 147 KB. `src/render/flowers.ts`, Tappa 11 |

Gli oleandri fioriti del giardino (`src/render/mediterranean.ts`: 36 cespugli) sono **fatti da noi**, in codice: foglie e fiori dipinti su tela (`canvas`) in texture con trasparente, tre cartoncini incrociati per cespuglio. Nessun file di terzi, nessuna licenza da citare. Gli alberi alti del Circolo sono gli abeti Poly Haven elencati sopra (`fir-tree-a/b/c.glb`). Il Club del giardino (Tappa 8, 29/12 notte) usa gli stessi alberi Poly Haven nelle copie leggere `tree-01-lo.glb`, `tree-03-lo.glb`, `olive-tree-lo.glb`, `fir-tree-a-lo.glb`, `fir-tree-b-lo.glb` per il bosco attorno al circolo (`src/render/backdrop.ts`, `grove`): materiali e colori naturali delle foto, nessuna tinta bianca. La casetta coi coppi (`src/render/tilehouse.ts`, texture dipinta da noi) resta nel codice ma dal 26/12 non è più in scena.

Il **villaggio britannico** attorno al Club del giardino (`src/render/village.ts`: 45 villette con muri in intonaco, mattoni o arenaria, tetti d'ardesia o tegole calde, comignoli con vasi, finestre bianche a ghigliottina, ingressi con portico, siepi da giardino; chiesa in pietra con torre, guglia e croce; vicoli curvi) e la **campagna** (`src/render/parkland.ts`: terreno continuo con campi e colline) sono **fatti da noi**, in codice con three.js, usando solo le foto CC0 già elencate sopra (intonaco, ardesia, arenaria, assi, mattoni, `hedgeleaf`, `soil`, `park-grass`). Nessun modello di terzi nuovo oltre ai fiori.

Il mare del Circolo dei Pini (`src/render/sea.ts`: acqua, banco d'orizzonte, terrazza, scogliera, tre barche a vela, promontori lontani) è **fatto da noi**, in codice con three.js: nessun file di terzi. Il paese costiero e le colline della terraferma usano `village.glb` e `hills.glb` già elencati in questo file.

## Audio

Un solo audio sprite `public/audio/tennis.ogg` / `.m4a` / `.wav` con 38 suoni, riprodotto con Howler.js (`src/audio/game-audio.ts`, `src/audio/sprite.ts`).

### Effetti e pubblico: registrazioni reali

32 voci (colpi, rimbalzi, nastro, rete, passi, applausi) sono registrazioni reali scaricate come anteprime HQ da Freesound e tagliate in `assets/audio/real/*.wav` (32 kHz mono 16 bit): dissolvenze ai bordi, normalizzazione, compressione morbida (tanh) e, dove serve, lievi ritocchi di livello per pareggiare le varianti della stessa famiglia. Le varianti «debole» dei colpi derivano dai colpi reali (velocità 0,86×, passa-basso 900 Hz); i rimbalzi indoor derivano dal rimbalzo reale su cemento (velocità 0,94×, passa-basso 3,2 kHz); il resto è tagliato così com'è. Licenze verificate sulle pagine Freesound il 30/12/2026: 16 registrazioni **CC0 1.0**, 2 registrazioni **CC BY 4.0**.

| Voci nello sprite | Registrazione | Autore | Licenza |
|---|---|---|---|
| hit_p0, hit_w0 | [Tennis-Ball-Hit](https://freesound.org/people/kletton97/sounds/710041/) | kletton97 | CC0 1.0 |
| hit_p1, hit_w1 | [Tennis Ball being hit](https://freesound.org/people/jacklilley/sounds/338122/) | jacklilley | CC0 1.0 |
| hit_p2, hit_g0, hit_w2 | [Tennis Forehand](https://freesound.org/people/jamesdrake89/sounds/662256/) | jamesdrake89 | CC0 1.0 |
| hit_g1, hit_g2 | [Tennis Forehand 2](https://freesound.org/people/jamesdrake89/sounds/662263/) | jamesdrake89 | CC0 1.0 |
| hit_s0 | [Tennis Slices 2](https://freesound.org/people/jamesdrake89/sounds/662269/) | jamesdrake89 | CC0 1.0 |
| hit_s1 | [Tennis Slices 4](https://freesound.org/people/jamesdrake89/sounds/662268/) | jamesdrake89 | CC0 1.0 |
| b_hard0, b_hard1, b_indoor0, b_indoor1 | [TennisBallBounce.wav](https://freesound.org/people/drivr3joe/sounds/533410/) | drivr3joe | CC0 1.0 |
| b_clay0, b_clay1 | [tennis_drills.wav](https://freesound.org/people/itsadrizzit/sounds/439339/) | itsadrizzit | CC0 1.0 |
| b_grass0, b_grass1 | [Tennis Bounce Ball on Grass](https://freesound.org/people/jamesdrake89/sounds/662258/) | jamesdrake89 | CC0 1.0 |
| cord0, net0 | [Net Impact Tennis Ball Smacks Bounces](https://freesound.org/people/amsaenz03/sounds/788265/) | amsaenz03 | CC0 1.0 |
| st_hard0, st_hard1 | [Running Shoes (1)](https://freesound.org/people/OwlStorm/sounds/151226/) | OwlStorm | CC0 1.0 |
| st_clay0, st_clay1 | [Running in place Dirt Tennis Shoes.wav](https://freesound.org/people/worthahep88/sounds/319224/) | worthahep88 | CC0 1.0 |
| st_grass0, st_grass1 | [Foley Footsteps Grass Foley Makers](https://freesound.org/people/FoleyMakers/sounds/800337/) | FoleyMakers | CC0 1.0 |
| st_indoor0 | [Footsteps, Tile, Male Tennis Shoes, Slow Pace.wav](https://freesound.org/people/SpliceSound/sounds/170498/) | SpliceSound | CC0 1.0 |
| st_indoor1 | [Loud Sneaker Shoe Squeak Step Sound FX - Nova Sound.wav](https://freesound.org/people/NovaSoundTechnology/sounds/698409/) | NovaSoundTechnology | **CC BY 4.0** |
| cheer0 | [Small applause](https://freesound.org/people/Breviceps/sounds/462362/) | Breviceps | CC0 1.0 |
| cheer1 | [Medium Crowd Clapping 1](https://freesound.org/people/jentlemen/sounds/432330/) | jentlemen | CC0 1.0 |
| cheer2 | [Roar of the crowd.wav](https://freesound.org/people/CGEffex/sounds/99966/) | CGEffex | **CC BY 4.0** |

Attribuzione **CC BY 4.0** (https://creativecommons.org/licenses/by/4.0/): «Loud Sneaker Shoe Squeak Step Sound FX - Nova Sound.wav» di NovaSoundTechnology (https://freesound.org/s/698409/), tagliato, compresso, livellato e normalizzato; «Roar of the crowd.wav» di CGEffex (https://freesound.org/s/99966/), tagliato, sfumato, livellato e normalizzato. Le altre 16 registrazioni sono **CC0 1.0** (https://creativecommons.org/publicdomain/zero/1.0/).

### Anelli e musica: sintetizzati da noi

Gli altri 6 suoni sono nostri, sintetizzati con `tools/make-audio.mjs` e `tools/audio-venues.mjs` (nessun file di terzi, quindi CC0): quattro giri di ambienza per stadio (cemento: boato ampio; terra: brusio caldo e cicale; erba: uccelli; indoor: brusio cupo), il giro vento e foglie `wind_loop` (V5, volume legato alle raffiche) e la musica d'organo tra i punti del Palazzetto. Il riverbero del Palazzetto è una coda sintetica generata in codice (ConvolverNode). Libreria: Howler.js 2.2.4 (MIT), `howler` in `package.json`.

## Libreria condivisa

`three.js` (MIT) e i suoi addon (`GLTFLoader`, `EffectComposer`, `OutputPass`, `UnrealBloomPass`). Il transcoder Basis Universal e i file KTX2 della foto asfalto non sono più nel progetto (rimossi il 28/12). `n8ao` 2.1.2 (N8python, https://github.com/N8python/n8ao, **CC0 1.0**): occlusione ambientale N8AO in `src/render/post.ts`; l'import `postprocessing` del pacchetto (usato solo dalla classe N8AOPostPass, che non usiamo) è risolto con `src/render/postprocessingShim.ts` perché `pmndrs/postprocessing` non dichiara three 0.188. Tutti gli asset di terze parti sono stati controllati prima dell'import: i file "Innerscene" sono stati scartati perché il loro link diretto restituisce un modello segnaposto con la scritta "BULK DOWNLOADS ARE NOT ALLOWED".

## Font

- **Fraunces** (variable, weights 100–900) — Undercase Type (Phaedra Charles, Flavia Zimbardi) / Google Fonts, https://fonts.google.com/specimen/Fraunces — SIL Open Font License 1.1. File in gioco: `public/fonts/fraunces-latin.woff2` e `public/fonts/fraunces-latin-ext.woff2` (sottoinsiemi latin/latin-ext da fonts.gstatic.com), usato dai titoli della TV in `src/ui/theme.css`.
- **Schibsted Grotesk** (variable, weights 400–900) — Schibsted / Google Fonts, https://fonts.google.com/specimen/Schibsted+Grotesk — SIL Open Font License 1.1. File in gioco: `public/fonts/schibsted-grotesk-latin.woff2` e `public/fonts/schibsted-grotesk-latin-ext.woff2` (sottoinsiemi latin/latin-ext da fonts.gstatic.com), usato da menu, HUD e testi della TV in `src/ui/theme.css` e dalla pagina telefono in `src/controller/style.css`.
- **Anybody** (variable, weights 100–900, width 50–150%) — Étienne Ozeray / Google Fonts, https://fonts.google.com/specimen/Anybody — SIL Open Font License 1.1. Usato fino al 01/01/2027; rimosso dal progetto con il menu centrale di questo giro UI (sostituito da Fraunces e Schibsted Grotesk).
- Skill di design **Impeccable** (Paul Bakaus, https://github.com/pbakaus/impeccable, Apache-2.0): copiata in `.agents/skills/impeccable/` (manuali e strumenti); usata per la revisione grafica di menu, HUD e pagina telefono (regole anti-slop, controllo del contrasto, del font e dell'allineamento). Il motore `impeccable` non è nel repository: si scarica a parte.

- **Club del giardino, Tappa 11 (29/12 notte)**: nuovi asset `public/models/nature/flowers-celandine.glb`, `flowers-periwinkle.glb`, `flowers-gazania.glb` (Poly Haven, CC0 1.0, semplificati con gltfpack e WebP), `public/textures/soil-{color,normal,rough}.webp` (Brown Mud Leaves 01, CC0), `public/textures/park-grass.webp` (Leafy Grass, CC0); rifatto `public/textures/hedgespray-color.webp`. Villaggio e campagna sono geometria nostra con le foto CC0 esistenti. Dettagli in `docs/REALISMO-TAPPE.md` (Tappa 11).

- **Grande catino, Tappa 12 (29/12 notte)**: nessun file di terzi nuovo. La club house, la piazza, i lampioni e le siepi sono geometria nostra (`src/render/hardClub.ts`, `src/render/hedges.ts`) con le foto CC0 gia elencate (brick, White Stucco 02, White Sandstone Bricks 03, Grey Roof Tiles 02, White Planks Clean, cemento, `hedgeleaf`, `hedgespray`). Quattro alberi Poly Haven delle copie leggere gia in progetto (`olive-tree-lo.glb`, `tree-01-lo.glb`, CC0 1.0) ora usati anche attorno al catino (`src/render/backdrop.ts`). Dettagli in `docs/REALISMO-TAPPE.md` (Tappa 12).

- **NES.css** e **Press Start 2P**: rimossi il 01/01/2027 con la fase 0.3.0 (G9 `UI-8`, nessun file nel progetto). Dettagli in `docs/UI-MODERNO.md`.

## Atleta G8 — art/atleta.blend e GLB in `public/models/characters/g8/` (31/12) — MPFB2 / MakeHuman, CC0

Costruito con **Blender 4.5.9 LTS** (portable, non nel gioco) e **MPFB 2.0.18**; dal 01/01/2027 la macchina usa **Blender 5.2.6 LTS** per i prossimi lavori (G9 `REG-4`). (GPL-3.0, solo strumento) tramite `tools/blender/atleta.py` e `tools/blender/g8_mpfb.py`. Tutto quello che si vede viene dai pacchetti **CC0** [MakeHuman system assets](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html) (pelle, vestiti, capelli, scarpe, occhi) e dalla mesh base MakeHuman; il kit bianco/blu è un colore dato da noi nel materiale, non un tessuto del pacchetto.

| File | Contenuto | Autore | Licenza |
|---|---|---|---|
| `art/atleta.blend` | Sorgente Blender: uomo (1,85 m) e donna (1,75 m), scheletro MPFB `game_engine` rinominato coi nomi fissi del gioco + 6 ossa di torsione. Modello, scheletro, pesi, vestiti e capelli si correggono solo qui | Noi (script in `tools/blender/`) + MakeHuman Community | CC0 1.0 |
| `public/models/characters/g8/atleta-uomo.glb` | Giocatore: pelle `young_caucasian_male`, occhi `low-poly`, sopracciglia `eyebrow001`, ciglia `eyelashes01`, capelli `short02`, polo `namuhekam_male_polo_shirt`, pantaloncini da `cortu_cargo_pants` tagliati al ginocchio, scarpe `shoes05` | MakeHuman Community e autori dei pacchetti (namuhekam, cortu) | CC0 1.0 |
| `public/models/characters/g8/atleta-donna.glb` | Avversaria: pelle `young_caucasian_female`, stessi occhi/sopracciglia/ciglia, capelli `ponytail01`, t-shirt `joepal_crude_t-shirt_female`, pantaloncini da `cortu_cargo_pants` tagliati a metà coscia, scarpe `shoes06` | MakeHuman Community e autori dei pacchetti (joepal, cortu) | CC0 1.0 |
| `public/models/characters/g8/parti/{uomo,donna}/` | Parti intercambiabili: `corpo`, `capelli`, `maglia`, `pantaloncini`, `scarpe` (ognuna con lo stesso scheletro e la zona del corpo nascosta negli extras glTF) | come sopra | CC0 1.0 |
