/**
 * Lógica pura a 60 FPS para la transición Split Reveal (Annnimate) + sección
 * revelada estilo «Real people. Real change.» (ClearPath) en #beneficios:
 * - Pausa inicial (~1 giro extra de scroll, 0..18 %) con portada fija mientras
 *   el titular de 2 líneas entra en foco cinematográfico (blur -> nítido, escala
 *   1.075 -> 1.0, opacidad 0.55 -> 1.0).
 * - Apertura en dos puertas 3D partidas al centro (18..70 %) con `clip-path`,
 *   `translateX(±72%)`, `rotateY(±14deg)` y sombreado progresivo (`0 -> 0.55`).
 * - Sección revelada avanzando desde `scale(0.92)` a `scale(1)` y líneas
 *   enmascaradas del titular emergiendo limpiamente al despejarse las puertas.
 * - Parallax doble estilo ClearPath en las 2 fotografías superpuestas.
 */

export interface AestheticSplitFrame {
  /** Progreso [0..1] de enfoque cinematográfico del texto de portada durante la pausa inicial */
  readonly coverFocusT: number;
  /** Opacidad del texto de portada (0.55 -> 1.0) */
  readonly coverOpacity: number;
  /** Escala del texto de portada (1.075 -> 1.0) */
  readonly coverScale: number;
  /** Desplazamiento vertical suave (px) del texto de portada (+14 -> 0) */
  readonly coverY: number;
  /** Desenfoque óptico inicial (px) del texto de portada (5.5 -> 0) */
  readonly coverBlurPx: number;
  /** Progreso normalizado [0..1] de apertura de las puertas 3D */
  readonly doorT: number;
  /** Traslación horizontal (%) de la puerta izquierda (0 -> -72) */
  readonly leftTranslatePct: number;
  /** Rotación Y (deg) de la puerta izquierda (0 -> +14) */
  readonly leftRotateDeg: number;
  /** Traslación horizontal (%) de la puerta derecha (0 -> +72) */
  readonly rightTranslatePct: number;
  /** Rotación Y (deg) de la puerta derecha (0 -> -14) */
  readonly rightRotateDeg: number;
  /** Opacidad del sombreado 3D en las puertas (0 -> 0.55) */
  readonly shadeOpacity: number;
  /** Visibilidad de las puertas (false al quedar 100 % fuera de pantalla) */
  readonly doorsVisible: boolean;
  /** Escala de avance del bloque revelado (0.92 -> 1.0) */
  readonly nextScale: number;
  /** Progreso [0..1] de salida de cada línea enmascarada del titular H2 */
  readonly headlineLinesT: readonly [number, number];
  /** Progreso [0..1] de entrada de etiqueta sutil, párrafo y CTA pill */
  readonly bodyRevealT: number;
}

export interface AestheticParallaxFrame {
  /** Desplazamiento vertical exterior (px) de la foto grande atrás-derecha */
  readonly primaryOuterY: number;
  /** Paneo vertical interior (px) dentro del recorte de la foto grande */
  readonly primaryInnerY: number;
  /** Desplazamiento vertical exterior (px) de la foto superpuesta adelante-izquierda */
  readonly secondaryOuterY: number;
  /** Paneo vertical interior (px) dentro del recorte de la foto superpuesta */
  readonly secondaryInnerY: number;
}

export const SPLIT_SCROLL_LENGTH_VH = 440;
export const SPLIT_COVER_FOCUS_END_P = 0.1;
export const SPLIT_DOORS_START_P = 0.21;
export const SPLIT_DOORS_END_P = 0.79;
export const SPLIT_DOOR_TRAVEL_PCT = 78;
export const SPLIT_DOOR_ANGLE_DEG = 14;
export const SPLIT_SHADE_MAX_OPACITY = 0.55;
export const SPLIT_NEXT_START_SCALE = 0.92;

export function clamp01(value: number): number {
  if (Number.isNaN(value) || value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

export function easeInOutCubic(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

export function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

/**
 * Calcula el estado completo cuadro a cuadro del Split Reveal para `rawProgress ∈ [0..1]`.
 */
export function computeAestheticSplitFrame(
  rawProgress: number,
): AestheticSplitFrame {
  const p = clamp01(rawProgress);

  // Fase 0 (0..0.21): enfoque cinematográfico (~44vh) + 1 giro extra firme (~48vh) antes del split
  const coverFocusT = easeOutCubic(clamp01(p / SPLIT_COVER_FOCUS_END_P));
  const coverOpacity = 0.55 + 0.45 * coverFocusT;
  const coverScale = 1.075 - 0.075 * coverFocusT;
  const coverY = (1 - coverFocusT) * 14;
  const rawBlur = (1 - coverFocusT) * 5.5;
  const coverBlurPx = rawBlur < 0.08 ? 0 : rawBlur;

  // Fase 1 (0.21..0.79): apertura 3D al doble de recorrido (~255vh) y escala 0.92 -> 1.0
  const doorRaw = clamp01(
    (p - SPLIT_DOORS_START_P) / (SPLIT_DOORS_END_P - SPLIT_DOORS_START_P),
  );
  const doorT = easeInOutCubic(doorRaw);

  const leftTranslatePct = doorT === 0 ? 0 : -SPLIT_DOOR_TRAVEL_PCT * doorT;
  const leftRotateDeg = SPLIT_DOOR_ANGLE_DEG * doorT;
  const rightTranslatePct = SPLIT_DOOR_TRAVEL_PCT * doorT;
  const rightRotateDeg = doorT === 0 ? 0 : -SPLIT_DOOR_ANGLE_DEG * doorT;
  const shadeOpacity = SPLIT_SHADE_MAX_OPACITY * doorT;
  const doorsVisible = doorT < 0.999;

  const nextScale =
    SPLIT_NEXT_START_SCALE + (1 - SPLIT_NEXT_START_SCALE) * doorT;

  // Fase 2 (0.73..0.94): emergencia escalonada de líneas enmascaradas + cuerpo y CTA
  const line0T = easeOutCubic(clamp01((p - 0.73) / (0.86 - 0.73)));
  const line1T = easeOutCubic(clamp01((p - 0.77) / (0.9 - 0.77)));
  const bodyRevealT = easeOutCubic(clamp01((p - 0.81) / (0.94 - 0.81)));

  return {
    coverFocusT,
    coverOpacity,
    coverScale,
    coverY,
    coverBlurPx,
    doorT,
    leftTranslatePct,
    leftRotateDeg,
    rightTranslatePct,
    rightRotateDeg,
    shadeOpacity,
    doorsVisible,
    nextScale,
    headlineLinesT: [line0T, line1T],
    bodyRevealT,
  };
}

/**
 * Calcula el parallax doble (exterior opuesto + interior dentro de cada marco)
 * para las 2 fotografías superpuestas de la sección revelada.
 */
export function computeAestheticParallaxFrame(
  rawProgress: number,
): AestheticParallaxFrame {
  const p = clamp01(rawProgress);
  const centered = p - 0.5; // [-0.5 .. +0.5]

  return {
    primaryOuterY: -centered * 24,
    primaryInnerY: centered * 116,
    secondaryOuterY: centered * 40,
    secondaryInnerY: centered * 76,
  };
}
