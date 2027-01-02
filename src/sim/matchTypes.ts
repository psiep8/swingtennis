// Types of the match state, its inputs and its events. Pure TS, no DOM.
import type { Ball, SurfaceName } from './ball.ts';
import type { BallWindSpec } from './wind.ts';
import type { Rng } from './rng.ts';
import type { Match, Player } from './scoring.ts';
import type { AiState, Difficulty } from './ai.ts';
import type { AutoMoveState } from './autoMove.ts';
import type { StrokeName } from './stroke.ts';
import type { ServePending, ServeStage, ServeType } from './serve.ts';
import type { IntentState } from './intent.ts';
import type { SwingType } from '../net/protocol.ts';
import type { ShotKind } from '../config.ts';

export type HitShot = ShotKind | 'serve';

export type MatchPhase = 'serve' | 'serveFlight' | 'rally' | 'dead' | 'over';
/** GIO-1: movement help for player 0: full autopilot (lateral + depth), lateral-only assist, or manual. */
export type MoveHelp = 'full' | 'partial' | 'manual';
export type HitLabel = 'perfect' | 'good' | 'weak';
export type PointReason = 'ace' | 'winner' | 'out' | 'net' | 'doubleFault';
export type HitTiming = 'early' | 'late'; // F4: human swing far from the sweet moment (Presto / Tardi)
/** GIO-6: feel of a contact read by the animation: judged timing, balance at the hit and lateral motion. */
export type ContactFeel = {
  timing: number; // signed timing error of the contact: -1 earliest .. 0 sweet .. +1 latest
  balance: number; // 0..1 balance factor at contact (1 = still, 0.4 = full-speed run)
  lateral: number; // -1..1 lateral speed toward the striker's right
};
export type CallKind = 'fault' | 'let' | 'out' | 'net' | 'doubleFault' | 'ace';

/** Last contact of the ball with the net (for the net, tape and post animation). id grows on every contact. */
export type NetPing = { id: number; kind: 'net' | 'cord' | 'post'; z: number; y: number; side: -1 | 1; speed: number };

export type MatchEvent =
  | { type: 'hit'; by: Player; quality: number; label: HitLabel; speedKmh: number; serve: boolean; shot: HitShot; timing?: HitTiming }
  | { type: 'call'; kind: CallKind }
  | { type: 'point'; winner: Player; reason: PointReason }
  | { type: 'game'; winner: Player }
  | { type: 'set'; winner: Player }
  | { type: 'match'; winner: Player };

/** Input of player 1 (far side) when a second phone plays that side. */
export type P2Input = {
  swing: boolean;
  swingLead?: number;
  shot?: SwingType;
  /** F7: power 0..1 and aim from the second phone, latched when its swing starts. */
  power?: number;
  aimX?: number;
  aimY?: number;
  /** F7: phone swing: timing aims the shot (early = left, late = right); aimX is only the gesture direction offset. */
  timingAim?: boolean;
  /** G3: real phone gesture error vs the ideal contact time (s, negative = early): judged like a release (releaseDev). */
  swingErr?: number;
};

export type MatchInput = {
  move: number; // G3: player 0 sideways -1..1 (+1 = to his right, +z); joystick is continuous, keys are -1/0/1
  moveX?: number; // G3: player 0 along the court -1..1 (+1 = forward toward the net, -1 = back)
  /** G7: joystick left stick, analog: always moves the player (even inside the hook). */
  padMove?: number;
  padMoveX?: number;
  /** G7: joystick right stick, analog: always steers the aim cursor (even outside the hook). */
  aimPadX?: number;
  aimPadY?: number;
  /** Phone / direct input for player 0: true = phone player, false = keyboard / pad player. Default true. Also keeps the old movement default: true = full help, false = manual. */
  auto?: boolean;
  /** GIO-1: movement help for player 0. Overrides the default from `auto` (true → full, false → manual). */
  moveHelp?: MoveHelp;
  swing: boolean;
  swingLead?: number;
  shot?: SwingType;
  /** F4: shot key held down this step (charge and aim); `shot` is the held shot type. */
  hold?: boolean;
  /** F4: how long the released shot key was held, in ms (also catches taps shorter than one sim step). */
  holdMs?: number;
  /** F4: explicit shot power 0..1 (overrides the hold time; used by phones from F7 and by tests). */
  power?: number;
  /** F4: aim axis this step while holding: -1..1 left/right (+ = the striker's right). */
  aimX?: number;
  /** F4: aim axis this step while holding: -1..1 depth (-1 short, +1 deep). */
  aimY?: number;
  /** F7: absolute aim while a phone holds (overrides the arrow cursor), -1..1. */
  holdAimX?: number;
  holdAimY?: number;
  /** F4/F7: explicit aim latched by the swing starting this step (phone); default = the aim cursor. */
  swingAimX?: number;
  swingAimY?: number;
  /** F7: phone swing: the timing (dev) aims the shot on top of swingAimX; the keyboard leaves this off. */
  swingTimingAim?: boolean;
  /** G3: phone gesture error vs the ideal contact time (s): the contact uses releaseDev(swingErr) as its timing. */
  swingErr?: number;
  /** G3: joystick right trigger held: run a little faster (manual movement only). */
  sprint?: boolean;
  /** M5 serve: start the ball toss (key E / Enter, click, pad RB); the ball leaves the hand at the next bounce top. */
  toss?: boolean;
  p2?: P2Input;
};

export type MatchState = {
  t: number;
  rng: Rng;
  real: boolean; // M6: Real mode (?modalita=reale): pro speeds/spin and racket impact; false = Arcade (default)
  wind: BallWindSpec | null; // V6: wind on the ball (same field as flags and predictions); null = off/indoor
  phase: MatchPhase;
  prev: Ball; // ball state before the last step, for render interpolation
  ball: Ball;
  score: Match;
  serveNumber: 1 | 2;
  serveSide: 0 | 1;
  serveT: number; // seconds since the serve became ready
  // M5 serve refactor: bounce (ball in the left hand) -> toss (ball in the air, precision bar) -> swing.
  serveStage: ServeStage;
  serveToss: number; // -1 in the waiting bounce, else seconds since the toss started
  serveArm: boolean; // toss asked: it starts at the next top of the bounce (ball in the hand)
  serveBounce0: number; // serveT at the top of the current bounce cycle
  servePending: ServePending | null; // phone swing before the toss: toss and swing wait for the sweet moment
  serveType: ServeType; // type of the current/last serve (flat, slice, kick)
  serveQ: number; // precision 0..1 latched when the serve swing started
  isServe: boolean; // the current flight is still a serve (first bounce must be in the box)
  serveUnreturned: boolean; // the serve bounced in and the receiver has not hit it yet (ace check)
  cord: boolean; // the current flight clipped the net cord
  lastHitBy: Player | null;
  bounces: number; // bounces since the last hit (or serve)
  // Last ground bounce (physics, any surface): id grows on each bounce; position and impact strength 0.35..1.5
  // let the renderer put the dust and the marks exactly where the ball landed, whatever the frame rate.
  bounceId: number;
  bounceX: number;
  bounceZ: number;
  bounceK: number;
  ballId: number; // increments on every serve or hit
  deadT: number; // countdown while the ball is dead
  playerX: number; // depth of the human player (m): PLAYER.x behind the baseline, up to PLAYER.xMax one metre from the net
  playerZ: number;
  auto: AutoMoveState; // automatic movement of the human player (autopilot)
  swingT: number; // -1 idle, else seconds since the human swing started
  swingShot: SwingType; // shot type latched when the current swing started
  swingStroke: StrokeName; // stroke animation latched when the human swing started
  swingBack: boolean; // the human swing started with the ball already at/behind his feet: back shot (turned around)
  swingContact?: ContactFeel | null; // GIO-6: feel of the human swing at contact (null before contact)
  aiContact?: ContactFeel | null; // GIO-6: same for player 1's swing
  holding: boolean; // F4: a shot key is held (charging the power bar)
  holdT: number; // seconds the shot key has been held
  holdShot: SwingType; // shot type of the held key
  intent: IntentState; // G1: shot intent of the keyboard / pad player (preparation, armed command, hook, ideal release)
  hooked: boolean; // G1: the assist is moving the player to the ball (so the arrow keys steer the aim cursor)
  moveHelp?: MoveHelp; // GIO-1/GIO-4: help level of player 0 this step (the reticle predicts the contact feet)
  aimActive: boolean; // G7: the aim cursor can be steered this step (hook, last window before contact, right stick)
  swingPower: number; // F4: power 0..1 latched when the current swing started
  swingAimX: number; // F4: aim left/right -1..1 latched when the current swing started
  swingAimY: number; // F4: aim depth -1..1 latched when the current swing started
  swingTimingAim: boolean; // F7: the latched swing aims with its timing (phone swing)
  swingPrep: number; // G5: preparation share of the latched swing (0 = tap, 1 = full charge): early prep lowers the error
  p2Power: number; // F7: power 0..1 latched when player 1's (second phone) swing started
  p2AimX: number; // F7: aim left/right off player 1's swing
  p2AimY: number; // F7: aim depth of player 1's swing
  p2TimingAim: boolean; // F7: player 1's swing aims with its timing (second phone)
  p2SwingErr: number; // G3: real phone gesture error vs the ideal contact (s) of player 1's current swing
  p2ErrBall: number; // G3: ball flight that error belongs to (-1 = none)
  aimX: number; // F4: current aim cursor left/right (-1..1, + = the striker's right)
  aimY: number; // F4: current aim cursor depth (-1 short .. +1 deep)
  backhand: 1 | 2; // hands on the backhand animation (?rovescio=1|2)
  ai: AiState;
  aiStroke: StrokeName; // stroke animation latched when the player 1 swing started
  aiShot: SwingType; // shot type of the player 1 swing (the AI plays topspin, or a lob when the human is at the net)
  twoPlayer: boolean; // player 1 is a second human on a phone instead of the AI
  auto2: AutoMoveState; // automatic movement of player 1 in two-player mode
  difficulty: Difficulty;
  surface: SurfaceName; // court surface for the bounce physics and shot solving
  stamina: [number, number]; // F8: 0–100 for player 0 and player 1 (same for the AI)
  rallyHits: number; // F8: hits since the serve (long rallies cost stamina)
  lastSpeedKmh: number;
  netPing: NetPing; // last net contact (post, tape or mesh); id 0 = none yet
  events: MatchEvent[];
  eventSeq: number;
};
