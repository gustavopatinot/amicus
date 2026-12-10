# Guía para Agentes — Amicus (`Tibi · Jardinerito de abrigo`)

Bienvenido al repositorio de **Amicus** (*«Un amigo que nos apoya»*). Antes de proponer o editar código, lee y respeta las tres reglas activas del proyecto y el contrato formal:

1. **Arquitectura y pureza del motor:** [.agent/rules/architecture.md](./.agent/rules/architecture.md)
2. **Diseño sensorial y co-regulación:** [.agent/rules/sensory-design.md](./.agent/rules/sensory-design.md)
3. **Ética de acompañamiento y bienestar:** [.agent/rules/wellbeing-ethics.md](./.agent/rules/wellbeing-ethics.md)
4. **Contrato técnico de estados y fórmulas:** [docs/SPEC.md](./docs/SPEC.md)

## Invariantes Críticos
- **No tocar el prototipo:** `prototype/amicus_jardinero.html` es la referencia funcional viva. Nunca debe modificarse.
- **Motor puro (`src/engine/`):** Cero referencias a `window`, `document`, `Canvas`, `AudioContext` o `indexedDB`. Todo comportamiento del motor debe ser determinista mediante `PRNG` e inyección de reloj.
- **Pruebas éticas como pruebas unitarias:** Ningún cambio puede romper `tests/ethics.spec.ts` (cero muerte de plantas por ausencia del usuario, cero patrones oscuros, cero mensajes culpabilizantes).

## Comandos de Verificación
```bash
npm run typecheck   # Verificación estricta TypeScript (tsc --noEmit)
npm test            # Suite determinista y ética en Vitest
npm run build       # Construcción limpia de producción (Vite + PWA offline)
```
