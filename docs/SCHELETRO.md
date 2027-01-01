# Scheletro dell'atleta (G8)

Tutti i personaggi usano **un solo scheletro**, con gli stessi nomi delle ossa: quello che `src/render/human.ts` e
`src/render/retarget.ts` si aspettano (52 ossa di gioco) più **6 ossa di torsione** e la radice `Root` = **59 ossa**.
Il sorgente è `art/atleta.blend` (collezioni `uomo` e `donna`, armature `Scheletro_uomo` e `Scheletro_donna`); i GLB
in `public/models/characters/g8/` e `parti/` portano esattamente queste ossa.

## Come nasce

1. MPFB 2.0.18, armatura incorporata **`game_engine`** (con pesi), creata da `HumanService.add_builtin_rig(..., "game_engine")`.
   Il corpo è creato con `detailed_helpers=True`: MPFB usa i cubetti dei giunti (`joint-pelvis`, `joint-head`, ...)
   per adattare le ossa alla mesh. Senza, lo scheletro ripiega sulle posizioni di default e finisce schiacciato
   vicino all'origine (Hips a 5 cm da terra).
2. Rinomina coi nomi fissi del gioco (`BONE_MAP` in `tools/blender/g8_mpfb.py`).
3. Aggiunta delle 6 ossa di torsione (`add_twist_bones`): figlie dell'osso principale, sullo stesso asse; i pesi della
   pelle vengono ripartiti in Blender lungo l'arto (proiezione sull'osso). I vestiti (polo/t-shirt, pantaloncini)
   prendono i pesi dalla pelle in `_transfer_weights` di `tools/blender/g8_vestiti.py` (i 3 vertici di pelle più vicini alla stessa altezza, mediati
   con l'inverso della distanza, esclusa la geometria di servizio `HelperGeometry`): così seguono il corpo senza
   punte di pelle che escono dal tessuto nelle pose.
4. Posa di riposo: quella di MPFB (braccia rilassate in basso, posa A). **Mesh, vestiti, capelli e scheletro hanno la
   stessa posa di riposo**: il gioco non riallinea e non modifica nessun vertice (C1).

## Elenco (59)

Radice e busto:

- `Root` → `Hips` → `Spine` → `Spine01` → `Spine02` → `neck` → `Head`

Braccio sinistro (destro speculare con `Right...`):

- `LeftShoulder` (clavicola) → `LeftArm` → `LeftForeArm` → `LeftHand`
- Dita (3 falangi ciascuna): `LeftHandThumb1/2/3`, `LeftHandIndex1/2/3`, `LeftHandMiddle1/2/3`, `LeftHandRing1/2/3`, `LeftHandPinky1/2/3`
- Torsione: `LeftArmTwist1` (figlia di `LeftArm`), `LeftForeArmTwist1` (figlia di `LeftForeArm`)

Gamba sinistra (destra speculare con `Right...`):

- `LeftUpLeg` → `LeftLeg` → `LeftFoot` → `LeftToeBase`
- Torsione: `LeftUpLegTwist1` (figlia di `LeftUpLeg`)

Ossa di torsione (6 in tutto): `LeftArmTwist1`, `RightArmTwist1`, `LeftForeArmTwist1`, `RightForeArmTwist1`,
`LeftUpLegTwist1`, `RightUpLegTwist1`.

Nomi MPFB di partenza: `pelvis→Hips`, `spine_01/02/03→Spine/Spine01/Spine02`, `neck_01→neck`, `head→Head`,
`clavicle_l→LeftShoulder`, `upperarm_l→LeftArm`, `lowerarm_l→LeftForeArm`, `hand_l→LeftHand`,
`thigh_l→LeftUpLeg`, `calf_l→LeftLeg`, `foot_l→LeftFoot`, `ball_l→LeftToeBase`, dita `thumb_01_l→LeftHandThumb1`, ecc.

## Pesi

- Massimo 4 ossa per vertice, pesi normalizzati a 1 (controllato da `tests/mpfb.test.ts` sul GLB esportato).
- Le ossa di torsione dividono i pesi con l'osso principale: la parte vicina alla spalla va sull'osso di torsione,
  quella vicina al gomito resta su `LeftArm` (e così per gomito e coscia), per evitare lo schiacciamento quando l'arto ruota.

## Posa di riposo e animazioni

- Posa di riposo: braccia rilassate in basso (~30° dal busto), palmi verso le cosce, gambe dritte, piedi a terra.
  Altezze a riposo (uomo): Hips 1,02 m, Head 1,64 m, LeftHand ~0,9 m, LeftFoot ~0,07 m — controllate da `tests/mpfb.test.ts`.
- La posa T non serve più: il vecchio `poseFix.ts` (che riportava in T una mesh in posa A) è stato eliminato in Fase 1.
- Le clip di animazione (Fase 3-4) si applicano sopra questa posa; il gioco non tocca mai i vertici.

## Parti e zone nascoste (C3)

Ogni parte è un GLB a sé in `public/models/characters/g8/parti/<uomo|donna>/`:

| Parte | Nodi | Zona del corpo nascosta (`nasconde` negli extras) |
|---|---|---|
| `corpo.glb` | `Corpo_*`, `Occhi_*`, `Sopracciglia_*`, `Ciglia_*` | — (il corpo ha già i buchi sotto i vestiti, fatti in Blender) |
| `capelli.glb` | `Capelli_*` | nessuna zona tolta: i capelli sono allargati di 3 mm fuori dalla pelle, l'attaccatura resta morbida |
| `maglia.glb` | `Polo_*` / `Tee_*` | `Delete.namuhekam_male_polo_shirt` / `Delete.joepal_crude_t-shirt_female` |
| `pantaloncini.glb` | `Shorts_*` | `Delete.cortu_cargo_pants` |
| `scarpe.glb` | `Shoes_*` | `Delete.shoes05` / `Delete.shoes06` |

Le zone sono i gruppi di vertici del corpo usati da MPFB: in Blender al corpo corrisponde un modificatore "Mask"
(invertito) sul gruppo `Delete.<nome>`. Le scarpe e la t-shirt della donna hanno il blocco `delete` nel file `.mhclo`
e la zona arriva da MPFB. Polo, pantaloncini e scarpe della donna no: `_delete_under` in `tools/blender/g8_vestiti.py`
crea la zona in Blender con un raggio dal vertice della pelle lungo la sua normale (se incontra il capo entro 7–8 cm,
la pelle lì è coperta). La pelle dei pantaloncini resta fino a 7 cm dentro l'orlo (`min_z`), così il bordo del taglio
sulla pelle non si vede quando la gamba si muove.
I capelli non tolgono pelle: sono allargati di 3 mm lungo le normali, così stanno fuori dalla testa senza buchi.

**Orli e vestiti** (tutto in Blender, in `g8_vestiti.py`, stessa topologia in tutte le varianti delle forme):
- polo: via la striscia d'orlo staccata e i due rigonfiamenti davanti; bordo appiattito a 1,015/1,85·h, allungato a
  0,972/1,85·h con flare 1,012 e Solidify 4 mm solo sulla costa; t-shirt donna a 0,976 → 0,969/1,75·h.
- pantaloncini: taglio netto a `cut_z` (0,31·h uomo, 0,40·h donna), orlo appiattito e svasato del 16% attorno a ogni
  gamba, fascia verticale tagliata a metà (`subdivide_edges`, scelta topologica: uguale in tutte le varianti), Solidify 6 mm.
- maglia portata fuori dai pantaloncini: sotto la vita si allarga fino al 6,5% (`_blouse`, sempre in `g8_vestiti.py`) e segue i pesi della pelle.

**Materiali e alfa**: in `_fix_alpha` (in `tools/blender/g8_glb.py`) si scrive il modo alfa nel GLB, perché MPFB
collegava l'alfa a tutti i materiali e in gioco si vedeva attraverso la pelle. Pelle, occhi, vestiti e scarpe sono opachi. Capelli, ciglia e sopracciglia
restano `BLEND`: la texture dei capelli (`art/textures/<genere>-capelli.png`, scritta in Blender) ha l'alfa indurito
con una rampa morbida (0,08–0,34 uomo, 0,08–0,30 donna) e il colore dei capelli dilatato dove l'alfa è zero, così il
bordo resta morbido senza alone. Ciglia e sopracciglia: `MASK` 0,35 per l'uomo, `BLEND` per la donna. glTF non ha
`depthWrite`: per i materiali trasparenti three.js lo spegne, e sui capelli dell'atleta compariva un velo grigio attorno
alla testa; `dressGlb` con `depthWriteTransparent: true` (usato da `human.ts`) lo riaccende.
Il GLB combinato `atleta-<genere>.glb` contiene tutte le parti insieme.

## Forme (shape key C3)

Ogni mesh dell'atleta alta (corpo, occhi, sopracciglia, ciglia, capelli, maglia, pantaloncini, scarpe) ha 4 shape key
glTF, su tutte tranne che nei LOD: `altezza` (1 = +4% in Z, i piedi restano a terra), `peso`, `muscolo`, `viso`
(1 = variante MPFB: peso +0,22, muscolo 1,0, età 0,32). Le varianti sono costruite in Blender da `build_varianti` in
`tools/blender/atleta.py` (stessi vertici, stesso ordine) e applicate da `g8_forme.py` (`applica_forme`): al corpo si
applicano le shape key MPFB e le maschere (via i vertici nascosti), agli altri capi si bakeano orli e Solidify. Valore
0 = atleta di base; in gioco le forme non vengono ancora pilotate (fase successiva).

## Livelli di dettaglio (LOD, Fase 1)

Tutti in Blender (`export_lods` in `g8_forme.py`): copie senza shape key, Decimate (collasso, triangolato) sulle mesh
con più di 700 triangoli, texture ridotte con `img.scale`, poi export con lo stesso scheletro e gli stessi materiali.

| File | Triangoli | Texture max |
|---|---|---|
| `atleta-<genere>.glb` (alta) | 29.098 uomo / 30.464 donna (budget 35.000) | 2K |
| `atleta-<genere>-media.glb` | 18.995 / 18.996 (budget 20.000) | 1024 |
| `atleta-<genere>-bassa.glb` | 9.494 / 9.496 (budget 10.000) | 512 |

In gioco il livello si sceglie con `?lod=alta|media|bassa` oppure dalla qualità (`bassa` → LOD bassa, `media` → LOD
media, altrimenti alta): `livelloAtleta` e `atletaCompleto` in `src/render/parts.ts`, usati in `src/main.ts`.

## In gioco: predefinito e provini

- **Predefinito**: senza un personaggio Grab3D salvato dal menu "Personaggio", il giocatore è l'atleta uomo e
  l'avversaria è l'atleta donna (stesso LOD della qualità scelta). `?atleta=mpfb` li forza anche con un salvataggio;
  `?atleta=base` riporta ai vecchi modelli Grab3D.
- **Provini**: `tools/foto.mjs` fa i fogli di provini nel gioco con Edge headless (`?provino=fermo`, solo sviluppo).
  Modo `fermo`: 5 viste (fronte, lato, dietro, 3/4, viso). Modo `azione` (`?provino=fermo&collaudo=1`): lo scambio
  di collaudo scorre, si mette in pausa (Esc) sull'istante del momento e si girano 4 viste (fronte, lato, dietro,
  3/4) attorno al soggetto; il servizio usa la vista larga (`window.provino.intero`), che inquadra tutto il corpo
  con braccio e racchetta alzati.
  `node tools/foto.mjs "http://127.0.0.1:5173/?provino=fermo&collaudo=1&atleta=mpfb&qualita=alta" docs/g8/gioco azione-uomo player azione`
  `node tools/foto.mjs "http://127.0.0.1:5173/?provino=fermo&collaudo=1&atleta=mpfb&qualita=alta" docs/g8/gioco azione-donna ai azione`
  Immagini: `docs/g8/gioco/azione-uomo-*.jpg` (servizio, attesa, dritto, rovescio, corsa, volée) e
  `azione-donna-*.jpg` (attesa, corsa, colpo-backhand2, colpo-smash, colpo-volleyBh), con i fogli `azione-*-foglio.jpg`.

## Pose estreme (Fase 1)

`tools/blender/pose.py` apre `art/atleta.blend`, mette lo scheletro in 8 pose estreme (servizio a braccio alto,
caricamento dritto, rovescio a due mani, affondo, scivolata, braccia conserte, accovacciato, torsione del busto 60°)
e appoggia le scarpe a terra. I provini sono in `docs/g8/blender/pose/` (`pose-<genere>-<n>-<nome>.jpg` e
`pose-<genere>-foglio.jpg`, JPEG di qualità alta; il foglio 4x2 lo compone `tools/foglio-pose.py`, richiamato da `pose.py` a fine serie). Il gioco non fa nulla di tutto questo: è solo verifica in Blender che mesh, vestiti e
scheletro tengano le pose senza buchi né compenetrazioni.

## Aspetto e parametri

`art/aspetto.json` descrive i due personaggi: altezza, genere, muscolo, peso, proporzioni, pelle, capelli, kit (colori
come parametri RGB), taglio dei pantaloncini, scarpe, file delle parti. Il menu creatore (fase successiva) scriverà solo
questo file; `tools/blender/atleta.py` lo legge per ricostruire il personaggio.
