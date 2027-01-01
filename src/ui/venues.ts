// Venue labels and menu backdrop footage (G9 UI-1/UI-2): invented names and places only, no real venues or brands.
// Pure data and filename helpers: no DOM, so tests can check the 10 s loop and the four venues without a browser.
import type { SurfaceName } from '../sim/ball.ts';
import type { TimeOfDayChoice } from './menu.ts';

export const MENU_SHOT_MS = 10000; // every 10 seconds a new venue TV clip in the menu background
export const VENUE_ORDER: SurfaceName[] = ['hard', 'clay', 'grass', 'indoor'];
export type MenuAngle = 'panorama' | 'orizzonte' | 'lato';

export type VenueInfo = {
  readonly name: string;
  readonly place: string;
  readonly surface: string;
  readonly character: string;
  readonly description: string;
  readonly cardAngle: MenuAngle;
};

export const VENUE_INFO: Record<SurfaceName, VenueInfo> = {
  hard: {
    name: 'Grande catino',
    place: 'Arena del Mare · Porto Sereno',
    surface: 'Cemento',
    character: 'Sera sotto i fari',
    description: 'Anfiteatro ovale, tribune alte, quattro torri faro e lo skyline della città oltre il tetto.',
    cardAngle: 'panorama',
  },
  clay: {
    name: 'Circolo dei Pini',
    place: 'Collina dei Pini · Lago Chiaro',
    surface: 'Terra rossa',
    character: 'Tardo pomeriggio',
    description: 'Terra battuta, muro verde del circolo, pini e oleandri in fiore intorno agli spalti.',
    cardAngle: 'orizzonte',
  },
  grass: {
    name: 'Club del giardino',
    place: 'Borgo del Giardino · Campagna Verde',
    surface: 'Erba',
    character: 'Mattina chiara',
    description: 'Campi in erba falciata, canopies verdi, siepi curate e il borgo con la torre dell’orologio.',
    cardAngle: 'lato',
  },
  indoor: {
    name: 'Palazzetto notturno',
    place: 'Centro Città · Quartiere Luce',
    surface: 'Indoor',
    character: 'Notte in sala',
    description: 'Sala chiusa con capriate d’acciaio, anelli di luci, maxi schermo sospeso e pubblico stretto intorno.',
    cardAngle: 'panorama',
  },
};

export const TIME_NOTE: Record<TimeOfDayChoice, string> = {
  giorno: 'Sole alto, cielo chiaro',
  tramonto: 'Sole basso, ombre lunghe',
  notte: 'Cielo stellato, fari accesi',
};

/** WebP card thumbnail (relative to the site base) of one captured angle of a venue. */
export function angleFile(surface: SurfaceName, angle: MenuAngle): string {
  return `menu/venues/${surface}-${angle}.webp`;
}

/** WebP card thumbnail shown for a venue at the chosen time of day. */
export function thumbFile(surface: SurfaceName, time: TimeOfDayChoice): string {
  return `menu/venues/${surface}-${time}.webp`;
}

/** Real in-game TV clip (H.264 MP4, plays in every browser without AV1) of the venue: 10 s with three camera shots, used in the Home loop and Sede step. */
export function tvFile(surface: SurfaceName): string {
  return `menu/venues/${surface}-tv.mp4`;
}

/** Still frame shown while a video loads (or while reduced motion holds the montage). */
export function posterFile(surface: SurfaceName): string {
  return angleFile(surface, VENUE_INFO[surface].cardAngle);
}

/** Full URL from the site base ('/' in dev and in the built site). Pure safe when import.meta.env is missing. */
export function assetUrl(file: string): string {
  const env = (import.meta as unknown as { env?: { BASE_URL?: string } }).env;
  const base = env?.BASE_URL ?? '/';
  return `${base.endsWith('/') ? base : `${base}/`}${file}`;
}

export type MontageShot = { surface: SurfaceName; file: string };

// One real TV clip per venue, in loop: every 10 s the venue changes, then the loop starts again.
export const MONTAGE_SHOTS: MontageShot[] = VENUE_ORDER.map((surface) => ({ surface, file: tvFile(surface) }));

/** Index in MONTAGE_SHOTS at a wall time in milliseconds: one clip every MENU_SHOT_MS, looping. */
export function montageIndexAt(elapsedMs: number): number {
  return Math.floor(Math.max(0, elapsedMs) / MENU_SHOT_MS) % MONTAGE_SHOTS.length;
}

/** Montage clip at a wall time in milliseconds. */
export function montageAt(elapsedMs: number): MontageShot {
  return MONTAGE_SHOTS[montageIndexAt(elapsedMs)]!;
}
