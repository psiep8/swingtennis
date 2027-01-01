# UI moderna TV (G9, fase 0.3.0 e giri UI del 01/01/2027)

Data: 01/01/2027. Sostituisce `docs/UI-ARCADE.md` (stile cabinato arcade, rimosso con G9 `UI-8`).

## Regole
- **Due famiglie libere** (SIL Open Font License 1.1, file in `public/fonts/`, crediti in `assets/CREDITS.md`):
  - **Fraunces** (variabile 500–800): titoli e marchio (menu, caricamento, Personaggio), peso **500**.
  - **Schibsted Grotesk** (variabile 500–800): righe, sottotitoli, schede, HUD e pagina telefono (`src/controller/style.css`).
  - Sulla TV si usano solo i pesi **500** e **800**. **Anybody** è stato rimosso dal progetto.
- **Menu centrale in vetro:** `#menu` è un velo a schermo intero centrato su entrambi gli assi, con sfocatura minima `backdrop-filter: blur(2px) saturate(1.02)` e vignetta leggera, così il venue dietro resta leggibile prima di giocare. La scheda `.nav-panel` è di vetro scuro traslucido (`--ui-panel: rgba(7, 14, 16, 0.58)`), bordo sottile `--ui-line`, raggio 24 px e ombra morbida. Tutto è centrato (titolo, linea di accento, sottotitolo, passi, schede, didascalie, meteo, riepilogo, aiuto, piede); solo le righe opzione restano etichetta a sinistra e valore a destra.
- **Un solo accento** (`--ui-accent: #d9e353`, il giallo pallina).
- Tutte le variabili CSS stanno in **`src/ui/theme.css`**. `src/style.css` contiene solo la base HUD in partita e non ha `:root` né `@font-face`.
- **Transizioni e animazioni:** `transform` e `opacity` più la dissolvenza sfocata dei pannelli (`filter: blur` in `navIn`/`navOut`), con durate **120 / 180 / 280 ms** (`--ui-dur-1/2/3`). Le clip di sfondo sono video veri che scorrono da soli; nessuno zoom, scala o deriva CSS.
- Bersagli di almeno **44 px** (`--ui-tap: 48px`), stessi comandi con dito, mouse, tastiera, joystick e telefono.
- **«Riduci movimento»** (`body.riduci-movimento`) e `prefers-reduced-motion`: fermano animazioni e scosse della camera, fermano il timer del montaggio e mettono i video in pausa sul fotogramma di copertina; il cursore salta al posto invece di scivolare.

## Avvio e caricamento (niente lampo del vecchio menu)
- **`index.html`**: stile critico in linea nell'`<head>` che, prima ancora che arrivi il CSS del gioco (server di sviluppo), nasconde HUD, pannello telefono, scheda colpo, messaggi e sfondo, e mostra subito la schermata di caricamento moderna (`#boot`) con Fraunces e Schibsted Grotesk. Così l'HTML grezzo/vecchio menu non si vede mai.
- `src/ui/components/boot.ts`: avanzamento a tappe (`Accendo la grafica…`, `Preparo il campo…`, `Preparo campo, spalti e cielo…`, `Preparo il pubblico e le luci…`, `Pronto`) con barra `#boot-bar`; alla fine `boot.ready()` mette `body.pronto`, fa sfumare la schermata (280 ms) e la nasconde.
- Se WebGL2 non parte, la schermata si chiude e resta il messaggio d'errore leggibile.

## Sfondo del menu: riprese TV in Home/Sede e scena viva in Gioca
- **`public/menu/venues/*.webm`**: **4 clip video reali** (VP9, 1280×720, ~10 s l'una, ~5,8 MB in totale) registrate dal canvas WebGL del gioco vivo con Edge headless e MediaRecorder (`tools/menu-videos.mjs`), rimuxate con ffmpeg senza ricodifica: `hard-tv.webm`, `clay-tv.webm`, `grass-tv.webm`, `indoor-tv.webm`, con 3 inquadrature della sede, stacchi duri e camera in movimento. Nessun video esterno: sono riprese del nostro motore, non foto zoomate. Non ci sono più clip registrate per giorno/tramonto/notte (il meteo della registrazione non corrispondeva a quello della prossima partita).
- **Miniature** in `public/menu/venues/*.webp` (640 px): 12 angoli (`panorama`, `orizzonte`, `lato`) e 12 Giornata catturate **dalla scena viva** con `tools/menu-shots.mjs … giornata` + `tools/menu-webp.py`, con cielo, stelle e riflettori veri.
- **`src/ui/venues.ts`**: dati puri delle sedi (nomi e luoghi inventati: Grande catino · Arena del Mare, Circolo dei Pini · Collina dei Pini, Club del giardino · Borgo del Giardino, Palazzetto notturno · Quartiere Luce), `tvFile`, `thumbFile`, `posterFile`, `TIME_NOTE`, `MONTAGE_SHOTS` (una clip per sede). `timeFile` è stato rimosso.
- **`src/ui/backdrop.ts`** e i due `<video class="bg-layer" muted playsinline loop preload="auto">` in `#menu-backdrop`: dissolvenza in opacità di 280 ms tra i due livelli, poster mentre il video carica. In Home, Impostazioni, Come si gioca e Gioca → Sede gira il **loop delle 4 sedi**: ogni **10 secondi** (`MENU_SHOT_MS = 10000`) cambia clip; in Sede resta bloccato sulla sede scelta (`tvFile(state.surface)`). In **Gioca → Giornata** e in partita i video si nascondono e si mettono in pausa: lo sfondo è la **scena 3D viva** con l'orbita lenta del menu e lo stesso cielo, meteo, vento, stelle e riflettori della partita. In Pausa e fine partita si nasconde e resta il campo vivo congelato. Con Riduci movimento i video restano in pausa sul poster e il timer non parte.
- **Gioca → Giornata: anteprima viva e previsione reale.** La previsione è calcolata da `src/sim/forecast.ts` (`forecastFor`, pura) con lo stesso seme, modalità e vento della partita che sta per iniziare: stato del cielo, vento medio in km/h, raffiche e direzione da cui soffia (bussola N=+x, E=+z). La riga sotto il titolo mostra meteo, vento e raffiche; la partita parte con lo stesso seme (`?seedmeteo` fisso, oppure `?previsione` interno portato tra le sedi; dopo una partita, Rivincita/Nuova partita/Esci ne sorteggiano uno nuovo). Il momento della giornata è solo **Giorno / Tramonto / Notte** (predefinito Giorno; niente «Come la sede» né `auto`). Cambiando scheda il cielo, le nuvole, le stelle e i riflettori cambiano dal vivo nella scena dietro il vetro; cambiando sede la pagina si ricarica in modo morbido mantenendo seme e momento e riapre Giornata. Iniziando la partita il meteo e il vento sono gli stessi dell'anteprima.
- **Cielo, stelle e riflettori (AMB-1 in partita).** `src/render/sky.ts` (`SkyMood`: day, dusk, night) e `src/render/cloudDome.ts` danno cielo e nuvole coerenti: giorno chiaro, tramonto ambrato con ombre lunghe, notte profonda con nuvole grigio-blu lunari. Di notte `src/render/stars.ts` accende una cupola procedurale di 1500 stelle (sempre visibile, anche con nuvole) e `src/render/floodlights.ts` accende 4 torri con riflettori veri per ogni sede all'aperto: `SpotLight` forti sul campo, pannelli bianchi luminosi su entrambe le facce e alone; di giorno le torri restano spente. Il palazzetto (indoor) tiene le luci del suo salone ma cambia cielo/nuvole. Tutto vale sia nell'anteprima di Giornata sia in partita, su tutte e 4 le sedi.
- I paesaggi esterni ai venue sono quelli attuali del gioco: renderli più realistici resta un lavoro futuro (`AMB-3`/`AMB-4`, condizione C4 / fase GIC).

## Schermate e passi di Gioca
- **Home**: scheda di vetro centrata con Gioca, Personaggio, Impostazioni, Come si gioca; QR telefono a destra, più stretto (`clamp(200px, 16vw, 320px)`), fuori dalla scheda. Sotto i 900 px di larghezza il QR diventa una barra compatta in basso (QR 84×84, stato sotto, `#pair` in `position: fixed`), la scheda si ferma prima della barra (`padding-bottom: 190px`, `max-height: calc(100vh - 202px)`) e il QR non si sovrappone mai alla scheda.
- **Gioca in 3 passi per priorità** (`MenuState.playStep`), con pastiglie dei passi centrate:
  1. **Sede**: quattro schede centrate con miniatura, superficie, nome e luogo; sotto, nome, superficie, cielo tipico e descrizione della sede scelta. Lo sfondo mostra subito la clip della sede scelta.
  2. **Giornata**: tre schede **Giorno / Tramonto / Notte** (predefinito Giorno) con miniatura viva e nota; riga di previsione con meteo, vento in km/h, raffiche e direzione («Poco nuvoloso · vento 11 km/h da E»), uguale a quella che si troverà giocando; lo sfondo è la scena viva che cambia subito con la giornata scelta.
  3. **Partita**: riepilogo sede + giornata + previsione; Avversario (atleta donna/uomo), Difficoltà, Formato (3 set o set singolo), Modalità (Arcade/Reale), Giocatori (1/2), Inizia, Indietro.
  - Tastiera/joystick/telefono: ← → cambiano la scelta, su/giù spostano la riga, Invio conferma, Esc/Indietro torna indietro di un passo (Partita → Giornata → Sede → Home). Mouse e dito: clic su schede, frecce e voci.
  - Le scelte si salvano in `localStorage` (`swingtennis.play.v1`); i parametri URL vincono. Sede, giornata o avversario diversi ricaricano il campo all'avvio della partita (`?avvio=1`); in Giornata il cambio sede usa un ricaricamento morbido che conserva seme e momento.
- **Impostazioni**: sezioni Audio (Volume), Comandi (Vista, Indicatori, Vento sulla palla, Tabella comandi), Grafica (Qualità), Replay (Replay automatico), Accessibilità (Riduci movimento), Indietro. Si applicano subito e si salvano. Spaziatura compatta: a 1440×900 sta in una schermata senza scorrere.
- **Come si gioca**: tabella tastiera/joystick/telefono in tre gruppi compatti, centrata, senza scorrere a 1440×900.
- **Pausa**: Riprendi, Impostazioni, Nuova partita, Esci (torna alla Home). **Fine partita**: Rigioca, Cambia impostazioni. **Attesa telefono**: QR e «Continua con la tastiera» quando manca il Posto 1.
- **Personaggio**: scheda di vetro centrata; elenco a sinistra, anteprima 3D a destra; titolo Fraunces. Mentre è aperta il QR si nasconde (`body.personaggio #pair`) per non coprire la scheda; torna alla chiusura.

## Animazioni e transizioni
- Cambio schermata o passo: il pannello vecchio diventa un fantasma inerte e sfuma con sfocatura (`navOut`, 180 ms); il nuovo entra dissolvendo da `blur(4px)` (`navIn`, 280 ms), con linea di accento (`lineIn`) e righe/schede/didascalie in cascata (`rowIn`, 280 ms, ritardo **18 ms** per voce). Nessuno scorrimento laterale. La sfocatura del vetro è solo 2 px.
- Apertura/chiusura menu: dissolvenza del velo (`menuIn`/`menuOut`, 280/180 ms) e dei video in opacità (280 ms).
- Valore cambiato: la cifra/etichetta della voce selezionata entra con `valueIn` (180 ms).
- Schede Sede e Giornata: sollevamento al passaggio del mouse, pressione, selezione con bordo e testo d'accento.
- Schemi esterni al menu: cursore a molla critica (~180 ms), linea del titolo che si allunga dal centro, marchio di caricamento pulsante, barra di caricamento con `transform: scaleX`.
- Tutte le durate e le curve sono variabili in `src/ui/theme.css` (`--ui-dur-1/2/3`, `--ui-ease`).

## Struttura
- `src/ui/menu.ts`: modello puro (schermate, passi di Gioca, righe, scelte dirette `menuChoose`, comandi, URL, salvataggio). Test in `tests/menu.test.ts`.
- `src/ui/navigation.ts`: **unico gestore di navigazione** (stato, rendering, cursore a molla, pannelli che sfumano, eventi mouse/dito/tastiera/telefono, notifica `onChange` allo sfondo).
- `src/ui/backdrop.ts`, `src/ui/venues.ts`: sfondo video (Home/Sede) e dati puri del montaggio; in Gioca → Giornata lo sfondo è la scena viva. Test in `tests/sfondo.test.ts`.
- `src/sim/forecast.ts`: previsione pura di meteo e vento all'inizio partita (`forecastFor`, `forecastText`, `windCompass`). Test in `tests/forecast.test.ts`.
- `src/ui/components/boot.ts`, `cursor.ts`, `dom.ts`: caricamento, molla del cursore, helper DOM.
- `src/ui/screens/menu.ts`, `controls.ts`, `character.ts`: schermate.
- `src/ui/menuView.ts`: collega il gestore a `#menu` e mostra la versione (`menu-foot`).
- `src/ui/theme.css`: tema completo (variabili, font, boot, sfondo video, menu in vetro, schede, Personaggio, HUD, scheda del colpo, riduci movimento).
- `src/app/game.ts`: avvia boot e sfondo, aggiorna l'avanzamento, collega `onChange`.
- `src/render/sky.ts`, `src/render/cloudDome.ts`: cieli dell'ora scelta e colori delle nuvole per giorno/tramonto/notte.
- `src/controller/style.css`: pagina telefono con Schibsted Grotesk.
- `src/style.css`: solo base HUD in partita.
- `src/render/stars.ts`, `src/render/floodlights.ts`: cupola di stelle procedurale e torri con riflettori forti per la notte. Test in `tests/notte.test.ts`.
- Test: `tests/ui.test.ts`, `tests/sfondo.test.ts`, `tests/menu.test.ts`, `tests/forecast.test.ts`, `tests/cielo.test.ts`, `tests/notte.test.ts`, `tests/regole.test.ts`.
- Strumenti: `tools/menu-videos.mjs` (registra le 4 clip Home/Sede dal gioco vero), `tools/menu-shots.mjs` (12 miniature-angolo + 12 miniature Giornata dalla scena viva con `giornata`), `tools/menu-webp.py` (converte in WebP 640 px).

## In partita (UI-7)
Visibili solo: tabellone, pulsante pausa in alto a destra (`#pause-btn`), scheda del colpo in basso a sinistra (`#shot-note`: nome colpo, qualità, km/h in giallo pallina; in verticale in alto a destra), esito del punto (`#message`) e cerchio del tempismo (3D). Nascosti durante il gioco: orologio, riga servizio, velocità, barra viste, suggerimenti, pannello telefono e velo colore `#shot-tint`.

## Verifica
- Comandi: `npx tsc --noEmit`, `npm test` (517/517), `npm run build`.
- Controlli headless con Edge sul gioco vero (server Vite `127.0.0.1:5173`), zero errori in console: sfocatura del menu `blur(2px) saturate(1.02)` e pannello `rgba(7, 14, 16, 0.58)`; in Home il video gira, in Gioca → Giornata il video è nascosto e in pausa e si vede la scena viva; previsione uguale a `window.weather` (seme 7: «Poco nuvoloso · vento 11 km/h da E», raffiche 22 km/h, copertura 0,4041); cambio scheda Giorno/Notte aggiorna dal vivo stelle (spente/accese), riflettori (spenti/accesi) e cielo; cambio sede con ricaricamento morbido conserva seme, previsione e momento; Inizia parte con lo stesso seme e lo stesso meteo; layout stretto a 860×640, 760×620 e 700×880: scheda sopra la barra QR, nessuna sovrapposizione.
- Fotogrammi guardati con occhi: tutte e 4 le sedi × giorno/tramonto/notte in partita (notte con stelle, torri, pannelli bianchi e alone; indoor invariato come luci), anteprima viva in Giornata e 12 miniature rigenerate dalla scena viva.
- Limiti: le clip WebM sono registrazioni del nostro gioco (solo Home/Sede; in Gioca → Giornata c'è la scena viva, quindi il meteo dell'anteprima è davvero quello della partita). Da provare su dispositivi veri: telefono, TV, joystick, tocco su schermo, 60 fps del cursore in video, lettore di schermo.
