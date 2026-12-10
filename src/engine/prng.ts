/**
 * Generador pseudoaleatorio determinista Mulberry32 (32 bits).
 * Permite reproducir exactamente cualquier secuencia de simulación en Vitest
 * persistiendo `prngState` dentro de `GardenState`.
 */

export interface PRNG {
  next(): number;
  range(min: number, max: number): number;
  int(maxExclusive: number): number;
  getState(): number;
}

export function createPRNG(initialSeed = 0x51a7c0de): PRNG {
  let state = (initialSeed >>> 0) || 0x51a7c0de;

  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  return {
    next,
    range(min: number, max: number): number {
      return min + (max - min) * next();
    },
    int(maxExclusive: number): number {
      if (maxExclusive <= 1) return 0;
      return Math.floor(next() * maxExclusive);
    },
    getState(): number {
      return state >>> 0;
    }
  };
}
