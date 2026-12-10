---
description: Separación estricta engine/render, inmutabilidad del prototipo y pruebas obligatorias antes de cualquier entrega.
trigger: always_on
---

# Regla de Arquitectura — Amicus

## 1. Referencia Funcional Viva (Inmutable)
- El archivo `prototype/amicus_jardinero.html` es el **oráculo histórico y sensorial** del proyecto.
- **PROHIBIDO** editar, formatear o eliminar `prototype/amicus_jardinero.html`. Antes de cada commit o PR, `git diff prototype/amicus_jardinero.html` debe estar completamente vacío.

## 2. Separación Estricta de Capas Dirigida por Contratos
- **`docs/SPEC.md`** es la fuente de verdad de estados, fórmulas biológicas, aprendizaje causal, reloj compasivo e invariantes éticos. Todo cambio de dominio actualiza primero `docs/SPEC.md` y `src/engine/types.ts`.
- **`src/engine/` (Núcleo Puro y Determinista)**:
  - **PROHIBIDO** importar o referenciar `window`, `document`, `HTMLElement`, `HTMLCanvasElement`, `CanvasRenderingContext2D`, `AudioContext`, `indexedDB`, `localStorage` o `navigator` dentro de `src/engine/`.
  - Toda aleatoriedad debe pasar por el generador determinista `PRNG` (`src/engine/prng.ts`) y todo tiempo real por parámetros explícitos (`nowMs: number`, `dt: number`) para garantizar pruebas 100 % reproducibles en Node/Vitest.
  - La simulación emite `SimulationEffect[]` declarativos (sonidos, partículas, burbujas, guardado) en lugar de ejecutar efectos secundarios directos.
- **`src/render/` (Proyección Visual)**:
  - Lee `GardenState` y estado visual efímero sin mutar reglas biológicas ni de aprendizaje.
- **`src/audio/` (Síntesis Web Audio)**:
  - Consume eventos acústicos declarativos; tolera entornos sin `AudioContext` sin lanzar excepciones.
- **`src/storage/` (Persistencia Local)**:
  - Encapsula IndexedDB y exportación/importación JSON con validación de esquema (`schemaVersion`) y degradación elegante en memoria si IndexedDB no está disponible.
- **`src/ui/` (Interfaz Calma)**:
  - Vanilla TypeScript + Vanilla CSS. Prohibido introducir frameworks pesados o librerías de telemetría externa.

## 3. Verificación Obligatoria por Tarea
Ninguna tarea se considera terminada sin ejecutar y pasar en verde:
1. `npm run typecheck` (`tsc --noEmit` sin errores en modo `strict`).
2. `npm test` (Vitest: pruebas de motor `tests/engine.spec.ts`, pruebas éticas `tests/ethics.spec.ts` y persistencia `tests/storage.spec.ts`).
3. `npm run build` (empaquetado limpio de producción en Vite).
4. Comprobación de que ningún archivo de `src/engine/` contiene referencias a APIs del DOM/navegador.
