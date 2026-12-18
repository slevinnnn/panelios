/**
 * Lógica pura y determinista para los acordeones horizontales 100 % GPU
 * en Inicio (#soluciones) y Tecnologías (/tecnologias) (Spec 016).
 * Sin acceso a window, document ni reloj; compatible con SSR, Node y JSDOM.
 */

import type { ViewportRect } from "./hero-morph-logic";

export type { ViewportRect };

export interface GpuAccordionConfig {
  readonly count: number;
  readonly gapPx: number;
  readonly borderRadiusPx: number;
  readonly expandedWeight: number;
  readonly compressedWeight: number;
}

export const GPU_ACCORDION_DESKTOP_MIN_PX = 900;
export const GPU_ACCORDION_DURATION_MS = 950;
export const GPU_ACCORDION_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";
export const GPU_ACCORDION_DETAILS_ENTER_DELAY_MS = 150;
export const GPU_ACCORDION_DETAILS_ENTER_MS = 720;
export const GPU_ACCORDION_DETAILS_EXIT_MS = 360;

export const SOLUTIONS_ACCORDION_CONFIG: GpuAccordionConfig = {
  count: 3,
  gapPx: 14,
  borderRadiusPx: 20,
  expandedWeight: 1.85,
  compressedWeight: 0.78,
};

export const TECNOLOGIAS_ACCORDION_CONFIG: GpuAccordionConfig = {
  count: 4,
  gapPx: 12,
  borderRadiusPx: 18,
  expandedWeight: 2.35,
  compressedWeight: 0.76,
};

export interface GpuAccordionSlotGeometry {
  readonly index: number;
  readonly isExpanded: boolean;
  readonly isCompressed: boolean;
  readonly widthShare: number;
  readonly leftShare: number;
  readonly rightShare: number;
  readonly leftPct: number;
  readonly leftPx: number;
  readonly rightPct: number;
  readonly rightPx: number;
  readonly leftExpr: string;
  readonly rightExpr: string;
  readonly mediaShiftExpr: string;
  readonly negRightExpr: string;
  readonly slotClipPath: string;
  readonly innerAccentClipPath: string;
  readonly focusInnerClipPath: string;
}

export interface AccordionSlotGeometryPx {
  readonly leftPx: number;
  readonly rightPx: number;
  readonly widthPx: number;
}

export interface GpuAccordionCssVars {
  readonly "--gpu-slot-clip": string;
  readonly "--gpu-accent-clip": string;
  readonly "--gpu-focus-inner-clip": string;
  readonly "--gpu-left-x": string;
  readonly "--gpu-media-x": string;
  readonly "--gpu-neg-right-x": string;
}

export type AccordionInteractionSource = "pointer" | "keyboard" | null;

export interface AccordionFocusState {
  readonly hoveredIndex: number | null;
  readonly keyboardFocusedIndex: number | null;
  readonly lastSource: AccordionInteractionSource;
}

export interface ParsedClipInsetPx {
  readonly topPx: number;
  readonly rightPx: number;
  readonly bottomPx: number;
  readonly leftPx: number;
}

export interface VisibleSlotRectInput {
  readonly stageRect: ViewportRect | null;
  readonly cardRect: ViewportRect | null;
  readonly computedClipPath: string | null | undefined;
  readonly isHorizontalGpuMode: boolean;
  readonly slotIndex: number;
  readonly expandedIndex: number | null;
  readonly config: GpuAccordionConfig;
}

function normalizeZero(value: number): number {
  return Math.abs(value) < 1e-9 ? 0 : value;
}

function normalizeSlotIndex(
  index: number | null | undefined,
  count: number,
): number | null {
  if (
    index === null ||
    index === undefined ||
    !Number.isInteger(index) ||
    !Number.isInteger(count) ||
    count <= 0 ||
    index < 0 ||
    index >= count
  ) {
    return null;
  }
  return index;
}

function isPositiveFiniteRect(
  rect: ViewportRect | null | undefined,
): rect is ViewportRect {
  if (!rect) return false;
  return (
    Number.isFinite(rect.top) &&
    Number.isFinite(rect.left) &&
    Number.isFinite(rect.width) &&
    Number.isFinite(rect.height) &&
    rect.width > 0 &&
    rect.height > 0
  );
}

/**
 * Formatea una combinación lineal `pct% ± px` siempre dentro de `calc(...)`
 * para garantizar interpolación sub-píxel GPU homogénea en todos los bordes y estados.
 */
export function formatLinearCalc(pct: number, px: number): string {
  const safePct = normalizeZero(Number(pct.toFixed(4)));
  const safePx = normalizeZero(Number(px.toFixed(4)));

  if (safePx < 0) {
    return `calc(${safePct}% - ${Math.abs(safePx)}px)`;
  }
  return `calc(${safePct}% + ${safePx}px)`;
}

function computeWidthShares(
  config: GpuAccordionConfig,
  expandedIndex: number | null,
): readonly number[] {
  const { count, expandedWeight, compressedWeight } = config;
  const activeIndex = normalizeSlotIndex(expandedIndex, count);

  if (activeIndex === null) {
    const equalShare = 1 / count;
    return Array.from({ length: count }, () => equalShare);
  }

  const totalWeight = expandedWeight + (count - 1) * compressedWeight;
  return Array.from({ length: count }, (_, i) =>
    i === activeIndex
      ? expandedWeight / totalWeight
      : compressedWeight / totalWeight,
  );
}

/**
 * Calcula la geometría y las expresiones CSS GPU de todas las ranuras de un acordeón
 * para el índice expandido dado (o estado de reposo igualitario cuando es `null`).
 */
export function computeAccordionSlots(
  config: GpuAccordionConfig,
  expandedIndex: number | null,
): readonly GpuAccordionSlotGeometry[] {
  const { count, gapPx, borderRadiusPx } = config;
  const activeIndex = normalizeSlotIndex(expandedIndex, count);
  const shares = computeWidthShares(config, activeIndex);
  const totalGapPx = (count - 1) * gapPx;
  const accentRadius = Math.max(0, borderRadiusPx - 2);
  const focusRadius = Math.max(0, borderRadiusPx - 4);

  const slots: GpuAccordionSlotGeometry[] = [];
  let accumulatedShare = 0;

  for (let i = 0; i < count; i += 1) {
    const widthShare = shares[i];
    const leftShare = accumulatedShare;
    const rightShare =
      i === count - 1 ? 0 : Math.max(0, 1 - leftShare - widthShare);

    const leftPct = normalizeZero(leftShare * 100);
    const leftPx = normalizeZero(i * gapPx - leftShare * totalGapPx);
    const rightPct = normalizeZero(rightShare * 100);
    const rightPx = normalizeZero(
      (count - 1 - i) * gapPx - rightShare * totalGapPx,
    );

    const leftExpr = formatLinearCalc(leftPct, leftPx);
    const rightExpr = formatLinearCalc(rightPct, rightPx);
    const mediaShiftExpr = formatLinearCalc(
      (leftPct - rightPct) / 2,
      (leftPx - rightPx) / 2,
    );
    const negRightExpr = formatLinearCalc(-rightPct, -rightPx);

    const slotClipPath = `inset(0px ${rightExpr} 0px ${leftExpr} round ${borderRadiusPx}px)`;
    const innerAccentClipPath = `inset(2px ${formatLinearCalc(rightPct, rightPx + 2)} 2px ${formatLinearCalc(leftPct, leftPx + 2)} round ${accentRadius}px)`;
    const focusInnerClipPath = `inset(4px ${formatLinearCalc(rightPct, rightPx + 4)} 4px ${formatLinearCalc(leftPct, leftPx + 4)} round ${focusRadius}px)`;

    slots.push({
      index: i,
      isExpanded: activeIndex !== null && i === activeIndex,
      isCompressed: activeIndex !== null && i !== activeIndex,
      widthShare,
      leftShare,
      rightShare,
      leftPct,
      leftPx,
      rightPct,
      rightPx,
      leftExpr,
      rightExpr,
      mediaShiftExpr,
      negRightExpr,
      slotClipPath,
      innerAccentClipPath,
      focusInnerClipPath,
    });

    accumulatedShare += widthShare;
  }

  return slots;
}

/**
 * Calcula la geometría y expresiones CSS GPU de una ranura específica.
 */
export function computeAccordionSlot(
  config: GpuAccordionConfig,
  slotIndex: number,
  expandedIndex: number | null,
): GpuAccordionSlotGeometry {
  const validIndex = normalizeSlotIndex(slotIndex, config.count);
  if (validIndex === null) {
    throw new RangeError(
      `slotIndex (${slotIndex}) fuera de rango [0, ${config.count - 1}]`,
    );
  }
  return computeAccordionSlots(config, expandedIndex)[validIndex];
}

/**
 * Calcula los márgenes y ancho visible en píxeles de una ranura sobre un escenario de ancho conocido.
 */
export function computeAccordionSlotGeometryPx(
  config: GpuAccordionConfig,
  slotIndex: number,
  expandedIndex: number | null,
  stageWidthPx: number,
): AccordionSlotGeometryPx {
  if (!Number.isFinite(stageWidthPx) || stageWidthPx <= 0) {
    return { leftPx: 0, rightPx: 0, widthPx: 0 };
  }

  const slot = computeAccordionSlot(config, slotIndex, expandedIndex);
  const leftPx = normalizeZero((slot.leftPct / 100) * stageWidthPx + slot.leftPx);
  const rightPx = normalizeZero(
    (slot.rightPct / 100) * stageWidthPx + slot.rightPx,
  );
  const widthPx = normalizeZero(Math.max(0, stageWidthPx - leftPx - rightPx));

  return { leftPx, rightPx, widthPx };
}

/**
 * Expone las variables CSS personalizadas GPU listas para aplicarse sobre una ranura.
 */
export function getAccordionSlotCssVars(
  slot: GpuAccordionSlotGeometry,
): GpuAccordionCssVars {
  return {
    "--gpu-slot-clip": slot.slotClipPath,
    "--gpu-accent-clip": slot.innerAccentClipPath,
    "--gpu-focus-inner-clip": slot.focusInnerClipPath,
    "--gpu-left-x": slot.leftExpr,
    "--gpu-media-x": slot.mediaShiftExpr,
    "--gpu-neg-right-x": slot.negRightExpr,
  };
}

/**
 * Resuelve de forma determinista el índice único expandido (o `null` en reposo),
 * dando prioridad a la última fuente de interacción válida (puntero o teclado `:focus-visible`).
 */
export function resolveAccordionExpandedIndex(
  state: AccordionFocusState,
  count: number,
): number | null {
  const hovered = normalizeSlotIndex(state.hoveredIndex, count);
  const keyboard = normalizeSlotIndex(state.keyboardFocusedIndex, count);

  if (state.lastSource === "pointer" && hovered !== null) {
    return hovered;
  }
  if (state.lastSource === "keyboard" && keyboard !== null) {
    return keyboard;
  }

  return hovered ?? keyboard ?? null;
}

function splitTopLevelWhitespace(input: string): string[] | null {
  const tokens: string[] = [];
  let current = "";
  let depth = 0;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (ch === "(") {
      depth += 1;
      current += ch;
    } else if (ch === ")") {
      depth -= 1;
      if (depth < 0) return null;
      current += ch;
    } else if (depth === 0 && /\s/.test(ch)) {
      if (current.length > 0) {
        tokens.push(current);
        current = "";
      }
    } else {
      current += ch;
    }
  }

  if (depth !== 0) return null;
  if (current.length > 0) {
    tokens.push(current);
  }
  return tokens;
}

function parseCalcExpression(
  rawExpr: string,
  referenceSize: number,
): number | null {
  const expr = rawExpr.trim();
  if (expr.length === 0) return null;

  let pos = 0;
  let total = 0;
  let termCount = 0;

  const skipSpaces = (): void => {
    while (pos < expr.length && /\s/.test(expr[pos])) {
      pos += 1;
    }
  };

  while (pos < expr.length) {
    skipSpaces();
    if (pos >= expr.length) break;

    let sign = 1;

    if (termCount > 0) {
      const op = expr[pos];
      if (op === "+") {
        pos += 1;
      } else if (op === "-") {
        sign = -1;
        pos += 1;
      } else {
        return null;
      }
      skipSpaces();
      if (pos >= expr.length) return null;
    }

    if (expr[pos] === "+") {
      pos += 1;
      skipSpaces();
    } else if (expr[pos] === "-") {
      sign *= -1;
      pos += 1;
      skipSpaces();
    }

    const numMatch = /^(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?/i.exec(
      expr.slice(pos),
    );
    if (!numMatch) return null;

    const magnitude = Number(numMatch[0]);
    if (!Number.isFinite(magnitude)) return null;
    pos += numMatch[0].length;

    const rest = expr.slice(pos);
    let valuePx: number;

    if (rest.startsWith("%")) {
      valuePx = (magnitude / 100) * referenceSize;
      pos += 1;
    } else if (/^px(?=$|[\s+-])/i.test(rest)) {
      valuePx = magnitude;
      pos += 2;
    } else if (magnitude === 0 && /^(?:$|[\s+-])/.test(rest)) {
      valuePx = 0;
    } else {
      return null;
    }

    total += sign * valuePx;
    termCount += 1;
    skipSpaces();
  }

  return termCount > 0 && Number.isFinite(total) ? normalizeZero(total) : null;
}

function parseLengthPercentageToken(
  rawToken: string,
  referenceSize: number,
): number | null {
  const token = rawToken.trim();
  if (token.length === 0) return null;

  const calcMatch = /^calc\((.*)\)$/i.exec(token);
  if (calcMatch) {
    return parseCalcExpression(calcMatch[1], referenceSize);
  }

  const plainMatch = /^([+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?)(px|%)?$/i.exec(
    token,
  );
  if (!plainMatch) return null;

  const value = Number(plainMatch[1]);
  if (!Number.isFinite(value)) return null;

  const unit = plainMatch[2]?.toLowerCase();
  if (unit === "px") return normalizeZero(value);
  if (unit === "%") return normalizeZero((value / 100) * referenceSize);
  if (unit === undefined && value === 0) return 0;

  return null;
}

/**
 * Parsea un `clip-path: inset(...)` computado soportando `px`, `%`, `calc(...)`
 * y abreviaciones CSS de 1 a 4 valores. Retorna `null` ante `"none"` o valores inválidos.
 */
export function parseClipPathInsetPx(
  clipPath: string | null | undefined,
  containerWidth: number,
  containerHeight: number,
): ParsedClipInsetPx | null {
  if (
    !clipPath ||
    !Number.isFinite(containerWidth) ||
    !Number.isFinite(containerHeight) ||
    containerWidth <= 0 ||
    containerHeight <= 0
  ) {
    return null;
  }

  const trimmed = clipPath.trim();
  if (trimmed.length === 0 || trimmed.toLowerCase() === "none") {
    return null;
  }

  const insetMatch = /^inset\s*\((.*)\)$/i.exec(trimmed);
  if (!insetMatch) return null;

  const tokens = splitTopLevelWhitespace(insetMatch[1]);
  if (!tokens || tokens.length === 0) return null;

  const roundIndex = tokens.findIndex((t) => t.toLowerCase() === "round");
  if (roundIndex !== -1 && roundIndex === tokens.length - 1) {
    return null;
  }

  const insetTokens = roundIndex === -1 ? tokens : tokens.slice(0, roundIndex);
  if (insetTokens.length < 1 || insetTokens.length > 4) {
    return null;
  }

  let topToken: string;
  let rightToken: string;
  let bottomToken: string;
  let leftToken: string;

  switch (insetTokens.length) {
    case 1:
      [topToken] = insetTokens;
      rightToken = topToken;
      bottomToken = topToken;
      leftToken = topToken;
      break;
    case 2:
      [topToken, rightToken] = insetTokens;
      bottomToken = topToken;
      leftToken = rightToken;
      break;
    case 3:
      [topToken, rightToken, bottomToken] = insetTokens;
      leftToken = rightToken;
      break;
    default:
      [topToken, rightToken, bottomToken, leftToken] = insetTokens;
      break;
  }

  const topPx = parseLengthPercentageToken(topToken, containerHeight);
  const rightPx = parseLengthPercentageToken(rightToken, containerWidth);
  const bottomPx = parseLengthPercentageToken(bottomToken, containerHeight);
  const leftPx = parseLengthPercentageToken(leftToken, containerWidth);

  if (
    topPx === null ||
    rightPx === null ||
    bottomPx === null ||
    leftPx === null
  ) {
    return null;
  }

  return { topPx, rightPx, bottomPx, leftPx };
}

/**
 * Resuelve el rectángulo visible recortado exacto en coordenadas del viewport para una ranura:
 * - En modo móvil/táctil (`!isHorizontalGpuMode`), retorna `cardRect` directamente.
 * - En modo horizontal GPU, intersecta `stageRect` con `computedClipPath` (capturando transiciones en vuelo).
 * - Si `computedClipPath` es `"none"`, vacío o no parseable (caso JSDOM), aplica fallback determinista
 *   usando `stageRect`, `slotIndex`, `expandedIndex` y `config`.
 */
export function resolveVisibleAccordionSlotRect(
  input: VisibleSlotRectInput,
): ViewportRect | null {
  const {
    stageRect,
    cardRect,
    computedClipPath,
    isHorizontalGpuMode,
    slotIndex,
    expandedIndex,
    config,
  } = input;

  if (!isHorizontalGpuMode) {
    return isPositiveFiniteRect(cardRect) ? cardRect : null;
  }

  if (!isPositiveFiniteRect(stageRect)) {
    return isPositiveFiniteRect(cardRect) ? cardRect : null;
  }

  const parsedInset = parseClipPathInsetPx(
    computedClipPath,
    stageRect.width,
    stageRect.height,
  );

  if (parsedInset !== null) {
    const width = stageRect.width - parsedInset.leftPx - parsedInset.rightPx;
    const height = stageRect.height - parsedInset.topPx - parsedInset.bottomPx;

    if (width > 0 && height > 0) {
      return {
        top: stageRect.top + parsedInset.topPx,
        left: stageRect.left + parsedInset.leftPx,
        width,
        height,
      };
    }
  }

  const validSlotIndex = normalizeSlotIndex(slotIndex, config.count);
  if (validSlotIndex === null) {
    return null;
  }

  const fallbackGeom = computeAccordionSlotGeometryPx(
    config,
    validSlotIndex,
    expandedIndex,
    stageRect.width,
  );

  if (fallbackGeom.widthPx <= 0) {
    return null;
  }

  return {
    top: stageRect.top,
    left: stageRect.left + fallbackGeom.leftPx,
    width: fallbackGeom.widthPx,
    height: stageRect.height,
  };
}
