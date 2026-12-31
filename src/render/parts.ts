// G8 C3 — parti intercambiabili dell'atleta (vedi art/aspetto.json e docs/SCHELETRO.md).
// Ogni parte è un GLB con lo stesso scheletro (59 ossa) e dichiara negli extras "nasconde" la zona del corpo che copre.
// Il personaggio completo (atleta-uomo.glb / atleta-donna.glb) è l'insieme di queste parti; il creatore di personaggi
// (fase successiva) sceglie i file di parte e salva solo art/aspetto.json, senza mai toccare la mesh a runtime.
export const PARTI_ATLETA = ['corpo', 'capelli', 'maglia', 'pantaloncini', 'scarpe'] as const;
export type ParteAtleta = (typeof PARTI_ATLETA)[number];
export type GenereAtleta = 'uomo' | 'donna';
// Livelli di dettaglio (Fase 1, fatti in Blender): alta = 35k triangoli / texture 2K con shape key;
// media = 20k / 1K; bassa = 10k / 512. I LOD media e bassa non hanno shape key.
export type LivelloAtleta = 'alta' | 'media' | 'bassa';

// Nomi espliciti (tests/diet.test.ts controlla che ogni GLB di public/models sia nominato nel codice).
const FILE_ATLETA: Record<GenereAtleta, Record<LivelloAtleta, string>> = {
  uomo: {
    alta: 'characters/g8/atleta-uomo.glb',
    media: 'characters/g8/atleta-uomo-media.glb',
    bassa: 'characters/g8/atleta-uomo-bassa.glb',
  },
  donna: {
    alta: 'characters/g8/atleta-donna.glb',
    media: 'characters/g8/atleta-donna-media.glb',
    bassa: 'characters/g8/atleta-donna-bassa.glb',
  },
};

/** Percorso della parte (relativo alla cartella models/, come playerFile in main.ts), es. characters/g8/parti/uomo/capelli.glb */
export function parteAtleta(genere: GenereAtleta, parte: ParteAtleta): string {
  return `characters/g8/parti/${genere}/${parte}.glb`;
}

/** Percorso del personaggio completo (tutte le parti insieme), relativo alla cartella models/. */
export function atletaCompleto(genere: GenereAtleta, livello: LivelloAtleta = 'alta'): string {
  return FILE_ATLETA[genere][livello];
}

/** Livello di dettaglio dell'atleta: ?lod=alta|media|bassa vince; altrimenti lo sceglie la qualità
 * (bassa→bassa, media→media, alta/ultra/auto→alta). */
export function livelloAtleta(lod: string | null | undefined, qualita: string | null | undefined): LivelloAtleta {
  if (lod === 'alta' || lod === 'media' || lod === 'bassa') return lod;
  if (qualita === 'bassa') return 'bassa';
  if (qualita === 'media') return 'media';
  return 'alta';
}
