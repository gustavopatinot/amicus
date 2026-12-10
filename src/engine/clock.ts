import type { GardenState } from './types.ts';
import { computePlantStage } from './plants.ts';
import { appendDiary, computeDayNumber, updateGardenCapacity } from './mind.ts';
import { registerPresenceArrival } from './presence.ts';
import { stepSimulation } from './simulation.ts';

/**
 * Umbral de micro-ausencia: hasta 15 minutos se simula paso a paso con piso de salud seguro.
 * Por encima de 15 minutos (horas, 72 h, 7 días, meses) entra el Modo Cuidador Silencioso.
 */
export const ACTIVE_ABSENCE_WINDOW_MS = 15 * 60 * 1000;
export const COMPASSIONATE_HEALTH_FLOOR = 84;
export const COMPASSIONATE_WATER_FLOOR = 68;
export const COMPASSIONATE_NUTRIENTS_FLOOR = 64;

export interface CompassionateReconcileReport {
  elapsedMs: number;
  mode: 'none' | 'micro_step' | 'silent_caretaker';
  wiltedDuringAbsence: number;
  bloomedDuringAbsence: number;
  dayNumber: number;
  familiarHour: boolean;
}

/**
 * Reconcilia el tiempo real transcurrido entre `state.lastSavedAtMs` y `nowMs`
 * cumpliendo el contrato ético de Persistencia Compasiva (`docs/SPEC.md` §4):
 * - Cero plantas mueren jamás durante la ausencia de la persona.
 * - Cero mensajes de culpa, reproche o rachas perdidas.
 */
export function reconcileAbsenceClock(
  state: GardenState,
  nowMs: number,
  localHour = 12
): CompassionateReconcileReport {
  const elapsedMs = Math.max(0, nowMs - state.lastSavedAtMs);
  const dayNumber = computeDayNumber(state.presence.firstMetAtMs, nowMs);

  if (elapsedMs < 1_000) {
    state.lastSavedAtMs = nowMs;
    return {
      elapsedMs,
      mode: 'none',
      wiltedDuringAbsence: 0,
      bloomedDuringAbsence: 0,
      dayNumber,
      familiarHour: false
    };
  }

  const aliveBeforeIds = new Set(
    state.plants.filter((p) => p.state === 'alive').map((p) => p.id)
  );
  const bloomsBefore = state.mind.bloomsTotal;

  if (elapsedMs <= ACTIVE_ABSENCE_WINDOW_MS) {
    // Micro-ausencia (<= 15 min): avance suave con piso protector de salud >= 45
    let remainingSec = elapsedMs / 1000;
    const stepDt = 0.5;
    while (remainingSec > 0.001) {
      const dt = Math.min(stepDt, remainingSec);
      stepSimulation(state, dt, {
        nowMs,
        paused: false,
        compassionateHealthFloor: 45
      });
      remainingSec -= dt;
    }

    // Garantizar que ninguna planta viva antes de cerrar haya muerto
    for (const p of state.plants) {
      if (aliveBeforeIds.has(p.id) && p.state !== 'alive') {
        p.state = 'alive';
        p.causeOfDeath = null;
        p.health = Math.max(45, p.health);
      }
    }

    const arrival = registerPresenceArrival(state, nowMs, localHour, false);
    state.lastSavedAtMs = nowMs;

    return {
      elapsedMs,
      mode: 'micro_step',
      wiltedDuringAbsence: 0,
      bloomedDuringAbsence: Math.max(0, state.mind.bloomsTotal - bloomsBefore),
      dayNumber: arrival.dayNumber,
      familiarHour: arrival.familiarHour
    };
  }

  // Ausencia prolongada (> 15 min: horas, 72 h, 7 días, meses) -> Modo Cuidador Silencioso
  const hoursAway = elapsedMs / 3_600_000;
  let newlyBloomedName: string | null = null;

  for (const p of state.plants) {
    if (p.state === 'alive' || aliveBeforeIds.has(p.id)) {
      p.state = 'alive';
      p.causeOfDeath = null;
      p.discovered = true;
      p.water = Math.max(p.water, COMPASSIONATE_WATER_FLOOR);
      p.nutrients = Math.max(p.nutrients, COMPASSIONATE_NUTRIENTS_FLOOR);
      p.health = Math.max(p.health, COMPASSIONATE_HEALTH_FLOOR);

      // Crecimiento sereno en latencia suave
      const gentleGrowthDelta = Math.min(24, hoursAway * 1.1);
      p.growth = Math.min(100, p.growth + gentleGrowthDelta);
      const nextStage = computePlantStage(p.growth);
      if (nextStage > p.stage) {
        p.stage = nextStage;
      }
      if (p.stage === 4 && !p.bloomCounted) {
        p.bloomCounted = true;
        state.mind.bloomsTotal += 1;
        state.mind.confianza = Math.min(100, state.mind.confianza + 10);
        newlyBloomedName = p.species.name.toLowerCase();
      }
    }
  }

  // Vectorcito también aprendió un poquito cuidando con calma y recargó su batería
  state.mind.sabeAgua = Math.min(100, state.mind.sabeAgua + Math.min(8, Math.round(hoursAway * 0.4)));
  state.mind.sabeAbono = Math.min(100, state.mind.sabeAbono + Math.min(8, Math.round(hoursAway * 0.35)));
  updateGardenCapacity(state);

  state.bot.battery = Math.max(88, state.bot.battery);
  state.bot.carrying = null;
  state.bot.currentTask = null;
  state.bot.path = [];
  state.bot.goalTile = null;
  state.bot.linearSpeed = 0;
  state.bot.angularSpeed = 0;
  state.bot.state = 'idle';
  state.bot.idleWait = 0.6;
  state.presence.silentCaretakerRuns += 1;

  // Registrar presencia y emitir un único recuerdo cálido y sin reproches
  const arrival = registerPresenceArrival(state, nowMs, localHour, true);
  state.bot.dir = 1;
  state.bot.emotion = 'feliz';
  state.bot.emotionTimer = 3.2;

  if (newlyBloomedName) {
    appendDiary(
      state,
      `Día ${arrival.dayNumber}: cuidé el jardín con calma mientras descansabas y floreció la ${newlyBloomedName} 🌸`,
      'memory',
      nowMs
    );
  } else if (arrival.familiarHour) {
    appendDiary(
      state,
      `Día ${arrival.dayNumber}: qué gusto coincidir a nuestra hora tranquila. Mantuve las plantitas frescas y en paz 🌿`,
      'memory',
      nowMs
    );
  } else {
    appendDiary(
      state,
      `Día ${arrival.dayNumber}: me alegra compartir el escritorio contigo hoy. Cuidé el jardín a fuego lento mientras no estabas 🌱`,
      'memory',
      nowMs
    );
  }

  state.lastSavedAtMs = nowMs;

  const wiltedDuringAbsence = state.plants.filter(
    (p) => aliveBeforeIds.has(p.id) && p.state !== 'alive'
  ).length;

  return {
    elapsedMs,
    mode: 'silent_caretaker',
    wiltedDuringAbsence,
    bloomedDuringAbsence: Math.max(0, state.mind.bloomsTotal - bloomsBefore),
    dayNumber: arrival.dayNumber,
    familiarHour: arrival.familiarHour
  };
}
