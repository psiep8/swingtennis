// Previsione reale della prossima partita (meteo + vento al fischio d'inizio, t = 0).
// Pure TS, no DOM, no state: the menu shows these values and the match starts from the same seed and wind day,
// so what you read in Gioca → Giornata is what the match actually uses.
import type { SurfaceName } from './ball.ts';
import { weatherFor, type WeatherMode, type WeatherState } from './weather.ts';
import { windAt, windField, type WindDay } from './wind.ts';

export type Compass = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SO' | 'O' | 'NO';
export const COMPASS_ORDER: readonly Compass[] = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
export const WEATHER_LABEL: Record<WeatherState, string> = {
  sereno: 'Sereno',
  pocoNuvoloso: 'Poco nuvoloso',
  nuvoloso: 'Nuvoloso',
};

export type Forecast = {
  seed: number;
  surface: SurfaceName;
  mode: WeatherMode;
  windDay: WindDay;
  stato: WeatherState;
  copertura: number;
  indoor: boolean;
  windKmh: number; // wind at kickoff (km/h)
  gustKmh: number; // strongest gust of the day (km/h)
  from: Compass; // where the wind comes from
  flowDeg: number; // where the wind goes (degrees clockwise from North, for the arrow)
};

/** Where the wind comes from and where it goes, on a simple world compass: North = +x, East = +z. */
export function windCompass(flowX: number, flowZ: number): { from: Compass; fromDeg: number; flowDeg: number } {
  const flow = (Math.atan2(flowZ, flowX) * 180) / Math.PI;
  const flowDeg = ((flow % 360) + 360) % 360;
  const fromDeg = (flowDeg + 180) % 360;
  return { from: COMPASS_ORDER[Math.round(fromDeg / 45) % 8]!, fromDeg, flowDeg };
}

/** Weather and wind at the first ball of the match (t = 0) for this exact seed and wind day. */
export function forecastFor(surface: SurfaceName, seed: number, windDay: WindDay, mode: WeatherMode = 'variabile'): Forecast {
  const s = seed >>> 0;
  const weather = weatherFor(surface, s, 0, mode);
  const indoor = surface === 'indoor';
  const field = windField(s, windDay);
  const w0 = windAt(s, 0, 0, 0, windDay);
  const compass = windCompass(w0.x, w0.z);
  return {
    seed: s,
    surface,
    mode,
    windDay,
    stato: weather.stato,
    copertura: weather.copertura,
    indoor,
    windKmh: indoor ? 0 : Math.round(Math.hypot(w0.x, w0.z) * 3.6),
    gustKmh: indoor ? 0 : Math.round(field.gustPeak * 3.6),
    from: compass.from,
    flowDeg: compass.flowDeg,
  };
}

/** Short Italian lines shown in the Giornata screen (title, detail) and arrow angle. */
export function forecastText(f: Forecast): { title: string; detail: string; arrowDeg: number } {
  if (f.indoor) {
    return { title: 'Sala chiusa · nessun vento', detail: 'Cielo sereno, si gioca al coperto', arrowDeg: 0 };
  }
  return {
    title: `${WEATHER_LABEL[f.stato]} · vento ${f.windKmh} km/h da ${f.from}`,
    detail: `Raffiche fino a ${f.gustKmh} km/h · meteo e vento veri di questa partita`,
    arrowDeg: f.flowDeg,
  };
}
