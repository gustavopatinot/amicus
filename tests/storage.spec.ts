import { describe, it, expect } from './test-api.ts';
import {
  createInitialGardenState,
  reconcileAbsenceClock,
  stepSimulation
} from '../src/engine/index.ts';
import {
  exportGardenBackupJson,
  importGardenBackupJson,
  IndexedDBGardenStorage
} from '../src/storage/index.ts';

/**
 * Simulador minimalista en memoria de IDBFactory para probar el flujo completo
 * de `IndexedDBGardenStorage` (onupgradeneeded, transaction, get, put, delete)
 * en Node sin dependencias externas.
 */
function createMockIDBFactory(): IDBFactory {
  const databases = new Map<string, Map<string, Map<string, unknown>>>();

  return {
    open(name: string) {
      const req: Record<string, unknown> = {
        result: null,
        error: null,
        onupgradeneeded: null,
        onsuccess: null,
        onerror: null
      };

      queueMicrotask(() => {
        let stores = databases.get(name);
        const isNew = !stores;
        if (!stores) {
          stores = new Map();
          databases.set(name, stores);
        }

        const db = {
          objectStoreNames: {
            contains: (s: string) => stores!.has(s)
          },
          createObjectStore: (s: string) => {
            if (!stores!.has(s)) stores!.set(s, new Map());
            return {};
          },
          transaction: (storeName: string) => ({
            objectStore: () => {
              const map = stores!.get(storeName)!;
              return {
                get(key: string) {
                  const r: Record<string, unknown> = { result: undefined, onsuccess: null, onerror: null };
                  queueMicrotask(() => {
                    r.result = map.get(key) ? structuredClone(map.get(key)) : undefined;
                    if (typeof r.onsuccess === 'function') (r.onsuccess as () => void)();
                  });
                  return r;
                },
                put(val: unknown, key: string) {
                  const r: Record<string, unknown> = { onsuccess: null, onerror: null };
                  queueMicrotask(() => {
                    map.set(key, structuredClone(val));
                    if (typeof r.onsuccess === 'function') (r.onsuccess as () => void)();
                  });
                  return r;
                },
                delete(key: string) {
                  const r: Record<string, unknown> = { onsuccess: null, onerror: null };
                  queueMicrotask(() => {
                    map.delete(key);
                    if (typeof r.onsuccess === 'function') (r.onsuccess as () => void)();
                  });
                  return r;
                }
              };
            }
          })
        };

        req.result = db;
        if (isNew && typeof req.onupgradeneeded === 'function') {
          (req.onupgradeneeded as () => void)();
        }
        if (typeof req.onsuccess === 'function') {
          (req.onsuccess as () => void)();
        }
      });

      return req as unknown as IDBOpenDBRequest;
    }
  } as unknown as IDBFactory;
}

describe('Persistencia Compasiva y Respaldo JSON (src/storage)', () => {
  it('guarda, hidrata y limpia el jardín en IndexedDB + reconcilia ausencia de 5 días', async () => {
    const mockIdb = createMockIDBFactory();
    const storage = new IndexedDBGardenStorage(mockIdb);

    const t0 = 1_765_400_000_000;
    const state = createInitialGardenState({ seed: 777, nowMs: t0, localHour: 19 });
    for (let i = 0; i < 100; i++) stepSimulation(state, 0.1);

    await storage.save(state);

    const loaded = await storage.load();
    expect(loaded).toBeTruthy();
    expect(loaded?.mind.sabeAgua).toBe(state.mind.sabeAgua);

    // Al reabrir 5 días después, el Reloj Compasivo mantiene todas las plantas vivas
    const report = reconcileAbsenceClock(loaded!, t0 + 5 * 86_400_000, 19);
    expect(report.mode).toBe('silent_caretaker');
    expect(report.wiltedDuringAbsence).toBe(0);

    await storage.clear();
    const afterClear = await storage.load();
    expect(afterClear).toBeNull();
  });

  it('exporta e importa respaldo JSON validando esquema y saneando rangos numéricos', () => {
    const state = createInitialGardenState({ seed: 888, nowMs: 1_765_400_000_000 });
    state.mind.confianza = 140; // Fuera de rango intencional para probar saneamiento
    const json = exportGardenBackupJson(state, 1_765_400_050_000);
    const restored = importGardenBackupJson(json);

    expect(restored.schemaVersion).toBe(1);
    expect(restored.mind.confianza).toBe(100);
    expect(restored.plants.length).toBe(1);
  });

  it('rechaza respaldos JSON corruptos o con versión incompatible', () => {
    let failed = false;
    try {
      importGardenBackupJson('{"app":"amicus","schemaVersion":99,"garden":{}}');
    } catch {
      failed = true;
    }
    expect(failed).toBe(true);
  });
});
