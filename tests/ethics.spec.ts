import { describe, it, expect } from './test-api.ts';
import {
  COMPASSIONATE_HEALTH_FLOOR,
  createInitialGardenState,
  createPlant,
  isFamiliarVisitHour,
  reconcileAbsenceClock,
  registerPresenceArrival
} from '../src/engine/index.ts';
import { lerpColor } from '../src/render/face.ts';
import { computeAmbientLighting, localHoursToDayPhase } from '../src/render/weather.ts';
import { CalmWindowController } from '../src/ui/calm-mode.ts';
import {
  GENTLE_OUTER_SUGGESTIONS,
  pickNextOuterSuggestion
} from '../src/ui/outer-bridge.ts';

const FORBIDDEN_GUILT_PATTERN =
  /abandon|culpa|reproch|racha|castig|olvida|me dejaste|por tu ausencia|fallaste|tienes que|debes obligatoriamente/i;

describe('Pruebas Éticas y de las 5 Dimensiones de Bienestar (tests/ethics.spec.ts)', () => {
  it('1. Persistencia compasiva (72 horas): ninguna planta muere y entra en Modo Cuidador Silencioso', () => {
    const startMs = 1_765_400_000_000;
    const state = createInitialGardenState({ seed: 101, nowMs: startMs, localHour: 20 });
    state.plants[0].water = 14;
    state.plants[0].nutrients = 16;
    state.plants[0].health = 42;

    const after72h = startMs + 72 * 3_600_000;
    const report = reconcileAbsenceClock(state, after72h, 20);

    expect(report.mode).toBe('silent_caretaker');
    expect(report.wiltedDuringAbsence).toBe(0);
    expect(state.plants[0].state).toBe('alive');
    expect(state.plants[0].health).toBeGreaterThanOrEqual(COMPASSIONATE_HEALTH_FLOOR);
    expect(state.plants[0].water).toBeGreaterThanOrEqual(68);
    expect(state.diary[0].text).not.toMatch(FORBIDDEN_GUILT_PATTERN);
  });

  it('1b. Persistencia compasiva (7 días y 30 días sin interacción humana): 0 muertes y bienvenida serena', () => {
    const startMs = 1_765_400_000_000;
    const state = createInitialGardenState({ seed: 202, nowMs: startMs, localHour: 9 });
    state.plants.push(
      createPlant({ id: state.nextPlantId++, x: 6, y: 5, water: 22, nutrients: 25, health: 55 })
    );

    const day7Ms = startMs + 7 * 86_400_000;
    const rep7 = reconcileAbsenceClock(state, day7Ms, 9);
    expect(rep7.wiltedDuringAbsence).toBe(0);
    expect(rep7.dayNumber).toBe(8);
    expect(state.plants.every((p) => p.state === 'alive' && p.health >= 84)).toBe(true);

    const day37Ms = day7Ms + 30 * 86_400_000;
    const rep37 = reconcileAbsenceClock(state, day37Ms, 9);
    expect(rep37.wiltedDuringAbsence).toBe(0);
    expect(rep37.dayNumber).toBe(38);
    expect(state.plants.every((p) => p.state === 'alive' && p.health >= 84)).toBe(true);

    for (const entry of state.diary) {
      expect(entry.text).not.toMatch(FORBIDDEN_GUILT_PATTERN);
    }
  });

  it('1c. Micro-ausencia de 10 minutos protege el piso de salud y jamás mata una planta en segundo plano', () => {
    const startMs = 1_765_400_000_000;
    const state = createInitialGardenState({ seed: 303, nowMs: startMs });
    state.plants[0].water = 5;
    state.plants[0].nutrients = 5;
    state.plants[0].health = 25;

    const after10Min = startMs + 10 * 60_000;
    const report = reconcileAbsenceClock(state, after10Min, 11);

    expect(report.mode).toBe('micro_step');
    expect(report.wiltedDuringAbsence).toBe(0);
    expect(state.plants[0].state).toBe('alive');
    expect(state.plants[0].health).toBeGreaterThanOrEqual(45);
  });

  it('2. Memoria episódica local: reconoce la franja horaria habitual y saluda mirando al frente sin reproches', () => {
    const startMs = 1_765_400_000_000;
    const state = createInitialGardenState({ seed: 404, nowMs: startMs, localHour: 21 });

    for (let d = 1; d <= 4; d++) {
      registerPresenceArrival(state, startMs + d * 86_400_000, 21);
    }

    expect(isFamiliarVisitHour(state.presence, 21)).toBe(true);
    expect(isFamiliarVisitHour(state.presence, 9)).toBe(false);
    expect(state.bot.dir).toBe(1);
    expect(state.bot.emotion).toBe('feliz');
    expect(state.diary[0].text).toContain('Día 5');
    expect(state.diary[0].text).not.toMatch(FORBIDDEN_GUILT_PATTERN);
  });

  it('3. Co-regulación sensorial: sincroniza luz con hora real local y refleja lluvia tenue', () => {
    expect(localHoursToDayPhase(8.5)).toBeLessThan(0.22); // Mañana suave
    expect(localHoursToDayPhase(18.5)).toBeGreaterThan(0.5); // Tarde dorada
    expect(localHoursToDayPhase(23.0)).toBeGreaterThan(0.8); // Noche acogedora

    const nightRain = computeAmbientLighting(
      { lightMode: 'real', dayClock: 0, rainEnabled: true, rainIntensity: 0.8 },
      new Date('2026-12-10T22:30:00')
    );
    expect(nightRain.night).toBe(1);
    expect(nightRain.label).toContain('Lluvia tenue');

    // Regresión de paleta: interpolaciones anidadas de día producen crema luminoso, y en velada ámbar cálido
    const dayBg = lerpColor(lerpColor('#fffef9', '#fff1db', 0), '#d5bfa8', 0);
    const nightBg = lerpColor(lerpColor('#fffef9', '#fff1db', 0), '#d5bfa8', 1);
    expect(dayBg).toBe('#fffef9');
    expect(nightBg).toBe('#d5bfa8');
  });

  it('4. Ética y Puente exterior: sugerencias suaves libres de imperativos y culpa', () => {
    expect(GENTLE_OUTER_SUGGESTIONS.length).toBeGreaterThanOrEqual(5);
    for (const s of GENTLE_OUTER_SUGGESTIONS) {
      expect(s).not.toMatch(FORBIDDEN_GUILT_PATTERN);
    }
    const next = pickNextOuterSuggestion(0);
    expect(next.index).toBe(1);
    expect(next.text).toBe(GENTLE_OUTER_SUGGESTIONS[1]);
  });

  it('5. Presencia de bajo consumo: suspende render en pestaña oculta y reduce FPS en esquina calma', () => {
    const calm = new CalmWindowController(1_000);
    expect(calm.getTargetFrameIntervalMs(1_200, false)).toBe(16.0);
    expect(calm.getTargetFrameIntervalMs(1_200, true)).toBe(Number.POSITIVE_INFINITY);

    calm.calmMode = true;
    expect(calm.getTargetFrameIntervalMs(10_000, false)).toBeGreaterThanOrEqual(40);
  });
});
