import { describe, it, expect } from './test-api.ts';
import {
  createInitialGardenState,
  createPlant,
  findNearestReachableUnexplored,
  mistThirstiestPlant,
  petOrConsoleBot,
  selectSpeciesForPlantId,
  shortestAngleDiff,
  stepSimulation,
  toggleZenStone
} from '../src/engine/index.ts';

describe('Motor puro de Amicus (src/engine)', () => {
  it('es 100 % determinista dada la misma semilla PRNG', () => {
    const g1 = createInitialGardenState({ seed: 123456, nowMs: 1_700_000_000_000 });
    const g2 = createInitialGardenState({ seed: 123456, nowMs: 1_700_000_000_000 });

    for (let i = 0; i < 400; i++) {
      stepSimulation(g1, 0.1);
      stepSimulation(g2, 0.1);
    }

    expect(g1.bot.vx).toBe(g2.bot.vx);
    expect(g1.bot.vy).toBe(g2.bot.vy);
    expect(g1.mind).toEqual(g2.mind);
    expect(g1.plants).toEqual(g2.plants);
  });

  it('explora autónomamente el escritorio, descubre estaciones y cuida la planta inicial', () => {
    const state = createInitialGardenState({ seed: 42, nowMs: 1_700_000_000_000 });

    // Simular ~160 segundos a pasos de 0.1s
    for (let i = 0; i < 1600; i++) {
      stepSimulation(state, 0.1);
    }

    expect(state.mind.knowsWater).toBe(true);
    expect(state.mind.knowsFert).toBe(true);
    expect(state.mind.knowsSeeds).toBe(true);
    expect(state.plants[0].discovered).toBe(true);
    expect(state.mind.sabeAgua).toBeGreaterThan(18);
  });

  it('recalcula la ruta activa al colocar una piedrita zen e impide pisar path[0] (caso borde #1)', () => {
    const state = createInitialGardenState({ seed: 99, nowMs: 1_700_000_000_000 });

    // Avanzar hasta que esté en movimiento con ruta de al menos 3 pasos
    for (let i = 0; i < 60 && state.bot.path.length < 3; i++) {
      stepSimulation(state, 0.1);
    }
    expect(state.bot.state).toBe('moving');
    expect(state.bot.path.length).toBeGreaterThanOrEqual(2);

    const immediateStep = state.bot.path[0];
    // No debe permitir bloquear el paso inmediato al que ya está entrando
    expect(toggleZenStone(state, immediateStep.x, immediateStep.y)).toBe('blocked');

    // Sí debe permitir bloquear un nodo futuro (path[1]) y recalcular sin incluir ese nodo
    const futureNode = state.bot.path[1];
    const result = toggleZenStone(state, futureNode.x, futureNode.y);
    expect(result).toBe('added');
    const stillContainsBlocked = state.bot.path.some(
      (pt) => pt.x === futureNode.x && pt.y === futureNode.y
    );
    expect(stillContainsBlocked).toBe(false);
  });

  it('continúa explorando otras zonas cuando la baldosa no explorada más cercana queda encerrada (caso borde #2)', () => {
    const state = createInitialGardenState({ seed: 7, nowMs: 1_700_000_000_000 });
    // Marcar casi todo explorado excepto (3, 0) encerrada por piedritas y (9, 9) libre
    for (let y = 0; y < state.gridSize; y++) {
      for (let x = 0; x < state.gridSize; x++) {
        state.explored[y][x] = true;
      }
    }
    state.explored[0][3] = false; // Muy cerca de (0, 0), distancia 3
    state.explored[9][9] = false; // Lejos de (0, 0), distancia ~12.7

    // Encerrar (3, 0) con piedritas en (2, 0), (4, 0) y (3, 1)
    state.zenStones.push('2,0', '4,0', '3,1');

    const found = findNearestReachableUnexplored(state);
    expect(found).toBeTruthy();
    expect(found?.target).toEqual({ x: 9, y: 9 });
  });

  it('descuenta emotionTimer suavemente durante la pausa tras acariciar a Vectorcito (caso borde #3)', () => {
    const state = createInitialGardenState({ seed: 11, nowMs: 1_700_000_000_000 });
    stepSimulation(state, 0.1, { paused: true });
    expect(state.bot.state).toBe('waiting');
    expect(state.bot.emotion).toBe('observando');

    petOrConsoleBot(state, state.lastSavedAtMs, true);
    expect(state.bot.emotion).toBe('mimado');
    expect(state.bot.emotionTimer).toBeGreaterThan(2.0);

    // Avanzar 3 segundos mientras sigue en pausa
    for (let i = 0; i < 30; i++) {
      stepSimulation(state, 0.1, { paused: true });
    }
    expect(state.bot.emotionTimer).toBe(0);
    expect(state.bot.emotion).toBe('observando');
  });

  it('rota especies de forma monotónica por ID sin repetir especie tras un duelo (caso borde #4)', () => {
    const s1 = selectSpeciesForPlantId(1);
    const s2 = selectSpeciesForPlantId(2);
    const s3 = selectSpeciesForPlantId(3);
    const s4 = selectSpeciesForPlantId(4);

    expect(s1.id).toBe('daisy');
    expect(s2.id).toBe('tulip');
    expect(s3.id).toBe('bell');
    expect(s4.id).toBe('sakura');

    // Incluso si plants.length vuelve a 0 tras retirar una planta marchita, nextPlantId = 2 produce tulip
    const secondPlant = createPlant({ id: 2, x: 5, y: 5 });
    expect(secondPlant.species.id).toBe('tulip');
  });

  it('vive el duelo con respeto cuando una planta se marchita en vivo y aprende una lección fuerte (+26)', () => {
    const state = createInitialGardenState({ seed: 21, nowMs: 1_700_000_000_000 });
    state.mind.knowsSeeds = true;
    state.plants[0].discovered = true;
    state.plants[0].water = 0;
    state.plants[0].health = 0.2;

    const initialWaterKnow = state.mind.sabeAgua;

    // Simular tiempo suficiente para que se marchite, Vectorcito llegue, viva el duelo de 5s y siembre otra
    for (let i = 0; i < 450; i++) {
      stepSimulation(state, 0.1);
    }

    expect(state.mind.lessonsTotal).toBe(1);
    expect(state.mind.sabeAgua).toBeGreaterThanOrEqual(initialWaterKnow + 26);
  });

  it('calcula shortestAngleDiff en [-π, π] incluso para ángulos negativos grandes', () => {
    const diff = shortestAngleDiff(-Math.PI * 7.5, 0);
    expect(Math.abs(diff)).toBeLessThanOrEqual(Math.PI + 1e-9);
  });

  it('permite hidratar con brisa de agua opcional la planta más sedienta', () => {
    const state = createInitialGardenState({ seed: 5 });
    state.plants[0].water = 20;
    const effects = mistThirstiestPlant(state);
    expect(state.plants[0].water).toBe(58);
    expect(effects.length).toBe(2);
  });
});
