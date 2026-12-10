/**
 * Gestión del modo «Solo observar» (Ventana Calma) y planificador adaptativo
 * de bajo consumo energético para acompañar en una esquina del escritorio.
 */

export class CalmWindowController {
  calmMode = false;
  lastInteractionMs = 0;

  constructor(nowMs = Date.now()) {
    this.lastInteractionMs = nowMs;
  }

  markInteraction(nowMs = Date.now()): void {
    this.lastInteractionMs = nowMs;
  }

  setCalmMode(enabled: boolean, onResize?: () => void): void {
    this.calmMode = enabled;
    if (typeof document !== 'undefined') {
      document.body.classList.toggle('calm-mode', enabled);
    }
    if (onResize) {
      onResize();
    }
  }

  toggleCalmMode(onResize?: () => void): boolean {
    this.setCalmMode(!this.calmMode, onResize);
    return this.calmMode;
  }

  /**
   * Devuelve el intervalo objetivo entre cuadros (`ms`):
   * - `Infinity` cuando la pestaña está oculta (0 % CPU de renderizado).
   * - `~41.6 ms` (24 FPS suaves) cuando lleva > 12 s en reposo calmo sin interacción.
   * - `~16.6 ms` (60 FPS) durante interacción activa.
   */
  getTargetFrameIntervalMs(nowMs: number, documentHidden: boolean): number {
    if (documentHidden) return Number.POSITIVE_INFINITY;
    const idleMs = Math.max(0, nowMs - this.lastInteractionMs);
    if (this.calmMode && idleMs > 6_000) return 41.6;
    if (idleMs > 15_000) return 33.3;
    return 16.0;
  }
}
