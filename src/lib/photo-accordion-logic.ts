export const PHOTO_ACCORDION_AUTO_MS = 10_000;

export interface AutoAdvanceAccordionInput {
  readonly isPaused: boolean;
  readonly prefersReducedMotion: boolean;
  readonly documentHidden: boolean;
  readonly isInViewport: boolean;
}

/**
 * Resuelve el siguiente índice activo de un acordeón con fotografía ante teclas
 * direccionales (`ArrowDown`, `ArrowRight`, `ArrowUp`, `ArrowLeft`, `Home`, `End`).
 */
export function resolveNextAccordionIndex(
  currentIndex: number,
  key: string,
  total: number,
): number | null {
  if (total <= 0) {
    return null;
  }

  if (key === "ArrowDown" || key === "ArrowRight") {
    return (currentIndex + 1) % total;
  }

  if (key === "ArrowUp" || key === "ArrowLeft") {
    return (currentIndex - 1 + total) % total;
  }

  if (key === "Home") {
    return 0;
  }

  if (key === "End") {
    return total - 1;
  }

  return null;
}

/**
 * Determina si el acordeón fotográfico puede avanzar automáticamente cada 10 s.
 * Se detiene cuando el usuario interactúa/enfoca, activa movimiento reducido,
 * oculta la pestaña del navegador o la sección queda fuera de pantalla.
 */
export function shouldAutoAdvanceAccordion(
  input: AutoAdvanceAccordionInput,
): boolean {
  return (
    !input.isPaused &&
    !input.prefersReducedMotion &&
    !input.documentHidden &&
    input.isInViewport
  );
}
