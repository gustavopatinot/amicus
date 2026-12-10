import type { WeatherState } from '../engine/types.ts';

export interface AmbientLighting {
  night: number;
  sunset: number;
  daylight: number;
  lampGlow: number;
  label: string;
}

/**
 * Convierte la hora real del dispositivo (`0..24` decimal) a fase del ciclo `0..1`
 * priorizando ambientes luminosos, cálidos y acogedores:
 * - 06:00..11:30 -> Mañana luminosa (0.04..0.22)
 * - 11:30..17:15 -> Día radiante (0.22..0.48)
 * - 17:15..20:15 -> Tarde dorada (0.48..0.72)
 * - 20:15..06:00 -> Velada cálida con lámpara encendida (0.85)
 */
export function localHoursToDayPhase(decimalHour: number): number {
  const h = ((decimalHour % 24) + 24) % 24;
  if (h >= 6 && h < 11.5) {
    return 0.04 + ((h - 6) / 5.5) * 0.18;
  }
  if (h >= 11.5 && h < 17.25) {
    return 0.22 + ((h - 11.5) / 5.75) * 0.26;
  }
  if (h >= 17.25 && h < 20.25) {
    return 0.48 + ((h - 17.25) / 3.0) * 0.24;
  }
  return 0.85;
}

export function computeAmbientLighting(
  weather: WeatherState,
  nowDate = new Date()
): AmbientLighting {
  let phase = weather.dayClock;
  if (weather.lightMode === 'real') {
    const decHour = nowDate.getHours() + nowDate.getMinutes() / 60;
    phase = localHoursToDayPhase(decHour);
  } else if (weather.lightMode === 'day') {
    phase = 0.28;
  } else if (weather.lightMode === 'sunset') {
    phase = 0.60;
  } else if (weather.lightMode === 'night') {
    phase = 0.86;
  }

  let night = 0;
  let sunset = 0;
  let label = '🌤️ Mañana luminosa';

  if (phase < 0.22) {
    label = '🌤️ Mañana luminosa';
  } else if (phase < 0.48) {
    label = '☀️ Día radiante';
  } else if (phase < 0.72) {
    sunset = Math.sin(((phase - 0.48) / 0.24) * Math.PI);
    label = '🌇 Tarde dorada';
  } else {
    night =
      phase < 0.82
        ? (phase - 0.72) / 0.1
        : phase > 0.94
          ? (1 - phase) / 0.06
          : 1;
    label = '🏮 Velada cálida';
  }

  const daylight = Math.max(0, 1 - night - sunset * 0.35);
  const lampGlow = Math.min(1, night * 1.0 + sunset * 0.55);

  if (weather.rainIntensity > 0.15) {
    label = `${label} · 🌧️ Lluvia tenue`;
  }

  return { night, sunset, daylight, lampGlow, label };
}
