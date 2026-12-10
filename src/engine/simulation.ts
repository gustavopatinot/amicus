import {
  DEFAULT_GRID_SIZE,
  DEFAULT_STATIONS,
  DIRS,
  SCHEMA_VERSION
} from './types.ts';
import type {
  DirectionIndex,
  GardenState,
  SimulationEffect
} from './types.ts';
import { createPRNG } from './prng.ts';
import { createPlant, stepPlants } from './plants.ts';
import {
  appendDiary,
  completeCurrentTask,
  decideNextTask,
  revealAround,
  updateGardenCapacity
} from './mind.ts';
import { createInitialPresence } from './presence.ts';

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Diferencia angular mínima en [-π, π] usando módulo matemático real
 * (inmune a operandos negativos grandes).
 */
export function shortestAngleDiff(from: number, to: number): number {
  const twoPi = Math.PI * 2;
  const raw = (to - from) % twoPi;
  const wrapped = (raw + twoPi + Math.PI) % twoPi;
  return wrapped - Math.PI;
}

export interface CreateGardenOptions {
  nowMs?: number;
  seed?: number;
  localHour?: number;
}

export function createInitialGardenState(options: CreateGardenOptions = {}): GardenState {
  const nowMs = options.nowMs ?? 1_765_400_000_000;
  const seed = options.seed ?? 0x51a7c0de;
  const localHour = options.localHour ?? 10;
  const gridSize = DEFAULT_GRID_SIZE;

  const explored = Array.from({ length: gridSize }, () =>
    Array.from({ length: gridSize }, () => false)
  );

  const initialPlant = createPlant({
    id: 1,
    x: 4,
    y: 4,
    water: 58,
    nutrients: 55,
    health: 100,
    growth: 26,
    discovered: false
  });

  const state: GardenState = {
    schemaVersion: SCHEMA_VERSION,
    prngState: seed >>> 0,
    simTime: 0,
    nextPlantId: 2,
    gridSize,
    stations: structuredClone(DEFAULT_STATIONS),
    plants: [initialPlant],
    zenStones: [],
    explored,
    mind: {
      knowsDock: true,
      knowsWater: false,
      knowsFert: false,
      knowsSeeds: false,
      sabeAgua: 18,
      sabeAbono: 12,
      confianza: 25,
      maxPlants: 1,
      bloomsTotal: 0,
      lessonsTotal: 0
    },
    bot: {
      gx: 0,
      gy: 0,
      vx: 0,
      vy: 0,
      dir: 0,
      vAngle: 0,
      linearSpeed: 0,
      angularSpeed: 0,
      leftTreadPos: 0,
      rightTreadPos: 0,
      pitchTilt: 0,
      headTilt: 0,
      armAngle: 0,
      carrying: null,
      battery: 100,
      emotion: 'curioso',
      emotionTimer: 0,
      blinkTimer: 2.2,
      isBlinking: false,
      yawnTimer: 6.0,
      yawnAmount: 0,
      lookX: 0,
      lookY: 0,
      state: 'idle',
      stateTimer: 0,
      path: [],
      goalTile: null,
      currentTask: null,
      idleWait: 0.6
    },
    diary: [],
    presence: createInitialPresence(nowMs, localHour),
    weather: {
      lightMode: 'real',
      dayClock: 0.08,
      rainEnabled: false,
      rainIntensity: 0
    },
    lastSavedAtMs: nowMs
  };

  const initEffects: SimulationEffect[] = [];
  revealAround(state, 0, 0, 2.2, initEffects, nowMs);
  appendDiary(
    state,
    'Día 1: desperté en mi base. Qué tranquilo está el escritorio hoy... voy a explorar.',
    'normal',
    nowMs
  );

  return state;
}

export interface StepSimulationOptions {
  nowMs?: number;
  paused?: boolean;
  compassionateHealthFloor?: number | null;
}

/**
 * Avanza un paso determinista de simulación (`dt` en segundos).
 * Corrige el caso borde #3 del prototipo: si `paused === true`, `emotionTimer`
 * y `petted` continúan aterrizando suavemente hacia `'observando'` / `'waiting'`
 * en lugar de quedar congelados indefinidamente.
 */
export function stepSimulation(
  state: GardenState,
  dt: number,
  options: StepSimulationOptions = {}
): SimulationEffect[] {
  const effects: SimulationEffect[] = [];
  const b = state.bot;
  const paused = options.paused ?? false;
  const nowMs = options.nowMs ?? state.lastSavedAtMs + Math.round(dt * 1000);
  const rng = createPRNG(state.prngState);

  if (paused) {
    b.linearSpeed = 0;
    b.angularSpeed = 0;
    if (b.emotionTimer > 0) {
      b.emotionTimer = Math.max(0, b.emotionTimer - dt);
    }
    if (b.state === 'petted') {
      b.stateTimer -= dt;
      b.armAngle = Math.sin(state.simTime * 14) * 0.35 - 0.25;
      if (b.stateTimer <= 0) {
        b.state = 'waiting';
        b.armAngle = 0;
      }
    } else if (b.state !== 'waiting') {
      b.state = 'waiting';
    }
    if (b.emotionTimer <= 0 && b.state === 'waiting') {
      b.emotion = 'observando';
    }
    state.prngState = rng.getState();
    return effects;
  }

  state.simTime += dt;
  state.presence.totalPresenceSeconds += dt;
  state.lastSavedAtMs = nowMs;

  stepPlants(
    state,
    dt,
    effects,
    (text, tone) => appendDiary(state, text, tone, nowMs),
    () => updateGardenCapacity(state),
    options.compassionateHealthFloor ?? null
  );

  if (b.emotionTimer > 0) {
    b.emotionTimer -= dt;
    if (b.emotionTimer <= 0 && b.state !== 'charging' && b.state !== 'grieving') {
      b.emotion = b.battery < 28 ? 'somnoliento' : 'curioso';
    }
  }

  b.pitchTilt = lerp(b.pitchTilt, 0, Math.min(1, dt * 8));

  if (b.state === 'moving') {
    if (b.path.length === 0) {
      b.linearSpeed = 0;
      b.angularSpeed = 0;
      completeCurrentTask(state, effects, nowMs);
      state.prngState = rng.getState();
      return effects;
    }

    const next = b.path[0];
    const dx = next.x - b.vx;
    const dy = next.y - b.vy;
    const dist = Math.hypot(dx, dy);

    const stepDir = DIRS.findIndex(
      (d) => d.dx === Math.sign(next.x - b.gx) && d.dy === Math.sign(next.y - b.gy)
    );
    if (stepDir !== -1) b.dir = stepDir as DirectionIndex;

    const targetAngle = b.dir * (Math.PI / 2);
    const angleDiff = shortestAngleDiff(b.vAngle, targetAngle);

    if (Math.abs(angleDiff) > 0.14) {
      b.linearSpeed = 0;
      const turnRate = 5.2;
      const sign = Math.sign(angleDiff);
      b.vAngle += sign * Math.min(Math.abs(angleDiff), turnRate * dt);
      b.angularSpeed = sign * turnRate;
      b.leftTreadPos = (b.leftTreadPos + sign * dt * 16 + 100) % 10;
      b.rightTreadPos = (b.rightTreadPos - sign * dt * 16 + 100) % 10;
    } else {
      b.vAngle = targetAngle;
      b.angularSpeed = 0;
      const speed = 1.9;
      if (dist <= speed * dt + 0.02) {
        b.vx = next.x;
        b.vy = next.y;
        b.gx = next.x;
        b.gy = next.y;
        b.path.shift();
        b.battery = Math.max(0, b.battery - 0.55);
        revealAround(state, b.gx, b.gy, 2.55, effects, nowMs);
        if (b.path.length === 0) {
          b.linearSpeed = 0;
          b.pitchTilt = -0.06;
          completeCurrentTask(state, effects, nowMs);
        }
      } else {
        b.vx += (dx / dist) * speed * dt;
        b.vy += (dy / dist) * speed * dt;
        b.linearSpeed = speed;
        b.leftTreadPos = (b.leftTreadPos + speed * dt * 13 + 100) % 10;
        b.rightTreadPos = (b.rightTreadPos + speed * dt * 13 + 100) % 10;
      }
    }
    b.armAngle = lerp(b.armAngle, b.carrying ? -0.25 : 0.04, Math.min(1, dt * 8));
  } else if (b.state === 'acting') {
    b.linearSpeed = 0;
    b.angularSpeed = 0;
    const targetAngle = b.dir * (Math.PI / 2);
    b.vAngle += shortestAngleDiff(b.vAngle, targetAngle) * Math.min(1, dt * 10);
    b.stateTimer -= dt;
    b.armAngle = -0.58 * Math.sin(Math.max(0, b.stateTimer) * 4.5);
    if (b.stateTimer <= 0) {
      b.state = 'idle';
      b.armAngle = 0;
      b.idleWait = 0.2;
    }
  } else if (b.state === 'breathing') {
    // Micro-pausa de co-regulación lenta junto a una planta
    b.linearSpeed = 0;
    b.angularSpeed = 0;
    const targetAngle = b.dir * (Math.PI / 2);
    b.vAngle += shortestAngleDiff(b.vAngle, targetAngle) * Math.min(1, dt * 8);
    b.stateTimer -= dt;
    b.armAngle = -0.14 * Math.sin(state.simTime * (Math.PI * 2 * 0.25));
    if (b.stateTimer <= 0) {
      b.state = 'idle';
      b.armAngle = 0;
      b.idleWait = 0.45;
    }
  } else if (b.state === 'grieving') {
    b.linearSpeed = 0;
    b.angularSpeed = 0;
    b.armAngle = lerp(b.armAngle, 0.28, Math.min(1, dt * 4));
    b.stateTimer -= dt;
    if (b.stateTimer <= 0) {
      const task = b.currentTask;
      const idx = task ? state.plants.findIndex((p) => p.id === task.plantId) : -1;
      if (idx !== -1) {
        const dead = state.plants[idx];
        state.mind.lessonsTotal += 1;
        if (dead.causeOfDeath === 'nutrients') {
          state.mind.sabeAbono = Math.min(100, state.mind.sabeAbono + 26);
        } else {
          state.mind.sabeAgua = Math.min(100, state.mind.sabeAgua + 26);
        }
        state.mind.confianza = Math.max(20, state.mind.confianza - 14);
        if (state.plants.length > 1) {
          state.mind.maxPlants = Math.max(1, state.mind.maxPlants - 1);
        }
        state.plants.splice(idx, 1);
      }
      b.currentTask = null;
      b.emotion = 'resiliente';
      b.emotionTimer = 2.4;
      b.state = 'idle';
      b.idleWait = 0.4;
      appendDiary(
        state,
        'Guardé esta lección en mi memoria. Voy a cuidar mejor la próxima vida 🌱',
        'normal',
        nowMs
      );
    }
  } else if (b.state === 'charging') {
    b.linearSpeed = 0;
    b.angularSpeed = 0;
    b.battery = Math.min(100, b.battery + dt * 14);
    b.emotion = b.battery > 70 ? 'cargando' : 'durmiendo';
    if (b.emotion === 'durmiendo' && rng.next() < dt * 1.1) {
      effects.push({ type: 'bubble', text: 'zZz', color: '#6c7a96' });
    }
    if (b.battery >= 96) {
      b.state = 'idle';
      b.emotion = 'feliz';
      b.emotionTimer = 1.6;
      appendDiary(
        state,
        '¡Energía lista! Vuelvo a revisar cómo están mis plantitas ⚡',
        'joy',
        nowMs
      );
      effects.push({ type: 'sound', cue: 'soft_chirp' });
    }
  } else if (b.state === 'petted') {
    b.linearSpeed = 0;
    b.angularSpeed = 0;
    b.stateTimer -= dt;
    b.armAngle = Math.sin(state.simTime * 14) * 0.35 - 0.25;
    if (b.stateTimer <= 0) {
      b.state = 'idle';
      b.armAngle = 0;
    }
  } else {
    if (b.state === 'waiting') {
      b.state = 'idle';
      b.emotion = 'curioso';
    }
    b.linearSpeed = 0;
    b.angularSpeed = 0;
    b.armAngle = lerp(b.armAngle, b.carrying ? -0.22 : 0, Math.min(1, dt * 6));
    b.idleWait -= dt;
    if (b.idleWait <= 0) {
      decideNextTask(state, rng, effects, nowMs, false);
    }
  }

  state.prngState = rng.getState();
  return effects;
}

/**
 * Gesto opcional de acariciar o consolar a Vectorcito.
 */
export function petOrConsoleBot(
  state: GardenState,
  nowMs = state.lastSavedAtMs,
  paused = false
): SimulationEffect[] {
  const b = state.bot;
  const wasSad = b.state === 'grieving' || b.emotion === 'triste';
  b.emotion = wasSad ? 'resiliente' : 'mimado';
  b.emotionTimer = 2.4;

  if (wasSad) {
    state.mind.confianza = Math.min(100, state.mind.confianza + 6);
    appendDiary(
      state,
      'Gracias por quedarte conmigo... me siento mejor para volver a intentarlo 💙',
      'love',
      nowMs
    );
  } else {
    appendDiary(
      state,
      'Qué bonito sentir tu compañía aquí en el escritorio 💖',
      'love',
      nowMs
    );
  }

  if (!paused && b.state !== 'charging' && b.state !== 'waiting' && b.state !== 'grieving') {
    b.state = 'petted';
    b.stateTimer = 0.9;
  }

  return [
    { type: 'sound', cue: 'purr' },
    { type: 'particles', particleType: 'heart', atBot: true, count: 6 }
  ];
}

/**
 * Gesto opcional: brisa fresca de agua sobre la planta con menor hidratación.
 */
export function mistThirstiestPlant(
  state: GardenState,
  nowMs = state.lastSavedAtMs
): SimulationEffect[] {
  const alive = state.plants.filter((p) => p.state === 'alive');
  if (alive.length === 0) return [];
  alive.sort((a, b) => a.water - b.water);
  const target = alive[0];
  target.water = Math.min(100, target.water + 38);
  target.health = Math.min(100, target.health + 10);

  appendDiary(
    state,
    '¡Una brisa fresca de agua! Gracias por ayudar a nuestra plantita 💧',
    'joy',
    nowMs
  );

  return [
    { type: 'sound', cue: 'water_drops' },
    { type: 'particles', particleType: 'water', gx: target.x, gy: target.y, count: 8 }
  ];
}

/**
 * Gesto opcional de prueba pedagógica: sequía suave sobre una planta viva.
 */
export function applyGentleDrought(
  state: GardenState,
  nowMs = state.lastSavedAtMs
): SimulationEffect[] {
  const alive = state.plants.filter((p) => p.state === 'alive');
  if (alive.length === 0) return [];
  const p = alive[0];
  p.water = Math.max(4, p.water - 46);
  p.health = Math.max(20, p.health - 22);
  appendDiary(
    state,
    'El aire se siente muy seco de repente... debo revisar mis plantitas ☀️',
    'sad',
    nowMs
  );
  return [{ type: 'sound', cue: 'soft_chirp' }];
}
