import type { GardenState } from '../engine/types.ts';
import { sanitizeGardenState, validateGardenState } from './backup.ts';

export const DB_NAME = 'amicus_garden_db';
export const DB_VERSION = 1;
export const STORE_NAME = 'snapshots';
export const PRIMARY_KEY = 'primary_garden';

export interface GardenStorageAdapter {
  load(): Promise<GardenState | null>;
  save(state: GardenState): Promise<void>;
  clear(): Promise<void>;
}

export class MemoryGardenStorage implements GardenStorageAdapter {
  private snapshot: GardenState | null = null;

  async load(): Promise<GardenState | null> {
    return this.snapshot ? structuredClone(this.snapshot) : null;
  }

  async save(state: GardenState): Promise<void> {
    this.snapshot = sanitizeGardenState(state);
  }

  async clear(): Promise<void> {
    this.snapshot = null;
  }
}

export class IndexedDBGardenStorage implements GardenStorageAdapter {
  private readonly idb: IDBFactory | null;
  private readonly fallback = new MemoryGardenStorage();
  private dbPromise: Promise<IDBDatabase> | null = null;

  constructor(customIdbFactory?: IDBFactory | null) {
    if (customIdbFactory !== undefined) {
      this.idb = customIdbFactory;
    } else {
      this.idb = typeof globalThis !== 'undefined' && 'indexedDB' in globalThis
        ? globalThis.indexedDB
        : null;
    }
  }

  private openDb(): Promise<IDBDatabase> {
    if (!this.idb) {
      return Promise.reject(new Error('IndexedDB unavailable'));
    }
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      const request = this.idb!.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('Failed opening IndexedDB'));
    });

    return this.dbPromise;
  }

  async load(): Promise<GardenState | null> {
    if (!this.idb) return this.fallback.load();
    try {
      const db = await this.openDb();
      const raw = await new Promise<unknown>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(PRIMARY_KEY);
        req.onsuccess = () => resolve(req.result ?? null);
        req.onerror = () => reject(req.error ?? new Error('Failed reading IndexedDB'));
      });
      if (!raw || !validateGardenState(raw)) return null;
      return sanitizeGardenState(raw);
    } catch {
      return this.fallback.load();
    }
  }

  async save(state: GardenState): Promise<void> {
    const clean = sanitizeGardenState(state);
    await this.fallback.save(clean);
    if (!this.idb) return;

    try {
      const db = await this.openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.put(clean, PRIMARY_KEY);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error ?? new Error('Failed writing IndexedDB'));
      });
    } catch {
      // Mantiene copia segura en `this.fallback` sin interrumpir la experiencia
    }
  }

  async clear(): Promise<void> {
    await this.fallback.clear();
    if (!this.idb) return;
    try {
      const db = await this.openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.delete(PRIMARY_KEY);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error ?? new Error('Failed clearing IndexedDB'));
      });
    } catch {
      // Ignorar si ya estaba limpio
    }
  }
}
