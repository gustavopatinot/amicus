/**
 * «Puente exterior»: gesto discreto, voluntario y no invasivo pensado para días difíciles.
 * Respeta `.agent/rules/wellbeing-ethics.md`:
 * - Reconoce con honestidad que Tibi es un pequeño robot digital de abrigo y no reemplaza
 *   el cuidado ni el vínculo humano real.
 * - Sugiere micro-acciones físicas suaves sin tono imperativo.
 * - Permite anotar un contacto o línea de apoyo local guardada 100 % en el dispositivo.
 */

export const GENTLE_OUTER_SUGGESTIONS: ReadonlyArray<string> = [
  'Abrir un poco la ventana durante un minuto para sentir la temperatura real del aire.',
  'Beber despacio un vaso de agua fresca y soltar la tensión de los hombros.',
  'Mirar un árbol, una nube o un tejado lejano fuera de la pantalla durante cinco respiraciones.',
  'Enviar un saludo breve y sin presión («pensé en ti, espero que tengas una tarde tranquila») a alguien cercano.',
  'Acercarte unos minutos a una fuente de luz natural o estirar suavemente las manos y el cuello.',
  'Preparar una bebida tibia y saborearla sin prisa lejos del teclado.'
];

const LOCAL_CONTACT_KEY = 'amicus_outer_bridge_contact_v1';

export function pickNextOuterSuggestion(currentIndex: number): {
  index: number;
  text: string;
} {
  const next = (currentIndex + 1) % GENTLE_OUTER_SUGGESTIONS.length;
  return { index: next, text: GENTLE_OUTER_SUGGESTIONS[next] };
}

export function loadPersonalAnchorNote(): string {
  if (typeof localStorage === 'undefined') return '';
  try {
    return localStorage.getItem(LOCAL_CONTACT_KEY) ?? '';
  } catch {
    return '';
  }
}

export function savePersonalAnchorNote(value: string): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(LOCAL_CONTACT_KEY, value.slice(0, 160));
  } catch {
    // Ignorar en modo privado estricto
  }
}
