export const ROUTE_EXIT_MS = 160;
export const ROUTE_ENTER_PUBLIC_MS = 140;
export const ROUTE_ENTER_DEDICATED_MS = 220;
export const LOADING_LOGO_DELAY_MS = 180;
export const NAVIGATION_SAFETY_TIMEOUT_MS = 6000;

export type RouteTransitionPhase = "idle" | "exiting" | "waiting" | "entering";
export type RouteKind = "public" | "dedicated";

const PUBLIC_SHOWCASE_ROUTES: ReadonlySet<string> = new Set([
  "/",
  "/soluciones",
  "/soluciones/on-grid",
  "/soluciones/off-grid",
  "/soluciones/hibrido",
  "/tecnologias",
  "/financiamiento",
  "/nosotros",
]);

export interface LinkInterceptionInput {
  readonly href: string | null;
  readonly target: string | null;
  readonly hasDownload: boolean;
  readonly defaultPrevented: boolean;
  readonly button: number;
  readonly metaKey: boolean;
  readonly ctrlKey: boolean;
  readonly shiftKey: boolean;
  readonly altKey: boolean;
  readonly currentPathname: string;
  readonly currentOrigin: string;
}

export interface LinkInterceptionResult {
  readonly destinationUrl: string;
  readonly destinationPathname: string;
}

export function normalizePathname(pathname: string): string {
  if (!pathname || pathname === "/") {
    return "/";
  }
  return pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
}

/**
 * Determina si una ruta pertenece al conjunto cerrado de las 8 rutas públicas
 * con pie de página panorámico (que ejecutan cascada RF-1 en paralelo).
 */
export function isPublicShowcaseRoute(pathname: string): boolean {
  return PUBLIC_SHOWCASE_ROUTES.has(normalizePathname(pathname));
}

/**
 * Resuelve la duración de la fase de entrada de ruta:
 * - Rutas públicas: fundido limpio breve (140 ms <= 160 ms) en paralelo con RF-1.
 * - Rutas dedicadas (/cotizador, /ingresar, /administrador): fundido limpio de 220 ms.
 */
export function resolveRouteEnterDurationMs(pathname: string): number {
  return isPublicShowcaseRoute(pathname)
    ? ROUTE_ENTER_PUBLIC_MS
    : ROUTE_ENTER_DEDICATED_MS;
}

/**
 * Indica si la ruta efectiva cambió respecto a la ruta de partida,
 * resolviendo tanto navegaciones directas como redirecciones del servidor.
 */
export function didRouteResolve(
  currentPathname: string,
  startPathname: string,
): boolean {
  return normalizePathname(currentPathname) !== normalizePathname(startPathname);
}

/**
 * Determina si debe mostrarse el logotipo Helios de carga retrasada
 * únicamente durante la espera y una vez superado el umbral configurado (180 ms).
 */
export function shouldRevealDelayedLoader(
  phase: RouteTransitionPhase,
  elapsedWaitingMs: number,
  delayMs: number = LOADING_LOGO_DELAY_MS,
): boolean {
  return phase === "waiting" && elapsedWaitingMs >= delayMs;
}

/**
 * Determina si un clic en un enlace debe activar la transición fluida entre rutas
 * o delegarse íntegramente al navegador (nueva pestaña, externo, mismo path, etc.).
 */
export function shouldInterceptLinkClick(
  input: LinkInterceptionInput,
): LinkInterceptionResult | null {
  if (
    input.defaultPrevented ||
    input.button !== 0 ||
    input.metaKey ||
    input.ctrlKey ||
    input.shiftKey ||
    input.altKey ||
    input.hasDownload
  ) {
    return null;
  }

  if (input.target && input.target !== "_self") {
    return null;
  }

  const rawHref = input.href?.trim();
  if (!rawHref) {
    return null;
  }

  const lowered = rawHref.toLowerCase();
  if (
    rawHref.startsWith("#") ||
    lowered.startsWith("mailto:") ||
    lowered.startsWith("tel:") ||
    lowered.startsWith("javascript:")
  ) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(rawHref, input.currentOrigin);
  } catch {
    return null;
  }

  if (parsed.origin !== input.currentOrigin) {
    return null;
  }

  const destinationPathname = normalizePathname(parsed.pathname);
  const normalizedCurrent = normalizePathname(input.currentPathname);

  if (destinationPathname === normalizedCurrent) {
    return null;
  }

  return {
    destinationUrl: `${parsed.pathname}${parsed.search}${parsed.hash}`,
    destinationPathname,
  };
}
