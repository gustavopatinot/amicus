import { DIRS } from './types.ts';
import type {
  BotTask,
  DiaryTone,
  DirectionIndex,
  GardenState,
  GridCoord,
  SimulationEffect
} from './types.ts';
import {
  choosePlantingSpot,
  findNearestReachableUnexplored,
  findPath,
  isWalkable
} from './grid.ts';
import { createPlant } from './plants.ts';
import type { PRNG } from './prng.ts';

export function computeDayNumber(firstMetAtMs: number, nowMs: number): number {
  const diff = Math.max(0, nowMs - firstMetAtMs);
  return Math.floor(diff / 86_400_000) + 1;
}

export function appendDiary(
  state: GardenState,
  text: string,
  tone: DiaryTone = 'normal',
  nowMs = state.lastSavedAtMs,
  maxEntries = 6
): void {
  const dayNumber = computeDayNumber(state.presence.firstMetAtMs, nowMs);
  const id = `d-${dayNumber}-${Math.round(state.simTime * 100)}-${state.diary.length}`;
  state.diary.unshift({
    id,
    text,
    tone,
    dayNumber,
    timestampMs: nowMs
  });
  if (state.diary.length > maxEntries) {
    state.diary.length = maxEntries;
  }
}

export function updateGardenCapacity(state: GardenState): void {
  const m = state.mind;
  const avgKnow = (m.sabeAgua + m.sabeAbono) * 0.5;
  if (avgKnow >= 82 && m.confianza >= 82) m.maxPlants = Math.max(m.maxPlants, 5);
  else if (avgKnow >= 66 && m.confianza >= 72) m.maxPlants = Math.max(m.maxPlants, 4);
  else if (avgKnow >= 50 && m.confianza >= 62) m.maxPlants = Math.max(m.maxPlants, 3);
  else if (avgKnow >= 34 && m.confianza >= 55) m.maxPlants = Math.max(m.maxPlants, 2);
}

export function revealAround(
  state: GardenState,
  cx: number,
  cy: number,
  radius: number,
  effects: SimulationEffect[],
  nowMs: number
): void {
  for (let y = 0; y < state.gridSize; y++) {
    for (let x = 0; x < state.gridSize; x++) {
      if (Math.hypot(x - cx, y - cy) <= radius) {
        state.explored[y][x] = true;
      }
    }
  }

  const checkStation = (
    st: { x: number; y: number },
    flag: 'knowsWater' | 'knowsFert' | 'knowsSeeds',
    msg: string
  ) => {
    if (!state.mind[flag] && Math.hypot(st.x - cx, st.y - cy) <= radius + 0.3) {
      state.mind[flag] = true;
      state.bot.emotion = 'aja';
      state.bot.emotionTimer = 1.6;
      effects.push({ type: 'bubble', text: '✨', color: '#13997f' });
      appendDiary(state, msg, 'joy', nowMs);
      effects.push({ type: 'sound', cue: 'discover' });
    }
  };

  checkStation(
    state.stations.water,
    'knowsWater',
    '¡Encontré una fuente de agua fresca! Quizá sirva para las plantas 💧'
  );
  checkStation(
    state.stations.fert,
    'knowsFert',
    'Descubrí un frasco de abono orgánico con aroma a tierra rica 🌿'
  );
  checkStation(
    state.stations.seeds,
    'knowsSeeds',
    '¡Un cuenco con semillas doradas! Algún día me animaré a sembrar una 🌾'
  );

  for (const p of state.plants) {
    if (!p.discovered && Math.hypot(p.x - cx, p.y - cy) <= radius + 0.25) {
      p.discovered = true;
      state.bot.emotion = 'aja';
      state.bot.emotionTimer = 1.8;
      effects.push({ type: 'bubble', text: '🌱', color: '#4e8a5c' });
      appendDiary(
        state,
        '¡Hola, pequeña plantita! Prometo aprender a cuidarte bien 🌱',
        'joy',
        nowMs
      );
      effects.push({ type: 'sound', cue: 'discover' });
    }
  }
}

export function startTask(
  state: GardenState,
  task: BotTask,
  path: GridCoord[],
  effects: SimulationEffect[],
  nowMs: number
): void {
  const b = state.bot;
  b.currentTask = task;
  b.path = path;
  b.goalTile = { x: task.targetX, y: task.targetY };
  if (b.path.length > 0) {
    b.state = 'moving';
  } else {
    completeCurrentTask(state, effects, nowMs);
  }
}

export function completeCurrentTask(
  state: GardenState,
  effects: SimulationEffect[],
  nowMs: number
): void {
  const b = state.bot;
  const m = state.mind;
  const task = b.currentTask;
  if (!task) {
    b.state = 'idle';
    return;
  }

  const dx = task.targetX - b.gx;
  const dy = task.targetY - b.gy;
  const faceDir = DIRS.findIndex((d) => d.dx === dx && d.dy === dy);
  if (faceDir !== -1) b.dir = faceDir as DirectionIndex;

  if (task.type === 'go_dock') {
    b.state = 'charging';
    b.emotion = 'durmiendo';
    b.currentTask = null;
    appendDiary(state, 'Ya estoy en mi base. Un descansito reparador... zZz', 'normal', nowMs);
  } else if (task.type === 'fetch_water') {
    b.carrying = 'water';
    b.state = 'acting';
    b.stateTimer = 0.7;
    b.emotion = 'cuidando';
    effects.push({ type: 'sound', cue: 'water_drops' });
    b.currentTask = null;
  } else if (task.type === 'fetch_fert') {
    b.carrying = 'fert';
    b.state = 'acting';
    b.stateTimer = 0.7;
    b.emotion = 'cuidando';
    effects.push({ type: 'sound', cue: 'fertilize' });
    b.currentTask = null;
  } else if (task.type === 'fetch_seed') {
    b.carrying = 'seed';
    b.state = 'acting';
    b.stateTimer = 0.75;
    b.emotion = 'orgulloso';
    effects.push({ type: 'sound', cue: 'soft_chirp' });
    b.currentTask = null;
  } else if (task.type === 'apply_resource') {
    const plant = state.plants.find((p) => p.id === task.plantId);
    if (plant && plant.state === 'alive') {
      if (b.carrying === 'water') {
        const needed = plant.water < 65;
        plant.water = Math.min(100, plant.water + 54);
        plant.health = Math.min(100, plant.health + 14);
        effects.push({
          type: 'particles',
          particleType: 'water',
          gx: plant.x,
          gy: plant.y,
          count: 9
        });
        effects.push({ type: 'sound', cue: 'water_drops' });
        if (needed) {
          m.sabeAgua = Math.min(100, m.sabeAgua + 12);
          m.confianza = Math.min(100, m.confianza + 8);
          b.emotion = 'feliz';
          b.emotionTimer = 1.6;
          appendDiary(
            state,
            '¡Sus hojitas se levantaron con el agua! Cada vez la entiendo mejor 💧',
            'joy',
            nowMs
          );
        } else {
          m.sabeAgua = Math.min(100, m.sabeAgua + 4);
          b.emotion = 'pensando';
          b.emotionTimer = 1.2;
          appendDiary(
            state,
            'Hmm, la tierra ya estaba húmeda... lo recordaré para la próxima 🤔',
            'normal',
            nowMs
          );
        }
      } else if (b.carrying === 'fert') {
        const needed = plant.nutrients < 65;
        plant.nutrients = Math.min(100, plant.nutrients + 56);
        plant.health = Math.min(100, plant.health + 10);
        effects.push({
          type: 'particles',
          particleType: 'fert',
          gx: plant.x,
          gy: plant.y,
          count: 9
        });
        effects.push({ type: 'sound', cue: 'fertilize' });
        if (needed) {
          m.sabeAbono = Math.min(100, m.sabeAbono + 14);
          m.confianza = Math.min(100, m.confianza + 8);
          b.emotion = 'feliz';
          b.emotionTimer = 1.6;
          appendDiary(
            state,
            'Un poquito de abono orgánico para que crezca fuerte 🌿',
            'joy',
            nowMs
          );
        } else {
          m.sabeAbono = Math.min(100, m.sabeAbono + 5);
          b.emotion = 'pensando';
          b.emotionTimer = 1.2;
          appendDiary(
            state,
            'Parece que hoy prefería agua en vez de abono... buena lección.',
            'normal',
            nowMs
          );
        }
      }
      updateGardenCapacity(state);
    }
    b.carrying = null;
    b.state = 'acting';
    b.stateTimer = 0.85;
    b.currentTask = null;
  } else if (task.type === 'plant_seed') {
    if (isWalkable(state, task.targetX, task.targetY)) {
      const newPlant = createPlant({
        id: state.nextPlantId++,
        x: task.targetX,
        y: task.targetY,
        water: 64,
        nutrients: 64,
        health: 100,
        growth: 6,
        discovered: true
      });
      state.plants.push(newPlant);
      effects.push({
        type: 'particles',
        particleType: 'fert',
        gx: task.targetX,
        gy: task.targetY,
        count: 8
      });
      effects.push({ type: 'sound', cue: 'discover' });
      b.emotion = 'orgulloso';
      b.emotionTimer = 2.0;
      appendDiary(
        state,
        `Sembré una nueva ${newPlant.species.name.toLowerCase()}. ¡Bienvenida al jardín! 🌱✨`,
        'joy',
        nowMs
      );
    }
    b.carrying = null;
    b.state = 'acting';
    b.stateTimer = 0.9;
    b.currentTask = null;
  } else if (task.type === 'grieve_plant') {
    b.state = 'grieving';
    b.stateTimer = 5.0;
    b.emotion = 'triste';
    b.emotionTimer = 5.2;
    effects.push({ type: 'sound', cue: 'sad_sigh' });
    const plant = state.plants.find((p) => p.id === task.plantId);
    if (plant) {
      const cause = plant.causeOfDeath === 'nutrients' ? 'abono' : 'agua';
      appendDiary(
        state,
        `Lo siento mucho, plantita... me faltó darte ${cause} a tiempo. Aprenderé de esto.`,
        'sad',
        nowMs
      );
    }
  } else if (task.type === 'admire') {
    // Micro-pausa de respiración/co-regulación junto a su plantita
    b.state = 'breathing';
    b.stateTimer = 2.2;
    b.emotion = 'feliz';
    b.emotionTimer = 2.2;
    b.currentTask = null;
  } else {
    b.state = 'idle';
    b.idleWait = 0.25;
    b.currentTask = null;
  }
}

export function decideNextTask(
  state: GardenState,
  rng: PRNG,
  effects: SimulationEffect[],
  nowMs: number,
  paused = false
): void {
  const b = state.bot;
  const m = state.mind;

  if (paused) {
    b.state = 'waiting';
    if (b.emotionTimer <= 0) b.emotion = 'observando';
    return;
  }

  // 1. Batería baja (< 28 %) -> volver a base de carga (0, 0)
  if (b.battery < 28) {
    if (b.gx === state.stations.dock.x && b.gy === state.stations.dock.y) {
      b.state = 'charging';
      b.emotion = 'durmiendo';
      appendDiary(
        state,
        'Regresé a mi base para descansar un ratito y recargar energías 🔋',
        'normal',
        nowMs
      );
      return;
    }
    const path = findPath(state, b.gx, b.gy, state.stations.dock.x, state.stations.dock.y, false);
    if (path !== null) {
      b.emotion = 'somnoliento';
      startTask(
        state,
        { type: 'go_dock', targetX: state.stations.dock.x, targetY: state.stations.dock.y },
        path,
        effects,
        nowMs
      );
      return;
    }
    // Si la base está rodeada por piedritas zen, recarga solar/reposo de emergencia sin bloquearse en 0%
    if (b.battery <= 4) {
      b.state = 'charging';
      b.emotion = 'durmiendo';
      return;
    }
  }

  // 2. ¿Hay alguna planta marchita? -> Acercarse y vivir el duelo
  const wilted = state.plants.find((p) => p.state === 'wilted');
  if (wilted) {
    const path = findPath(state, b.gx, b.gy, wilted.x, wilted.y, true);
    if (path !== null) {
      b.emotion = 'preocupado';
      startTask(
        state,
        { type: 'grieve_plant', targetX: wilted.x, targetY: wilted.y, plantId: wilted.id },
        path,
        effects,
        nowMs
      );
      return;
    }
  }

  // 3. Si ya lleva un recurso en su bracito, entregarlo (o liberarlo si ya no hay receptor válido)
  if (b.carrying === 'water' || b.carrying === 'fert') {
    const alive = state.plants.filter((p) => p.state === 'alive' && p.discovered);
    if (alive.length > 0) {
      alive.sort((a, c) =>
        b.carrying === 'water' ? a.water - c.water : a.nutrients - c.nutrients
      );
      const target = alive[0];
      const path = findPath(state, b.gx, b.gy, target.x, target.y, true);
      if (path !== null) {
        startTask(
          state,
          { type: 'apply_resource', targetX: target.x, targetY: target.y, plantId: target.id },
          path,
          effects,
          nowMs
        );
        return;
      }
    } else {
      b.carrying = null;
    }
  }

  if (b.carrying === 'seed') {
    const choice = choosePlantingSpot(state, rng);
    if (choice) {
      startTask(
        state,
        { type: 'plant_seed', targetX: choice.spot.x, targetY: choice.spot.y },
        choice.path,
        effects,
        nowMs
      );
      return;
    } else {
      b.carrying = null;
    }
  }

  // 4. ¿Hay plantas vivas conocidas que necesiten cuidado?
  const knownAlive = state.plants.filter((p) => p.state === 'alive' && p.discovered);
  if (knownAlive.length > 0) {
    const waterTrigger = 34 + (m.sabeAgua / 100) * 26;
    const fertTrigger = 30 + (m.sabeAbono / 100) * 24;

    const thirsty = [...knownAlive]
      .filter((p) => p.water < waterTrigger)
      .sort((a, c) => a.water - c.water)[0];
    const hungry = [...knownAlive]
      .filter((p) => p.nutrients < fertTrigger)
      .sort((a, c) => a.nutrients - c.nutrients)[0];

    if (thirsty && m.knowsWater) {
      const mistakeChance = Math.max(0, (50 - m.sabeAgua) / 140);
      if (m.knowsFert && rng.next() < mistakeChance) {
        const pFert = findPath(
          state,
          b.gx,
          b.gy,
          state.stations.fert.x,
          state.stations.fert.y,
          true
        );
        if (pFert !== null) {
          b.emotion = 'pensando';
          effects.push({ type: 'bubble', text: '?', color: '#6c7a96' });
          startTask(
            state,
            {
              type: 'fetch_fert',
              targetX: state.stations.fert.x,
              targetY: state.stations.fert.y,
              plantId: thirsty.id
            },
            pFert,
            effects,
            nowMs
          );
          return;
        }
      }
      const pWater = findPath(
        state,
        b.gx,
        b.gy,
        state.stations.water.x,
        state.stations.water.y,
        true
      );
      if (pWater !== null) {
        if (thirsty.water < 25) b.emotion = 'preocupado';
        startTask(
          state,
          {
            type: 'fetch_water',
            targetX: state.stations.water.x,
            targetY: state.stations.water.y,
            plantId: thirsty.id
          },
          pWater,
          effects,
          nowMs
        );
        return;
      }
    }

    if (hungry && m.knowsFert) {
      const pFert = findPath(
        state,
        b.gx,
        b.gy,
        state.stations.fert.x,
        state.stations.fert.y,
        true
      );
      if (pFert !== null) {
        startTask(
          state,
          {
            type: 'fetch_fert',
            targetX: state.stations.fert.x,
            targetY: state.stations.fert.y,
            plantId: hungry.id
          },
          pFert,
          effects,
          nowMs
        );
        return;
      }
    }
  }

  // 5. Sin plantas vivas y conoce semillas -> sembrar nueva vida con resiliencia
  if (state.plants.filter((p) => p.state === 'alive').length === 0 && m.knowsSeeds) {
    const pSeed = findPath(
      state,
      b.gx,
      b.gy,
      state.stations.seeds.x,
      state.stations.seeds.y,
      true
    );
    if (pSeed !== null) {
      b.emotion = 'resiliente';
      startTask(
        state,
        { type: 'fetch_seed', targetX: state.stations.seeds.x, targetY: state.stations.seeds.y },
        pSeed,
        effects,
        nowMs
      );
      return;
    }
  }

  // 6. Expansión autónoma del jardín
  const alivePlants = state.plants.filter((p) => p.state === 'alive');
  const allHealthy =
    alivePlants.length > 0 &&
    alivePlants.every((p) => p.water > 42 && p.nutrients > 35 && p.health > 75);
  if (
    m.knowsWater &&
    m.knowsFert &&
    m.knowsSeeds &&
    m.confianza >= 55 &&
    b.battery > 48 &&
    alivePlants.length < m.maxPlants &&
    allHealthy
  ) {
    const pSeed = findPath(
      state,
      b.gx,
      b.gy,
      state.stations.seeds.x,
      state.stations.seeds.y,
      true
    );
    if (pSeed !== null) {
      b.emotion = 'orgulloso';
      appendDiary(
        state,
        'Me siento más seguro cuidando el jardín... voy por una semilla nueva 🌾',
        'joy',
        nowMs
      );
      startTask(
        state,
        { type: 'fetch_seed', targetX: state.stations.seeds.x, targetY: state.stations.seeds.y },
        pSeed,
        effects,
        nowMs
      );
      return;
    }
  }

  // 7. Explorar zonas no descubiertas alcanzables del escritorio
  const reachableUnexplored = findNearestReachableUnexplored(state);
  if (reachableUnexplored && reachableUnexplored.path.length > 0) {
    startTask(
      state,
      {
        type: 'explore',
        targetX: reachableUnexplored.target.x,
        targetY: reachableUnexplored.target.y
      },
      reachableUnexplored.path,
      effects,
      nowMs
    );
    return;
  }

  // 8. Patrulla serena: visitar una plantita para respirar y observarla con cariño
  if (knownAlive.length > 0) {
    const pick = knownAlive[rng.int(knownAlive.length)];
    const path = findPath(state, b.gx, b.gy, pick.x, pick.y, true);
    if (path && path.length > 0) {
      startTask(
        state,
        { type: 'admire', targetX: pick.x, targetY: pick.y, plantId: pick.id },
        path,
        effects,
        nowMs
      );
      return;
    }
  }

  b.idleWait = 0.8;
}
