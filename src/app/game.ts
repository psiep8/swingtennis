// Game application (COD-1): collects input (keyboard, gamepad, phone), steps the match sim with a fixed accumulator,
// then renders interpolated frames. Entry point: src/main.ts. Cameras, replay, input and overlays live in their folders.
import * as THREE from 'three';
import { DT, type SurfaceName } from '../sim/ball.ts';
import { drainMatchEvents, newMatchState, stepMatch } from '../sim/match.ts';
import { MatchRewindBuffer } from '../sim/matchRewind.ts';
import type { MatchEvent, MatchInput } from '../sim/matchTypes.ts';
import { serveAimPoint } from '../sim/serve.ts';
import { CHECK_RALLY, createCheckRally } from '../sim/checkRally.ts';
import { AI_X, type Difficulty } from '../sim/ai.ts';
import { createStage, type Stage } from '../render/scene.ts';
import { createPost } from '../render/post.ts';
import { createQualityControl } from '../render/quality.ts';
import { createCourt, dressCourt } from '../render/court.ts';
import { createBallView } from '../render/ball.ts';
import { createContactShadows } from '../render/contactShadow.ts';
import { boardRows } from '../render/clubBoard.ts';
import { createPlayerView } from '../render/player.ts';
import { atletaCompleto, livelloAtleta } from '../render/parts.ts';
import { createDebugView } from '../render/debugView.ts';
import { PLAYER_RACKET_ID, RACKETS } from '../render/racket.ts';
import { dressAudience, type StadiumView } from '../render/stadium.ts';
import type { EventMood } from '../render/crowdReaction.ts';
import { dressNature } from '../render/nature.ts';
import { dressVenue } from '../render/stands.ts';
import { venueFor } from '../render/venues/index.ts';
import { applyVenue } from '../render/venue.ts';
import { dressSky, setSkyTime, skyFor, skySunDir, type SkyTimeChoice } from '../render/sky.ts';
import { createStarField } from '../render/stars.ts';
import { dressApron, loadPbr } from '../render/pbr.ts';
import { dressBackdrop, setBackdropMood } from '../render/backdrop.ts';
import { setTreeDetail } from '../render/treeQuality.ts';
import { dressCourtside } from '../render/courtside.ts';
import { dressFloorDetail } from '../render/floorDetail.ts';
import { chairFor } from '../render/courtsideKit.ts';
import { createEffects } from '../render/effects.ts';
import { createShotCues } from '../render/shotCues.ts';
import { createFeltFx } from '../render/felt.ts';
import { applyReplayCamera, REPLAY_SHOTS, REPLAY_LABEL, type ReplayShot } from '../render/cameras.ts';
import type { Mood } from '../render/anim.ts';
import { LiveCamera } from '../camera/liveCamera.ts';
import { ProvinoCamera } from '../camera/provino.ts';
import { createShotNote, createWindArrow, type HitFx } from '../ui/ingame.ts';
import { installKeyRouter, routePadEvents, type RouterDeps } from '../input/router.ts';
import {
  newHistory, recordStep as recordHistoryStep, recordViewSnap as pushViewSnap, applyRecordedLegs as playRecordedLegs,
  addLiveHit, REC_N, REC_WINDOW, REC_TAIL, REPLAY_SPEED, REPLAY_SPEED_NET,
  type Rec, type ViewEntry, type ViewSnap,
} from '../replay/replay.ts';
import { loadPlayChoices, loadUiSettings, saveUiSettings, storePlayChoices } from './settings.ts';
import { createGameAudio } from '../audio/game-audio.ts';
import { createKeyboard } from '../input/keyboard.ts';
import { createGamepad } from '../input/gamepad.ts';
import { createHud, feedbackForMatchEvent, scoreboardNames, scoreTexts, shotFeedbackFor, tvUiHidden, type FeedbackTone } from '../ui/hud.ts';
import { createPairing } from '../ui/pairing.ts';
import { createMenuView } from '../ui/menuView.ts';
import { createMenuBackdrop } from '../ui/backdrop.ts';
import { createBoot } from '../ui/components/boot.ts';
import { createCharacterScreen } from '../ui/screens/character.ts';
import { hasSavedCharacter, loadCharacter, saveCharacter, RACKET_COLORS, modelOf } from '../character/character.ts';
import { choicesFromQuery, isLivePlayPreview, menuUrl, type MenuChoices, type MenuCommand, type MenuSettings, type TimeOfDayChoice } from '../ui/menu.ts';
import { createLink, type LinkSwing } from '../net/link.ts';
import { nowMs } from '../net/clock.ts';
import type { SwingType } from '../net/protocol.ts';
import { missingPhones, needAtStart, notePhonePresent, skipSlot0, type PhoneNeed } from '../net/presence.ts';
import { CLAY_WEAR, CLOUDS, FOOT_SLIP, GRASS_WEAR, INDICATORS, MATCH, NET, PACE, PLAYER, QUALITY, RENDER, SHOT, STAMINA, SWING } from '../config.ts';
import { aimCue, powerCue, timingCue } from '../sim/indicators.ts';
import { phoneGesture } from '../sim/phoneSwing.ts';
import { windAt, windBallModeFromParam, windBallScale, windDayFromParam, windSeedFromParam, type WindDay } from '../sim/wind.ts';
import { updateWind } from '../render/windUniforms.ts';
import { weatherFor, weatherModeFromParam, type WeatherDay, type WeatherMode, type WeatherState } from '../sim/weather.ts';
import { baseCloudNoise, sunCoverSmoothed } from '../sim/cloudField.ts';
import { createWeatherView } from '../render/cloudDome.ts';
import { applyWeatherLight } from '../render/weatherLight.ts';
import { createCloudShadows } from '../render/cloudShadow.ts';
import { forecastFor } from '../sim/forecast.ts';

// UI-7: names on the shot card (game shot types, no brand names).
const SHOT_NAMES: Record<string, string> = {
  flat: 'Piatto', topspin: 'Topspin', slice: 'Slice', lob: 'Lob', drop: 'Smorzata', volley: 'Volée', smash: 'Smash', serve: 'Servizio',
};

export async function startGame(): Promise<void> {
const canvas = document.querySelector<HTMLCanvasElement>('#game');
if (!canvas) throw new Error('Canvas #game not found');
const boot = createBoot();
boot.progress(0.06, 'Accendo la grafica…');

// three.js needs WebGL2: if the browser cannot create it, say so plainly instead of leaving a black page.
let stage: Stage;
try {
  stage = createStage(canvas);
  boot.progress(0.16, 'Preparo il campo…');
} catch (err) {
  boot.ready();
  const m = document.querySelector<HTMLDivElement>('#message');
  if (m) {
    m.textContent = 'Questo browser non riesce ad avviare la grafica 3D (WebGL2). Aggiorna Chrome, Edge o Firefox, oppure attiva l’accelerazione hardware nelle impostazioni del browser.';
    m.dataset.tone = 'bad';
    // The popup style is one big short line (score calls): wrap this longer note instead.
    m.style.cssText = 'white-space:normal;width:max-content;max-width:min(760px,90vw);font-size:clamp(18px,2.4vw,30px);line-height:1.35;text-align:center;padding:18px 26px;border-radius:14px;background:rgba(10,14,24,0.82);';
    m.classList.add('show');
  }
  throw err;
}
const post = createPost(stage);
const base = import.meta.env.BASE_URL;
const query = new URLSearchParams(location.search);
// Start choices from the address: ?giocatori=2, ?difficolta=easy|normal|hard, ?modalita=reale, ?superficie=terra|erba|indoor|outdoor,
// ?qualita=bassa|media|alta|ultra (quality "auto" = picked from the first seconds of frame time; ultra only by hand). The TV menu can change them.
// UI-2: saved Gioca choices fill what the address does not pin (URL parameters win).
const startChoices = choicesFromQuery(location.search, loadPlayChoices());
// M7 «scambio di collaudo» (?collaudo=1 for «scambio», ?collaudo=passante; dev): the fixed scripted point plays
// itself, Arcade, difficulty normal.
const collaudoKind = query.get('collaudo') === 'passante' ? 'passante' : query.get('collaudo') === '1' ? 'scambio' : null;
const collaudo = collaudoKind ? createCheckRally(collaudoKind) : null;
if (collaudo) {
  startChoices.players = 1;
  startChoices.difficulty = CHECK_RALLY.difficulty;
  startChoices.real = CHECK_RALLY.real;
}
const forcedQuality = startChoices.quality === 'auto' ? null : startChoices.quality;
// G8 (solo sviluppo): ?provino=fermo mette la camera da provino attorno al giocatore e toglie menu e pausa telefono
// (tools/foto.mjs: provini da fermo, o in azione con ?collaudo=1).
const provinoFermo = import.meta.env.DEV && query.get('provino') === 'fermo';
// V0: wind day from ?vento=calmo|brezza|forte (default brezza) and seed from ?seedmeteo=123. Without ?seedmeteo the
// seed changes at every new match (Math.random is fine here, outside src/sim). Indoor hall: always still.
const windDay: WindDay = windDayFromParam(query.get('vento')) ?? 'brezza';
// V3: ?meteo=sereno|nuvoloso|variabile (default variabile). Same seed as the wind (?seedmeteo=123 fixes both);
// without ?seedmeteo the seed changes at every new match, so two matches in a row get different weather.
const weatherMode: WeatherMode = weatherModeFromParam(query.get('meteo')) ?? 'variabile';
const fixedWindSeed = windSeedFromParam(query.get('seedmeteo'));
// Internal forecast seed (?previsione=): carries the seed shown in Gioca → Giornata across the soft reload when
// the venue changes. It is NOT a fixed seed: the next match gets a new one unless ?seedmeteo= pins it.
const previewSeed = windSeedFromParam(query.get('previsione'));
const newWindSeed = (): number => ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0) || 1;
let windSeed = fixedWindSeed ?? previewSeed ?? newWindSeed();
// V0: wind time counts from startup, not from the epoch: epoch seconds (~1.8e9) have a float32 step of ~128 s, so the
// shader uniform would not advance between frames and the wind would freeze.
let windStartWall = nowMs();
let overSeedPending = false; // after a match: the first Gioca screen prepares a new forecast seed
let livePreview = false; // menu is showing the live 3D preview (Giornata / Partita)
let reloadingPreview = false;
let skySeq = 0;
const ballRadius = RENDER.ballRealRadius; // the real 6.7 cm ball (27/12: the giant 12 cm "readable" ball was removed from the menu)
const surface: SurfaceName = startChoices.surface;
setSkyTime(startChoices.timeOfDay); // UI-2/AMB-1: sky, sun and light of the chosen time of day
let liveSkyTime: SkyTimeChoice = startChoices.timeOfDay; // sky currently applied to the live scene
let nightMood = skyFor(surface).mood === 'night';
const courtView = createCourt(surface);
const court = courtView.group;
const netView = courtView.net; // net, tape and posts: they bend when the ball hits them
stage.scene.add(court);
applyVenue(stage, court, surface);
// V3: cloud dome over the clean HDRI (hidden indoor) and the values shown by the dev probe.
const initialTier = forcedQuality ?? 'media';
const weatherView = createWeatherView(stage, surface, initialTier);
const starView = createStarField(stage); // AMB-1: stars on every night sky
const cloudBase = baseCloudNoise();
const cloudShadows = createCloudShadows(surface, initialTier); // V4: cloud shadows on lit materials
// V3/V4: photo sun of the venue, constant per match (null on hard/indoor: floodlights and hall have no sun).
const sunTuple = skySunDir(skyFor(surface));
let weatherSun = sunTuple ? { x: sunTuple[0], y: sunTuple[1], z: sunTuple[2] } : null;
const weatherState = {
  time: 0, seed: windSeed, mode: weatherMode, copertura: 0, velocitaNubi: 0, direzioneNubi: 0,
  giornata: 'serena' as WeatherDay, stato: 'sereno' as WeatherState, sunCover: 0,
  keyMul: 1, envMul: 1, exposureMul: 1, shadowRadius: 2,
  tier: initialTier, layers: CLOUDS.tiers[initialTier].layers,
};
const fx = createEffects(stage.scene, surface);
// G2: in-field indicators (time ring, power arc, error reticle, impact flash) and the small note near the player.
const shotCues = createShotCues(stage.scene);
let lastHitFx: HitFx | null = null;
const shotNote = createShotNote();
/** G2/UI-7: bottom-left shot card (shot name, quality and km/h), for noteTime s. */
function updateShotNote(fxHit: HitFx | null): void {
  shotNote.update(fxHit);
}
const felt = createFeltFx(stage.scene); // felt fibres at the racket contact, shown in the slow-motion replays
const contactShadows = createContactShadows(stage.scene); // G6: soft contact shadow under both players
// F4: ground mark of the aimed target, shown while charging a shot on Easy and Normal (not on Hard).
const aimMark = new THREE.Mesh(
  new THREE.RingGeometry(0.24, 0.36, 40),
  new THREE.MeshBasicMaterial({ color: 0xffe66b, transparent: true, opacity: 0.92, depthWrite: false, side: THREE.DoubleSide }),
);
aimMark.rotation.x = -Math.PI / 2;
aimMark.position.y = 0.022;
aimMark.renderOrder = 3;
aimMark.visible = false;
stage.scene.add(aimMark);
const audio = createGameAudio(base, surface);
// TV settings (sound volume, camera view, indicators, replay, accessibility) survive between sessions.
let uiSettings: MenuSettings = loadUiSettings();
const windBallQuery = windBallModeFromParam(query.get('ventopalla'));
if (windBallQuery) uiSettings = { ...uiSettings, windBall: windBallQuery }; // V6: ?ventopalla=no|leggero|reale
let menuSig = '';
audio.setVolume(uiSettings.volume / 100);
document.body.dataset.indicators = uiSettings.indicators;
/** Apply settings changed in the menus (volume, view, quality, replay, accessibility) live and remember them. */
function applyMenuSettings(s: MenuSettings, choices?: MenuChoices): void {
  const sig = JSON.stringify(s) + '|' + (choices?.quality ?? '');
  if (sig === menuSig) return;
  menuSig = sig;
  uiSettings = { ...s };
  syncBallWind(); // V6: the wind on the ball setting applies at once
  audio.setVolume(s.volume / 100);
  document.body.dataset.indicators = s.indicators;
  document.body.classList.toggle('riduci-movimento', s.reducedMotion === true);
  saveUiSettings(s);
  cam.applyView(s.view);
  if (choices) {
    if (choices.quality === 'auto') quality.autoPick();
    else if (quality.auto || quality.current !== choices.quality) quality.set(choices.quality);
  }
}
// Imported rackets and ball (see assets/CREDITS.md); pick others with ?racchetta=<id>&avversaria=<id>&palla=<id>&sedia=sketchfab.
// Defaults chosen from the preview: player sf-yanez (real GLB, its frame takes the colour chosen in the creator),
// opponent sf-rhcreations, ball sf-arman (felt ball with real fur tufts, 27/12 sera).
const racketFor = (id: string | null, color: number, fallback: string): { racket: number; racketUrl: string } => {
  // A1: always a real racket GLB (no racket drawn by code); an unknown id falls back to the real default.
  const model = RACKETS.find((r) => r.id === id) ?? RACKETS.find((r) => r.id === fallback) ?? RACKETS[0]!;
  return { racket: color, racketUrl: `${base}models/rackets/${model.file}` };
};
// 27/12 sera: default ball = sf-arman (Arman.Abgaryan, CC BY 4.0) rebuilt from the source: base sphere with 1024 texture +
// the fur tufts merged and simplified to 42k triangles. ?palla=sf-artel picks the ARTEL felt ball; sf-cecile removed.
const ballModel = {
  mint67: 'ball-mint67.glb', grab3d: 'ball-grab3d.glb', '3dassets': 'ball-3dassets.glb',
  'sf-tentrox': 'ball-sf-tentrox.glb', 'sf-simple': 'ball-sf-simple.glb', 'sf-arman': 'ball-sf-arman.glb', 'sf-artel': 'ball-sf-artel.glb',
}[query.get('palla') ?? ''] ?? 'ball-sf-arman.glb';
// Umpire chair: each venue has its own (courtsideKit.ts); ?sedia=sketchfab|mint forces a model.
const chair = chairFor(surface, query.get('sedia'));
// Each surface has its own venue (stands around the court, floodlights, scoreboard), from Sketchfab CC BY 4.0 models.
// ?stadio=0 turns stands and spectators off.
const stadiumOn = query.get('stadio') !== '0';
// Real grass tufts and clay soil models for the grass and clay courts (CC BY 4.0, see assets/CREDITS.md).
const naturePromise = dressNature(court, base, surface);
// Sky and materials (MD 3.5): the HDRI photo is the visible sky and the image-based light; PBR textures dress
// the bowl (stands.ts loads the same library once) and the concrete apron round the court.
const skyPromise = dressSky(stage, base, surface);
const pbrPromise = loadPbr(base).then((lib) => dressApron(court, lib, surface));
// Distant scenery (hills, mountains, village, night city; CC BY 4.0) so non-cement venues never float in the void.
const backdropPromise = dressBackdrop(stage.scene, base, surface, skyPromise);
// Courtside dressing: benches, umbrellas, planters, TV camera, ball kids and neutral boards (Sketchfab CC BY 4.0).
const courtsidePromise = dressCourtside(court, base, surface);
// Realistic human models (Renderpeople and others, see assets/CREDITS.md). Same skeleton and poses for both players.
// Mocap strokes in the match; ?pose=vecchie keeps the old three-point poses.
const mocapUrl = query.get('pose') === 'vecchie' ? undefined : `${base}mocap/strokes.json`;
const gaitUrl = mocapUrl ? `${base}mocap/gait.json` : undefined; // M4 run clips
const backhandHands = query.get('rovescio') === '1' ? 1 : 2;
// F10: the player's character is a real Grab3D model (saved by the creator in localStorage); the opponent keeps opponent.glb.
const profile = loadCharacter();
const playerModel = modelOf(profile);
// V2: ?debug=stoffa colours the cloth weights on both players and in the creator (all chosen models).
const clothDebug = query.get('debug') === 'stoffa';
// G8: predefinito l'atleta nuovo fatto in Blender (art/atleta.blend, public/models/characters/g8/). ?atleta=mpfb lo
// forza anche con un personaggio Grab3D salvato dal menu; ?atleta=base torna ai modelli Grab3D.
const atleta = query.get('atleta');
const mpfb = atleta === 'mpfb' || (atleta !== 'base' && !hasSavedCharacter());
// LOD dell'atleta (Fase 1): ?lod=alta|media|bassa vince; altrimenti segue la qualità scelta all'avvio.
const lodAtleta = livelloAtleta(query.get('lod'), forcedQuality);
const playerFile = mpfb ? atletaCompleto('uomo', lodAtleta) : playerModel.file;
const opponentFile = mpfb ? atletaCompleto(startChoices.opponent, lodAtleta) : 'opponent.glb';
// Tappa 2 / Tappa 6: live state map only on the cement floors (no photo texture: no streaks).
const floorDetail = dressFloorDetail(court, surface);
boot.progress(0.34, 'Preparo campo, spalti e cielo…');
const [ballView, playerView, aiView, , venueView, natureView] = await Promise.all([
  createBallView(stage.scene, `${base}models/balls/${ballModel}`, ballRadius),
  createPlayerView(stage.scene, { x: PLAYER.x, facing: 1, url: `${base}models/${playerFile}`, backhand: backhandHands, mocapUrl, gaitUrl, tint: playerModel.skin, clothDebug, ...racketFor(query.get('racchetta'), parseInt(RACKET_COLORS[profile.racket]!.slice(1), 16), PLAYER_RACKET_ID) }),
  createPlayerView(stage.scene, { x: AI_X, facing: -1, url: `${base}models/${opponentFile}`, backhand: backhandHands, mocapUrl, gaitUrl, clothDebug, ...racketFor(query.get('avversaria'), 0xf2c230, 'sf-rhcreations') }),
  dressCourt(court, base, chair.file, chair.tint, surface),
  stadiumOn ? dressVenue(court, base, surface) : Promise.resolve({ slots: [], crowdDim: undefined, flashes: undefined, board: undefined, floodlights: undefined }),
  naturePromise,
  backdropPromise,
  courtsidePromise,
  pbrPromise,
]);
boot.progress(0.78, 'Preparo il pubblico e le luci…');
venueView.floodlights?.setNight(nightMood); // AMB-1: lamp banks on at night, dark housings by day

/** New forecast seed for the next match (fixed seed from ?seedmeteo= wins) and wind clock back to kickoff. */
function prepareNextSeed(): void {
  if (fixedWindSeed === null) windSeed = newWindSeed();
  windStartWall = nowMs();
}

/** Live Gioca preview: apply the chosen day to the real scene (sky photo, sun/light, stars, floodlights). */
function applySkyPreview(t: TimeOfDayChoice): void {
  if (t === liveSkyTime) return;
  liveSkyTime = t;
  const seq = ++skySeq;
  setSkyTime(t);
  applyVenue(stage, court, surface);
  const st = skySunDir(skyFor(surface));
  weatherSun = st ? { x: st[0], y: st[1], z: st[2] } : null;
  const night = skyFor(surface).mood === 'night';
  if (night !== nightMood) {
    nightMood = night;
    venueView.floodlights?.setNight(night);
    stadiumView?.setNight(night);
  }
  // Day <-> dusk also changes the clay sea tint and the lit hazy hills, so refresh the backdrop on every sky change.
  setBackdropMood(stage.scene, skyFor(surface).mood);
  void dressSky(stage, base, surface).then(() => {
    if (seq !== skySeq) void dressSky(stage, base, surface); // a newer change won: load the latest sky too
  });
}

const stadiumView: StadiumView | null = stadiumOn
  ? await dressAudience(court, base, venueView.slots, forcedQuality ?? 'media', { dim: venueView.crowdDim, flashes: venueView.flashes })
  : null;
stadiumView?.setNight(nightMood); // floodlights: dim the unlit crowd cards at night
setBackdropMood(stage.scene, skyFor(surface).mood); // clay horizon, warm night windows, lit club-house glass
boot.progress(0.92, 'Ultimi ritocchi…');
cloudShadows.attach(stage.scene); // V4: every lit material of the finished scene (ground, stands, trees, crowd, players, ball)
// Quality can change at runtime (auto pick, button, key Q): update renderer, bloom, crowd, grass tufts, clay marks
// and the tree set (full trees on alta/ultra, light ones on media/bassa: treeQuality.ts).
const quality = createQualityControl(forcedQuality, (tier) => {
  stage.setQuality(tier);
  post.setTier(tier); // render chain of the tier: plain / N8AO / N8AO + TAA + bloom (post.ts)
  weatherView.setQuality(tier); // V3: 1 layer on bassa/media, 2 layers on alta/ultra; half-res texture on bassa
  cloudShadows.setQuality(tier); // V4: no cloud shadow on bassa, half-res texture on media, full on alta/ultra
  weatherState.tier = tier;
  weatherState.layers = CLOUDS.tiers[tier].layers;
  stadiumView?.setQuality(tier);
  setTreeDetail(tier);
  natureView.setTufts(QUALITY[tier].tufts);
  fx.setMarks(QUALITY[tier].clayMarks);
});
const keys = createKeyboard();
const pad = createGamepad(); // joystick / gamepad: menu, movement, shots and shortcuts (src/input/gamepad.ts)
// Two players: ?giocatori=2 or the TV menu — the far player (1) is a second human on phone slot 1 instead of the AI.
let twoPlayer = startChoices.players === 2;
const hud = createHud(twoPlayer);
const pairing = createPairing();
// Hint line under the score: keyboard controls for player 1; in two-player mode the far player uses the second phone.
function updateHint(): void {
  const hint = document.querySelector<HTMLElement>('#hint');
  if (!hint) return;
  hint.textContent = twoPlayer
    ? '2 giocatori · Giocatore 1 (vicino): telefono, tastiera o joystick · Giocatore 2 (lontano): secondo telefono con lo stesso QR · 1–4 viste · 0 regia TV · R replay'
    : '← → ↑ ↓ muovi · Tieni premuto Spazio/J/K/L/I: corri con le frecce verso la palla; vicino alla palla le frecce mirano; rilascia per colpire · Esc pausa · 1–4 viste · 0 regia TV · R replay · Joystick: levetta muovi, ✕/○/□/△/L1 colpi, Condividi vista, Opzioni regia TV, R3 replay';
}
updateHint();
// Tappa 3: in play the TV hides bottom bar, hints, clock and phone panel; the H key (or ?comandi=1) shows them again.
let showUi = query.get('comandi') === '1';
menuSig = `${JSON.stringify(uiSettings)}|${quality.auto ? 'auto' : quality.current}`;
const backdrop = createMenuBackdrop(); // G9 UI-1/UI-2: venue clips behind the menu; live scene in Giornata/Partita
const menuView = createMenuView(
  onMenuCommand,
  (s, c) => applyMenuSettings(s, c),
  uiSettings,
  (change) => {
    const c = change.choices;
    backdrop.update({
      open: change.open,
      screen: change.screen,
      playStep: change.playStep,
      surface: c?.surface ?? surface,
      reducedMotion: change.reducedMotion,
    });
    const live = change.open && isLivePlayPreview(change.screen, change.playStep);
    if (live && c) {
      if (c.surface !== surface) {
        // Another venue needs its own models and court: soft reload reopening Gioca at Giornata with the same seed.
        if (!reloadingPreview) {
          reloadingPreview = true;
          storePlayChoices(c);
          const url = menuUrl(c, location.search, { seed: windSeed, previewDay: true });
          window.setTimeout(() => { location.search = url; }, 0);
        }
        return;
      }
      if (!livePreview) {
        livePreview = true;
        windStartWall = nowMs(); // preview wind clock: kickoff = 0, the same instant as the forecast
      }
      if (change.playStep === 'day' || change.playStep === 'match') applySkyPreview(c.timeOfDay);
    } else {
      livePreview = false;
    }
  },
  (c) => {
    // First Gioca screen after a finished match: new forecast seed, before Giornata is rendered.
    if (overSeedPending) {
      overSeedPending = false;
      prepareNextSeed();
    }
    return forecastFor(c.surface, windSeed, windDay, weatherMode);
  },
); // TV menu: Home, Gioca, Impostazioni, Pausa, fine partita, attesa telefono
const creatorView = createCharacterScreen(); // F10/UI-1: Personaggio screen on top of the menu
let phoneNeed: PhoneNeed = [false, false]; // phone slots the running match waits for while they are missing
let pauseKey = ''; // last phone-pause screen shown (missing slots + mode): rebuilt only when it changes

// ---- Cameras, replay history and slow-motion replays ----
const cam = new LiveCamera(location.search); // live views, TV direction, shake and pinned shot (src/camera/liveCamera.ts)
const provino = new ProvinoCamera(); // G8 provino camera (?provino=fermo, solo sviluppo)
const hist: Rec[] = newHistory();
let histN = 0;
const recordStep = (): void => {
  recordHistoryStep(hist[histN % REC_N]!, match, moods, twoPlayer, viewMood);
  histN++;
};
const replayBtn = document.querySelector<HTMLButtonElement>('#replay-btn')!;
const replayBanner = document.querySelector<HTMLElement>('#replay-banner')!;
const replaySpeedEl = document.querySelector<HTMLElement>('#replay-speed')!;
const replayShotEl = document.querySelector<HTMLElement>('#replay-shot')!;
cam.bindButtons(Array.from(document.querySelectorAll<HTMLButtonElement>('#views button[data-view]')), document.querySelector<HTMLButtonElement>('#regia-btn'));
const setCamMode = (m: Parameters<LiveCamera['setCamMode']>[0]): void => cam.setCamMode(m);
const setRegia = (r: 'tv' | 'manuale'): void => cam.setRegia(r);
type ReplayState = { from: number; to: number; cursor: number; shot: ReplayShot; speed: number };
const viewSnaps: ViewEntry[] = []; // last live view states and shown legs, by frame (histN and game time t)
let replayLiveSnap: ViewSnap | null = null; // live view state while a replay plays (restored on stop)
/** Save the live view state and shown legs after a frame: the replay restarts from this clean window-start state. */
function recordViewSnap(): void {
  pushViewSnap(viewSnaps, histN, playerView, aiView, match.t);
}
/** Replay legs: play back the shots' shown legs recorded live, interpolated at replay game time t. */
function applyRecordedLegs(t: number): void {
  playRecordedLegs(viewSnaps, playerView, aiView, t);
}
let replay: ReplayState | null = null;
let replayShotIdx = 0;
let netReplayIdx = 0; // alternates the two close angles on points lost on the net body
let replayPending = false; // a point just ended: record the tail, then start its replay
let replayForNet = false; // the pending replay is for a ball that died on the net body
let replayTail = 0; // steps still to record before the pending replay starts
let lastLiveNet = 0; // last net contact already played live (match.netPing.id)
let lastReplayNet = 0; // last net contact already played in the slow-motion replay
let lastReplayHit = 0; // last racket hit (r.hitN) already shown with its felt burst in the replay
// P6 debug view (key G or ?debug=1): skeleton, footprints, speeds and swing peaks. It only reads the rig.
const debug = createDebugView();
const windArrow = createWindArrow(); // V0: debug wind arrow (only with the debug overlay)
function updateWindArrow(t: number): void {
  windArrow.update(debug.visible, surface, windDay, windSeed, t, stage.camera);
}
if (query.get('debug') === '1') debug.toggle();
function startReplay(shot?: ReplayShot, speed = REPLAY_SPEED): void {
  if (histN < 30) return;
  const to = histN;
  const from = Math.max(0, to - Math.min(REC_WINDOW + REC_TAIL, histN));
  if (to - from < 30) return;
  const s = shot ?? REPLAY_SHOTS[replayShotIdx % REPLAY_SHOTS.length]!;
  replayShotIdx++;
  // Clean replay start from the live state recorded at the window start (not the state left at the end);
  // the pre-replay live state is kept and restored when the replay ends.
  let sn: ViewEntry | null = null;
  for (let i = viewSnaps.length - 1; i >= 0; i--) if (viewSnaps[i]!.tag <= from) { sn = viewSnaps[i]!; break; }
  if (!replayLiveSnap) replayLiveSnap = { p: playerView.snapshot(), a: aiView.snapshot() };
  if (sn) {
    playerView.restore(sn.p);
    aiView.restore(sn.a);
  } else {
    playerView.reset();
    aiView.reset();
  }
  replay = { from, to, cursor: from, shot: s, speed };
  replayPending = false;
  replayTail = 0;
  lastReplayNet = from > 0 ? hist[(from - 1) % REC_N]!.npId : 0; // only contacts inside the replay window play
  lastReplayHit = hist[from % REC_N]!.hitN; // same for the racket hits: only those inside the window burst
  replayShotEl.textContent = REPLAY_LABEL[s];
  replaySpeedEl.textContent = '×' + speed.toFixed(2).replace('.', ',');
  replayBanner.classList.add('show');
  replayBtn.classList.add('on');
}
function stopReplay(): void {
  if (replay && replayLiveSnap) {
    playerView.restore(replayLiveSnap.p);
    aiView.restore(replayLiveSnap.a);
  }
  replayLiveSnap = null;
  replay = null;
  replayPending = false;
  replayTail = 0;
  replayForNet = false;
  lastLiveNet = match.netPing.id; // whatever happened during the replay is not played again live
  replayBanner.classList.remove('show');
  replayBtn.classList.remove('on');
}
/** Play a net contact recorded in the replay history (step r). */
function replayNet(r: Rec): void {
  lastReplayNet = r.npId;
  if (r.npKind === '') return;
  netView.hit({ id: r.npId, kind: r.npKind, z: r.npZ, y: r.npY, side: r.npSide < 0 ? -1 : 1, speed: r.npSpeed });
}
replayBtn.addEventListener('click', () => (replay ? stopReplay() : startReplay()));
// Key, joystick and court-click routing lives in src/input/router.ts (COD-1).
const routerDeps: RouterDeps = {
  canvas, creatorView, menuView, debug, cam, handleMenuBack, openManualPause,
  toggleUi: () => { showUi = !showUi; },
  toggleReplay: () => { if (replay) stopReplay(); else startReplay(); },
  onToss: () => { pendingToss = true; },
};
installKeyRouter(routerDeps);
// UI-7: pause button in the top-right corner during the match (mouse, touch and remote pointer).
document.querySelector<HTMLButtonElement>('#pause-btn')?.addEventListener('click', () => openManualPause());
// Saved view from the pause menu applies at load unless the address pins a view or TV direction.
cam.applyQuery(location.search, uiSettings.view);

// Difficulty for a one-player match: ?difficolta=easy|normal|hard (default from config) or the TV menu.
let difficulty: Difficulty = startChoices.difficulty;
// Match format (UI-2): best of three sets (first to 2 sets) by default; Gioca → Formato «Set singolo» or ?set=1.
let setsToWin = startChoices.format === '1set' ? 1 : 2;
// M6: Real mode (?modalita=reale or the TV menu row «Modalità»): pro reference speeds and spin, racket impact; default Arcade.
let realMode = startChoices.real;
const match = newMatchState((Date.now() >>> 0) || 1, difficulty, setsToWin, surface, twoPlayer);
match.real = realMode;
// M7 collaudo (?collaudo=1): fixed seed, so the scripted rally is the same every time.
if (collaudo) Object.assign(match, newMatchState(CHECK_RALLY.seed, difficulty, setsToWin, surface, twoPlayer, realMode));
// Backhand animation hands: ?rovescio=1|2 (default two hands).
match.backhand = query.get('rovescio') === '1' ? 1 : 2;
// V6: wind on the ball = the same field as flags, dust and audio, sampled at the ball position and sim time.
// Plain data (seed, day, scale) so the rewind buffer can clone the match state; off or indoor: null.
function syncBallWind(): void {
  const k = windBallScale(uiSettings.windBall, surface);
  match.wind = k > 0 ? { seed: windSeed, day: windDay, scale: k } : null;
}
syncBallWind();
const rewind = new MatchRewindBuffer();
const MAX_STEPS = 12;

// Swings from the phone, with their peak on the PC clock (ms). They are judged at their peak time below.
// The swing is replayed from 0.13 s before the peak, so the ball can be met before the peak (aims left) or after it (aims right).
const phoneSwings: LinkSwing[] = [];
const link = createLink({
  onSwing: (sw) => phoneSwings.push(sw),
  onKey: (k) => (creatorView.open ? creatorView.key(k) : menuView.key(k)), // phone "Menu TV" pad: menu or creator
  onStatus: (s) => {
    // A phone that answers again is a phone the match waits for again (slot 1 only matters in two-player mode).
    phoneNeed = notePhonePresent(phoneNeed, twoPlayer, s.slots);
    pairing.update({
      state: s.state,
      room: s.room,
      controllerUrl: s.controllerUrl,
      phones: s.phones,
      slot: s.slot,
      message: s.message,
    });
  },
});
// Initial needs: a direct start (?avvio=1) in two-player mode waits for both phones from the first frame.
phoneNeed = needAtStart(twoPlayer, link.status().slots);

const timer = new THREE.Timer();
timer.connect(document);
let acc = 0;
let pendingSwing = false;
let pendingLead = 0;
let pendingToss = false; // M5 serve: toss the ball (key E / Enter, click, pad RB)
let lastServeHeld: SwingType | null = null; // last held serve key, to catch the press that starts the serve swing
let heldPrev = false; // G1: the sim saw a shot key held in the previous frame (a release without it is a short tap)
let pendingShot: SwingType = 'topspin';
let pendingHoldMs = 0; // F4: hold time of the released keyboard shot key (sets the power)
let pendingPower: number | undefined; // F7: power and direction offset of a phone swing that starts now (peak was now or later)
let pendingAimX: number | undefined;
let pendingAimY: number | undefined;
let pendingTimingAim = false; // F7: phone swing: the timing aims (MD)
let pendingSwing2 = false; // second phone (player 1) swing when the rewind could not apply it
let pendingLead2 = 0;
let pendingShot2: SwingType = 'topspin';
let pendingPower2: number | undefined;
let pendingAimX2: number | undefined;
let pendingAimY2: number | undefined;
let pendingTimingAim2 = false;
let pendingSwingErr: number | undefined; // G3: phone gesture error vs the ideal contact (latched for this swing)
let pendingSwingErr2: number | undefined;
// G3: phone gesture memory — an early phone swing waits here and starts by itself at the ideal release time t*.
type PhoneArmed = { player: 0 | 1; relT: number; err: number; ballId: number; shot: SwingType; power: number; dirAim: number };
let phoneArmed: PhoneArmed | null = null;
let stateSentAt = -Infinity;
// Character moods after a point: the character only follows what the sim decided.
let moods: { player: Mood; ai: Mood; t: number } = { player: 'none', ai: 'none', t: 0 };
// F8: under 30 stamina the player bends over and breathes between points (dead ball and while waiting to serve).
const viewMood = (stamina: number, base: Mood): Mood =>
  (match.phase === 'dead' || match.phase === 'serve') && stamina < STAMINA.tiredAt && base !== 'celebrate' ? 'tired' : base;
let rallyHits = 0; // hits in the current rally: drives crowd murmur and cheer size
let lastPx = match.playerX; // previous player x and z, for footsteps
let lastPz = match.playerZ;
let lastAiZ = match.ai.z; // previous far player z, for footsteps in two-player mode
// F9: slide dust and skid mark (live only) for both human players: remembers where each slide began.
const slideFx = [false, false];
let fxBounceId = match.bounceId; // last ground bounce of the sim already turned into dust and marks
let pointsPlayed = 0; // points played in the current set (clay) or in the match (grass): drives the surface wear
// Wear from the points played (CLAY_WEAR / GRASS_WEAR in config.ts): clay and grass go from fresh (0) to fully worn
// (1); hard and indoor do not wear. The grass keeps its wear for the whole match (it does not regrow), the clay is
// re-dragged in every new set (see the set event below).
function applySurfaceWear(): void {
  const full = surface === 'clay' ? CLAY_WEAR.pointsFull : surface === 'grass' ? GRASS_WEAR.pointsFull : 0;
  const w = full > 0 ? Math.min(1, pointsPlayed / full) : 0;
  natureView.setWear(w);
  fx.setWear(w);
}
// Tappa 10: a new seed for the random blend of the ground photos at every new match and every new set.
let patternSeed = 20251229;
function nextPatternSeed(): number {
  patternSeed = (Math.imul(patternSeed, 1664525) + 1013904223) >>> 0;
  return patternSeed;
}
const slideFxX = [0, 0];
const slideFxZ = [0, 0];
const footX = [0, 0]; // last footfall stamped on the floor state map (Tappa 2)
const footZ = [0, 0];
// The match waits while the TV menu or the phone-pause screen is open (menuView.open).
let overAt = -1; // PC clock time when the end-of-match screen opens (after celebration and slow-motion replay)

// Score and feedback for the phones. Slot 0 reads for player 0; in two-player mode slot 1 reads for player 1 and gets
// `second` as its feedback line (no line when missing).
const sendState = (text: string | null, tone: FeedbackTone | 'none', second?: { text: string | null; tone: FeedbackTone | 'none' }): void => {
  const partsFor = (me: 0 | 1) => {
    const t = scoreTexts(match, me);
    return { points: t.points, games: t.games, sets: t.sets, speedKmh: match.lastSpeedKmh };
  };
  const first = { ...partsFor(0), text, tone };
  if (twoPlayer) link.sendState(first, { ...partsFor(1), text: second?.text ?? null, tone: second?.tone ?? 'none' });
  else link.sendState(first);
  stateSentAt = nowMs();
};

// ---- TV menu: setup at start (skipped with ?avvio=1) and choice at the end of the match ----
// ms after the match event: lets the celebration and the slow-motion replay play, then stops the match before
// the sim's own restart (MATCH.overPause) and opens the end-of-match screen.
const OVER_MENU_DELAY = MATCH.overPause * 1000 - 800;
// Line shown on the phones while the automatic phone pause is open (no tone: no beep, and it stays until cleared).
const PAUSE_TEXT = 'Partita in pausa';
const PAUSE_LINE = { text: PAUSE_TEXT, tone: 'none' } as const;

/** Choices the game is playing with right now (quality may also change with the Q key or the button). */
function currentChoices(): MenuChoices {
  return {
    players: twoPlayer ? 2 : 1, difficulty, real: realMode, surface, quality: quality.auto ? 'auto' : quality.current,
    opponent: startChoices.opponent, timeOfDay: startChoices.timeOfDay, format: setsToWin === 1 ? '1set' : '3set',
  };
}

/** Start or restart a match in place with these choices (same court). freshSeed=false keeps the forecast seed. */
function resetMatch(c: MenuChoices, freshSeed = true): void {
  twoPlayer = c.players === 2;
  difficulty = c.difficulty;
  realMode = c.real; // M6: the mode comes from the menu choices and stays the same on Rigioca
  setsToWin = c.format === '1set' ? 1 : 2; // UI-2: single set or best of three
  if (freshSeed) windSeed = fixedWindSeed ?? newWindSeed(); // V0: new match, new seed (fixed when ?seedmeteo is given)
  windStartWall = nowMs(); // kickoff: wind and cloud clock starts from 0, the instant shown in Giornata
  overSeedPending = false;
  if (c.quality === 'auto') quality.autoPick();
  else quality.set(c.quality);
  hud.setMode(twoPlayer);
  updateHint();
  phoneNeed = needAtStart(twoPlayer, link.status().slots);
  pauseKey = '';
  Object.assign(match, newMatchState((Date.now() >>> 0) || 1, difficulty, setsToWin, surface, twoPlayer));
  match.real = realMode; // M6: Real mode survives a restart
  syncBallWind(); // V6: newMatchState has wind: null, apply the wind-on-ball setting again
  fxBounceId = match.bounceId;
  pointsPlayed = 0;
  natureView.setPattern(nextPatternSeed()); // Tappa 10: new match, new random blend of the ground photos
  applySurfaceWear(); // freshly dragged clay / fresh lawn at the first point
  fx.clearMarks();
  match.backhand = query.get('rovescio') === '1' ? 1 : 2;
  rewind.reset();
  histN = 0;
  stopReplay();
  viewSnaps.length = 0;
  replayLiveSnap = null;
  playerView.reset();
  aiView.reset();
  cam.reset();
  moods = { player: 'none', ai: 'none', t: 0 };
  rallyHits = 0;
  slideFx[0] = slideFx[1] = false;
  footX[0] = footX[1] = 1e9; // next rally: stamp the first step again
  pendingSwing = false;
  pendingSwing2 = false;
  pendingLead = 0;
  pendingLead2 = 0;
  pendingHoldMs = 0;
  pendingPower = undefined;
  pendingAimX = undefined;
  pendingAimY = undefined;
  pendingPower2 = undefined;
  pendingAimX2 = undefined;
  pendingAimY2 = undefined;
  pendingTimingAim = false;
  pendingTimingAim2 = false;
  pendingSwingErr = undefined;
  pendingSwingErr2 = undefined;
  phoneArmed = null;
  phoneSwings.length = 0;
  lastPx = match.playerX;
  lastPz = match.playerZ;
  lastAiZ = match.ai.z;
  acc = 0;
  overAt = -1;
  stateSentAt = -Infinity;
  sendState(null, 'none');
}

/** The TV menu asked for something: start, rematch, new match, exit, resume, character, keyboard. */
function onMenuCommand(cmd: Exclude<MenuCommand, null>, choices: MenuChoices): void {
  if (cmd === 'resume') {
    resumeFromPause();
    return;
  }
  if (cmd === 'character') {
    // F10: save the new character, then reload on the Home menu with the same choices so the avatar is rebuilt.
    creatorView.show((c) => {
      if (!c) return;
      saveCharacter(c);
      const u = new URLSearchParams(menuUrl(currentChoices(), location.search).slice(1));
      u.delete('avvio');
      location.search = `?${u.toString()}`;
    });
    return;
  }
  if (cmd === 'keyboard') {
    // Paused for a missing phone: go on with the keyboard (slot 0 no longer holds the match).
    phoneNeed = skipSlot0(phoneNeed);
    pauseKey = '';
    menuView.close();
    pairing.hold(false);
    sendState(null, 'none');
    return;
  }
  if (cmd === 'new-match') {
    // Pausa → Nuova partita: same choices, fresh score.
    resetMatch(currentChoices());
    menuView.close();
    return;
  }
  if (cmd === 'quit') {
    // Pausa → Esci: stop the match and go back to the Home menu over the live stadium.
    stopReplay();
    resetMatch(currentChoices());
    menuView.openHome(currentChoices(), uiSettings);
    pairing.hold(false);
    sendState(null, 'none');
    return;
  }
  const use = cmd === 'rematch' ? currentChoices() : choices;
  if (cmd === 'start') storePlayChoices(use); // UI-2: Gioca remembers the choices between sessions
  if (use.surface !== surface || use.timeOfDay !== startChoices.timeOfDay || use.opponent !== startChoices.opponent) {
    // Another court, time of day or opponent: venue, sky and models are built at load, so reload with the new address
    // (?avvio=1 skips the menu and starts the match).
    storePlayChoices(use);
    location.search = menuUrl(use, location.search, { seed: windSeed });
    return;
  }
  resetMatch(use, cmd !== 'start'); // start: the match uses the seed and weather shown in Giornata
  menuView.close();
}

/** End of the match: the replay has played; now offer "Rigioca" on the TV (OK on the phone restarts). */
function openOverMenu(): void {
  overAt = -1;
  stopReplay();
  const winner = match.score.winner ?? 0;
  const names = scoreboardNames(location.search, twoPlayer);
  const title = winner === 0 && !twoPlayer ? 'Hai vinto!' : `Ha vinto ${names[winner]}`;
  overSeedPending = true; // a later «Cambia impostazioni» shows the forecast of the next, new match
  menuView.openOver(currentChoices(), title, uiSettings);
}

/** Manual pause (Esc / P or the pad's Circle): arcade pause menu with settings, controls and resume. */
function openManualPause(): void {
  if (menuView.open || creatorView.open) return;
  menuView.openPaused(currentChoices(), uiSettings);
  sendState(PAUSE_TEXT, 'none', PAUSE_LINE);
}

/** Leave the manual pause (Resume, Esc or pad back): the match picks up exactly where it stopped. */
function resumeFromPause(): void {
  if (menuView.screen !== 'paused' && menuView.screen !== 'settings' && menuView.screen !== 'controls') return;
  stopReplay();
  menuView.close();
  pauseKey = '';
  pairing.hold(false);
  sendState(null, 'none');
}

/** Esc / pad Circle while a menu is open: sub-screens go back, the pause resumes, the phone wait stays. */
function handleMenuBack(): void {
  const s = menuView.screen;
  if (s === 'controls' || s === 'settings' || s === 'play') menuView.back();
  else if (s === 'paused') resumeFromPause();
}

/**
 * Automatic pause: the match waits while a phone it needs is missing, and resumes by itself when the phones are back
 * in their slots. The QR panel stays visible above the menu, so a dropped phone reconnects with the same QR.
 */
function syncPhonePause(): void {
  if (provinoFermo) return; // provino: nessuna pausa per telefono mancante
  const screen = menuView.screen;
  // Home, Gioca, Impostazioni, Come si gioca and fine partita do not wait for a phone: only the match does.
  if (screen === 'home' || screen === 'play' || screen === 'settings' || screen === 'controls' || screen === 'over') return;
  const missing = missingPhones(phoneNeed, link.status().slots);
  if (missing.length === 0) {
    if (screen === 'pause') {
      menuView.close();
      pauseKey = '';
      pairing.hold(false);
      sendState(null, 'none');
    }
    return;
  }
  const key = missing.join(',');
  if (screen === 'pause' && key === pauseKey) return; // already shown for these missing slots
  pauseKey = key;
  pairing.hold(true); // the QR must stay on screen to scan it again, even if another phone is still connected
  menuView.openPause(currentChoices(), missing, scoreboardNames(location.search, twoPlayer));
  sendState(PAUSE_TEXT, 'none', PAUSE_LINE);
}

// Home menu (skipped with ?avvio=1): the live stadium is behind it and the match waits for «Gioca».
if (query.get('avvio') !== '1') {
  menuView.openHome(startChoices);
  if (query.get('gioca') === 'giornata') {
    // Soft reload after a venue change in Gioca: reopen directly at the Giornata step with the live preview.
    menuView.openPlay(startChoices, uiSettings, 'day');
    const u = new URLSearchParams(location.search);
    u.delete('gioca');
    history.replaceState(null, '', `${location.pathname}${u.toString() ? `?${u.toString()}` : ''}${location.hash}`);
  }
}
// Tappa 10: also the first match (with ?avvio=1 the setup menu never calls resetMatch) must start from freshly
// dragged clay / fresh lawn. Before this call the clay kept the full-strength photo relief and occlusion until the
// first point was played: the first point looked stained and bumpy, then it flattened out at the second.
applySurfaceWear();
if ((collaudo || provinoFermo) && menuView.open) menuView.close(); // M7 collaudo / G8 provino: niente menu iniziale
// G9: the loading screen fades out only after the menu (or the direct match) is ready on the first frame.
boot.progress(1, 'Pronto');
requestAnimationFrame(() => boot.ready());

if (import.meta.env.DEV) {
  Object.assign(window, {
    renderer: stage.renderer, scene: stage.scene, camera: stage.camera, match, rewind, link, surface, fx, hud, post, quality, audio, menu: menuView, creator: creatorView, aimMark, shotCues, keys, pad, debug,
    weather: weatherState, weatherView, cloudShadows, backdrop, stars: starView, floodlights: venueView.floodlights,
    forecast: () => forecastFor(surface, windSeed, windDay, weatherMode),
    views: { player: playerView, ai: aiView, stadium: stadiumView, ball: ballView }, rackets: RACKETS, net: netView, felt,
    nature: natureView, // dev probes: setPattern(seed) / setWear(w) on the ground materials
    // Development helper: pretend a phone in `slot` swung (same path as a real phone swing; opts: F7 power, calibrated
    // gesture direction (-1 left .. +1 right) and how long ago the peak was).
    swing: (slot: number, shot: SwingType = 'topspin', opts: { power?: number; dir?: number; agoMs?: number } = {}) =>
      phoneSwings.push({
        slot, t: nowMs() - (opts.agoMs ?? 0), shot, power: opts.power ?? 0.8, direction: opts.dir ?? 0, elevation: 0,
        aimX: 0, aimY: 0,
      }),
    // Development helper: show the surface at a given wear (0 = fresh, 1 = fully worn) without playing the points;
    // the next point played replaces it (same wear path as the match: applySurfaceWear).
    previewWear: (w: number) => {
      const full = surface === 'clay' ? CLAY_WEAR.pointsFull : surface === 'grass' ? GRASS_WEAR.pointsFull : 0;
      pointsPlayed = Math.round(Math.min(1, Math.max(0, w)) * full);
      applySurfaceWear();
    },
    provino: {
      view: (n: string) => { provino.view = n; },
      soggetto: (s: 'player' | 'ai') => { provino.target = s; },
      intero: (on: boolean) => { provino.intero = on; },
      get viewName() { return provino.view; },
    },
    cam: {
      setCamMode, setRegia, startReplay, stopReplay,
      get mode() { return cam.camMode; },
      get regia() { return cam.regia; },
      get replay() { return replay; },
      hist: () => histN,
      tv: cam.tvCam, director: cam.director, view: cam.viewCam,
    },
  });
  // Live mirror for debugging: twoPlayer changes when the TV menu switches mode in place.
  Object.defineProperty(window, 'twoPlayer', { get: () => twoPlayer, configurable: true });
}

stage.renderer.setAnimationLoop(() => {
  timer.update();
  const frameDt = Math.min(Math.max(timer.getDelta(), 0), 0.1);
  // G4 pace: in single player the match clock runs at PACE[difficulty] (Facile 0.75, Normale 0.85, Reale 1.0);
  // ball trajectories, bounces and shown km/h stay real. Two players share the same pace.
  const pace = PACE[match.difficulty];
  quality.tick(frameDt);
  const frameWall = nowMs();
  // V0: relative time from startup, clamped at 0 (the same value feeds the uniforms and the debug arrow).
  const windT = Math.max(0, (frameWall - windStartWall) / 1000);
  // V0: shared wind uniforms once per frame (indoor still; leaf flutter off on the low tier).
  updateWind(windSeed, windDay, windT, surface === 'indoor', quality.current !== 'bassa');
  // V2: same wind vector for the cloth springs of both players (indoor stays still).
  const windNow = surface === 'indoor' ? { x: 0, z: 0 } : windAt(windSeed, windT, 0, 0, windDay);
  syncPhonePause(); // automatic pause for missing phones; closes itself when they are back
  const padMode = creatorView.open ? 'creator' : menuView.open ? 'menu' : 'game';
  routePadEvents(pad.poll(frameDt * 1000, padMode), routerDeps);
  const padSwing = pad.consumeSwing(); // joystick shot button released (same charge-and-release as the keyboard)
  const keyShot = keys.consumeSwing() ?? padSwing?.shot ?? null; // released shot (keyboard or pad); read also in the menu
  const keyHoldMs = padSwing ? padSwing.holdMs : keys.holdMs(); // how long it was held (F4 power)
  const keyHeld = keys.heldShot() ?? pad.heldShot(); // shot currently held (F4 charge and aim)
  if (keys.consumeToss() || pad.consumeToss()) pendingToss = true; // M5: E / Enter / pad RB
  const tossNow = pendingToss;
  pendingToss = false;
  if (menuView.open) {
    phoneSwings.length = 0; // TV menu open: the match waits and phone swings are dropped
    phoneArmed = null;
  } else {
    // M5 serve (player 0): during the toss a serve key (J slice, K flat, Space kick) starts the swing at once and
    // its press time sets the precision; during the waiting bounce the shot keys do nothing (toss first).
    const humanServe0 = match.phase === 'serve' && match.score.server === 0;
    let servePress: SwingType | null = null;
    if (humanServe0 && match.serveStage === 'toss') {
      if (keyHeld !== null && keyHeld !== lastServeHeld) servePress = keyHeld;
      if (keyShot) servePress = servePress ?? keyShot;
    }
    lastServeHeld = keyHeld;
    if (servePress) {
      pendingSwing = true;
      pendingLead = 0;
      pendingShot = servePress;
      pendingHoldMs = 0;
    } else if (keyShot && !humanServe0) {
      pendingSwing = true;
      pendingLead = 0;
      pendingShot = keyShot;
      pendingHoldMs = keyHoldMs;
    }

    // Phone swings: rewind to the phone's peak (capped) and replay from the swing start (0.13 s before the peak),
    // so its sweet-spot moment is the peak and the ball can be met either before it (aims left) or after it (aims right).
    // Slot 0 is the near player; in two-player mode slot 1 swings for the far player. Other slots have no racket.
    let phoneSwung = false;
    while (phoneSwings.length > 0) {
      const sw = phoneSwings.shift()!;
      const second = twoPlayer && sw.slot === 1;
      if (sw.slot !== 0 && !second) continue;
      // F7 (MD): the phone swing aims with its timing; the calibrated gesture direction adds at most 30% to the side.
      const dirAim = Math.min(1, Math.max(-1, sw.direction * SHOT.aim.dirAim));
      const spec = { shot: sw.shot, power: sw.power, aimX: dirAim, aimY: 0, timingAim: true };
      // M5 serve: in the serve phase the phone swing is not rewound: it arms the toss and hits at the sweet moment
      // (the phone has no toss key yet; the sim starts the swing contactSweet before the sweet contact).
      if (match.phase === 'serve') {
        if (second) {
          pendingSwing2 = true; pendingLead2 = 0; pendingShot2 = sw.shot; pendingPower2 = sw.power;
          pendingAimX2 = dirAim; pendingAimY2 = 0; pendingTimingAim2 = true;
        } else {
          pendingSwing = true; pendingLead = 0; pendingShot = sw.shot; pendingPower = sw.power;
          pendingAimX = dirAim; pendingAimY = 0; pendingTimingAim = true;
        }
        phoneSwung = true;
        continue;
      }
      const nowSw = nowMs();
      const player: 0 | 1 = second ? 1 : 0;
      // G3 gesture memory: a gesture within the memory window is hooked to the ideal contact time t* + contactSweet,
      // and its real error stays in the swing (err) for the timing judgement and the timing aim.
      const latest = rewind.latestWallMs();
      const peakSim = Number.isFinite(latest) ? match.t + ((sw.t - latest) / 1000) * pace : match.t;
      const g = phoneGesture(match, peakSim);
      if (g && g.inMemory) {
        const contactSim = g.relT + PLAYER.swing.contactSweet;
        const targetWall = Number.isFinite(latest) ? latest + ((contactSim - match.t) * 1000) / pace : nowSw;
        const memSpec = { ...spec, err: g.err };
        if (targetWall < latest && rewind.applySwingAt(match, targetWall, nowSw, SWING.memoryRewindMs, memSpec, player) === 'applied') {
          phoneSwung = true;
          continue;
        }
        // Early gesture (ideal contact still in the future) or too little history: wait and swing at t*.
        phoneArmed = { player, relT: g.relT, err: g.err, ballId: match.ballId, shot: sw.shot, power: sw.power, dirAim };
        continue;
      }
      const res = rewind.applySwingAt(match, sw.t, nowSw, NET.rewindMs, spec, player);
      if (res === 'applied') phoneSwung = true;
      else {
        // Peak now or later, or history too short: start the swing at the next step. If the peak is still ahead,
        // the swing starts earlier in its arc (lower lead), so the ball can also be met before the peak.
        const lead = Math.max(0, PLAYER.swing.contactSweet - (Math.max(0, sw.t - nowSw) / 1000) * pace);
        if (second) {
          pendingSwing2 = true;
          pendingLead2 = lead;
          pendingShot2 = sw.shot;
          pendingPower2 = sw.power;
          pendingAimX2 = dirAim;
          pendingAimY2 = 0;
          pendingTimingAim2 = true;
        } else {
          pendingSwing = true;
          pendingLead = lead;
          pendingShot = sw.shot;
          pendingPower = sw.power;
          pendingAimX = dirAim;
          pendingAimY = 0;
          pendingTimingAim = true;
        }
      }
    }
    // A swing request ends the replay at once and gives control back to the live match.
    if (replay && (pendingSwing || pendingSwing2 || phoneSwung)) stopReplay();

    if (replay) {
      // Slow-motion replay: the match is frozen at the end of the point (nobody serves or plays while we watch);
      // recorded time advances at the replay's slow-motion speed.
      acc = 0;
      replay.cursor += (frameDt * replay.speed) / DT;
      if (replay.cursor >= replay.to - 1) stopReplay();
    } else {
    // With a phone on slot 0 the character moves by itself (autopilot); on the keyboard alone every move is manual.
    const phoneAuto = link.status().slots.includes(0);
    const accStart = acc + frameDt * pace;
    let steps = 0;
    while (accStart - steps * DT >= DT && steps < MAX_STEPS) {
      // G3: an armed phone gesture starts its swing at the ideal release time t* (first step at or after t*).
      if (phoneArmed) {
        const A = phoneArmed;
        const live = (match.phase === 'rally' || match.phase === 'serveFlight') && match.ballId === A.ballId && match.lastHitBy === 1;
        if (!live) phoneArmed = null;
        else if (match.t + DT >= A.relT) {
          const lead = Math.max(0, match.t + DT - A.relT);
          if (A.player === 0 && !pendingSwing) {
            pendingSwing = true; pendingLead = lead; pendingShot = A.shot; pendingPower = A.power;
            pendingAimX = A.dirAim; pendingAimY = 0; pendingTimingAim = true; pendingSwingErr = A.err;
            phoneArmed = null;
          } else if (A.player === 1 && !pendingSwing2) {
            pendingSwing2 = true; pendingLead2 = lead; pendingShot2 = A.shot; pendingPower2 = A.power;
            pendingAimX2 = A.dirAim; pendingAimY2 = 0; pendingTimingAim2 = true; pendingSwingErr2 = A.err;
            phoneArmed = null;
          }
        }
      }
      // G0/G1: holding a shot key never freezes the player. The keys keep moving him while the shot is held (the
      // sim slows him to PLAYER.chargeSlow outside the hook); near the ball the sim's assist takes the last steps
      // (match.hooked) and the arrows steer the aim cursor. The sim itself decides: outside the hook the arrows
      // move the player, inside it they aim; in the serve they always aim. A short tap (pressed and released
      // between two frames) is forwarded as a press with its release, so the sim sees a command, not a bare swing.
      // F7 phone: the swing itself carries its power (swing speed), its direction correction and its timing aim;
      // a phone never holds, so the arrows move the player.
      const holding = keyHeld !== null;
      // G3: keyboard arrows are digital; the joystick is analog (left stick always moves, right stick always aims).
      const kv = keys.move();
      const kvX = keys.moveX();
      // G7: keyboard arrows and joystick sticks travel separately; the sim decides when the arrows aim or move.
      const mv = kv;
      const mvX = kvX;
      const pAimX = pad.aim();
      const pAimY = pad.aimY();
      const humanServe = match.phase === 'serve' && match.score.server === 0;
      const tap = pendingSwing && pendingPower === undefined && !pendingTimingAim && !humanServe && !holding && !heldPrev;
      const input: MatchInput = {
        move: mv,
        moveX: mvX,
        padMove: pad.move(),
        padMoveX: pad.moveX(),
        auto: phoneAuto,
        swing: pendingSwing,
        swingLead: pendingLead,
        shot: keyHeld ?? pendingShot,
        hold: holding || tap,
        holdMs: pendingSwing ? pendingHoldMs : undefined,
        power: pendingSwing ? pendingPower : undefined,
        aimX: kv,
        aimY: kvX,
        aimPadX: pAimX,
        aimPadY: pAimY,
        sprint: pad.sprint(),
        swingErr: pendingSwing ? pendingSwingErr : undefined,
        swingAimX: pendingSwing ? pendingAimX : undefined,
        swingAimY: pendingSwing ? pendingAimY : undefined,
        swingTimingAim: pendingSwing ? pendingTimingAim : false,
        toss: tossNow,
      };
      if (collaudo) Object.assign(input, collaudo(match)); // M7 collaudo: scripted near player
      if (twoPlayer) {
        input.p2 = {
          swing: pendingSwing2, swingLead: pendingLead2, shot: pendingShot2, power: pendingPower2,
          aimX: pendingAimX2, aimY: pendingAimY2, timingAim: pendingTimingAim2, swingErr: pendingSwingErr2,
        };
      }
      pendingSwing = false;
      pendingLead = 0;
      pendingShot = 'topspin';
      pendingHoldMs = 0;
      pendingPower = undefined;
      pendingAimX = undefined;
      pendingAimY = undefined;
      pendingTimingAim = false;
      pendingSwing2 = false;
      pendingLead2 = 0;
      pendingShot2 = 'topspin';
      pendingPower2 = undefined;
      pendingAimX2 = undefined;
      pendingAimY2 = undefined;
      pendingTimingAim2 = false;
      pendingSwingErr = undefined;
      pendingSwingErr2 = undefined;
      stepMatch(match, input, DT);
      // Ground bounce from the sim: dust and marks at the exact contact point, even when the frame runs more
      // than one sim step (checking only the last step's vertical speed missed about half of the bounces at 60 fps).
      // A rewind can move the counter back (the replayed steps may drop a bounce): resync without drawing it again.
      if (match.bounceId !== fxBounceId) {
        if (match.bounceId > fxBounceId) {
          const bv = match.ball.v;
          fx.bounce(match.bounceX, match.bounceZ, match.bounceK, Math.hypot(bv.x, bv.z) > 0.4 ? Math.atan2(-bv.z, bv.x) : 0);
        }
        fxBounceId = match.bounceId;
      }
      steps++;
      // Wall time at the end of this step, for the rewind history.
      rewind.record(frameWall - (accStart - steps * DT) * 1000, input, match);
      recordStep();
      if (replayTail > 0) replayTail--; // the tail after the point call feeds the replay
    }
    acc = accStart - steps * DT;
    if (steps === MAX_STEPS) acc = 0;
    }
    heldPrev = keyHeld !== null;
  }

  const events: MatchEvent[] = drainMatchEvents(match);
  let cheer: { level: 0 | 1 | 2; strength: number; mood: EventMood } | null = null; // one cheer per batch: game/set/match replaces the point cheer
  let dbgHit: { by: number; t: number; stroke: string } | null = null; // last live hit, for the debug peak table
  for (const e of events) {
    if (e.type === 'hit') {
      rallyHits++;
      addLiveHit();
      if (!replay) dbgHit = { by: e.by, t: match.t, stroke: e.serve ? 'serve' : e.by === 0 ? match.swingStroke : match.aiStroke };
      const shot = e.serve ? 'serve' : e.by === 0 ? match.swingShot : twoPlayer ? match.aiShot : 'topspin';
      audio.hit(shot, e.label, e.by === 0 || twoPlayer);
      // Tappa 3: light impact shake on the TV camera (it decays by itself in a fraction of a second).
      if (!replay && !uiSettings.reducedMotion) cam.tvCam.kick(0.4 + 0.6 * Math.min(1, e.speedKmh / 150));
      // F5: the quality of a human hit jolts the live camera a little (worse shot = stronger jolt).
      if (!replay && (e.by === 0 || twoPlayer)) {
        const sf = shotFeedbackFor(e, e.by);
        if (sf) {
          if (!uiSettings.reducedMotion) cam.shotShake.kick(sf.cameraKick); // UI-6: riduci movimento
          if (e.by === 0) pad.rumble(); // G3: short joystick vibration on a human hit
        }
        // G2: at impact the ring flashes, the ball trail takes the shot colour and the small note + km/h appear
        // near the player for noteTime s (serves keep the old feedback).
        if (e.by === 0 && !e.serve && sf) {
          const fb = feedbackForMatchEvent(e, 0);
          lastHitFx = { at: nowMs(), text: fb?.text ?? '', color: sf.color, speedKmh: e.speedKmh, name: SHOT_NAMES[shot] ?? 'Colpo' };
          if (uiSettings.indicators === 'full') fx.trailTone(sf.color, INDICATORS.flashTime);
        }
      }
    } else if (e.type === 'call') {
      if (e.kind === 'let') {
        audio.net('cord');
        stadiumView?.ooh(0.8); // the crowd lets out an "ooh" at the net cord
      } else if (e.kind === 'net') audio.net('body');
    } else if (e.type === 'point') {
      // Clay and grass wear a little more with every point: from the fresh look to the full worn look.
      pointsPlayed++;
      applySurfaceWear();
      moods = { player: e.winner === 0 ? 'celebrate' : 'down', ai: e.winner === 1 ? 'celebrate' : 'down', t: match.t };
      // UI-3: the automatic slow-motion replay can be turned off in Impostazioni → Replay.
      if (uiSettings.replay) {
        replayPending = true;
        replayTail = REC_TAIL;
        replayForNet = e.reason === 'net';
      }
      // Tappa 4: long rallies and winners get the big cheer (more roars and standing ovations); a short point lost
      // on a miss gets the "error" mix (more hands on head and "ooh").
      const miss = e.reason === 'out' || e.reason === 'net' || e.reason === 'doubleFault';
      cheer = rallyHits >= 6
        ? { level: 2, strength: 1.3, mood: 'big' }
        : rallyHits >= 3
          ? { level: 1, strength: 1.05, mood: 'point' }
          : { level: 0, strength: 0.8, mood: miss ? 'error' : 'point' };
      rallyHits = 0;
    } else if (e.type === 'game' || e.type === 'set' || e.type === 'match') {
      cheer = { level: 2, strength: 1.4, mood: 'big' };
      // End of the match: the slow-motion replay plays, then the TV menu offers "Rigioca".
      if (e.type === 'match') overAt = nowMs() + OVER_MENU_DELAY;
      // New set on clay (the match goes on): like real groundskeepers, the court is re-dragged during the break —
      // clean and even again, the wear starts over from 0 and the old bounce and skid marks are gone.
      if (e.type === 'set' && surface === 'clay' && match.score.winner === null) {
        pointsPlayed = 0;
        natureView.setPattern(nextPatternSeed()); // Tappa 10: new set, new random dirt marks on the re-dragged clay
        applySurfaceWear();
        fx.clearMarks();
      }
      // Tappa 10: the grass keeps its wear between sets, but the lawn blend and the meadow patches change too, so
      // every set has its own grass grain.
      if (e.type === 'set' && surface === 'grass' && match.score.winner === null) natureView.setPattern(nextPatternSeed());
    }
  }
  // Net contact just happened live: the net dents, the tape dips or the post leans (in replay the recorded contacts play).
  if (!replay && match.netPing.id !== lastLiveNet) {
    lastLiveNet = match.netPing.id;
    netView.hit(match.netPing);
  }
  if (cheer) {
    audio.cheer(cheer.level);
    stadiumView?.cheer(cheer.strength, cheer.mood);
  }
  // The end-of-match screen waits for the pending replay to play (and stops a replay still running).
  if (overAt > 0 && nowMs() >= overAt && !menuView.open && !replay && !replayPending) openOverMenu();
  // Every point is shown again in slow motion, after the short tail recorded past the call; the replay ends on its own
  // or as soon as the player swings again. A point lost on the net body gets a close camera and plays slower.
  if (replayPending && !replay && replayTail <= 0) {
    if (replayForNet) {
      const closeShots: ReplayShot[] = ['contatto', 'contatto2'];
      startReplay(closeShots[netReplayIdx++ % closeShots.length], REPLAY_SPEED_NET);
    } else {
      startReplay();
    }
  }
  // Moods only show while the ball is dead; a new point brings everyone back to ready.
  if (match.phase === 'serve' || match.phase === 'serveFlight' || match.phase === 'rally') moods = { ...moods, player: 'none', ai: 'none' };
  const inPlay = match.phase === 'serveFlight' || match.phase === 'rally';
  const ball = match.ball;
  const moodT = match.t - moods.t;

  // Time and ball shown this frame (interpolated live state or replay state), for the debug view.
  let dbgT = match.t;
  let dbgBall = { x: ball.p.x, y: ball.p.y, z: ball.p.z };
  // F4: the aimed-target mark lives only on the live court, only while charging, and not on Hard.
  aimMark.visible = false;
  if (replay) {
    // ---- Replay frame: interpolate the recorded steps and use a cinematic camera ----
    const c = Math.min(replay.cursor, replay.to - 1.0001);
    const i0 = Math.floor(c);
    const f = c - i0;
    const r0 = hist[i0 % REC_N];
    const r1 = hist[Math.min(i0 + 1, replay.to - 1) % REC_N];
    if (r0.npId !== lastReplayNet) replayNet(r0); // a net contact falls inside this replay frame
    const L = (a: number, b: number) => a + (b - a) * f;
    const rbx = L(r0.bx, r1.bx), rby = L(r0.by, r1.by), rbz = L(r0.bz, r1.bz);
    const rvx = L(r0.bvx, r1.bvx), rvy = L(r0.bvy, r1.bvy), rvz = L(r0.bvz, r1.bvz);
    const rt = L(r0.t, r1.t);
    const rbxO = rbx + netView.ballOffsetX(rby, rbz); // the ball presses into the net pocket
    const rBall = { x: rbxO, y: rby, z: rbz };
    dbgT = rt;
    dbgBall = rBall;
    stadiumView?.update(frameDt, rBall); // the front rows watch the recorded ball in replays
    const rPlay = r0.inPlay === 1;
    const rBallSim = { x: rbx, y: rby, z: rbz }; // the ball the live views got (no net pocket offset)
    const rMoodT = Math.max(0, r0.mT + (rt - r0.t));
    // Visible spin: the recorded w, stepped with the slow-motion dt so the seam turns slowly in the replay.
    const rSpin = { x: L(r0.bwx, r1.bwx), y: L(r0.bwy, r1.bwy), z: L(r0.bwz, r1.bwz) };
    ballView.update(rbxO, rby, rbz, rSpin, frameDt * replay.speed);
    fx.update({ x: rbxO, y: rby, z: rbz, speed: Math.hypot(rvx, rvz), dt: frameDt, camera: stage.camera }, windNow);
    // A racket just met the ball (r.hitN jumped): a puff of felt fibres leaves the ball along its new direction.
    if (r0.hitN !== lastReplayHit) {
      lastReplayHit = r0.hitN;
      const rvy2 = L(r0.bvy, r1.bvy);
      felt.burst(rbxO, rby, rbz, rvx, rvy2, rvz, Math.min(1, Math.hypot(rvx, rvy2, rvz) / 34));
    }
    // Recorded bounce in the slow-motion replay: the same dust and mark at the bounce point.
    if (r0.bvy < -0.6 && rvy > 0.05 && r0.by <= 0.45 && rby <= 0.2) {
      fx.bounce(rbxO, rbz, Math.min(1.5, Math.max(0.35, -r0.bvy / 9)), Math.hypot(rvx, rvz) > 0.4 ? Math.atan2(-rvz, rvx) : 0);
    }
    playerView.update({
      t: rt, x: L(r0.px, r1.px), z: L(r0.pz, r1.pz), swingT: r0.pSw, stroke: r0.pStroke,
      serveT: r0.pSv, serveToss: r0.svTo, ball: rBallSim, incoming: rPlay && r0.hitBy === 1 && r0.bvx < 0,
      mood: r0.pMood, moodT: rMoodT, slide: r0.pSlide === 1, slideDir: r0.pSlideDir, surface, wind: windNow,
    });
    aiView.update({
      t: rt, x: L(r0.ax, r1.ax), z: L(r0.az, r1.az), swingT: r0.aSw, stroke: r0.aStroke,
      serveT: r0.aSv, serveToss: r0.svTo, ball: rBallSim, incoming: rPlay && r0.hitBy === 0 && r0.bvx > 0,
      mood: r0.aMood, moodT: rMoodT, slide: r0.aSlide === 1, slideDir: r0.aSlideDir, surface, wind: windNow,
    });
    applyRecordedLegs(rt); // the legs shown in the replay are the live game's legs
    contactShadows.update(L(r0.px, r1.px), L(r0.pz, r1.pz), L(r0.ax, r1.ax), L(r0.az, r1.az));
    const u = (replay.cursor - replay.from) / Math.max(1, replay.to - 1 - replay.from);
    applyReplayCamera(stage.camera, replay.shot, { playerX: L(r0.px, r1.px), playerZ: L(r0.pz, r1.pz), ball: rBall }, Math.max(0, Math.min(1, u)), venueFor(surface).overview);
  } else {
    // ---- Live frame: render between the previous and current sim state ----
    const alpha = acc / DT;
    const pb = match.prev;
    const bx = pb.p.x + (ball.p.x - pb.p.x) * alpha;
    const by = pb.p.y + (ball.p.y - pb.p.y) * alpha;
    const bz = pb.p.z + (ball.p.z - pb.p.z) * alpha;
    dbgT = match.t;
    dbgBall = { x: bx, y: by, z: bz };
    const bxO = bx + netView.ballOffsetX(by, bz); // the ball presses into the net pocket
    stadiumView?.update(frameDt, { x: bxO, y: by, z: bz });
    ballView.update(bxO, by, bz, ball.w, frameDt);
    fx.update({ x: bxO, y: by, z: bz, speed: Math.hypot(ball.v.x, ball.v.z), dt: frameDt, camera: stage.camera }, windNow);
    // F9: dust at the feet while sliding, then the skid mark along the slide when it ends (both human players).
    const slidingNow = match.auto.slideT > 0;
    const sliding2 = twoPlayer && match.auto2.slideT > 0;
    const trackSlide = (side: 0 | 1, x: number, z: number, auto: typeof match.auto, sliding: boolean): void => {
      if (sliding) {
        if (!slideFx[side]) {
          slideFx[side] = true;
          slideFxX[side] = x;
          slideFxZ[side] = z;
        }
        fx.slideDust(x, z, Math.sign(auto.slideV0) || 1, frameDt);
      } else if (slideFx[side]) {
        fx.slideMark(slideFxX[side]!, slideFxZ[side]!, x, z);
        floorDetail.scuff(slideFxX[side]!, slideFxZ[side]!, x, z); // rubber scuff on the state map
        slideFx[side] = false;
      }
    };
    trackSlide(0, match.playerX, match.playerZ, match.auto, slidingNow);
    trackSlide(1, match.ai.x, match.ai.z, match.auto2, sliding2);
    // Tappa 2: real footfalls on the floor state map, one soft mark every ~0.32 m of running.
    const trackFoot = (side: 0 | 1, x: number, z: number): void => {
      if (Math.hypot(x - footX[side]!, z - footZ[side]!) < 0.32) return;
      footX[side] = x;
      footZ[side] = z;
      floorDetail.stamp('foot', x, z);
    };
    trackFoot(0, match.playerX, match.playerZ);
    trackFoot(1, match.ai.x, match.ai.z);
    floorDetail.update(frameDt);
    // Bounce sound: same condition the effects use to launch the bounce debris.
    if (pb.v.y < -0.6 && ball.v.y > 0.05 && pb.p.y <= 0.45 && ball.p.y <= 0.2) {
      audio.bounce(surface, Math.min(1.5, -pb.v.y / 9));
      floorDetail.stamp('bounce', ball.p.x, ball.p.z);
    }
    playerView.update({
      t: match.t,
      x: match.playerX,
      z: match.playerZ,
      swingT: match.swingT,
      stroke: match.swingStroke,
      serveT: match.phase === 'serve' && match.score.server === 0 ? match.serveT : -1,
      serveToss: match.phase === 'serve' && match.score.server === 0 ? match.serveToss : -1,
      ball: ball.p,
      incoming: inPlay && match.lastHitBy === 1 && ball.v.x < 0,
      mood: viewMood(match.stamina[0], moods.player),
      moodT,
      // F9: slide toward a far ball (lunge pose) and surface stance (grass = low, small steps).
      slide: slidingNow,
      slideDir: Math.sign(match.auto.slideV0) || (match.auto.vz >= 0 ? 1 : -1),
      surface,
      wind: windNow,
    });
    aiView.update({
      t: match.t,
      x: match.ai.x,
      z: match.ai.z,
      swingT: match.ai.swingT,
      stroke: match.aiStroke,
      serveT: match.phase === 'serve' && match.score.server === 1 ? match.ai.serveT : -1,
      serveToss: match.phase === 'serve' && match.score.server === 1 ? match.serveToss : -1,
      ball: ball.p,
      incoming: inPlay && match.lastHitBy === 0 && ball.v.x > 0,
      mood: viewMood(match.stamina[1], moods.ai),
      moodT,
      // F9: the far player slides too in two-player mode; the AI never slides.
      slide: sliding2,
      slideDir: Math.sign(match.auto2.slideV0) || (match.auto2.vz >= 0 ? 1 : -1),
      surface,
      wind: windNow,
    });
    recordViewSnap();
    // M2: dust at the feet when the surface loses grip (clay most: the planted foot drags and raises a puff of grains)
    for (const v of [playerView, aiView]) {
      const sl = v.slip;
      if (sl && sl.speed > 0.01) fx.slideDust(sl.x, sl.z, sl.dir, frameDt * FOOT_SLIP[surface].dust * Math.min(2, sl.speed / 0.12));
    }
    if (provinoFermo) {
      provino.apply(stage.camera, playerView.root, aiView.root, mpfb); // G8 provino fermo: camera da provino attorno al personaggio
    } else {
      const serverX = match.score.server === 0 ? match.playerX : match.ai.x;
      const serverZ = match.score.server === 0 ? match.playerZ : match.ai.z;
      const menuHome = menuView.open && (menuView.screen === 'home' || isLivePlayPreview(menuView.screen, menuView.playStep));
      cam.updateLive(stage.camera, frameDt, { playerX: match.playerX, playerZ: match.playerZ, ball: ball.p, phase: match.phase, t: match.t, serverX, serverZ }, surface, { menuOpen: menuView.open, home: menuHome, menuT: windT, motion: !uiSettings.reducedMotion });
    }
    // F5: small camera jolt on top of the live view, by the quality of the last human hit.
    if (!menuView.open) cam.shotShake.apply(stage.camera, frameDt);
    contactShadows.update(match.playerX, match.playerZ, match.ai.x, match.ai.z);
    // M5: while serving the yellow ring shows the aimed spot inside the service box (same rule: not on Hard).
    // G2: in a rally the ground reticle with the error size replaces it (src/render/shotCues.ts, all difficulties).
    const humanServing = !menuView.open && match.phase === 'serve' && match.score.server === 0;
    const showAim = difficulty !== 'hard' && humanServing && !provinoFermo;
    if (showAim) {
      const tg = serveAimPoint(match.aimX, match.aimY, 0, match.serveSide, match.real);
      aimMark.position.x = tg.x;
      aimMark.position.z = tg.z;
      aimMark.visible = true;
    }
  }

  // Footsteps follow the humans' real speed (both in two-player mode); crowd murmur follows phase and rally length.
  const pSpeed = frameDt > 0 ? Math.hypot(match.playerX - lastPx, match.playerZ - lastPz) / frameDt : 0;
  lastPx = match.playerX;
  lastPz = match.playerZ;
  const p2Speed = twoPlayer && frameDt > 0 ? Math.abs(match.ai.z - lastAiZ) / frameDt : 0;
  lastAiZ = match.ai.z;
  // V5: the wind/leaves loop follows the same wind vector as the props and the dust (indoor: always silent).
  audio.tick(frameDt, { phase: match.phase, rally: rallyHits, speed: Math.max(pSpeed, p2Speed), surface, wind: Math.hypot(windNow.x, windNow.z) });

  hud.onEvents(events);
  hud.update(match);
  hud.setWind(match.wind ? windNow : null); // V6: wind arrow in the scoreboard (only when the wind affects the ball)
  // Tappa 3: clean broadcast TV in play in TV direction only (H or ?comandi=1 brings bar, hints, clock and phone panel back);
  // the manual views keep the bottom bar and hints as before.
  document.body.classList.toggle('tv', cam.regia === 'tv' && tvUiHidden(menuView.open, showUi));
  // Arcade in-play HUD: only the scoreboard stays on screen; the phone panel returns only for the phone pause.
  document.body.classList.toggle('playing', !menuView.open && !creatorView.open);
  // G2: in-field indicators and the small note near the player (hidden in replay and in the menus; setting Indicatori).
  const liveCues = !replay && !menuView.open && !creatorView.open;
  const noteAge = lastHitFx ? (nowMs() - lastHitFx.at) / 1000 : Infinity;
  shotCues.update({
    mode: uiSettings.indicators,
    show: liveCues,
    feetX: match.playerX,
    feetZ: match.playerZ,
    ring: timingCue(match),
    arc: powerCue(match),
    reticle: aimCue(match),
    flash: lastHitFx && noteAge <= INDICATORS.flashTime ? { k: noteAge / INDICATORS.flashTime, color: lastHitFx.color } : null,
  });
  updateShotNote(liveCues && uiSettings.indicators !== 'none' && lastHitFx && noteAge <= INDICATORS.noteTime ? lastHitFx : null);
  // Physical scoreboard (when the venue has one): same rows as the TV HUD (set, game, points).
  venueView.board?.update(boardRows(match.score, scoreboardNames(location.search, twoPlayer)));

  // Tell the phones the score and the last feedback (heartbeat has no text, so it never re-triggers feedback).
  // While paused the heartbeat repeats "Partita in pausa", so a phone that reconnects during the pause sees it too.
  let fbEvent: MatchEvent | null = null;
  for (const e of events) if (feedbackForMatchEvent(e, 0) || feedbackForMatchEvent(e, 1)) fbEvent = e;
  if (fbEvent) {
    const f0 = feedbackForMatchEvent(fbEvent, 0);
    const f1 = feedbackForMatchEvent(fbEvent, 1);
    sendState(f0?.text ?? null, f0?.tone ?? 'none', f1 ? { text: f1.text, tone: f1.tone } : undefined);
  } else if (nowMs() - stateSentAt >= NET.stateMs) {
    const paused = menuView.screen === 'pause';
    sendState(paused ? PAUSE_TEXT : null, 'none', paused ? PAUSE_LINE : undefined);
  }

  // Net, tape and posts settle; they move in slow motion during a replay and stay frozen while the TV menu is open.
  const slowDt = replay ? frameDt * replay.speed : frameDt;
  if (!menuView.open) netView.update(slowDt, stage.camera);
  felt.update(slowDt, stage.renderer.domElement.height);
  // V3: weather sky (cloud dome) and sun-cover light. In the live Gioca preview the match time is kickoff (0), so the
  // preview shows exactly the weather and wind of the forecast; clouds still drift with the real wind clock.
  const previewNow = menuView.open && isLivePlayPreview(menuView.screen, menuView.playStep);
  const weatherT = previewNow ? 0 : dbgT;
  const cloudT = previewNow ? windT : dbgT;
  const skyNow = skyFor(surface);
  const weatherNow = weatherFor(surface, windSeed, weatherT, weatherMode);
  const sunCover = sunCoverSmoothed(cloudBase, surface, windSeed, weatherT, weatherSun, weatherMode);
  weatherView.update(weatherNow, cloudT, sunCover);
  cloudShadows.update(weatherNow, cloudT, weatherSun); // V4: same cloud field and drift, direct light only
  starView.update(stage.camera, windT, skyNow.mood === 'night'); // AMB-1: stars on night skies
  const lightMix = applyWeatherLight(stage, skyNow, surface, sunCover);
  Object.assign(weatherState, {
    time: weatherT, seed: windSeed, mode: weatherMode, copertura: weatherNow.copertura, velocitaNubi: weatherNow.velocitaNubi,
    direzioneNubi: weatherNow.direzioneNubi, giornata: weatherNow.giornata, stato: weatherNow.stato, sunCover,
    keyMul: lightMix.keyMul, envMul: lightMix.envMul, exposureMul: lightMix.exposureMul, shadowRadius: lightMix.shadowRadius,
  });
  post.render();
  // P6 debug overlay: on top of the rendered frame, after every view has posed the character rigs.
  if (debug.visible) {
    debug.update({
      camera: stage.camera, w: window.innerWidth, h: window.innerHeight, live: !replay, t: dbgT,
      speed: replay ? replay.speed : 1, phase: match.phase, players: [playerView, aiView], ball: dbgBall, hit: dbgHit,
    });
  }
  updateWindArrow(windT); // V0: debug wind arrow samples the same relative time, only with the debug overlay
});
}
