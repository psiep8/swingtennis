// Shot bench of MOVIMENTO-REALE.md §6: 10,000 solved rally shots per surface with varied contact,
// power, timing, aim and shot type, flown with the real ball physics and net. Writes one CSV per surface
// and returns the percentile summary. Pure TS sim, no graphics, seeded RNG.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BALL_RADIUS, DT, SURFACES, netHeight, stepWithNet } from '../../src/sim/ball.ts';
import { COURT, NET_SPEC, PLAYER } from '../../src/config.ts';
import { AI_X } from '../../src/sim/ai.ts';
import { newMatchState } from '../../src/sim/match.ts';
import { hitBall } from '../../src/sim/matchShots.ts';
import { hitQuality } from '../../src/sim/rules.ts';
import { gaussian, newRng, next, range } from '../../src/sim/rng.ts';
import { HUMAN_SHOTS, csvLine, pickHumanShot, round, share, summarize, clamp } from './stats.mjs';

const HALF = COURT.length / 2;
const SINGLES = COURT.singlesWidth / 2;
const RPM = 60 / (2 * Math.PI);
const PLANE_X = AI_X - PLAYER.contactX; // opponent's racket plane, in front of the far baseline

const HEADER = [
  'i', 'surface', 'shot', 'contact_x', 'contact_y', 'contact_z', 'power', 'aim_x', 'aim_y', 'dev', 'timing_aim', 'q',
  'exit_kmh', 'topspin_rpm', 'side_rpm', 'net_clear_m', 'outcome', 'cord', 'bounce_x', 'bounce_z', 'flight_s',
  'pre_bounce_kmh', 'post_bounce_kmh', 't_avail_s', 'opp_dist_m',
];

/** Fly the hit ball (s.ball) through the real sim: net clearance, first bounce, outcome and the opponent's arrival. */
function flyShot(s, surface) {
  const b = { p: { ...s.ball.p }, v: { ...s.ball.v }, w: { ...s.ball.w } };
  const surf = SURFACES[surface];
  const r = {
    outcome: 'other', cord: false, netClear: null, bounceX: null, bounceZ: null, flightS: null,
    preKmh: null, postKmh: null, tAvail: null, oppDist: null,
  };
  let t = 0;
  let crossed = false;
  let bounced = false;
  for (let k = 0; k < Math.round(6 / DT); k++) {
    const p0 = { x: b.p.x, y: b.p.y, z: b.p.z };
    const v0 = { x: b.v.x, z: b.v.z };
    const res = stepWithNet(b, surf, NET_SPEC, () => 0.5, DT);
    t += DT;
    if (res.net === 'cord') r.cord = true;
    if (!crossed && p0.x < 0 && b.p.x >= 0) {
      const f = -p0.x / (b.p.x - p0.x);
      const yc = p0.y + (b.p.y - p0.y) * f;
      const zc = p0.z + (b.p.z - p0.z) * f;
      r.netClear = yc - netHeight(zc, NET_SPEC);
      crossed = true;
    }
    if (res.net === 'net') {
      r.outcome = 'net';
      break;
    }
    if (res.bounced) {
      if (!bounced) {
        bounced = true;
        r.flightS = t;
        r.bounceX = b.p.x;
        r.bounceZ = b.p.z;
        r.preKmh = Math.hypot(v0.x, v0.z) * 3.6;
        r.postKmh = Math.hypot(b.v.x, b.v.z) * 3.6;
        if (b.p.x > 0 && b.p.x <= HALF + BALL_RADIUS && Math.abs(b.p.z) <= SINGLES + BALL_RADIUS) r.outcome = 'in';
        else if (b.p.x <= 0) r.outcome = 'net'; // clipped the cord and fell on the near side
        else if (b.p.x > HALF + BALL_RADIUS) r.outcome = 'long';
        else r.outcome = 'wide';
        if (r.outcome !== 'in') break;
        if (b.p.x >= PLANE_X) {
          // Deep ball: it bounced at or behind the opponent's racket plane, inside his reach box.
          r.tAvail = t;
          r.oppDist = Math.abs(b.p.z);
          break;
        }
      } else {
        break; // second bounce before the opponent's plane: unreachable
      }
    }
    if (bounced && b.p.x >= PLANE_X && b.v.x > 0) {
      const f = (PLANE_X - p0.x) / (b.p.x - p0.x);
      r.tAvail = t - DT + f * DT;
      r.oppDist = Math.abs(p0.z + (b.p.z - p0.z) * f);
      break;
    }
    if (Math.abs(b.p.x) > 45 || Math.abs(b.p.z) > 25) break;
  }
  return r;
}

/** Run the shot bench: shotsPerSurface solved shots on each surface, CSV files in outDir, percentile summary back. real = M6 Real mode. */
export function runShots({ surfaces, shotsPerSurface, outDir, seed = 1, real = false, log = () => {} }) {
  const SW = PLAYER.swing;
  const DEV_SPAN = SW.contactSweet - SW.contactStart;
  const summary = { shotsPerSurface, seed, real, surfaces: {} };

  surfaces.forEach((surface, si) => {
    const t0 = Date.now();
    const rng = newRng(seed * 1009 + si * 7919 + 17);
    const s = newMatchState(1, 'normal', 1, surface, false, real);
    const vals = { speed: [], spin: [], side: [], clear: [], clearIn: [], flight: [], post: [], tAvail: [], oppDist: [], q: [] };
    const outcomes = { in: 0, net: 0, long: 0, wide: 0, nolaunch: 0, other: 0 };
    const byShot = {};
    let inNearBaseline = 0;
    let inCount = 0;
    let cordCount = 0;
    const lines = [HEADER.join(',')];

    for (let i = 0; i < shotsPerSurface; i++) {
      const shot = pickHumanShot(next(rng));
      const cx = range(rng, -11.4, -1.5);
      const cy = range(rng, 0.2, 2.15);
      const cz = range(rng, -4.8, 4.8);
      const playerZ = cz + range(rng, -1.25, 1.25);
      const dev = clamp(gaussian(rng) * 0.33, -0.95, 0.95);
      const power = range(rng, 0.05, 1);
      const aimX = clamp(gaussian(rng) * 0.55, -1, 1);
      const aimY = clamp(gaussian(rng) * 0.5, -1, 1);
      const timingAim = next(rng) < 0.5;
      const swingT = SW.contactSweet + dev * DEV_SPAN; // dev = signed timing error, as timingDev() computes it
      const q = hitQuality(swingT, cy, cz, playerZ);

      // A fresh, reproducible RNG per shot, so every row is independent of the rows before it.
      s.rng = newRng((seed * 1000003 + si * 10007 + i * 31 + 7) >>> 0);
      s.phase = 'rally';
      s.isServe = false;
      s.lastHitBy = 1;
      s.bounces = 1;
      s.serveUnreturned = false;
      s.cord = false;
      s.stamina[0] = 100;
      s.rallyHits = 0;
      s.ball = { p: { x: cx, y: cy, z: cz }, v: { x: -4, y: 0, z: 0 }, w: { x: 0, y: 0, z: 0 } };
      s.prev = { p: { ...s.ball.p }, v: { ...s.ball.v }, w: { ...s.ball.w } };
      const before = s.ballId;
      hitBall(s, 0, q, shot, { power, aimX, aimY, dev, timingAim });

      const base = [i, surface, shot, cx, cy, cz, power, aimX, aimY, dev, timingAim ? 1 : 0, q.q];
      byShot[shot] ??= { n: 0, in: 0, speed: [], spin: [], clear: [], tAvail: [] };
      const bs = byShot[shot];
      if (s.ballId !== before + 1) {
        // The shot solver found no launch (rare, e.g. a lob too short for its speed): record it.
        outcomes.nolaunch++;
        bs.n++;
        lines.push(csvLine([...base, null, null, null, null, 'nolaunch', null, null, null, null, null, null, null, null]));
        continue;
      }
      const exitKmh = Math.hypot(s.ball.v.x, s.ball.v.z) * 3.6;
      const spinRpm = -s.ball.w.z * RPM; // + = topspin for a ball flying toward +x
      const sideRpm = s.ball.w.y * RPM;
      const r = flyShot(s, surface);

      outcomes[r.outcome]++;
      if (r.cord) cordCount++;
      bs.n++;
      vals.q.push(q.q);
      vals.speed.push(exitKmh);
      vals.spin.push(spinRpm);
      vals.side.push(Math.abs(sideRpm));
      bs.speed.push(exitKmh);
      bs.spin.push(spinRpm);
      if (r.netClear !== null) {
        vals.clear.push(r.netClear);
        bs.clear.push(r.netClear);
      }
      if (r.flightS !== null && r.outcome !== 'net') vals.flight.push(r.flightS);
      if (r.postKmh !== null) vals.post.push(r.postKmh);
      if (r.outcome === 'in') {
        bs.in++;
        inCount++;
        if (r.bounceX >= HALF - 3) inNearBaseline++;
        if (r.netClear !== null) vals.clearIn.push(r.netClear);
        if (r.tAvail !== null) {
          vals.tAvail.push(r.tAvail);
          bs.tAvail.push(r.tAvail);
        }
        if (r.oppDist !== null) vals.oppDist.push(r.oppDist);
      }
      lines.push(csvLine([
        ...base, exitKmh, spinRpm, sideRpm, r.netClear, r.outcome, r.cord ? 1 : 0, r.bounceX, r.bounceZ,
        r.flightS, r.preKmh, r.postKmh, r.tAvail, r.oppDist,
      ]));
    }

    const csvPath = join(outDir, `shots-${surface}.csv`);
    writeFileSync(csvPath, lines.join('\n') + '\n');
    const total = shotsPerSurface;
    const shotTypes = {};
    for (const type of HUMAN_SHOTS) {
      const b = byShot[type];
      if (!b) continue;
      shotTypes[type] = {
        n: b.n, sharePct: share(b.n, total), inPct: share(b.in, b.n),
        speedKmh: summarize(b.speed), topspinRpm: summarize(b.spin), netClearM: summarize(b.clear), tAvailS: summarize(b.tAvail),
      };
    }
    summary.surfaces[surface] = {
      surface, shots: total, csv: `shots-${surface}.csv`, elapsedS: round((Date.now() - t0) / 1000, 1),
      outcomes: { ...outcomes, inPct: share(outcomes.in, total), netPct: share(outcomes.net, total), longPct: share(outcomes.long, total), widePct: share(outcomes.wide, total) },
      inNearBaselinePct: share(inNearBaseline, inCount),
      cordPct: share(cordCount, total),
      quality: summarize(vals.q, 3),
      exitSpeedKmh: summarize(vals.speed),
      exitTopspinRpm: summarize(vals.spin),
      exitSideSpinRpm: summarize(vals.side),
      netClearM: summarize(vals.clear),
      netClearInM: summarize(vals.clearIn),
      flightS: summarize(vals.flight, 3),
      postBounceKmh: summarize(vals.post),
      tAvailS: summarize(vals.tAvail, 3),
      oppDistM: summarize(vals.oppDist),
      byShot: shotTypes,
    };
    log(`  ${surface}: ${total} colpi in ${((Date.now() - t0) / 1000).toFixed(1)} s — in ${summary.surfaces[surface].outcomes.inPct}% — CSV ${csvPath}`);
  });
  return summary;
}
