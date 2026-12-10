import { SPECIES } from './types.ts';
import type {
  GardenState,
  PlantStage,
  PlantState,
  SimulationEffect
} from './types.ts';

export function computePlantStage(growth: number): PlantStage {
  if (growth >= 95) return 4;
  if (growth >= 72) return 3;
  if (growth >= 48) return 2;
  if (growth >= 22) return 1;
  return 0;
}

/**
 * Selecciona especie usando el identificador monotónico (`plantId - 1`) para
 * garantizar rotación de especies incluso si una planta previa murió.
 */
export function selectSpeciesForPlantId(plantId: number) {
  const index = Math.max(0, plantId - 1) % SPECIES.length;
  return SPECIES[index];
}

export function createPlant(params: {
  id: number;
  x: number;
  y: number;
  water?: number;
  nutrients?: number;
  health?: number;
  growth?: number;
  discovered?: boolean;
}): PlantState {
  const growth = params.growth ?? 6;
  return {
    id: params.id,
    x: params.x,
    y: params.y,
    water: params.water ?? 64,
    nutrients: params.nutrients ?? 64,
    health: params.health ?? 100,
    growth,
    stage: computePlantStage(growth),
    species: selectSpeciesForPlantId(params.id),
    state: 'alive',
    discovered: params.discovered ?? true,
    bloomCounted: false,
    causeOfDeath: null
  };
}

/**
 * Avanza la biología de todas las plantas vivas durante `dt` segundos.
 * Si `compassionateFloor` está definido (p. ej. micro-ausencia offline),
 * la salud nunca cae por debajo de ese piso seguro.
 */
export function stepPlants(
  state: GardenState,
  dt: number,
  effects: SimulationEffect[],
  addDiaryFn: (text: string, tone: 'joy' | 'normal' | 'sad' | 'love' | 'memory') => void,
  updateCapacityFn: () => void,
  compassionateFloor: number | null = null
): void {
  for (const p of state.plants) {
    if (p.state !== 'alive') continue;

    p.water = Math.max(0, p.water - dt * 0.85);
    p.nutrients = Math.max(0, p.nutrients - dt * 0.42);

    if (p.water > 28 && p.nutrients > 25) {
      const bonus = p.water > 60 && p.nutrients > 55 ? 1.45 : 1.0;
      p.growth = Math.min(100, p.growth + dt * 1.15 * bonus);
      p.health = Math.min(100, p.health + dt * 0.7);
    }

    if (p.water < 18 || p.nutrients < 15) {
      const waterDrain = p.water < 10 ? 1.8 : p.water < 18 ? 0.9 : 0;
      const nutrDrain = p.nutrients < 10 ? 1.0 : p.nutrients < 15 ? 0.4 : 0;
      const floor = compassionateFloor ?? 0;
      p.health = Math.max(floor, p.health - dt * (waterDrain + nutrDrain));
    }

    const newStage = computePlantStage(p.growth);
    if (newStage > p.stage) {
      p.stage = newStage;
      if (p.stage === 4 && !p.bloomCounted) {
        p.bloomCounted = true;
        state.mind.bloomsTotal += 1;
        state.mind.confianza = Math.min(100, state.mind.confianza + 12);
        updateCapacityFn();
        state.bot.emotion = 'orgulloso';
        state.bot.emotionTimer = 2.2;
        effects.push({
          type: 'particles',
          particleType: 'sparkle',
          gx: p.x,
          gy: p.y,
          count: 10
        });
        effects.push({ type: 'sound', cue: 'discover' });
        addDiaryFn(
          `¡Floreció nuestra ${p.species.name.toLowerCase()}! Qué alegría verla abrirse 🌸`,
          'joy'
        );
      }
    }

    if (p.health <= 0 && compassionateFloor === null) {
      p.state = 'wilted';
      p.causeOfDeath = p.water <= p.nutrients ? 'water' : 'nutrients';
    }
  }
}
