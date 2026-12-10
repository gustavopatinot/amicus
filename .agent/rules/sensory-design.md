---
description: Estética botánica cálida, cinemática continua sobre orugas, audio terapéutico sin estridencias y accesibilidad WCAG.
trigger: always_on
---

# Regla de Diseño Sensorial y Co-regulación — Amicus

## 1. Paleta Botánica Cálida y Sin Estridencias
- Mantener la armonía cromática orgánica definida en los tokens raíz:
  - Superficies crema/arena cálida (`#fcf8f0`, `#f0e6d5`, `#faf4ea`), madera suave y terracota (`#d47a5e`, `#d58e57`).
  - Acentos botánicos serenos: salvia (`#6b9e78`), menta luminosa del visor IPS (`#4be3c4` / `#5ef2d6`), cielo (`#5caee0`), ámbar (`#eab354`) y rosa suave (`#eb85a4`).
- **PROHIBIDO**: rojos puros de alarma (`#ff0000`), neones agresivos, fondos oscuros con púrpura estridente, parpadeos rápidos (`> 2 Hz`) o banners de advertencia ansiosos.

## 2. Cinemática Física y Ternura de Vectorcito
- **Tracción diferencial continua sobre orugas**: Vectorcito nunca se teletransporta entre baldosas. Primero gira suavemente sobre su eje moviendo las orugas en sentidos opuestos y luego avanza con rodaje sereno (`~1.9 baldosas/s`), leve cabeceo al frenar (`pitchTilt`) e inclinación expresiva de cabeza (`headTilt`).
- **Las 14 expresiones del Visor IPS** (`curioso`, `feliz`, `mimado`, `aja`, `cuidando`, `pensando`, `preocupado`, `triste`, `resiliente`, `orgulloso`, `somnoliento`, `durmiendo`, `cargando`, `observando`) deben conservar su geometría redondeada, parpadeo orgánico, bostezo ocasional en reposo y seguimiento ocular suave.
- **Co-regulación respiratoria**: En micro-pausas, carga o modo «Solo observar», el pulso lumínico y corporal debe oscilar a ritmo lento y calmante (`0.12 Hz` a `0.38 Hz`).

## 3. Audio Procedural Terapéutico
- Síntesis 100 % generativa mediante Web Audio API (sin archivos MP3 pesados ni llamadas externas).
- **Techo acústico estricto**: Ganancia máxima por voz `<= 0.065` (por debajo de `-23 dBFS`), envolventes con ataque suave (`>= 15 ms`) y caída exponencial natural.
- El murmullo de lluvia ambiental debe usar ruido filtrado pasa-bajos/pasa-banda cálido (`< 900 Hz`) a volumen susurrante (`<= 0.022`).
- Silenciado instantáneo con un clic y suspensión automática cuando la pestaña pasa a segundo plano (`document.hidden`).

## 4. Accesibilidad y Calma Visual
- **Nunca bloquear el zoom del usuario**: Prohibido `user-scalable=no` o `maximum-scale=1.0` en `<meta name="viewport">`.
- Etiquetar ambos `<canvas>` con `role="img"` y `aria-label` descriptivo, y mantener `aria-live="polite"` en el Diario Silencioso.
- El modo **«Solo observar»** (Ventana Calma) debe ocultar barras porcentuales y métricas técnicas con una transición suave, dejando únicamente el jardín vivo como un bonsái o acuario de escritorio.
