/**
 * Lógica pura para la transición Apple-style Masked Headline Zoom-Out
 * (2.5D a tamaño fijo -> ventana tipográfica estricta `source-in` desde la "s"
 * central de "oasis" -> cambio de color y aterrizaje 1:1 en BrandStory).
 *
 * Recorrido sticky extendido (~585vh):
 * - Fase 0 [0.000 .. 0.162] (~95vh): pausa contemplando la maqueta 2.5D limpia
 *   a su tamaño y posición originales exactos (cero salto, cero expansión).
 *   Entre 0.125 y 0.162 el título superior se retira suavemente.
 * - Fase 1 [0.162 .. 0.754] (~346vh, doble de giros): zoom-out exponencial
 *   front-loaded desde la "s" central de "oasis" cerrando el espacio sobre la
 *   maqueta 2.5D inmóvil hasta aterrizar 1:1 en `scale = 1.0`.
 * - Fase 2 [0.745 .. 0.925] (~105vh, doble de cierre): cambio de color suave
 *   hacia `#2a7d81` / `#0b1526` + entrada editorial de lazos, nota e intro.
 * - Fase 3 [0.925 .. 1.000] (~44vh): pausa de lectura y relevo exacto 0.000px.
 */

export const HEADING_EXIT_START = 0.125;
export const ZOOM_HOLD_END = 0.162;
export const ZOOM_OUT_START = 0.162;
export const ZOOM_OUT_END = 0.754;
export const COLOR_FADE_START = 0.745;
export const COLOR_FADE_END = 0.875;
export const META_REVEAL_START = 0.805;
export const META_REVEAL_END = 0.925;
export const PORTAL_END = 0.91;
export const HANDOFF_THRESHOLD = 0.9999;
export const HANDOFF_REMAINING_PX = 0.5;

export interface StageBrandZoomState {
  /** 0..1 opacidad y desplazamiento del título "Sistema Híbrido..." */
  readonly stageHeadingOpacity: number;
  readonly stageHeadingY: number;
  /** true cuando el portal Canvas `source-in` debe pintarse */
  readonly portalActive: boolean;
  /** true cuando el fondo blanco sólido de Capa 3 reemplaza al portal */
  readonly solidBackdropActive: boolean;
  /** 0..1 progreso easeado del zoom-out exponencial */
  readonly zoomEasedT: number;
  /** Escala instantánea de la ventana tipográfica (startScale -> 1.0) */
  readonly scale: number;
  /** 0..1 opacidad del velo de contraste sutil sobre la 2.5D cuando las letras cierran */
  readonly contrastScrimAlpha: number;
  /** 0..1 crossfade del titular editorial en sus colores reales (#2a7d81 / #0b1526) */
  readonly editorialHeadlineOpacity: number;
  /** 0..1 entrada de lazos orgánicos, nota lateral, eyebrow y párrafo introductorio */
  readonly editorialMetaOpacity: number;
  readonly editorialMetaY: number;
  /** true al alcanzar el final exacto (incluyendo ancla #oasis-de-luz) para relevar al DOM real */
  readonly handoffToRealSection: boolean;
}

export interface FocalPointResult {
  /** Coordenada X absoluta en el sistema del canvas portal (px CSS). */
  readonly fx: number;
  /** Coordenada Y absoluta en el sistema del canvas portal (px CSS). */
  readonly fy: number;
  /** Radio del mayor círculo inscrito en tinta sólida de la letra objetivo (px CSS). */
  readonly r: number;
  /** Escala exacta para cubrir el 100 % del rectángulo de la maqueta 2.5D desde esa letra. */
  readonly startScale: number;
}

export interface Rect2D {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

export function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

/**
 * Curva front-loaded ease-out para el zoom-out de ventana:
 * supera rápido las escalas gigantes vacías para que los bordes curvos de la "s"
 * y sus letras vecinas entren en pantalla de inmediato y desaceleren con suavidad
 * sedosa al aproximarse a `scale = 1.0`.
 */
export function zoomWindowEase(t: number): number {
  return easeOutCubic(t);
}

/**
 * Determina el índice del carácter pivote dentro de `headingAccent` para iniciar
 * el zoom-out (por ejemplo la "s" central de "Un oa[s]is" justo sobre "de luz").
 */
export function resolvePivotCharIndex(
  headingAccent: string,
  alignPrefix?: string,
): number {
  if (
    alignPrefix &&
    headingAccent.startsWith(alignPrefix) &&
    headingAccent.length > alignPrefix.length &&
    headingAccent[alignPrefix.length].trim().length > 0
  ) {
    return alignPrefix.length;
  }

  const trimmed = headingAccent.trim();
  if (trimmed.length === 0) return 0;
  const mid = Math.floor(headingAccent.length / 2);
  for (let offset = 0; offset < headingAccent.length; offset++) {
    const right = mid + offset;
    if (right < headingAccent.length && headingAccent[right].trim().length > 0) {
      return right;
    }
    const left = mid - offset;
    if (left >= 0 && headingAccent[left].trim().length > 0) {
      return left;
    }
  }
  return 0;
}

export function computeStageBrandZoomState(
  rawProgress: number,
  startScale: number,
  remainingPx?: number,
): StageBrandZoomState {
  const p = clamp01(rawProgress);
  const safeStartScale = Math.max(startScale, 2);

  // 1. Retirada suave del título superior justo antes de empezar a cerrar las letras
  const headingT = clamp01(
    (p - HEADING_EXIT_START) / (ZOOM_HOLD_END - HEADING_EXIT_START),
  );
  const headingEased = easeOutCubic(headingT);
  const stageHeadingOpacity = 1 - headingEased;
  const stageHeadingY = headingEased === 0 ? 0 : -24 * headingEased;

  // 2. Zoom-out exponencial front-loaded desde la "s" central (startScale -> 1.0)
  const zoomRaw = clamp01(
    (p - ZOOM_OUT_START) / (ZOOM_OUT_END - ZOOM_OUT_START),
  );
  const zoomEasedT = zoomRaw >= 1 ? 1 : zoomWindowEase(zoomRaw);
  const scale =
    zoomEasedT >= 1 ? 1 : Math.pow(safeStartScale, 1 - zoomEasedT);

  // 3. Velo de contraste suave SOLO cuando las letras ya están cerrando sobre fondo blanco
  const scrimIn = clamp01((p - 0.28) / (0.58 - 0.28));
  const scrimOut = 1 - clamp01((p - COLOR_FADE_END) / (0.94 - COLOR_FADE_END));
  const contrastScrimAlpha = 0.2 * scrimIn * scrimOut;

  // 4. Cambio de color suave a los tonos reales (#2a7d81 / #0b1526) + entrada de nota/intro
  const colorT = clamp01(
    (p - COLOR_FADE_START) / (COLOR_FADE_END - COLOR_FADE_START),
  );
  const editorialHeadlineOpacity = easeOutCubic(colorT);

  const metaT = clamp01(
    (p - META_REVEAL_START) / (META_REVEAL_END - META_REVEAL_START),
  );
  const editorialMetaOpacity = easeOutCubic(metaT);
  const editorialMetaY = (1 - editorialMetaOpacity) * 18;

  // 5. Relevo exacto por píxeles restantes (<= 0.5px) para evitar saltos por porcentaje en rieles largos
  const handoffToRealSection =
    typeof remainingPx === "number"
      ? remainingPx <= HANDOFF_REMAINING_PX
      : p >= HANDOFF_THRESHOLD;
  const solidBackdropActive = p >= COLOR_FADE_END;
  const portalActive = p >= ZOOM_OUT_START && p < PORTAL_END;

  return {
    stageHeadingOpacity,
    stageHeadingY,
    portalActive,
    solidBackdropActive,
    zoomEasedT,
    scale,
    contrastScrimAlpha,
    editorialHeadlineOpacity,
    editorialMetaOpacity,
    editorialMetaY,
    handoffToRealSection,
  };
}

/**
 * Transformada de distancia euclidiana aproximada (2 pasadas Chamfer 3x3) sobre
 * el buffer RGBA de la letra pivote ("s" central de "oasis") para hallar el
 * círculo inscrito de mayor radio en tinta sólida y calcular el `startScale`
 * exacto respecto al rectángulo de la maqueta 2.5D (`targetCoverW x targetCoverH`).
 */
export function findEuclideanFocalPointFromAlpha(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  options: {
    readonly sampleScale: number;
    readonly originX: number;
    readonly originY: number;
    readonly targetCoverW: number;
    readonly targetCoverH: number;
  },
): FocalPointResult {
  const total = width * height;
  const dist = new Float32Array(total);
  const INF = 1e9;

  for (let i = 0; i < total; i++) {
    dist[i] = rgba[i * 4 + 3] > 205 ? INF : 0;
  }

  const SQRT2 = Math.SQRT2;

  // Pasada hacia adelante
  for (let y = 1; y < height - 1; y++) {
    const row = y * width;
    const prev = (y - 1) * width;
    for (let x = 1; x < width - 1; x++) {
      let d = dist[row + x];
      if (d === 0) continue;
      const d1 = dist[row + x - 1] + 1;
      const d2 = dist[prev + x] + 1;
      const d3 = dist[prev + x - 1] + SQRT2;
      const d4 = dist[prev + x + 1] + SQRT2;
      if (d1 < d) d = d1;
      if (d2 < d) d = d2;
      if (d3 < d) d = d3;
      if (d4 < d) d = d4;
      dist[row + x] = d;
    }
  }

  // Pasada hacia atrás + selección del centro de mayor grosor dentro del glifo pivote
  const midX = width * 0.5;
  const midY = height * 0.5;
  let bestX = midX;
  let bestY = midY;
  let bestR = 1;
  let bestScore = -1;

  for (let y = height - 2; y >= 1; y--) {
    const row = y * width;
    const next = (y + 1) * width;
    for (let x = width - 2; x >= 1; x--) {
      let d = dist[row + x];
      if (d === 0) continue;
      const d1 = dist[row + x + 1] + 1;
      const d2 = dist[next + x] + 1;
      const d3 = dist[next + x + 1] + SQRT2;
      const d4 = dist[next + x - 1] + SQRT2;
      if (d1 < d) d = d1;
      if (d2 < d) d = d2;
      if (d3 < d) d = d3;
      if (d4 < d) d = d4;
      dist[row + x] = d;

      // Ligera preferencia por la espina central de la "s" para un cierre balanceado
      const distFromMid = Math.hypot(
        (x - midX) / Math.max(midX, 1),
        (y - midY) / Math.max(midY, 1),
      );
      const centerBias = 1 - 0.14 * Math.min(distFromMid, 1);
      const score = d * centerBias;
      if (score > bestScore) {
        bestScore = score;
        bestR = d;
        bestX = x;
        bestY = y;
      }
    }
  }

  const safeScale = Math.max(options.sampleScale, 0.01);
  const fx = options.originX + bestX / safeScale;
  const fy = options.originY + bestY / safeScale;
  const r = Math.max(bestR / safeScale, 2.5);

  // Cubrir estrictamente el rectángulo de la maqueta 2.5D (sin inflar a toda la pantalla)
  const cardHalfDiag =
    0.5 * Math.hypot(options.targetCoverW, options.targetCoverH);
  const startScale = Math.min((cardHalfDiag / r) * 1.12, 180);

  return { fx, fy, r, startScale };
}
