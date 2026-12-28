// Palazzetto notturno (indoor): constants and assembly of the hall. The shell, roof, trusses, ceiling lamps and
// acoustic panels live in palaceHall.ts; the 3D glazed suites in palaceSuites.ts; the tunnel in palaceTunnel.ts;
// the cube screen and the LED ring in palaceGear.ts. All photo materials come from palaceKit.ts (CC0 sets).
export * from './palaceKit.ts';
import * as THREE from 'three';
import { ArenaGeo, arenaMaterials, loadPalaceLib } from './palaceKit.ts';
import { addPalaceHall } from './palaceHall.ts';
import { addSuites } from './palaceSuites.ts';
import type { PbrLibrary } from './pbr.ts';
import type { PalaceInfo } from './palaceKit.ts';
import type { VenueSpec } from './venues/types.ts';

/** Hall shell, trusses, ceiling lamps, acoustic panels and 3D suites: one merged mesh per material. */
export async function addPalace(court: THREE.Group, spec: VenueSpec, info: PalaceInfo, base: string, pbr: PbrLibrary): Promise<void> {
  const mats = arenaMaterials(await loadPalaceLib(base, pbr));
  const geo = new ArenaGeo();
  addPalaceHall(geo, info);
  addSuites(geo, spec);
  geo.build(court, mats, 'palace');
}
