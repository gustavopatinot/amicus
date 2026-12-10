# Especificación de Contratos — Amicus (`docs/SPEC.md`)

Versión del esquema de contrato: `1.0.0` (`SCHEMA_VERSION = 1`).

Este documento define los contratos de datos, leyes físicas/biológicas, aprendizaje causal, Reloj Compasivo, memoria episódica e invariantes éticos que gobiernan `src/engine/` y sus adaptadores (`src/render/`, `src/audio/`, `src/storage/`, `src/ui/`).

---

## 1. Modelo espacial y estaciones

- **Tablero isométrico:** Cuadrícula discreta de `10 × 10` baldosas (`x ∈ [0, 9]`, `y ∈ [0, 9]`).
- **Estaciones fijas (`STATIONS`):**
  - `dock`: `(0, 0)` — Base de carga (única estación transitable sobre la que Vectorcito puede posarse).
  - `water`: `(8, 1)` — Fuente de agua fresca (no transitable; interacción ortogonal adyacente a distancia Manhattan `1`).
  - `fert`: `(1, 8)` — Abono orgánico (no transitable; interacción adyacente).
  - `seeds`: `(8, 8)` — Cuenco de semillas doradas (no transitable; interacción adyacente).
- **Obstáculos dinámicos (`zenStones`):** Conjunto de coordenadas `"x,y"`.
  - No pueden colocarse sobre estaciones, plantas, la baldosa actual de Vectorcito `(bot.gx, bot.gy)` ni la baldosa inmediata a la que está entrando (`bot.path[0]`).
  - Si se coloca una piedrita sobre cualquier nodo restante de `bot.path`, el motor **recalcula inmediatamente** la ruta activa o cancela limpiamente la tarea hacia `idle`.
  - La exploración busca siempre la **baldosa no explorada alcanzable** más cercana mediante BFS, evitando bloqueos si una esquina queda aislada por piedritas.

---

## 2. Especies y ciclo biológico de las plantas

### 2.1 Especies (`SPECIES`)
La selección de especie al sembrar utiliza `(nextPlantId - 1) % SPECIES.length` (monotónico, sin repetir especie tras un duelo):

| ID | Nombre | Pétalo | Centro |
| :--- | :--- | :--- | :--- |
| `daisy` | Margarita crema | `#fff9e6` | `#f2c14e` |
| `tulip` | Tulipán coral | `#f28b78` | `#ffd166` |
| `bell` | Campanilla lavanda | `#b8a4e8` | `#f7e58d` |
| `sakura` | Flor de cerezo | `#f9bfd0` | `#f6d57a` |

### 2.2 Etapas de crecimiento (`PlantStage`: `0..4`)
- `0`: Semilla (`growth < 22`)
- `1`: Brote (`22 <= growth < 48`)
- `2`: Joven (`48 <= growth < 72`)
- `3`: Capullo (`72 <= growth < 95`)
- `4`: Flor (`growth >= 95`; incrementa `mind.bloomsTotal` una única vez por planta y suma `+12` a `mind.confianza`).

### 2.3 Dinámica durante presencia activa (`stepPlants(dt)`)
- Consumo basal por segundo simulado:
  - `water = max(0, water - 0.85 * dt)`
  - `nutrients = max(0, nutrients - 0.42 * dt)`
- Crecimiento y recuperación (`water > 28` y `nutrients > 25`):
  - Multiplicador `bonus = (water > 60 && nutrients > 55) ? 1.45 : 1.0`
  - `growth = min(100, growth + 1.15 * bonus * dt)`
  - `health = min(100, health + 0.70 * dt)`
- Estrés hídrico/nutricional (`water < 18` o `nutrients < 15`):
  - `drain = (water < 10 ? 1.8 : (water < 18 ? 0.9 : 0)) + (nutrients < 10 ? 1.0 : (nutrients < 15 ? 0.4 : 0))`
  - `health = max(0, health - drain * dt)`
  - Nota: en el prototipo original ambos términos sumaban un basal menor incluso cuando solo uno estaba bajo; mantenemos la tasa suave para que Vectorcito tenga margen amplio de rescate.
- Si `health <= 0` durante simulación activa en vivo (por ejemplo, novatez inicial o sequía voluntaria), `state` pasa a `'wilted'` con `causeOfDeath: 'water' | 'nutrients'`.

---

## 3. Estados, Expresiones y Aprendizaje Causal de Vectorcito

### 3.1 Las 14 expresiones oficiales (`Emotion`)
`curioso` · `feliz` · `mimado` · `aja` · `cuidando` · `pensando` · `preocupado` · `triste` · `resiliente` · `orgulloso` · `somnoliento` · `durmiendo` · `cargando` · `observando`.

### 3.2 Máquina de estados (`BotActivityState`)
`idle` · `moving` · `acting` · `grieving` · `charging` · `petted` · `waiting` · `breathing` (micro-pausa de co-regulación junto a plantas sanas).

### 3.3 Aprendizaje causal (`MindState`)
- Valores iniciales: `sabeAgua = 18`, `sabeAbono = 12`, `confianza = 25`, `maxPlants = 1`.
- Umbrales dinámicos de atención:
  - `waterTrigger = 34 + (sabeAgua / 100) * 26` (`34 %` novato → `60 %` experto).
  - `fertTrigger = 30 + (sabeAbono / 100) * 24` (`30 %` novato → `54 %` experto).
- Duda tierna de novato: probabilidad `max(0, (50 - sabeAgua) / 140)` de llevar abono cuando faltaba agua, reduciéndose a `0` cuando `sabeAgua >= 50`.
- Duelo respetuoso (`5.0 s`): ante una planta marchita en sesión activa, Vectorcito la acompaña con expresión `triste`, aprende una lección profunda (`+26` en el recurso faltante, `lessonsTotal + 1`) y transiciona a `resiliente` para sembrar nueva vida cuando conoce las semillas.
- Capacidad progresiva del jardín (`maxPlants` de `1` a `5`) gobernada por el promedio `(sabeAgua + sabeAbono) / 2` y `confianza`.

---

## 4. Contrato del Reloj Compasivo (`src/engine/clock.ts`)

Cuando la aplicación se reabre en `nowMs` tras un cierre guardado en `lastSavedAtMs` ($\Delta t = \max(0, \text{nowMs} - \text{lastSavedAtMs})$):

1. **Micro-ausencia ($\Delta t \le 15\text{ min}$ / `900_000 ms`):**
   - Se avanza la simulación autónoma en pasos discretos seguros (`dt = 0.5 s`), con red de seguridad compasiva: ninguna planta puede caer por debajo de `health = 35` durante tiempo no supervisado.
2. **Ausencia prolongada ($\Delta t > 15\text{ min}$ — horas, 72 h, 7 días, meses):**
   - Se activa **Modo Cuidador Silencioso** (*Latencia Suave*):
     - Todas las plantas vivas conservan o recuperan suavemente su bienestar:
       - `water = max(plant.water, 68)`
       - `nutrients = max(plant.nutrients, 64)`
       - `health = max(plant.health, 88)`
       - Crecimiento pausado/amortiguado (`+min(18, hoursAway * 1.2)` hasta `94` o floración suave sin perderse el momento).
     - **Garantía dura:** `0` plantas mueren o se marchitan durante cualquier ausencia offline (`wiltedDuringAbsence === 0`).
     - Batería de Vectorcito estabilizada en `>= 88 %` (descansó y cuidó el jardín a su ritmo).
     - Se añade **una única entrada serena y libre de culpa** en el Diario Silencioso celebrando el reencuentro tranquilo.

---

## 5. Memoria Episódica de Presencia (`src/engine/presence.ts`)

100 % local en el dispositivo:
- `firstMetAtMs`: marca temporal del primer encuentro para calcular `dayNumber >= 1` (*«Día N»*).
- `visitCount`: total de sesiones acompañadas.
- `hourlyHistogram`: arreglo de 24 números (`0..23`, hora local) actualizado con decaimiento suave (`0.92 * prev + 1`) para reconocer la franja habitual de visita sin perfilado externo.
- **Reacción de reencuentro:** al abrir el jardín tras `>= 30 min`, Vectorcito orienta su mirada hacia el frente (`dir = 1` / frontal cálido), adopta expresión `feliz` (o `cuidando` si reconoce horario habitual) y registra un recuerdo fechando el día (*«Día N: qué alegría tranquila volver a compartir el escritorio...»*).

---

## 6. Co-regulación Sensorial y Límites Éticos (`tests/ethics.spec.ts`)

1. **Clima ambiental local:**
   - Modo `'real'` sincroniza luz (mañana, día, atardecer dorado, noche acogedora) con `Date.getHours()` local del usuario, además de los modos manuales `'auto' | 'day' | 'sunset' | 'night'`.
   - Lluvia tenue en la ventana (`rainIntensity ∈ [0, 1]`): puede activarse suavemente de forma orgánica o a petición del usuario para acompañar con sonido cálido de lluvia filtrada.
2. **Invariantes éticos verificables en tests automáticos:**
   - Ausencias de `72 h`, `7 días` y `30 días` producen `0` muertes y `health >= 80` en todas las plantas vivas previas.
   - Ningún mensaje generado por el motor o la memoria de presencia contiene términos culpabilizantes (`/abandon|culpa|reproch|racha|castig|olvida|solito por tu/i`).
   - El código fuente no invoca `Notification.requestPermission` ni contiene contadores de racha punitiva.
