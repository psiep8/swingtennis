# Realismo — avanzamento delle tappe (25/12/2026)

Diario di lavoro del piano `docs/REALISMO-PIANO.md`. Una tappa alla volta: si fanno le modifiche, si misura prima e dopo, si affiancano schermata e foto vera, `npm test` e `npm run build`, si aggiorna questo file e ci si ferma.

## Decisioni del proprietario (ricevute il 25/12)

1. **Budget GLB**: per stadio, caricato a richiesta. `tests/diet.test.ts` non si tocca adesso: il nuovo budget si applica dalla **Tappa 5**.
2. **Blender**: sì a Blender 4.2+ per MPFB2. Serve dalla **Tappa 5**: non è ancora installato.
3. **N8AO**: sì (CC0). È usato in `src/render/post.ts` dalla Tappa 1.
4. **Modifiche non salvate del Passo 1**: tenere la parte utile, buttare il ricalco del video. Fatto: commit `bf3c6af`.

---

## Tappa 0 — Fondamenta e misura

### Fatto

- **Deposito in ordine** (commit `bf3c6af`): del Passo 1 si tengono cemento (grana e strisce), rete con maglia, palla reale 6,7 cm / grande 12 cm, ombre a contatto sotto i giocatori (`contactShadow.ts`), tabellone fisico (`clubBoard.ts`), la palla GLB e il pannello «Palla» del menu; si buttano le venue e le riprese del «Club Open» ricalcate dal video (`clubOpen.ts`, `venues/club.ts`, `clubOpen/`). Dopo la pulizia: 208 test passati, build pulita.
- **Livello «ultra»** in `src/config.ts` (`QUALITY`), `src/render/quality.ts` (`QUALITY_TIERS`), `src/ui/menu.ts` (voce «Ultra», si può forzare con `?qualita=ultra` o ciclando con il tasto Q), `src/render/crowd.ts` (il pubblico a cartoncini usa il massimo fra tutti i livelli). La scelta automatica non sceglie mai «ultra»: si sceglie a mano.
- **Catena di resa chiara per livello** (`src/config.ts` + `src/render/post.ts`):

| Livello | Risoluzione max | Ombre | Catena di resa |
| --- | --- | --- | --- |
| bassa | 720p | nessuna mappa (solo ombre a contatto) | renderer semplice, niente post-produzione |
| media | 1080p | 1024 | N8AO «Low» a metà risoluzione → `OutputPass` |
| alta | 1440p | 2048 | N8AO «Medium» a metà risoluzione → TAA + motion blur leggero → bloom leggero → `OutputPass` |
| ultra | 2160p | 4096 | N8AO «High» a piena risoluzione → TAA + motion blur leggero → bloom leggero → `OutputPass` |

- **Riferimenti veri** (foto generiche da Wikimedia Commons, licenze libere) in `docs/screenshots/realismo/riferimenti/` e crediti in `assets/CREDITS.md`.

### Misure «prima» della Tappa 1

Metodo: Edge headless (`--headless=new`, ANGLE D3D11, GPU **Qualcomm Adreno X1-45**), finestra **1280×720**, `pixelRatio` 1, `?avvio=1&qualita=alta&vista=lontana&superficie=…`, pannello telefono chiuso, 120 fotogrammi `requestAnimationFrame`, 22 giri di `post.render()` + `gl.finish()` per il costo lato CPU. Stato: commit `bf3c6af` (in un worktree separato, stessa macchina, stesse condizioni).

| Stadio | fps (2 serie) | Costo render CPU, ms (2 serie) | Chiamate | Triangoli | Texture | Programmi | Heap MB | Scaricato MB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Grande catino (`hard`) | 118,1 / 120 | 1,85 / 2,30 | 135 | 451.893 | 131 | 97 | 46–51 | 18,04 |
| Arena antica (`clay`) | 120 / 120 | 2,09 / 2,10 | 130 | 390.187 | 123 | 87 | 57–59 | 22,35 |
| Club del giardino (`grass`) | 120 / 120 | 2,18 / 2,05 | 131 | 391.925 | 128 | 85 | 60–67 | 22,41 |
| Palazzetto (`indoor`) | 118 / 120 | 2,48 / 2,28 | 139 | 403.663 | 128 | 103 | 43–47 | 18,22 |

`public/` pesava circa 27 MB (cieli 1K–2K «pure sky», senza paesaggio). Schermate: `docs/screenshots/realismo/tappa1/prima-*-alta.png`.

**Nota sulle misure**: su questo portatile l'fps in headless è molto variabile. Nella sessione finale pulita il tetto è ~120 Hz (8,33 ms = 120 fps) e sia «prima» sia «dopo» stanno al tetto. In altre sessioni, con altra attività sulla GPU, le stesse pagine sono scese a 37–80 fps in alta, sia prima sia dopo. Per questo le tabelle riportano due serie e il costo CPU per fotogramma, che è più stabile. La finestra di anteprima di Freebuff, se minimizzata, non disegna la pagina (fotogrammi e schermate non funzionano): le misure sono state fatte con Edge headless.

---

## Tappa 1 — Luce e colore

### Cosa è cambiato

- **Cieli HDRI con paesaggio** (`public/sky/`, `src/render/sky.ts`), Poly Haven CC0 (vedi `assets/CREDITS.md`):

| File | HDRI | Risoluzione | Peso | Sole misurato nella foto (elevazione, azimut) | Rotazione cielo | Luce chiave (azimut, elevazione) | Ambiente | Sfondo | Esposizione | Tone mapping |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `dusk.hdr` (Grande catino) | Festival Island Dusk | 1K, 1024×512 | 1,58 MB | nessun sole (bagliore a 6,9°, 42,4°) | +27,4° | Faretti: 50,2°, 59,0°, 2,6 | 0,40 | 0,50 | 0,95 | ACES |
| `sunset.hdr` (Arena antica) | Belfast Sunset | 2K, 2048×1024 | 6,28 MB | 2,6°, 36,8° | +14,8° | Sole: 22,0°, 22,0°, 3,2 | 0,42 | 0,70 | 0,95 | ACES |
| `day.hdr` (Club del giardino) | Kloofendal 43d Clear | 2K, 2048×1024 | 6,14 MB | 42,9°, 36,2° | −23,8° | Sole: 60,0°, 42,9°, 2,6 | 0,45 | 0,55 | 0,90 | ACES |
| `night.hdr` (Palazzetto) | Qwantani Moonrise | 1K, 1024×512 | 1,27 MB | luna a 13,9°, 36,1° (vista oltre il vetro) | 0° | Luce a soffitto: 33,7°, 86,0°, 3,0 | 0,30 | 0,60 | 1,00 | ACES |

  Le posizioni del sole sono state misurate dai pixel più luminosi di ogni `.hdr` con la mappatura equirettangolare di three.js (azimut da +x verso +z; una rotazione del cielo di +r sposta il sole di −r). Per il Club del giardino e l'Arena antica la luce chiave sta sull'azimut del sole della foto. Per l'Arena antica l'elevazione è alzata da 2,6° a 22° perché il sole fotografico è già sull'orizzonte e lascerebbe il campo in ombra. Per il Grande catino (crepuscolo senza sole) la chiave sono i faretti dello stadio, per il Palazzetto la luce a soffitto della sala.
  `dressSky` usa la stessa foto come sfondo visibile (`scene.background`) e come luce d'ambiente (`scene.environment`, filtrata da three.js con PMREM): la rotazione del cielo vale per entrambi.
- **Flusso colori e tone mapping** (`src/render/venue.ts`, `post.ts`, `sky.ts`): la scena è disegnata in HDR lineare; il tone mapping e la conversione sRGB avvengono una sola volta, in `OutputPass` (o nel renderer sul livello bassa). `toneMappingFor` sceglie la curva per stadio. **Confronto Neutral / ACES / AgX** fatto dal vivo sugli stessi fotogrammi e con la stessa luce: ACES vince su tutti e quattro (colori pieni e contrasto sulle ombre; Neutral lava la terra e il Palazzetto, AgX appiattisce erba e spalti). Griglie del confronto conservate solo in fase di taratura (non in deposito); i valori finali sono quelli della tabella.
- **Ombre più morbide e frustum stretto** (`src/render/scene.ts`): camera d'ombra da 48×44 m a **36×28 m** (area del campo e bordo campo), near 10 / far 120 (la luce sta a 60 m lungo la sua direzione), `radius = 2` (kernel PCF in texel), `bias −0,0005`, `normalBias 0,03`. A 2048 px un texel passa da ~2,3 cm a ~1,8 cm; a 4096 px ~0,9 cm.
- **Occlusione con N8AO** (`src/render/post.ts`, `src/render/aaa.ts` `AO_N8 = { radius: 1,5 m, distanceFalloff: 1,0, intensity: 2,0 }`, `src/types/n8ao.d.ts`): `n8ao@2.1.2` (CC0) disegna la scena una volta sola nel suo bersaglio HDR e compone l'occlusione; la profondità di quel disegno alimenta il nostro TAA, quindi **la scena si disegna ancora una volta sola**. `gammaCorrection = false` (se ne occupa `OutputPass`), `screenSpaceRadius = false` (raggio in metri veri), occlusione moltiplicata in nero. Qualità: media «Low» a metà risoluzione, alta «Medium» a metà risoluzione, ultra «High» a piena risoluzione.
  - L'import `postprocessing` del pacchetto (usato solo dalla classe `N8AOPostPass`, che non usiamo) è risolto con l'alias in `vite.config.ts` verso `src/render/postprocessingShim.ts` (una riga che riesporta `Pass` di three): `pmndrs/postprocessing` non dichiara three 0.188.
- **Luce d'ambiente dalla HDRI, senza riempitivi piatti** (`src/render/venue.ts`): via la luce emisferica forte; resta a 0,08 solo come riserva per i fotogrammi prima che la HDRI sia pronta (o se il file manca). Nessuna luce di riempimento.
- **Ombre a contatto sotto la palla** (`src/render/ball.ts`): il disco nero con bordo netto diventa un'ombra morbida con gradiente radiale (0,36 m, centro 0,62 di opacità), si allarga e schiarisce con l'altezza. Le ombre a contatto dei giocatori (`contactShadow.ts`) restano, ora sommate all'occlusione N8AO.
- **Livelli**: `QUALITY` ha i campi `ao: 'off' | 'low' | 'medium' | 'high'` e `taa: boolean` (via il vecchio `aaa`); `main.ts` chiama `post.setTier(tier)`.
- **Test aggiornati**: `tests/quality.test.ts` (4 livelli, catene, `ultra`), `tests/aaa.test.ts` (`ao`/`taa` per livello, `AO_N8`), `tests/menu.test.ts` (`?qualita=ultra` valido, voce «Ultra», ciclo della qualità), `tests/sky.test.ts` (4 HDRI, budget 6,5 MB per file e 16 MB in totale, curve di tone mapping, allineamento chiave–sole della foto, sorgente della chiave per stadio).

### Misure «dopo» (stesse condizioni, stessa macchina)

| Stadio | fps (2 serie) | Costo render CPU, ms (2 serie) | Chiamate | Triangoli | Texture | Programmi | Heap MB | Scaricato MB | Tone mapping / esposizione |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Grande catino (`hard`) | 119 / 120 | 3,85 / 3,25 | 135 | 451.871 | 143 | 100 | 51–69 | 19,11 | ACES / 0,95 |
| Arena antica (`clay`) | 114,3 / 120 | 3,60 / 3,35 | 130 | 390.165 | 135 | 92 | 58–61 | 24,66 | ACES / 0,95 |
| Club del giardino (`grass`) | 119 / 120 | 4,01 / 3,51 | 131 | 391.903 | 140 | 90 | 66–71 | 24,53 | ACES / 0,90 |
| Palazzetto (`indoor`) | 120 / 112,5 | 3,48 / 3,45 | 139 | 403.641 | 140 | 106 | 43–44 | 18,89 | ACES / 1,00 |

- **fps**: in alta tutti e quattro gli stadi stanno fra 112 e 120 fps (tetto ~120 Hz dell'headless) nella sessione pulita: obiettivo 60 fps rispettato. Le due serie «pulite» sono al tetto; in sessioni con altra attività sulla GPU si sono visti cali simili a quelli di «prima» (vedi nota sopra).
- **Costo render CPU**: +1,0–1,6 ms per fotogramma (N8AO, TAA, bloom, `OutputPass` al posto del vecchio passaggio AO + TAA + bloom).
- **Chiamate e triangoli**: invariati (la scena si disegna una volta sola; la geometria è la stessa).
- **Texture**: +12 per stadio (bersagli e profondità di N8AO e `OutputPass`); **programmi**: +3–5 (shader di N8AO e composizione); **scaricato**: +0,6–2,3 MB (le HDRI 2K con paesaggio; `public/` passa da ~27 a ~30 MB, cieli 15,3 MB in tutto).
- **Console**: nessun errore nuovo. Resta il solo `favicon.ico` 404 (c'era già prima). Avviso del compilatore shader D3D all'avvio, dal pacchetto N8AO: `warning X3595: gradient instruction used in a loop` (avviso, non errore; non blocca nulla).
- `npm test`: 209 passati, 0 falliti. `npm run build`: pulito (avviso di dimensione chunk già esistente).

### Confronto con foto vere (gioco a sinistra, foto vera generica a destra)

- `docs/screenshots/realismo/tappa1/confronto-hard.jpg` — Grande catino, sera con faretti, contro un campo in cemento illuminato di notte (Villwock, CC0). Colore e direzione della luce sono coerenti; la scena del gioco è più chiara e uniforme (la sera reale ha il cielo nero e pozze di luce forti sotto i faretti).
- `docs/screenshots/realismo/tappa1/confronto-clay.jpg` — Arena antica al tramonto, ombre lunghe e morbide dei giocatori e della sedia arbitro, contro un campo in terra battuta nella luce della sera (Herzi Pinki, CC BY-SA 3.0). La terra del gioco è un po' più chiara e rosata della foto: si rifinisce con i materiali della Tappa 2.
- `docs/screenshots/realismo/tappa1/confronto-grass.jpg` — Club del giardino a mezzogiorno, sole da destra e ombra morbida del giocatore, contro campi in erba veri (John Phelan, CC BY-SA 3.0). Il prato del gioco è più chiaro e giallastro: colore di base da rivedere in Tappa 2.
- `docs/screenshots/realismo/tappa1/confronto-indoor.jpg` — Palazzetto di sera con luce a soffitto e striscioni illuminati, contro una sala coperta vera con giocatore (Seyhan668, CC BY-SA 4.0). Il gioco è un palazzetto notturno (scelta nostra); la luce artificiale e l'occlusione danno volume a spalti e fondo.

Schermate intere: `docs/screenshots/realismo/tappa1/{prima,dopo}-{hard,clay,grass,indoor}-alta.png` (1280×720). Foto originali ridimensionate a 1280 px: `docs/screenshots/realismo/riferimenti/{hard,clay,grass,indoor}.jpg`.

### File toccati in Tappa 0–1

`src/config.ts`, `src/main.ts`, `src/render/{sky,venue,post,quality,aaa,scene,ball,crowd}.ts`, `src/render/postprocessingShim.ts` (nuovo), `src/types/n8ao.d.ts` (nuovo), `src/ui/menu.ts`, `vite.config.ts`, `package.json`, `package-lock.json`, `public/sky/{day,dusk,sunset}.hdr` (nuovi) e `night.hdr` invariata, `tests/{quality,aaa,menu,sky}.test.ts`, `assets/CREDITS.md`, `docs/REALISMO-TAPPE.md` (nuovo), `docs/screenshots/realismo/**`.

### Come rifare le misure

- Sviluppo: `npm run dev` (porta 5173). URL: `/?avvio=1&qualita=alta&vista=lontana&superficie=hard|clay|grass|indoor` (`qualita=bassa|media|alta|ultra`).
- In pagina: `window.renderer`, `window.scene`, `window.camera`, `window.post` sono esposti per le misure; il pannello telefono si chiude con `document.querySelector('#pair').classList.add('collapsed')`.

---

---

## Tappa 2 — Materiali e campo (A6) (25/12)

### Prima: `npm ci` in un clone pulito

- Aggiunto `.npmrc` con `legacy-peer-deps=true`: `n8ao@2.1.2` dichiara il peer opzionale `postprocessing`, che vuole `three < 0.188`; quel peer non viene mai importato (`vite.config.ts` lo sostituisce con `src/render/postprocessingShim.ts`).
- Prova su un albero pulito di questo commit (`git archive` in una cartella vuota, senza `node_modules`): `npm ci` aggiunge 67 pacchetti in 5 s (0 errori, 0 vulnerabilità), `npm run build` pulito (uscita 0), senza flag aggiuntive.

### A6 — Spazio attorno al campo

- **Recinzione e limiti per stadio** (`src/config.ts`): `COURT.runBack` / `COURT.runSide` = 9,75 / 6,4 (terra), 8,23 / 6,5 (erba), 9,0 / 5,8 (cemento), 8,23 / 4,6 (indoor); `courtWorld(surface)`; `COURT.tarpGap = 1,2 m` (teloni dentro il muro di cinta); `PLAYER.space[surface]` = `xMin` −18 (terra −19), `zLimit` 7,5 (almeno 0,8 m dal telone: il telone sta a |z| 10,1 / 10,7 / 10,8 / 8,85); `spaceOf(surface)`.
- **Catino per pianta** (`src/render/bowlPlan.ts`): `INNERS` = ovale 20,9 × 11,3, ottagono 21,6 × 11,9, rettangolo 20,1 × 12,0, ferro di cavallo 20,1 × 10,05; `innerOf()`, `insideBowl()`; adeguati `bowl.ts`, `club.ts`, `garden.ts`, `nature.ts` e `court.ts` (la texture del campo ha l'altezza dello stadio: stessi pixel al metro su tutti e due gli assi).
- **Movimento automatico** (`src/sim/autoMove.ts`, `ai.ts`, `match.ts`, `rally.ts`): `planStance` (ex `planShortStance`): palle corte come prima; altrimenti resta in casa se l'altezza d'arrivo è fra 0,6 e 1,9 m, sennò arretra a passi di 0,3 m fino al primo appoggio comodo in `[xMin, casa]` (in due giocatori il Posto 2 arretra fino a `-xMin`); previsione estesa a ±22 m; l'IA usa lo `zLimit` del suo stadio, il limite dei suoi bersagli resta ±5,2 m. Nuovo `tests/space.test.ts`: palla profonda bassa → arretra; palla angolata con effetto → oltre la linea del doppio; limiti in tutti e quattro gli stadi.
- **Teloni** (`src/render/tarps.ts`, nuovo): vele con pieghe, grinze e sventagliatura (spostamento dei vertici + normali generate), `sheen` sul tessuto, montanti e binario in acciaio spazzolato con `anisotropy`; seguono `loop(plan, -1,2)` (ovale, ottagono, rettangolo). Nessun telone indoor: lì la linea è virtuale.
- **Disposizione** (`src/render/courtsideLayouts.ts`, `courtsideKit.ts`, `courtside.ts`): tutto ricostruito dalla linea del telone. Dentro la recinzione, entro 1 m dal telone: panchine ai lati della rete (x 2,6 su cemento, 3,4 altrove) a `tz − 0,55`, ombrelloni 1,15 m oltre la panchina, raccattapalle a x −1,0, giudici di linea a x −3,2 e dietro la riga di fondo (14,5, 0), 4 cartelloni perimetrali, borse accanto alle panchine. Dietro il telone: fioriere, palme, monstere, telecamere (cemento 20,1; terra 20,95; erba e indoor 19,45; la seconda telecamera è lo specchio). Sedia arbitro a `tz − 0,8`. `tests/courtside.test.ts` riscritto (8 test): nessun arredo nei corridoi di corsa, ogni arredo dentro il muro di cinta (`insideBowl`), quelli dentro il telone entro 1 m dal telone.
- **Vicina** (`src/render/cameras.ts`): quando il giocatore arretra fino al telone la telecamera si ferma davanti al telone e sale (0,35 m per metro mancante) scostandosi un poco; test dedicato in `tests/cameras.test.ts`.
- **Ombra di contatto per ogni arredo** (`contactShadow.ts`, `addContactShadows`): un solo `InstancedMesh` con lo stesso gradiente radiale, 1 chiamata di disegno in più per l'intero stadio (panchine, ombrelloni, fioriere, palme, monstere, telecamere, raccattapalle, cartelloni, giudici, borse).

### Materiali

- **Base CC0 + nostre maschere (cemento)**: `public/textures/ground/asphalt-{diff,nor,rough}.ktx2` da Poly Haven *Asphalt Floor* (CC0, vedi `assets/CREDITS.md`), 1024 px, ETC1S per colore e ruvidità, UASTC per le normali, mipmap incluse: 1,67 MB in tutto (i JPG 2K di partenza pesano 12,7 MB). Il transcoder è quello incluso in three.js 0.188.0, copiato in `public/basis/` (0,57 MB). `src/render/floorDetail.ts` (nuovo) applica la base con `KTX2Loader` al campo di cemento e indoor: la luminanza della foto moltiplica il campo dipinto (seconda scala di UV, piastrella da 3 m), le normali e la ruvidità sono quelle vere; via la vecchia grana procedurale 128 px (si leggeva come un motivo). Indoor: pavimento `MeshPhysicalMaterial` con clearcoat leggero e riflessi morbidi della sala. Se KTX2 manca, resta il campo dipinto.
- **Mappa di stato legata agli appoggi veri** (`src/render/stateMap.ts`, nuovo; `tests/stateMap.test.ts`, 4 test): texture RGBA 256×128 in metri sul mondo del campo — R passi, G scivolate, B rimbalzi. `main.ts` la stampa dagli appoggi veri (un segno ogni ~0,32 m di corsa, per entrambi i giocatori), a fine scivolata (striscia) e a ogni rimbalzo; il materiale del campo la legge nello shader (albedo e ruvidità). Decadimento lento; caricamento alla scheda grafica al massimo 5 volte al secondo e solo quando ci sono segni nuovi. **Taratura del 25/12 (dopo la seconda verifica a schermo)**: in `floorDetail.ts` tutti i numeri della mappa stanno in un solo blocco `LOOK`, per tipo di segno: raggio (0,30 / 0,18 / 0,21 m), forza (0,55 / 1 / 1), peso nel colore (0,30 / 0,45 / 0,42) e variazione di ruvidità (+0,08 / −0,06 / 0). `STATE_GAIN` (cemento 1, indoor 2) raddoppia i pesi dello shader indoor: il pavimento lucido riflette gran parte della sala, quindi lo stesso scurimento di vernice si vede molto meno; lo shader riceve i pesi già moltiplicati per il guadagno. La ruvidità cambia poco perché l'effetto lucido forte della scivolata annullava lo scurimento indoor; `PAINT_FLOOR` 0,08 evita il nero pieno dove i segni si sovrappongono. `stateMap.ts`: decadimento 0,8 / 1,4 / 1,2 al secondo (un segno pieno sparisce in 3–5 minuti). La texture resta 256×128 (una prova a 512×256 faceva fallire il test della scivolata).
- **Colori meno saturi**: palette di `court.ts` (cemento blu ardesia e contorno terracotta spenta; indoor ardesia e blu-grigio), tinte di `nature.ts` (terra più scura e meno salmone, prato più verde e meno giallo), strisce d'erba e segni sulla terra più tenui.
- **Materiali fisici**: teloni e ombrelloni `sheen`; panchine `clearcoat`; ferro dei cartelloni, montanti dei teloni, pali della rete e nastro `anisotropy` / `sheen`. Le telecamere scansionate restano in metallo normale: il loro GLB non ha tangenti UV valide e con l'anisotropia uscivano pixel NaN che il bloom allargava a un bagliore bianco su mezzo schermo.
- **Rete** (`net.ts`): maglia in `alphaTest` da vicino (corde nitide, scrive la profondità, niente ordinamento), velo trasparente da lontano, con passaggio fra 9 e 14 m dalla rete: da lontano le corde sono più sottili di un pixel e un test binario le farebbe sparire o diventare un muro nero. Texture 512 px, corde 9 px; filtro anisotropo 8 su campo, segnature, KTX2 e rete.

### Misure (stesse condizioni della Tappa 1: Edge headless, 1280×720, alta, Lontana)

| Stadio | Chiamate | Triangoli | Texture | Programmi | Scaricato MB |
| --- | --- | --- | --- | --- | --- |
| Grande catino (`hard`) | 135 → 136 | 451.871 → 465.998 | 143 → 145 | 100 → 110 | 19,11 → 19,89–21,73 |
| Arena antica (`clay`) | 130 → 132 | 390.165 → 409.888 | 135 → 137 | 92 → 100 | 24,66 → 25,08 |
| Club del giardino (`grass`) | 131 → 133 | 391.903 → 401.443 | 140 → 141 | 90 → 100 | 24,53 → 24,95 |
| Palazzetto (`indoor`) | 139 → 143 | 403.641 → 411.022 | 140 → 148 | 106 → 114 | 18,89 → 20,24 |

| Stadio | fps (2 serie) | Costo render CPU, ms (2 serie) | Heap MB |
| --- | --- | --- | --- |
| Grande catino (`hard`) | 120 / 120 | 2,90 / 2,22 | 65–66 |
| Arena antica (`clay`) | 110,8 / 119 | 3,05 / 2,22 | 60–71 |
| Club del giardino (`grass`) | 120 / 112,5 | 3,11 / 3,54 | 61–62 |
| Palazzetto (`indoor`) | 112,5 / 120 | 3,78 / 2,39 | 54–60 |

- **Chiamate**: +1/+4 (teloni, ombre di contatto degli arredi, arredi dietro il telone); **triangoli**: +2–5% (veli con pieghe, arredi, catino ovale più ampio); **texture**: +2–8; **programmi**: +8–10 (materiali fisici e shader del campo); **scaricato**: +0,8–2,6 MB (varia con la cache della sessione; `public/` da ~30 a 31,8 MB: KTX2 1,67 MB + transcoder 0,57 MB).
- **fps e costo CPU**: al tetto dell'headless (~120 Hz) e in linea con la Tappa 1.
- **Colori** (media HSV su un ritaglio centrale del campo in Lontana): cemento saturazione 65,3% → 49,9%, RGB medio (53, 107, 151) → (61, 96, 120); terra 59,9% → 59,7% ma più scura (valore 69,9% → 64,8%, RGB (178, 87, 72) → (165, 82, 67)); erba più verde e meno gialla (RGB (136, 167, 110) → (121, 155, 97), saturazione 34,6% → 37,7%, valore 65,4% → 61,0%); indoor più scuro (valore 46,0% → 41,4%).
- **Console**: nessun errore nuovo. Restano il `favicon.ico` 404 e l'avviso del compilatore D3D dal pacchetto N8AO, già presenti in Tappa 1.
- `npm test`: **218 su 218** (`tests/diet.test.ts` non toccato; nuovi `tests/space.test.ts` e `tests/stateMap.test.ts`; aggiornati `courtside`, `cameras`, `movement`, `venue`, `shots`). `npm run build`: pulito.

### Confronto con foto vere

- `docs/screenshots/realismo/tappa2/confronto-{hard,clay,grass,indoor}.jpg` — vista Lontana a sinistra, foto vera a destra (le stesse foto della Tappa 1).
- `docs/screenshots/realismo/tappa2/confronto-vicina-{hard,clay,grass,indoor}.jpg` — vista Vicina a sinistra, stessa foto a destra.
- Schermate intere 1280×720: `docs/screenshots/realismo/tappa2/{dopo,vicina}-{hard,clay,grass,indoor}-alta.png`; tutte e otto rifatte dopo la revisione del codice (commit `f870a53`) e di nuovo dopo la taratura della mappa di stato (25/12); confronti ricostruiti con esse.

Cosa si vede: **cemento** opaco e pulito, senza la grana a motivo di prima, blu e terracotta spenti, teloni con pieghe e montanti; **terra** più scura e meno rosata, con rastrellature e usura, ma ancora più arancione e "pulita" della foto vera; **erba** più verde e profonda, strisce appena percettibili, ancora più chiara del prato vero; **indoor** ardesia più scura e meno blu, con riflessi morbidi sul pavimento (la foto vera è una sala diurna in terra battuta: il Palazzetto resta notturno per scelta).

### Verifica della mappa di stato (a schermo, 25/12)

- **Come**: partita giocata nel browser in sviluppo (Lontana, alta, 1280×720). Un telefono finto, solo in sviluppo (`window.link.status` risponde «Posto 1 collegato»), fa muovere il giocatore con il movimento automatico vero, scivolate comprese; i colpi passano da `window.swing` (la stessa strada di un colpo del telefono). Dopo lo scambio la partita viene fermata in attesa di servizio (nessun colpo in arrivo), si ferma l'eventuale replay automatico appena partito (`window.cam.stopReplay()`) e si scattano due schermate nella stessa scena: una con la mappa di stato, una con la mappa azzerata (la texture del campo riportata a zero). La differenza fra le due è quello che la mappa fa vedere a schermo. I punti proiettati sotto la barra in basso (comandi e qualità) sono esclusi dai conteggi.
- **Cemento** (23 s di scambio: 7 colpi dell'umano, 5 dell'avversaria, 3 scivolate, 10 rimbalzi, 21 m di corsa laterale + 2 m in avanti): la mappa contiene 611 celle di passi (valore massimo 250), 46 di scivolate (240), 19 di rimbalzi (214). Calo di luminosità fra le due schermate, sui punti della mappa proiettati a schermo (livelli su 255):

| Segno | Punti | Minimo | Mediano | Massimo |
| --- | --- | --- | --- | --- |
| Passi | 24 | 8,5 | 15,7 | 50,5 |
| Scivolate | 5 | 20,2 | 35,4 | 56,0 |
| Rimbalzi | 5 | 9,8 | 13,5 | 16,0 |

  Per zone: campo 10.452 pixel più scuri (media −5,9, massimo −22,0; 4.366 oltre −6); fascia dietro la linea di fondo 8.077 pixel (media −13,2, massimo −56,0; 5.373 oltre −6).
- **Palazzetto** (23 s: 7 colpi, 3 dell'avversaria, 2 scivolate, 9 rimbalzi, 23 m di corsa laterale + 6 m in avanti): 822 celle di passi (250), 14 di scivolate (194), 20 di rimbalzi (238). A schermo:

| Segno | Punti | Minimo | Mediano | Massimo |
| --- | --- | --- | --- | --- |
| Passi | 24 | 10,3 | 15,8 | 47,0 |
| Scivolate | 2 | 8,2 | 14,8 | 14,8 |
| Rimbalzi | 4 | 14,9 | 19,4 | 19,6 |

  Delle 5 celle di scivolate più forti solo 2 cadono su pavimento scoperto: le altre sono vicine alla linea di fondo, in parte sotto la barra in basso. Per zone: campo 11.320 pixel più scuri (media −7,9, massimo −47,0; 5.839 oltre −6); fascia di fondo 7.110 (media −5,3, massimo −15,9; 2.245 oltre −6).
- **File**: `docs/screenshots/realismo/tappa2/mappa-stato-{hard,indoor}.png` (la mappa dopo lo scambio: rosso = passi, verde = scivolate, blu = rimbalzi, colori ×2,2), `docs/screenshots/realismo/tappa2/confronto-stato-{hard,indoor}.jpg` (dall'alto: con la mappa, senza mappa, differenza ×10; cemento: fascia dietro la linea di fondo; indoor: metà lontana con la traccia del giocatore lontano).
- **Cosa si vede davvero**: dopo la taratura i segni si leggono a occhio nella vista Lontana in tutti e due gli stadi: scie scure lungo la corsa (l'anello dell'avversaria e la colonna dietro la linea di fondo del giocatore), strisce di gomma delle scivolate (calo 20–56 livelli sul cemento, 8–15 indoor) e macchie tonde dei rimbalzi (10–16 sul cemento, 15–20 indoor), visibili anche nella schermata intera (1280×720). Prima della taratura i rimbalzi pesavano 0,05 nel colore (1–2% a schermo) e non si distinguevano, le scivolate davano 5–6 livelli indoor e l'effetto lucido le schiariva; la prova indoor dava un calo medio di 3 livelli. Limiti: i rimbalzi restano macchie morbide piccole; i segni vicini alla linea di fondo in parte cadono sotto la barra in basso della vista Lontana; i numeri vengono da un solo scambio simulato per stadio e variano con la durata e con dove cadono i segni.

### File toccati in Tappa 2

`src/config.ts`, `src/main.ts`, `src/sim/{ai,autoMove,match,rally}.ts`, `src/render/{bowl,bowlPlan,club,garden,court,nature,net,cameras,courtside,courtsideKit,courtsideLayouts,contactShadow}.ts`, nuovi `src/render/{tarps,floorDetail,stateMap}.ts`, `public/textures/ground/*.ktx2` (nuovi), `public/basis/*` (nuovi), `.npmrc` (nuovo), `tests/{space,stateMap}.test.ts` (nuovi), `tests/{courtside,cameras,movement,venue,shots}.test.ts`, `docs/REALISMO-PIANO.md` (aggiornamento 25/12 sera), `assets/CREDITS.md`, `docs/REALISMO-TAPPE.md`, `docs/screenshots/realismo/tappa2/**`.

### Non verificato

- La mappa di stato è verificata a schermo con lo scambio simulato descritto sopra (schermate ferme, con e senza mappa, dopo la taratura del 25/12); resta il limite che i numeri vengono da un solo scambio simulato per stadio e non da un incontro intero. Non è stata provata con un telefono vero che gioca.
- Vicina col giocatore addosso al telone: coperta dal test delle telecamere, non da una schermata nel browser.
- KTX2 provato solo in Edge su questa macchina (ANGLE D3D11); senza supporto alle texture compresse resta il campo dipinto.
- Nessuna prova su TV o telefono fisici.

---

## Tappa 3 — Telecamera e regia (25/12)

### Cosa è cambiato

- **Regia TV automatica** (`src/render/director.ts`, nuovo; si usa da sola in partita):
  - `serve` → `bassa` (bassa laterale che aspetta con il battitore); `serveFlight` → `alta` (alta dietro il fondo: serve e volo); `rally` → `spalla` (spalla bassa: tutto lo scambio); `dead` / `over` → resta l'inquadratura (ci pensa il replay automatico).
  - **Nessun taglio dentro lo scambio**: la regia cambia solo fra le fasi, mai quando la palla è in gioco.
  - Il taglio verso la `bassa` prima del servizio aspetta almeno 0,8 s dall'ultimo taglio (`RENDER.tv.minHold`): let e falli brevi non fanno sfarfallio. I tagli del servizio e del ritorno sono immediati.
  - In partita la regia è attiva di serie. Tasto **0** (o **T**), o pulsante **«Regia TV»** nella barra viste, per tornare alla regia TV; tasti **1–4** / **C**, o `?regia=manuale` / `?vista=…`, per le viste fisse di prima. `?tv=alta|bassa|spalla` blocca una inquadratura TV (solo per misure e schermate).
- **Modello di telecamera TV** (`TvCamera` in `src/render/cameras.ts`, costanti in `RENDER.tv` di `src/config.ts`): tre inquadrature da ripresa vera, valide su tutti e quattro gli stadi:
  - `alta` — alta fissa dietro la linea di fondo vicina, sulla linea di centro (x −30, y 8, z 0). Non si sposta mai: segue la palla con una piccola panoramica (0,18 in x, 0,15 in z, 0,05 in y) e allarga il campo visivo da 22,5° a 24° quando la palla è dalla parte vicina. Smorzamento: panoramica 0,45 s, campo visivo 0,6 s.
  - `bassa` — bassa laterale a 1,00 m d'altezza accanto alla rete (x 0,9, z −8,3; davanti al telone in tutti e quattro gli stadi), guarda il battitore (campo visivo 24°, smorzamento 0,3 s).
  - `spalla` — spalla bassa dietro il giocatore vicino (6,2 m dietro, 1,9 m d'altezza, 0,3 m di lato, campo visivo 46°): lo inquadra dalla testa ai piedi per circa un terzo dell'altezza dello schermo. Segue il giocatore con smorzamento 80 ms sulla posizione e 0,22 s sullo sguardo; riusa la regola A6 del telone (si ferma davanti al telone, sale e accorcia lo sguardo).
  - Movimenti smorzati indipendenti dal frame rate (esponenziale con costante di tempo); `cut()` è un taglio netto; `kick()` è il leggero scuotimento all'impatto del colpo (al massimo 0,08°, sparisce in ~0,4 s; più forte per palle veloci, 0,4–1,0 di intensità).
- **TV pulita** (`tvUiHidden` in `src/ui/hud.ts`, classe `body.tv` in `src/style.css`): mentre si gioca (menu chiuso) spariscono barra in basso con viste e suggerimenti, pannello/«Telefono» e orologio del punteggio. Restano tabellone, velocità del colpo e messaggi («Buono»). Tasto **H** (o `?comandi=1`) li mostra e li richiude; con un menu aperto (inizio, pausa, fine) tornano sempre.
- **Interfaccia**: `index.html` ha il pulsante «Regia TV» nella barra viste e il suggerimento aggiornato («0 regia TV · H comandi»). `src/main.ts` collega regia, telecamera, tasto H e scuotimento; in sviluppo `window.cam` espone anche `regia`, `setRegia`, `tv`, `director`.
- **Test**: `tests/cameras.test.ts` +3 (inquadratura `alta` su tutti e 4 gli stadi con la palla agli estremi, `spalla`/`bassa`, smorzamento/cut/scuotimento), `tests/director.test.ts` nuovo (3: fasi, nessun taglio nello scambio, attesa `minHold` e reset), `tests/hud.test.ts` +1 (`tvUiHidden`). `tests/diet.test.ts` non toccato.

### Misure «prima» / «dopo»

Metodo: stesse condizioni della Tappa 2 — Edge headless, 1280×720, alta, `?avvio=1&qualita=alta&superficie=…`; «prima» con il vecchio default (vista Lontana fissa, HUD completo), «dopo» con `&tv=alta` (inquadratura larga dell'intero stadio, la più simile a Lontana; le misure dello scambio sono righe a parte sotto).

| Stadio | fps prima | fps dopo (2 serie) | CPU ms prima | CPU ms dopo (2 serie) | Chiamate | Triangoli prima → dopo | Texture | Programmi | Heap MB dopo | Scaricato MB dopo |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Grande catino (`hard`) | 105,4 | 10,0* / 103,4 | 3,2 | 3,1 / 4,4 | 135 | 465.998 → 465.830 | 143 | 110 | 75 / 53,4 | 21,56 |
| Arena antica (`clay`) | 109,3 | 9,9* / 96,9 | 3,4 | 3,2 / 3,3 | 133 | 409.888 → 413.261 | 136 | 100 | 59 / 55,9 | 24,92 |
| Club del giardino (`grass`) | 105,7 | 99,8 / 106,1 | 4,1 | 2,9 / 2,3 | 131 | 401.443 → 400.213 | 140 | 100 | 56,1 / 56,0 | 24,79 |
| Palazzetto (`indoor`) | 103,0 | 109,7 / 100,9 | 3,4 | 3,3 / 2,6 | 141 | 411.022 → 406.742 | 146 | 114 | 57,6 / 52,3 | 21,34 |

\* Prima serie: hard e clay sono scese a ~10 fps per carico della macchina in quel momento (la stessa pagina, rifatta nella seconda serie, sta a 103 e 97 fps). La seconda serie (pulita) sta fra 96,9 e 106,1 fps, in linea con «prima» (103–109). Obiettivo 60 fps rispettato.

- **Chiamate, triangoli, texture, programmi**: la telecamera TV non aggiunge geometria né chiamate. Chiamate e triangoli cambiano solo per quello che l'obiettivo inquadra (`alta` vede più campo e meno spalti laterali: triangoli fra −1,0% e +0,8%); texture e programmi sono quelli della Tappa 2 (differenze di 1–2 dovute alla sessione). Regia TV viva (hard, in attesa di servizio, quindi `bassa`): 111,8 fps, CPU 2,5 ms, 99 chiamate, 421.387 triangoli (la bassa inquadra meno spalti).
- **Console**: nessun errore nuovo. Resta il solo avviso D3D `X3595` del pacchetto N8AO, già presente dalla Tappa 1.
- `npm test`: **225 su 225**. `npm run build`: pulito.

### Inquadrature misurate (sonde a schermo, 1280×720, hard e indoor uguali)

| Inquadratura | Telecamera (x; y; z) | Campo visivo | Giocatore vicino | Giocatore lontano | Campo in figura |
| --- | --- | --- | --- | --- | --- |
| Lontana (prima) | −45; 17; 0 | 16,5° | 15,4% dell'altezza | — | largo 57,5%, alto 63,6%, tutto dentro |
| TV `alta` | −30; 8; 0 | 22,5–24° | 20,9% | 9,9% | largo 74,0%, alto 54,0%, tutto dentro |
| TV `spalla` | −18,55; 1,9; 1,9 (6,2 m dietro) | 46° | **33,6%** (dentro, testa-piedi) | 6,8% | primo piano: il campo non sta tutto |
| TV `bassa` | 0,9; 1,0; −8,3 (accanto alla rete) | 24° | 25,6% (il battitore) | — | guarda il battitore |

### Verifica della regia (bot che gioca da telefono, 25/12)

- **Come**: partita in sviluppo in regia TV automatica (alta, 1280×720), telefono finto solo in sviluppo (`window.link.status` risponde «Posto 1 collegato») per il movimento automatico, colpi da `window.swing`. Il bot serve e risponde da solo, registra a ogni fotogramma inquadratura, fase, altezza del giocatore vicino, salti della telecamera e visibilità di barra/pannello; si ferma a metà di uno scambio (dopo almeno 22 s) per la schermata.

| Stadio | Durata | Colpi umano / avversaria | Scambio in `spalla` (fotogrammi) | Tagli | Tagli dentro lo scambio | Salti di posizione | Altezza giocatore vicino (min – media – max) | Passo massimo telecamera per fotogramma | Barra nascosta |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Grande catino (`hard`) | 22 s | 7 / 8 | 1.072 | 5 (1 bassa→alta, 4 alta→spalla) | **0** | 0 | 32,0% – 33,7% – 35,0% | 0,345 m | 245/245 in gioco, 11/11 in attesa |
| Arena antica (`clay`) | 22 s | 4 / 5 | 412 | 4 (1 + 3) | **0** | 0 | 31,1% – 33,6% – 35,0% | 0,43 m | 88/88, 12/12 |
| Club del giardino (`grass`) | 22 s | 6 / 6 | 214 | 4 (1 + 3) | **0** | 0 | 33,4% – 35,5% – 40,5% | 0,398 m | 50/50, 3/3 |
| Palazzetto (`indoor`) | 42 s (attesa di uno scambio) | 7 / 8 | 322 | 5 (1 + 4) | **0** | 0 | 33,4% – 34,1% – 38,2% | 0,35 m | 80/80, 3/3 |

- Tutti i tagli cadono su `serve → serveFlight` (bassa → alta) o `serveFlight → rally` (alta → spalla); lo scambio resta sempre in `spalla`, con campo visivo fisso a 46°; nessun salto di posizione fra due fotogrammi consecutivi (movimento smorzato: al massimo 0,43 m per fotogramma).
- In attesa di servizio si vede `bassa`, al servizio `alta`, allo scambio `spalla`. Dopo un punto il replay automatico copre il `dead` e alla ripresa la regia torna da sola sulla bassa.
- **Tasto H** (prova a parte, `alta` bloccata su hard): barra, pannello e orologio nascosti → H → mostrati → H → nascosti di nuovo.

### Confronto con foto vere (gioco a sinistra, foto vera generica a destra)

- `docs/screenshots/realismo/tappa3/confronto-tv-alta.jpg` — TV `alta` (Grande catino, momento del servizio) contro una foto alta dagli spalti di un campo durante un match (Madeleine Ball, CC BY-SA 2.0). Entrambe mostrano l'intero campo con i due giocatori e il pubblico dietro; la nostra è più simmetrica (sulla linea di centro, come la regia vera), la foto è presa dagli spalti di angolo.
- `docs/screenshots/realismo/tappa3/confronto-tv-bassa.jpg` — TV `bassa` (1,00 m accanto alla rete, battitore inquadrato, spalti dietro) contro una foto dal basso all'altezza della rete (Jim, CC BY-SA 2.0). Stessa idea di telecamera bassa vicino alla rete; la foto vera è un campo vuoto di notte con grandangolo, la nostra guarda il battitore.
- `docs/screenshots/realismo/tappa3/confronto-tv-spalla.jpg` — TV `spalla` (giocatore vicino di spalle, testa-piedi, un terzo dello schermo, campo e spalti davanti) contro un primo piano a livello campo di un giocatore in azione (IvanAndreevich, CC BY 3.0). La foto vera è di fianco/fronte (non si è trovata una foto libera da dietro): vale come misura di quanto grande sta il giocatore vicino (35–45% dell'altezza).

Schermate intere 1280×720: `docs/screenshots/realismo/tappa3/dopo-{hard,clay,grass,indoor}-tv.png` (regia TV automatica in scambio, HUD pulito) e `tv-{alta,bassa,spalla}-hard.png` (inquadrature bloccate). Foto di riferimento: `docs/screenshots/realismo/riferimenti/tv-{alta,bassa,spalla}.jpg`.

### File toccati in Tappa 3

`src/config.ts`, `src/render/cameras.ts`, `src/render/director.ts` (nuovo), `src/ui/hud.ts`, `src/main.ts`, `src/style.css`, `index.html`, `tests/cameras.test.ts`, `tests/director.test.ts` (nuovo), `tests/hud.test.ts`, `assets/CREDITS.md`, `docs/REALISMO-PIANO.md`, `docs/REALISMO-TAPPE.md`, `docs/screenshots/realismo/tappa3/**`, `docs/screenshots/realismo/riferimenti/tv-{alta,bassa,spalla}.jpg`.

### Non verificato

- **Video di 20 s giudicato da chi gioca**: non ancora fatto (lo deve guardare il proprietario). Prova breve: `npm run dev`, partire, giocare qualche punto in regia TV e guardare i tagli (bassa in attesa, alta al servizio, spalla allo scambio); provare i tasti 0 e H; rifare la stessa cosa con un telefono vero.

### Revisione dopo la prova del proprietario (25/12 notte)

- **Regia TV opzionale** (`src/main.ts`, `index.html`): di serie una sola vista fissa scelta dal giocatore (tasti 1–4 / C; all'avvio Lontana). La regia TV si accende con **0** (o T), il pulsante «Regia TV» (che ora accende e spegne) o `?regia=tv`; `?tv=alta|bassa|spalla` blocca una inquadratura TV. La «TV pulita» (`body.tv`) vale solo in regia TV: con le viste fisse barra e suggerimenti restano visibili come prima. Suggerimento: via «H comandi».
- **Rete riportata a quella di prima della Tappa 2** (`src/render/net.ts` = commit `b4696c2`): griglia di corde spesse, nastro, pali; griglia, nastro e pali si flettono con la pallina. `netView.setDistance` e il velo trasparente sono stati tolti; commento di `court.ts` aggiornato.
- **Verifiche**: `npm test` 225/225, `npm run build` pulito. Nell'anteprima (porta 5180): regia `manuale`, vista Lontana attiva, pulsante «Regia TV» spento, barra visibile.
- **Non verificato**: la flessione della rete a schermo durante un impatto (ripresa dal codice di prima, `netMotion.ts` non toccato); nessuna prova con telefono vero.
- Il piano per il salto di livello chiesto dal proprietario (persone e ambiente come nel video) è in `docs/REALISMO-VIDEO.md`.
- Nessuna prova con telefono o TV fisici: i bot usano un telefono finto e colpi da `window.swing`.
- L'altezza del giocatore è misurata sulla sagoma (testa a 1,80 m, piedi a 0 m), non sul modello animato.
- In `bassa` il giocatore lontano resta fuori dal campo: è voluto (guarda il battitore), ma va sentito giocando se il taglio al servizio va bene.
- Le posizioni delle telecamere sono state fissate su un riferimento geometrico e sulle foto, non misurate su una ripresa TV vera.

---

## Tappa 4 — Immagine: il Circolo dei Pini (DOCUMENTO-REALTA § 1, § 2.1, § 9) (26/12)

La terra non è più l'«Arena antica» da stadio: è un circolo in terra rossa come quelli veri. Una tappa, un confronto a occhio: qui sotto cosa è cambiato, le schermate e i limiti.

### Cosa è cambiato

- **Superficie** (`public/models/nature/ground-clay.glb`, `src/render/nature.ts`, `tools/build_ground.py` nuovo): Poly Haven **Red Sand** di Rohit Seervi (CC0, https://polyhaven.com/a/red_sand), sabbia rossa fine con impronte e tracce; JPG 2K → WebP (2048 / 1024 / 1024) in un GLB da **0,44 MB** (prima 1,03 MB, Red Dirt Mud 01), compresso con `npx gltfpack -cc -kn`. Piastrella ogni **2,4 m** (prima 1,5 m), tinte nuove: campo (1,55 / 0,92 / 0,86), bordo (1,25 / 0,78 / 0,74), esterno (0,72 / 0,46 / 0,44).
- **Pianta nuova `club`** (`src/render/bowlPlan.ts`, `venues/types.ts`): rettangolo di 4 lati dritti, senza tribune. Stesso spazio attorno al campo di prima (`INNERS.club = INNERS.octagon = 21,6 × 11,9`), quindi campo, teloni, movimento giocatori e telecamere non cambiano. `loop('octagon')` resta nel codice ma nessuno stadio lo usa più.
- **Muretto** (`src/render/bowl.ts`, ramo `plan === 'club'`): muro basso di 1,05 m in intonaco chiaro con copertina in pietra, tutto attorno al campo, con i cartelloni stampati del circolo («CIRCOLO DEI PINI», «TERRA ROSSA», «FAIR PLAY», «TENNIS CLUB»). Nessuna tribuna, nessuna seggiola.
- **Spettatori a bordo campo**: 29 posti in piedi dietro il muretto (9 dietro il fondo lontano, 6 dietro la camera, 7+7 sui lati lunghi). In qualità alta sono 29 persone 3D scannerizzate vere (le stesse `public/models/people/*.glb` degli altri stadi), in bassa i cartoncini. Niente folla da stadio.
- **Pini veri con ombre** (`src/render/pines.ts`, nuovo; `public/models/nature/pine-tree-a.glb` e `pine-tree-b.glb`, 1,17 e 1,20 MB, 19.392 triangoli ciascuno): due pini **CC0** generati con **EZ-Tree** (MIT, Daniel Greenheck — https://github.com/dgreenheck/ez-tree, preset «Pine Large» e «Pine Medium»), esportati dal sito con `tools/ez-export.mjs`, texture PNG 2K diventate WebP 1024 con `tools/glb-webp.py`, geometria compressa con `gltfpack`. 17 pini in tutto: due «eroi» dietro gli angoli del fondo lontano (ombre sui angoli del campo), tre dietro la casetta, cinque per lato lungo, due agli angoli vicini. Un `InstancedMesh` per parte (tronchi e cartoncini di foglie), `castShadow` acceso: le chiome fanno ombra vera sulla terra, con il bordo delle foglie ritagliato dall'`alphaTest`. Dalla revisione del 26/12 qui sotto l'ombra è accesa solo ai 6 pini vicini al campo.
- **Casetta coi coppi** (`src/render/tilehouse.ts`, nuovo): padiglione basso in intonaco crema (6,4 × 11 m, gronda 4,15 m, colmo 6,9 m) dietro il fondo lontano, tetto a due falde in **coppi** (texture dipinta a file di tegole con luce e ombra, 256 px, ripetuta ogni 0,9 m), timpani, comignolo, persiane verdi, porta, veranda sul lato campo con pilastri, trave e pensilina inclinata di coppi. *(Dal 26/12 la casetta è fuori scena: vedi «Terra: spalti verdi e giardino mediterraneo».)*
- **Teloni verdi**: `TARPS.clay` ora è il verde circolo (0x1e4631, sheen 0x9fc0a2, pali 0x3b463d).
- **Luce del pomeriggio** (`public/sky/afternoon.hdr`, `src/render/sky.ts`): Poly Haven **Qwantani Late Afternoon** (2K, 6,04 MB, CC0) al posto di Belfast Sunset; sole misurato nella foto a azimut 36,1°, elevazione 19,25°; cielo ruotato di −18,9° (sole a 55°), luce chiave a 55° / 33° con colore caldo 0xffe0b4, intensità 3,3, esposizione 0,92. Nebbia 0xe6c9a2. `SkySpec.shadow` nuovo: per la terra la telecamera d'ombra passa da 36 × 28 m a **40 × 62 m** (`halfW 20, halfH 31`), così entrano le chiome dei pini oltre il muretto; negli altri stadi resta quella di prima (`src/render/venue.ts`).
- **Sfondo terra** (`src/render/backdrop.ts`): via le montagne a punta e il villaggio; restano colline basse lontane e due filari di alberi verdi dietro i pini (colori del pomeriggio).
- **Arredi da circolo**: panche di legno (via la panca di pietra dell'Arena antica), seggiola arbitro verde con tinta calda 0xffe9d2, ombrelloni color crema.
- **Ogni stadio resta unico** (`tests/venue.test.ts`, nuovo test): nomi, piante, insiemi di elementi caratteristici, muri, forma delle tribune, kit da campo, colori del pubblico e orbite del replay sono tutti diversi fra i quattro stadi; terra ed erba non condividono nessun elemento caratteristico.

### Verifiche

- **Schermate** (1280×720, qualità alta, Edge headless con `tools/shot.mjs`, nessun errore di pagina; giocatori Grab3D di serie, come da commit `d60e8a4`): `docs/screenshots/realismo/tappa4/dopo-clay-tv-alta.png` (regia TV alta), `dopo-clay-lontana.png`, `dopo-clay-vicina.png`; prima: `prima-clay-lontana.png`.
- **Confronto con foto vere** (gioco a sinistra, foto vera a destra, 960 × 540 ciascuna): `confronto-pines-club.jpg` (vista Vicina contro la foto del circolo di Kolbnitz, Kmarka, CC BY-SA 3.0) e `confronto-pines-ombre.jpg` (regia TV alta contro i campi in terra del Franjo Punčec Tennis Club di Čakovec, Silverije, CC BY-SA 4.0 — ombre di conifere sulla terra e teloni verdi). Foto intere in `docs/screenshots/realismo/riferimenti/pines-club.jpg` e `pines-shadows.jpg`.
- **Cosa si vede davvero**: il campo è circondato da un muretto chiaro con i cartelloni del circolo, teloni verdi, una casetta bassa coi coppi e pini veri; le ombre delle chiome cadono sulla terra e sugli angoli del campo; dietro il muretto ci sono poche persone vere in piedi, non una tribuna. La terra è sabbia rossa fine, meno ripetitiva di prima.
- **Cosa sembra ancora finto rispetto alla foto vera**: la terra del gioco è più rosata e uniforme (la foto vera è rosso-arancio, con chiazze e scuffiate più marcate); l'usura dietro la riga di fondo ora c'è ma è dipinta e identica a ogni partita; i pini EZ-Tree sono conifere a punta, non pini marittimi a ombrello; la casetta ha una facciata sola e piatta (la vera ha veranda, finestre grandi, tettoia); il pubblico a bordo campo è fermo e uguale a quello degli altri stadi.
- `tests/diet.test.ts` passa (i due pini aggiungono 2,37 MB di GLB; il terreno terra scende di 0,56 MB; il cielo scende di 0,52 MB: `afternoon.hdr` 5,76 MB al posto di `sunset.hdr` 6,28 MB).
- `npm test`: **229 su 229** (nuovi `tests/pines.test.ts`, test unicità stadi in `tests/venue.test.ts`; aggiornati `venue`, `courtside`, `sky`). `npm run build`: pulito.

### Revisione del 26/12: usura dietro le righe e rastrellature meno dritte

- **Usura dipinta dietro le righe di fondo** (`src/render/court.ts`, ramo `clay` di `drawMarkings`): solo fuori dal campo, fino a ~3,3 m dietro ogni riga di fondo, una fascia di terra consumata con chiazze chiare asciutte e chiazze scure calpestate, scivolate con i due binari delle scarpe (solco scuro, cresta chiara e polvere attorno), tacchetti e impronte con bordo chiaro, più fitti al centro e agli angoli. La linea bianca resta sopra l'usura.
- **Rastrellature** (`drawMarkings`, `clay`): via le 340 strisce rettilinee; ora 24 passate larghe e morbide del tappeto a strascico che curvano piano, 460 tratti sottili di spazzola corti, spezzati, ondulati e di forza diversa, 34 archi di virata. Tutto sopra il piano fotografico di sabbia rossa.
- **Verifica a occhio**: nelle schermate rifatte `dopo-clay-tv-alta.png`, `dopo-clay-lontana.png` e `dopo-clay-vicina.png` si vedono le rastrellature ondulate su tutto il campo e, dietro la riga di fondo vicina, la fascia chiara consumata con le scivolate e le impronte. I confronti `confronto-pines-club.jpg` e `confronto-pines-ombre.jpg` sono stati ricostruiti con le schermate nuove. L'usura è dipinta nella texture: non cambia con la partita.

### Revisione del 26/12: ombra solo ai pini vicini al campo

- **Chi proietta l'ombra** (`src/render/pines.ts`): `Spot` ha un campo `shadow?: boolean`; lo hanno solo **6 pini dei 17**: i due «eroi» dietro gli angoli del fondo lontano `(25.9, 9.8)` e `(26.2, −9.9)` e i quattro del lato lungo `+z`, quello da cui arriva la luce del pomeriggio (chiave ad azimut 55°): `(14.5, 17.6)`, `(6.2, 18.8)`, `(−2.4, 17.2)`, `(−10.6, 18.6)`. Gli altri 11 (lato destro `−z`, dietro la casetta, angoli vicini alla telecamera) hanno `castShadow = false`: la loro ombra cade lontano dal campo o dietro la casa e nella mappa d'ombra raddoppiavano soltanto i triangoli.
- **Gruppi separati**: per ogni tipo di pino e ogni parte (tronchi, foglie) ci sono ora due `InstancedMesh`, `pine-<tipo>-<parte>-cast` (pini vicini, con ombra) e `pine-<tipo>-<parte>-far` (pini lontani, senza ombra): 8 meshes invece di 4. La scena disegna ancora tutti e 17 i pini; la mappa d'ombra ne disegna 6 invece di 17. Larghezza della chioma e tonalità di ogni pino sono le stesse di prima (l'indice di variazione resta quello dentro il proprio tipo).
- **Test** (`tests/pines.test.ts`, nuovo test): 6 pini con ombra (fra 4 e 8), i due «eroi» e i 4 del lato `+z` proiettano, lato destro, pini dietro la casa e angoli vicini no; il codice usa meshes separati per vicini e lontani e `castShadow` segue il gruppo.
- **Verifica a occhio**: schermata TV `alta` della terra (1280×720, qualità alta) rifatta dopo la modifica e confrontata con `docs/screenshots/realismo/tappa4/dopo-clay-tv-alta.png`: le ombre delle chiome sulla terra e dietro la riga di fondo sono le stesse (stesse posizioni e stesse forme). La schermata in deposito non è stata sostituita perché l'immagine non cambia.

### Misure (Tappa 4, 26/12: prima e dopo pini e casetta)

Metodo: stesse condizioni delle Tappe 1–3 — Edge headless (`--headless=new`, ANGLE D3D11, GPU **Qualcomm Adreno X1-45**), finestra 1280×720, `pixelRatio` 1, `?avvio=1&qualita=alta&vista=lontana&superficie=clay`, pannello telefono chiuso, 2 serie da 120 fotogrammi `requestAnimationFrame`, 2 serie da 22 giri di `post.render()` + `gl.finish()`, con il nuovo `tools/measure.mjs`. «Prima» = commit `3b76f69` (base di sabbia rossa, prima di pini, casetta, muretto, spettatori e cielo del pomeriggio) in un worktree separato; «dopo» = codice di questa revisione. Le due pagine sono state misurate alternate (prima, dopo, prima, dopo) per avere la stessa macchina nello stesso momento; chiamate, triangoli, texture, geometrie e programmi vengono da un disegno diretto della scena (`renderer.info`), come nelle tabelle precedenti. Le ultime due righe vengono da una prova alternata a parte, con lo stesso metodo (prima, dopo, prima, dopo; due giri per stato = 4 serie): «prima della revisione ombre» = commit `c42e7de` in un worktree separato, «dopo revisione» = codice con l'ombra solo ai 6 pini vicini.

| Stato | fps (4 serie) | Costo render CPU, ms (4 serie) | Chiamate | Triangoli | Texture | Geometrie | Programmi | Heap MB | Scaricato MB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Prima (`3b76f69`) | 93,0 / 96,2 / 93,9 / 95,4 | 2,40 / 2,72 / 2,69 / 2,82 | 132 | 438.608 | 136 | 98 | 98 | 62–68 | 24,40 |
| Dopo (Circolo dei Pini) | 91,3 / 91,4 / 91,6 / 90,4 | 1,39 / 2,90 / 1,21 / 2,69 | 118 | 938.733 | 125 | 79 | 103 | 54–59 | 26,44 |
| Prima della revisione ombre (`c42e7de`) | 108,3 / 107,0 / 107,4 / 107,6 | 1,07 / 3,31 / 1,07 / 2,10 | 118 | 938.733 | 125 | 79 | 103 | 54,8–56,1 | 26,47 |
| Dopo revisione (ombra a 6 pini vicini) | 117,0 / 117,2 / 116,4 / 117,0 | 1,17 / 2,33 / 1,31 / 2,53 | 122 | 723.021 | 125 | 79 | 103 | 60,6–68,1 | 26,44 |

- **fps**: sempre sopra 60. Nella prova alternata il «dopo» è il 2–4% sotto il «prima» (90,4–91,6 contro 93,0–96,2 fps); in due prove precedenti della stessa mattina, con la macchina più scarica, «prima» stava al tetto dell'headless (120 fps) e «dopo» a 104–105 fps (−12%). L'fps dell'headless resta variabile da sessione a sessione (vedi nota della Tappa 1).
- **Costo render CPU**: uguale dentro il rumore della misura (1,2–2,9 ms contro 2,4–2,8 ms); nessun costo CPU nuovo rilevante.
- **Chiamate di disegno**: 132 → 118 (−14). Via gli spalti, il tetto e gli arredi della vecchia Arena antica; entrano muretto, cartelloni, casetta e 29 spettatori (geometrie unite o istanziate). I pini sono due `InstancedMesh` (tronchi e foglie) per tipo.
- **Triangoli**: 438.608 → 938.733 (+500.125, +114%). Il grosso sono i 17 pini (19.392 triangoli l'uno): `renderer.info` conta anche il disegno nella mappa d'ombra, quindi ogni pino si disegna due volte (scena + ombra). I pini hanno `castShadow` acceso: è il prezzo delle ombre delle chiome sulla terra. Il resto viene da casetta e spettatori, meno la geometria degli spalti tolti. `renderer.info` non dice quanti triangoli il frustum scarta: è il conteggio di un disegno, non una misura di carico GPU.
- **Texture**: 136 → 125 (−11); **geometrie**: 98 → 79 (−19); **programmi**: 98 → 103 (+5: foglie con `alphaTest`, tetto a coppi, intonaco chiaro).
- **Heap**: 61–68 → 54–59 MB (meno geometrie di stadio).
- **Scaricato**: 24,40 → 26,44 MB (+2,04 MB): +1,14 MB `pine-tree-a.glb`, +1,17 MB `pine-tree-b.glb`, `afternoon.hdr` 5,90 MB al posto di `sunset.hdr` 6,14 MB (−0,24 MB), via `mountains.glb` e `village.glb` (−0,03 MB), più i due moduli nuovi `pines.ts` e `tilehouse.ts`.
- **Console**: nessun errore di pagina nelle misure e nelle schermate. Restano il `favicon.ico` 404 e l'avviso D3D `X3595` del pacchetto N8AO, già presenti dalla Tappa 1.
- **Revisione ombre (righe «prima della revisione» e «dopo revisione»)**: l'fps passa da 107,0–108,3 a 116,4–117,2 (+8–9% nella stessa sessione, sempre sopra 60); il costo CPU resta uguale dentro il rumore (1,1–1,3 ms e 2,1–2,5 ms contro 1,1 ms e 2,1–3,3 ms). I **triangoli** scendono da 938.733 a 723.021 (−215.712, −23,0%): il disegno della mappa d'ombra non include più gli 11 pini lontani (11 × 19.392 = 213.312 triangoli) e il resto viene dal taglio del frustum; la scena disegna ancora tutti e 17 i pini. Le **chiamate** salgono da 118 a 122 (+4: 8 `InstancedMesh` invece di 4, vicini e lontani divisi per tipo e parte). **Texture, geometrie, programmi e scaricato** restano invariati (125, 79, 103, 26,44 MB; una prima lettura del «dopo» dava 24,84 MB per la cache di sessione). L'**heap** passa da 54,8–56,1 a 60,6–68,1 MB, dentro l'intervallo delle sessioni della Tappa 4 (54–68 MB): le geometrie sono le stesse, in più ci sono solo le matrici dei 4 gruppi nuovi. Nessun errore di pagina.

### File toccati in Tappa 4

`src/render/venues/{clay,types}.ts`, `src/render/{bowlPlan,bowl,stands,pines,tilehouse,tarps,sky,venue,backdrop,nature,court}.ts`, `public/models/nature/{ground-clay,pine-tree-a,pine-tree-b}.glb`, `public/sky/{afternoon.hdr}`, `tests/{pines,venue,courtside,sky}.test.ts`, `tools/{build_ground.py,glb-webp.py,ez-export.mjs,shot.mjs,measure.mjs}`, `package.json` (gltfpack), `assets/CREDITS.md`, `docs/REALISMO-TAPPE.md`, `docs/screenshots/realismo/tappa4/**`, `docs/screenshots/realismo/riferimenti/pines-*.jpg`.

### Non fatto / prossimi passi

1. Pini marittimi veri a ombrello (Poly Haven *Pine Tree 01* è 950 MB: serve Blender per ridurlo) al posto o accanto alle conifere EZ-Tree.
2. Tappe successive: suoni veri, vento e condizioni, pubblico, altri circoli, versione leggera.

## Cielo e luce dei venue all'aperto (26/12, punto 1)

**Cosa è cambiato** (`src/render/sky.ts`, `public/sky/day.hdr`, `public/sky/dusk.hdr`; `afternoon.hdr` e `night.hdr` invariati). Cieli Poly Haven CC0 (vedi `assets/CREDITS.md`), totale 14,61 MB (6,18 + 5,76 + 1,46 + 1,21), sotto il tetto di 16 MB.

| Venue | Cielo | Cosa si vede | Luce |
| --- | --- | --- | --- |
| Erba (Club del giardino) | `day.hdr` = *Kloofendal 48d Partly Cloudy* (2K, 6,18 MB) al posto di *Kloofendal 43d Clear* | cielo azzurro di mezzogiorno con cumuli bianchi | sole della foto a 35,9° di azimut e 47,9° di altezza; cielo ruotato −23,8° (sole a 59,7°); chiave 0xfff8e6 × 2,6; ambiente 0,46; esposizione 0,92; sfondo 0,58 |
| Hard (Grande catino) | `dusk.hdr` = *The Sky Is On Fire* (1K, 1,46 MB) al posto di *Festival Island Dusk*, più velo arancio-rosso | tramonto arancio-rosso sopra lo skyline, con bagliore dietro il fondo (azimut 15°) | nessun sole nella foto (dopo il tramonto): luce dai faretti 0xf2f7ff × 3,3; ambiente 0,16; esposizione 1,0; sfondo 0,75; nebbia 0xa8523a |
| Terra (Circolo dei Pini) | `afternoon.hdr` = *Qwantani Late Afternoon* (invariato), più velo dorato leggero | pomeriggio caldo, foschia dorata in cielo | sole della foto a 55° di azimut, chiave rialzata a 33° di altezza, 0xffd7a0 × 3,45; ambiente 0,48; esposizione 0,94; sfondo 0,66; nebbia 0xecd0a6 |

**Velo di colore**: il rosso-arancio del hard e la foschia calda della terra vengono da `veilAt` in `src/render/sky.ts` (bagliore centrato su un azimut, più forte all'orizzonte, svanisce in alto e si annulla sotto l'orizzonte). `veiledSky` lo cuoce in una copia del cielo usata **solo come sfondo**; la luce d'ambiente resta la foto originale. Prima versione con una sfera trasparente davanti al cielo: sul hard costava ~10% di fps (97–99 contro 110–112) ed è stata buttata. Tre test nuovi in `tests/sky.test.ts` (allineamento del bagliore, forza dei veli, velo cotto che non tocca terra e luce).

**Colore del campo hard intatto** (la richiesta): il velo non tocca la luce, i faretti restano bianchi e l'ambiente cielo è basso. Ritagli del campo in TV alta (1280×720, RGB 0–255):

| Ritaglio (x, y, w, h) | Prima R/B · luminanza | Dopo R/B · luminanza |
| --- | --- | --- |
| A (300, 400, 180, 80) | 0,543 · 96,7 | 0,545 · 97,1 |
| B (780, 400, 160, 80) | 0,541 · 95,8 | 0,542 · 96,2 |
| C (500, 500, 260, 60) | 0,508 · 88,2 | 0,512 · 88,3 |

**Cielo e campi misurati** (ritagli in POV e Vicina, RGB 0–255):

| Venue e ritaglio | Prima R/B · luminanza | Dopo R/B · luminanza |
| --- | --- | --- |
| Hard POV cielo (400, 8, 520, 60) | 0,857 · 210,8 | 1,532 · 138,8 |
| Erba POV cielo (480, 10, 300, 70) | 0,654 · 119,7 | 0,854 · 162,3 |
| Terra POV cielo (330, 10, 200, 70) | 0,701 · 130,5 | 0,756 · 140,1 |
| Erba Vicina campo (360, 420, 260, 80) | 1,154 · 129,3 | 1,153 · 135,5 |
| Terra TV alta campo (420, 470, 300, 80) | 2,385 · 112,4 | 2,458 · 114,8 |

**Misure** (`tools/measure.mjs`, qualità alta, vista Lontana, 127.0.0.1, 2 misure da 2 serie da 5 s per stato; prima = commit `df878ff`, dopo = Codice finale col velo cotto; Edge headless su questo PC, macchina in carico variabile):

| Venue | Stato | fps (serie) | CPU ms (serie) | Chiamate | Triangoli | Texture | Geometrie | Programmi | Heap MB | Scaricati MB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Terra | prima | 114,2 · 113,9 | 2,22 · 2,00 | 122 | 723 021 | 125 | 79 | 103 | 59,4 | 26,47 |
| Terra | dopo | 113,8 · 114,9 | 1,99 · 2,11 | 122 | 723 021 | 126 | 79 | 103 | 77,6 | 26,46 |
| Erba | prima | 120,1 · 119,9 | 1,97 · 2,09 | 133 | 430 163 | 140 | 95 | 96 | 62,4 | 24,90 |
| Erba | dopo | 116,2 · 120,1 | 3,15 · 3,24 | 133 | 430 163 | 140 | 95 | 96 | 62,2 | 25,21 |
| Hard | prima | 104,5 · 93,4 | 3,09 · 2,92 | 136 | 494 718 | 144 | 93 | 102 | 66,6 | 21,68 |
| Hard | dopo | 98,6 · 98,2 | 3,08 · 3,41 | 136 | 494 718 | 145 | 93 | 102 | 67,0 | 21,61 |

- Nessuna geometria o chiamata in più (chiesta la sfera, il velo è cotto nello sfondo): terra e hard hanno solo +1 texture (la copia del cielo velata, 4 MB in RAM/GPU) e prestazioni in linea col prima, dentro la variabilità della macchina (altre coppie: hard 119–120 prima contro 113–117 dopo a macchina scarica; erba e terra 102–115 in momenti di carico).
- Peso scaricato: erba +0,31 MB (`day.hdr` 6,14 → 6,18 MB), hard −0,07 MB (`dusk.hdr` 1,58 → 1,46 MB), terra invariato. Nessun errore di pagina nelle 12 misure.
- **Schermate** in `docs/screenshots/realismo/cielo/`: `erba-prima|dopo-vicina.png`, `erba-prima|dopo-pov.png`, `terra-prima|dopo-vicina.png`, `terra-prima|dopo-pov.png`, `hard-prima|dopo-pov.png`, `hard-prima|dopo-tv-alta.png`; confronti con le foto del proprietario `confronto-erba.jpg` (erba/01), `confronto-terra.jpg` (terra/01), `confronto-hard.jpg` (hard/03).
- **Limiti**: in TV alta e Lontana gli spalti riempiono il bordo alto, quindi il cielo si vede solo in Vicina, POV e panoramica del replay. Non verificato su telefono vero né con GPU diverse da quella di questo PC; il colore del campo hard è misurato solo in TV alta (in POV la quota di campo è minore).
- File toccati: `src/render/sky.ts`, `public/sky/{day,dusk}.hdr`, `tests/sky.test.ts`, `assets/CREDITS.md`, `docs/REALISMO-ASSET.md`, `docs/REALISMO-TAPPE.md`, `docs/screenshots/realismo/cielo/**`, `docs/screenshots/realismo/riferimenti/proprietario-26-12/{INDICE.md,terra/07-*.jpg,terra/08-*.jpg}`.

## Pubblico negli spalti (26/12, punto 1)

**Cosa è cambiato** (`public/models/crowd/atlas.webp`, `src/render/crowd.ts`, `src/config.ts`, `src/render/bowl.ts`; nuovi `tools/crowd-atlas.mjs`, `tools/crowd-atlas.html`).

- **Atlante rifatto da 13 scansioni del progetto** (prima 4): 10 × 5 celle da 192 × 240 px (1920 × 1200, WebP con trasparente, **143 KB** contro 55 KB). Quattro scansioni sedute restore50 (`seated`, `windowpane`, `phone`, `leather`) × 5 angoli (−28°, −14°, 0°, +14°, +28°); nove scansioni in piedi tagliate all'anca a 6 cm sotto la linea del gradino (`cane`, `burgundy`, `denim`, `casual`, `stride`, `groom`, `dennis`, `nathan`, `sophia`) × 3–4 angoli (−24°…+24°). Le teste stanno a 0,89 m come quelle sedute, il bordo inferiore dei busti cade sotto il gradino. `fabienne` resta fuori: la scansione ritrae una mamma con il bimbo. Rigenerabile con `node tools/crowd-atlas.mjs` (three.js in Edge headless, ffmpeg libwebp); 50 immagini diverse nei cartoncini invece di 12.
- **Distribuzione a sacchetto bilanciato** (`pickCells` in `crowd.ts`): ogni cella esce lo stesso numero di volte (differenza al massimo 1) e due cartoncini di fila non hanno mai la stessa cella. Prima ogni cartoncino pescava a caso tra le 12 celle, quindi la stessa posa capitava spesso di fianco a sé stessa.
- **Più posti e più cartoncini**: in `bowl.ts` `SEAT_FILL` da 0,92 a 0,97 (posti: hard 7.472 → 7.885, erba 1.697 → 1.778, indoor 3.985 → 4.211, terra 29 invariati); in `config.ts` `QUALITY.crowdCount`: bassa 3.400 → 4.200, media 6.000 → 7.000, alta 7.600 → 8.200, ultra 9.000 → 9.600. Tifosi leggeri e persone 3D (0 / 40 / 72 / 96) invariati.

**Cartoncini negli spalti** (`audience-cards.count` nella pagina, Edge headless, 1280×720; prima = commit `fc2798b` su una copia di lavoro, dopo = codice attuale):

| Venue | Qualità | Prima | Dopo |
| --- | --- | --- | --- |
| Hard | bassa | 3.400 (tetto) | 4.200 (tetto) |
| Hard | media | 6.000 (tetto) | 7.000 (tetto) |
| Hard | alta | 7.170 (tutti i posti liberi) | 7.584 (tutti i posti liberi) |
| Erba | bassa, media, alta | 1.296 | 1.340 |
| Indoor | bassa | 3.400 (tetto) | 3.794 (tutti i posti liberi) |
| Indoor | media, alta | 3.568 | 3.794 |
| Terra | tutte | 0 | 0 |

**Misure** (`tools/measure.mjs`, qualità alta, vista Lontana, 127.0.0.1, 2 serie; hard misurato due volte con gli stessi numeri; 0 errori di pagina in tutte le misure):

| Venue | Stato | fps (serie) | CPU ms (serie) | Chiamate | Triangoli | Texture | Geometrie | Programmi | Heap MB | Scaricati MB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Hard | prima | 120,0 · 120,0 | 3,74 · 3,55 | 136 | 494 718 | 145 | 93 | 102 | 67,4 | 21,63 |
| Hard | dopo | 119,9 · 120,1 | 4,06 · 3,21 | 138 | 499 598 | 147 | 93 | 102 | 58,7 | 21,70 |
| Erba | prima | 119,9 · 116,2 | 3,32 · 2,74 | 133 | 430 163 | 140 | 95 | 96 | 60,2 | 25,24 |
| Erba | dopo | 119,9 · 119,9 | 3,55 · 3,23 | 134 | 440 827 | 141 | 95 | 96 | 61,1 | 25,30 |
| Indoor | prima | 120,0 · 120,0 | 3,72 · 3,77 | 143 | 439 742 | 147 | 95 | 108 | 61,9 | 21,47 |
| Indoor | dopo | 120,3 · 120,0 | 3,31 · 3,17 | 143 | 440 741 | 147 | 95 | 108 | 61,7 | 21,53 |
| Terra | prima | 114,7 · 114,4 | 2,19 · 1,97 | 122 | 723 021 | 126 | 79 | 103 | 86,7 | 26,48 |
| Terra | dopo | 114,2 · 115,0 | 1,88 · 1,92 | 122 | 723 021 | 126 | 79 | 103 | 73,9 | 26,55 |

- fps a 120 = tetto del vsync (hard, erba, indoor); la terra resta sui 114,5 in tutti e due gli stati. CPU nella stessa fascia (2,9–4,1 ms).
- Hard: +414 cartoncini = +828 triangoli; i triangoli salgono di 4.880 (+1,0%) e chiamate e texture di 2; il resto non viene dai cartoncini: il seme del mix di tifosi e scansioni 3D dipende da `slots.length` (`seeded(4411 + slots.length * 17)` in `stadium.ts`), quindi a parità di vista la scena non è identica a prima. Erba: +44 cartoncini, +10.664 triangoli (+2,5%, più tifosi nelle prime tre file: 528 posti contro ~500), +1 chiamata, +1 texture. Indoor: +226 cartoncini, +999 triangoli (+0,2%), chiamate e texture invariate. Terra: identica in tutto.
- Scaricato: +0,07 MB su hard, erba e terra, +0,06 MB indoor, cioè solo l'atlante più pesante (55 → 143 KB); nessun GLB o asset nuovo.
- **Schermate** in `docs/screenshots/realismo/pubblico/`: `prima|dopo-hard-tv-alta.png`, `prima|dopo-hard-lontana.png`, `prima|dopo-grass-vicina.png`, `prima|dopo-grass-tv-alta.png`, `prima|dopo-indoor-tv-alta.png`, `prima|dopo-clay-vicina.png`, `prima|dopo-hard-bassa-tv-alta.png`; `atlante-prima.webp`, `atlante-dopo.webp`, `confronto-atlante.jpg` (prima sopra, dopo sotto).
- **Cosa si vede**: in TV alta sul hard, prima i cartoncini erano quasi tutti lo stesso signore in giacca scamosciata ripetuto tra molti seggiolini blu vuoti; dopo ci sono 13 persone e 50 pose diverse (giacche, camicie bianche, jeans, abiti, donne in top bianco) e i seggiolini vuoti si contano. Sull'erba la fascia alta degli spalti, prima quasi solo seggiolini bianchi vuoti con cartoncini tutti uguali, ora è piena e varia; anche in bassa (solo cartoncini) il catino è più pieno. Vicina dell'erba: spalti dietro il campo più fitti. Terra: nessuna differenza visibile (muretto basso, 29 spettatori a bordo campo, 0 cartoncini).
- **Problema trovato (non risolto qui)**: dopo la dieta (commit `7aec71b`) i GLB restore50 in `public/models/people/` hanno circa 1.000 triangoli e le UV rovinate dalla semplificazione: rigenerando l'atlante da quei file le loro celle escono a mosaico. L'atlante usa quindi i GLB restore50 a 12.000 triangoli di prima della dieta (`git show "7aec71b^:…"`, opzione `--persone` di `tools/crowd-atlas.mjs`); le scansioni Renderpeople (`dennis`, `nathan`, `sophia`, `fabienne`) e i GLB rifatti con `-si 0.5` non hanno il problema. In gioco le persone 3D restore50 delle prime file restano quelle leggere; vanno rifatte (o rimesse quelle piene, +4 MB di GLB e troppi triangoli per il tetto di 500.000).
- **Terra**: il Circolo dei Pini resta senza spalti (muretto, 29 posti); la fusione chiesta dal proprietario — spalti verdi pieni come `terra/01-spalti-circolo-terra.jpg` con vegetazione dietro e attorno come `terra/02-vegetazione-terra-mare.jpg` — è la prossima tappa e non è toccata qui.
- **Limiti**: misure solo in Edge headless su questo PC (1280×720, vsync a 120); non verificato su telefono vero né con altre GPU. Il colore del campo hard e indoor non è stato toccato.
- File toccati: `public/models/crowd/atlas.webp`, `src/render/crowd.ts`, `src/config.ts`, `src/render/bowl.ts`, `tests/venue.test.ts`, `tools/crowd-atlas.mjs`, `tools/crowd-atlas.html`, `assets/CREDITS.md`, `docs/REALISMO-ASSET.md`, `docs/REALISMO-TAPPE.md`, `docs/screenshots/realismo/pubblico/**`.

## Terra: spalti verdi e giardino mediterraneo (26/12, fusione foto 01 + foto 02)

**Cosa è cambiato**

- **Catino verde del Circolo dei Pini** (`src/render/clubBowl.ts`, nuovo; `src/render/venues/clay.ts`, `src/render/bowl.ts`): la terra lascia il muretto basso con 29 spettatori in piedi e prende un catino rettangolare verde, senza tetto. Quattro tribune dritte che si incontrano negli angoli: fondo e lati lunghi 9 file, dietro le telecamere 5 file, alzata 0,42 m. Il fronte della prima fila è il muro verde del circolo (alto 1,05 m, `#1f4a32`) con i cartelloni; gradini e muri esterni verdi (`#2c5a41`), muro di coda del fondo a 5,41 m, lati 5,41 m, vicino 2,73 m, passamano 0,7 m. **2.288 seggiolini** verdi in un solo `InstancedMesh` (`club-seats`, 8 triangoli l'uno) con due toni di verde; 2.219 posti spettatore (97%) riempiti da cartoncini fotografici, tifosi leggeri 3D e persone 3D scannerizzate. La linea del muretto resta `INNERS.club = { 21.6, 11.9 }`: campo, teloni, runoff e spazio dei giocatori non si muovono. Orbita del replay: r 58, y 30, angoli −2,7…−2,05.
- **Giardino mediterraneo** (`src/render/mediterranean.ts`, nuovo; chiamato da `stands.ts` col landmark `mediterranean`): tutto nostro, procedurale, nessun file scaricato. **20 cipressi** (11,6–15,8 m), **10 palme a ventaglio** (8,4–10,4 m: tronco curvo ad anelli e 16 foglie piegate a ventaglio), **36 oleandri** (16 alti 5,6–6,5 m dietro i muri, 4 vicini 4,9–5,2 m, 17 cespugli 2,6–3,0 m più in là). Quattro chiamate di disegno in tutto (`med-cypress`, `med-oleander`, `med-palm-trunk`, `med-palm-crown`), foglie e fiori dipinti su canvas, due facce esplicite, niente ombre. Nessuna pianta sta nel corridoio visivo delle telecamere Lontana e TV alta (fondo vicino, |z| < 7): nella prima prova un cipresso lì davanti riempiva mezzo schermo. Le foglie delle palme sono state rifatte più piene (ventaglio chiuso con intagli sul bordo) perché con foglioline sottili l'`alphaTest` le faceva sparire con le mipmap.
- **Pini** (`src/render/pines.ts`): 17 → **18**, tutti fuori dal catino: 6 dietro la tribuna di fondo con un varco al centro per cipressi, palme e cielo, 5 + 5 sui lati lunghi, 2 agli angoli vicini. Proiettano ombra solo i **4 del lato +z** (quello della luce del pomeriggio), ora appena dietro il muro del catino; gli altri 14 sono scenografia.
- **Casetta coi coppi fuori scena**: la foto 01 dietro la tribuna mostra solo alberi; nella prima prova della fusione della casetta si vedeva una fascia di tetto tagliata. `tilehouse.ts` resta nel codice con il suo aggancio (`tilehouse`), ma nessun venue lo chiede più; `HOUSE` non è stato spostato.
- **Sfondo** (`src/render/backdrop.ts`, solo terra): una sola cintura di alberi lontana a 107 × 99 m (46 alberi, verdi scuri, 8–11 m) invece delle due vicine a 50 e 68 m: gli alberi generici a 50–64 m si vedevano come funghi chiari dietro cipressi e pini. Colline, foschia e cielo come prima.
- **Ombre** (`src/render/sky.ts`, terra): `shadow.halfW` 20 → 25 m per coprire tribune e angoli del catino.
- **Colore del campo: non toccato.** Foto Red Sand e tinte in `nature.ts`, palette di `court.ts`, `INNERS.club` e runoff sono gli stessi; catino e giardino non aggiungono nessuna superficie a terra (controllo automatico in `tests/terra.test.ts`).

**Pubblico negli spalti della terra** (pagina, Edge headless, 1280×720):

| | Prima (`e286b06`) | Dopo |
| --- | --- | --- |
| Posti spettatore | 29, in piedi dietro il muretto | 2.219, sulle tribune (97% di 2.288 seggiolini) |
| Cartoncini fotografici | 0 | 1.538 in bassa, media e alta: tutti i posti liberi |
| Tifosi leggeri 3D (prime tre file) | non misurati (sui 29 posti) | 634 |
| Persone 3D scannerizzate visibili | 29 (solo media e alta) | 0 in bassa · 41 in media · 53 in alta |

**Misure** (`tools/measure.mjs`, qualità alta, vista Lontana, 1280×720, `pixelRatio` 1, 2 serie; 0 errori di pagina; «prima» = commit `e286b06`, 26/12; «dopo» = codice di questa fusione):

| Terra | fps (serie) | CPU ms (serie) | Chiamate | Triangoli | Texture | Geometrie | Programmi | Heap MB | Scaricati MB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Prima | 114,5 · 114,6 | 1,04 · 2,59 | 122 | 723 021 | 126 | 79 | 103 | 78,5 | 26,55 |
| Dopo | 113,4 · 113,1 | 2,65 · 2,37 | 139 | 921 236 | 147 | 95 | 109 | 81,7 | 26,63 |

- **fps**: −1,2% (114,5 → 113,3). Attenzione: due misure «dopo» fatte subito dopo le schermate, in background, hanno dato 79–109 fps; rifatte da sole, con il PC libero, 113. Controllo nello stesso momento sull'hard: 120 · 114,4 fps, 499.598 triangoli, 138 chiamate, come prima della fusione. Una prova nascondendo un gruppo per volta (cartoncini, tifosi, persone 3D, giardino, seggiolini, gradini, muri, pini, sfondo) dà 114–120 fps in tutti i casi: nessun gruppo da solo pesa più di ~5 fps.
- **Chiamate**: 122 → 139 (+17), tutte sotto 150: entrano 7 mesh del catino e del giardino, i cartoncini e più tipi di scansioni statiche (prima 29 posti usavano meno tipi).
- **Triangoli**: 723.021 → 921.236 (+198.215, +27,4%). Come si dividono i 921.236 di un disegno diretto (gruppo nascosto uno per volta): pini 431.904 (18 alberi da 19.392 più i 4 che rifanno il disegno nella mappa d'ombra), persone 3D scannerizzate 211.046 (53 in alta, prima 29), tifosi leggeri 3D 144.552 (634 nelle prime tre file), sfondo 22.498, seggiolini 18.304 (2.288 × 8), cartoncini 3.076 (1.538 × 2), giardino 2.912, gradini e muri del catino 432, il resto campo, rete, teloni e arredi. Rispetto a prima i pini calano (17 → 18 ma 6 → 4 a proiettare l'ombra), lo sfondo cala (66 → 46 alberi), il pubblico e il catino aggiungono il resto. È sopra il tetto di 500.000 triangoli, come lo era già la terra prima (723.000); è il conteggio di un disegno, non un carico GPU.
- **Texture**: 126 → 147 (+21): 3 texture dipinte del giardino, la texture del tetto della casetta non si crea più, e in scena entrano le texture delle scansioni statiche che con 29 posti non venivano usate. **Geometrie**: 79 → 95 (+16): 7 mesh nuove (gradini, muri, seggiolini, 4 del giardino) e più tipi di scansioni.
- **Heap** +3,2 MB, **scaricati** 26,55 → 26,63 MB (+0,08 MB): solo codice e tre texture canvas, nessun asset nuovo.
- **Schermate** in `docs/screenshots/realismo/terra/`: `prima|dopo-tv-alta.png`, `prima|dopo-lontana.png`, `prima|dopo-vicina.png`, `prima|dopo-tv-bassa.png`; `dopo-panoramica.png` (orbita del replay, senza «prima»); `confronto-01-spalti.jpg` (dopo-vicina a sinistra, `terra/01-spalti-circolo-terra.jpg` a destra) e `confronto-02-vegetazione.jpg` (dopo-tv-bassa a sinistra, `terra/02-vegetazione-terra-mare.jpg` a destra). Tutte a 1280×720 tranne i confronti.
- **Cosa si vede**: in Vicina dietro il campo c'è una tribuna verde piena di pubblico (cartoncini, tifosi 3D, seggiolini vuoti sparsi) con cipressi, pini e palme dietro e ai lati; in TV alta fondo e lati lunghi sono pieni e il muro verde corre sotto le prime file; in TV bassa dietro il giocatore si alzano cipressi, un pino e un ciuffo rosa di oleandri; in Lontana gli spalti entrano solo ai bordi (l'inquadratura stringe sul campo); la panoramica del replay mostra il catino pieno dentro il giardino. Prima: muretto chiaro, casetta, 29 persone in piedi, nessuna tribuna, 0 cartoncini. Il colore della terra (arancio-rosa) è identico a prima, a parità di cielo e luce.
- **Cosa resta lontano dalle foto**: cipressi e palme sono cartoncini dipinti (le palme hanno foglie a ventaglio stilizzate), gli oleandri si vedono solo come ciuffi rosa sopra i muri, il mare all'orizzonte non c'è (colline e foschia), i cartoncini del pubblico sono busti ritagliati e non corpi interi, la tribuna vicina è bassa e si vede solo in TV bassa e nella panoramica.
- **Limiti**: misure solo su questo PC (Qualcomm Adreno X1-45, Edge headless 1280×720, vsync a 120); non provato su telefono vero né con altre GPU. Il colore del campo hard e indoor non è stato toccato; per la terra non sono cambiate né la sabbia né le tinte.
- **File toccati**: nuovi `src/render/clubBowl.ts`, `src/render/mediterranean.ts`, `tests/terra.test.ts`; modificati `src/render/venues/{clay,types}.ts`, `src/render/{bowl,bowlPlan,stands,pines,backdrop,sky}.ts`, `tests/{venue,pines,sky}.test.ts`, `docs/{REALISMO-TAPPE,REALISMO-ASSET}.md`, `assets/CREDITS.md`, `docs/screenshots/realismo/terra/**`.

## Terra completa: colore arancio-rosso, righe consumate, polvere al rimbalzo (26/12, foto 03–08)

**Cosa è cambiato**

- **Colore arancio-rosso** (`src/render/nature.ts`): la sabbia rossa Red Sand resta la stessa foto (nessun asset nuovo), ma le tinte sono rifatte. Prima la terra in gioco era rosa-mattone spento, con verde a 0,55–0,58 e blu a 0,38–0,43 del rosso; ora è arancio-rosso di mattone tritato, con verde a 0,41–0,44 e blu a 0,22–0,27. Tinte lineari sul materiale: campo giocabile `(2.9, 0.64, 0.055)` (era `(1.55, 0.92, 0.86)`), contorno `(2.15, 0.48, 0.055)` (era `(1.25, 0.78, 0.74)`), terreno esterno `(1.15, 0.28, 0.045)` (era `(0.72, 0.46, 0.44)`). Valori scelti guardando le schermate e misurando i pixel, non a occhio: la sabbia di partenza è un marrone spento (128, 90, 70), quindi serve alzare il rosso e tagliare il blu a pochi punti percentuali. Le zolle 3D (560) sono diventate più piccole (1,8–5,8 cm) e rosso-marroni scuri (`(0.36, 0.11, 0.045)`): prima erano sassolini beige chiari che sembravano ghiaia.
- **Righe consumate** (`src/render/clayLines.ts`, nuovo; `src/render/court.ts`): le 11 righe restano alle misure ITF di sempre (stesse posizioni e 6 cm di larghezza, elenco in `clayTapeLines()`), ma dopo averle dipinte il nuovo `wearClayTape()` le consuma: pezzi di pittura cancellati con `destination-out` (così sotto si vede la terra fotografata, non un colore piatto), giunzioni di fondo e servizio più consumate, bordi mangiati, fori puntiformi, crepe sottili, velo di polvere color terra (rgba 214,104,52), polvere chiara sui bordi, solco scuro e cresta chiara di terra spinta ai due lati, briciole scure e chiare sparse vicino al nastro. La pittura di base è color `#f3ead9` al 94% di opacità.
- **Polvere al rimbalzo** (`src/render/effects.ts`): prima a ogni rimbalzo uscivano 12–20 nuvolette rosse sparse (quasi invisibili). Ora, come in foto 05, dal punto di contatto sale una **colonna stretta di polvere arancio chiaro**: 17–27 sbuffi che partono da un anellino di 8 cm e salgono dritti (1,0–3,0 m/s per forza del colpo) allargandosi piano, più 4–7 sbuffi bassi che si allargano sul terreno e 4–8 granelli più pesanti che salgono e ricadono. Colore polvere più chiaro della terra (arancio pesca, `r 0.96–1.0, g 0.45–0.55, b 0.24–0.32`); rifatti anche il colore della polvere di scivolata e dei segni sul campo. Il pool delle particelle sale da 120 a 160 posti. Nessuna modifica a `main.ts`: lo stesso `fx.update` a ogni rimbalzo accende la polvere.
- **Test** (`tests/terra.test.ts`): il test del colore ora controlla le nuove tinte arancio-rosso (rosso > verde > blu, campo più chiaro del contorno, contorno più chiaro dell'esterno), le zolle scure, le 11 righe ITF, il passaggio di usura e la colonna di polvere; restano i controlli che catino e giardino non aggiungono superfici a terra. Hard e indoor non sono stati toccati.

**Colore misurato** (media RGB dei pixel della terra nelle schermate 1280×720, qualità alta; tra parentesi verde/rosso e blu/rosso):

| Zona | Prima | Dopo | Foto vere |
| --- | --- | --- | --- |
| Vicina, campo davanti al giocatore | 175, 95, 67 (0,55 · 0,38) | 217, 89, 48 (0,41 · 0,22) | 07: 215, 99, 37 (0,46 · 0,17) · 03: 179, 89, 41 (0,50 · 0,23) |
| TV bassa, campo | 178, 103, 77 (0,58 · 0,43) | 219, 97, 59 (0,44 · 0,27) | 05: 186, 83, 32 (0,45 · 0,17) · 08: 220, 73, 21 (0,33 · 0,10) |
| Lontana, campo | 178, 102, 74 (0,57 · 0,42) | 219, 95, 54 (0,43 · 0,25) | — |
| TV alta, campo | 114, 63, 47 (0,55 · 0,41) | 149, 57, 35 (0,38 · 0,24) | — |

**Misure** (`tools/measure.mjs`, qualità alta, vista Lontana, 1280×720, 2 serie per giro; «prima» = commit `54bad92` in un worktree separato sul server 5174, «dopo» = codice attuale sul 5173, giri alternati prima/dopo nello stesso momento; 0 errori di pagina):

| Terra | Giro | fps (serie) | CPU ms (serie) | Chiamate | Triangoli | Texture | Geometrie | Programmi | Heap MB | Scaricati MB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Prima | 1 | 82,5 · 92,4 | 2,57 · 2,87 | 139 | 921 236 | 147 | 95 | 109 | 79,0 | 26,66 |
| Dopo | 1 | 80,2 · 78,5 | 3,29 · 4,09 | 139 | 921 316 | 147 | 95 | 109 | 87,3 | 25,14 (lettura in cache) |
| Prima | 2 | 94,5 · 95,2 | 2,20 · 2,96 | 139 | 921 236 | 147 | 95 | 109 | 89,5 | 26,66 |
| Dopo | 2 | 92,4 · 87,8 | 2,60 · 2,89 | 139 | 921 316 | 147 | 95 | 109 | 81,2 | 26,66 |

- **Cosa dicono i numeri**: chiamate, texture, geometrie e programmi sono identici. I triangoli salgono di 80: sono i 40 posti in più nel pool delle particelle (160 invece di 120, 2 triangoli l'uno), non geometria della scena. Nessun asset nuovo: scaricati identici (26,66 MB; il 25,14 del primo giro «dopo» è una lettura con file in cache). fps e CPU ballano su questo PC tra 78 e 95 in tutti e quattro i giri (la stessa vecchia pagina, misurata da sola stamattina, dava 113): il dopo sta nella stessa fascia, 0–8% sotto a seconda del giro, dentro il rumore; nessun gruppo nuovo pesa sulle prestazioni.
- **Schermate** in `docs/screenshots/realismo/terra-completa/`: `prima|dopo-tv-alta.png`, `prima|dopo-lontana.png`, `prima|dopo-vicina.png`, `prima|dopo-tv-bassa.png`; due primi piani con telecamera fissa (fov 30°): `prima|dopo-righe.png` (angolo di fondo e laterale sinistra, 0,55 m da terra) e `prima|dopo-polvere.png` (rimbalzo a 3,5 m, 0,42 m da terra, polvere accesa con lo stesso ingresso che `main.ts` passa a `fx.update` al rimbalzo e poi 22 passi da 1/60 s); `confronto-07-colore.jpg` (dopo-vicina con la foto 07), `confronto-06-righe.jpg` (dopo-righe con la foto 06), `confronto-05-polvere.jpg` (dopo-polvere con la foto 05).
- **Cosa si vede**: la terra ora è arancio-rosso acceso in tutte le viste, con le zolle scure sparse; in Vicina il campo è quasi dello stesso tono della foto 07. Da vicino la riga non è più un nastro bianco pulito: ha macchie chiare di polvere, pezzi cancellati, bordi mangiati, solco scuro e cresta chiara ai lati. Al rimbalzo si alza una colonna di polvere arancio chiaro alta circa mezzo metro, con uno sbuffo basso alla base.
- **Cosa resta lontano dalle foto**: la grana della terra è la foto Red Sand tinta, non una foto di mattone tritato (più fine e uniforme); le crepe delle righe sono dipinte, non vere fessure; i primi piani delle righe sono a 30° e mostrano il dettaglio del canvas 4096 px (1 px ≈ 1 cm); la polvere è fatta di sbuffi morbidi (billboard tondi), non di granelli fini come lo spruzzo della foto 05; le righe si vedono ancora bene da tutte le telecamere di gioco.
- **Limiti**: misure solo su questo PC (Qualcomm Adreno X1-45, Edge headless 1280×720, vsync a 120) e con il PC usato in parallèlo (fps 78–95); non provato su telefono vero. La polvere del primo piano è accesa con un rimbalzo simulato via `fx.update` (stesso ingresso del gioco), non ballando una partita vera; la logica che la accende a ogni rimbalzo in `main.ts` non è cambiata.
- **File toccati**: nuovi `src/render/clayLines.ts`, `docs/screenshots/realismo/terra-completa/**`; modificati `src/render/nature.ts`, `src/render/court.ts`, `src/render/effects.ts`, `tests/terra.test.ts`, `docs/REALISMO-TAPPE.md`, `docs/REALISMO-ASSET.md`.

## Terra: revisione dopo la prova del proprietario (26/12, foto dal telefono)

**Cosa non andava (trovato nel codice)**

- **Segni al rimbalzo: duravano 0,7 s, non 7 s.** In `effects.ts` gli argomenti di `mark(x, z, life, max, …)` erano invertiti su tutte le superfici: terra `0.72, 7`, erba `0.5, 6`, cemento `0.35, 1.6`, indoor `0.25, 1.3`. Il diario e `docs/ASSETS.md` dicono 7 s (terra), 6 s (erba), 1,6/1,3 s (cemento/indoor). Con `max` più grande della vita il segno nasceva già rimpicciolito dal `fade` (0,34 volte) e svaniva in 0,7 s; si vede nella sequenza `prima-rimbalzo-*.png`: a 1 s il segno non c'è più.
- **La texture della terra si ripeteva ogni 15 cm, non ogni 2,4 m.** Il vecchio `ground-clay.glb` (fatto con `gltfpack -cc`) portava un `KHR_texture_transform` con scala 16; `GLTFLoader` lo applica alla texture (`map.repeat = 16`) e le nostre UV in metri/2,4 lo moltiplicavano: piastrella vera 0,15 m. In più la foto Red Sand a 2K è quasi liscia (scarto dei canali 1–2 su 255). Risultato: da lontano la terra era un piano arancio piatto da campo duro, con sopra solo le strisce dipinte e le zolle 3D scure (le «pietruzze»).
- **Strisce e macchie dipinte.** L'overlay della terra aveva 24 passate larghe, 460 tratti di spazzola, 34 archi, zone scuffiate alle basi, 54 macchie ×2 dietro le basi, 14 strisciate ×2, 150 impronte ×2 e 14.000 puntini: da TV alta e Lontana leggevano come scarabocchi, strisce finte e rettangoli chiari (la stessa cosa che si vede nella foto del telefono del proprietario).

**Cosa è cambiato**

- **Manto di terra mescolato** (`tools/build_clay.py` nuovo, `public/models/nature/ground-clay.glb`, `src/render/nature.ts`): tre foto CC0 mescolate in luce lineare in un solo manto 2048 px: Poly Haven **Red Sand** (luminanza 0,22), Poly Haven **Red Mud Stones** (0,66; sassi chiari e crepe nere limitati a ±28% così resta la grana della terra senza pietruzze) e Meshy **Red Clay Soil** (0,50; zolle limitate a ±22%; è l'unica delle tre generata con IA, dichiarata CC0 con licenza nel pacchetto). Colore medio arancio-rosso 200, 88, 44 sRGB; normali e rugosità da Red Mud Stones; GLB 1,42 MB (prima 0,44 MB). Piastrella **2,6 m**, `repeat` riportato a 1 su tutte le mappe (corregge il bug del ×16); tinte del materiale ora solo di luminosità: campo `(1.05, 1.0, 0.96)`, bordo `(0.8, 0.76, 0.73)`, esterno `(0.46, 0.43, 0.41)` (prima 2.9/0.64/0.055 ecc.). `clayPatches()` in `nature.ts` legge la stessa foto 4,3 volte più larga (≈ 11 m) e ne usa la luminanza per macchie morbide di secco/umido, così la piastrella non si ripete e il colore non è piatto.
- **Niente più strisce dipinte** (`src/render/court.ts`): via dall'overlay della terra tutto (passate, spazzola, archi, zone consumate, macchie, strisciate, impronte, puntini). L'overlay della terra ora contiene solo le 11 righe ITF con la loro usura (`clayLines.ts`). Le strisce sul campo vengono solo dal gioco: rimbalzi e scivolate.
- **Segni che durano davvero** (`src/render/effects.ts`): `mark(x, z, 7, 7, …)` sulla terra (erba 6 s, cemento 1,6 s, indoor 1,3 s). Il segno di un rimbalzo sulla terra ha due strati: alone chiaro di polvere (0,46–0,62 m) e, sopra, la buca più scura (0,20–0,28 m); cresce nei primi 1,2 s e sfuma negli ultimi 2,1 s. Pool dei segni da 10 a 24 posti. Lo skid mark di una scivolata lascia tre strisce parallele trascinate (una larga + due strette a ±8,5 cm), 7 s.
- **Polvere più vera, meno nuvoletta** (`src/render/effects.ts`): i punti di polvere della terra non usano più il cerchio morbido (`radialTexture`) ma una nuova texture granulosa da 128 px (`grainTexture`: velo tenue + 170 puntini sfumati dentro il 72% del quad, nessun bordo quadrato). Al rimbalzo: 24–42 particelle di spruzzo (5–20 cm, 0,7–2,4 m/s per forza del colpo) color pesca chiaro (r 0.96–1.0, g 0.56–0.66, b 0.36–0.46), 5–10 sbuffi bassi sul terreno, 5–11 grani pesanti che ricadono. Pool particelle da 160 a 240. Polvere di scivolata e particelle della strisciata più piccole e granulose.
- **Zolle 3D** (`nature.ts`): da 560 a 200, più piccole (1,2–4,2 cm), color terra (0.72, 0.31, 0.17 sRGB), 7 su 8 nel contorno invece che sul campo: non sembrano più sassolini sul cemento.
- **Test** (`tests/terra.test.ts`): terzo test riscritto: niente più tinte da 2.9; controlla manto mescolato, `repeat` a 1, piastrella 2,6 m, `clayPatches`, zolle 200 color terra, overlay senza strisce dipinte (stringhe rimosse), segni 7 s a due strati e 6/1,6/1,3 s sulle altre superfici, tre strisce parallele nella scivolata, texture granulosa e spruzzo. Restano 11 righe ITF da 6 cm, usura, «nessuna terra aggiunta da catino e giardino» e run-off. Hard e indoor non toccati (cambia solo la durata dei segni al rimbalzo, come da diario).

**Colore misurato** (media dei pixel arancio del campo nelle schermate 1280×720, qualità alta; filtro: R>120, R−G>55, R−B>80, B<130, parte bassa dell'immagine):

| Vista | Prima (a23ab12) | Dopo | Foto vere |
| --- | --- | --- | --- |
| TV alta | 203, 93, 58 | 198, 81, 44 | — |
| Lontana | 202, 87, 52 | 198, 79, 42 | 03: 179, 89, 41 · 05: 186, 83, 32 · 07: 215, 99, 37 · 08: 220, 73, 21 |
| Vicina | 211, 97, 60 | 205, 89, 49 | 07: 215, 99, 37 |
| TV bassa | 211, 90, 54 | 209, 91, 51 | 05: 186, 83, 32 |

**Misure** (`tools/measure.mjs`, qualità alta, vista Lontana, 1280×720, 2 serie per giro; «prima» = commit `a23ab12` in un worktree separato sul server 5174, «dopo» = codice attuale sul 5173, giri alternati; 0 errori di pagina in tutti i giri):

| Terra | Giro | fps (serie) | CPU ms (serie) | Chiamate | Triangoli | Texture | Geometrie | Programmi | Heap MB | Scaricati MB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Prima | 1 (freddo) | 53,2 · 49,2 | 2,38 · 3,38 | 139 | 921 316 | 147 | 95 | 109 | 85,6 | 26,69 |
| Dopo | 1 | 80,4 · 79,8 | 2,45 · 3,59 | 139 | 914 304 | 147 | 95 | 109 | 81,9 | 27,58 |
| Dopo | 2 | 79,7 · 82,2 | 2,82 · 2,83 | 139 | 914 304 | 147 | 95 | 109 | 83,1 | 27,58 |
| Prima | 2 | 78,7 · 78,3 | 3,39 · 4,94 | 139 | 921 316 | 147 | 95 | 109 | 87,9 | 26,69 |
| Prima | 3 | 78,9 · 79,8 | 2,25 · 2,94 | 139 | 921 316 | 147 | 95 | 109 | 80,8 | 26,69 |
| Dopo | 3 | 88,8 · 90,1 | 2,89 · 2,88 | 139 | 914 304 | 147 | 95 | 109 | 80,2 | 27,58 |

- **Cosa dicono i numeri**: chiamate, texture, geometrie e programmi sono identici. I triangoli scendono di 7.012: 360 zolle in meno (×20 triangoli = 7.200) meno i posti in più di particelle (+160, 320 triangoli) e segni (+14, 28 triangoli). Scaricati +0,89 MB (il GLB nuovo 1,42 MB invece di 0,44). fps e CPU ballano come al solito su questo PC (prima 49–80, dopo 80–90; il giro 1 «prima» è freddo, Vite stava ancora compilando il worktree nuovo): il dopo non è più lento. Heap 80–83 MB dopo, 81–88 prima.
- **Schermate** in `docs/screenshots/realismo/terra-revisione/`: `prima|dopo-tv-alta.png`, `-lontana.png`, `-vicina.png`, `-tv-bassa.png`; primi piani a telecamera fissa: `prima|dopo-righe.png` (fov 30°, angolo di fondo e laterale sinistra, 0,55 m da terra), `prima|dopo-polvere.png` (fov 30°, rimbalzo a 3,5 m, 0,42 m da terra, 14 passi da 1/60 s dopo il rimbalzo), `prima|dopo-rimbalzo-0p3s.png`, `-1s.png`, `-3s.png`, `-6s.png`, `-7s.png` (fov 38°, stesso rimbalzo simulato via `fx.update` a 0,3 / 1,2 / 3,0 / 6,0 / 7,2 s), `prima|dopo-strisciata-2s.png` (fov 38°, `slideMark` lungo 1,9 m a 2 s); strisce prima/dopo `confronto-prima-dopo-{tv-alta,lontana,polvere,righe}.jpg` e confronti con le foto del proprietario `confronto-07-colore.jpg` (dopo-tv-alta con la foto 07), `confronto-06-righe.jpg` (dopo-righe con la foto 06), `confronto-05-polvere.jpg` (dopo-polvere con la foto 05).
- **Cosa si vede**: la terra dà di nuovo terra: grana fine di mattone tritato, macchie morbide di tono, nessuna striscia dipinta e nessun rettangolo chiaro in TV alta e Lontana; in TV alta il campo è uniforme ma non piatto. Il rimbalzo lascia un alone chiaro con la buca scura al centro: a 1 s c'è, a 3 s c'è, a 7,2 s è sparito (prima a 1 s era già sparito). La polvere è uno spruzzo granuloso color pesca, non nuvolette tonde. La scivolata lascia tre strisce parallele scure che restano 7 s.
- **Cosa resta lontano dalle foto**: la grana del manto viene da tre foto mescolate, non da un campo fotografato in studio (foto 07 ha zolle più grosse e luminose); la buca del rimbalzo è un cerchio morbido scuro con alone, non un cratere scavato; la polvere è fatta di particelle piatte, non di granelli veri; nei primi piani a 30–38° si vede il dettaglio del canvas e delle texture 2K; le strisce della scivolata sono morbide, senza impronte di suola.
- **Limiti**: misure solo su questo PC (Qualcomm Adreno X1-45, Edge headless 1280×720) con il PC usato in parallelo; non provato su telefono vero. Polvere, segni e scivolate dei primi piani sono accesi con lo stesso ingresso che `main.ts` passa a `fx.update` (rimbalzo simulato) e con `slideMark`, non giocando una partita vera; nelle anteprime a fotogrammi ravvicinati la TAA lascia un lieve fantasma del fotogramma precedente. I segni al rimbalzo sulla terra compaiono solo in qualità alta/ultra (`clayMarks` in `config.ts`), come prima (risolto il 26/12: vedi la sezione «Terra: segni su tutti i livelli e prova in partita col bot»); la «prima» del telefono del proprietario è una build precedente del sito.
- **File toccati**: nuovi `tools/build_clay.py`, `docs/screenshots/realismo/terra-revisione/**`; modificati `public/models/nature/ground-clay.glb`, `src/render/{effects,court,nature}.ts`, `tests/terra.test.ts`, `docs/{REALISMO-TAPPE,REALISMO-ASSET,ASSETS}.md`, `assets/CREDITS.md`.

## Terra: segni su tutti i livelli e prova in partita col bot (26/12)

- **Richiesta**: attivare i segni al rimbalzo sulla terra anche in qualità media e bassa (il telefono gioca lì), poi controllare segni, strisce delle scivolate e polvere in una partita vera giocata dal bot, con qualche schermata.
- **Segni su tutti i livelli**: in `QUALITY` (`src/config.ts`) `clayMarks` era `false` in `bassa` e `media`, ora è `true` in tutte e quattro; `tests/quality.test.ts` ora chiede `clayMarks: true` su tutti e quattro i livelli e `docs/ASSETS.md` è aggiornato. Non costa niente in più: i segni sono un unico `InstancedMesh` da 24 posti (2 triangoli ciascuno) già disegnato in ogni fotogramma anche prima, solo con tutte le matrici a scala zero; ora si riempie.
- **Difetto trovato giocando la partita vera**: alcuni rimbalzi non lasciavano né polvere né segno. `fx.update` riconosceva il rimbalzo guardando solo l'ultimo passo di simulazione del fotogramma (`prevVy < -0.6 && vy > 0.05 && prevY <= 0.45 && y <= 0.2`): a 60 fps in un fotogramma entrano due passi da 1/120 s e, se il rimbalzo cadeva nel primo dei due, il controllo lo perdeva (a 30 fps ancora peggio). Nella prima prova col bot (30 s, qualità media) il rimbalzo del servizio a 17,9 s non aveva né polvere né segno, e i rimbalzi riconosciuti erano 6 su 11–12. Corretto così:
  - la simulazione segnala ogni rimbalzo: `MatchState` ha `bounceId` (cresce a ogni rimbalzo), `bounceX`, `bounceZ`, `bounceK` (forza 0,35–1,5 dalla velocità di caduta), riempiti in `stepMatch` dove `res.bounced` (`src/sim/match.ts`, `src/sim/matchTypes.ts`);
  - `EffectsView` ha `bounce(x, z, k)` (`src/render/effects.ts`); `main.ts` dopo ogni `stepMatch` confronta `bounceId` e chiama `fx.bounce(...)`: punto esatto del contatto, uguale a qualsiasi fps. Se uno swing del telefono riporta indietro la simulazione, il contatore si riallinea senza ridisegnare il rimbalzo;
  - il replay lento usa lo stesso `fx.bounce` con la vecchia condizione sui dati registrati (prima passava per `fx.update`); `EffectsInput` non ha più `vy`, `prevVy`, `prevY`. I due mesh degli effetti ora hanno un nome (`fx-marks`, `fx-particles`) per il controllo del bot.
- **Partita vera col bot** (solo in sviluppo, niente prove finte): partita normale su terra, qualità media e bassa, regia TV alta fissa, 1280×720, Edge headless. Telefono finto sullo slot 0 (`window.link.status` risponde «Posto 1 collegato»), così il personaggio si muove da solo, e colpi da `window.swing` quando la palla entra nel raggio della racchetta; il servizio parte a `serveT ≈ 0,96 s` (punto buono del timing). Il bot gioca punti veri contro l'IA (punteggio, game, replay automatici). Un controllo in pagina legge ogni ~55 ms i segni e le particelle vivi (`instanceMatrix` di `fx-marks` e `fx-particles`) e `bounceId`; le schermate partono solo a partita in campo, non durante il replay. Log completi: `docs/screenshots/realismo/terra-bot/{media,bassa}-tv-alta-log.json`.

| Prova | Durata | Colpi bot (servizi) | Game, punti finali | Rimbalzi simulati (live + replay) | Rimbalzi live con polvere | Segni vivi max | Particelle max | Strisce scivolata | Errori pagina |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Media, TV alta | 75,6 s | 24 (8) | 1-0 game, 0-0 | 43 (39 + 4) | 39 su 39 (38–66 particelle) | 17 | 69 | 4 | 0 |
| Bassa, TV alta | 60,0 s | 20 (5) | 1-0 game, 1-0 | 34 (31 + 3) | 31 su 31 (38–67 particelle) | 20 | 89 | 7 | 0 |

- **Cosa dicono i numeri**: ogni rimbalzo live (39 in media, 31 in bassa) ha acceso lo scoppio di polvere e i due segni (alone chiaro + buca scura). Il numero di segni vivi sale di 2 ogni volta, tranne quando nello stesso campione da 55 ms scade un segno o una striscia vecchia di 7 s (in media 6 casi, in bassa 4: per esempio 12→12 con 45 particelle, oppure 11→8). La durata di 7 s si vede anche in partita: in media il rimbalzo delle 21,15 s porta i segni da 0 a 2, e alle 28,16 s (7,01 s dopo) i segni vivi scendono da 11 a 9; alle 30,30 s scendono da 11 a 8 (le tre strisce di una scivolata finite 7 s prima). Le strisce delle scivolate compaiono a ogni scivolata del giocatore (4 in media, 7 in bassa), 3 segni per volta.
- **Cosa si vede nelle schermate**: in TV alta i segni si leggono bene in tutte e due le qualità (alone chiaro con centro scuro, tondi da fermi, ellittici di scorcio), compaiono a ogni rimbalzo e a 5 s sono ancora lì; le strisce della scivolata si vedono come trascinate scure vicino ai piedi; la polvere è un ciuffo chiaro piccolo sopra il punto di rimbalzo, visibile soprattutto nel primo secondo (le particelle durano 0,35–0,8 s e la schermata arriva 0,1–0,3 s dopo il rimbalzo).
- **Misure** (`tools/measure.mjs`, terra, vista Lontana, 1280×720, 7 s, dopo la modifica; nessun «prima» perché il mesh dei segni e i suoi 24 posti erano già disegnati anche con `clayMarks: false`): media 96,5 · 98,2 fps, CPU 3,41 · 3,14 ms, 135 chiamate, 899.601 triangoli, 128 texture, 90 geometrie, 99 programmi, heap 81,3 MB, scaricati 27,58 MB; bassa 120,0 · 120,1 fps, CPU 0,91 · 0,87 ms, 84 chiamate, 528.978 triangoli, 97 texture, 72 geometrie, 39 programmi, heap 75,3 MB. 0 errori di pagina.
- **Schermate** in `docs/screenshots/realismo/terra-bot/` (1280×720): `media-rimbalzo-polvere.png`, `media-rimbalzo-segno-1s.png`, `media-rimbalzo-segno-5s.png`, `media-scivolata-striscia.png`, `bassa-rimbalzo-polvere.png`, `bassa-rimbalzo-segno-1s.png`, `bassa-scivolata-striscia.png`; ritagli ingranditi delle stesse schermate: `dettaglio-media-segni-1s.jpg`, `dettaglio-media-polvere.jpg`, `dettaglio-media-striscia.jpg`, `dettaglio-bassa-segni-1s.jpg`, `dettaglio-bassa-striscia.jpg`.
- **Limiti**: il bot è input finto da sviluppo (`window.link.status` e `window.swing`, stesso percorso di uno swing vero del telefono, con il ritorno indietro della simulazione), non un telefono con sensori veri; Edge headless su questo PC, non provato su telefono vero. La polvere al rimbalzo si vede poco negli ultimi fotogrammi utili per il ritardo della schermata; il replay automatico lento riaccende polvere e segni sul rimbalzo registrato (comportamento di prima, mantenuto).
- **File toccati**: `src/config.ts`, `src/sim/matchTypes.ts`, `src/sim/match.ts`, `src/render/effects.ts`, `src/main.ts`, `tests/quality.test.ts`, `docs/{REALISMO-TAPPE,REALISMO-ASSET,ASSETS}.md`; nuovo `docs/screenshots/realismo/terra-bot/**`.

## Terra: usura in partita, segno ovale e polvere a granelli (26/12)

- **Richiesta**: (1) un test sulla simulazione per il segnale del rimbalzo (`bounceId` che cresce, posizione e forza), così il difetto dei rimbalzi persi non può tornare; (2) il campo all'avvio della partita spianato e pulito, che punto dopo punto si sporca e diventa come prima, con l'aspetto consumato attuale; (3) rimbalzo sulla terra meno «buca da talpa» e più ovale premuto nella terra, polvere a granelli più veri; schermate prima/dopo in partita col bot.
- **Test del segnale di rimbalzo** (`tests/match.test.ts`, test «bounce signal: bounceId grows on every ground contact with the contact point and the impact strength»): con palla in aria `bounceId`, `bounceX`, `bounceZ`, `bounceK` restano 0; a ogni contatto `bounceId` cresce di esattamente 1 (mai indietro); `bounceX`/`bounceZ` sono la posizione della palla nel passo del contatto (palla a un raggio da terra, punto dentro l'ultimo passo di volo); `bounceK` è `min(1,5; max(0,35; −vy/9))` con la velocità di caduta vera; caduta da 3 m più forte di quella da 0,6 m di oltre 0,2; schiacciata a −16 m/s bloccata a 1,5, caduta minima bloccata a 0,35; due rimbalzi di fila contati 1 e 2, il secondo chiude il punto e dopo non ne arrivano altri; in uno scambio servito e giocato dal «cervello» dei test `bounceId` conta esattamente i rimbalzi visti passo per passo (almeno 3). Test totali 238 (prima 237), tutti verdi; `npx tsc --noEmit` e `npm run build` puliti.
- **Usura del campo**: `CLAY_WEAR = { pointsFull: 24 }` in `src/config.ts`; in `src/render/nature.ts` `clayPatches(mat, mix, rake)` ora ha gli uniform `uClayMix` e `uClayFresh` e restituisce `setWear(w)`; `NatureView.setWear(w)` aggiorna i tre strati della terra (solo rettangolo di gioco, bordo ed esterno: per erba, cemento e indoor non fa niente). In `src/main.ts` `pointsPlayed` conta i punti (`e.type === 'point'`) e chiama `natureView.setWear(min(1, punti / 24))`; `resetMatch` lo azzera e ridà `setWear(0)`. All'avvio (usura 0): niente macchie larghe secco/umido, campo +2% più chiaro, righe morbide della stuoia lungo il campo sul solo rettangolo di gioco (passo 0,45 m, 0,15 m e 0,06 m, con fase irregolare; le più fini spariscono prima con la distanza: 5–14 m, 8–26 m, 10–40 m dalla telecamera, così niente moiré da lontano). Ogni punto aggiunge 1/24 dell'aspetto consumato; a 24 punti il campo è identico a prima (macchie 0,85, righe 0). Valori esatti del miscuglio: punti 0 → 3 → 8 → 20 → 24 = macchie 0 → 0,11 → 0,28 → 0,71 → 0,85 e righe 1 → 0,875 → 0,67 → 0,17 → 0. **Perché è coerente con la terra vera e dove se ne allontana**: nel tennis vero stuoie e reti passano prima della partita e tra un set e l'altro, non durante i game; qui, per far vedere il cambiamento dentro una partita sola, l'usura cresce dal primo all'ultimo punto e non viene ri-spianata tra i set (una nuova partita riparte dalla terra spianata). Il contorno e il terreno esterno non hanno righe e si scuriscono con lo stesso `uClayMix` del rettangolo di gioco.
- **Segno del rimbalzo**: prima era un alone tondo chiaro (alpha 0,95) con una buca tonda scura (0,52; 0,22; 0,115; alpha 0,95). Ora la texture della terra è `claySmearTexture()` (128 px: lobi sovrapposti e «morsature» sul bordo, niente cerchio pulito) e il segno è un'ellisse nella direzione della palla (`rot = atan2(−vz, vx)` dalla velocità della palla, sia in gioco sia nel replay): alone chiaro (0,92; 0,55; 0,34) largo 0,36+0,10k e 1,5× lungo; centro più morbido e meno scuro (0,60; 0,255; 0,135) largo 0,21+0,07k e 1,8× lungo; codetta dietro il punto di contatto a 10 cm indietro lungo la direzione della palla (0,055+0,015k larga, 0,24+0,10k lunga). Vita 7 s, crescita fino a 1,2× e dissolvenza nell'ultimo 30% come prima; `MAX_MARKS` da 24 a 32 (3 segni per rimbalzo). Erba, cemento e indoor tengono il segno tondo di prima (e i loro colori non sono cambiati).
- **Polvere**: `grainTexture()` rifatta: velo di polvere appena accennato (0,10 invece di 0,26) e pochi grani distinti in tre misure, raggruppati in 16 gruppetti (1–3 grani ciascuno). Al rimbalzo sulla terra: spruzzo 22+20k particelle da 3,6–5,6 cm che crescono fino a 8–13 cm (prima 18+16k da 5–8 a 11–20 cm), gonna 5+5k, granelli scuri pesanti 8+8k (1,4–2,2 cm, caduta con g −5,5: arcano e ricadono). Anche la polvere della scivolata e i ciuffi della striscia sono più fini (4–6 cm → 9–15 cm). `MAX_P` da 240 a 320.
- **In partita col bot** (stessa ricetta: sviluppo, qualità media, TV alta fissa 1280×720, Edge headless, telefono finto + `window.swing`; le schermate partono solo a partita in campo): «prima» con il codice di `c87448c`, «dopo» con il codice nuovo. Log completi in `docs/screenshots/realismo/terra-usura/`.

| Prova | Durata | Punti giocati | Colpi bot (servizi) | Game, punti finali | Rimbalzi sim (live + replay) | Polvere sui rimbalzi live | Segni vivi max | Particelle max | Strisce scivolata | Errori pagina |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Prima (`c87448c`), media TV alta | 75,1 s | 8 | 22 (5) | 0-1, 2-1 | 44 (37 + 7) | — | 17 | 71 | 3 | 0 |
| Dopo, media TV alta | 280,1 s | 27 | 78 (17) | 2-2, 1-0 | 158 (133 + 25) | 133 su 133 (45–87 particelle) | 27 | 121 | 14 | 0 |
| Dopo, prova breve per la polvere | 83,6 s | 6 | 11 (6) | 1-0, 0-0 | 17 (15 + 2) | 15 su 15 (53–64) | 15 | 65 | 1 | 0 |

- **Cosa dicono i numeri**: nella prova lunga tutti i 133 rimbalzi live hanno acceso polvere e segni; 105 su 133 aggiungono esattamente 3 segni, 22 ne aggiungono meno di 3 (nello stesso campione da 55 ms ne scadeva qualcuno di 7 s prima o una scivolata) e 6 di più (rimbalzo e striscia di scivolata finiti nello stesso campione). I segni vivi arrivano a 27 su 32 posti e le particelle a 121 su 320: i posti in più bastano. La durata di 7 s resta quella (già verificata il 26/12 nella sezione precedente). Il contatore dei punti del bot (cambi di punteggio) e `pointsPlayed` della pagina coincidono: 27. La polvere è stata fotografata a 0,1–0,4 s dal rimbalzo: con la schermata in ritardo a volte arriva quando è già svanita (le particelle durano 0,35–0,8 s).
- **Cosa si vede nelle schermate** (1280×720, ritagli jpg ingranditi): `prima-inizio.png` / `confronto-inizio.jpg` mostrano il vecchio campo già consumato a 0-0 contro il nuovo appena passato con la stuoia (tono uniforme, niente macchie larghe, un poco più chiaro); `dopo-punti-3/8/20/24.png` e `confronto-usura.jpg` seguono l'usura in partita: a 3 punti è ancora quasi pulito, a 8 cominciano le zone, a 20 è consumato e a 24 è come il vecchio (`confronto-usura.jpg` mette il vecchio a 7 punti accanto al nuovo a 24). `confronto-segno.jpg`: prima un cerchio chiaro con un puntino scuro tondo; dopo un ovale morbido con centro premuto e bordo irregolare, orientato come la palla, molto più integrato nella terra. `confronto-polvere.jpg`: prima un ciuffo morbido con velo largo; dopo un ciuffo di grani distinti (puntini) che si sfrangia. `dopo-segno.png`, `dopo-polvere.png`, `dopo-striscia.png` e i «prima» corrispondenti sono i fotogrammi interi della partita col bot.
- **Misure** (`tools/measure.mjs`, terra, vista Lontana, 1280×720, 7 s, dopo la modifica; tra parentesi il valore misurato il 26/12 su `c87448c`): **media** fps 120,1 · 116,2 (96,5 · 98,2), CPU 2,31 · 2,50 ms (3,41 · 3,14), 135 chiamate (135), 899.777 triangoli (899.601: +176 = 80 quad di particelle in più ×2 + 8 segni in più ×2), 128 texture (128), 90 geometrie (90), 101 programmi (99: +2 per le due varianti dello shader della terra con e senza righe), heap 88,9 MB (81,3), scaricati 27,59 MB (27,58); **bassa** fps 120,0 · 115,3 (120,0 · 120,1), CPU 1,25 · 1,07 ms (0,91 · 0,87), 84 chiamate (84), 529.154 triangoli (528.978: +176), 97 texture (97), 72 geometrie (72), 40 programmi (39), heap 84,7 MB (75,3). 0 errori di pagina. fps e CPU ballano come al solito su questo PC; chiamate, texture e geometrie sono identiche, i triangoli salgono di 176 e i programmi di 1–2.
- **Schermate** in `docs/screenshots/realismo/terra-usura/`: fotogrammi interi 1280×720 `prima-inizio.png`, `dopo-inizio.png`, `dopo-punti-3.png`, `dopo-punti-8.png`, `dopo-punti-20.png`, `dopo-punti-24.png`, `prima-polvere.png`, `dopo-polvere.png`, `prima-segno.png`, `dopo-segno.png`, `prima-striscia.png`, `dopo-striscia.png`; confronti `confronto-inizio.jpg`, `confronto-usura.jpg`, `confronto-segno.jpg`, `confronto-polvere.jpg`; ritagli `dettaglio-{prima,dopo}-{inizio,segno,polvere}.jpg`; log `prima-tv-alta-log.json`, `dopo-tv-alta-log.json`, `dopo3-polvere-tv-alta-log.json`. Dalla revisione sera qui sotto: `dopo-inizio.png`, `dettaglio-dopo-inizio.jpg`, `confronto-inizio.jpg`, `confronto-usura.jpg`, `dopo-punti-{3,8,14,20,24}.png`, `dopo-lineare-tv-alta-log.json` e il nuovo `confronto-lineare.jpg` (vedi sotto).
- **Limiti**: misure solo su questo PC (Edge headless 1280×720) con il PC usato in parallelo; non provato su telefono vero. Il bot è input finto da sviluppo (telefono finto + `window.swing`, stesso percorso di uno swing vero con ritorno indietro della simulazione), non sensori veri. Le righe della stuoia all'avvio sono molto tenui in TV alta (si vedono meglio da vicino) e non sono state riprovate in qualità alta/ultra né su erba/cemento/indoor con schermate nuove (il codice di quei campi non è cambiato: `setWear` non fa niente e i segni tondi usano ancora `radialTexture`); la «prima» del telefono del proprietario resta una build precedente del sito. La polvere al rimbalzo si vede poco negli ultimi fotogrammi utili per il ritardo della schermata; il replay automatico lento riaccende polvere e segni sul rimbalzo registrato (come prima, ora con l'ovale orientato). GitHub Pages può mostrare la versione precedente finché il deploy non finisce.
- **File toccati**: `src/config.ts`, `src/render/nature.ts`, `src/render/effects.ts`, `src/main.ts`, `tests/match.test.ts`, `tests/terra.test.ts`, `docs/{REALISMO-TAPPE,REALISMO-ASSET,ASSETS}.md`; nuovo `docs/screenshots/realismo/terra-usura/**`.

### Revisione del 26/12 sera: campo spianato molto più lineare (niente chiazze scure all'avvio)

- **Richiesta del proprietario**: all'inizio della partita il campo doveva essere molto più lineare; si vedevano ancora chiazze scure.
- **Causa**: la prima versione toglieva le macchie larghe ma lasciava la foto della terra (colore, normali, occlusione, ruvidità) con le sue zolle scure, le crepe e i sassi chiari: in TV alta si leggevano come chiazze sul rettangolo di gioco anche a 0 punti (si vedono nella colonna PRIMA di `confronto-lineare.jpg`).
- **Correzione** (`src/render/nature.ts`, `clayPatches`): nuova costante `CLAY_FLAT = { contrast: 0.72, normal: 0.65, ao: 0.75, rough: 0.6 }`. A usura 0, sul solo rettangolo di gioco: il tono di ogni texel viene tirato verso il tono medio (`pow(clamp(uClayMean / max(lumTex, 0.02), 0.3, 3.2), 0.72 · clayFresh)`: un texel a metà della media risale a 0,82 della media invece di 0,5, uno a un quarto resta a 0,58 invece di 0,25), la ruvidità è appianata verso 0,9 per il 60%, il rilievo delle normali scende a 0,35× e l'occlusione a 0,25×. Man mano che l'usura cresce tutto torna com'era: a 24 punti (usura 1) contrasto, normali, occlusione e ruvidità sono quelli di prima. Bordo e terreno esterno non sono toccati (niente righe, niente appiattimento). Cambia solo la luminosità, non la tinta: il colore arancio-rosso resta quello.
- **Test** (`tests/terra.test.ts`): il test della terra ora chiede anche la costante `CLAY_FLAT`, la formula del contrasto, la riga della ruvidità e l'appiattimento di normali e occlusione solo con `rake > 0`. 238 test verdi, typecheck e build puliti.
- **Verifica in partita col bot** (qualità media, TV alta, 1280×720, Edge headless; schermate rifatte col codice finale): `dopo-inizio.png` (0-0), `confronto-lineare.jpg` (il campo spianato di prima contro quello nuovo, affiancati), `confronto-inizio.jpg` (vecchio campo consumato a 0-0 contro il nuovo spianato), `dettaglio-dopo-inizio.jpg` (primo piano del rettangolo di gioco all'avvio: superficie uniforme, si intravedono solo le righe larghe della stuoia); usura: `dopo-punti-3.png`, `dopo-punti-8.png`, `dopo-punti-14.png` (prova corta col bot), `dopo-punti-20.png`, `dopo-punti-24.png` (`dopo-lineare-tv-alta-log.json`: 205 s, 24 punti, 0 errori; `confronto-usura.jpg` rifatto col nuovo 24 punti). Le schermate di segno, polvere e striscia restano quelle della prova lunga della stessa giornata (codice di segni e polvere non toccato).
- **Misure** (`tools/measure.mjs`, terra, vista Lontana, 7 s): conteggi identici a prima — media 135 chiamate, 899.777 triangoli, 128 texture, 90 geometrie, 101 programmi; bassa 84 chiamate, 529.154 triangoli, 97 texture, 72 geometrie, 40 programmi; 0 errori di pagina. In questa sessione l'fps è risultato basso su tutti i campi (terra media 48–57, bassa 94, hard media 58 contro 98–120 delle misure precedenti): è sceso anche l'hard, che non è stato toccato, quindi è il PC carico in questo momento, non il ritocco; non è stata fatta una misura alternata «prima/dopo».
- **Limiti**: le righe della stuoia restano molto tenui in TV alta; l'appiattimento vale solo per la terra (erba, cemento e indoor non sono stati toccati); non provato su telefono vero. La prova corta per i punti 3/8/14 si è fermata a 14 punti per una schermata bloccata (bot chiuso a mano); i punti 20 e 24 vengono dalla prova successiva.
- **File toccati**: `src/render/nature.ts`, `tests/terra.test.ts`, `docs/{REALISMO-TAPPE,REALISMO-ASSET,ASSETS}.md`, `docs/screenshots/realismo/terra-usura/**`.

## Terra: ri-spianatura tra i set, righe più visibili, trama meno regolare; erba con manto, usura e ciuffi al rimbalzo; cemento con riflessi e materiali rifiniti (26/12 notte)

### Partita al meglio dei 3 set
- Prima ogni partita era un solo set: la pausa tra i set non esisteva mai. Ora la partita è **al meglio dei 3 set** (vince chi fa 2 set; `setsToWin = 2` in `src/main.ts`); con `?set=1` si gioca un set unico come prima. Il resto del punteggio non cambia (i test di `tests/match.test.ts` coprono già i set multipli).

### Terra
- **Ri-spianatura tra i set** (`src/main.ts`, evento `set`): quando un set finisce e la partita continua (`match.score.winner === null`), sulla terra `pointsPlayed` torna a 0, l'usura torna a 0 (`applySurfaceWear`) e `fx.clearMarks()` cancella tutti i segni di rimbalzo e di scivolata: il campo torna pulito, con le righe della stuoia come all'inizio. Vale solo per la terra: l'erba non viene resettata (sotto). A fine partita il campo resta consumato; una nuova partita riparte da zero. La logica dell'usura è ora in un'unica funzione `applySurfaceWear()` (terra 24 punti, erba 40, cemento e indoor nessuna usura) che aggiorna anche gli effetti (`fx.setWear`).
- **Righe della stuoia più visibili da lontano** (`clayPatches`): ampiezza della riga larga da 0,042 a 0,075 e visibile fino a 58 m (prima 40); medie 0,042 fino a 32 m; fini 0,026 fino a 15 m. Restano solo sulla terra spianata e spariscono con l'usura.
- **Trama meno regolare** (`CLAY_LAYERS`): l'albedo mescola la stessa foto due volte — piastrella normale più una copia ruotata di 62°, ingrandita 1,33× e spostata — così le zolle non ricadono più sulla stessa griglia di 2,6 m.
- **Verifica col bot** (qualità media, TV alta, partita vera su build di sviluppo statica, 1280×640 circa): `set-log.json` — 218 s, 24 punti, 2 set, 0 errori; set 1 finito 0-6 per l'avversario. `prima-fine-set-1.png` = 21° punto del set 1 (0-5: campo consumato all'83%, 20 punti su 24), `dopo-inizio-set-2.png` = primo punto del set 2 (0-0, 0-6: campo pulito con righe visibili), `dopo-set-2-punto-3.png` = terzo punto del set 2 (appena segnato). `confronto-ri-spianatura.jpg` li mette affiancati; `progressione-punti-3/8/14/20.png` segue l'usura del set 1. `confronto-righe-stuoia.jpg` (spianato di `c2ddd04` contro nuovo), `dettaglio-righe-{prima,dopo}.jpg` e `dettaglio-trama-{prima,dopo}.jpg` (stessa porzione di campo ingrandita 2,4×: prima le stesse zolle si ripetono, dopo no). Schermate in `docs/screenshots/realismo/terra-set/`.
- **Limiti**: il set 1 col bot si è chiuso al 21° punto, quindi la schermata «prima» è al 20° punto (usura 0,83) e non al 100%; l'inizio di una nuova partita resetta il campo, la fine partita no. Non provato col telefono vero; nessuna misura fps dedicata (stessi conteggi: 2 campionamenti della foto al posto di 1, stessi programmi).

### Erba (Club del giardino)
- **Bug della piastrella ×16** (`dressGrass`): come il GLB della terra, anche `ground-lawn.glb` aveva il `KHR_texture_transform` ×16 di gltfpack: il prato si ripeteva ogni 12,5 cm (grana invisibile) e la maschera di usura, letta dalle UV trasformate, era sballata. Ora `t.repeat.set(1, 1)` come per la terra: la foto del prato si vede (grana, foglie) e la maschera lavora in metri.
- **Manto** (`grassPatches` in `nature.ts`): verde più pieno (`field.color.setRGB(0.17, 0.6, 0.23)`), trama doppia come la terra (`GRASS_LAYERS`: copia ruotata 58° e ingrandita 1,27×), strisce di taglio più chiare nella sovraimpressione (`court.ts`: `rgba(232,255,190,0.075)` / `rgba(6,28,8,0.08)`), via le macchie gialle fisse dipinte e i ciuffi 3D non più diradati a priori: all'avvio l'erba è florida (come nelle foto 04–06).
- **Usura** (`GRASS_WEAR = { pointsFull: 40 }` in `config.ts`): più lenta della terra (40 punti invece di 24) e **mai resettata tra i set** (non rifiorisce: solo una nuova partita riparte da prato nuovo). La maschera (`grassWearAt`, GLSL condiviso fra prato e ciuffi) concentra il consumo ai fondocampi: circa 2 m dietro la riga di fondo e 1,7 m davanti, lobi laterali a ±2,8 m, un po' al centro campo (0,45) e vicino alla rete (0,3), con variazione irregolare. Colore: da verde pieno a secco giallo-paglia e, dove l'usura supera il 72%, terra nuda.
- **Ciuffi 3D** (vertex shader dei ciuffi): gli steli si accorciano (y × (1 − 0,85 · usura)) e si assottigliano (× 0,65) dove il prato è consumato.
- **Rimbalzo sull'erba** (`effects.ts`): `fx.setWear(w)` regola i ciuffetti: a prato florido il rimbalzo alza 3–12 fili d'erba chiari (14 particelle vive su un rimbalzo di prova a inizio partita), a prato consumato 0 fili e 1–3 granelli di terra (3 particelle vive a usura 1). Anche la polvere da scivolata cala con l'usura. Su terra e cemento il rimbalzo resta come prima.
- **Verifica col bot** (qualità media, TV alta, set unico, 1280×640 circa): `erba-log.json` — 195 s, 20 punti, 0-6, 0 errori; `punti-8.png` (usura 8/40 = 0,20: prime zone giallastre ai fondocampi), `punti-14.png` (0,35), `punti-20.png` (0,50: fondocampi chiaramente consumati, il resto verde a strisce). `confronto-usura.jpg` (inizio contro 20° punto). `confronto-lontana.jpg` e `confronto-vicina.jpg` (prima/dopo il manto). `rimbalzo-fresca.jpg` / `rimbalzo-consumata.jpg` (ritagli: fili d'erba alzati a prato florido contro un granello di terra a prato consumato; prova con `fx.bounce` identico, `erba-rimbalzo.json`). Schermate in `docs/screenshots/realismo/erba-manto/`.
- **Limiti**: prova del rimbalzo fatta con una chiamata diretta a `fx.bounce` (stesso percorso del rimbalzo vero) perché con la schermata in ritardo è difficile cogliere i fili in volo; nessuna schermata a usura 1,0 da partita vera (il set unico col bot si è chiuso a 20 punti = 0,50; a usura 1,0 le particelle sono state contate con `fx.setWear(1)`). Non provato in qualità alta/ultra né su telefono vero; i ciuffi 3D restano solo in qualità alta/ultra (`tufts`). → **Colmati dalla prova in partita qui sotto** (usura piena a 41 punti e rimbalzo in scambi veri).

### Cemento outdoor (Grande catino): riflessi, materiali e rigature
- **Velo lucido sull'acrilico** (`court.ts`, `createCourt`): il pavimento del cemento outdoor passa da `MeshStandardMaterial` opaco a `MeshPhysicalMaterial` con `clearcoat: 0.58`, `clearcoatRoughness: 0.36`, `envMapIntensity: 3.0` (prima solo l'indoor aveva il clearcoat). Riflette cielo al tramonto e luci dello stadio ad angolo radente: da lontano il campo si schiarisce verso il fondo come nelle foto 01–04, da vicino si vede un velo di luce obliquo. La vernice blu (`#3c5f73`) e il rosso del contorno non sono cambiati; sale solo la luminosità del riflesso.
- **Rigature delle scarpe** (`drawCourt`): via gli archi a ricciolo e le spirali (sembravano scarabocchi); ora 70 brevi strisciate per fondocampo, quasi lungo la scivolata, leggermente curve, più sottili e più tenui (alpha 0,035–0,09 invece di 0,06–0,16), più corte (0,18–0,73 m); anche le strisce scure vicine alla riga sono più tenui.
- **Grana acrilica** (`floorDetail.ts`): rilievo della foto asfalto sul cemento 0,32 (era 0,2) per le riprese vicine; l'indoor resta a 0,08.
- **Colore** (media RGB del rettangolo di gioco, 1280×720, prima → dopo): vista vicina (62, 75, 92) → (80, 76, 88); vista TV alta (58, 85, 108) → (78, 87, 106): il rosso sale di 18–20 (velo bianco del riflesso), il blu resta quello. Schermate in `docs/screenshots/realismo/hard-rifiniture/`: `confronto-lontana.jpg`, `confronto-vicina.jpg`, `prima/dopo-{lontana,vicina}.png`, `dettaglio-rigature-{prima,dopo}.jpg` (ritaglio 2,2×: prima i riccioli sull'acrilico, dopo superficie pulita con riflesso).
- **Limiti**: solo materiali, riflessi e rigature del campo; spalti, tetto, luci dello stadio e skyline restano quelli di prima (non rifatti sulle foto hard/01–04). Non provato in qualità alta/ultra con bloom né su telefono vero; nessuna misura fps dedicata (un materiale physical in più sul solo pavimento).

- **Test**: 240 test verdi (nuovi `tests/erba.test.ts` e `tests/hard.test.ts`; aggiornati `tests/terra.test.ts`), typecheck e build puliti.
- **File toccati**: `src/config.ts`, `src/main.ts`, `src/render/nature.ts`, `src/render/court.ts`, `src/render/floorDetail.ts`, `src/render/effects.ts`, `tests/terra.test.ts`, `tests/erba.test.ts`, `tests/hard.test.ts`, `docs/{REALISMO-TAPPE,REALISMO-ASSET,ASSETS}.md`, `docs/screenshots/realismo/{terra-set,erba-manto,hard-rifiniture}/**`.

## Erba: usura ai fondocampi ammorbidita, manto originale ripristinato (27/12)

- **Richiesta del proprietario** (27/12): l'usura ai fondocampi era troppo forte a partita inoltrata (chiazze giallo-marroni di terra nuda) e rovinava il campo; il manto doveva somigliare a un prato corto tagliato come in una foto vera. Dopo una prova con due prati corti ambientCG (Grass005 + Grass008: fitti, ma più saturi e meno reali del vecchio manto) il proprietario ha chiesto di rimettere i colori e il tipo d'erba di prima: la prova è stata scartata, il manto è di nuovo il vecchio "Leafy Grass" con le sue tinte.
- **Cosa è cambiato** (`src/render/nature.ts`): solo l'usura.
  - Maschera più stretta e bassa (`grassWearAt`): davanti/dietro la riga ~1,5/1,8 m (era 1,7/2), lobi laterali 0,15 (era 0,35), coefficiente di base 1,25 (era 1,9), centro e rete ridotti; variazione 0,78–1,0 (era 0,65–1,0).
  - Colore dell'usura (`GRASS_LOOK` + shader): prima l'erba veniva moltiplicata per (4,2; 1,15; 0,4), schiarita e poi coperta all'80% da terra scura (0,17; 0,12; 0,075) → chiazze marroni. Ora l'erba consumata è calcolata sulla luminanza della foto (resta la grana del prato, nessuna macchia piatta): 1,3 × luminanza sul rosso, 1,1 sul verde, 0,6 sul blu, con un piccolo aggiunta calda; e solo nel cuore dei punti più consumati (smoothstep 0,86–1,00, peso 0,22) un lieve accenno di terra paglierina (0,22; 0,18; 0,11). I ciuffi 3D si accorciano come prima.
  - Manto e colori: invariati (ripristinati) — foto "Leafy Grass" (`ground-lawn.glb`), piastrella 2 m, due letture della stessa foto (`GRASS_LAYERS`), tinte campo (0,17; 0,6; 0,23) ed esterno (0,2; 0,46; 0,26). A 0 punti la media del campo è identica a prima: (99, 132, 83) su (99, 132, 83).
- **Verifica** in `docs/screenshots/realismo/erba-usura-leggera/` (TV alta fissa, qualità media, 1280×720):
  - `confronto-usura-piena.jpg`, `confronto-fondocampo-vicino.jpg` e `confronto-fondocampo-lontano.jpg`: prima (usura piena vecchia, forti chiazze giallo-marroni) contro dopo (usura piena nuova, ampia ma leggera velatura paglierina). I fotogrammi "dopo" a usura 1,00 sono un'anteprima con l'aiuto di sviluppo `previewWear(1)` (stesso percorso `applySurfaceWear` della partita), perché le schermate prima/dopo devono avere la stessa telecamera e la stessa posa.
  - `confronto-inizio.jpg`: a 0 punti il prato è lo stesso di prima.
  - `progressione-anteprima.jpg`: 0 / 0,50 / 1,00.
  - **Partita vera col bot** (nuovo bot, frecce + `window.swing`; telefono assente → «Continua con la tastiera»; partita al meglio dei 3 set): 640 s, 50 punti, 228 colpi, 181 restituiti, scambio più lungo 42 colpi, set 1 vinto 6-0, set 2 sul 3-0 (15-0), 0 errori. Schermate a 0 punti (`partita-inizio.png`), 17 punti / usura 0,42 (`partita-punti-17.png`), 20 punti / 0,50 (`partita-punti-20.png`), 31 punti / 0,78 (`partita-punti-31.png`), 49 punti / usura 1,00 (`partita-punti-49.png`), tutte a inizio servizio con regia TV; più `partita-progressione.jpg` e `partita-log.json`. Il nuovo bot ha anche corretto due problemi suoi (non del gioco): la regia che tornava manuale se un Invio finiva su un pulsante col fuoco, e una pagina di sincronizzazione di Edge che a volte rubava la scheda.
- **Limiti**: solo qualità media e TV alta; l'usura a 1,00 con la telecamera larga è un'anteprima (la partita vera ha la telecamera TV che si avvicina); niente prova su telefono vero. La prova con i prati ambientCG Grass005/Grass008 è stata fatta e poi scartata: file non nel progetto.
- **Documento del proprietario**: `docs/DOCUMENTO-REALTA.md` (copia dal PC del proprietario, 27/12) è nel progetto come traccia per le prossime tappe.
- **Test**: 240 test verdi (`tests/erba.test.ts` aggiornato: manto vecchio + usura leggera), typecheck e build puliti.
- **File toccati**: `src/render/nature.ts`, `src/main.ts` (aiuto di sviluppo `previewWear`), `tools/build_ground.py` (tagli `--diff-side`/`--map-side` ora applicati), `tests/erba.test.ts`, `docs/{REALISMO-TAPPE,REALISMO-ASSET,ASSETS,DOCUMENTO-REALTA}.md`, `docs/screenshots/realismo/erba-usura-leggera/**`. (`ground-lawn.glb` e `assets/CREDITS.md`: invariati.)

## Riferimenti del proprietario e fonti asset (26/12)

- **22 foto di riferimento** fornite dal proprietario (le ultime due della terra il 26/12), divise per tipo di campo in `docs/screenshots/realismo/riferimenti/proprietario-26-12/` (`terra` 8, `erba` 7, `indoor` 3, `hard` 4), con descrizioni e cosa prendere in `INDICE.md`. Sono solo riferimento interno: niente marchi né nomi di tornei copiati; il colore del campo indoor e hard resta quello attuale.
- **Elenco fonti asset** per i quattro venue in `docs/REALISMO-ASSET.md`: per ogni elemento (superfici, vegetazione, spalti, tetti, luci, cielo) l'asset migliore trovato, URL, licenza (CC0 / CC BY 4.0 / MIT), qualità e peso; più le fonti da evitare e le lacune (pini marittimi, cipressi, palme, skyline con cielo rosso). I due cieli nuovi sono Poly Haven CC0, citati in `assets/CREDITS.md`.
- **Ombre dei pini** (26/12): fatta — proiettano l'ombra solo i 6 pini vicini al campo; misure rifatte nella tabella della Tappa 4 qui sopra.
- **Cielo e luce dei venue all'aperto** (26/12): fatto — vedi la sezione qui sopra.
- **Pubblico negli spalti** (26/12): fatto — atlante da 13 scansioni, 50 celle, più posti e più cartoncini; vedi la sezione qui sopra.
- **Fusione della terra** (26/12): fatta — catino verde pieno di pubblico (foto 01) con pini, cipressi, palme e oleandri dietro e attorno (foto 02), colore del campo invariato; vedi la sezione «Terra: spalti verdi e giardino mediterraneo» qui sopra.
- **Terra completa** (26/12): fatta — terra arancio-rosso come le foto 03–04 e 07–08, righe consumate (06–08), polvere a colonna al rimbalzo (05); misure, schermate e confronti nella sezione «Terra completa» qui sopra.
- **Revisione della terra dopo la prova del proprietario** (26/12): fatta — segni da 7 s (argomenti invertiti, erano 0,72 s), piastrella della terra corretta (il ×16 di gltfpack la riduceva a 15 cm), via le strisce e i rettangoli dipinti, manto mescolato da tre foto CC0 con macchie larghe, polvere granulosa; vedi la sezione «Terra: revisione dopo la prova del proprietario» qui sopra.
- **Segni su tutti i livelli e prova in partita col bot** (26/12): fatta — `clayMarks: true` anche in media e bassa, rimbalzi segnalati dalla simulazione (prima a 60 fps si perdevano circa metà dei rimbalzi), partita vera col bot in qualità media e bassa con schermate; vedi la sezione «Terra: segni su tutti i livelli e prova in partita col bot» qui sopra.
- **Usura della terra, segno ovale e polvere a granelli** (26/12): fatta — test sulla simulazione per `bounceId`/posizione/forza, campo spianato a inizio partita che si consuma punto dopo punto fino all'aspetto di prima (24 punti), segno ovale premuto con bordo irregolare e polvere a granelli distinti, schermate prima/dopo in partita col bot; vedi la sezione «Terra: usura in partita, segno ovale e polvere a granelli» qui sopra.
- **Campo spianato molto più lineare** (26/12 sera): fatta — all'avvio della partita la terra non ha più chiazze scure: contrasto della foto, rilievo, occlusione e ruvidità sono appianati sul rettangolo di gioco e tornano con l'usura (`CLAY_FLAT`, 24 punti); vedi la revisione nella sezione «Terra: usura in partita, segno ovale e polvere a granelli».
- **Terra: ri-spianatura tra i set, righe più visibili, trama meno regolare** (26/12 notte): fatta — partita al meglio dei 3 set (`?set=1` per un set unico), terra ri-spianata a ogni nuovo set con usura a 0 e segni cancellati, righe della stuoia più forti da lontano, foto mescolata con una copia ruotata; vedi la sezione «Terra: ri-spianatura tra i set, righe più visibili, trama meno regolare; erba…; cemento…».
- **Erba: manto, usura e ciuffi al rimbalzo** (26/12 notte): fatto — piastrella ×16 corretta, verde pieno e strisce, usura ai fondocampi più lenta della terra e mai resettata tra i set (40 punti), ciuffi che si accorciano, rimbalzo che alza fili d'erba solo a prato florido; schermate col bot; vedi la stessa sezione.
- **Cemento outdoor: riflessi, materiali e rigature** (26/12 notte): fatto — velo lucido (clearcoat) sul campo che riflette cielo e luci, rigature corte al posto dei riccioli, grana acrilica più marcata da vicino, colore blu invariato; vedi la stessa sezione.
- **Erba: usura piena in partita e fili d'erba alzati dal rimbalzo** (26/12 notte, dopo): fatto — usura vista fino a 1,00 in una partita vera col bot al meglio dei 3 set (40 e 41 punti), prima/dopo dei fondocampi; rimbalzi fotografati durante scambi veri (vista POV occhi), con 7-9 fili d'erba in volo; vedi la sezione qui sotto.
- **Erba: usura leggera e manto originale** (27/12): fatto — usura ai fondocampi ammorbidita (velatura chiara senza chiazze di terra), manto "Leafy Grass" e colori di prima ripristinati; partita col bot a 49 punti e confronti prima/dopo in `docs/screenshots/realismo/erba-usura-leggera/`; vedi la sezione sopra.

### Prova in partita: erba consumata fino in fondo e fili d'erba alzati in uno scambio vero (26/12 notte, dopo)

- **Cosa è stato fatto**: nessuna modifica al gioco, due partite vere col bot per colmare i due limiti della sezione qui sopra (usura dell'erba mai vista a 1,00 in partita; fili d'erba alzati provati solo con la chiamata di prova `fx.bounce`). Il bot ora **muove il giocatore con le frecce** (eventi tastiera veri) e colpisce con `window.swing` come prima: gli scambi durano di più (fino a 19 colpi), l'avversaria vince meno game e la partita arriva a 40 punti; all'avvio preme Invio sulla pausa «Continua con la tastiera» (nessun telefono collegato).
- **Partita 1 – usura da 0 a 40 punti** (`usura-log.json`, 1280×720, qualità media, TV alta, al meglio dei 3 set): 374 s, 40 punti, 78 colpi, 72 restituiti, scambio più lungo 14 colpi, 0 errori; a 40 punti la partita era ancora in corso (0-0 nei set, 1-0 nei game, 18-18 nel game; il match prosegue). Foto: `inizio.png` (0 punti, 0-0), `punti-8.png` (usura 0,20), `punti-20.png` (0,50), `punti-30.png` (0,75), `punti-40.png` (1,00, scattata a punto appena finito con l'avviso «Ace avversario» a schermo).
- **Partita 2 – usura piena a 41 punti, fotogramma pulito** (`usura-piena-log.json`): 302 s, 41 punti, 83 colpi, 52 restituiti, scambio più lungo 15 colpi, 0 errori; `usura-piena.png` = 40-AD, 2-4 nei game, servizio di TU, nessun avviso a schermo, stessa posa di servizio e inquadratura di `inizio.png`. Usura 41/40 = 1,00.
- **Confronti** in `docs/screenshots/realismo/erba-usura-piena/`: `confronto-fondocampo-vicino.jpg` (ritaglio del fondocampo vicino: 0 punti contro 41), `confronto-fondocampo-lontano.jpg` (fondocampo lontano), `confronto-campo.jpg` (campo intero), `confronto-progressione.jpg` (0, 8, 20, 30, 41 punti; l'ultimo riquadro è della partita 2). Le righe bianche restano; l'erba è consumata ai fondocampi fino a terra nuda nelle zone centrali e giallo-paglia attorno; al centro e vicino alla rete resta verde a strisce.
- **Rimbalzo in uno scambio vero** (`docs/screenshots/realismo/erba-rimbalzo-vivo/`): partita col bot in vista **POV occhi** (prima persona: l'erba è grande, 9-16 px per filo), qualità media, set unico, 240 s, 14 punti, 21 colpi, 13 restituiti, scambio più lungo 5 colpi, 0 errori; 5 rimbalzi fotografati in scambi veri (2-5 colpi nello scambio, palla in campo). Per prendere il fotogramma giusto il bot mette un aggancio a `post.render` e legge il canvas (`toDataURL`) circa 0,2-0,25 s dopo il rimbalzo, **senza fermare il gioco**. In ogni foto i fili sono ancora in volo: `rimbalzo-log.json` conta 7-8 fili d'erba giallo-verdi e 1 granello di terra per scatto (particelle vive lette da `fx-particles` nello stesso istante). Il migliore è `rimbalzo-vivo-1.png` (palla rimbalzata a -8,9 m, 2,2 m dal centro; 8 fili + 1 granello; punto da 3 colpi): `dettaglio-fili-rimbalzo-1.jpg` lo ingrandisce 3× e mostra la palla, la scia, il segno scuro sul prato e gli 8 fili sollevati attorno al punto d'impatto. Gli altri 4 scatti (`rimbalzo-vivo-2..5.png`) sono gli altri rimbalzi in scambio.
- **Limiti**: solo qualità media (non alta/ultra, dove i ciuffi 3D sono più fitti) e nessuna prova su telefono vero; bot con input finto da sviluppo (frecce + `window.swing`, stesso percorso di uno swing vero); in vista POV i rimbalzi molto vicini al giocatore cadono in basso vicino alla barra dei comandi (2 dei 5 scatti hanno i fili in basso); l'usura arriva a 1,00 a 40 punti ma la partita può durare di più (game lunghi ai vantaggi).
- **File**: solo `docs/screenshots/realismo/erba-usura-piena/**` e `docs/screenshots/realismo/erba-rimbalzo-vivo/**` (nessun file di `src/` toccato).

## Prossime tappe

- Tappa 5 (suoni veri), vento e condizioni, gli altri circoli, la versione leggera (`DOCUMENTO-REALTA.md` § 13).
- Rifiniture rimaste: per la terra l'eventuale manto alternativo senza la foto Meshy (solo Red Mud Stones + Red Sand) e la prova su telefono vero; per l'erba le qualità alta/ultra (i ciuffi 3D) e la prova su telefono vero; per il cemento outdoor gli spalti, il tetto, le luci dello stadio e lo skyline delle foto hard/01–04; per tutti la prova su telefono vero.

## Pallina gigante tolta dal menu, sempre palla vera (27/12)

- **Cosa è stato fatto**: la voce «Palla» (Grande · 12 cm / Reale · 6,7 cm) è stata tolta dal menu iniziale, insieme al tipo `MenuBall` e alla costante `ballVisualRadius`. La partita gioca sempre con la pallina vera da 6,7 cm di diametro (`RENDER.ballRealRadius`, 0,0335 m di raggio, misura ITF tipo 2); `createBallView` usa lo stesso raggio come valore predefinito. Il vecchio parametro d'indirizzo `?pallareale` viene ignorato e tolto dall'indirizzo quando si cambia campo dal menu; `?palla=<modello>` (scelta del file GLB) resta.
- **Menu ora**: Giocatori, Difficoltà, Superficie, Qualità, Personaggio, Inizia a giocare (6 righe invece di 7).
- **Verifica**: 240 test verdi (`tests/menu.test.ts` aggiornato: righe senza «Palla», `?pallareale` ignorato e rimosso, sequenze di tasti con 6 righe; `tests/clubBoard.test.ts`: resta solo la palla reale, nessun `ballVisualRadius`), typecheck e build puliti; schermata del menu di prova in `docs/screenshots/realismo/menu-senza-palla-menu.png`.
- **Limiti**: la voce è sparita dal menu e dagli indirizzi, ma il modello GLB e la fisica non sono cambiati (restano per la tappa «pallina reale»).
- **File toccati**: `src/ui/menu.ts`, `src/main.ts`, `src/config.ts`, `src/render/ball.ts`, `tests/menu.test.ts`, `tests/clubBoard.test.ts`, `docs/REALISMO-TAPPE.md`, `docs/screenshots/realismo/menu-senza-palla-menu.png`.

## Prossime tappe (aggiornate 27/12)

1. **Pallina reale**: fatto (27/12) — GLB ARTEL, rotazione dallo spin, pelo al contatto nei replay (sezione «Pallina reale» qui sotto).
2. **Rete da asset reale**: fatto (27/12) — maglia GLB Grab3D, nastro bianco, fascia centrale, pali e piega mantenuti (sezione «Rete reale» in fondo).
3. **Asset dei venue** da `docs/REALISMO-ASSET.md` (edere, soffitto a tralicci indoor, cubo schermo e anelli led, banchi di luce, tetto ad archi hard, skyline; modelli Sketchfab di pini marittimi, cipressi, palme, oleandri).
4. **Colpi, corsa e movimenti del giocatore e telecamera in game dinamici** in base ai movimenti del giocatore (non fermi).

## Pallina reale: GLB ARTEL con feltro e cucitura, rotazione dallo spin, pelo al contatto nei replay (27/12)

- **Cosa è stato fatto**
  - **Modello**: scaricata via API Sketchfab (token locale `sketchfab-token.txt`) la pallina «Tennis Ball 🎾» di ARTEL_3D_STUDIO (CC BY 4.0, 500.000 triangoli, feltro e cucitura). Materiale convertito da SpecularGlossiness a baseColor + normal map, texture 1024 WebP, colore del feltro schiarito verso il giallo-verde ottico, semplificata con gltfpack a 49.962 triangoli: `public/models/balls/ball-sf-artel.glb`, 497 KB. **Nuova predefinita** (`?palla=sf-artel`).
  - **Vecchia predefinita rotta**: `ball-sf-cecile.glb` non si caricava più (il buffer meshopt puntava oltre la fine del file dopo la ricompressione WebP del 24/12): il gioco ripiegava in silenzio sulla pallina disegnata in codice. Tolta dal progetto e da `main.ts` (annotata in `assets/CREDITS.md`).
  - **Rotazione visibile (A4)**: nuovo modulo puro `src/render/ballSpin.ts` (`visualSpin`, `stepQuat`, `rotateVec`). La palla ruota con un quaternione attorno all'asse dello spin vero della simulazione (`ball.w`), al 20 % della velocità reale e al massimo 8 giri al secondo: topspin fa rotolare avanti, slice indietro, taglio laterale attorno all'asse verticale. In partita si usa `ball.w`, nel replay lo spin registrato (`Rec.bwx/bwy/bwz`) interpolato e avanzato con il tempo rallentato del replay (0,35×).
  - **Pelo al contatto racchetta-palla (replay slow motion)**: nuovo `src/render/felt.ts` (34 ciuffi di feltro giallo-verde/bianchi per colpo, THREE.Points con sprite morbido, volo con resistenza dell'aria e caduta lenta, dissolvenza). Nel replay ogni salto di `Rec.hitN` (contatti racchetta registrati) fa partire il getto di pelo dal punto di contatto, lungo la direzione della palla; i ciuffi avanzano con il tempo rallentato del replay.
  - **Telecamera replay «Primo piano palla»** (`cameras.ts`, `ReplayShot = 'contatto'`, ora primo della rotazione): camera leggera a ~1,5 m dalla palla, obiettivo 34°, segue la palla e inquadra racchetta, cucitura che gira e pelo. Il nastro bianco della scia (effetto da ripresa larga) ora sfuma sotto i 5 m dalla camera e sparisce entro 2,2 m: in primo piano non copre più la palla.
- **Verifica** (hard outdoor, TV alta fissa, qualità media, 1280×720; bot con frecce + `window.swing`, servizio del giocatore, replay automatico):
  - `docs/screenshots/realismo/pallina-reale/replay-pelo-1..4.jpg`: replay «Primo piano palla» a 45, 100, 180 e 320 ms (tempo vero) dal contatto racchetta-palla: palla grande con feltro e cucitura in rotazione; nella prima foto la nuvola di pelo è ancora in volo presso il punto di contatto.
  - `dettaglio-pelo.jpg` (nuvola di ciuffi ingrandita) e `dettaglio-palla.jpg` (palla in primo piano: grana del feltro e cucitura bianca).
  - `tests/ballSpin.test.ts` (nuovo): asse e segno dello spin (topspin avanti, slice indietro, taglio laterale), 20 % della velocità vera, tetto di 8 giri/s, quaternione unitario, giro completo che riporta la palla nella stessa posa.
  - `tests/diet.test.ts`: 67 GLB, 14,8 MB (budget 16 MB), `ball-sf-artel.glb` 497 KB.
- **Limiti**: il pelo compare solo nei replay (non in partita dal vivo); il getto parte al primo fotogramma registrato dopo il contatto (ritardo ≤ 1 passo da 1/240 s); la rotazione è rallentata al 20 % anche in partita (scelta A4, non fisica piena); il replay automatico ora apre con «Primo piano palla» poi a giro «Venue dall'alto», «Campo dal lato rete», «Bassa dietro il giocatore», «Dagli spalti»; niente prova su telefono vero. Il feltro del modello è in tutto e per tutto un'immagine 1024 con normal map (il rilievo vero del fotoscan da 500k triangoli è stato semplificato).
- **File toccati**: nuovi `src/render/ballSpin.ts`, `src/render/felt.ts`, `tests/ballSpin.test.ts`, `public/models/balls/ball-sf-artel.glb`, `docs/screenshots/realismo/pallina-reale/**`; modificati `src/render/ball.ts`, `src/render/effects.ts` (scia che sfuma da vicino), `src/render/cameras.ts` (ripresa «contatto»), `src/main.ts`, `assets/CREDITS.md`, `docs/{ASSETS,REALISMO-ASSET,REALISMO-TAPPE}.md`; rimosso `public/models/balls/ball-sf-cecile.glb`.

## Rete reale: maglia GLB Grab3D, nastro, fascia e pali invariati, piega mantenuta (27/12)

- **Cosa è stato fatto**
  - **Ricerca dell'asset**: l'API Sketchfab (token locale `sketchfab-token.txt`) non ha reti da tennis scaricabili adatte (campi interi o palloni); scartate Mint «Tennis Net» (1,9 m, misura da badminton) e 3dassets (maglia rada). Scelto il campo gratuito **Grab3D «Tennis Court»** (https://grab3d.com/models/sports/tennis-court, CC0 1.0, GLB con texture 2K): contiene una rete a grandezza vera con maglia di corde nere da 4,5 cm. Ritagliata solo la maglia (`tennis-court_mesh_threads`, 12.576 triangoli) con uno script Python e compressa con gltfpack (`-cc -kn`): assi rimappati (x spessore, y alto, z laterale), larghezza da 12,66 a 12,80 m tra i pali, altezze rimappate (corda bassa a 3 cm da terra, cima dentro il nastro: 0,914 m al centro, 1,07 m ai pali, così non resta il buco sotto il nastro che aveva la vecchia «Tennis Arena»). File in gioco: `public/models/net/tennis-net.glb`, 48 KB, nessuna texture.
  - **Integrazione (`src/render/net.ts`)**: la maglia GLB sostituisce la griglia di corde disegnata in codice; nastro bianco da 5,5 cm, fascia centrale (con linguetta) e pali restano quelli di prima (disegnati in `net.ts`, si leggono bene dalla telecamera TV). La griglia in codice resta come riserva finché il file non è caricato, e si può riavere con `?rete=codice`. `NetView.source` dice quale delle due è in campo (`tennis-net.glb` o `code`).
  - **Piega**: maglia, nastro, fascia e pali si flettono con le stesse funzioni e misure di prima (`netMotion.ts`: `netOffset`, `ballPocketX`, `postTilt`), sia in partita (`match.netPing` → `netView.hit`) sia nel replay rallentato (i tocchi registrati vengono rigiocati).
  - **Vista da lontano (telecamera TV)**: le corde vere da 3 mm a 25–30 m diventano sottili ≤ 1 pixel e sfarfallano (trattini neri spezzati al posto della rete). Aggiunto un velo di tela a maglia (`netVeil`): un piano con texture generata in codice (8×8 quadretti da 4,5 cm per piastrella, corde scure, alpha con mipmap) che si accende da 8 m a 14 m dalla camera; a 14 m il velo è pieno e le corde sottili vengono nascoste. Da vicino il velo è spento e si vedono solo le corde vere. Il velo si flette anche lui con la maglia.
- **Verifica** (hard outdoor, TV alta fissa, qualità media, 1280×720, Edge headless; partita in sviluppo `?avvio=1&set=1` con telefono finto + `window.swing`):
  - **Prima/dopo in partita** (`docs/screenshots/realismo/rete-reale/`): `prima-tv-alta.jpg` e `dopo-tv-alta.jpg` (stessa inquadratura TV alta, palla al servizio), `confronto-tv-alta-prima-dopo.jpg` (ritagli impilati: sopra griglia grossa in codice, sotto maglia fine con velo), `zoom-prima-tv-alta.jpg`, `zoom-dopo-tv-alta.jpg`. `prima-dal-lato-rete.jpg` e `dopo-dal-lato-rete.jpg`: replay «Campo dal lato rete» (camera a ~4 m dalla rete): prima corde spesse 1,5 cm, dopo maglia di corde sottili con nastro bianco e palo; `prima-dagli-spalti.jpg` / `dopo-dagli-spalti.jpg` dagli spalti.
  - **Piega da vicino** (`dopo-piega-maglia.jpg`, `dopo-piega-maglia-2.jpg`, `dopo-piega-nastro.jpg` e ritagli `zoom-piega-maglia.jpg`, `zoom-piega-nastro.jpg`): nel replay «Campo dal lato rete» la palla spinge la maglia a z = −4,2 m (`netView.hit` con gli stessi dati di un tocco vero: tipo `net`, velocità 24 m/s): la maglia si gonfia verso la camera e il nastro si piega; poi un tocco sul nastro (`cord`, z = −3,8 m) che lo tira in basso. Misura in pagina: scostamento massimo lungo x della maglia da 0,003 m (riposo) a 0,183 m al culmine, velo da 0 a 0,178 m; nastro colpito: maglia 0,021 m, velo 0,020 m. In partita dal vivo (TV alta) dopo 100 ms la maglia era a 0,149 m.
  - **Partita vera col bot** (frecce + `window.swing`, servizio del giocatore, 150 s, al meglio dei 3 set): rete `tennis-net.glb` caricata, 0 errori in console, 2 tocchi di nastro veri registrati da `match.netPing` (`cord`, z 0,26 e −0,46, 14,4 m/s); nessun colpo in pieno corpo della rete in quella partita.
  - `npx tsc --noEmit` pulito; `npm test` 244/244; `npm run build` pulito. Dieta: 68 GLB (limite 68), 14,84 MB (budget 16 MB), `tennis-net.glb` 48 KB.
- **Limiti**: il primo piano della piega è stato verificato con una chiamata di prova a `netView.hit` (stessa funzione e stessi dati di `match.netPing`) e non con un colpo in rete di una partita col bot (nelle partite di prova la palla ha toccato solo il nastro); il velo da lontano è una trama regolare generata in codice (le corde vere si vedono solo sotto gli 8 m); niente prova su telefono o TV fisici; l'asset non viene da Sketchfab (l'API non offre reti da tennis adatte) ma da Grab3D (CC0).
- **File toccati**: nuovi `public/models/net/tennis-net.glb`, `docs/screenshots/realismo/rete-reale/**`; modificati `src/render/net.ts`, `src/main.ts` (`netView.update(…, stage.camera)`), `assets/CREDITS.md`, `docs/{ASSETS,REALISMO-ASSET,REALISMO-TAPPE}.md`.

## Pallina Arman, replay con coda e tempo fermo, tre campi Sketchfab scartati (27/12, sera)

- **Cosa è stato fatto**
  - **Pallina Arman**: `ball-sf-arman.glb` rifatta dal sorgente Sketchfab (Arman.Abgaryan, CC BY 4.0, 1.277.630 triangoli = sfera 10.240 + 153 ciuffi di pelo 8.330) e messa come **predefinita**: sfera intera con texture originale 1024 WebP (121 KB), pelo unito, saldato e semplificato a 42.000 triangoli (`MeshoptSimplifier`, errore 0,0026), normali radiali, `gltfpack -cc -kn` → 684 KB. Rotazione dallo spin, feltro e pelo al contatto restano; ARTEL con `?palla=sf-artel`.
  - **Replay che non ferma più il punto** (`src/main.ts`): durante il replay la simulazione è ferma (`acc = 0`, `frameDt` solo per il cursore del replay a velocità `speed`): prima il gioco andava avanti e l'avversaria poteva servire e fare ace. Dopo il punto si registrano altri `REC_TAIL = 130` passi (0,54 s di gioco) e il replay parte a coda finita (`replayPending`, `replayTail`): la palla che spinge la maglia e ricade si vede tutta, non si stoppa più al contatto. Punti persi sul corpo della rete (`replayForNet`): inquadratura `contatto`/`contatto2` a turno e `REPLAY_SPEED_NET = 0.26` (circa 8,5 s). Il menu di fine partita aspetta replay e coda (`overAt`).
  - **Altre inquadrature ravvicinate** (`src/render/cameras.ts`): `REPLAY_SHOTS` = `contatto`, `contatto2`, `semivicino`, `venue`, `court`, `spalla`, `gradoni`; `contatto` 34° a circa 1,0 m (+x, +z), `contatto2` 36° a circa 1,0 m (+x, −z), `semivicino` 30° a circa 2,4 m; etichette «Primo piano palla 2» e «Mezzo primo piano».
  - **Tre campi Sketchfab** (local.yany «Tennis court» 492k triangoli; giovax1 «Red clay tennis court» e «Tennis-court-cement» 77,7k): scaricati, guardati in anteprima e scartati per la rete (cartoncini alfa / pannelli stilizzati 24,4 × 2,2 m): si tiene la maglia Grab3D. Anteprime in `docs/screenshots/realismo/rete-reale/candidati-sketchfab/`, elenco in `assets/CREDITS.md`.
- **Verifica** (hard, TV alta fissa, qualità media, 1280×720, Edge headless, partita in sviluppo col bot: servizio buono + risposta in forte anticipo `agoMs 40`, come un colpo in ritardo):
  - Due punti veri chiusi sul **corpo della rete** (`netPing.kind = 'net'`: z −3,35, y 0,70, 20,0 m/s; z −1,46, y 0,78, 19,5 m/s), non solo nastro.
  - Cronologia (`docs/screenshots/realismo/pallina-arman-replay/cronologia-replay.txt`): punto a t=16,63 s, coda 0,56 s, replay `contatto@0.26` (passi 488..997) da t=17,27 a 25,96 s con `mt` fermo a 4,15 per tutti gli 8,7 s e punteggio 0-1 invariato; servizio successivo a 1,2 s dalla fine; secondo punto in rete → replay `contatto2@0.26`. 0 errori in console.
  - Fotogrammi in `docs/screenshots/realismo/pallina-arman-replay/`: pallina nuova in primo piano (`01`–`03`: pelo e cucitura visibili), palla che arriva alla rete (`04`), contatto (`05`), buca nella maglia (`06`), palla che ricade (`07`), vista di lato `contatto2` (`08`).
  - In rotazione viste anche `semivicino`, `venue`, `court`, `spalla`, `gradoni` (prove precedenti, stessa build); `npx tsc --noEmit` pulito; `npm test` 244/244; `npm run build` pulito; dieta 68 GLB, 15,35 MB (`ball-sf-arman.glb` 684 KB).
- **Limiti**: provato solo a 1280×720, qualità media, superficie hard, con Edge headless; telefono e TV non provati; il punto sulla rete è stato prodotto dal bot (risposta in forte anticipo), non da un giocatore umano; la fine partita col menu in attesa del replay è verificata solo per lettura del codice, non in partita.
- **File toccati**: `public/models/balls/ball-sf-arman.glb`, `src/main.ts`, `src/render/cameras.ts`, `assets/CREDITS.md`, `docs/{ASSETS,REALISMO-ASSET,REALISMO-TAPPE}.md`, `docs/screenshots/realismo/pallina-arman-replay/**`, `docs/screenshots/realismo/rete-reale/candidati-sketchfab/**`.

## Ricerca reti da tennis in tutto il web: 5 candidate vere, nessuna migliore dell'attuale (27/12, notte)

- **Cosa è stato fatto**: ricerca su Sketchfab (API), vinish.dev, mint.gg, getcarve.app, 3dassets.dev, GitHub 3DFreeland, CGTrader, Free3D, TurboSquid, Blend Swap, 3D Warehouse, Poly Haven, OpenGameArt, Printables, Cults3D. Cinque reti scaricate come GLB e rese con la stessa luce/telecamera; galleria di confronto (con `index.html` autonomo) in `docs/screenshots/realismo/reti-confronte/`, elenco con autori e licenze in `assets/CREDITS.md`. **Nessun file del gioco modificato.**
- **Risultato**:
  - **Grab3D «Tennis Court» (in gioco ora)**: resta la migliore — vera maglia 3D, quadretti 4,5 cm, corde 3–4 mm.
  - **3DFreeland** (GitHub, CC BY 4.0, ~2.400 triangoli di rete dentro un modulo da 21.620): unica alternativa vera 3D, ma quadretti 9 cm e corde ~2 cm (2× e 5× più grosse), da ritagliare da un GLB da 6,6 MB.
  - **3dassets.dev** (CC0): 3D ma a barre, quadretti 35 cm, stile cartone.
  - **Carve** (CC0): low-poly, 988 triangoli, nastri.
  - **Mint** (CC0): bella (pali, nastro, retina con texture) ma 1,91 × 0,58 m, misura mini-tennis.
  - **vinish.dev** (CC BY 4.0): telo piatto con quadretti disegnati (alpha), sfarfalla.
  - **aledisalva** (Sketchfab): AI, non scaricabile. CGTrader/Free3D/TurboSquid a pagamento; 3D Warehouse licenza non CC; Poly Haven/OpenGameArt/BlendSwap nulla.
- **Verifica**: galleria aperta nel pannello Preview (22 immagini caricate, 0 rotte); niente da compilare o testare nel gioco (solo documentazione).
- **Limiti**: le anteprime sono render neutri con il visore di sviluppo (non la scena del gioco); la deformazione delle candidate non è stata provata.

## Rete costruita in codice e pallina gialla senza ombre (27/12, notte fonda)

- **Cosa è stato fatto**
  - **Rete fatta da noi, niente più GLB**: cancellato `public/models/net/tennis-net.glb` (Grab3D), via la cartella `public/models/net/` e il ramo `?rete=codice` (`NetView.source` = `custom`). Nuovi `src/render/netMesh.ts` (geometria) e `src/render/netTex.ts` (texture in codice); `src/render/net.ts` riscritto per montare i pezzi, piegarli e accendere il velo; costanti in `NET_LOOK` (`src/config.ts`).
    - Maglia come nelle foto: cordini neri tondi a 4 facce (raggio 2,9 mm), quadretti 5,7 cm, nodo a diamante su ogni incrocio (6 vertici, 8 triangoli), celle leggermente irregolari (onde di 1–2 mm), 69.904 triangoli in una chiamata.
    - Nastro bianco: profilo arrotondato a 16 punti, texture 512×128 con trama del tessuto e due file di cuciture; 2.304 triangoli.
    - Fascia centrale nera con manicotto sul nastro (come nella foto del campo); pali rotondi in legno (LatheGeometry 20 spicchi, venatura procedurale, cima arrotondata, 1,20 m) su piedino d'acciaio (piastra 28×24 cm + collarino), il legno si inclina se la palla prende il palo.
    - Velo da lontano: texture 160 px con 5×5 quadretti e nodi; si accende fra 8 e 14 m, da vicino è spento.
  - **Fisica più morbida** (`NET_SPEC`, `netMotion.ts`): corpo rete `bodyRebound` 0,12 → 0,055, `bodyDamp` 0,2 → 0,14; nastro pop 0,25–1,65 m/s e deviazione laterale 0,62 m/s (keep 15–35% invariato); tasca visiva più larga (σ 0,62 × 0,55 m, cap 0,28 m), ritorno più lento (2,2 Hz, τ 0,24 s, vita 0,95 s), frustata nastro 0,62. Test esistenti intatti: 244/244.
  - **Pallina** (`src/render/ball.ts`, `ball-sf-arman.glb`): texture ricolorata (feltro → giallo ottico, cucitura bianca piena e allargata di ~2 px), WebP 1024 in coda al BIN del GLB senza toccare la geometria meshopt (887 KB); feltro `MeshBasicMaterial` non illuminato (nessuna luce o ombra sulla pallina) con moltiplicatore scelto per ACES; pelo con `ShaderMaterial` (luce finta fissa 0,90–1,06, rumore oggetto ±10%, punte giallo chiaro). Colore al centro: outdoor 197,206,67 · terra 194,203,62 · erba 192,202,60 · indoor 197,206,67.
  - **Pelucchi dei replay** (`src/render/felt.ts`): 52 ciuffi per colpo, pool 150, sprite 1,1–2,6 cm, 16 peli curvi sottili con lanugine quasi assente (via le nuvolette tonde), alpha 0,55–0,85.
- **Verifica** (Edge headless 1280×720, qualità alta, sviluppo): 0 errori in console. Sonda corpo rete (22 m/s): tasca −0,16 m al picco, rimbalzo +0,06 m, ferma in ~0,7 s; sonda nastro: piega e frustata fotografate. Partita col bot: 2 giri da 110–125 s, punti veri con replay ×0,26 sul corpo rete e colpo di nastro; in rotazione `contatto`, `contatto2`, `semivicino`, `venue`, `court`, `spalla`, `gradoni`. Scatti in `docs/screenshots/realismo/rete-custom/` (01–12, `NOTE.txt`). `npx tsc --noEmit` pulito; `npm test` 244/244; `npm run build` pulito; dieta 67 GLB, 15,48 MB.
- **Limiti**: solo Edge headless 1280×720 e sonde in sviluppo; telefono e TV veri non provati; i colpi di nastro e sul corpo rete in partita li ha fatti il bot; il colore della pallina dipende dal tone mapping ACES dei quattro campi (tutti ACES).
- **File toccati**: nuovi `src/render/netMesh.ts`, `src/render/netTex.ts`, `docs/screenshots/realismo/rete-custom/**`; modificati `src/render/net.ts`, `src/render/netMotion.ts`, `src/render/ball.ts`, `src/render/felt.ts`, `src/config.ts`, `public/models/balls/ball-sf-arman.glb`, `assets/CREDITS.md`, `docs/{ASSETS,REALISMO-ASSET,REALISMO-TAPPE}.md`; rimosso `public/models/net/tennis-net.glb`.

## Rete piegata: costo misurato; palline alternative ricalibrate (28/12, notte)

- **La rete non rallenta il gioco quando si piega** (misura, nessuna modifica al codice della rete). Edge headless 1280×720, qualità alta, `?avvio=1&qualita=alta`, 46 fotogrammi per prova, 2 prove a riposo e 2 con colpo sul corpo rete (22 m/s): `net.update` a riposo **0,002 ms** per fotogramma; con la tasca aperta **0,15–0,27 ms** di media, massimo **1,5 ms** una volta sola (primo fotogramma, avvio del compilatore); distanza fra fotogrammi consecutivi (rAF) **8,3 ms** a riposo e **8,3–8,4 ms** con la rete piegata (massimo 10–11 ms in entrambi i casi). La piega costa ~0,2 ms su un budget di 16,6 ms (60 fps): non serve ottimizzare (il ciclo dei 45.454 vertici è già leggero).
- **Palline selezionabili: materiali rifatti per tutte** (`src/render/ball.ts`, nessun GLB modificato). Prima le altre palline usavano lo stesso moltiplicatore fisso della Arman (le texture con feltro chiaro venivano scure) e quelle senza texture (`sf-simple`, `3dassets`) finivano nel ramo del pelo (palla gialla piatta, cucitura bianca persa). Ora:
  - **Con texture**: il colore del materiale non illuminato si calcola da solo leggendo la texture (canvas 48×48): i pixel di feltro (saturi) vengono portati al giallo ottico di riferimento (0,50; 0,60 lineare), il blu dei pixel bianchi tiene le cuciture chiare; se la texture non ha feltro (solo bianco/grigio) decide il colore del materiale originale (fattore × mappa): giallo → feltro, altrimenti bianco. Se la texture ha il canale alpha usato come maschera si leggono comunque tutti i pixel.
  - **Senza texture** (`sf-simple`, `3dassets`): colori piatti dal modello — giallo → giallo ottico, bianco → bianco; cucitura visibile.
  - **Pelo**: solo per la Arman (mesh senza texture dentro un modello con feltro testurizzato).
  - Colore al centro della pallina (stessa sonda, qualità alta, outdoor): Arman 200,207,69 · sf-artel 200,202,67 · sf-tentrox 199,206,94 (prima 204,211,195: bianca) · sf-simple 205,209,149 (la zona centrale cade sulla cucitura bianca; controllata a vista: giallo + fascia bianca) · grab3d 201,207,117 (giallo un po' più chiaro, cuciture bianche) · mint67 199,206,65 · 3dassets 201,208,68. Tutte e 7 controllate a vista una per una e nel montaggio `balls-montage.jpg` (prima fila: Arman, Artel, Tentrox, Simple; seconda: Grab3D, Mint67, 3dassets).
- **Verifica**: `npx tsc --noEmit` pulito; `npm test` 244/244; `npm run build` pulito; Edge headless 1280×720 alta, 0 errori in pagina. Scatti in `docs/screenshots/realismo/palline-scelta/` (7 primi piani + `balls-montage.jpg` + `NOTE.txt`).
- **Limiti**: solo Edge headless e sonde in sviluppo; confronto del costo della rete fatto su questa macchina (su dispositivi lenti il costo cresce in proporzione, resta ~1–2% del budget); il colore delle palline dipende dal tone mapping ACES dei quattro campi (tutti ACES).
- **File toccati**: `src/render/ball.ts`, `docs/{REALISMO-TAPPE,ASSETS}.md`, `assets/CREDITS.md`, `docs/screenshots/realismo/palline-scelta/**`.

## Camere dinamiche e Bassa morbida (28/12) — Tappa 1 del piano

- **Bassa meno secca** (`src/render/cameras.ts` `TvCamera`, `src/render/spring.ts` nuovo, `RENDER.tv.spring = 2` in `src/config.ts`): la panoramica della bassa non usa più la discesa esponenziale (che partiva a velocità massima e si fermava di colpo). Ora segue una molla criticamente smorzata, in forma chiusa (esatta a qualsiasi passo): velocità zero in partenza, accelera fino al picco dopo ~0,15 s, rallenta fino a fermarsi senza mai superare il bersaglio. Con `damp.look` 0,3 s: ω = 2 / 0,3 = 6,67 rad/s. Il primo fotogramma a 60 fps percorre lo **0,57%** della panoramica (prima il 5,4%, il massimo); il picco è il 4,1% per fotogramma (prima 5,4% subito). Taglio netto (`cut`) e scuotimento leggero (`kick`) restano come prima; `alta` e `spalla` non cambiano.
- **Media e Lontana dinamiche** (`src/render/cameras.ts` `applyCamera`, `src/render/viewCamera.ts` nuovo): le due viste da lontano seguono il giocatore di lato e in profondità, con frazioni del suo spostamento dal punto di partenza (`PLAYER.x`, z 0) — a quel punto la posa è esattamente quella di prima:

| Vista | Camera (posX; posZ) | Sguardo (lookX; lookZ; lookY) | Limiti x camera |
| --- | --- | --- | --- |
| Lontana | 0,16; 0,28 | 0,75; 0,55; 0,18 | −46,5 … −12,5 (sala indoor: muro a −48,6) |
| Media | 0,50; 0,35 | 0,90; 0,60; 0,42 | −26 … −20,5 (dietro i teloni di tutti i campi) |

  `lookY` agisce solo quando il giocatore arretra dietro il punto di partenza (abbassa lo sguardo e lo tiene in fotogramma). La camera di Lontana non supera −46,5 m (resta dentro la sala indoor) e quella di Media non supera −20,5 m (resta dietro la linea dei teloni: −19,7 hard, −20,4 terra, −18,9 erba; indoor muro a −20,1). `ViewCamera` smorza l'inseguimento con la stessa molla (`RENDER.views.follow`: tau 0,35 s, guadagno 2, ω = 5,71 rad/s): partenza e arresto morbidi, nessuna sbavatura. Un cambio vista, un nuovo match, il ritorno dalla regia TV o un salto del giocatore oltre 3 m in un fotogramma (rientro in battuta a ogni punto) fanno un taglio netto, non una panoramica attraverso il campo. `vicina` e `pov` restano attaccate al giocatore come prima. In sviluppo `window.cam.view` espone il nuovo rig.
- **Test** (`npm test` 248/248, +4): `tests/cameras.test.ts` aggiornato (Lontana e Media seguono il giocatore di lato e in profondità, restano dietro di lui; su tutti e 4 gli stadi e in ogni punto raggiungibile il giocatore resta in fotogramma entro ±0,92, camera vicina alla linea di centro (|z| < 4), limiti e teloni rispettati; Bassa: primo passo < 1,2% della panoramica, picco dopo ≥ 5 fotogrammi, < 5% per passo, coda < 2% del picco, nessuna sbavatura, stesso risultato a 30 e 300 passi/s); `tests/viewFollow.test.ts` nuovo (2 test: molla morbida di Lontana/Media con partenza/arresto morbidi e indipendenza dal frame rate; taglio netto su cambio vista, reset e salto > 3 m; un giocatore che corre a 7 m/s non fa saltare la camera; Vicina e POV immediate). `tests/diet.test.ts` non toccato.
- **Prova nel browser** (Edge headless 1280×720, cemento outdoor, qualità alta, `?avvio=1&set=1`; sviluppo, 0 errori in console, solo l'avviso D3D X3595 già noto):
  - **Bassa** (`&tv=bassa`): il giocatore serve e corre a destra (z 1,6 → 4,05). La camera resta a (0,9; 1; −8,3); la panoramica totale è 6,21°, con passi per fotogramma che salgono da ≤ 0,08° nella partenza fino a 0,83° al picco e scendono fino a ~0,001°; a fine corsa il giocatore è centrato (x a schermo 0,000). Ritorno a sinistra (z 4,05 → 1,83): 5,56°, stesso andamento (picco 0,80°, prima parte ≤ 0,09°), giocatore di nuovo centrato. Gli intervalli fra fotogrammi nell'headless in questa sessione erano irregolari (raffiche da 7 ms e pause), quindi i numeri al browser sono una conferma a occhio del movimento; partenza/arresto morbidi, nessuna sbavatura e indipendenza dal frame rate sono misurati dai test.
  - **Media** (`&vista=media`): in attesa di servizio (giocatore a z 1,6) camera (−24; 7,5; 0,56); dopo servizio e corsa avanti+destra (giocatore −10,34; 3,61) camera (−23,02; 7,5; 1,25) con il giocatore in fotogramma (testa −0,23, piedi −0,58); giocatore indietro (−15,5; 1,6) camera (−25,56; 7,5; 0,56), piedi −0,63, testa −0,23.
  - **Lontana** (`&vista=lontana`): in attesa camera (−45; 17; 0,45); giocatore avanti+destra (−10,13; 3,82) camera (−44,66; 17; 1,05), piedi −0,66; giocatore indietro (−15,85; −1,6) camera (−45,56; 17; −0,45), piedi −0,81, testa −0,48. Tutto il circolo resta inquadrato.
  - **Scatti** in `docs/screenshots/realismo/camere-dinamiche/` (guardati a uno a uno): `bassa-attesa.jpg` (bassa con il battitore), `bassa-dopo-pan.jpg` e `bassa-ritorno.jpg` (battitore centrato dopo la panoramica), `media-attesa.jpg`, `media-avanti-destra.jpg`, `media-indietro.jpg`, `lontana-attesa.jpg`, `lontana-avanti-destra.jpg`, `lontana-indietro.jpg`; dati grezzi `bassa-samples.json`, `media-info.json`, `lontana-info.json`.
- **Limiti**: solo Edge headless 1280×720, cemento outdoor, qualità alta; telefono e TV veri non provati; il "sentito" della bassa e delle due viste dinamiche va giudicato giocando una partita vera; nella bassa il giocatore lontano resta fuori fotogramma (guarda il battitore), come prima.
- **File toccati**: `src/config.ts`, `src/render/cameras.ts`, `src/render/viewCamera.ts` (nuovo), `src/render/spring.ts` (nuovo), `src/main.ts`, `tests/cameras.test.ts`, `tests/viewFollow.test.ts` (nuovo), `docs/{REALISMO-TAPPE,MOVIMENTO-E-VISTE,ASSETS}.md`, `docs/screenshots/realismo/camere-dinamiche/**`.

## Ruoli veri a bordo campo (28/12) — Tappa 3 del piano

- **Cosa è stato fatto**: tutte le scansioni usate a bordo campo tornano alla qualità piena (dai GLB pre-dieta in `git show "7aec71b^:…"`) con UV sane, perché la dieta li aveva ridotti a ~1.000 triangoli con la texture a mosaico.
  - **Parte 1 — arbitro di sedia** (`src/render/officials.ts` nuovo, `src/render/court.ts`, `src/render/stadium.ts`, `public/models/people/seated.glb`, rimosso `public/models/stadium/umpire-figure-sf.glb`): via l'omino low-poly in piedi accanto alla sedia; sulla sedia ora siede una scansione vera (*Seated Gentleman in Suede Jacket*, restore50 CC BY 4.0, 7.200 triangoli, 167 KB). La sedia è anche girata verso il campo: prima `rotation.y = π + 0.4` la metteva di fianco (il davanti delle due sedie è +x nel file), ora `CHAIR_YAW = π/2` porta il davanti verso −z, cioè verso il centro campo. `officials.ts` tiene le misure native delle sedie (piano del sedile: 1,36 m nella mint, 1,35 m nella sf; il tetto della sf parte da 2,35 m) e calcola la posa del seduto: bacino sul sedile (1,69 m nella mint, 1,29 m nella sf), schiena verso lo schienale, gambe in avanti, testa sotto il tetto della sf (2,214 m contro 2,248 m), rivolta al campo. Altezza del seduto: 1,46 m (mint, sedia ingrandita del 24%) e 1,32 m (sf, per stare sotto il tetto).
  - **Verifiche parte 1**: `npx tsc --noEmit` pulito; `npm test` 250/250 (+2 in `tests/officials.test.ts`: posa sulle due sedie, sguardo al campo, testa sotto il tetto, dentro il telo e fuori dalle corsie; GLB vero con ≥5.000 triangoli, texture e meshopt, vecchio omino assente); `npm run build` pulito; dieta 66 GLB, 15,46 MB. Edge headless 1280×720, qualità alta, 0 errori in console: scatti ravvicinati in tutte e quattro le venue in `docs/screenshots/realismo/ruoli-reali/dopo1-*.jpg` (profilo e fronte su cemento, poi terra, erba, indoor).
  - **Parte 2 — giudici di linea** (`src/render/courtside.ts`, `courtsideKit.ts`, `officials.ts`, `venues/{types,hard,clay,grass,indoor}.ts`, `public/models/people/{burgundy,groom,dennis}.glb`): via i pupazzi a blocchi di `judgeGeo`, che erano fusi nell'unica mesh del kit. Ora ai tre punti di `judgeSpotsFor` stanno tre scansioni fotografiche vere, alte 1,76 m, con i piedi a terra e rivolte al centro campo: *Hotel Staff in Burgundy* (camicia bianca, cravatta e pantaloni bordeaux: 8.575 triangoli, 166 KB), *Groom in a Grey Suit* (7.199 triangoli, 159 KB) e *Dennis Posed 004* di Renderpeople (7.218 triangoli, 90 KB, texture PNG 378 KB → WebP 43 KB). Ogni venue ha il suo ordine dei tre (campo: `judges` in `Style.court`): cemento `dennis, burgundy, groom`; terra `burgundy, groom, dennis`; erba `groom, dennis, burgundy`; indoor `dennis, groom, burgundy`. Togliti dal kit `polo`, `trousers`, `cap`, `skin` (colori dei vecchi pupazzi); il kit resta una mesh unica per sacche, asciugamani e (se presente) panca di pietra.
  - **Verifiche parte 2**: `npx tsc --noEmit` pulito; `npm test` 251/251 (+1 in `tests/officials.test.ts`: tre giudici veri per venue, kind diversi, stesso punto e stesso sguardo del layout A6, GLB ≥ 5.000 triangoli con texture e meshopt, niente più `judgeGeo`; `tests/courtside.test.ts` aggiornato: colori del kit, terne di giudici distinte per venue, mesh del kit con sacche e asciugamani e confini verificati); dieta 66 GLB, 15,62 MB. Edge headless 1280×720, qualità alta, 0 errori in console: lati e fondo campo in tutte e quattro le venue in `docs/screenshots/realismo/ruoli-reali/dopo2-*.jpg`.
- **Limiti**: solo Edge headless 1280×720; telefono e TV veri non provati. Le scansioni non sono in tenuta da arbitro o da giudice di linea: giacca scamosciata, abito o camicia con cravatta, ma persone vere fotografate (niente cappellini né polo).
- **File toccati (parti 1–2)**: `src/render/officials.ts` (nuovo), `src/render/court.ts`, `src/render/stadium.ts`, `public/models/people/{seated,burgundy,groom,dennis}.glb`, `public/models/stadium/umpire-figure-sf.glb` (rimosso), `src/render/courtside.ts`, `src/render/courtsideKit.ts`, `src/render/venues/{types,hard,clay,grass,indoor}.ts`, `tests/officials.test.ts` (nuovo), `tests/courtside.test.ts`, `assets/CREDITS.md`.
