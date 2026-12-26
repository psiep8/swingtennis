# Tennis Phone: il documento della realtà

26 dicembre 2026. Campi e circoli **tuoi**, con la qualità visiva del video. Non una copia del video.

---

## 0. Da leggere prima

**Cosa si può ottenere nel browser.** Molto vicino al video: campo, luce, ombre, alberi, teloni, arredi, palla, rete, segni a terra, suoni. Più lontano: volti in primo piano, stoffa che si piega davvero, folla dettagliata come in TV. Il "100%" non lo prometto a nessuno: questo documento punta al massimo raggiungibile.

**Perché finora non ci sei arrivato.** Si sono aggiunte molte cose tutte insieme, senza un criterio per dire "questa è finita". Regola nuova: **una tappa, un confronto a occhio, poi la successiva.**

**Stato di partenza (controllato nel codice).**

| Cosa | Oggi |
|---|---|
| Atleti nuovi (MPFB) | si deformano con le animazioni; la causa precisa non è ancora diagnosticata |
| Correzione mia (`correzione-giocatori.patch`) | torna ai modelli che funzionano e fa correre le gambe durante la preparazione. **Applicala per prima** |
| Colpi registrati | 7 (diritto, rovescio a una e due mani, servizio, smash, due volée). Mancano slice veri, lob, smorzata, recuperi in allungo |
| Fisica palla | c'è già: aria, effetto, rimbalzo diverso per superficie |
| Vento, pioggia, umidità, temperatura | non ci sono |
| Vestiti che si muovono da soli | non ci sono |
| Suoni | **tutti sintetizzati al computer**, nessuna registrazione vera |
| Effetti a terra | polvere, detriti, segni di rimbalzo e di scivolata, ma al massimo 10 segni |

**Due livelli di qualità.** Alta (PC collegato alla TV) e Leggera (dispositivi vecchi). Tutto ciò che segue è per Alta; in Leggera si tolgono erba 3D, ombre mosse e folla animata.

---

## 1. Luce e ombre (la prima cosa da fare)

È quello che separa una foto da un cartone.

- **Un solo sole** per scena, caldo, a 30–45 gradi, così le ombre sono lunghe.
- **Cielo HDRI coerente** con quel sole (stessa direzione e ora). Fonte: [Poly Haven](https://polyhaven.com), CC0. Ne usi già quattro.
- **Ombre nette** sotto i giocatori e **ombre di contatto** sotto reti, panche, muretti.
- **Ombre degli alberi sul campo**, che si muovono col vento.
- **Ombre fisse "cotte"** in Blender (bake con Cycles) per tribune, recinzioni, edifici: costano quasi nulla in gioco.
- **Indoor:** file di lampade sul soffitto, 2–4 ombre deboli per giocatore, pavimento leggermente riflettente.
- **Sera:** torri faro, cielo scuro, alone intorno alle luci.

**Finito quando:** da uno screenshot si capisce da che parte è il sole e niente sembra galleggiare.

---

## 2. Superfici

### 2.1 Terra rossa

| Strato | Come | Fonte |
|---|---|---|
| Base | sabbia **fine** fotografata, tinta mattone. Oggi c'è una scansione di fango con sassolini | cerca "sand" su [Poly Haven](https://polyhaven.com) o [ambientCG](https://ambientcg.com) (CC0) |
| Rilievo | mappa normale della stessa sabbia, leggera | stessa fonte |
| Variazione | chiazze grandi di colore e umidità, per non vedere ripetizioni | generata da noi |
| Usura | zona chiara dietro le righe di fondo, strisciate, segni della stuoia, impronte | maschera dipinta da noi |
| Righe | nastro leggermente sporco di rosso, appena in rilievo | da noi |
| Polvere | nuvoletta a passi, scivolate, rimbalzi | particelle |

### 2.2 Erba

- Base fotografica di prato corto (oggi "Leafy Grass", che ha trifoglio e fili secchi: troppo selvatica per un campo).
- **Fili 3D** solo entro 10–15 m dalla camera. Studio: [erba di al-ro](https://al-ro.github.io/projects/grass) (controlla la licenza prima di copiare codice).
- Strisce di taglio alternate, che cambiano tono secondo l'angolo di vista.
- Fondo campo consumato fino alla terra, che **peggiora durante la partita**.
- Righe dipinte sull'erba, non nastri.

### 2.3 Cemento e sintetico

- Grana fine, vernice leggermente lucida, piccoli rattoppi e aloni.
- Due colori (campo e fuori campo).
- Da bagnato: più scuro e lucido, con riflessi.

**Finito quando:** una foto ravvicinata a 1 m dal suolo sembra materiale, non colore pieno.

---

## 3. Palla, rimbalzo, condizioni

### 3.1 Numeri reali

- Palla: diametro 6,54–6,86 cm, peso 56,0–59,4 g, lasciata da 254 cm rimbalza 135–147 cm.
- Il rimbalzo di una superficie dipende da **attrito** e **restituzione** (quanta velocità verticale ritorna). L'ITF li combina in un indice di velocità, in cinque categorie da lento (fino a 29) a veloce (45 e oltre): [opuscolo ITF](https://m.itftennis.com/media/2014/itf-court-surface-assessment-programmes-brochure.pdf).

Applicando la formula dell'indice ITF, 100×(1−attrito)+150×(0,81−restituzione), ai valori del tuo gioco (indicativo: l'ITF li misura in laboratorio):

| Superficie | Restituzione | Attrito | Indice | Categoria |
|---|---|---|---|---|
| Terra | 0,83 | 0,80 | 17 | lento |
| Cemento | 0,80 | 0,65 | 37 | medio |
| Indoor | 0,80 | 0,61 | 41 | medio-veloce |
| Erba | 0,74 | 0,55 | 56 | veloce |

L'ordine è giusto: **non riscrivere la fisica**, aggiungi le condizioni.

### 3.2 Umidità, temperatura, altitudine

L'attrito e la restituzione cambiano anche con umidità e usura del campo ([studio](https://www.jstage.jst.go.jp/article/jsmeshd/2016/0/2016_B-8/_article/-char/en)). Le quantità qui sotto **non sono misure**: sono valori di partenza per il gioco, da tarare giocando. Sul web le fonti sull'umidità si contraddicono.

| Condizione | Restituzione | Attrito | Aria | Si vede / si sente |
|---|---|---|---|---|
| Terra secca | +0,01 | −0,05 | | polvere abbondante, scivolata lunga |
| Terra umida | −0,04 | +0,05 | | colore scuro, niente polvere, suono sordo |
| Erba asciutta | 0 | 0 | | |
| Erba umida | −0,03 | −0,08 | | schizzo, palla bassa e rapida, giocatori che scivolano |
| Palla bagnata | −0,02 | | palla +3% di peso | colpo più sordo |
| Caldo (30 °C) | +0,02 | | densità −3% | palla viva |
| Freddo (8 °C) | −0,02 | | densità +4% | palla lenta |
| Altitudine 1.000 m | | | densità −11% | palla che vola |

Nel codice: `src/config.ts` (tabella condizioni), `src/sim/ball.ts` (**estendere**, non riscrivere: passare densità e vento). L'aria umida è leggermente **meno** densa di quella secca: l'effetto sul volo è minimo.

### 3.3 Vento

- Un solo valore condiviso (direzione, forza, raffiche) per **palla, alberi, teloni, bandiere, polvere, vestiti, capelli e audio**.
- Sulla palla: la resistenza dell'aria si calcola sulla velocità **relativa** al vento.
- Raffiche con numeri casuali con seme, per i test.
- Forze: calma 0–1 m/s, brezza 2–4, ventoso 5–8.

### 3.4 Come si vede la palla

- Feltro con peluria e cucitura, rotazione visibile (topspin, taglio, piatto).
- Si schiaccia un istante a terra e sulle corde.
- Ombra sempre visibile: è il riferimento per colpire.
- Scia appena accennata, solo nei colpi forti.

**Finito quando:** lo stesso colpo su terra, erba e cemento si riconosce a occhi chiusi dal suono e a volume zero dal rimbalzo.

---

## 4. Segni a terra, passi, scivolate

| Evento | Terra | Erba | Cemento |
|---|---|---|---|
| Passo | impronta, poca polvere | filo piegato, terra sul fondo | nulla |
| Scivolata | doppio solco con accumulo alla fine | strisciata con zolle | segno nero lieve, stridio |
| Rimbalzo | ovale nitido, allungato secondo l'angolo | macchia di gesso se prende la riga | nulla |
| Durata | fino al cambio campo | tutta la partita | pochi secondi |

Tecnica: invece di 10 rettangoli, **una "mappa di stato" del campo** (un'immagine in cui si disegna ogni segno). Nel progetto c'è già un inizio (`src/render/stateMap.ts`): va estesa a tutte le superfici, così i segni non costano di più col passare dei punti.

---

## 5. Personaggi

### 5.1 Il vincolo che nessuno ti ha detto

Il tuo repository è su GitHub. Molti modelli gratuiti o comprati **permettono l'uso nel gioco ma vietano di ridistribuire i file**: caricarli in un repository pubblico è ridistribuirli. Con quei file serve un repository privato, e va letta la licenza di ognuno.

### 5.2 Le strade

| Strada | Realismo | Costo | Note |
|---|---|---|---|
| Sistemare gli atleti MPFB/MakeHuman | buono | 0 | CC0. Prima va capito perché si deformano |
| [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) | buono | 0 | MIT, vestiti cuciti, niente completo da tennis (dal tuo `REALISMO-VIDEO.md`, non ricontrollato) |
| Modello da tennista a pagamento (es. [questo su CGTrader](https://www.cgtrader.com/3d-models/character/man/male-tennis-player-02), 50 $) | potenzialmente alto | 15–60 $ | da controllare: scheletro, peso (quello citato ha 137.000 poligoni, da ridurre), licenza. Mai sembianze di giocatori veri |
| [Mixamo](https://helpx.adobe.com/ca/creative-cloud/faq/mixamo-faq.html) | medio-buono | 0 | uso libero nei giochi, file grezzi non ridistribuibili |

### 5.3 Prova obbligatoria prima di accettare un modello

1. In `mocap-preview.html?model=NOME`: diritto, rovescio, servizio, volée.
2. Racchetta in mano, gomiti davanti al corpo, niente pelle che buca i vestiti.
3. Corsa: piedi che non scivolano.
4. Sotto 30.000–40.000 triangoli e 2,5 MB.

**Se fallisce un punto, non entra nel gioco.** Questa regola avrebbe evitato l'atleta storpiato.

### 5.4 Viso, pelle, capelli

Pelle con ruvidità variabile (non plastica), occhi con riflesso, capelli a ciocche, sudore che aumenta con la stanchezza.

---

## 6. Movimenti e colpi

### 6.1 Cosa serve

| Gruppo | Movimenti |
|---|---|
| Attesa | posizione pronta, peso sulle punte, saltello (split step) |
| Spostamenti | passi laterali, incrociati, corsa, scatto, frenata, cambio direzione, recupero al centro |
| Diritto | piatto, topspin, slice, in corsa, in allungo |
| Rovescio | una e due mani, slice, in allungo |
| Altri | lob, smorzata, smash, volée alte e basse |
| Servizio | lancio, piatto, slice, kick, atterraggio |
| Vita | palleggi prima del servizio, asciugarsi, esultare, protestare |

### 6.2 Fonti

| Fonte | Cosa dà | Licenza e limiti |
|---|---|---|
| [Tennis-MoCap](https://github.com/jdpulgarin/Tennis-MoCap) (già usato) | sei gesti, 17 giocatori, file BVH | CC BY-SA 3.0, senza dita |
| [Pacchetto da 24 mosse su TurboSquid](https://www.turbosquid.com/FullPreview/Index.cfm/ID/875417) | diritti, slice, lob, vari servizi, smash, fatti da un maestro | a pagamento; controlla se puoi metterlo nel repository |
| [Dataset dei servizi](https://github.com/jasnwag/tennis_serve_dataset) | 5.966 servizi in 3D, ricavati da riprese TV | CC BY 4.0; solo servizi, qualità da controllare |
| **Filmarti** con un amico che gioca | tutto quello che manca, con i tuoi gesti | vedi sotto |

**Da video a movimento:** [FreeMoCap](https://sourceforge.net/projects/the-freemocap-project.mirror/) è open source (AGPL) e usa normali telecamere. **GVHMR no** per un gioco da vendere: la [licenza](https://github.com/zju3dv/GVHMR/blob/main/LICENSE) lo limita a studio, ricerca e usi senza profitto.

Come filmare: telefono fermo su cavalletto, 60 fps o più, corpo intero sempre in vista, buona luce, un file per colpo, 5 ripetizioni.

### 6.3 Regole di animazione

- Le gambe seguono **sempre** la velocità reale; il busto prepara il colpo.
- Piedi bloccati a terra quando appoggiano.
- Il contatto palla-corde avviene sul fotogramma giusto.
- Passaggi morbidi (0,1–0,15 s) tra un movimento e l'altro.
- La testa segue la palla.
- La stanchezza si vede: postura, recupero più lento.

**Finito quando:** guardando senza palla si capisce quale colpo sta facendo.

---

## 7. Vestiti e capelli

- **Passo 1:** maglietta, pantaloncini o gonna **separati** dal corpo, con pieghe nella texture.
- **Passo 2:** qualche osso "a molla" su orlo, gonna e coda di capelli, spinti da movimento e vento. Esempio per three.js: [ZboingZboing](https://github.com/WebAR-rocks/threeZboingZboing) (controlla licenza e compatibilità).
- **Più avanti:** simulazione vera. [three-drape](https://github.com/serdarozturk/three-drape) (Apache 2.0) usa WebGPU, con un ripiego lento sul processore. Il tuo gioco usa WebGL: **non ora**.

---

## 8. Campo e oggetti

| Oggetto | Misure e dettagli |
|---|---|
| Campo | 23,77 × 8,23 m (singolare) o 10,97 m (doppio) |
| Spazio attorno (stadi) | circa 6,4 m dietro e 3,7 m ai lati |
| Rete | 0,914 m al centro, 1,07 m ai pali; maglia sottile, nastro bianco, cinghia centrale, cavo che vibra |
| Racchetta | lunga al massimo 73,7 cm; corde visibili che flettono, grip consumato |
| Arredi | sedia arbitro, panche, asciugamani, borse, bottiglie, tubi di palle, stuoia, rete tira-riga, ombrelloni, segnapunti |

Fonti: [Sketchfab](https://sketchfab.com) (filtro "Downloadable", solo CC0 o CC BY), Poly Haven. Marchi e loghi **inventati**.

---

## 9. I tuoi circoli e stadi

Ognuno ha una sua identità: cambiare solo il colore non basta.

| Nome di lavoro | Superficie | Ambiente | Luce e clima | Pubblico | Suoni |
|---|---|---|---|---|---|
| Circolo dei Pini | terra | pini marittimi, muretto, casetta col tetto in coppi, teloni verdi | pomeriggio caldo, brezza, polvere | 10–30 persone a bordo campo | cicale, voci, campi vicini |
| Prato Vecchio | erba | siepi, club house in legno, tribunetta bassa | mattino, nuvole che passano, erba umida | 100–300, composto | uccelli, silenzio |
| Arena del Porto | cemento blu | tribune in acciaio, mare e gru sullo sfondo | tramonto, vento forte | grande e rumoroso | gabbiani, folla |
| Palazzetto | indoor | travi a vista, pubblicità inventate, lampade | costante, niente vento | medio | eco |
| Notturno | terra o cemento | torri faro, città dietro | sera, umidità | medio-grande | boato raccolto |

**Alberi:** [EZ-Tree](https://github.com/dgreenheck/ez-tree) li genera in three.js e li muove col vento. Il vento va applicato anche alle loro ombre.

**Niente fondali finti:** via montagne a punta e sagome piatte vicine. Dietro il campo sempre recinzione, poi vegetazione o edifici, poi cielo.

---

## 10. Pubblico

- **Vicino (prime file):** 10–30 persone 3D animate, diverse per corpo e vestiti.
- **Medio:** stessa persona ripetuta con colori e tempi diversi; animazione calcolata dalla scheda grafica ([tecnica a texture](https://80.lv/articles/6-000-agents-on-one-game-thread-novel-high-performance-framework-for-gpu-driven-crowd-systems/), esempio non per three.js).
- **Lontano:** immagini piatte, mai in primo piano.
- **Comportamento:** testa che segue la palla, silenzio al servizio, mormorio, applauso dopo il punto proporzionato a lunghezza e importanza, qualcuno che si alza. Mai tutti insieme.
- Posti vuoti: una folla perfetta sembra finta.

---

## 11. Suoni

Oggi sono sintetici: sostituirli è il miglioramento più economico.

| Suono | Varianti minime |
|---|---|
| Colpo (piatto, topspin, slice; debole, medio, forte) | 6 per tipo |
| Rimbalzo per superficie, asciutta e bagnata | 6 |
| Passi e scivolate per superficie | 8 |
| Rete, nastro, palo | 4 |
| Pubblico: brusio, "ooh", applausi, boato | 5 |
| Ambiente per circolo | 1 lungo ciascuno |

**Fonti:** [Freesound](https://freesound.org) filtrando **Creative Commons 0** (per esempio [questa registrazione di palla e racchetta](https://freesound.org/s/439340)). La fonte migliore sei tu: registra al circolo con il telefono, con il permesso di chi gioca.

Regole: mai due volte di fila la stessa variante, volume e tono leggermente casuali, direzione stereo secondo la posizione.

---

## 12. Telecamera

- Dietro il giocatore, 3–5 m di altezza, obiettivo stretto (30–40 gradi): il grandangolo fa sembrare tutto un plastico.
- Segue con ritardo morbido.
- Replay: camera bassa a rete e rallentatore sul segno della palla.
- Un filo di sfocatura solo nei replay.

---

## 13. Ordine di lavoro

| Tappa | Contenuto | Si passa oltre solo se |
|---|---|---|
| 0 | Applicare la correzione | il giocatore è intero e corre |
| 1 | **Un circolo in terra**: luce, superficie, recinzione, alberi | uno screenshot accanto a una foto di un circolo vero non fa ridere |
| 2 | Un atleta che supera la prova del § 5.3 | superata la prova |
| 3 | Gambe, split step, colpi mancanti | si riconoscono i colpi |
| 4 | Segni a terra, polvere, scivolate | restano dopo 10 punti |
| 5 | Suoni veri | a occhi chiusi si capisce la superficie |
| 6 | Vento e condizioni | test e gioco coerenti |
| 7 | Pubblico | nessun movimento sincronizzato |
| 8 | Altri circoli e stadi | ognuno riconoscibile |
| 9 | Versione leggera per dispositivi vecchi | 30 immagini al secondo |

---

## 14. Prompt per la tua AI (uno alla volta)

```
Leggi DOCUMENTO-REALTA.md e AGENTS.md. Esegui SOLO la Tappa [N].
Prima di scrivere codice: elenca i file che toccherai, gli asset (con link e licenza)
e come dimostrerai che la tappa è finita.
Se un asset non è scaricabile o la licenza non è chiara, fermati e dimmelo:
non sostituirlo con forme disegnate da codice.
Alla fine: npm test, npm run build, e screenshot PRIMA e DOPO dalla stessa camera.
Guardali tu stesso ed elenca cosa sembra ancora finto. Non passare alla tappa dopo.
```

---

## 15. Cosa non è verificato

- Non ho scaricato né provato i modelli, i pacchetti di movimenti e le librerie nuove citate.
- Prezzi e licenze possono cambiare: rileggili quando scarichi.
- I valori di umidità, temperatura e acqua sono scelte di gioco da tarare.
- Niente è stato provato su TV, telefono o dispositivi vecchi.
