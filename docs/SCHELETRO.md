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
   pelle, della maglia e dei pantaloncini vengono ripartiti in Blender lungo l'arto (proiezione sull'osso).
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
e la zona arriva da MPFB. Polo, pantaloncini e scarpe della donna no: `_delete_under` in `tools/blender/g8_mpfb.py`
crea la zona in Blender con un raggio dal vertice della pelle lungo la sua normale (se incontra il capo entro 7–8 cm,
la pelle lì è coperta). I pantaloncini sono tagliati prima di misurare la zona, così le gambe sotto l'orlo restano intere.
I capelli non tolgono pelle: sono allargati di 3 mm lungo le normali, così stanno fuori dalla testa senza buchi.
I materiali sono opachi, tranne capelli, ciglia e sopracciglia che hanno l'alfa: in `_fix_alpha` si scrive il modo
giusto nel GLB, perché MPFB collegava l'alfa a tutti i materiali e in gioco si vedeva attraverso la pelle.
Capelli corti dell'uomo = ritaglio netto `MASK` 0,35 (in `BLEND` il bordo della calotta faceva un velo grigio attorno alla
testa); coda di cavallo della donna = `BLEND` (le ciocche della coda sono quasi tutte semitrasparenti e con `MASK` spariva).
Il GLB combinato `atleta-<genere>.glb` contiene tutte le parti insieme.

## Aspetto e parametri

`art/aspetto.json` descrive i due personaggi: altezza, genere, muscolo, peso, proporzioni, pelle, capelli, kit (colori
come parametri RGB), taglio dei pantaloncini, scarpe, file delle parti. Il menu creatore (fase successiva) scriverà solo
questo file; `tools/blender/atleta.py` lo legge per ricostruire il personaggio.
