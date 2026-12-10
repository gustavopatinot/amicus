import type { GardenState, PresenceMemory } from './types.ts';
import { appendDiary, computeDayNumber } from './mind.ts';

export const REUNION_THRESHOLD_MS = 30 * 60 * 1000; // 30 minutos

export function createInitialPresence(nowMs: number, localHour = 12): PresenceMemory {
  const hourlyHistogram = Array.from({ length: 24 }, () => 0);
  const clampedHour = ((Math.floor(localHour) % 24) + 24) % 24;
  hourlyHistogram[clampedHour] = 1;

  return {
    firstMetAtMs: nowMs,
    lastSeenAtMs: nowMs,
    lastVisitGreetedAtMs: nowMs,
    visitCount: 1,
    totalPresenceSeconds: 0,
    hourlyHistogram,
    silentCaretakerRuns: 0
  };
}

/**
 * Determina si `localHour` coincide con una de las franjas habituales en las que
 * la persona suele abrir Amicus (100 % en el dispositivo, sin analítica externa).
 */
export function isFamiliarVisitHour(presence: PresenceMemory, localHour: number): boolean {
  if (presence.visitCount < 3) return false;
  const h = ((Math.floor(localHour) % 24) + 24) % 24;
  const prev = (h + 23) % 24;
  const next = (h + 1) % 24;
  const windowScore =
    presence.hourlyHistogram[h] +
    presence.hourlyHistogram[prev] * 0.5 +
    presence.hourlyHistogram[next] * 0.5;
  const maxScore = Math.max(...presence.hourlyHistogram, 0.001);
  return windowScore >= maxScore * 0.65;
}

/**
 * Registra el regreso de la persona al abrir la ventana, actualiza el histograma
 * horario con decaimiento exponencial suave y orienta a Vectorcito hacia el frente
 * con un saludo sereno y libre de cualquier reproche.
 */
export function registerPresenceArrival(
  state: GardenState,
  nowMs: number,
  localHour: number,
  suppressDiaryNote = false
): { greeted: boolean; familiarHour: boolean; dayNumber: number } {
  const elapsedMs = Math.max(0, nowMs - state.presence.lastSeenAtMs);
  const h = ((Math.floor(localHour) % 24) + 24) % 24;
  const familiarBeforeUpdate = isFamiliarVisitHour(state.presence, h);

  for (let i = 0; i < 24; i++) {
    state.presence.hourlyHistogram[i] = Number(
      (state.presence.hourlyHistogram[i] * 0.92).toFixed(4)
    );
  }
  state.presence.hourlyHistogram[h] = Number(
    (state.presence.hourlyHistogram[h] + 1).toFixed(4)
  );
  state.presence.visitCount += 1;
  state.presence.lastSeenAtMs = nowMs;

  const dayNumber = computeDayNumber(state.presence.firstMetAtMs, nowMs);

  if (elapsedMs >= REUNION_THRESHOLD_MS) {
    state.presence.lastVisitGreetedAtMs = nowMs;
    // Se gira cálidamente hacia el frente del escritorio para saludar sin interrumpir
    if (state.bot.state !== 'charging' && state.bot.state !== 'grieving') {
      state.bot.dir = 1;
      state.bot.emotion = 'feliz';
      state.bot.emotionTimer = 2.8;
    }

    if (!suppressDiaryNote) {
      const note = familiarBeforeUpdate
        ? `Día ${dayNumber}: intuía que quizá pasarías a esta hora. Qué calma compartir el escritorio de nuevo 🌿`
        : `Día ${dayNumber}: qué alegría tranquila verte por aquí. El jardín sigue respirando a buen ritmo 🌱`;
      appendDiary(state, note, 'memory', nowMs);
    }
    return { greeted: true, familiarHour: familiarBeforeUpdate, dayNumber };
  }

  return { greeted: false, familiarHour: familiarBeforeUpdate, dayNumber };
}
