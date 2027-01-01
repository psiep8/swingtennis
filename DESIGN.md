---
name: SwingTennis
description: TV tennis game with the phone as racket — centred frosted-glass menu over real venue TV footage, club scoreboard HUD
colors:
  ink-900: "#0b1618"
  ink-800: "#132428"
  ink-700: "#1d3438"
  paper: "#f3eedd"
  ball: "#d9e353"
  slice: "#5cc8e8"
  clay: "#c95a32"
  clay-deep: "#a2401d"
  blue-point: "#2f6fc4"
  muted: "#a9bab5"
  ink-text: "#0d1a19"
typography:
  display:
    fontFamily: "Fraunces, Georgia, serif"
    fontSize: "clamp(42px, 4.8vw, 68px)"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Schibsted Grotesk, Segoe UI, system-ui, sans-serif"
    fontSize: "clamp(17px, 1.35vw, 22px)"
    fontWeight: 800
    lineHeight: 1.2
  body:
    fontFamily: "Schibsted Grotesk, Segoe UI, system-ui, sans-serif"
    fontSize: "clamp(14px, 1.08vw, 17px)"
    fontWeight: 500
    lineHeight: 1.5
  label:
    fontFamily: "Schibsted Grotesk, Segoe UI, system-ui, sans-serif"
    fontSize: "12.5px"
    fontWeight: 500
    lineHeight: 1.5
rounded:
  sm: "8px"
  md: "14px"
  lg: "24px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "20px"
  xl: "40px"
components:
  scoreboard-card:
    backgroundColor: "{colors.ink-800}"
    textColor: "{colors.paper}"
    rounded: "{rounded.md}"
  scoreboard-points:
    backgroundColor: "{colors.ball}"
    textColor: "{colors.ink-text}"
  menu-row:
    backgroundColor: "transparent"
    textColor: "{colors.paper}"
    rounded: "{rounded.md}"
  menu-row-selected:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink-text}"
    rounded: "{rounded.md}"
  pairing-panel:
    backgroundColor: "{colors.ink-800}"
    textColor: "{colors.paper}"
    rounded: "{rounded.lg}"
  button-primary:
    backgroundColor: "{colors.ball}"
    textColor: "{colors.ink-text}"
    rounded: "{rounded.md}"
    height: "56px"
  button-secondary:
    backgroundColor: "{colors.ink-700}"
    textColor: "{colors.paper}"
    rounded: "{rounded.md}"
    height: "48px"
---

# Design System: SwingTennis

## Overview
**Creative North Star: «La regia in vetro»**
In TV the four venues play like a broadcast: in Home and Sede the menu backdrop is real in-game footage (WebM clips recorded from the live WebGL court) with camera moves and hard internal cuts, a new venue every 10 seconds in loop, no CSS zoom and no drift. In Gioca → Giornata the backdrop is the live 3D venue behind the glass (same sky, weather, wind, stars and floodlights as the match), so the preview and forecast are real. The menu is one **centred frosted-glass card**: the footage behind is blurred by the overlay (`backdrop-filter`) and darkened by a translucent vignette; text, titles, cards, help and footer are centred; only option rows keep label-left / value-right. In match the HUD stays equipment: a dark translucent scoreboard, the pause button, the shot card and the point outcome, with nothing else on screen.

**Key Characteristics:**
- Centred glass card (`--ui-panel` rgba(7, 14, 16, 0.58), 1px hairline, 24px radius) over barely blurred (2px) venue footage or the live scene; pair QR stays right and clear of the card above 900px, and in a compact bottom bar below 900px.
- Two OFL families: **Fraunces** (500) for display titles, **Schibsted Grotesk** (500 / 800) for everything else on TV.
- Dissolves and light blur between screens (`navIn` blur 4px → 0, `navOut` blur 0 → 8px), opacity crossfades on video layers and panels, no sliding columns and no lateral page slide. The background glass blur is only `blur(2px) saturate(1.02)` so the venue stays readable.
- Paper text, ink panels, one tennis-ball lime accent for what is active or live.
- No pulsing dots, no side accent bars, no zoom or drift on the footage, no invented tournament or brand names.

## Colors
Dark, green-tinted ink neutrals with paper, one ball accent and a clay accent for live/replay markers.
### Primary
- **Ball** (#d9e353): selection, points column, serving row name and dot, primary buttons, brand accent line.
- **Clay-deep** (#a2401d): replay-on button and "reconnecting" chip (paper text).
### Neutral
- **Ink 900** (#0b1618): page ground, control trays, menu backdrop tint.
- **Ink 800** (#132428): scoreboard card, pairing panel, phone gesture area.
- **Ink 700** (#1d3438): secondary buttons, phone pad keys, serving name cell.
- **Ink 600** (#2b474b): power track, pressed keys.
- **Paper** (#f3eedd): text on ink, selected row fill, live set column.
- **Paper dim** (#dcd6c2): set columns not being played.
- **Muted** (#a9bab5): hints, help text, secondary phone text.
- **Ink text** (#0d1a19): text on ball, paper and clay surfaces.

**The One Accent Rule.** Ball yellow means "active" (selected row, points, server, primary action, accent line under the menu title). If two unrelated things are yellow in the same view, one is wrong (exception: the Tempo tag and points column, both part of the scoreboard).

## Typography
**Display Font:** Fraunces (variable 500–800, optical serif), fallback Georgia, serif — titles, boot brand, creator title.
**Body / Label Font:** Schibsted Grotesk (variable 500–800), fallback Segoe UI, system-ui, sans-serif — menu rows, subtitles, cards, HUD, phone page.
Both are SIL Open Font License 1.1, files in `public/fonts/`, credit in `assets/CREDITS.md`. TV uses only weights **500** and **800**; the phone page uses the same Schibsted Grotesk variable range 500–800.
### Hierarchy
- **Display** (Fraunces 500, `clamp(42px, 4.8vw, 68px)`, line-height 1, tracking -0.025em): menu titles, boot brand, creator title; short ball accent line above, centred.
- **Title / Action** (Schibsted Grotesk 800, `clamp(17px, 1.35vw, 22px)`): menu actions, card names, summary values, phone buttons.
- **Body** (Schibsted Grotesk 500, `clamp(14px, 1.08vw, 17px)`, line-height 1.5): menu subtitles and help; `text-wrap: pretty`, centred, max 100% inside the card.
- **Label** (Schibsted Grotesk 500–800, 10–12.5px uppercase with tracking): group headers, kickers, step pills, footer, hints, pairing text.
- Numerals always `font-variant-numeric: tabular-nums` (clock, points, sets, speed, phone score).

## Layout
- **TV menu overlay:** `#menu` fills the screen, flex centred both axes, with `backdrop-filter: blur(2px) saturate(1.02)` and a light dark vignette so the venue behind stays readable. Everything in the card is centred: header, accent line, subtitle, step pills, cards, captions, weather line, summary, help and footer. Option rows stay label-left / value-right for quick scanning.
- **TV menu card:** centred glass card, width `min(720px, calc(64vw - 40px))` (Home/Impostazioni/Personaggio), `min(860px, …)` in Gioca, `min(620px, …)` in Gioca → Partita, `min(840px, …)` in Come si gioca; max-height `calc(100vh - 40px)`. Settings and controls use compact spacing so they fit without scrolling at 1440×900.
- **Pairing ticket:** stays visible on the right as a narrow glass panel (`clamp(200px, 16vw, 320px)`); the card reserve (`64vw - 40px`, below 1160px `56vw - 32px`, below 900px full width) keeps the two from overlapping on desktop.
- **TV HUD (in match):** scoreboard top-left with clock tag, server chip and serve bar below; speed chip top-right; pairing ticket at right centre; bottom bar with the view tray and keyboard hint (hidden while the TV menu is open). In play only scoreboard, pause button, shot card and point outcome stay visible.
- **Phone page:** single column, 12px gaps, safe-area padding, gesture area flexes, 48–56px touch targets, Schibsted Grotesk.

## Elevation & Depth
Layers: real venue footage on two cross-faded `<video>` layers (Home/Sede) or the live 3D scene (Gioca → Giornata) → dark vignette (`.bg-shade`) → barely blurred menu overlay (`#menu`, 2px) → translucent glass card. In match: 3D court → translucent ink panels.
- **Shadow Vocabulary:** `--shadow: 0 26px 72px rgba(0, 0, 0, 0.46)` for the menu card, pairing ticket and replay banner. Glass surfaces pair the shadow with a 1px `--ui-line` hairline.
- **Glass surfaces:** `--ui-panel` for the card, `--ui-panel-strong` for HUD panels over live play; blur lives on the overlay, never on the video via CSS filters.

## Shapes
- Cards and panels: 24px (`--ui-radius`) for the menu card and creator card; 14px (`--ui-radius-sm`) for rows, venue/day cards, captions and chips; 16px (`--r-lg`) for pairing ticket and phone gesture area; 12px (`--r-md`) for scoreboard card; 8px (`--r-sm`) for small keys; pill (999px) only for step pills, status chips and folded pairing pill.
- Icons: authored inline SVG chevrons, 24×24 viewBox, 2.6 stroke, round caps (menu arrows and phone pad). No unicode glyph icons.

## Components
- **Menu overlay / card:** centred glass card with hairline border, soft shadow, fade+blur entrance; rows are transparent on the glass; the selected row is a paper bar with ink text (waterfall cursor slides with a damped spring, ~180 ms); disabled option at 45% opacity; arrow buttons transparent, ink tint on the selected row; actions are centred bold full-width buttons.
- **Menu transition:** old panel becomes an inert absolute ghost and dissolves with blur (`navOut`, 180 ms); new panel dissolves from blur (`navIn`, 280 ms); rows, groups, cards, captions, weather line, summary and step pills enter with a 18 ms stagger (`rowIn`); the whole overlay fades on open/close (`menuIn` / `menuOut`).
- **Gioca cards:** venue and day cards show a 640px WebP thumbnail (venue angles and live day thumbnails from `tools/menu-shots.mjs` + `tools/menu-webp.py`, with real sky, stars and floodlights), centred name and note; selected card gets a ball border; step pills 1 Sede → 2 Giornata → 3 Partita centred above. Giornata has three cards (Giorno, Tramonto, Notte, default Giorno) and a forecast line (weather, wind and gusts) that matches the upcoming match.
- **Pairing ticket:** narrow glass panel with hairline border; static status dot (muted / amber waiting / ball connected / clay unavailable); white QR tile; code in ball monospace; URL in muted monospace; folds after pairing, stays open with the QR during the phone pause.
- **Scoreboard / HUD:** dark translucent scoreboard card; points column ball with ink text; set columns paper-dim with ink text, live column paper; pause button glass square top-right; shot card bottom-left with name, quality word and ball km/h (no side accent bar); point outcome word coloured by quality.
- **Phone page:** ink-900 ground; gesture area ink-800 with display feedback (ball perfect, green good, amber weak, red bad, paper notice "Partita in pausa"); ball power bar; ball primary button, ink-700 secondary; five-key Menu TV pad (ink-700 keys, ball OK).

## Do's and Don'ts
### Do:
- **Do** keep the menu card and all its copy centred; only option rows keep label-left / value-right.
- **Do** keep the pairing ticket clear of the centred card at every width (test 1440; narrower formula below 1160px and full width below 900px).
- **Do** use real in-game venue footage in loop in Home/Sede (10 s per venue, hard cuts inside the clip), cross-faded on two `<video>` layers with a poster still while loading, and the live 3D scene in Gioca → Giornata.
- **Do** keep the ball accent for the active/primary element only and all numerals tabular.
- **Do** keep all colour, radius, blur, duration and weight tokens in `src/ui/theme.css`.
- **Do** keep chevrons in the same 24×24 / 2.6 stroke SVG style and touch targets at least 44px.
### Don't:
- **Don't** add CSS zoom, scale, drift or Ken Burns transforms to the venue footage; the movement comes from the real TV clips.
- **Don't** move the menu to a left column or add a left-side gradient; the overlay is centred glass with blur and opacity.
- **Don't** use Anybody or system fonts for the UI; use Fraunces and Schibsted Grotesk.
- **Don't** add pulsing dots, coloured glows or side accent bars to panels.
- **Don't** invent tournament or brand names, and don't show controls under an open menu: the bottom bar hides and the HUD becomes `inert`.

## HUD di trasmissione (dal video, 25/12)
La placca della TV in partita segue questo Design System; il vetro e le dissolvenze sono del menu, non della placca.
- **Placca punteggio** (`ink-800`, testo `paper`): due righe; pallino `ball` prima del nome di chi serve; tre colonne numeriche Set · Game · Punti; cella punti `ball` con testo `ink-text` (unica eccezione alla regola del solo giallo-palla: il punto in modalità Reale può usare `blue-point` come nel video). Niente orologio, stamina o riga Servizio sulla TV in partita.
- **Scheda colpo** in basso a sinistra: nome colpo in maiuscoletto, qualità e km/h in `ball`; pannello `--ui-panel-strong` con hairline, angoli 14px, senza barra laterale.
- **Esito punto** in alto al centro: parola colorata per qualità (`--ui-accent`, `--ui-tone-good/warn/bad`), senza banner né scritte extra.
- **In partita** la barra comandi in basso, i suggerimenti e il riquadro QR sono nascosti (tasto `H` o `?comandi=1` per mostrarli; il QR resta in collegamento e in pausa telefono).

## Titoli e sovrimpressioni (fuori partita)
Per menu, nostri video e schermate di presentazione:
- **Parole grandi**: Fraunces 500, `paper`, linea di accento `ball` centrata sopra; una parola o un titolo breve per schermata.
- **Didascalie tecniche**: pannello scuro traslucido, testo `paper`, numeri grandi, etichette in `muted`.
- **Colori dei tre servizi** (solo per spiegazioni e trailer): `paper`, `slice` (#5cc8e8), `ball`.
- Nessun nome o logo di terzi: i nostri sono SwingTennis, Fair Play, Club.
