// G8 C3 — parti intercambiabili dell'atleta (vedi art/aspetto.json e docs/SCHELETRO.md).
// Ogni parte è un GLB con lo stesso scheletro (59 ossa) e dichiara negli extras "nasconde" la zona del corpo che copre.
// Il personaggio completo (atleta-uomo.glb / atleta-donna.glb) è l'insieme di queste parti; il creatore di personaggi
// (fase successiva) sceglie i file di parte e salva solo art/aspetto.json, senza mai toccare la mesh a runtime.
export const PARTI_ATLETA = ['corpo', 'capelli', 'maglia', 'pantaloncini', 'scarpe'] as const;
export type ParteAtleta = (typeof PARTI_ATLETA)[number];
export type GenereAtleta = 'uomo' | 'donna';
// File completi: public/models/characters/g8/atleta-uomo.glb e atleta-donna.glb (una parte per capo in parti/<genere>/).

/** Percorso della parte (relativo alla cartella models/, come playerFile in main.ts), es. characters/g8/parti/uomo/capelli.glb */
export function parteAtleta(genere: GenereAtleta, parte: ParteAtleta): string {
  return `characters/g8/parti/${genere}/${parte}.glb`;
}

/** Percorso del personaggio completo (tutte le parti insieme), relativo alla cartella models/. */
export function atletaCompleto(genere: GenereAtleta): string {
  return `characters/g8/atleta-${genere}.glb`;
}
