# UI moderna TV (G9, fase 0.3.0)

Data: 01/01/2027. Sostituisce `docs/UI-ARCADE.md` (stile cabinato arcade, rimosso con G9 `UI-8`).

## Regole
- Una sola famiglia di caratteri: **Anybody** (SIL Open Font License 1.1, file in `public/fonts/anybody-latin*.woff2`, credito in `assets/CREDITS.md`), due pesi: **500** e **800**.
- Pannelli scuri traslucidi (`--ui-panel`, `backdrop-filter`) e **un solo accento** (`--ui-accent: #d9e353`, il giallo pallina).
- Tutte le variabili CSS stanno in **`src/ui/theme.css`**. `src/style.css` contiene solo la base HUD in partita e non ha `:root` né `@font-face`.
- Transizioni e animazioni usano solo `transform` e `opacity`, con durate **120 / 180 / 280 ms** (`--ui-dur-1/2/3`).
- Bersagli di almeno **44 px** (`--ui-tap: 48px`), stessi comandi con dito, mouse, tastiera, joystick e telefono.
- «Riduci movimento»: l'opzione in Impostazioni → Accessibilità (`body.riduci-movimento`) e `prefers-reduced-motion` fermano animazioni, orbita della Home e scosse della camera; il cursore salta al posto invece di scivolare.

## Struttura
- `src/ui/menu.ts`: modello puro (schermate, righe, comandi, scelte, URL, salvataggio). Test in `tests/menu.test.ts`.
- `src/ui/navigation.ts`: **unico gestore di navigazione** (stato, rendering della schermata attiva, cursore a molla, eventi mouse/dito).
- `src/ui/components/cursor.ts`: molla critica smorzata, circa 180 ms (`springCursor`).
- `src/ui/components/dom.ts`: creazione elementi e icona a freccia.
- `src/ui/screens/menu.ts`, `controls.ts`, `character.ts`: schermate (menu, tabella comandi, Personaggio).
- `src/ui/menuView.ts`: collega il gestore a `#menu` e mostra la versione (`menu-foot`).
- `src/ui/theme.css`: tema completo (variabili, menu, schermata Personaggio, HUD moderno, scheda del colpo, pulsante pausa, riduci movimento).
- `src/ui/ingame.ts`: scheda del colpo e freccia del vento di debug.
- `src/app/settings.ts`: salva impostazioni TV (`swingtennis.ui.v1`) e scelte di Gioca (`swingtennis.play.v1`).

## Schermate (UI-1…UI-3)
- **Home**: Gioca, Personaggio, Impostazioni, Come si gioca; colonna a sinistra sopra lo stadio vivo con orbita lenta (`applyMenuOrbit`).
- **Gioca**: Avversario (atleta donna/uomo), Difficoltà, Superficie, Momento della giornata (come la sede, giorno, tramonto, notte), Formato (3 set o set singolo), Modalità (Arcade/Reale), Giocatori (1/2), Inizia, Indietro. Le scelte si salvano in `localStorage` e riempiono i parametri mancanti dell'indirizzo (i parametri URL vincono). Superficie, momento della giornata e avversario ricaricano il campo con `?avvio=1`; gli altri si applicano subito.
- **Impostazioni**: sezioni Audio (Volume), Comandi (Vista, Indicatori, Vento sulla palla, Tabella comandi), Grafica (Qualità), Replay (Replay automatico), Accessibilità (Riduci movimento), Indietro. Si applicano subito e si salvano.
- **Pausa**: Riprendi, Impostazioni, Nuova partita, Esci (torna alla Home).
- **Fine partita**: Rigioca, Cambia impostazioni. **Attesa telefono**: QR e «Continua con la tastiera» quando manca il Posto 1.
- **Personaggio**: elenco a sinistra, anteprima 3D a destra sopra lo stadio.

## In partita (UI-7)
Visibili solo: tabellone, pulsante pausa in alto a destra (`#pause-btn`), scheda del colpo in basso a sinistra (`#shot-note`: nome colpo, qualità, km/h; in verticale in alto a destra), esito del punto (`#message`) e cerchio del tempismo (3D). Nascosti durante il gioco: orologio, riga servizio, velocità, barra viste, suggerimenti, pannello telefono e velo colore `#shot-tint`.

## Verifica
- Test: `tests/menu.test.ts`, `tests/ui.test.ts`, `tests/cielo.test.ts` più i test esistenti adattati.
- Comandi: `npx tsc --noEmit`, `npm test`, `npm run build`.
