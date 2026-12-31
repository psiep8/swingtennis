# Guida grafica PBR / TV broadcast — analisi e codice pronto

Data: 31/12/2026. Scritta dopo aver letto il codice attuale (`src/render/scene.ts`, `sky.ts`, `venue.ts`, `post.ts`, `court.ts`) e verificato le versioni in `node_modules` (three **0.188.0**).

## 0. Prima di tutto: cosa c'è già

Buona parte di quello che chiedi è **già nel progetto** e tarato con foto vere (`docs/REALISMO-TAPPE.md`). Non va riscritto: va solo regolato o esteso dove serve.

| Punto della richiesta | Stato nel repo | Dove |
| --- | --- | --- |
| `outputColorSpace = SRGBColorSpace` | Fatto | `src/render/scene.ts` |
| ACES + esposizione per stadio (`0.90–1.02`) | Fatto (`toneMappingFor`, `SkySpec.exposure`) | `src/render/scene.ts`, `sky.ts`, `venue.ts` |
| Ombre 2048 (media 1024, ultra 4096), frustum stretto sul campo, `bias`/`normalBias` | Fatto | `src/render/scene.ts` (`shadowCam` ±18 × ±14 m), `venue.ts` |
| IBL da HDRI + PMREM in `scene.environment` | Fatto: 4 HDRI Poly Haven (giorno, pomeriggio, tramonto, notte) + cielo visibile | `src/render/sky.ts` (`dressSky`), `public/sky/*.hdr` |
| Luce chiave (sole/faretti/plafone) bilanciata con la HDRI | Fatto, per stadio | `sky.ts` (`SKIES[...].key`), `venue.ts` |
| Campo in PBR con albedo + normal + roughness | Fatto per terra, erba e cemento del contorno; **non** per il cemento indoor/hard (vedi § 2) | `pbr.ts`, `nature.ts`, `court.ts` |
| GLB con `castShadow`/`receiveShadow` | Fatto (31/12): `dressGlb` su giocatori e racchette; `receiveShadow` anche sulle mani | `glbDress.ts`, `human.ts`, `racket.ts`, `hands.ts` |
| Occlusione ambientale | Fatto con **N8AO** (`aoRadius 1.5`, `intensity 2.0`, per livello) | `post.ts`, `aaa.ts` (`AO_N8`) |
| Anti-aliasing | TAA (alta/ultra), SMAA (media, 31/12), MSAA del canvas | `post.ts`, `postAaa.ts` |
| Gradazione colore / LUT | Fatto con `GradePass` (saturazione, contrasto, ombre fredde/luci calde) | `postGrade.ts` |
| Bloom, DoF leggero | Fatto (alta/ultra) | `post.ts` |

## 1. Tre richieste da correggere (three 0.188)

1. **`THREE.PCFSoftShadowMap` non esiste più.** In r188 la costante c'è ancora ma `WebGLShadowMap` stampa
   `PCFSoftShadowMap has been removed. Using PCFShadowMap instead.` Da r182 **`PCFShadowMap` è già morbida**
   e la morbidezza si regola con `light.shadow.radius` (oggi `2`). Quindi: resta `PCFShadowMap` come in `scene.ts`.
2. **`postprocessing` (pmndrs) non è compatibile con three 0.188.** Non è installato e dichiara `three < 0.188`.
   Per lo stesso motivo `N8AOPostPass` e `SMAAEffect` di pmndrs non si possono usare. Il progetto usa già
   `N8AOPass` di `n8ao` (CC0) con l'alias in `src/render/postprocessingShim.ts`, e `EffectComposer` di three.
   **Non installare `postprocessing`**: romperebbe `npm ci` e il build.
3. **GTAO/SSAO non esistono più in three 0.188 per WebGL** (`GTAOPass`, `SSAOPass` rimossi). L'alternativa è
   N8AO, già attivo. `RGBELoader` si chiama **`HDRLoader`** (rinominato in r180): già usato in `sky.ts`.

## 2. Campo in cemento: la foto asfalto era stata tolta apposta

Il 28/12 la foto asfalto su hard/indoor è stata **rimossa su tua decisione** (si leggeva come strisce) e
`tests/hard.test.ts` lo verifica. Prima di rimetterla, sappi che:
- i colori di vernice del campo sono bloccati dal test (`#3c5f73`, `#343e4b`);
- per usare `tennis_asphalt_*.jpg` servono: file in `public/textures/` (meglio `.webp` 1K), riga in
  `assets/CREDITS.md`, e aggiornare `tests/hard.test.ts` (estendere i controlli, non cancellarli).

Se vuoi provarla, il modulo sotto la applica **come livello opzionale** senza toccare la vernice dipinta.

```ts
// src/render/courtSurface.ts  (nuovo) — superficie cemento con albedo + normal + roughness.
import * as THREE from 'three';

export type AsphaltMaps = { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture };

/** Carica le tre mappe (es. tennis_asphalt_diffuse.jpg / _normal.jpg / _roughness.jpg). */
export async function loadAsphalt(base: string): Promise<AsphaltMaps | null> {
  const loader = new THREE.TextureLoader();
  try {
    const [map, normalMap, roughnessMap] = await Promise.all([
      loader.loadAsync(`${base}textures/tennis_asphalt_diffuse.jpg`),
      loader.loadAsync(`${base}textures/tennis_asphalt_normal.jpg`),
      loader.loadAsync(`${base}textures/tennis_asphalt_roughness.jpg`),
    ]);
    map.colorSpace = THREE.SRGBColorSpace; // solo il colore è sRGB: normal e roughness restano lineari
    for (const t of [map, normalMap, roughnessMap]) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
    }
    return { map, normalMap, roughnessMap };
  } catch {
    return null; // offline: resta il materiale dipinto di court.ts
  }
}

/** Materiale del campo: vernice dipinta (canvas) + grana asfalto. repeat 8×16 come richiesto. */
export function courtPbrMaterial(canvasMap: THREE.Texture, asphalt: AsphaltMaps, repeat: [number, number] = [8, 16]): THREE.MeshStandardMaterial {
  for (const t of [asphalt.map, asphalt.normalMap, asphalt.roughnessMap]) t.repeat.set(repeat[0], repeat[1]);
  const mat = new THREE.MeshStandardMaterial({
    map: canvasMap,          // albedo/linee/usura dipinte
    normalMap: asphalt.normalMap,
    normalScale: new THREE.Vector2(0.35, 0.35), // grana discreta: dalla telecamera TV non deve leggersi come disegno
    roughnessMap: asphalt.roughnessMap,
    roughness: 0.82,         // moltiplica la mappa: ~0.82 medio
    metalness: 0.04,
    envMapIntensity: 1.0,
  });
  return mat;
}
```

Dove inserirlo: in `createCourt()` (`src/render/court.ts`), dopo `const floorMat = ...`, solo per `hard`:

```ts
// in main.ts, dopo loadPbr: passa le mappe a dressCourtSurface(court, base) e sostituisci
// floor.material SOLO se il file esiste. Se il test hard.test.ts deve restare com'è, metti il
// codice dietro un parametro (?asfalto=1) e non cambiare le stringhe dei materiali esistenti.
```

Nota: se aggiungi un normal map "forte" sul cemento, aspettati di nuovo l'effetto strisce in vista Lontana.
Tienilo basso (`normalScale` 0.25–0.4) e verifica da tutte le viste.

## 3. Modelli GLB: ombre e materiali in un solo punto

Oggi ogni loader imposta `castShadow` a mano e nessuno imposta `receiveShadow`. Crea un helper unico e chiamalo
dopo aver caricato ogni GLB (giocatori, racchetta, mani, palla, sedia, arredi).

```ts
// src/render/glbDress.ts  (nuovo) — regola ombre e PBR di un modello importato, senza toccare le sue texture.
import * as THREE from 'three';

export type GlbLook = {
  castShadow?: boolean;
  receiveShadow?: boolean;
  envMapIntensity?: number; // 1.0 = neutro
  roughnessMin?: number;    // evita il "plastica": clamp della rugosità più bassa
  roughness?: number;       // se il GLB non ha mappa di rugosità, forza questo valore
};

export function dressGlb(root: THREE.Object3D, look: GlbLook = {}): void {
  const cast = look.castShadow ?? true;
  const receive = look.receiveShadow ?? true;
  const env = look.envMapIntensity ?? 1.0;
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      const std = m as THREE.MeshStandardMaterial;
      if (!std || !(std as unknown as { isMeshStandardMaterial?: boolean }).isMeshStandardMaterial) continue;
      std.envMapIntensity = env;
      if (std.roughnessMap && look.roughnessMin !== undefined) std.roughness = Math.max(std.roughness, look.roughnessMin);
      else if (!std.roughnessMap && look.roughness !== undefined) std.roughness = look.roughness;
      std.needsUpdate = true;
    }
  });
}
```

Attenzione (verificato in `palaceKit.ts`): in three r188, se il materiale **non ha una envMap propria**,
`scene.environment` viene pesato da `scene.environmentIntensity` (in `sky.ts`: 0.16–0.55), non da
`material.envMapIntensity`. Quindi `envMapIntensity = 1.0` qui **non alza** la luce d'ambiente: per schiarire
un modello outdoor agisci su `SkySpec.environment` in `sky.ts` o sul colore del materiale.

Dove chiamarlo:
- `src/render/human.ts`, nel `model.traverse` già presente (sostituisci `mesh.castShadow = true;` con
  `mesh.castShadow = true; mesh.receiveShadow = true;`) oppure `dressGlb(model, { roughnessMin: 0.35 })` prima di `root.add(model)`.
- `src/render/racket.ts`, dopo il traverse che tinge il telaio: `dressGlb(inner, { receiveShadow: false })`
  (la racchetta è piccola: ricevere ombra non serve).
- Palla e arredi: `dressGlb` con `receiveShadow: false` per gli oggetti che non toccano il suolo.

## 4. Post-processing: cosa cambiare davvero

`src/render/post.ts` è già la pipeline giusta (three `EffectComposer` + N8AO + TAA + DoF + bloom + grade +
`OutputPass`). Due regolazioni concrete:

**a) SMAA sul livello media** (dove oggi non c'è TAA e il target del composer non ha MSAA). In `post.ts`:

```ts
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
// ...
const smaa = new SMAAPass(); // r185+: nessun argomento
composer.addPass(smaa);
composer.addPass(new OutputPass()); // SMAA va PRIMA di OutputPass (lavora in lineare, prima del tone mapping)
```

e in `setTier`: `smaa.enabled = tier === 'media' && aoOn;` (su alta/ultra fa il lavoro TAA; su bassa si usa il
renderer semplice). Sposta `composer.addPass(smaa)` subito prima di `composer.addPass(new OutputPass())`.

**b) N8AO**: i valori chiesti (raggio 1.0–1.5, intensità 2.0–3.0) sono già quelli attivi:
`AO_N8 = { radius: 1.5, distanceFalloff: 1.0, intensity: 2.0 }` in `src/render/aaa.ts`. Per "ancorare" di più
i piedi a terra porta `intensity` a `2.4` e verifica che l'erba e le pieghe dei vestiti non diventino nere.

**c) LUT**: non serve una libreria esterna. `GradePass` (`postGrade.ts`) fa già saturazione/contrasto/split
tone; i valori sono `GRADE` in `aaa.ts`. Una LUT `.cube` vera si aggiunge solo con `LUTPass` di three, ed è
un'ottima cosa da fare **dopo** aver deciso il look, non prima.

## 5. Renderer e ombre: valori da toccare (se vuoi quelli della richiesta)

In `src/render/scene.ts` oggi: `bias = -0.0005`, `normalBias = 0.03`, `radius = 2`, frustum ±18 × ±14 m.
Per la richiesta: `bias = -0.0001` e `normalBias = 0.02`. Sono tarature: cambia **un valore alla volta** e
guarda i bordi delle ombre dei giocatori e della rete (acne = macchie puntinate; peter-panning = ombra
staccata dai piedi). Il frustum ±18 × ±14 m copre il campo (23,77 × 10,97 m) più il corridoio di gioco: non
allargarlo oltre, o perdi densità di texel.

## 6. Ordine di lavoro consigliato (un passo per volta)

1. `dressGlb` + `receiveShadow` su giocatori e racchetta → `npm test`, `npm run build`, una schermata.
2. SMAA su media → `npm test`, `npm run build`, schermata di confronto.
3. `courtSurface.ts` dietro `?asfalto=1` → scegli tu se tenerlo; se sì, aggiorna `hard.test.ts` (estendendolo)
   e `assets/CREDITS.md`.
4. Solo dopo: eventuale LUT e ritocco `AO_N8.intensity`.

## 7. Verifica

- `npm test` e `npm run build` dopo ogni passo.
- Il rendering vero va guardato su PC + TV: fps in alta, niente strisce sul cemento, ombre attaccate ai piedi,
  linee bianche senza scalettature. Su telefono conta solo il livello bassa/media.
- Crediti: ogni nuovo file (HDRI, texture asfalto, LUT) va scritto in `assets/CREDITS.md` con autore, URL e
  licenza esatta (CC0 preferito).
