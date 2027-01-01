// One description per venue (plan 3.2): the bowl builder (bowl.ts) reads a VenueSpec and builds the stadium.
// Colours stay in numbers; `wall.material` is the front-wall colour as '#rrggbb' (the "material" of the wall).
import type { SurfaceName } from '../../sim/ball.ts';

export type Plan = 'rectangle' | 'rounded' | 'octagon' | 'horseshoe' | 'oval' | 'club'; // 'club': green rectangular club bowl round the clay court (Circolo dei Pini, clubBowl.ts)
export type SideName = 'near' | 'far' | 'left' | 'right';
export type RoofKind = 'none' | 'cantilever' | 'canopy' | 'full'; // canopy = pitched roof on poles (Club del giardino), full = closed roof with exposed trusses (Palazzetto, built in palace.ts)

/** Real scanned line judges (public/models/people, CC BY 4.0; official files in officials.ts): burgundy = hotel
 *  staff in burgundy, groom = grey suit, dennis = standing businessman. */
export type JudgeKind = 'burgundy' | 'groom' | 'dennis';

export type Side = {
  rows: number; // rows of the first tier
  tiers: 1 | 2 | 3;
  rise: number; // step height (m): 0.42 normal, 0.55 steep
  roof: RoofKind;
  gap?: boolean; // open section (no stands) on this side
  upperRows?: number; // rows of the 2nd and 3rd tier when they differ from the first
};

export type CourtStyle = {
  chair: 'mint' | 'sf'; // umpire chair: mint = green steel chair, sf = blue chair with a small sun roof
  chairTint?: number; // colour multiplied on the chair texture (default white: unchanged)
  kit: {
    bag: number; // kit bag body
    bagDark: number; // bag pocket and ends
    accent: number; // bag straps and tag
    towel: number; // towels
    towelStripe: number; // towel stripe
  };
  judges: [JudgeKind, JudgeKind, JudgeKind]; // real scans at the far baseline, the +z side and the -z side
  bench?: 'wood' | 'stone'; // courtside bench: park bench (default) or stone bench (Arena antica)
  benchTint?: number; // colour multiplied on the wooden bench texture
  umbrella?: number | null; // colour multiplied on the umbrella canopy; null = no umbrella (indoor)
  camera2?: boolean; // second TV camera on the +z side
};

export type Style = {
  concrete: number; // terraces
  rail: number; // steel railings, handrails, seat beams and wall trim
  roof?: number; // roof colour (default steel grey)
  seats: [number, number][]; // seat colour, weight
  banners: [string, string][]; // text, background colour of the front-wall ad boards
  flags: number[];
  fascia?: number; // wall height between two tiers (m)
  setback?: number; // concourse depth between two tiers (m)
  wallTexture?: 'concrete' | 'brick'; // back and side walls: painted concrete photo (default) or exposed brick
  led?: boolean; // ad boards are LED panels (dot matrix and glow at night)
  glassRail?: boolean; // glass balustrades with steel handrails on the tier fronts
  bench?: boolean; // stone benches along the rows instead of plastic seats
  benchColor?: number; // bench stone colour (default: first seat colour)
  skyboxes?: boolean; // glazed lit suites between the rings (Palazzetto)
  crowdDim?: number; // crowd brightness 0..1: dark stands at night (default 1)
  matte?: boolean; // steps/walls with diffuse-only photo shading (indoor night hall: no grazing glare of the night HDRI)
  flashes?: boolean; // camera flashes twinkle in the stands (indoor night)
  court: CourtStyle; // courtside kit: chair, judges, bags, towels, benches, umbrellas, cameras (courtsideKit.ts)
};

export type VenueSpec = {
  name: string;
  plan: Plan;
  near: Side;
  far: Side;
  left: Side;
  right: Side; // near = side of the cameras: always low
  wall: { height: number; material: string };
  // 'floodlights' | 'scoreboard' | 'screen' | 'skyline' | 'arcade' | 'trees' | 'umbrellas' | 'clubhouse' | 'hedges' | 'manualboard'
  // | 'palace' (hall + closed roof with trusses) | 'cubescreen' | 'ledring' | 'tunnel'
  // | 'pines' (real CC0 pine trees with shadows) | 'mediterranean' (cypresses, fan palms, flowering oleanders)
  // | 'tilehouse' (club house with terracotta tile roof) | 'hardclub' (Grande catino: photo club house, paved
  // forecourt, lamps and 3D hedges behind the far stand, hardClub.ts)
  landmarks: string[];
  style: Style;
  // Players' entrance corridor cut through the first rows of one side (Grande catino: the closed near stand keeps
  // one dark tunnel behind the player instead of an open end).
  corridor?: { side: SideName; rows: number; halfWidth: number };
  overview?: { r: number; y: number; a?: [number, number] }; // replay 'venue' orbit: radius, height and start/end angle for big bowls
};

export type VenueSpecs = Record<SurfaceName, VenueSpec>;
