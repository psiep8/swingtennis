// Real forecast of the next match (Gioca → Giornata): weather and wind at kickoff (t = 0) for the same seed,
// wind day and weather mode the match uses. Pure, deterministic, indoor has no wind.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  COMPASS_ORDER, WEATHER_LABEL, forecastFor, forecastText, windCompass,
} from '../src/sim/forecast.ts';
import { weatherFor } from '../src/sim/weather.ts';
import { windAt, windField, windDayFromParam } from '../src/sim/wind.ts';

const read = (p: string): string => readFileSync(p, 'utf8');

test('forecast: weather and wind at kickoff equal the values the match computes (same seed, day, mode)', () => {
  for (const seed of [1, 77, 4242, 123456]) {
    for (const surface of ['hard', 'clay', 'grass'] as const) {
      for (const windDay of ['calmo', 'brezza', 'forte'] as const) {
        for (const mode of ['sereno', 'nuvoloso', 'variabile'] as const) {
          const f = forecastFor(surface, seed, windDay, mode);
          const w = weatherFor(surface, seed, 0, mode);
          const wind = windAt(seed, 0, 0, 0, windDay);
          const gust = windField(seed, windDay).gustPeak;
          assert.equal(f.seed, seed);
          assert.equal(f.stato, w.stato);
          assert.equal(f.copertura, w.copertura);
          assert.equal(f.indoor, false);
          assert.equal(f.windKmh, Math.round(Math.hypot(wind.x, wind.z) * 3.6));
          assert.equal(f.gustKmh, Math.round(gust * 3.6));
          const c = windCompass(wind.x, wind.z);
          assert.equal(f.from, c.from);
          assert.equal(f.flowDeg, c.flowDeg);
          const t = forecastText(f);
          assert.equal(t.title, `${WEATHER_LABEL[w.stato]} · vento ${f.windKmh} km/h da ${f.from}`);
          assert.ok(t.detail.includes(`Raffiche fino a ${f.gustKmh} km/h`));
          assert.equal(t.arrowDeg, f.flowDeg);
        }
      }
    }
  }
  assert.equal(windDayFromParam('forte'), 'forte');
  assert.equal(windDayFromParam('boh'), null);
});

test('forecast: indoor is a closed hall, no wind and no clouds; text says so', () => {
  for (const seed of [1, 99, 2027]) {
    const f = forecastFor('indoor', seed, 'forte', 'variabile');
    assert.equal(f.indoor, true);
    assert.equal(f.windKmh, 0);
    assert.equal(f.gustKmh, 0);
    assert.equal(f.copertura, 0);
    const t = forecastText(f);
    assert.ok(t.title.includes('Sala chiusa') && t.title.includes('nessun vento'));
  }
});

test('forecast: compass names and flow direction wrap correctly', () => {
  assert.deepEqual([...COMPASS_ORDER], ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO']);
  assert.equal(windCompass(1, 0).from, 'S', 'wind blowing toward +x (North) comes from the South');
  assert.equal(windCompass(1, 0).flowDeg, 0);
  assert.equal(windCompass(-1, 0).from, 'N');
  assert.equal(windCompass(0, 1).from, 'O', 'wind blowing toward +z (East) comes from the West');
  assert.equal(windCompass(0, 1).flowDeg, 90);
  const wrap = windCompass(Math.cos((-10 * Math.PI) / 180), Math.sin((-10 * Math.PI) / 180));
  assert.ok(wrap.flowDeg > 349 && wrap.flowDeg < 351, 'negative angle wraps to 350 deg');
  assert.equal(wrap.from, 'S');
});

test('forecast wiring: menu shows the live forecast, match starts with the same seed, reload carries the preview seed', () => {
  const game = read('src/app/game.ts');
  const screen = read('src/ui/screens/menu.ts');
  const menu = read('src/ui/menu.ts');
  const backdrop = read('src/ui/backdrop.ts');
  assert.ok(game.includes("const previewSeed = windSeedFromParam(query.get('previsione'));"), 'soft reload seed is internal');
  assert.ok(game.includes('let windSeed = fixedWindSeed ?? previewSeed ?? newWindSeed();'), 'fixed seed wins, preview seed kept across reload');
  assert.ok(game.includes('return forecastFor(c.surface, windSeed, windDay, weatherMode);'), 'Gioca forecast uses the current match seed and settings');
  assert.ok(game.includes('resetMatch(use, cmd !== \'start\')'), 'start keeps the forecast seed; rematch/new match replace it');
  assert.ok(game.includes('menuUrl(use, location.search, { seed: windSeed })'), 'match reload carries the forecast seed');
  assert.ok(game.includes('menuUrl(c, location.search, { seed: windSeed, previewDay: true })'), 'venue change in Giornata soft-reloads at Giornata with the same seed');
  assert.ok(game.includes("if (query.get('gioca') === 'giornata')") && game.includes("history.replaceState"), 'soft reload reopens Gioca at Giornata and clears the internal flag');
  assert.ok(game.includes('const weatherT = previewNow ? 0 : dbgT;') && game.includes('windStartWall = nowMs();'), 'preview shows kickoff weather and restarts the wind clock');
  assert.ok(game.includes('overSeedPending = true;') && game.includes('prepareNextSeed();'), 'after a finished match the next Gioca screen draws a new forecast seed');
  assert.ok(menu.includes("export type TimeOfDayChoice = 'giorno' | 'tramonto' | 'notte';") && !menu.includes("TimeOfDayChoice = 'giorno' | 'tramonto' | 'notte' | 'auto'"), 'no auto day choice');
  assert.ok(menu.includes('isLivePlayPreview') && game.includes('isLivePlayPreview(change.screen, change.playStep)'), 'live preview predicate shared by menu and game');
  assert.ok(backdrop.includes('isLivePlayPreview(state.screen, state.playStep)'), 'backdrop hides clips on the live preview');
  assert.ok(screen.includes('forecastText(forecast)') && screen.includes("forecast.indoor"), 'Giornata shows the real forecast text and arrow');
});
