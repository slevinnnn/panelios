/**
 * Lógica pura y catálogo centralizado de constantes del sistema unificado
 * de transiciones y revelaciones estilo Openbrief
 * (Spec 015 — RF-1, RF-2, RF-3, RF-4, RF-5, RF-6, RF-8, RF-10, RF-12, CL-3, CL-5, CL-6).
 */

// Curvas maestras y micro-interacciones hover (RF-1, RF-8)
export const REVEAL_EASING = "cubic-bezier(0.16, 1, 0.3, 1)";
export const REVEAL_HOVER_EASING = "cubic-bezier(0.44, 0, 0.56, 1)";
export const REVEAL_NAV_HOVER_MS = 200;
export const REVEAL_CTA_HOVER_MS = 220;

// Portadas Hero visuales (RF-2)
export const HERO_MEDIA_DURATION_MS = 1350;
export const HERO_MEDIA_DELAY_MS = 0;
export const HERO_MEDIA_BLUR_PX = 0;
export const HERO_DARK_INITIAL_OPACITY = 0.12;
export const HERO_DARK_INITIAL_SCALE = 0.94;
export const HERO_LIGHT_INITIAL_OPACITY = 0.85;
export const HERO_LIGHT_INITIAL_SCALE = 0.95;

// Jerarquía tipográfica Nivel 1 (H1) y Nivel 2 (H2) (RF-5)
export const REVEAL_WORD_DURATION_MS = 850;
export const REVEAL_H1_WORD_STAGGER_MS = 70;
export const REVEAL_H1_BLUR_PX = 14;
export const REVEAL_H1_OFFSET_Y_PX = 38;

export const REVEAL_H2_WORD_STAGGER_MS = 65;
export const REVEAL_H2_BLUR_PX = 12;
export const REVEAL_H2_OFFSET_Y_PX = 28;

// Alias retrocompatibles (apuntan al perfil H2 por defecto de RevealText as="h2")
export const REVEAL_WORD_STAGGER_MS = REVEAL_H2_WORD_STAGGER_MS;
export const REVEAL_WORD_BLUR_PX = REVEAL_H2_BLUR_PX;
export const REVEAL_WORD_OFFSET_Y_PX = REVEAL_H2_OFFSET_Y_PX;
export const REVEAL_WORD_MAX_SPREAD_MS = 950;
export const REVEAL_WORD_MAX_DELAY_MS = 1570;

// Nivel 3 (subtítulos / etiquetas texto plano) y Nivel 4 (píldoras con fondo) (RF-3, RF-5)
export const REVEAL_SUBTITLE_DURATION_MS = 850;
export const REVEAL_SUBTITLE_BLUR_PX = 8;
export const REVEAL_SUBTITLE_OFFSET_Y_PX = 14;
export const REVEAL_SUBTITLE_MAX_NODES = 4;

export const REVEAL_PILL_DURATION_MS = 850;
export const REVEAL_PILL_OFFSET_Y_PX = 12;
export const REVEAL_PILL_SCALE_INITIAL = 0.9;
export const REVEAL_PILL_BLUR_PX = 0;

// Botones CTA y controles (RF-3, RF-6)
export const REVEAL_CTA_DURATION_MS = 850;
export const REVEAL_CTA_OFFSET_Y_PX = 24;
export const REVEAL_CTA_SCALE_INITIAL = 0.95;
export const REVEAL_CTA_STAGGER_MS = 90;
export const REVEAL_CTA_BLUR_PX = 0;

// Tarjetas y bloques visuales al desplazarse (RF-6)
export const REVEAL_BLOCK_DURATION_MS = 1200;
export const REVEAL_BLOCK_STAGGER_MS = 140;
export const REVEAL_BLOCK_OFFSET_Y_PX = 46;
export const REVEAL_BLOCK_SCALE_INITIAL = 0.965;
export const REVEAL_BLOCK_BLUR_PX = 0;
export const REVEAL_BLOCK_MAX_DELAY_MS = 1500;

// Márgenes adaptables de viewport y salvaguarda de final de documento (RF-6, CL-3, CL-5)
export const REVEAL_OBSERVER_THRESHOLD = 0.06;
export const REVEAL_VIEWPORT_MOBILE_MAX_WIDTH_PX = 768;
export const REVEAL_VIEWPORT_SHORT_MAX_HEIGHT_PX = 720;
export const REVEAL_VIEWPORT_MARGIN_DESKTOP_PX = -135;
export const REVEAL_VIEWPORT_MARGIN_SHORT_PX = -64;
export const REVEAL_VIEWPORT_MARGIN_MOBILE_PX = -48;
export const REVEAL_BOTTOM_SAFEGUARD_PX = 160;

/**
 * Retardos coordinados sobre el pliegue inicial para portadas con Hero visual (RF-3).
 */
export const HERO_CASCADE_DELAYS_MS = {
  eyebrow: 400,
  heading: 620,
  headingSolo: 620,
  subtitle: 1200,
  cta: 1340,
  controls: 1430,
  cards: 1500,
} as const;

/**
 * Retardos coordinados tras el relevo de la transición Hero Morph (RF-10).
 */
export const HERO_MORPH_HANDOFF_DELAYS_MS = {
  heading: 100,
  subtitle: 580,
  cta: 720,
  controls: 810,
} as const;

/**
 * Retardos coordinados para rutas editoriales sin fotografía Hero a pantalla completa (RF-4).
 */
export const EDITORIAL_ROUTE_DELAYS_MS = {
  heading: 150,
  subtitle: 730,
  solucionesPanelCard: 550,
  solucionesCards: 750,
  cards: 920,
} as const;

/**
 * Retardos coordinados descendentes para secciones al desplazarse (RF-6).
 * Conserva alias retrocompatibles (`subtitle`, `cta`, `cards`) junto a los
 * roles semánticos de Spec 015 (`body`, `action`, `media`).
 */
export const SECTION_CASCADE_DELAYS_MS = {
  eyebrow: 0,
  heading: 140,
  headingSolo: 0,
  subtitle: 300,
  body: 300,
  cta: 420,
  action: 420,
  cards: 480,
  media: 480,
  standaloneBlock: 0,
} as const;

export type RevealState = "idle" | "hidden" | "visible";

export type RevealHeadingLevel = "h1" | "h2";

export type RevealVariant = "card" | "text" | "cta" | "eyebrow" | "pill";

export type InitialRevealMode =
  | "visible-static"
  | "animate-immediate"
  | "observe-hidden";

export interface InitialRevealModeInput {
  readonly immediate: boolean;
  readonly rectTop: number;
  readonly rectBottom: number;
  readonly viewportHeight: number;
  readonly scrollY: number;
  readonly prefersReducedMotion: boolean;
  readonly supportsObserver: boolean;
  readonly viewportWidth?: number;
  readonly documentHeight?: number;
  readonly bottomSafeguardPx?: number;
}

export interface RevealSegment {
  readonly text: string;
  readonly className?: string;
  /**
   * Cuando es true, preserva el texto del segmento como un único token indivisible
   * (útil para gradientes multi-palabra como `.accent` en "oasis de luz" o `.oasis-accent`).
   */
  readonly atomic?: boolean;
}

export interface RevealWordToken {
  readonly kind: "word";
  readonly text: string;
  readonly wordIndex: number;
  readonly className?: string;
  readonly atomic?: boolean;
}

export interface RevealWhitespaceToken {
  readonly kind: "whitespace";
  readonly text: string;
}

export type RevealToken = RevealWordToken | RevealWhitespaceToken;

const WHITESPACE_SPLIT_RE = /(\s+)/;
const ATOMIC_EDGE_WHITESPACE_RE = /^(\s*)([\s\S]*?)(\s*)$/;

/**
 * Devuelve el texto plano íntegro resultante de concatenar todos los segmentos,
 * utilizado para `aria-label` continuo en lectores de pantalla (RNF-3).
 */
export function extractRevealPlainText(
  segments: readonly RevealSegment[],
): string {
  return segments.map((segment) => segment.text).join("");
}

/**
 * Convierte segmentos de texto (con estilos opcionales o fragmentos atómicos)
 * en una secuencia de tokens palabra/espacio que preserva exactamente `textContent`
 * y mantiene intactos `.oasis-accent`, `.accent`, `.sw-resilience-accent`,
 * `.tabular-num` y tonos diferenciados.
 */
export function tokenizeRevealSegments(
  segments: readonly RevealSegment[],
): readonly RevealToken[] {
  const tokens: RevealToken[] = [];
  let wordIndex = 0;

  for (const segment of segments) {
    if (!segment.text) {
      continue;
    }

    if (segment.atomic) {
      const match = ATOMIC_EDGE_WHITESPACE_RE.exec(segment.text);
      const leading = match?.[1] ?? "";
      const core = match?.[2] ?? "";
      const trailing = match?.[3] ?? "";

      if (leading) {
        tokens.push({ kind: "whitespace", text: leading });
      }

      if (core) {
        tokens.push({
          kind: "word",
          text: core,
          wordIndex,
          ...(segment.className ? { className: segment.className } : {}),
          atomic: true,
        });
        wordIndex += 1;
      }

      if (trailing) {
        tokens.push({ kind: "whitespace", text: trailing });
      }
      continue;
    }

    const parts = segment.text.split(WHITESPACE_SPLIT_RE);
    for (const part of parts) {
      if (!part) {
        continue;
      }
      if (/^\s+$/.test(part)) {
        tokens.push({ kind: "whitespace", text: part });
      } else {
        tokens.push({
          kind: "word",
          text: part,
          wordIndex,
          ...(segment.className ? { className: segment.className } : {}),
        });
        wordIndex += 1;
      }
    }
  }

  return tokens;
}

/**
 * Devuelve el escalonamiento por palabra según el nivel tipográfico (RF-5):
 * `70 ms` para `H1` y `65 ms` para `H2`.
 */
export function resolveRevealWordStaggerMs(level: RevealHeadingLevel): number {
  return level === "h1"
    ? REVEAL_H1_WORD_STAGGER_MS
    : REVEAL_H2_WORD_STAGGER_MS;
}

/**
 * Calcula el tope determinista de retardo para revelación palabra por palabra (RF-5, CL-6):
 * `baseDelayMs + spreadMs` (por defecto `baseDelayMs + 950 ms`).
 */
export function computeWordRevealMaxDelayMs(
  baseDelayMs: number,
  spreadMs = REVEAL_WORD_MAX_SPREAD_MS,
): number {
  return Math.max(0, baseDelayMs) + Math.max(0, spreadMs);
}

/**
 * Calcula el retardo escalonado determinista en milisegundos acotado opcionalmente
 * por `maxDelayMs` (incluyendo `baseDelayMs`: `min(baseDelayMs + index * stepMs, maxDelayMs)`).
 */
export function computeStaggerDelayMs(
  index: number,
  stepMs: number,
  baseDelayMs = 0,
  maxDelayMs?: number,
): number {
  const safeIndex = Math.max(0, index);
  const safeStep = Math.max(0, stepMs);
  const safeBase = Math.max(0, baseDelayMs);
  const computed = safeBase + safeIndex * safeStep;

  if (maxDelayMs === undefined) {
    return computed;
  }

  return Math.min(computed, Math.max(0, maxDelayMs));
}

/**
 * Resuelve el margen inferior negativo adaptable de disparo en píxeles (RF-6, CL-3):
 * - Móvil (`ancho <= 768 px`) o valores no finitos: `-48 px`.
 * - Escritorio/tableta de baja altura (`ancho > 768 px` y `alto < 720 px`): `-64 px`.
 * - Escritorio estándar (`ancho > 768 px` y `alto >= 720 px`): `-135 px`.
 */
export function resolveViewportRootMarginPx(
  viewportWidth: number,
  viewportHeight: number,
): number {
  if (!Number.isFinite(viewportWidth) || !Number.isFinite(viewportHeight)) {
    return REVEAL_VIEWPORT_MARGIN_MOBILE_PX;
  }
  if (viewportWidth <= REVEAL_VIEWPORT_MOBILE_MAX_WIDTH_PX) {
    return REVEAL_VIEWPORT_MARGIN_MOBILE_PX;
  }
  if (viewportHeight < REVEAL_VIEWPORT_SHORT_MAX_HEIGHT_PX) {
    return REVEAL_VIEWPORT_MARGIN_SHORT_PX;
  }
  return REVEAL_VIEWPORT_MARGIN_DESKTOP_PX;
}

/**
 * Devuelve la cadena CSS `rootMargin` adaptable para `IntersectionObserver` (RF-6, CL-3).
 */
export function resolveViewportRootMargin(
  viewportWidth: number,
  viewportHeight: number,
): string {
  return `0px 0px ${resolveViewportRootMarginPx(viewportWidth, viewportHeight)}px 0px`;
}

/**
 * Determina si el usuario se encuentra dentro de la franja de salvaguarda
 * de final de documento (`160 px` por defecto) (RF-6, CL-3, CL-5).
 */
export function isNearDocumentBottom(
  scrollY: number,
  viewportHeight: number,
  documentHeight: number,
  thresholdPx = REVEAL_BOTTOM_SAFEGUARD_PX,
): boolean {
  if (
    !Number.isFinite(scrollY) ||
    !Number.isFinite(viewportHeight) ||
    !Number.isFinite(documentHeight) ||
    viewportHeight <= 0 ||
    documentHeight <= 0
  ) {
    return false;
  }

  return scrollY + viewportHeight >= documentHeight - Math.max(0, thresholdPx);
}

/**
 * Determina si un elemento ya se encuentra sobre o dentro del viewport actual.
 */
export function isElementAboveOrInViewport(
  rectTop: number,
  viewportHeight: number,
): boolean {
  if (viewportHeight <= 0) {
    return true;
  }
  return rectTop < viewportHeight;
}

/**
 * Resuelve el modo inicial de revelación al montar en cliente (RF-6, RF-12, CL-3, CL-5):
 * - `"visible-static"`: visible de inmediato sin animación (reduced-motion, sin observer,
 *   sobrepasado por encima del viewport, o recarga desplazada / `#hash`).
 * - `"animate-immediate"`: ejecuta cascada inmediata con `animation-fill-mode: both` sobre el pliegue
 *   (por encima del margen inferior activo o dentro de la salvaguarda de final de documento).
 * - `"observe-hidden"`: oculta y observa con `IntersectionObserver` (también cuando un bloque
 *   `immediate` cae bajo el pliegue en móvil o un bloque de scroll cae en la franja inferior).
 */
export function resolveInitialRevealMode({
  immediate,
  rectTop,
  rectBottom,
  viewportHeight,
  scrollY,
  prefersReducedMotion,
  supportsObserver,
  viewportWidth,
  documentHeight,
  bottomSafeguardPx = REVEAL_BOTTOM_SAFEGUARD_PX,
}: InitialRevealModeInput): InitialRevealMode {
  if (prefersReducedMotion || !supportsObserver || viewportHeight <= 0) {
    return "visible-static";
  }

  if (rectBottom <= 0) {
    return "visible-static";
  }

  const isInViewport = rectTop < viewportHeight;

  if (immediate) {
    return isInViewport ? "animate-immediate" : "observe-hidden";
  }

  if (isInViewport && scrollY > 0) {
    return "visible-static";
  }

  if (
    documentHeight !== undefined &&
    isInViewport &&
    isNearDocumentBottom(
      scrollY,
      viewportHeight,
      documentHeight,
      bottomSafeguardPx,
    )
  ) {
    return "animate-immediate";
  }

  const marginPx =
    viewportWidth !== undefined
      ? resolveViewportRootMarginPx(viewportWidth, viewportHeight)
      : 0;
  const cutoffY = Math.max(0, viewportHeight + marginPx);
  if (scrollY <= 0 && rectTop < cutoffY) {
    return "animate-immediate";
  }

  return "observe-hidden";
}
