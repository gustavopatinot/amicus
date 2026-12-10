import type { WeatherState } from '../engine/types.ts';

export interface AmbientLighting {
  night: number;
  sunset: number;
  label: string;
}

/**
 * Convierte la hora real del dispositivo (`0..24` decimal) a fase del ciclo `0..1`
 * para que el escritorio refleje la luz real de la habitación de la persona:
 * - 06:00..11:30 -> Mañana suave (0.02..0.22)
 * - 11:30..17:00 -> Mediodía luminoso (0.22..0.48)
 * - 17:00..20:00 -> Atardecer dorado (0.48..0.72)
 * - 20:00..06:00 -> Noche acogedora (0.76..0.92)
 */
export function localHoursToDayPhase(decimalHour: number): number {
  const h = ((decimalHour % 24) + 24) % 24;
  if (h >= 6 && h < 11.5) {
    return 0.02 + ((h - 6) / 5.5) * 0.2;
  }
  if (h >= 11.5 && h < 17) {
    return 0.22 + ((h - 11.5) / 5.5) * 0.26;
  }
  if (h >= 17 && h < 20) {
    return 0.48 + ((h - 17) / 3.0) * 0.24;
  }
  // Noche acogedora (20:00 a 06:00)
  return 0.86;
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
    phase = 0.62;
  } else if (weather.lightMode === 'night') {
    phase = 0.88;
  }

  let night = 0;
  let sunset = 0;
  let label = '🌤️ Mañana suave';

  if (phase < 0.22) {
    label = '🌤️ Mañana suave';
  } else if (phase < 0.48) {
    label = '☀️ Mediodía luminoso';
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
    label = '🌙 Noche acogedora';
  }

  if (weather.rainIntensity > 0.15) {
    label = `${label} · 🌧️ Lluvia tenue`;
  }

  return { night, sunset, label };
}
