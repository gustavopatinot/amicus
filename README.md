# Amicus · Tibi, Jardinerito de abrigo

> **Amicus** (*«Un amigo que nos apoya»*) y **Tibi** (*«Para ti»* en latín) — Compañero digital autónomo de abrigo con persistencia compasiva, memoria local de presencia y co-regulación sensorial.

**Tibi** es un pequeño jardinerito robótico sobre orugas que explora su escritorio isométrico, descubre estaciones de agua, abono orgánico y semillas, y aprende a cuidar la vida a su propio ritmo. Nace dentro del proyecto **Amicus** con principios explícitos de bienestar psicológico para ofrecer compañía serena en momentos de soledad o cansancio: sin rachas punitivas, sin notificaciones invasivas y funcionando **100 % en el dispositivo** (cero cuentas, cero nube, cero telemetría).

---

## Estructura Modular Dirigida por Contratos

```text
amicus/
├── .agent/
│   └── rules/
│       ├── architecture.md       # Separación estricta engine/render y tests obligatorios
│       ├── sensory-design.md     # Paleta cálida, orugas suaves, audio sin estridencias
│       └── wellbeing-ethics.md   # Reglas psicológicas para acompañamiento sano
├── AGENTS.md                     # Guía raíz para agentes de código
├── docs/
│   └── SPEC.md                   # Contrato formal de estados, especies, aprendizaje y reloj compasivo
├── prototype/
│   └── amicus_jardinero.html     # Referencia funcional viva original (inmutable)
├── public/
│   ├── manifest.webmanifest      # Manifiesto PWA instalable («Tibi · Amicus»)
│   ├── icon.svg                  # Ícono vectorial de Tibi
│   └── sw.js                     # Service Worker offline-first
├── src/
│   ├── main.ts                   # Raíz de composición
│   ├── engine/                   # Simulación pura, IA causal, Reloj Compasivo y memoria local
│   ├── render/                   # Canvas isométrico 2.5D, 14 expresiones IPS y clima local
│   ├── audio/                    # Web Audio generativo (orugas, gotas, arpegios y lluvia tenue)
│   ├── storage/                  # Persistencia local en IndexedDB + respaldo JSON validado
│   └── ui/                       # Panel calmo, modo «Solo observar» y «Puente exterior»
└── tests/
    ├── engine.spec.ts            # Pruebas deterministas de física, aprendizaje y casos borde
    ├── ethics.spec.ts            # Pruebas éticas ejecutables (ausencia 72h / 7d / 30d, cero culpa)
    └── storage.spec.ts           # Pruebas de persistencia IndexedDB y respaldos JSON
```

---

## Las Cinco Dimensiones de Bienestar

1. **Persistencia compasiva (`src/engine/clock.ts` + `src/storage/indexeddb.ts`):** El jardín persiste en IndexedDB ligado al reloj real con amortiguación de ausencia. Si no abres la app durante días o semanas, Tibi entra en **Modo Cuidador Silencioso** y mantiene las plantas sanas en latencia suave. Regresar siempre es un alivio, nunca un reproche.
2. **Memoria de presencia (`src/engine/presence.ts`):** Memoria episódica 100 % local que reconoce tu franja horaria habitual, hace que Tibi se gire hacia ti con calidez al volver y anota recuerdos fechados (*«Día N: ...»*) en su Diario Silencioso.
3. **Co-regulación sensorial (`src/render/weather.ts` + `src/audio/cozy-audio.ts`):** Luz ambiental sincronizada con la hora local real de tu habitación, lluvia tenue opcional en la ventana, micro-pausas de respiración lenta (`~0.14 Hz`) y modo **«Solo observar»** que oculta paneles numéricos.
4. **Ética y límites sanos (`.agent/rules/wellbeing-ethics.md` + `src/ui/outer-bridge.ts`):** Cero notificaciones push, cero rachas obligatorias y honestidad ontológica (compañero robótico digital de abrigo, nunca simulación engañosa de persona humana). Incluye un gesto opcional y discreto (**«Puente exterior»**) con micro-acciones hacia el mundo físico y líneas públicas de apoyo.
5. **Presencia de bajo consumo (`src/ui/calm-mode.ts` + PWA):** Instalable como PWA 100 % offline, con reducción automática de cuadros por segundo en reposo y suspensión limpia cuando la ventana pasa a segundo plano.

---

## Desarrollo y Verificación

Requiere **Node.js ≥ 22.6** (funciona incluso sin conexión a internet gracias al soporte nativo de TypeScript en Node 22, y delega automáticamente en Vite / `tsc` si se instalan `node_modules`).

```bash
# 1. Verificar contratos arquitectónicos, pureza de src/engine/, WCAG e inmutabilidad del prototipo
npm run typecheck

# 2. Ejecutar suite determinista del motor, pruebas éticas y pruebas de almacenamiento
npm test

# 3. Construir paquete estático offline en dist/
npm run build

# 4. Ejecutar validación integral (typecheck + test + build)
npm run verify

# 5. Iniciar servidor local de desarrollo (http://localhost:5173)
npm run dev
```

---

## Licencia

Distribuido bajo licencia [MIT](./LICENSE).
