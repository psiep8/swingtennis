# UI arcade TV - stile permanente del gioco

Data: 29/12 (notte). Scelta permanente: da qui in avanti la TV e i menu si disegnano in stile **cabinato arcade**, non piu stile "club" (carta/ink). Non tornare indietro senza una richiesta esplicita dell'utente.

## Librerie e font (open source, recensioni molto positive)
- **NES.css 2.3.0** (MIT, https://github.com/nostalgic-css/NES.css): bottoni e container pixel (`nes-btn`, `nes-container is-rounded`), importata in `src/main.ts` da `node_modules/nes.css/css/nes.min.css`.
- **Press Start 2P** (OFL 1.1, CodeMan38 / Google Fonts): font pixel per titoli, punteggi, nomi in classifica e voci di menu; pacchetto `@fontsource/press-start-2p` (subset latin), importato in `src/main.ts`.
- **Anybody** (OFL 1.1, gia in progetto): testi lunghi, sottotitoli, aiuti.
- Palette in `src/style.css` (sezione `ARCADE CABINET UI`): indaco `#120a2e`/`#221257`/`#2f1a73`, giallo pallina `#ffd23f`, rosa `#ff4f79`, ciano `#3fe3ff`, crema `#fff6dc`, ombre nette `6px 6px 0 #07031a`.

## Regole UI in partita
- Mentre si gioca (`body.playing`) si vede **solo il punteggio** in alto a sinistra (nomi, punti, set, barra stamina), piu i due misuratori di servizio e carica che compaiono solo mentre si e in azione. Nascosti: orologio, riga servizio, velocita, messaggi, banner replay, barra viste, suggerimenti e pannello telefono.
- **Barra di precisione del servizio (M5)**: blocco `#serve` centrato (63% in alto): binario scuro `#16234a` con bordo `#07031a` e ombra netta, zone simmetriche rosa/ambra/verde/ciano attorno al centro (perfetto `#3fe3ff`, buono `#58e07a`, debole `#ffb43f`, male `#ff4f79`), cursore crema `#fff6dc` alto quanto il binario; sotto il suggerimento in Press Start 2P. Durante l'attesa (palla che rimbalza) il binario resta nascosto e si vede solo il suggerimento.
- **Feedback del colpo (F5)**: per i colpi umani lo schermo prende un velo dello stesso colore della qualita (opacita 0,10–0,18, sfuma in 0,5 s, `#shot-tint`) e vibra di 2–7 px (`#game.shake`, 0,26 s).
- Il pannello telefono (QR) ricompare solo se il telefono cade (pausa automatica) o nei menu.
- **Pausa**: `Esc` oppure `P`; sul joystick il tasto Cerchio (B) nei menu torna indietro/riprende. `Spazio` resta il colpo topspin (tenuto premuto): non e stato spostato.
- Menu pausa (`src/ui/menu.ts` schermate `paused`, `settings`, `controls`):
  - Riprendi
  - Impostazioni: Volume (0-100%, a scatti di 10), Vista (Lontana/Media/Vicina/POV/Regia TV), Qualita (Auto/Bassa/Media/Alta/Ultra) - applicate subito e salvate in `localStorage` (`tennis-phone.ui.v1`).
  - Comandi: tabella tastiera / joystick / telefono (`CONTROL_GROUPS`).
  - Esci dalla partita: torna al menu iniziale.
- Navigazione completa con frecce + Invio, joystick, telecomando "Menu TV" del telefono e mouse.

## File coinvolti
- `src/ui/menu.ts` (modello puro, test in `tests/menu.test.ts`)
- `src/ui/menuView.ts` (DOM, classi NES.css)
- `src/style.css` (sezione finale `ARCADE CABINET UI`)
- `src/main.ts` (import CSS/font, pausa manuale, `body.playing`, applicazione impostazioni)
- `src/audio/game-audio.ts` (`setVolume` su Howler)
