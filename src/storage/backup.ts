import { SCHEMA_VERSION } from '../engine/types.ts';
import type { GardenState } from '../engine/types.ts';

export interface GardenBackupEnvelope {
  app: 'amicus';
  schemaVersion: number;
  exportedAtMs: number;
  garden: GardenState;
}

export function clampNumber(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

export function validateGardenState(candidate: unknown): candidate is GardenState {
  if (!candidate || typeof candidate !== 'object') return false;
  const g = candidate as Partial<GardenState>;
  if (g.schemaVersion !== SCHEMA_VERSION) return false;
  if (typeof g.gridSize !== 'number' || g.gridSize < 4 || g.gridSize > 32) return false;
  if (!Array.isArray(g.plants) || !Array.isArray(g.diary) || !Array.isArray(g.zenStones)) {
    return false;
  }
  if (!g.bot || typeof g.bot.gx !== 'number' || typeof g.bot.gy !== 'number') return false;
  if (!g.mind || typeof g.mind.sabeAgua !== 'number' || typeof g.mind.confianza !== 'number') {
    return false;
  }
  if (
    !g.presence ||
    !Array.isArray(g.presence.hourlyHistogram) ||
    g.presence.hourlyHistogram.length !== 24
  ) {
    return false;
  }
  return true;
}

export function sanitizeGardenState(state: GardenState): GardenState {
  const copy = structuredClone(state);
  copy.bot.battery = clampNumber(copy.bot.battery, 0, 100, 100);
  copy.mind.sabeAgua = clampNumber(copy.mind.sabeAgua, 0, 100, 18);
  copy.mind.sabeAbono = clampNumber(copy.mind.sabeAbono, 0, 100, 12);
  copy.mind.confianza = clampNumber(copy.mind.confianza, 0, 100, 25);
  copy.mind.maxPlants = clampNumber(copy.mind.maxPlants, 1, 5, 1);

  for (const p of copy.plants) {
    p.water = clampNumber(p.water, 0, 100, 60);
    p.nutrients = clampNumber(p.nutrients, 0, 100, 60);
    p.health = clampNumber(p.health, 0, 100, 100);
    p.growth = clampNumber(p.growth, 0, 100, 10);
  }
  return copy;
}

export function exportGardenBackupJson(state: GardenState, nowMs = Date.now()): string {
  const envelope: GardenBackupEnvelope = {
    app: 'amicus',
    schemaVersion: SCHEMA_VERSION,
    exportedAtMs: nowMs,
    garden: sanitizeGardenState(state)
  };
  return JSON.stringify(envelope, null, 2);
}

export function importGardenBackupJson(rawJson: string): GardenState {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('El archivo de respaldo no es un JSON válido.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Estructura de respaldo vacía o inválida.');
  }

  const maybeEnvelope = parsed as Partial<GardenBackupEnvelope>;
  const candidate = maybeEnvelope.app === 'amicus' && maybeEnvelope.garden
    ? maybeEnvelope.garden
    : parsed;

  if (!validateGardenState(candidate)) {
    throw new Error('El respaldo no cumple el contrato de esquema de Amicus (v1).');
  }

  return sanitizeGardenState(candidate);
}
