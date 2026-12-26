/**
 * Lógica pura de movimiento 60 FPS para las 4 tarjetas editoriales de #pilares
 * (estilo ClearPath adaptado a Panelios):
 * - Parallax vertical suave de la fotografía interior al hacer scroll.
 * - Altura dinámica gobernada por la cercanía horizontal (eje X) del cursor
 *   en toda la ventana: la tarjeta alineada con el puntero alcanza el máximo
 *   (560px), disminuye de forma progresiva y equidistante afectando hasta 1
 *   tarjeta de distancia (~500px a 1 tarjeta) y vuelve al mínimo (440px) a
 *   partir de 2 tarjetas de distancia.
 * - Ejecutado 100 % en GPU con `clip-path: inset(...)` y `translate3d`
 *   (cero reflow de layout en cada frame).
 */

export interface HomePillarCardHeightTarget {
  /** Recorte simétrico superior/inferior (px) para alcanzar la altura objetivo */
  readonly insetY: number;
  /** Altura visual resultante de la tarjeta (px) */
  readonly visibleHeightPx: number;
}

export const PILLAR_CARD_BASE_HEIGHT_PX = 560;
export const PILLAR_CARD_MIN_HEIGHT_PX = 440;
export const PILLAR_PARALLAX_RANGE_PX = 72;
export const PILLAR_WAVE_MAX_INSET_PX =
  (PILLAR_CARD_BASE_HEIGHT_PX - PILLAR_CARD_MIN_HEIGHT_PX) / 2;
/**
 * Radio de influencia en múltiplos del paso entre centros de tarjetas contiguas:
 * - dist = 0.0 pasos -> 100 % del crecimiento (560px)
 * - dist = 0.5 pasos (justo entre 2 tarjetas) -> ambas idénticas (~542px)
 * - dist = 1.0 paso (tarjeta vecina inmediata) -> 50 % del crecimiento (500px)
 * - dist >= 2.0 pasos (2 o más tarjetas) -> 0 % (440px base)
 */
export const PILLAR_CURSOR_INFLUENCE_STEPS = 2;
export const PILLAR_CARD_COUNT = 4;

export function clamp01(value: number): number {
  if (Number.isNaN(value) || value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

/**
 * Calcula el progreso normalizado [0..1] de la grilla de tarjetas al atravesar
 * el viewport vertical:
 * - 0 cuando el borde superior recién entra por la parte baja del viewport
 * - 0.5 cuando el centro de la grilla coincide con el centro del viewport
 * - 1 cuando el borde inferior sale por la parte superior del viewport
 */
export function computePillarsViewportProgress(
  rectTop: number,
  rectHeight: number,
  viewportHeight: number,
): number {
  const totalTravel = viewportHeight + rectHeight;
  if (totalTravel <= 1) return 0.5;
  return clamp01((viewportHeight - rectTop) / totalTravel);
}

/**
 * Calcula el desplazamiento vertical (px) de la fotografía interna para el
 * efecto parallax ligado al scroll.
 */
export function computePillarParallaxOffsetY(rawProgress: number): number {
  const p = clamp01(rawProgress);
  return (p - 0.5) * (PILLAR_PARALLAX_RANGE_PX * 2);
}

/**
 * Calcula las alturas objetivo y recortes `insetY` de las tarjetas en función
 * exclusiva de la coordenada X del cursor (`cursorX`) y los centros X de cada
 * tarjeta (`cardCentersX`), sin requerir hover directo sobre la tarjeta.
 *
 * - Si `cursorX === null` (antes del primer movimiento del puntero), todas las
 *   tarjetas descansan parejas en su altura base mínima (`440px` -> `insetY = maxInset`).
 * - Si el cursor está justo entre 2 tarjetas, ambas tienen idéntica distancia y
 *   exactamente la misma altura.
 * - La caída es suave (coseno elevado), simétrica/equidistante y alcanza 0 a
 *   2 pasos de distancia (afectando como máximo a la tarjeta contigua a 1 paso).
 */
export function computeCursorProximityCardTargets(
  cursorX: number | null,
  cardCentersX: readonly number[],
  baseHeightPx = PILLAR_CARD_BASE_HEIGHT_PX,
): readonly HomePillarCardHeightTarget[] {
  const maxInset = Math.min(
    PILLAR_WAVE_MAX_INSET_PX,
    Math.max(0, (baseHeightPx - PILLAR_CARD_MIN_HEIGHT_PX) / 2),
  );

  if (cardCentersX.length === 0) {
    return [];
  }

  // Distancia centro-a-centro entre tarjetas adyacentes
  let stepWidth = 0;
  if (cardCentersX.length > 1) {
    let totalStep = 0;
    for (let i = 1; i < cardCentersX.length; i += 1) {
      totalStep += Math.abs(cardCentersX[i] - cardCentersX[i - 1]);
    }
    stepWidth = totalStep / (cardCentersX.length - 1);
  }
  const influenceRadiusPx =
    Math.max(stepWidth, 1) * PILLAR_CURSOR_INFLUENCE_STEPS;

  return cardCentersX.map((centerX) => {
    if (cursorX === null || Number.isNaN(cursorX)) {
      return {
        insetY: maxInset,
        visibleHeightPx: Math.max(240, baseHeightPx - maxInset * 2),
      };
    }

    const normalizedDist = clamp01(
      Math.abs(cursorX - centerX) / influenceRadiusPx,
    );
    // Coseno elevado: 1.0 en dist=0, 0.5 a 1 tarjeta de distancia, 0.0 a >=2 tarjetas
    const proximity01 = 0.5 * (1 + Math.cos(Math.PI * normalizedDist));
    const insetY = (1 - proximity01) * maxInset;
    const visibleHeightPx = Math.max(240, baseHeightPx - insetY * 2);

    return {
      insetY,
      visibleHeightPx,
    };
  });
}
