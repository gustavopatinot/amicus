---
description: Contrato ético de bienestar emocional, cero culpa por ausencia, privacidad 100 % local y límites humanos saludables.
trigger: always_on
---

# Regla de Ética y Bienestar Emocional — Amicus

Amicus está diseñado para acompañar con ternura a personas que atraviesan momentos de soledad, cansancio, tristeza o convalecencia. Todo código y texto del proyecto debe cumplir cinco principios innegociables, verificados mediante pruebas unitarias en `tests/ethics.spec.ts`.

## 1. Persistencia Compasiva (Cero Culpa por Ausencia)
- Si la persona no abre la aplicación durante horas, días, semanas o meses, **ninguna planta puede morir ni deteriorarse a estado crítico por esa ausencia**.
- Pasado el umbral breve de presencia activa (`15 minutos`), el Reloj Compasivo (`src/engine/clock.ts`) activa el **Modo Cuidador Silencioso**: Tibi mantiene las plantas hidratadas, abonadas y sanas en latencia suave.
- **PROHIBIDO** cualquier texto de reproche, lástima manipuladora o culpa al regresar (ej. *«me dejaste solo»*, *«te extrañé demasiado»*, *«tus plantas sufrieron porque no viniste»*, *«perdiste tu racha»*). Regresar a Amicus siempre debe sentirse como un alivio sereno.

## 2. Contrato Anti-Manipulación (Cero Patrones Oscuros)
- **PROHIBIDO** solicitar permisos de notificaciones (`Notification.requestPermission`), emitir alertas intrusivas, implementar contadores de rachas diarias obligatorias (*streaks*), temporizadores FOMO, recompensas adictivas variables o bloqueos artificiales.
- Todas las acciones humanas en el jardín son **gestos opcionales**. Tibi es autónomo y capaz de sostener su jardín aunque la persona solo desee mirar en silencio.

## 3. Honestidad Ontológica (Sin Antropomorfismo Engañoso)
- Tibi (*«para ti»*, jardinerito de abrigo) se presenta siempre con honestidad como un **compañero digital autónomo** (pequeño robot jardinero sobre orugas), nunca como una persona humana, un terapeuta clínico ni un sustituto de vínculos humanos.
- El Diario Silencioso expresa observaciones breves, curiosas y botánicas en primera persona robótica/tierna, sin simular dependencia emocional hacia el usuario.

## 4. Privacidad Absoluta en el Dispositivo
- La memoria episódica de presencia (horarios habituales, número de días compartidos, entradas del diario y estado del jardín) vive **100 % en IndexedDB local** y en respaldos JSON controlados por la persona.
- **PROHIBIDO** añadir analíticas, telemetría, rastreadores, cuentas en la nube o peticiones HTTP con datos del usuario.

## 5. Puente Exterior Discreto y Respetuoso
- La interfaz incluye un acceso discreto y puramente voluntario (**«Puente exterior»**) pensado para días difíciles:
  - Ofrece micro-sugerencias amables orientadas al mundo físico real (abrir una ventana, beber agua fresca, sentir la luz natural, enviar un saludo breve a alguien cercano) sin tono imperativo.
  - Muestra información clara de líneas públicas de apoyo emocional/crisis (con opción de personalizar un contacto o línea local en el dispositivo), dejando explícito que pedir apoyo humano real es valioso.
