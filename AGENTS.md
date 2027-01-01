# SwingTennis — project rules

Browser tennis game with motion controls: the PC (HDMI to TV) renders the match, a phone opened via QR code is the racket.
Always answer the user in **Italian**, in plain words. The user is not necessarily a programmer.

## Stack (do not change without asking)
- TypeScript (strict), Vite, three.js (WebGLRenderer first), PeerJS (WebRTC), Howler.js.
- No game engine, no physics engine, no UI framework.
- Open-source code. Assets are CC0, CC BY or CC BY-SA, or made by us; prefer CC0, then CC BY. Prefer realistic, customisable assets (realism is the top priority). Every third-party asset is logged in `assets/CREDITS.md` with author, URL and exact licence.
- No real tournament, athlete or brand names.

## Layout
- `src/sim/` ball, players, rules, AI. Pure TS: no three.js, no DOM, no `Math.random` (use a seeded RNG), fixed step 1/240 s.
- `src/render/`, `src/audio/`, `src/net/`, `src/ui/`, `src/controller/` (phone page, separate HTML entry).
- `tests/` run with `npm test`.

## How to work
1. One small milestone at a time. Before coding: list the files you will touch and how you will verify it.
2. Load the matching skill from `.agents/skills/` before working on that area. For tennis topics the `tennis-*` skills win over generic skills.
3. After every change: `npm test`, then (once it exists) `npm run build`. Never say "done" without showing the result.
4. Never weaken or delete a test to make it pass. `src/sim/ball.ts` and `scoring.ts` are tested reference code: extend them, do not rewrite them.
5. Before using a library API, check the installed version in `node_modules` or the official docs. Do not guess.
6. Keep files under ~300 lines. Commit after each working milestone.
7. Physics and feel constants live in one `config` file so they can be tuned without touching logic.
8. If something needs a real phone or TV to verify, say so and give the user a short test checklist.

## Stile UI (permanente, G9)
- TV e menu: **stile moderno e minimale** (G9 `UI-4`…`UI-8`, vedi `docs/UI-MODERNO.md`): due caratteri liberi (Fraunces per i titoli, Schibsted Grotesk per il resto; OFL), due pesi (500 e 800), vetro scuro traslucido con sfocatura dello sfondo, un solo accento, variabili CSS in un solo file (`src/ui/theme.css`).
- Niente NES.css, Press Start 2P o stile cabinato arcade.
- Menu: pannello **centrale** in vetro con sfocatura minima (2 px, il venue resta leggibile) sopra riprese TV vere dei 4 venue in loop in Home/Sede (video WebM, niente zoom) e la scena 3D viva in Gioca → Giornata (meteo, vento, cielo, stelle e riflettori veri); dissolvenze e sfocature leggere, niente scorrimento laterale; cursore a molla (~180 ms); transizioni 120/180/280 ms; `transform`/`opacity` più dissolvenza sfocata; bersagli di almeno 44 px; rispetto di «riduci movimento» (video in pausa).
- In partita si vede solo: tabellone, pausa, scheda del colpo (km/h), esito del punto e cerchio del tempismo. Pausa con Esc/P o pulsante in alto a destra.
- `src/ui/`: `screens/`, `components/`, `theme.css` e un unico gestore di navigazione (`src/ui/navigation.ts`).

## Realismo e Blender (obbligatorio)
- Blender aggiornato alla **5.2** (5.2.6 LTS sulla macchina). Modelli, scheletri, pesi, vestiti e animazioni si fanno in Blender 5.2 con gli script in `tools/blender/` (`docs/PIANO-G8.md`).
- **Movimenti, corpi umani e personaggi devono essere il più possibile simili a un essere umano reale** (condizione C4 di `docs/PIANO-G8.md`): proporzioni, volto, occhi, mani, pelle, abbigliamento, postura, corsa e colpi credibili. Niente pose legnose, forme stilizzate o manichini.
- Il server MCP ufficiale di Blender (Blender Lab `blender_mcp`) è configurato nel progetto (`.agents/mcp.json` e `~/.agents/mcp.json`) e l'add-on `mcp` è installato in Blender 5.2.
