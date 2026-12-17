/**
 * Lógica pura y determinista para la transición Hero Morph (Spec 012).
 * Sin acceso implícito a window, document ni Date.now().
 */

export const HERO_MORPH_CLEAR_MS = 200; // RF-4: 180–240 ms en paralelo desde t=0
export const HERO_MORPH_EXPAND_MS = 600; // RF-5: 560–640 ms
export const HERO_MORPH_HANDOFF_FADE_MS = 90; // RF-6: <= 120 ms
export const HERO_MORPH_SAFETY_MS = 6000; // RF-9, RF-10: resguardo máximo
export const HERO_MORPH_MIN_OPACITY = 0.1; // Definiciones, RF-3, CL-1
export const HERO_MORPH_PREVIEW_RADIUS_PX = 12;
export const HERO_MORPH_ROW_RADIUS_PX = 10;
export const HERO_MORPH_EASING = "cubic-bezier(0.16, 1, 0.3, 1)";
export const HERO_MORPH_FOCAL_POSITION = "center 48%";
export const HERO_MORPH_EXPANDED_CLIP_PATH =
  "inset(0px 0px 0px 0px round 0px)";

export type HeroMorphPhase = "idle" | "expanding" | "handoff";
export type HeroMorphOriginSource = "preview" | "row";

export interface ViewportRect {
  readonly top: number;
  readonly left: number;
  readonly width: number;
  readonly height: number;
}

export interface MorphOriginInput {
  readonly previewRect: ViewportRect | null;
  readonly previewOpacity: number;
  readonly previewDisplay: string;
  readonly previewFailed: boolean;
  readonly rowRect: ViewportRect | null;
  readonly viewportWidth: number;
  readonly viewportHeight: number;
}

export interface ResolvedMorphOrigin {
  readonly rect: ViewportRect;
  readonly borderRadiusPx: number;
  readonly source: HeroMorphOriginSource;
}

export interface CanStartHeroMorphInput {
  readonly activePhase: HeroMorphPhase;
  readonly prefersReducedMotion: boolean;
  readonly destinationPathname: string;
  readonly origin: ResolvedMorphOrigin | null;
}

export interface ShouldBeginHandoffInput {
  readonly phase: HeroMorphPhase;
  readonly expansionComplete: boolean;
  readonly routeResolved: boolean;
}

const HERO_MORPH_DESTINATIONS = new Set<string>([
  "/soluciones/on-grid",
  "/soluciones/off-grid",
  "/soluciones/hibrido",
]);

function clamp(value: number, min: number, max: number): number {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

function normalizePathname(pathname: string): string {
  const withoutHashOrQuery = pathname.split(/[?#]/, 1)[0]?.trim() ?? "";
  if (withoutHashOrQuery.length > 1 && withoutHashOrQuery.endsWith("/")) {
    return withoutHashOrQuery.slice(0, -1);
  }
  return withoutHashOrQuery;
}

/**
 * Valida que el rectángulo sea finito, tenga dimensiones positivas y
 * al menos intersecte parcialmente el área visible actual (viewport).
 */
export function isValidViewportRect(
  rect: ViewportRect | null,
  viewportWidth: number,
  viewportHeight: number,
): rect is ViewportRect {
  if (rect === null) return false;
  if (
    !Number.isFinite(viewportWidth) ||
    !Number.isFinite(viewportHeight) ||
    viewportWidth <= 0 ||
    viewportHeight <= 0
  ) {
    return false;
  }

  const { top, left, width, height } = rect;
  if (
    !Number.isFinite(top) ||
    !Number.isFinite(left) ||
    !Number.isFinite(width) ||
    !Number.isFinite(height)
  ) {
    return false;
  }

  if (width <= 0 || height <= 0) return false;

  return (
    left < viewportWidth &&
    top < viewportHeight &&
    left + width > 0 &&
    top + height > 0
  );
}

/**
 * Resuelve el rectángulo de origen efectivo:
 * - Prefiere la miniatura (.home-solution-preview, 12px) solo si está efectivamente visible
 *   (sin error, display !== "none", opacidad > 0.1 y geometría válida en viewport).
 * - En caso contrario cae limpiamente a la fila completa (.home-solution-row, 10px).
 * - Si ambos son inválidos retorna null para degradar a navegación directa estándar.
 */
export function resolveMorphOriginRect(
  input: MorphOriginInput,
): ResolvedMorphOrigin | null {
  const {
    previewRect,
    previewOpacity,
    previewDisplay,
    previewFailed,
    rowRect,
    viewportWidth,
    viewportHeight,
  } = input;

  if (
    !previewFailed &&
    previewDisplay !== "none" &&
    Number.isFinite(previewOpacity) &&
    previewOpacity > HERO_MORPH_MIN_OPACITY &&
    isValidViewportRect(previewRect, viewportWidth, viewportHeight)
  ) {
    return {
      rect: previewRect,
      borderRadiusPx: HERO_MORPH_PREVIEW_RADIUS_PX,
      source: "preview",
    };
  }

  if (isValidViewportRect(rowRect, viewportWidth, viewportHeight)) {
    return {
      rect: rowRect,
      borderRadiusPx: HERO_MORPH_ROW_RADIUS_PX,
      source: "row",
    };
  }

  return null;
}

/**
 * Calcula el clip-path GPU-composited `inset(top right bottom left round radius)`
 * clampado de forma segura al viewport actual.
 */
export function computeHeroMorphClipPath(
  rect: ViewportRect,
  viewportWidth: number,
  viewportHeight: number,
  borderRadiusPx: number,
): string {
  const safeViewportW = Math.max(0, viewportWidth);
  const safeViewportH = Math.max(0, viewportHeight);

  const top = clamp(rect.top, 0, safeViewportH);
  const left = clamp(rect.left, 0, safeViewportW);
  const right = clamp(safeViewportW - (rect.left + rect.width), 0, safeViewportW);
  const bottom = clamp(
    safeViewportH - (rect.top + rect.height),
    0,
    safeViewportH,
  );
  const radius = Number.isFinite(borderRadiusPx)
    ? Math.max(0, borderRadiusPx)
    : 0;

  return `inset(${top.toFixed(2)}px ${right.toFixed(2)}px ${bottom.toFixed(2)}px ${left.toFixed(2)}px round ${radius}px)`;
}

/**
 * Retorna true únicamente para las 3 rutas dedicadas de soluciones.
 */
export function isHeroMorphDestination(pathname: string): boolean {
  return HERO_MORPH_DESTINATIONS.has(normalizePathname(pathname));
}

/**
 * Compuerta determinista de activación y bloqueo de re-entrada del Hero Morph.
 */
export function canStartHeroMorph(input: CanStartHeroMorphInput): boolean {
  return (
    input.activePhase === "idle" &&
    !input.prefersReducedMotion &&
    isHeroMorphDestination(input.destinationPathname) &&
    input.origin !== null
  );
}

/**
 * Determina el instante exacto en que la capa compartida puede iniciar el relevo
 * con la portada Hero destino (requiere expansión completa y ruta resuelta).
 */
export function shouldBeginHeroMorphHandoff(
  input: ShouldBeginHandoffInput,
): boolean {
  return (
    input.phase === "expanding" &&
    input.expansionComplete &&
    input.routeResolved
  );
}
