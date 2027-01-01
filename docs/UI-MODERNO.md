# UI moderna TV (G9, fase 0.3.0 e giri UI del 01/01/2027)

Data: 01/01/2027. Sostituisce `docs/UI-ARCADE.md` (stile cabinato arcade, rimosso con G9 `UI-8`).

## Regole
- **Due famiglie libere** (SIL Open Font License 1.1, file in `public/fonts/`, crediti in `assets/CREDITS.md`):
  - **Fraunces** (variabile 500–800): titoli e marchio (menu, caricamento, Personaggio), peso **500**.
  - **Schibsted Grotesk** (variabile 500–800): righe, sottotitoli, schede, HUD e pagina telefono (`src/controller/style.css`).
  - Sulla TV si usano solo i pesi **500** e **800**. **Anybody** è stato rimosso dal progetto.
- **Menu centrale in vetro:** `#menu` è un velo a schermo intero centrato su entrambi gli assi, con `backdrop-filter: blur(16px) saturate(1.06)` e vignetta scura radiale. La scheda `.nav-panel` è di vetro scuro traslucido (`--ui-panel: rgba(7, 14, 16, 0.62)`), bordo sottile `--ui-line`, raggio 24 px e ombra morbida. Tutto è centrato (titolo, linea di accento, sottotitolo, passi, schede, didascalie, meteo, riepilogo, aiuto, piede); solo le righe opzione restano etichetta a sinistra e valore a destra.
- **Un solo accento** (`--ui-accent: #d9e353`, il giallo pallina).
- Tutte le variabili CSS stanno in **`src/ui/theme.css`**. `src/style.css` contiene solo la base HUD in partita e non ha `:root` né `@font-face`.
- **Transizioni e animazioni:** `transform` e `opacity` più la dissolvenza sfocata dei pannelli (`filter: blur` in `navIn`/`navOut`), con durate **120 / 180 / 280 ms** (`--ui-dur-1/2/3`). Le clip di sfondo sono video veri che scorrono da soli; nessuno zoom, scala o deriva CSS.
- Bersagli di almeno **44 px** (`--ui-tap: 48px`), stessi comandi con dito, mouse, tastiera, joystick e telefono.
- **«Riduci movimento»** (`body.riduci-movimento`) e `prefers-reduced-motion`: fermano animazioni e scosse della camera, fermano il timer del montaggio e mettono i video in pausa sul fotogramma di copertina; il cursore salta al posto invece di scivolare.

## Avvio e caricamento (niente lampo del vecchio menu)
- **`index.html`**: stile critico in linea nell'`<head>` che, prima ancora che arrivi il CSS del gioco (server di sviluppo), nasconde HUD, pannello telefono, scheda colpo, messaggi e sfondo, e mostra subito la schermata di caricamento moderna (`#boot`) con Fraunces e Schibsted Grotesk. Così l'HTML grezzo/vecchio menu non si vede mai.
- `src/ui/components/boot.ts`: avanzamento a tappe (`Accendo la grafica…`, `Preparo il campo…`, `Preparo campo, spalti e cielo…`, `Preparo il pubblico e le luci…`, `Pronto`) con barra `#boot-bar`; alla fine `boot.ready()` mette `body.pronto`, fa sfumare la schermata (280 ms) e la nasconde.
- Se WebGL2 non parte, la schermata si chiude e resta il messaggio d'errore leggibile.

## Sfondo del menu: riprese TV vere dei 4 venue
- **`public/menu/venues/*.webm`**: **16 clip video reali** (VP9, 1280×720) registrate dal canvas WebGL del gioco vivo con Edge headless e MediaRecorder (`tools/menu-videos.mjs`), rimuxate con ffmpeg senza ricodifica:
  - 4 clip `hard-tv.webm`, `clay-tv.webm`, `grass-tv.webm`, `indoor-tv.webm`: 10 s l'una, 3 inquadrature della sede con stacchi duri (panoramica, spalti, campo/orizzonte), camera in movimento.
  - 12 clip `{sede}-{giorno,tramonto,notte}-tv.webm`: 6 s l'una, 2 inquadrature, per la scelta della giornata in Gioca.
  - Peso: circa **14 MB** in totale per le 16 clip, **0,9 MB** per le 24 miniature WebP da 640 px. Nessun video esterno: sono riprese del nostro motore, non foto zoomate.
- **Miniature** in `public/menu/venues/*.webp` (640 px): 12 angoli (`panorama`, `orizzonte`, `lato`) da `tools/menu-shots.mjs` + `tools/menu-webp.py`; 12 miniature Giornata estratte da un fotogramma delle clip vere con `tools/menu-thumbnails.py`.
- **`src/ui/venues.ts`**: dati puri delle sedi (nomi e luoghi inventati: Grande catino · Arena del Mare, Circolo dei Pini · Collina dei Pini, Club del giardino · Borgo del Giardino, Palazzetto notturno · Quartiere Luce), `tvFile`, `timeFile`, `thumbFile`, `posterFile`, nota sulla giornata e `MONTAGE_SHOTS` (una clip per sede).
- **`src/ui/backdrop.ts`** e i due `<video class="bg-layer" muted playsinline loop preload="auto">` in `#menu-backdrop`: dissolvenza in opacità di 280 ms tra i due livelli, poster mentre il video carica. In Home, Impostazioni e Come si gioca gira il **loop delle 4 sedi**: ogni **10 secondi** (`MENU_SHOT_MS = 10000`) cambia clip (cemento → terra → erba → palazzetto → cemento). In **Gioca** lo sfondo è bloccato su sede e giornata scelte (`timeFile(state.surface, state.timeOfDay)`) e cambia subito quando si cambia scelta. In Pausa e fine partita si nasconde e resta il campo vivo congelato. Con Riduci movimento i video restano in pausa sul poster e il timer non parte.
- **Cielo dell'ora scelta:** `TIME_SKIES` in `src/render/sky.ts` (giorno, tramonto, notte) e le tinte delle nuvole in `src/render/cloudDome.ts` (`day`, `dusk`, `night`) ora cambiano davvero la scena: giorno chiaro, tramonto ambrato con ombre lunghe, notte blu scura con nuvole lunari e fari più bassi. Prima le clip giorno/tramonto/notte risultavano tutte diurne.
- I paesaggi esterni ai venue sono quelli attuali del gioco: renderli più realistici resta un lavoro futuro (condizione C4 / fase GIC; `AMB-1` completo).

## Schermate e passi di Gioca
- **Home**: scheda di vetro centrata con Gioca, Personaggio, Impostazioni, Come si gioca; QR telefono a destra, più stretto (`clamp(200px, 16vw, 320px)`), fuori dalla scheda.
- **Gioca in 3 passi per priorità** (`MenuState.playStep`), con pastiglie dei passi centrate:
  1. **Sede**: quattro schede centrate con miniatura, superficie, nome e luogo; sotto, nome, superficie, cielo tipico e descrizione della sede scelta. Lo sfondo mostra subito la clip della sede scelta.
  2. **Giornata**: schede «Come la sede», «Giorno», «Tramonto», «Notte» con miniatura e nota; riga «Meteo e vento reali: cambiano a ogni partita»; lo sfondo cambia subito con la clip della giornata scelta.
  3. **Partita**: riepilogo sede + giornata; Avversario (atleta donna/uomo), Difficoltà, Formato (3 set o set singolo), Modalità (Arcade/Reale), Giocatori (1/2), Inizia, Indietro.
  - Tastiera/joystick/telefono: ← → cambiano la scelta, su/giù spostano la riga, Invio conferma, Esc/Indietro torna indietro di un passo (Partita → Giornata → Sede → Home). Mouse e dito: clic su schede, frecce e voci.
  - Le scelte si salvano in `localStorage` (`swingtennis.play.v1`); i parametri URL vincono. Sede, giornata o avversario diversi ricaricano il campo all'avvio della partita (`?avvio=1`).
- **Impostazioni**: sezioni Audio (Volume), Comandi (Vista, Indicatori, Vento sulla palla, Tabella comandi), Grafica (Qualità), Replay (Replay automatico), Accessibilità (Riduci movimento), Indietro. Si applicano subito e si salvano. Spaziatura compatta: a 1440×900 sta in una schermata senza scorrere.
- **Come si gioca**: tabella tastiera/joystick/telefono in tre gruppi compatti, centrata, senza scorrere a 1440×900.
- **Pausa**: Riprendi, Impostazioni, Nuova partita, Esci (torna alla Home). **Fine partita**: Rigioca, Cambia impostazioni. **Attesa telefono**: QR e «Continua con la tastiera» quando manca il Posto 1.
- **Personaggio**: scheda di vetro centrata; elenco a sinistra, anteprima 3D a destra; titolo Fraunces. Mentre è aperta il QR si nasconde (`body.personaggio #pair`) per non coprire la scheda; torna alla chiusura.

## Animazioni e transizioni
- Cambio schermata o passo: il pannello vecchio diventa un fantasma inerte e sfuma con sfocatura (`navOut`, 180 ms); il nuovo entra dissolvendo da `blur(10px)` (`navIn`, 280 ms), con linea di accento (`lineIn`) e righe/schede/didascalie in cascata (`rowIn`, 280 ms, ritardo **18 ms** per voce). Nessuno scorrimento laterale.
- Apertura/chiusura menu: dissolvenza del velo (`menuIn`/`menuOut`, 280/180 ms) e dei video in opacità (280 ms).
- Valore cambiato: la cifra/etichetta della voce selezionata entra con `valueIn` (180 ms).
- Schede Sede e Giornata: sollevamento al passaggio del mouse, pressione, selezione con bordo e testo d'accento.
- Schemi esterni al menu: cursore a molla critica (~180 ms), linea del titolo che si allunga dal centro, marchio di caricamento pulsante, barra di caricamento con `transform: scaleX`.
- Tutte le durate e le curve sono variabili in `src/ui/theme.css` (`--ui-dur-1/2/3`, `--ui-ease`).

## Struttura
- `src/ui/menu.ts`: modello puro (schermate, passi di Gioca, righe, scelte dirette `menuChoose`, comandi, URL, salvataggio). Test in `tests/menu.test.ts`.
- `src/ui/navigation.ts`: **unico gestore di navigazione** (stato, rendering, cursore a molla, pannelli che sfumano, eventi mouse/dito/tastiera/telefono, notifica `onChange` allo sfondo).
- `src/ui/backdrop.ts`, `src/ui/venues.ts`: sfondo video dei venue e dati puri del montaggio. Test in `tests/sfondo.test.ts`.
- `src/ui/components/boot.ts`, `cursor.ts`, `dom.ts`: caricamento, molla del cursore, helper DOM.
- `src/ui/screens/menu.ts`, `controls.ts`, `character.ts`: schermate.
- `src/ui/menuView.ts`: collega il gestore a `#menu` e mostra la versione (`menu-foot`).
- `src/ui/theme.css`: tema completo (variabili, font, boot, sfondo video, menu in vetro, schede, Personaggio, HUD, scheda del colpo, riduci movimento).
- `src/app/game.ts`: avvia boot e sfondo, aggiorna l'avanzamento, collega `onChange`.
- `src/render/sky.ts`, `src/render/cloudDome.ts`: cieli dell'ora scelta e colori delle nuvole per giorno/tramonto/notte.
- `src/controller/style.css`: pagina telefono con Schibsted Grotesk.
- `src/style.css`: solo base HUD in partita.
- Test: `tests/ui.test.ts`, `tests/sfondo.test.ts`, `tests/menu.test.ts`, `tests/cielo.test.ts`, `tests/regole.test.ts`.
- Strumenti: `tools/menu-videos.mjs` (registra le 16 clip dal gioco vero), `tools/menu-shots.mjs` (12 miniature-angolo), `tools/menu-webp.py` (converte in WebP 640 px), `tools/menu-thumbnails.py` (estrae le 12 miniature Giornata dalle clip).

## In partita (UI-7)
Visibili solo: tabellone, pulsante pausa in alto a destra (`#pause-btn`), scheda del colpo in basso a sinistra (`#shot-note`: nome colpo, qualità, km/h in giallo pallina; in verticale in alto a destra), esito del punto (`#message`) e cerchio del tempismo (3D). Nascosti durante il gioco: orologio, riga servizio, velocità, barra viste, suggerimenti, pannello telefono e velo colore `#shot-tint`.

## Verifica
- Comandi: `npx tsc --noEmit`, `npm test`, `npm run build`.
- Scatti in `docs/g9/ui-menu/` (`01-caricamento.png` … `10-personaggio.png`): presi con Edge headless a 1440×900; controllato che i due `<video>` siano in riproduzione con `currentSrc` WebM, che il montaggio cambi clip dopo 10 s, che in Gioca lo sfondo segua sede e giornata (`hard-tv` → `clay-tv` → `clay-notte-tv`), che la scheda sia centrata (centro 720, 450) con sfocatura attiva e senza sovrapposizioni col QR, font caricati, «Riduci movimento» in pausa sul poster (tempo fermo a 3,16 s), zero errori in console. Controllo responsive a 1440×900, 1280×720 e 1024×768: centro scheda esatto, QR mai sovrapposto, zero scorrimento in Impostazioni e Come si gioca (e `scrollHeight - clientHeight = 0`). Prima degli scatti finali sono stati guardati i fotogrammi delle 12 clip giorno/tramonto/notte di tutte le sedi per correggere il cielo; il QR si nasconde mentre Personaggio è aperto.
- Limiti: le clip sono registrazioni del nostro gioco, non riprese esterne; il meteo mostrato nelle clip è quello della registrazione (in partita resta dinamico). Da provare su dispositivi veri: telefono, TV, joystick, tocco su schermo, 60 fps del cursore in video, lettore di schermo.
