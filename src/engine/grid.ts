import { DIRS } from './types.ts';
import type { GardenState, GridCoord, PlantState } from './types.ts';
import type { PRNG } from './prng.ts';

export function tileKey(x: number, y: number): string {
  return `${x},${y}`;
}

export function inBounds(gridSize: number, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < gridSize && y < gridSize;
}

export function isStationTile(state: GardenState, x: number, y: number): boolean {
  return Object.values(state.stations).some((s) => s.x === x && s.y === y);
}

export function getPlantAt(state: GardenState, x: number, y: number): PlantState | null {
  return state.plants.find((p) => p.x === x && p.y === y) ?? null;
}

export function hasZenStone(state: GardenState, x: number, y: number): boolean {
  return state.zenStones.includes(tileKey(x, y));
}

export function isWalkable(
  state: GardenState,
  x: number,
  y: number,
  allowGoal: GridCoord | null = null
): boolean {
  if (!inBounds(state.gridSize, x, y)) return false;
  if (allowGoal && x === allowGoal.x && y === allowGoal.y) return true;
  if (x === state.stations.dock.x && y === state.stations.dock.y) return true;
  if (isStationTile(state, x, y)) return false;
  if (hasZenStone(state, x, y)) return false;
  if (getPlantAt(state, x, y)) return false;
  return true;
}

/**
 * Búsqueda BFS de ruta más corta en cuadrícula ortogonal.
 */
export function findPath(
  state: GardenState,
  startX: number,
  startY: number,
  goalX: number,
  goalY: number,
  stopAdjacent = false
): GridCoord[] | null {
  if (startX === goalX && startY === goalY) return [];
  if (stopAdjacent && Math.abs(startX - goalX) + Math.abs(startY - goalY) === 1) {
    return [];
  }

  const queue: Array<{ x: number; y: number; path: GridCoord[] }> = [
    { x: startX, y: startY, path: [] }
  ];
  const visited = new Set<string>([tileKey(startX, startY)]);

  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const d of DIRS) {
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      const k = tileKey(nx, ny);
      if (visited.has(k)) continue;

      if (
        stopAdjacent &&
        Math.abs(nx - goalX) + Math.abs(ny - goalY) === 1 &&
        isWalkable(state, nx, ny)
      ) {
        return [...cur.path, { x: nx, y: ny }];
      }
      if (
        !stopAdjacent &&
        nx === goalX &&
        ny === goalY &&
        isWalkable(state, nx, ny, { x: goalX, y: goalY })
      ) {
        return [...cur.path, { x: nx, y: ny }];
      }
      if (!isWalkable(state, nx, ny)) continue;

      visited.add(k);
      queue.push({ x: nx, y: ny, path: [...cur.path, { x: nx, y: ny }] });
    }
  }
  return null;
}

/**
 * Encuentra la baldosa no explorada ALCANZABLE más cercana mediante BFS.
 * Corrige el caso borde del prototipo donde una baldosa no explorada aislada por
 * piedritas zen bloqueaba toda exploración ulterior.
 */
export function findNearestReachableUnexplored(
  state: GardenState
): { target: GridCoord; path: GridCoord[] } | null {
  const startX = state.bot.gx;
  const startY = state.bot.gy;
  const queue: Array<{ x: number; y: number; path: GridCoord[] }> = [
    { x: startX, y: startY, path: [] }
  ];
  const visited = new Set<string>([tileKey(startX, startY)]);

  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const d of DIRS) {
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      const k = tileKey(nx, ny);
      if (visited.has(k)) continue;
      if (!isWalkable(state, nx, ny)) continue;

      const nextPath = [...cur.path, { x: nx, y: ny }];
      if (!state.explored[ny]?.[nx]) {
        return { target: { x: nx, y: ny }, path: nextPath };
      }

      visited.add(k);
      queue.push({ x: nx, y: ny, path: nextPath });
    }
  }
  return null;
}

/**
 * Elige un lugar libre, aireado y alcanzable para sembrar una nueva semilla.
 */
export function choosePlantingSpot(
  state: GardenState,
  rng: PRNG
): { spot: GridCoord; path: GridCoord[] } | null {
  const candidates: Array<{ x: number; y: number; score: number; path: GridCoord[] }> = [];

  for (let y = 1; y < state.gridSize - 1; y++) {
    for (let x = 1; x < state.gridSize - 1; x++) {
      if (!isWalkable(state, x, y)) continue;

      let minDist = Infinity;
      for (const st of Object.values(state.stations)) {
        minDist = Math.min(minDist, Math.hypot(x - st.x, y - st.y));
      }
      for (const p of state.plants) {
        minDist = Math.min(minDist, Math.hypot(x - p.x, y - p.y));
      }

      if (minDist >= 2.0) {
        const path = findPath(state, state.bot.gx, state.bot.gy, x, y, true);
        if (path !== null) {
          candidates.push({ x, y, score: minDist + rng.next() * 0.8, path });
        }
      }
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.score - a.score);
  return { spot: { x: candidates[0].x, y: candidates[0].y }, path: candidates[0].path };
}

/**
 * Coloca o retira una piedrita zen de forma segura.
 * Corrige el caso borde del prototipo:
 * - Impide colocar sobre la baldosa actual (gx, gy) o el paso inmediato en curso (path[0]).
 * - Si intercepta cualquier nodo futuro de `bot.path`, recalcula la ruta activa al instante.
 */
export function toggleZenStone(
  state: GardenState,
  x: number,
  y: number
): 'added' | 'removed' | 'blocked' {
  if (!inBounds(state.gridSize, x, y)) return 'blocked';
  const k = tileKey(x, y);
  const idx = state.zenStones.indexOf(k);
  if (idx !== -1) {
    state.zenStones.splice(idx, 1);
    return 'removed';
  }

  if (isStationTile(state, x, y) || getPlantAt(state, x, y)) {
    return 'blocked';
  }
  if (x === state.bot.gx && y === state.bot.gy) {
    return 'blocked';
  }
  const immediateNext = state.bot.path[0];
  if (state.bot.state === 'moving' && immediateNext && immediateNext.x === x && immediateNext.y === y) {
    return 'blocked';
  }

  state.zenStones.push(k);

  // Si la nueva piedrita corta la ruta planificada (a partir de path[1]), recalcular desde path[0] o (gx, gy)
  const intersectsRemainingPath = state.bot.path.some((pt) => pt.x === x && pt.y === y);
  if (state.bot.state === 'moving' && intersectsRemainingPath && state.bot.currentTask) {
    const task = state.bot.currentTask;
    const anchor = immediateNext ?? { x: state.bot.gx, y: state.bot.gy };
    const stopAdjacent = task.type !== 'go_dock' && task.type !== 'explore';
    const rerouted = findPath(state, anchor.x, anchor.y, task.targetX, task.targetY, stopAdjacent);

    if (rerouted !== null) {
      state.bot.path = immediateNext ? [immediateNext, ...rerouted] : rerouted;
    } else {
      // Destino bloqueado: terminar limpiamente el paso inmediato y liberar la tarea
      state.bot.path = immediateNext ? [immediateNext] : [];
      state.bot.currentTask = null;
      state.bot.goalTile = null;
    }
  }

  return 'added';
}
