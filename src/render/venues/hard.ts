// Cemento — "Grande catino": the oval continuous bowl takes the place of the octagonal ring.
// 1/1/2027: TWO tiers on all four sides (the old third ring is gone: the upper ring made it look like a football
// stadium), the near end behind the cameras is now closed like the other sides and keeps only a dark players'
// tunnel corridor in its centre. A cantilever roof over the left long side only, four floodlight towers, a big
// screen, the city skyline, a photo-textured club house with paved forecourt and 3D hedges behind the far stand
// (Tappa 12) and an evening look with the floodlights on.
import type { VenueSpec } from './types.ts';

export const HARD: VenueSpec = {
  name: 'Grande catino',
  plan: 'oval',
  near: { rows: 12, tiers: 2, rise: 0.55, roof: 'none' }, // closed behind the player: two rings, plus the tunnel corridor
  far: { rows: 12, tiers: 2, rise: 0.55, roof: 'none' },
  left: { rows: 12, tiers: 2, rise: 0.55, roof: 'cantilever' },
  right: { rows: 12, tiers: 2, rise: 0.55, roof: 'none' },
  corridor: { side: 'near', rows: 4, halfWidth: 1.45 }, // dark entrance tunnel in the centre of the near stand
  wall: { height: 0.9, material: '#1f417e' },
  landmarks: ['floodlights', 'screen', 'skyline', 'hardclub'],
  style: {
    concrete: 0xb6c0ca,
    rail: 0xc2ccd7,
    roof: 0x76879b,
    led: true,
    glassRail: true,
    seats: [[0x2f6fc4, 0.5], [0x38a3cf, 0.16], [0xf2c130, 0.14], [0xdfe5ec, 0.2]],
    banners: [['SWINGTENNIS', '#1f417e'], ['FAIR PLAY', '#2a7f9e'], ['GRANDE CATINO', '#d99a1e'], ['MATCH', '#24506b']],
    flags: [0x2f6fc4, 0xf2c130, 0xdfe5ec, 0x1f417e],
    // Evening crowd: navy, cream, red and steel blue shirts in the front rows.
    // Courtside: blue chair with sun roof, navy bags with gold straps, three real line judges, second camera.
    court: {
      chair: 'sf',
      kit: { bag: 0x27406b, bagDark: 0x1b2c4c, accent: 0xf2c130, towel: 0xf0eee6, towelStripe: 0x2f6fc4 },
      judges: ['dennis', 'burgundy', 'groom'],
      camera2: true,
    },
  },
  // Replay orbit over the low near end (angles 207..156 deg): Tappa 12 opens it (r 86, y 40) so the whole bowl,
  // the full big screen and the new club house above the far stand stay in frame.
  overview: { r: 86, y: 40, a: [-3.62, -2.72] },
};
