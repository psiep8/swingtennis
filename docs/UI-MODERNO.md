# UI moderna TV (G9, fase 0.3.0 e secondo giro UI)

Data: 01/01/2027. Sostituisce `docs/UI-ARCADE.md` (stile cabinato arcade, rimosso con G9 `UI-8`).

## Regole
- Una sola famiglia di caratteri: **Anybody** (SIL Open Font License 1.1, file in `public/fonts/anybody-latin*.woff2`, credito in `assets/CREDITS.md`), due pesi: **500** e **800**.
- Pannelli scuri traslucidi (`--ui-panel`, `backdrop-filter`) e **un solo accento** (`--ui-accent: #d9e353`, il giallo pallina).
- Tutte le variabili CSS stanno in **`src/ui/theme.css`**. `src/style.css` contiene solo la base HUD in partita e non ha `:root` né `@font-face`.
- Transizioni e animazioni usano solo **`transform`** e **`opacity`**, con durate **120 / 180 / 280 ms** (`--ui-dur-1/2/3`); i movimenti lunghi (deriva dello sfondo) sono animazioni `transform` a 12 s.
- Bersagli di almeno **44 px** (`--ui-tap: 48px`), stessi comandi con dito, mouse, tastiera, joystick e telefono.
- «Riduci movimento»: l'opzione in Impostazioni → Accessibilità (`body.riduci-movimento`) e `prefers-reduced-motion` fermano animazioni, deriva dello sfondo e scosse della camera; il cursore salta al posto invece di scivolare.

## Avvio e caricamento (niente lampo del vecchio menu)
- **`index.html`**: stile critico in linea nell'`<head>` che, prima ancora che arrivi il CSS del gioco (server di sviluppo), nasconde HUD, pannello telefono, scheda colpo, messaggi e sfondo, e mostra subito la schermata di caricamento moderna (`#boot`). Così l'HTML grezzo/vecchio menu non si vede mai.
- `src/ui/components/boot.ts`: avanzamento a tappe (`Accendo la grafica…`, `Preparo il campo…`, `Preparo campo, spalti e cielo…`, `Preparo il pubblico e le luci…`, `Pronto`) con barra `#boot-bar`; alla fine `boot.ready()` mette `body.pronto`, fa sfumare la schermata di caricamento (280 ms) e la nasconde.
- Se WebGL2 non parte, la schermata di caricamento si chiude e resta il messaggio d'errore leggibile.

## Sfondo del menu: i 4 venue veri
- **`public/menu/venues/*.webp`** (24 immagini, 1600 px, ~5,7 MB): scatti veri presi dal gioco con `tools/menu-shots.mjs` (Edge headless sul server di sviluppo, stessa scena, luci, cielo e meteo) e convertiti con `tools/menu-webp.py`. Per ogni sede: `panorama`, `orizzonte`, `lato` con il cielo della sede, più `giorno`, `tramonto`, `notte` dall'angolazione con cielo e ambiente.
- **`src/ui/venues.ts`**: dati puri delle sedi (nomi e luoghi inventati: Grande catino · Arena del Mare, Circolo dei Pini · Collina dei Pini, Club del giardino · Borgo del Giardino, Palazzetto notturno · Quartiere Luce), nomi dei file, nota sulla giornata e sequenza del montaggio.
- **`src/ui/backdrop.ts`**: due livelli che si incrociano in opacità (280 ms). In Home, Impostazioni e Come si gioca va un **montaggio continuo**: ogni **10 secondi** (`MENU_SHOT_MS = 10000`) cambia scena; i 4 venue si alternano in fila (cemento → terra → erba → palazzetto) e a ogni ritorno cambiano angolazione (3 giri × 4 sedi = 12 scatti, deriva lenta `transform` di 12 s). In **Gioca** lo sfondo è bloccato sulla sede e sulla giornata scelte e cambia subito quando si cambia scelta. In Pausa e fine partita lo sfondo si nasconde e resta il campo vivo congelato.
- I paesaggi esterni ai venue sono quelli attuali del gioco: renderli più realistici resta un lavoro futuro (condizione C4 / fase GIC).

## Schermate e passi di Gioca
- **Home**: Gioca, Personaggio, Impostazioni, Come si gioca; colonna a sinistra sopra lo sfondo dei venue.
- **Gioca in 3 passi per priorità** (`MenuState.playStep`):
  1. **Sede**: quattro schede con miniatura vera, superficie, nome e luogo; sotto, nome, superficie, cielo tipico e descrizione della sede scelta. Lo sfondo mostra subito la sede scelta.
  2. **Giornata**: schede «Come la sede», «Giorno», «Tramonto», «Notte» con miniatura e nota; riga «Meteo e vento reali: cambiano a ogni partita»; lo sfondo cambia subito con la giornata scelta.
  3. **Partita**: riepilogo sede + giornata; Avversario (atleta donna/uomo), Difficoltà, Formato (3 set o set singolo), Modalità (Arcade/Reale), Giocatori (1/2), Inizia, Indietro.
  - Tastiera/joystick/telefono: ← → cambiano la scelta, su/giù spostano la riga, Invio conferma, Esc/Indietro torna indietro di un passo (Partita → Giornata → Sede → Home). Mouse e dito: clic sulle schede, sulle frecce e sulle voci.
  - Le scelte si salvano in `localStorage` (`swingtennis.play.v1`); i parametri URL vincono. Sede, giornata o avversario diversi ricaricano il campo all'avvio della partita (`?avvio=1`).
- **Impostazioni**: sezioni Audio (Volume), Comandi (Vista, Indicatori, Vento sulla palla, Tabella comandi), Grafica (Qualità), Replay (Replay automatico), Accessibilità (Riduci movimento), Indietro. Si applicano subito e si salvano.
- **Pausa**: Riprendi, Impostazioni, Nuova partita, Esci (torna alla Home).
- **Fine partita**: Rigioca, Cambia impostazioni. **Attesa telefono**: QR e «Continua con la tastiera» quando manca il Posto 1.
- **Personaggio**: elenco a sinistra, anteprima 3D a destra sopra lo sfondo.

## Animazioni e transizioni
- Cambio schermata o passo: il pannello vecchio sfuma e scivola via (`navOut`, 180 ms), il nuovo entra con titolo, linea di accento (`lineIn`) e righe/schede a cascata (`rowIn`, 280 ms, ritardo 26 ms per voce).
- Valore cambiato: la cifra/etichetta della voce selezionata entra con `valueIn` (180 ms).
- Schede Sede e Giornata: sollevamento al passaggio del mouse, pressione, selezione con bordo e testo d'accento; sfondo in dissolvenza tra una scelta e l'altra.
- Chiusura menu: sfumatura del velo e del pannello (180 ms) prima di lasciare il campo vivo.
- Schemi esterni al menu: cursore a molla critica (~180 ms), linea del titolo che si allunga, pulsante di caricamento pulsante, barra di caricamento che avanza solo con `transform: scaleX`.
- Tutte le durate e le curve sono variabili in `src/ui/theme.css` (`--ui-dur-1/2/3`, `--ui-ease`).

## Struttura
- `src/ui/menu.ts`: modello puro (schermate, passi di Gioca, righe, scelte dirette `menuChoose`, comandi, URL, salvataggio). Test in `tests/menu.test.ts`.
- `src/ui/navigation.ts`: **unico gestore di navigazione** (stato, rendering, cursore a molla, pannelli che sfumano, eventi mouse/dito/tastiera/telefono, notifica `onChange` allo sfondo).
- `src/ui/backdrop.ts`, `src/ui/venues.ts`: sfondo dei venue e dati puri del montaggio. Test in `tests/sfondo.test.ts`.
- `src/ui/components/boot.ts`, `src/ui/components/cursor.ts`, `src/ui/components/dom.ts`: caricamento, molla del cursore, helper DOM.
- `src/ui/screens/menu.ts`, `controls.ts`, `character.ts`: schermate.
- `src/ui/menuView.ts`: collega il gestore a `#menu` e mostra la versione (`menu-foot`).
- `src/ui/theme.css`: tema completo (variabili, boot, sfondo, menu, schede, Personaggio, HUD moderno, scheda del colpo, pausa, riduci movimento).
- `src/app/game.ts`: avvia boot e sfondo, aggiorna l'avanzamento durante il caricamento, collega `onChange`.
- `src/style.css`: solo base HUD in partita.
- `tests/ui.test.ts`, `tests/sfondo.test.ts`, `tests/menu.test.ts`, `tests/cielo.test.ts`, `tests/regole.test.ts`: controlli statici e puri.
- Strumenti: `tools/menu-shots.mjs` (scatti dei venue dal gioco vero) e `tools/menu-webp.py` (conversione WebP 1600 px).

## In partita (UI-7)
Visibili solo: tabellone, pulsante pausa in alto a destra (`#pause-btn`), scheda del colpo in basso a sinistra (`#shot-note`: nome colpo, qualità, km/h; in verticale in alto a destra), esito del punto (`#message`) e cerchio del tempismo (3D). Nascosti durante il gioco: orologio, riga servizio, velocità, barra viste, suggerimenti, pannello telefono e velo colore `#shot-tint`.

## Verifica
- Comandi: `npx tsc --noEmit`, `npm test`, `npm run build`.
- Scatti del secondo giro UI in `docs/g9/ui-menu/` (`01-caricamento.png` … `07-gioca-partita.png`): presi dal browser con Edge headless; controllato che durante il caricamento HUD e pannello telefono siano nascosti, che il montaggio cambi sede dopo 10 s, che lo sfondo segua sede e giornata scelte e che non ci siano errori in console.
- Da provare su dispositivi veri: telefono/TV/joystick, 60 fps del cursore in video, lettore di schermo.
