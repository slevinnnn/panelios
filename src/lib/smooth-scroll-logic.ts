export const SMOOTH_SCROLL_CONFIG = {
  lerp: 0.085,
  wheelMultiplier: 0.72,
  smoothWheel: true,
  syncTouch: false,
  anchorOffsetPx: -112,
} as const;

const EXCLUDED_ROUTE_PREFIXES: readonly string[] = [
  "/cotizador",
  "/administrador",
  "/admin",
  "/ingresar",
];

function normalizeRoutePath(pathname: string): string {
  if (!pathname || pathname === "/") {
    return "/";
  }
  const trimmed = pathname.split(/[?#]/, 1)[0] ?? "/";
  if (trimmed.length > 1 && trimmed.endsWith("/")) {
    return trimmed.slice(0, -1);
  }
  return trimmed || "/";
}

/**
 * Habilita el Smooth Scroll con inercia únicamente en las rutas públicas editoriales
 * (Inicio, Soluciones, Tecnologías, Financiamiento, Nosotros y Postventa),
 * dejando /cotizador (mapa satelital), /administrador (CRM) e /ingresar con scroll nativo.
 */
export function shouldEnableSmoothScroll(pathname: string): boolean {
  const normalized = normalizeRoutePath(pathname);

  for (const prefix of EXCLUDED_ROUTE_PREFIXES) {
    if (normalized === prefix || normalized.startsWith(`${prefix}/`)) {
      return false;
    }
  }

  return true;
}

/**
 * Evita que Lenis secuestre el scroll cuando el puntero está dentro de un diálogo modal,
 * un cajón de ficha técnica o cualquier contenedor marcado con data-lenis-prevent.
 */
export function shouldPreventSmoothScrollNode(node: Element | null): boolean {
  if (!node) {
    return false;
  }

  if (node.hasAttribute("data-lenis-prevent")) {
    return true;
  }

  const role = node.getAttribute("role");
  if (role === "dialog" || role === "alertdialog") {
    return true;
  }

  if (node.getAttribute("aria-modal") === "true") {
    return true;
  }

  return false;
}

/**
 * Detecta si un modal o drawer tiene bloqueado el scroll del documento.
 */
export function isDocumentScrollLocked(
  bodyOverflow: string,
  htmlOverflow: string,
): boolean {
  return (
    bodyOverflow === "hidden" ||
    bodyOverflow === "clip" ||
    htmlOverflow === "hidden"
  );
}
