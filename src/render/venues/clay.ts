// Terra — "Circolo dei Pini": a red-clay club with a green rectangular bowl round the court. Low green
// painted front wall with the printed club boards, stands on all four sides with TWO tiers (two rings of nine
// rows behind the far end and on both long sides, two rings of five rows behind the cameras; 1/1/2027) full of
// spectators in deep club-green seats. Outside the
// bowl: real CC0 Poly Haven trees (pines.ts; olives.ts: island trees 01/02/03) and flowering oleander bushes
// (mediterranean.ts) all round and behind the far stand, like the owner's photos 01 and 02. The old
// club house leaves this view: behind the far stand there are only trees now. Warm late afternoon sun, light
// breeze, dust. The clay surface and the run-off do not change.
import type { VenueSpec } from './types.ts';

export const CLAY: VenueSpec = {
  name: 'Circolo dei Pini',
  plan: 'club', // green rectangular club bowl round the clay court (clubBowl.ts)
  near: { rows: 5, tiers: 2, rise: 0.42, roof: 'none' }, // two rings behind the cameras (duplicated, still the lowest side)
  far: { rows: 9, tiers: 2, rise: 0.42, roof: 'none' },
  left: { rows: 9, tiers: 2, rise: 0.42, roof: 'none' },
  right: { rows: 9, tiers: 2, rise: 0.42, roof: 'none' },
  wall: { height: 1.05, material: '#1f4a32' }, // low green painted front wall carrying the club boards
  landmarks: ['pines', 'mediterranean', 'clubboard'],
  style: {
    concrete: 0x2c5a41, // green painted steps and back walls
    rail: 0x2f3a33, // dark green metal railings of the club
    seats: [[0x1f4a32, 0.7], [0x2c6a48, 0.3]], // deep club-green seat shells, empty here and there between the crowd
    banners: [['CIRCOLO DEI PINI', '#1f4a32'], ['TERRA ROSSA', '#a8553a'], ['FAIR PLAY', '#f1e5d2'], ['SWINGTENNIS', '#2f5a45']],
    flags: [],
    // Members in summer clothes on the stands: cream, linen blue, terracotta and sage.
    court: {
      chair: 'mint',
      chairTint: 0xffe9d2, // warm afternoon light on the green chair
      kit: { bag: 0x1f4a32, bagDark: 0x17382a, accent: 0xf1e5d2, towel: 0xf3e8d6, towelStripe: 0x1f4a32 },
      judges: ['burgundy', 'groom', 'dennis'],
      umbrella: 0xf0d8b8,
    },
  },
  // Replay orbit outside the garden, above the pines, the tree crowns and the taller two-tier bowl (1/1/2027).
  overview: { r: 82, y: 44, a: [-3.42, -2.92] },
};
