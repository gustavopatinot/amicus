/**
 * Contratos formales del dominio Amicus (`docs/SPEC.md`).
 * Cero dependencias del navegador (puro y 100 % serializable a JSON/IndexedDB).
 */

export const SCHEMA_VERSION = 1;
export const DEFAULT_GRID_SIZE = 10;

export type DirectionIndex = 0 | 1 | 2 | 3;

export type Emotion =
  | 'curioso'
  | 'feliz'
  | 'mimado'
  | 'aja'
  | 'cuidando'
  | 'pensando'
  | 'preocupado'
  | 'triste'
  | 'resiliente'
  | 'orgulloso'
  | 'somnoliento'
  | 'durmiendo'
  | 'cargando'
  | 'observando';

export type BotActivityState =
  | 'idle'
  | 'moving'
  | 'acting'
  | 'grieving'
  | 'charging'
  | 'petted'
  | 'waiting'
  | 'breathing';

export type CarriedResource = 'water' | 'fert' | 'seed' | null;

export type PlantStage = 0 | 1 | 2 | 3 | 4;

export type SpeciesId = 'daisy' | 'tulip' | 'bell' | 'sakura';

export interface SpeciesSpec {
  id: SpeciesId;
  name: string;
  petal: string;
  center: string;
}

export interface GridCoord {
  x: number;
  y: number;
}

export interface PlantState {
  id: number;
  x: number;
  y: number;
  water: number;
  nutrients: number;
  health: number;
  growth: number;
  stage: PlantStage;
  species: SpeciesSpec;
  state: 'alive' | 'wilted';
  discovered: boolean;
  bloomCounted: boolean;
  causeOfDeath: 'water' | 'nutrients' | null;
}

export type TaskType =
  | 'go_dock'
  | 'grieve_plant'
  | 'apply_resource'
  | 'plant_seed'
  | 'fetch_water'
  | 'fetch_fert'
  | 'fetch_seed'
  | 'explore'
  | 'admire';

export interface BotTask {
  type: TaskType;
  targetX: number;
  targetY: number;
  plantId?: number;
}

export interface BotState {
  gx: number;
  gy: number;
  vx: number;
  vy: number;
  dir: DirectionIndex;
  vAngle: number;
  linearSpeed: number;
  angularSpeed: number;
  leftTreadPos: number;
  rightTreadPos: number;
  pitchTilt: number;
  headTilt: number;
  armAngle: number;
  carrying: CarriedResource;
  battery: number;
  emotion: Emotion;
  emotionTimer: number;
  blinkTimer: number;
  isBlinking: boolean;
  yawnTimer: number;
  yawnAmount: number;
  lookX: number;
  lookY: number;
  state: BotActivityState;
  stateTimer: number;
  path: GridCoord[];
  goalTile: GridCoord | null;
  currentTask: BotTask | null;
  idleWait: number;
}

export interface MindState {
  knowsDock: boolean;
  knowsWater: boolean;
  knowsFert: boolean;
  knowsSeeds: boolean;
  sabeAgua: number;
  sabeAbono: number;
  confianza: number;
  maxPlants: number;
  bloomsTotal: number;
  lessonsTotal: number;
}

export type DiaryTone = 'normal' | 'sad' | 'joy' | 'love' | 'memory';

export interface DiaryEntry {
  id: string;
  text: string;
  tone: DiaryTone;
  dayNumber: number;
  timestampMs: number;
}

export interface PresenceMemory {
  firstMetAtMs: number;
  lastSeenAtMs: number;
  lastVisitGreetedAtMs: number;
  visitCount: number;
  totalPresenceSeconds: number;
  hourlyHistogram: number[]; // 24 franjas horarias locales (0..23)
  silentCaretakerRuns: number;
}

export type LightMode = 'real' | 'auto' | 'day' | 'sunset' | 'night';

export interface WeatherState {
  lightMode: LightMode;
  dayClock: number;
  rainEnabled: boolean;
  rainIntensity: number;
}

export type StationKey = 'dock' | 'water' | 'fert' | 'seeds';

export interface StationSpec {
  x: number;
  y: number;
  label: string;
}

export interface GardenState {
  schemaVersion: number;
  prngState: number;
  simTime: number;
  nextPlantId: number;
  gridSize: number;
  stations: Record<StationKey, StationSpec>;
  plants: PlantState[];
  zenStones: string[];
  explored: boolean[][];
  mind: MindState;
  bot: BotState;
  diary: DiaryEntry[];
  presence: PresenceMemory;
  weather: WeatherState;
  lastSavedAtMs: number;
}

export type AudioCue =
  | 'discover'
  | 'water_drops'
  | 'fertilize'
  | 'sad_sigh'
  | 'purr'
  | 'soft_chirp';

export type ParticleType = 'heart' | 'water' | 'fert' | 'sparkle';

export type SimulationEffect =
  | { type: 'sound'; cue: AudioCue }
  | { type: 'particles'; particleType: ParticleType; gx?: number; gy?: number; atBot?: boolean; count: number }
  | { type: 'bubble'; text: string; color: string };

export const DIRS: ReadonlyArray<{ dx: number; dy: number }> = [
  { dx: 1, dy: 0 },
  { dx: 0, dy: 1 },
  { dx: -1, dy: 0 },
  { dx: 0, dy: -1 }
];

export const SPECIES: ReadonlyArray<SpeciesSpec> = [
  { id: 'daisy', name: 'Margarita crema', petal: '#fff9e6', center: '#f2c14e' },
  { id: 'tulip', name: 'Tulipán coral', petal: '#f28b78', center: '#ffd166' },
  { id: 'bell', name: 'Campanilla lavanda', petal: '#b8a4e8', center: '#f7e58d' },
  { id: 'sakura', name: 'Flor de cerezo', petal: '#f9bfd0', center: '#f6d57a' }
];

export const STAGE_NAMES: ReadonlyArray<string> = [
  'Semilla',
  'Brote',
  'Joven',
  'Capullo',
  'Flor'
];

export const DEFAULT_STATIONS: Record<StationKey, StationSpec> = {
  dock: { x: 0, y: 0, label: 'Base de carga' },
  water: { x: 8, y: 1, label: 'Fuente de agua' },
  fert: { x: 1, y: 8, label: 'Abono orgánico' },
  seeds: { x: 8, y: 8, label: 'Semillas' }
};
