// Gameplay, physics and feel constants. Tune here; logic files read from this file only.
// Units: metres, seconds, rad/s. Axes follow src/sim/ball.ts: x along the court, y up, z across.
import type { SwingType } from './net/protocol.ts';
import type { CourtBounds, SurfaceName } from './sim/ball.ts';

export const COURT = {
  length: 23.77, // baseline to baseline
  singlesWidth: 8.23,
  doublesWidth: 10.97,
  serviceLine: 6.4, // distance from the net
  netCentre: 0.914,
  netPost: 1.07,
  netPostOffset: 0.914, // posts stand this far outside the doubles court
  lineWidth: 0.06,
  centreMark: 0.1,
  // Run-off around the playing rectangle, per venue (metres from the baseline / from the doubles sideline to the
  // front wall of the stands). A6 had Grande catino 9.0 x 5.8, Club del giardino 8.23 x 6.5, Palazzetto 8.23 x 4.6
  // and Circolo dei Pini 9.75 x 6.4. Tappa 5 (28/12): the owner asked for more room behind and beside the court in
  // every venue (players were glued to the stands), so Grande catino 9.5 x 6.6, Club del giardino 9.0 x 6.5,
  // Palazzetto 9.2 x 6.2; the clay club keeps 9.75 x 6.4. They match the per-venue front wall line (bowlPlan.ts INNERS).
  runBack: { hard: 9.5, clay: 9.75, grass: 9.0, indoor: 9.2 },
  runSide: { hard: 6.6, clay: 6.4, grass: 6.5, indoor: 6.2 },
  tarpGap: 1.2, // the tarpaulins (teloni) stand this far inside the front wall; cameras and planters sit behind them
} as const;

// Ball bounds (Tappa 5): the ball never leaves the court world. The tarpaulins (teloni, 1.15 m of cloth on a thin
// rail) stand COURT.tarpGap inside the front wall line of the stands (on the straights): below the rail the ball
// bounces off the soft cloth and drops dead; above it and behind it the concrete front wall stops it with a damped
// rebound. Constants shared by every venue; the two lines come from boundsFor(surface).
export const BOUNDS = {
  tarpHeight: 1.18, // m: cloth (1.15) plus the top rail
  tarpRestitution: 0.16, // normal speed kept when the ball hits the cloth
  tarpKeep: 0.3, // tangential speed kept on the cloth
  wallRestitution: 0.32, // normal speed kept on the front wall
  wallKeep: 0.62, // tangential speed kept on the wall
} as const;

/** Size of the court world rectangle (playing area + surround) of one venue. */
export function courtWorld(surface: SurfaceName): { w: number; d: number } {
  return { w: COURT.length + 2 * COURT.runBack[surface], d: COURT.doublesWidth + 2 * COURT.runSide[surface] };
}

/** Ball bounds of one venue: wall half extents (wx, wz), tarpaulin half extents (tx, tz) and the bounce constants. */
export function boundsFor(surface: SurfaceName): CourtBounds {
  const wx = COURT.length / 2 + COURT.runBack[surface];
  const wz = COURT.doublesWidth / 2 + COURT.runSide[surface];
  return { wx, wz, tx: wx - COURT.tarpGap, tz: wz - COURT.tarpGap, ...BOUNDS };
}

export const PLAYER = {
  x: -12.35, // player 0 stands just behind the baseline
  speed: 5.5, // GIO-2: m/s real peak speed across and along the court (manual keys/pad; top players ~5 m/s, sprint ~5.5-5.7)
  xMax: -1.0, // how far the player can move forward: one metre from the net (volleys and net play) (m)
  // How far the player can move back behind the baseline (xMin < 0) and sideways (zLimit) per venue.
  // Tappa 5 (28/12): wider run-offs and wider movement limits in every venue — 6.6 to 7.6 m behind the baseline and
  // 8.2 m sideways (2.7 m beyond the doubles line). Every venue keeps the player at least 0.8 m from the tarpaulin.
  space: {
    hard: { xMin: -19.0, zLimit: 8.2 },
    clay: { xMin: -19.5, zLimit: 8.2 },
    grass: { xMin: -18.5, zLimit: 8.2 },
    indoor: { xMin: -19.0, zLimit: 8.2 },
  },
  contactX: 0.55, // racket reaches this far in front of the player
  reachX: 0.55, // half length of the contact box
  reachZ: 1.15, // half width of the contact box
  // Ball passed behind the player (lob over the head): he turns around and tries a back shot (tweener / back lob).
  // The back box is deeper than the front one and the ball is lost only after it leaves it.
  backReachX: 1.5, // half length of the contact box behind the player (from contactX behind the feet)
  backReachZ: 1.3, // half width of the back contact box
  backLost: 0.2, // m past the back box before the passed ball is lost
  backPowerLoss: 0.4, // share of hit quality lost when the ball is met at the far end of the back box
  minHeight: 0.12,
  maxHeight: 2.35,
  sweetHeight: 0.95,
  heightRange: 0.85, // height error that zeroes the height score
  swing: {
    duration: 0.42,
    contactStart: 0.02,
    contactEnd: 0.24,
    contactSweet: 0.13,
  },
  // Movement help (GIO-1): full or partial autopilot; with manual help there is no autopilot.
  auto: {
    reaction: 0.2, // GIO-2: s before it reacts to a new incoming ball (typical visual reaction 0.15-0.30 s)
    speed: 5.5, // GIO-2 (MOVIMENTO-REALE §2.2): m/s real peak speed across and along the court; not every ball is reachable now
    accel: 6, // GIO-2 (§2.2): m/s^2 realistic acceleration on hard/indoor (~4.7-4.8 m/s^2 peak lateral in the iTPA study)
    accelPeak: 7, // GIO-2 (§2.2): m/s^2 first push after the split step, for splitBurst seconds
    splitBurst: 0.25, // s: how long the first push after the split step lasts
    brake: 8, // M1 (§2.2): braking on hard/indoor (m/s^2); FOOTWORK.surface[*].brake scales it per surface
    hitSpeed: 2.8, // M1: lateral speed at contact on a wide ball (m/s); then he brakes and stops hitSpeed^2 / (2 * brake) past the spot
    hitZone: 0.7, // M1: he already comes in at hitSpeed over this many metres before the spot (covers the racket box edge, 0.45 m)
    settle: 0.06, // M1: a ball is comfortable when the player can stop at the spot this long before contact (s)
    offset: 0.695, // m: the player stands this far to the side of the ball line, not on the body
    // Depth autopilot (F6 completion): a short rally ball makes the player step in; after the shot he goes home.
    shortX: 6.6, // a rally ball bouncing nearer the net than this on the player's side is short (m, service box = 6.4)
    shortMarginMin: 0.35, // first try: meet the ball this far behind its bounce (m)
    shortMarginMax: 2.6, // last try: fall back closer to the baseline (m)
    shortMarginStep: 0.25, // spacing between the stances tried (m)
    stanceStep: 0.3, // deep / kick balls: step back by this much (m) until the ball arrives in the racket zone
    comfortMin: 0.6, // m: a deep ball arriving lower than this at the baseline is met by stepping back (A6)
    comfortMax: 1.9, // m: ... or higher than this
  },
} as const;

/** Player movement limits of one venue (A6): PLAYER.space[surface]. */
export type PlayerSpace = { xMin: number; zLimit: number };
export const spaceOf = (surface: SurfaceName = 'hard'): PlayerSpace => PLAYER.space[surface];

// G3 (CONTINUAZIONE.md, Parte A §4): joystick / gamepad analogico. dead: stick dead zone; curve: light response curve
// (output = ((|stick| - dead) / (1 - dead)) ^ curve); sprintMul: speed multiplier while the right trigger is held
// (GIO-2: +8%, top speed 5.94 m/s with sprint, just under 6 m/s);
// rumble: short vibration on a human hit, where the browser supports it.
export const PAD = { dead: 0.2, curve: 1.3, sprintMul: 1.08, rumbleMs: 45, rumbleStrong: 0.35, rumbleWeak: 0.6 } as const;

// G1 (CONTINUAZIONE.md, Parte A §2): shot assist per difficulty (Facile = easy, Normale = normal, Reale = hard).
//  hookRadius: the autopilot's feet take the last steps when the predicted hit spot is this close to the player (m);
//  autoSwing: holding the shot key through the ideal release still starts the swing (at most «Buono»);
//  perfectMs / goodMs: release windows around the ideal release time (ms).
export const ASSIST = {
  easy: { hookRadius: 2.5, autoSwing: true, perfectMs: 100, goodMs: 220 },
  normal: { hookRadius: 1.2, autoSwing: true, perfectMs: 70, goodMs: 160 },
  hard: { hookRadius: 0.3, autoSwing: false, perfectMs: 45, goodMs: 110 },
} as const;

// G1 shot intent timings: an early release waits in memory up to `memory` s for its ball; the arrival prediction
// refreshes every `repredict` s; the hook is checked every `hookEvery` s while a key is held or a command is armed.
export const INTENT = { memory: 1.2, repredict: 0.05, hookEvery: 0.1 } as const;

// G7 (PROMPT-G7, Fase 1): keyboard aim window. The arrow keys keep moving the player; they steer the aim cursor inside
// the hook or in the last `keysWindow` s before the ball crosses the racket plane, when the ball is in the racket box.
// Central magnet: with no aim input the cursor is pulled back to the centre (exponential pull at `magnetRate` 1/s:
// from full side to the centre in about 0.33 s) and snaps to the exact centre below `magnetEps`.
export const AIM = { keysWindow: 0.35, magnetRate: 12, magnetEps: 0.01 } as const;

// G7 (PROMPT-G7, Fase 2): arms while running (render/anim.ts runArms, called by render/poses.ts movePose).
// Below `sprintSpeed` the racket stays in front in the ready hold; from `sprintSpeed` to `sprintFull` the arms blend
// to the sprint swing: left free hand opposite the legs, racket carried at the right side with a smaller swing.
// When the preparation of the shot starts the hands return to the racket in `prepTime` s. Positions in character
// space (m: +x forward, +y up, +z right); sprint targets move with the step phase `swing` (-1..1) by swing*.
export const RUN_ARMS = {
  sprintSpeed: 2, // m/s: under this speed the ready hold is unchanged
  sprintFull: 5.5, // m/s: full sprint arm swing from here (wide blend: 2 -> 3 m/s at 24 m/s² would snap in 2 frames)
  prepTime: 0.15, // s: hands return to the racket when the preparation starts (and leave it again when it ends)
  cadence: 12, // rad/s: step phase fallback when no step engine phase is given (pure poses); in game the stride phase drives the swing
  standDrop: 0.03, // m: normal standing drop of the hips below nominal (stride max hip): the arms follow the body up and down from this height
  readyR: { x: 0.62, y: 1.42, z: 0.32 }, // racket sweet spot held in front (as before)
  readyL: { x: 0.3, y: 1.05, z: -0.26 }, // free hand in front of the left hip (as before)
  sprintL: { x: 0.08, y: 1.06, z: -0.28, swingX: 0.22, swingY: 0.07, swingZ: -0.02 }, // left hand: big free swing
  sprintR: { x: 0.28, y: 1.12, z: 0.62, swingX: -0.12, swingY: 0.04, swingZ: 0.03 }, // racket at the right side: smaller swing (opposite the left)
} as const;

// G2 (CONTINUAZIONE.md, Parte A §5): in-field indicators (src/sim/indicators.ts, src/render/shotCues.ts).
//  ringLead: s before t* when the shrinking circle starts at its outer size (it meets the fixed circle at t*);
//  flashTime: s of ring flash and coloured ball trail at impact; noteTime: s of the small text and km/h near the player;
//  power: arc colour thresholds (white below yellow, yellow, orange, red above red = error risk);
//  aim: reticle size from the predicted error sigma (m): radius rMin at sigma <= precise, rMax at sigma >= refMax;
//       zone precise (green) <= precise, medium (yellow) <= risky, risky (red) above.
/** G2: how many in-field indicators are drawn (setting «Indicatori» in the pause menu). */
export type IndicatorsMode = 'full' | 'min' | 'none';

export const INDICATORS = {
  ringLead: 0.8,
  flashTime: 0.3,
  noteTime: 0.9,
  power: { yellow: 0.45, orange: 0.75, red: 0.9 },
  // GIO-4: reticle radius (lateral semi-axis) from rMin to rMax; the ground ellipse is drawn thin and soft.
  aim: { rMin: 0.16, rMax: 0.72, precise: 0.16, risky: 0.26, refMax: 0.45 },
} as const;

/** GIO-5: every shot that can be played: the 5 chosen with keys / gesture / pad plus the 3 that depend on the situation. */
export type ShotKind = SwingType | 'volley' | 'smash' | 'tweener';

export const SHOT = {
  speedEasy: 21, // m/s at quality 0
  speedSweet: 27, // m/s at quality 1
  topspin: 190, // rad/s around z (sign set by shot direction)
  sidespin: 25, // rad/s around y, random left/right curl
  aimDepthMin: 7.2, // target x on the far side
  aimDepthMax: 10.6,
  aimSpread: 3.0, // max |z| of the aimed target
  aimMaxZ: 6.2, // clamp for a scattered target
  errorZ: 2.0, // metres of aim error at quality 0
  errorX: 1.0,
  perfectAt: 0.8,
  goodAt: 0.5,
  // G5 (CONTINUAZIONE.md, Parte A §6): shot quality q from four factors: time 0.40, position (lateral + depth from the
  // ideal contact point) 0.35, balance (speed at contact) 0.15, height 0.10; a difficult incoming ball lowers it.
  quality: { time: 0.4, position: 0.35, balance: 0.15, height: 0.1, ballPenalty: 0.08 },
  // F4 — aim, power and timing for the human player (keyboard hold-release; the phone uses these from F7).
  aim: {
    depthRange: 1.8, // aimY -1..+1 moves the target this much shallower/deeper around the shot's natural depth (m)
    depthMin: 1.2, // the target never lands nearer the net than this (m)
    depthMax: 11.0, // ... or deeper than this (m)
    sideRange: 3.1, // aimX -1..+1 moves the target this far to the left/right (m, from the striker's view)
    cursorSpeed: 2.0, // aim units per second while an aim arrow is held (full range in 0.5 s)
    timingAim: 1.6, // F7: phone swings aim with timing: aimX moves 1.6 per unit of dev (full side at |dev| 0.62); early = left, late = right
    dirAim: 0.3, // F7: most a calibrated gesture direction can correct the aim (fraction of full side; MD says 30%)
    basePower: 0.5, // power when a swing arrives without hold data (phone default until F7)
    baseError: 0.085, // m: aim error at normal difficulty, perfect timing, power 0.5, sweet contact
    difficulty: { easy: 0.85, normal: 1, hard: 1.15 }, // base(difficoltà) multiplier of the player's error
    discomfortHeight: 0.5, // scomodità: +50% error when the height score is 0
    discomfortLateral: 0.5, // scomodità: +50% error when the lateral score is 0
    ballHard: 0.3, // G5: error multiplier gain from the incoming ball difficulty (0..1): ×(1 + 0.3 × p)
    prepGain: 0.2, // G5: preparation factor: ×(1 + 0.2 × (0.5 − prep)) (prep 0 = instant tap ×1.1, 1 = full charge ×0.9)
    runGain: 0.35, // GIO-4: error multiplier gain from running at contact: ×(1 + 0.35 × (speed / PLAYER.speed)²)
    stretchGain: 0.5, // GIO-4: error multiplier gain from the lunge (contact past the comfortable spot): ×(1 + 0.5 × stretch)
    // GIO-4: the error is an ellipse on the ground, wider sideways than deep: semi-axes as shares of sigma
    // (depth along x toward the far court, lateral along z).
    ellipse: { depth: 0.75, lateral: 1.1 },
  },
  power: {
    chargeTime: 0.8, // s to fill the bar from 0 to 1
    speedGain: 0.4, // speed multiplier = 1 + speedGain * (power - 0.5): 0.8x at 0, 1.2x at 1
  },
  timing: {
    perfectDev: 0.3, // |timing error| up to this: perfect timing (Perfetto, flash, sound, extra speed)
    labelDev: 0.45, // |timing error| from this up: «Presto» / «Tardi» and the ball is pulled to a side
    sideShift: 1.1, // m of sideways pull at timing error ±1 (early = left, late = right, from the striker's view)
    perfectSpeed: 0.04, // +4% ball speed on perfect timing
    badDev: 0.6, // |timing error| beyond this: the launch angle changes (early lowers it → net; late raises it → out)
    lowerK: 0.45, // vertical speed cut at the worst early swing (fraction of vy)
    raiseK: 0.35, // vertical speed added at the worst late swing (fraction of vy)
  },
} as const;

// G4 (CONTINUAZIONE.md, Parte A §7): realistic Arcade ball speeds. The shot solver still decides WHERE the ball
// lands; speed = base(shot) × power × precision × height + incoming × incoming ball speed (all in m/s, base in km/h).
// Real mode keeps the racket impact (impact.ts) which already includes the incoming ball; the base values are tuned
// so Arcade stays a little below Real at the same power and the power range stays clearly visible on the meter.
export const SPEED = {
  baseKmh: { topspin: 100, flat: 112, slice: 78, lob: 56, drop: 36, volley: 99, smash: 118, tweener: 56 } as Record<ShotKind, number>,
  powerMin: 0.85, // power factor at power 0
  powerMax: 1.12, // power factor at power 1
  precisionMin: 0.75, // precision factor = 0.75 + 0.25 × q
  heightMin: 0.9, // height factor = 0.9 + 0.1 × qHeight
  incoming: 0.12, // + 0.12 × incoming ball horizontal speed (m/s)
  aiPower: 0.6, // AI swing power value (0..1, no power bar): drives the same power factor as a human swing
} as const;

// V0-V1 (CONTINUAZIONE.md, Parte B §2-3): one wind field for the whole scene and the vegetation profiles.
// Days (URL ?vento=calmo|brezza|forte): mean speed range (m/s) and the peak speed of a gust (m/s).
// Wind = mean (slow noise) + (gustPeak - mean) × gust shape; gusts travel along the wind at 9 m/s, so they reach the
// upwind trees first, then the court. Stats: periods in seconds, weights sum to 1. Bend: metres at the top of a
// 6 m tree per (m/s)^2: calm 2 cm, breeze 8 cm, strong 25 cm.
export const WIND = {
  days: {
    calmo: { meanMin: 0, meanMax: 1, gustPeak: 2 },
    brezza: { meanMin: 2, meanMax: 4, gustPeak: 6 },
    forte: { meanMin: 5, meanMax: 8, gustPeak: 11 },
  },
  periods: [3.1, 7.1, 13.7, 29.1],
  weights: [0.45, 0.3, 0.18, 0.07],
  gustShapeBias: 0.5, // gust shape = clamp(bias + gain × weighted sine sum, 0, 1)^2
  gustShapeGain: 0.55,
  travelSpeed: 9, // m/s: speed of the gust fronts along the wind
  directionDriftDeg: 30, // base direction wanders ±30° over directionDriftSeconds
  directionDriftSeconds: [90, 180],
  meanPeriodSeconds: [45, 90], // slow change of the mean strength
  bend: 0.00207, // m per (m/s)^2 at the crown top of a 6 m tree
  profiles: {
    pine: { bend: 0.6, branch: 0.25, flutter: 0.06 }, // stiff conifer
    olive: { bend: 0.35, branch: 0.6, flutter: 0.35 }, // silvery crown that flutters
    broadleaf: { bend: 0.55, branch: 0.8, flutter: 0.3 },
    hedge: { bend: 0, branch: 0, flutter: 0.35 }, // sprigs only; the clipped core stays still
    oleander: { bend: 0.45, branch: 0.35, flutter: 0.18 },
    grass: { bend: 0, branch: 0, flutter: 0.12 },
  },
} as const;

// V6 (CONTINUAZIONE.md, Parte B §7): vento sulla pallina, spento di default.
// Scala del vento applicata alla palla (resistenza e Magnus sulla velocità relativa v − vento):
// no = 0 (traiettorie identiche a prima), leggero = 35%, reale = 100%. Indoor: sempre 0.
export const WIND_BALL = { off: 0, light: 0.35, real: 1 } as const;

// V5 (CONTINUAZIONE.md, Parte B §6): bandiere, teloni, ombrelloni, palme, rete, polvere e suono del vento.
// Tutto legge lo stesso campo di vento (windUniforms / wind.ts): stesse formule in src/sim/windProps.ts e nel GLSL
// di src/render/windProps.ts. Indoor e calma: vento zero, quindi oggetti fermi e suono spento.
export const WIND_PROPS = {
  flag: {
    waveMax: 0.22, // m di onda al bordo libero con vento pieno (≥ fullSpeed)
    waveMinSpeed: 1, // m/s: sotto questa velocità l'onda è nulla
    fullSpeed: 9, // m/s: a questa velocità onda piena e bandiera distesa
    calmFull: 0.6, // m/s: fino a qui la bandiera è afflosciata lungo il palo (droop 1)
    droopAt: 4, // m/s: da qui in su la bandiera è distesa (droop 0)
    freqCalm: 1.6, // Hz: oscillazione lenta con brezza
    freqFull: 4.2, // Hz: oscillazione rapida con vento forte
  },
  tarp: { billowMin: 0.01, billowMax: 0.04, fullSpeed: 9, speedMin: 0.7, speedMax: 1.6, waveLen: 2.6 }, // m: rigonfiamento 1–4 cm
  umbrella: { vibeMax: 0.025, fullSpeed: 10 }, // m: frange e bordo vibrano, palo fermo
  palm: { height: 1.72, bend: 0.4, branch: 0.6, flutter: 0.35 }, // m: stelo appena, fronde forti, punta
  net: { shiverMax: 0.0025, fullSpeed: 9 }, // m: al massimo 2,5 mm (specifica 2–3 mm)
  dust: { minSpeed: 3, fullSpeed: 9, maxRate: 0.07 }, // folate di polvere rossa al secondo (una ogni ~14 s al massimo)
  audioWind: { max: 0.3, minSpeed: 0.7, fullSpeed: 9.5 }, // volume del loop vento/foglie rispetto al vento
} as const;

// V3 (CONTINUAZIONE.md, Parte B §5): meteo variabile e nuvole.
// Tre stati (copertura 0..1): sereno 0,05-0,20, poco nuvoloso 0,25-0,45, nuvoloso 0,50-0,80.
// Ogni stato dura 2-6 minuti (120-360 s), la transizione tra due stati 30-90 s (smoothstep, nessun salto).
// La giornata è estratta dal seme (più serena, più instabile, più ventosa) e pesa sulla scelta degli stati.
// Nuvole più veloci del vento a terra (minimo 8,5 m/s > 8 m/s del giorno forte) e nella stessa direzione.
// Luce con sole coperto: chiave 30% (25-40%), ambiente +15% (110-120%), esposizione +7% (105-108%),
// ombre da raggio 2 a 5, colore chiave caldo -> neutro/freddo, nebbia azzurra -> grigio-azzurra, transizione 4,5 s.
export const WEATHER = {
  states: {
    sereno: { min: 0.05, max: 0.2 },
    pocoNuvoloso: { min: 0.25, max: 0.45 },
    nuvoloso: { min: 0.5, max: 0.8 },
  },
  holdSeconds: [120, 360],
  transitionSeconds: [30, 90],
  cloudSpeed: { min: 10, max: 20, dayMul: { serena: 0.85, instabile: 1, ventosa: 1.3 } },
  forcedPeriod: 320, // s: lenta oscillazione della copertura con ?meteo=sereno|nuvoloso
  forcedAmp: 0.05,
  light: {
    keyMin: 0.3, // frazione dell'intensità chiave con sole coperto
    envMax: 1.15, // frazione in più dell'ambiente HDRI (nessuna rigenerazione della mappa)
    exposureMax: 1.07,
    shadowBase: 2,
    shadowMax: 5,
    smoothSeconds: 4.5, // finestra di transizione della luce (2-5 s)
    smoothSamples: 13,
    keyCool: 0xe2ecf8, // colore chiave neutro/freddo con sole coperto
    fogCovered: { clay: 0x9aa8b8, grass: 0x8fa2b6 },
    bgCovered: 0.9,
  },
} as const;

// V3: campo nuvole del meteo (src/sim/cloudField.ts): ombre a terra e copertura del sole; il cielo e la foto HDRI.
export const CLOUDS = {
  noiseSize: 128, // texture rumore; bassa usa la metà (64 px = metà risoluzione) e metà segmenti
  tiers: {
    bassa: { layers: 1, halfRes: true },
    media: { layers: 1, halfRes: false },
    alta: { layers: 2, halfRes: false },
    ultra: { layers: 2, halfRes: false },
  },
  segmentsFull: [48, 24],
  segmentsLow: [24, 12],
  domeRadius: 650,
  thetaLength: 0.56, // frazione di PI dal zenit: la cupola scende appena sotto l'orizzonte
  thresholdClear: 0.85, // soglia del rumore R con copertura 0 (quasi nessuna nuvola)
  thresholdCovered: 0.1, // soglia con copertura 1 (cielo coperto)
  softness: 0.16,
  horizonClamp: 0.08,
  slopeScale: 0.13,
  tileMeters: 950, // metri di una piastrella di nuvole: deriva in uv = velocità × tempo / tileMeters
  veilScale: 1.85,
  veilOffset: [0.37, 0.61],
  veilOpacity: 0.56,
  veilSoftness: 0.24,
  // Clouds vanish into haze a little above the horizon (was 0.015..0.11): at grazing angles the flat noise
  // projection stretched into vertical columns over the horizon band (clay sea bank), so fade them out earlier.
  horizonFadeMin: 0.06,
  horizonFadeMax: 0.22,
  hardOpacity: 0.42, // cemento serale: nuvole scure leggere, luce dei fari invariata
  sunRegionDeg: 6, // apertura attorno al sole campionata per copertoSole (media sulla massa nuvolosa)
} as const;

// V4 (CONTINUAZIONE.md, Parte B §5.4 + §8): ombre delle nuvole sul campo. Una sola ombra morbida, campionata
// dallo stesso rumore R dei cumuli (stessa deriva della cupola), moltiplica SOLO la luce diretta di terreno, erba,
// cemento, spalti, alberi, giocatori e palla. Il piano delle nuvole è quello della cupola (slopeScale × tileMeters):
// la nuvola che copre il sole nel cielo è la stessa che ombreggia il centro del campo.
// Sotto una nuvola piena resta il 30% della luce diretta (1 - maxDark = WEATHER.light.keyMin); quando l'ombra è
// attiva la chiave non cala più in modo globale (niente doppio scurimento). Qualità: bassa nessuna (resta la luce
// globale V3), media texture a metà risoluzione (64 px, ombra più semplice), alta e ultra texture piena (128 px).
export const CLOUD_SHADOWS = {
  maxDark: 0.7,
  planeHeight: CLOUDS.slopeScale * CLOUDS.tileMeters, // m: piano nuvole coerente con la cupola
  minSunY: 0.12, // limite di inclinazione per l'offset dell'ombra (sole basso all'orizzonte)
  edgeSoftness: 0.24, // penombra dell'ombra (in unità di rumore, centrata sul bordo della nuvola in cielo)
  tiers: { bassa: 0, media: 1, alta: 2, ultra: 2 }, // 0 spento, 1 texture a metà risoluzione, 2 texture piena
} as const;

// V2 (CONTINUAZIONE.md, Parte B §4, fase A): indumenti sui modelli attuali.
// Sei molle smorzate (orlo maglia davanti/dietro, manica destra/sinistra, gamba destra/sinistra).
// freq in Hz, damping = smorzamento (0.35-0.5), max = spostamento massimo della molla in metri;
// wind/accel/turn = guadagni della spinta (vento relativo, inerzia dell'accelerazione, rotazione del busto).
// Limiti di spostamento (peso × (1.18 × max + 1.118 × waveMax)): gonna/orlo ≤ 3 cm, busto (0.35) ≤ 1 cm,
// manica (0.7) ≤ 1.5 cm, pantaloncini ≤ 2.5 cm.
export const CLOTH = {
  weights: { torso: 0.35, sleeve: 0.7 },
  zones: [
    { freq: 3.1, damping: 0.42, max: 0.021, wind: 1.7, accel: 1.05, turn: 0.55 }, // hem front
    { freq: 2.75, damping: 0.44, max: 0.021, wind: 1.7, accel: 1.05, turn: 0.55 }, // hem back
    { freq: 3.8, damping: 0.46, max: 0.015, wind: 1.5, accel: 0.95, turn: 0.35 }, // right sleeve
    { freq: 3.6, damping: 0.44, max: 0.015, wind: 1.5, accel: 0.95, turn: 0.35 }, // left sleeve
    { freq: 5.0, damping: 0.42, max: 0.0185, wind: 2.2, accel: 1.3, turn: 0.3 }, // right shorts
    { freq: 4.8, damping: 0.45, max: 0.0185, wind: 2.2, accel: 1.3, turn: 0.3 }, // left shorts
  ],
  waveMax: 0.0028, // m: travelling fabric ripple at waveRefSpeed
  waveRefSpeed: 6, // m/s: relative speed that reaches the full ripple
  waveTimeRate: 11, // rad/s: ripple time phase in the shader
  accelClamp: 45, // m/s²: acceleration cap (no spikes on resets and snaps)
  accelSmooth: 18, // 1/s: acceleration low-pass
  velCap: 8, // m/s: spring velocity cap
  maxStep: 1 / 120, // s: integration substep
  turnClamp: 18, // rad/s: cap on yaw + torso twist rate
} as const;

// G4: game pace in single player (CONTINUAZIONE.md §7): the whole match clock runs slower on easy / normal so
// the player has more time to react while ball trajectories, bounces and shown km/h stay real. Two players: same
// pace for both (chosen by the difficulty setting).
export const PACE = { easy: 0.75, normal: 0.85, hard: 1 } as const;

// Shot types. speed multiplies the Real-mode racket head speed, spin is around z in topspin convention (+ = topspin, rad/s),
// depthMin..depthMax is the target landing distance from the net (m). Starting values: tune by playing.
// The lob uses the high branch of the shot solver (steep launch, angles beyond the range peak).
export const SHOT_TABLE: Record<ShotKind, { speed: number; spin: number; depthMin: number; depthMax: number }> = {
  flat: { speed: 1.08, spin: 60, depthMin: 8, depthMax: 10.6 },
  topspin: { speed: 1.0, spin: 260, depthMin: 7.5, depthMax: 10.6 },
  slice: { speed: 0.8, spin: -170, depthMin: 7, depthMax: 10 },
  lob: { speed: 0.65, spin: 120, depthMin: 9.5, depthMax: 11 },
  drop: { speed: 0.45, spin: -120, depthMin: 1.8, depthMax: 3 },
  // GIO-5: situational shots (not chosen with a key): compact block volley, fast overhead smash, and the
  // between-the-legs recovery lob (same high arc as a lob; only when the ball has passed the player).
  volley: { speed: 0.95, spin: 45, depthMin: 6.5, depthMax: 9.8 },
  smash: { speed: 1.2, spin: 70, depthMin: 7.5, depthMax: 10.4 },
  tweener: { speed: 0.65, spin: 120, depthMin: 9.5, depthMax: 11 },
};

// Stroke animation thresholds (sim/stroke.ts): which move the character plays.
export const STROKE = {
  smashHeight: 1.8, // ball higher than this at swing start: overhead smash (m)
  recoverLateral: 0.85, // ball farther than this to the side: stretched lunge (m)
} as const;

// GIO-6: contact quality (time and balance) shown on the stroke animation. Amplitudes are metres of joint shift at
// full timing error / zero balance (qBalance 0.4 = full-speed run); the strain fades out after the follow-through.
export const CONTACT_FEEL = {
  fadeStart: 0.28, // s after the visual sweet impact: the strain starts to fade
  fadeEnd: 0.58, // s: gone before the follow-through clip ends
  timing: {
    racketX: 0.11, // racket tip behind (late) or ahead (early)
    racketY: 0.12, // racket tip low (late) or high (early)
    elbowX: 0.07,
    wristX: 0.09,
    torsoX: 0.07, // chest / neck / head forward (late) or back (early)
    headX: 0.05,
    freeX: 0.15, // free arm thrown back (late) or forward (early)
    freeY: 0.05,
    freeZ: 0.1,
  },
  balance: { // zero balance: torso rolls with the run, free arm flares out on the other side
    chestZ: 0.045,
    neckZ: 0.085,
    headZ: 0.12,
    shoulderZ: 0.06,
    elbowZ: 0.1,
    wristZ: 0.2,
    freeY: 0.07,
    racketX: 0.05,
    racketY: 0.05,
  },
} as const;

export const FEED = {
  startX: 6.0, // ball machine on the far side
  startY: 1.0,
  speed: 16.5,
  targetX: -8.4, // first bounce on the player's side
  targetJitterX: 1.2,
  targetZ: 2.6, // bounce target stays within +/- this
  sideSpread: 1.4, // machine start offset from the bounce target
  topspin: 170,
  sidespin: 20,
  delay: 1.25, // seconds between balls
  firstDelay: 0.9,
  behind: 1.2, // metres behind the player before the ball is lost
} as const;

// Net collision (physics) and match flow constants.
export const NET_SPEC = {
  halfWidth: COURT.doublesWidth / 2 + COURT.netPostOffset, // posts at z = +/-6.399
  centreHeight: COURT.netCentre,
  postHeight: COURT.netPost,
  bandHeight: 0.055, // white top tape above the cord height
  cordKeepMin: 0.15, // a net cord keeps 15-35% of the speed
  cordKeepMax: 0.35,
  cordPopMin: 0.25, // upward pop after clipping the tape (m/s): wide seeded range = unpredictable tape
  cordPopMax: 1.65,
  cordSideMax: 0.62, // seeded sideways deflection (m/s)
  bodyRebound: 0.055, // fraction of speed sent back by the net body (soft net: swallows the ball, little rebound)
  bodyDamp: 0.14, // vertical and sideways speed kept after the net body
} as const;

// Look of the hand-built net (src/render/netMesh.ts, milestone 27/12 notte): knotted square mesh like the reference photos.
export const NET_LOOK = {
  cell: 0.057, // square mesh opening (m): the 5.5 cm tape is about one cell high, as in the photo
  cordR: 0.0029, // cord radius (m): round black twisted cord, ~6 mm thick
  knotR: 0.0052, // knot at every crossing: bead radius in the net plane (m)
  knotX: 0.0042, // knot half depth across the net (m)
  hSeg: 46, // segments along a horizontal cord (shape of the pocket when the net bends)
  tapeHX: 0.012, // half thickness of the white top tape (m)
  tapeTile: 0.42, // metres of tape covered by one texture repeat (weave + two stitch rows)
  postR: 0.054, // round wooden post radius (m)
  postTop: 1.2, // top of the wooden post (m): a little above the tape at the posts (1.125 m)
  footW: 0.28, // steel foot plate width (m)
} as const;

export const SERVE = {
  hitHeight: 2.3, // contact height of the serve (m)
  z: 1.6, // server's lateral offset from the centre line (m)
  receiveZ: 1.3, // receiver's starting lateral offset (m)
  sweet: 0.85, // ideal swing time after the serve is ready (s)
  window: 0.6, // timing score falls to zero this far from sweet (s)
  speedMin: 17, // m/s at quality 0 (the solver needs a lofted arc from the 2.3 m contact)
  speedMax: 23.5, // m/s at quality 1
  topspin: 70, // rad/s
  sidespin: 25,
  targetXMin: 2.6, // aim inside the service box (box ends at 6.4 m)
  targetXMax: 5.6,
  aimZ: 1.9, // aim centre inside the correct half box
  aimZSpread: 0.9,
  errorX: 1.7, // metres of depth error at quality 0
  errorZ: 1.35,
  secondSafety: 0.35, // fraction of error removed on a second serve
  // M5 — serve refactor: waiting bounce, toss, precision meter, serve types, placement in the diagonal service box.
  toss: {
    releaseDelay: 0.6, // s: toss arm lift in the serve clip (clip -1.30 .. -0.74), ball in the left hand up to releaseY
    flight: 0.62, // s from the release to the sweet contact height (hitHeight), ball falling
    window: 0.16, // s: distance from the sweet press time where the precision falls to 0 (bar half-width)
    bounceApex: 0.93, // m: top of the ball bounce in the left hand while waiting to toss (palm height)
    releaseY: 1.85, // m: hand height when the ball leaves it (left wrist peak of the serve clip)
    handFront: 0.36, // m: bounce and toss happen this far in front of the server (where the left hand holds the ball)
    handSide: 0.16, // m: ... and this far to his right: the serve clip lifts the left arm in front, slightly across the body
    contactFront: 0.3, // m: at the sweet contact the ball is this far in front (same as the old fixed serve contact)
    clipStart: -1.3, // serve clip time (s before impact) when the toss starts
    clipEnd: -0.16, // serve clip time reached at the sweet contact (the swing clip then starts at -0.13)
    perfectAt: 0.8, // precision q bands: perfect >= 0.8, good >= 0.5, weak >= 0.25, else bad
    goodAt: 0.5,
    weakAt: 0.25,
  },
  // Serve types: J slice, K flat, Space kick. Speed range m/s at precision 0..1; spinZ = topspin rad/s (around z),
  // spinY = side spin rad/s that bends the ball toward the served box (sign set in matchShots).
  types: {
    flat: { speedMin: 19.5, speedMax: 25.5, spinZ: 35, spinY: 12 },
    slice: { speedMin: 18, speedMax: 24, spinZ: 25, spinY: 150 },
    kick: { speedMin: 16, speedMax: 21.5, spinZ: 170, spinY: 45 },
  },
  // Where the arrow aim cursor puts the serve inside the diagonal service box (metres from the net and from the centre).
  box: { depth: 4.1, depthRange: 1.6, side: 2.05, sideRange: 1.6, minDepth: 0.9, maxDepth: 5.9, minSide: 0.35, maxSide: 3.75 },
  baseErrorX: 0.1, // m: landing scatter even at perfect precision (on top of (1 - q) * errorX)
  baseErrorZ: 0.08,
} as const;

// M6 — Real mode (?modalita=reale; docs/MOVIMENTO-REALE.md §5.3): pro-level reference speeds and spin. Arcade stays
// the default. Serve speeds in m/s, spin in rad/s: side spin toward the served box (sign set in matchShots), topspin.
export const REAL = {
  // 187 km/h flat ≈ 1200 rpm side; 167 km/h slice ≈ 2200 rpm; 146 km/h kick ≈ 3200 rpm top.
  serve: {
    flat: { speed: 51.9, spinY: 126, spinZ: 20 },
    slice: { speed: 46.4, spinY: 215, spinZ: 60 },
    kick: { speed: 40.6, spinY: 60, spinZ: 335 },
  },
  // M6 fix: a Real serve must pass clean above the net tape, and at 187 km/h that is only possible deep. The Real
  // target box sits near the service line (same sides as SERVE.box). serveClear is the minimum air between the ball
  // surface and the tape at the crossing: the serve solver never launches an arc below it (so no cord, no let).
  box: { depth: 5.95, depthRange: 0.35, side: 2.05, sideRange: 1.6, minDepth: 5.3, maxDepth: 6.3, minSide: 0.35, maxSide: 3.75 },
  serveClear: 0.015, // m: minimum air (ball surface to tape) at the net crossing
  secondServeSpeed: 0.95, // fraction of the first-serve speed on a second serve
  rallyTopspin: 283, // rad/s (≈ 2700 rpm) on topspin and kick drives
  rallyFlat: 60,
} as const;

export const MATCH = {
  pointPause: 1.7, // seconds the ball is dead between points
  faultPause: 1.3,
  gamePause: 2.2,
  setPause: 2.8,
  overPause: 6, // restart a new match after this
} as const;

export const AI = {
  defaultDifficulty: 'normal',
  serveSigma: 0.13, // serve quality noise
  presets: {
    easy: { speed: 3.8, accel: 7.5, reactionMs: 420, timingSigma: 0.055, aimErrorScale: 1.15, risk: 0.15, serveSkill: 0.55, serveDelay: 1.6 },
    normal: { speed: 5.0, accel: 11, reactionMs: 300, timingSigma: 0.034, aimErrorScale: 0.85, risk: 0.3, serveSkill: 0.72, serveDelay: 1.3 },
    hard: { speed: 6.2, accel: 15, reactionMs: 200, timingSigma: 0.022, aimErrorScale: 0.6, risk: 0.45, serveSkill: 0.86, serveDelay: 1.1 },
  },
  plan: {
    depthDeep: 10.4,
    depthMid: 8.4,
    depthShort: 6.0,
    depthSpread: 0.8,
    crossZ: 2.9,
    lineZ: 3.0,
    middleZ: 0.7,
    zSpread: 0.7,
    riskZ: 3.9, // aiming close to the singles sideline
    riskDepth: 11.1, // aiming close to the baseline
  },
  // Net play (F6): the AI attacks the net on short balls and, when the human is at the net, passes or lobs.
  net: {
    shortBounceX: 7.4, // a ball bouncing nearer the net than this on the AI side invites the AI to approach (m)
    standX: 2.2, // where the AI stands when it plays at the net (m from the net)
    minX: 1.0, // closest the AI can get to the net (m)
    humanNetX: -4.0, // the human counts as "at the net" when closer than this (m)
    lobChance: 0.4, // chance the AI answers the net player with a lob instead of a passing shot
    passDepthMin: 7.2, // passing shot landing depth on the human side (m from the net)
    passDepthMax: 10.2,
    passZMin: 2.4, // passing shot lands at least this far from the centre line, on the open side (m)
    passZMax: 3.9,
    lobDepthMin: 10.2, // lob landing depth on the human side (m from the net)
    lobDepthMax: 11.2,
    lobZMin: 0.6,
    lobZMax: 2.4,
  },
} as const;

export const NET = {
  roomPrefix: 'tp', // PeerJS room ids start with this; the phone finds the room in the QR link
  maxPhones: 2, // one phone = one player slot
  clockPingMs: 2000, // ping/pong period for clock sync
  rewindMs: 150, // phone swings are judged at their peak, at most this far back
  rewindSteps: 96, // history ring at 240 Hz = 400 ms (covers the G3 gesture memory rewind)
  stateMs: 1500, // heartbeat with the game state to the phone
  phoneSilentMs: 7000, // a connected phone that sends nothing for this long counts as lost (it pings every clockPingMs)
  phoneCheckMs: 500, // how often silent phones are checked
} as const;

export const SWING = {
  bufferMs: 500, // detector ring buffer
  startDegPerSec: 160, // rotation speed that starts a swing
  endDegPerSec: 55, // rotation speed that ends it
  minPeak: 220, // slower gestures are not swings
  maxSwingMs: 450,
  staleMs: 90, // no samples for this long: the device stopped moving, close the swing
  cooldownMs: 250,
  powerRefDegPerSec: 700, // default before calibration; replaced by the user's practice swings
  calibrationSwings: 3,
  calibrationScale: 0.9,
  // shot type thresholds
  topspinElevation: 0.22,
  sliceElevation: -0.22,
  topspinPower: 0.3,
  lobElevation: 0.15,
  lobPower: 0.45,
  dropMaxMs: 150,
  dropPowerBelow: 0.7,
  gravityFallback: 9.81, // used when there are too few calm samples before the swing
  // F7 direction calibration (three swings: left, centre, right). Raw direction is -1..1; the left and right swings
  // set the two ends. If they differ by less than 2 * directionMinHalf the calibration is ignored (no correction).
  directionMinHalf: 0.12,
  directionDead: 0.15, // normalized directions nearer than this to the centre count as no correction
  // swipe fallback (screen pixels and milliseconds)
  swipeMinPx: 24,
  swipeMinMs: 20,
  swipeSpeedMax: 1.6,
  swipeRateForDisplay: 700,
  // G3 phone gesture memory: a swing made up to 400 ms before the ideal contact (or 120 ms after) is hooked to it;
  // the memory rewind may reach 300 ms back into the history ring (more than NET.rewindMs, which stays for old swings).
  memoryEarlyMs: 400,
  memoryLateMs: 120,
  memoryRewindMs: 300,
} as const;

// F8 — stamina (0–100 per player). Drains with running, sprinting, full-power shots, lunges, slides and long rallies;
// recovers between points (+15), at changeovers (+35) and fully at each set. Effects start below `effectsFrom`.
export const STAMINA = {
  max: 100,
  effectsFrom: 60, // effects start below this value
  speedLoss: 0.2, // up to -20% movement speed at 0
  accelLoss: 0.2, // up to -20% acceleration (slower start) at 0
  errorGain: 0.6, // up to +60% aim error at 0
  powerLoss: 0.12, // up to -12% maximum shot power at 0
  tiredAt: 30, // below this the player bends over and breathes between points
  sprintSpeed: 5.0, // m/s above which running counts as a sprint (costs double per metre)
  drain: {
    perMetre: 0.7, // stamina lost per metre run
    fullPowerFrom: 0.9, // swing power at or above this is a full-power shot
    fullPower: 1.5, // stamina lost for a full-power shot
    lungeQ: 0.45, // lateral contact quality below this is a lunge
    lunge: 1.5, // stamina lost for a lunge
    lateRallyFrom: 8, // hits in the rally before long rallies start costing
    lateRallyHit: 0.6, // stamina lost for every hit after that
    slide: 1.2, // stamina lost for a slide (F9 movement will use it)
  },
  surface: { clay: 1.25, hard: 1, indoor: 1, grass: 0.8 }, // drain multiplier: clay hurts more, grass less
  recover: { point: 15, changeover: 35, set: 100 }, // between points, at changeovers, full at each set
} as const;

// F9 — legs and surfaces (sim/footwork.ts, autoMove.ts; poses.ts and effects.ts for looks).
// Each surface changes how the legs start, brake and turn, and how the player slides toward a difficult ball.
// Accelerations multiply PLAYER.auto.accel; slides happen only toward a far ball and above 4 m/s.
export const FOOTWORK = {
  slideMinSpeed: 4.0, // m/s: a slide starts only above this speed (MD)
  farBall: 1.4, // m: ball line farther than this from the player = far ball (clay)
  slipSpeed: 4.5, // m/s: grass loses footing only on hard cuts above this lateral speed
  slipEvery: 6, // grass: one hard cut in this many loses footing (deterministic, rare)
  slipTime: 0.18, // s off balance after a slip
  slipGrip: 0.12, // share of acceleration kept while off balance
  // slideLead: the slide may start when the spot is at most slideMax + slideLead away. With the M1 brake
  // (8 m/s^2 on hard) and the hitZone at hitSpeed, the speed drops below 4 m/s about 1.2 m before the spot,
  // so hard/indoor need a longer lead than the F9 0.3.
  surface: {
    // clay: slow start, long brake (0.6 x PLAYER.auto.brake = 4.8 m/s^2), slides 0.5–1.5 m toward a far ball.
    clay: { accel: 0.72, brake: 0.6, turn: 0.85, slideMin: 0.5, slideMax: 1.5, slideLead: 0.3, stretchFar: 0 },
    // grass: small steps and low stance (render), slow direction changes, no slide, rare slips.
    grass: { accel: 0.62, brake: 0.75, turn: 0.5, slideMin: 0, slideMax: 0, slideLead: 0.3, stretchFar: 0 },
    // hard / indoor: quick restart, sharp stop (8 m/s^2), short slide only when stretching for a far ball.
    hard: { accel: 1, brake: 1, turn: 1.25, slideMin: 0.2, slideMax: 0.5, slideLead: 0.8, stretchFar: 2.0 },
    indoor: { accel: 1, brake: 1, turn: 1.25, slideMin: 0.2, slideMax: 0.5, slideLead: 0.8, stretchFar: 2.0 },
  },
} as const;

/** M2: grip of each surface for the feet on screen (src/render/stride.ts). A planted foot stays put until the body
 *  accelerates harder than `grip` (m/s^2); above that it drags along at `drag` (m/s of slip per m/s^2 of excess).
 *  Clay is loose and drags the most, grass yields a little, hard and indoor hold. `dust` (0..1) is the strength of
 *  the dust raised at the feet while they slip (clay: a clear puff of grains). */
export const FOOT_SLIP = {
  clay: { grip: 6, drag: 0.13, dust: 1 },
  grass: { grip: 10, drag: 0.02, dust: 0.5 },
  hard: { grip: 14, drag: 0.005, dust: 0.3 },
  indoor: { grip: 15, drag: 0.004, dust: 0.2 },
} as const;

export const RENDER = {
  pixelRatioCap: 1.5,
  ballRealRadius: 0.0335, // ITF type 2 ball: 6.54-6.86 cm diameter; always used (27/12: the giant 12 cm ball was removed)
  cameraFov: 36,
  cameraPos: { x: -24, y: 7.5, z: 0 },
  cameraLook: { x: -4, y: 0, z: 0 },
  // Other live views (render/cameras.ts). 'media' is cameraPos/cameraLook/cameraFov above, the old far camera.
  views: {
    // 'lontana': far telephoto, high behind the baseline (Monte Carlo-like): whole venue in view, small players.
    // y = 17 / look y = 1.0 clear the top of the near stand (back wall + crowd) along the bottom edge of the frame.
    // Follow (28/12): both far views slide and aim with the player (fractions of his move from PLAYER.x / z = 0):
    // posX / posZ move the camera, lookX / lookZ move the aim point; lookY lowers the aim only when he backs up
    // behind his starting spot. xMin / xMax keep the camera inside the venue (in front of the near wall / behind
    // the tarpaulins). The player stays in frame everywhere he can go (tests/cameras.test.ts).
    lontana: {
      pos: { x: -45, y: 17, z: 0 }, look: { x: -4, y: 1.0, z: 0 }, fov: 16.5,
      follow: { posX: 0.16, posZ: 0.28, lookX: 0.75, lookZ: 0.55, lookY: 0.18, xMin: -46.5, xMax: -12.5 },
    },
    media: { follow: { posX: 0.5, posZ: 0.35, lookX: 0.9, lookZ: 0.6, lookY: 0.42, xMin: -26, xMax: -20.5 } },
    // Soft follow of 'lontana' / 'media' (render/cameras.ts ViewCamera): critically damped spring with time constant tau
    // (gain 2 = same pace as the old exponential ease, but zero speed at start and on arrival); a player jump bigger
    // than jump metres between two frames (new point, end of replay) is a hard cut, not a swoop.
    follow: { tau: 0.35, gain: 2, jump: 3 },
    // 'vicina': court level right behind the player (Madrid-like); follows his depth and sideways position.
    vicina: { behind: 3.3, height: 2.05, sideZ: 0.35, followZ: 0.9, lookAhead: 7.5, lookY: 1.0, lookSideZ: 0.9, fov: 46 },
  },
  // Tappa 3 — TV camera model (render/cameras.ts TvCamera, render/director.ts), shots of a real tennis broadcast:
  // alta = main camera, high and fixed behind the near baseline on the centre line: it only pans a little and zooms
  // with the lens (fov = lens with the ball far, zoom = +degrees with the ball at the near baseline); bassa = low side camera 1.00 m high beside the net (in front
  // of the tarpaulin, clear of the umpire chair) waiting with the server; spalla = low shoulder camera behind the near
  // player, head to feet, him about a third of the frame. damp = smoothing times in seconds (pos 0 = never moves).
  tv: {
    alta: { x: -30, y: 8, z: 0, fov: 22.5, zoom: 1.5, lookX: -1.5, lookY: 0.4, panX: 0.18, panZ: 0.15, damp: { pos: 0, look: 0.45, fov: 0.6 } },
    bassa: { x: 0.9, y: 1.0, z: -8.3, fov: 24, lookY: 1.35, damp: { pos: 0, look: 0.3, fov: 0.3 } },
    spalla: { behind: 6.2, height: 1.9, sideZ: 0.3, fov: 46, lookAhead: 8.5, lookY: 0.95, lookSideZ: 0.9, damp: { pos: 0.08, look: 0.22, fov: 0.3 } },
    shake: { deg: 0.08, decay: 2.5 }, // light impact shake: at most deg degrees, gone in 0.4 s
    // F5 shot feedback: camera jolt by shot quality (ViewCamera and TV), max degrees at strength 1 and decay per second.
    shotShake: { deg: 0.3, decay: 4.5 },
    minHold: 0.8, // s: the pre-serve cut waits at least this long after the previous cut
    spring: 2, // bassa pan: critically damped spring, omega = spring / damp (soft start and stop, no overshoot); 0 = plain ease
  },
} as const;

// Graphics quality tiers (render/quality.ts; the render chain of each tier is in render/post.ts). Chosen
// automatically from the first seconds of frame time (auto never picks ultra), or forced with
// ?qualita=bassa|media|alta|ultra / the "Qualità" button / key Q.
// resHeight: render height cap; shadowMap: shadow map size in px (0 = no shadow map: low keeps contact shadows);
// crowd/realCrowd: card spectators and scanned 3D people in the front rows (no code-built people since Tappa 4); tufts: grass tufts; clayMarks:
// persistent bounce and slide marks on clay, on every tier (one small instanced mesh, only on clay; phones play on media/bassa); ao: N8AO ambient occlusion ('off' | low | medium | high, half resolution on
// low/medium, full on high); taa: temporal antialiasing + light camera motion blur; bloom: light bloom.
// Chain: bassa = plain renderer; media = N8AO(low, half res) + OutputPass; alta = N8AO(medium, half res) + TAA +
// bloom + OutputPass; ultra = N8AO(high, full res) + TAA + bloom + OutputPass.
// Pagina "solo movimento" (movimento.html, src/movimento.ts): pallone automatico che lancia palline casuali all'infinito
// nel campo del giocatore. Distanze in metri, velocità in m/s, spin in rad/s, tempi in secondi.
export const MACHINE = {
  surface: 'hard' as const,
  x: 12.0, // where the machine stands on the far side (m)
  y: 1.2, // nozzle height (m)
  zSpread: 2.2, // the nozzle slides along z in [-zSpread, zSpread]
  targetXMin: -11.5, // first bounce on the player's side: target box (m)
  targetXMax: -2.2,
  targetZ: 3.9, // target half width (m)
  speedMin: 11.5, // throw speed range (m/s)
  speedMax: 17.0,
  spinMin: 10, // topspin range of the throw (rad/s)
  spinMax: 30,
  sideSpin: 6, // random side spin (rad/s)
  pause: 0.9, // seconds between balls (s)
  returnSpeedMin: 13, // the player's return when the racket meets the ball (m/s)
  returnSpeedMax: 19,
  returnXMin: 4.5, // return target on the far court (m)
  returnXMax: 10.5,
  returnZ: 3.2,
  returnSpinMin: 20, // topspin of the return (rad/s)
  returnSpinMax: 45,
  maxFlight: 5, // a ball in the air longer than this is dropped (s)
} as const;

export const QUALITY = {
  // grade: broadcast colour grade (postGrade.ts GradePass, one cheap full-screen pass); dof: light depth of field
  // on the far background (postGrade.ts DofPass, needs the scene depth of N8AO, so only on the AO tiers).
  bassa: { resHeight: 720, shadowMap: 0, crowd: 'cards', crowdCount: 4200, realCrowd: 0, tufts: false, clayMarks: true, ao: 'off', taa: false, bloom: false, grade: false, dof: false },
  media: { resHeight: 1080, shadowMap: 1024, crowd: 'real', crowdCount: 7000, realCrowd: 12, tufts: true, clayMarks: true, ao: 'low', taa: false, bloom: false, grade: true, dof: false },
  alta: { resHeight: 1440, shadowMap: 2048, crowd: 'real', crowdCount: 8200, realCrowd: 20, tufts: true, clayMarks: true, ao: 'medium', taa: true, bloom: true, grade: true, dof: true },
  ultra: { resHeight: 2160, shadowMap: 4096, crowd: 'real', crowdCount: 9600, realCrowd: 29, tufts: true, clayMarks: true, ao: 'high', taa: true, bloom: true, grade: true, dof: true },
} as const;

// Clay court wear (nature.ts clayPatches, main.ts pointsPlayed): at the first point of a set the swept court is
// freshly dragged (no big patches, slightly brighter, mat lanes); every point played adds 1/pointsFull of the worn
// look, which is the full look the court had before, once pointsFull points are played. Like real clay, the court is
// re-dragged in every new set: the wear goes back to 0 and the old bounce marks are cleared (main.ts, set event).
// A new match starts freshly dragged again. Grass wears much more slowly: see GRASS_WEAR below.
export const CLAY_WEAR = { pointsFull: 24 } as const;

// Grass court wear (nature.ts grassWear, main.ts pointsPlayed): the lawn starts lush and full (rich green, mowing
// stripes, full tufts); every point adds 1/pointsFull of wear, concentrated at the baseline ends where the players
// slide and serve. Much slower than clay (40 points instead of 24), and it never goes back during a match: grass does
// not regrow, so a new set does NOT reset it — only a new match starts from a fresh lawn.
export const GRASS_WEAR = { pointsFull: 40 } as const;
