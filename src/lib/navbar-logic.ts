export type NavbarSurface = "hero-overlay" | "light-surface" | "dark-surface";
export type NavRouteKey =
  | "inicio"
  | "soluciones"
  | "tecnologias"
  | "financiamiento"
  | "nosotros"
  | "postventa"
  | "cotizador";
export type NavItemKey =
  | "soluciones"
  | "tecnologias"
  | "financiamiento"
  | "nosotros"
  | "postventa";

export interface NavbarSurfaceInput {
  pathname: string;
  scrollY: number;
  heroHeight: number;
  navbarBottomOffset?: number;
  isOverDarkSection: boolean;
}

export interface NavLinkItem {
  key: NavItemKey;
  label: string;
  href: string;
  hasSubmenu?: boolean;
}

export interface SolutionsSubmenuItem {
  id: "on-grid" | "off-grid" | "hibrido";
  label: string;
  description: string;
  href: "/soluciones/on-grid" | "/soluciones/off-grid" | "/soluciones/hibrido";
}

export interface NavCtaItem {
  key: "cotizador";
  label: string;
  href: "/cotizador";
}

export interface NavLoginItem {
  key: "ingresar";
  label: string;
  href: "/ingresar";
}

export interface NavbarMenuState {
  isSolutionsOpen: boolean;
  isMobileMenuOpen: boolean;
}

export const NAVBAR_MORPH_SCROLL_PX = 40;
export const NAVBAR_BREAKPOINT_PX = 860;
export const DEFAULT_NAVBAR_BOTTOM_OFFSET_PX = 88;
export const DEFAULT_SCROLL_COMPENSATION_PX = 104;

export const HERO_ROUTES = [
  "/",
  "/soluciones/on-grid",
  "/soluciones/off-grid",
  "/soluciones/hibrido",
] as const;

export type HeroRoute = (typeof HERO_ROUTES)[number];

const HERO_ROUTE_SET: ReadonlySet<string> = new Set(HERO_ROUTES);

export const PRIMARY_NAV_ITEMS: readonly NavLinkItem[] = [
  {
    key: "soluciones",
    label: "Soluciones",
    href: "/soluciones/off-grid",
    hasSubmenu: true,
  },
  { key: "tecnologias", label: "Tecnologías", href: "/tecnologias" },
  { key: "financiamiento", label: "Financiamiento", href: "/financiamiento" },
  { key: "nosotros", label: "Nosotros", href: "/nosotros" },
  { key: "postventa", label: "Postventa", href: "/postventa" },
];

export const SOLUTIONS_SUBMENU_ITEMS: readonly SolutionsSubmenuItem[] = [
  {
    id: "on-grid",
    label: "On-Grid",
    description: "Conectado a la red para reducir tu cuenta mensual.",
    href: "/soluciones/on-grid",
  },
  {
    id: "off-grid",
    label: "Off-Grid",
    description: "100% autónomo con baterías, sin depender de la red.",
    href: "/soluciones/off-grid",
  },
  {
    id: "hibrido",
    label: "Híbrido",
    description: "Ahorro diario más respaldo automático ante cortes y sismos.",
    href: "/soluciones/hibrido",
  },
];

export const NAVBAR_CTA_ITEM: NavCtaItem = {
  key: "cotizador",
  label: "Cotizar",
  href: "/cotizador",
};

export const NAVBAR_LOGIN_ITEM: NavLoginItem = {
  key: "ingresar",
  label: "Ingresar",
  href: "/ingresar",
};

export const INITIAL_NAVBAR_MENU_STATE: NavbarMenuState = {
  isSolutionsOpen: false,
  isMobileMenuOpen: false,
};

function normalizePathname(pathname: string | null | undefined): string | null {
  if (!pathname) {
    return null;
  }

  const trimmed = pathname.trim();
  if (!trimmed) {
    return null;
  }

  if (trimmed === "/") {
    return "/";
  }

  return trimmed.replace(/\/+$/, "");
}

/**
 * Determina si el pathname corresponde a una ruta con portada fotográfica Hero
 * a pantalla completa ("/", "/soluciones/on-grid", "/soluciones/off-grid", "/soluciones/hibrido"),
 * normalizando barras finales (RF-16, RF-20, CL-2).
 */
export function isHeroRoute(pathname: string | null | undefined): boolean {
  const normalized = normalizePathname(pathname);
  if (!normalized) {
    return false;
  }

  return HERO_ROUTE_SET.has(normalized);
}

/**
 * Determina si debe mostrarse el enlace "Ingresar" (/ingresar) en la barra de navegación.
 * Según Spec 009 RF-1, aparece exclusivamente en la página de Inicio ("/").
 */
export function shouldShowAdminLoginInNavbar(
  pathname: string | null | undefined,
): boolean {
  return normalizePathname(pathname) === "/";
}

/**
 * Determina si un subenlace del submenú Soluciones coincide exactamente con el pathname
 * normalizado actual (evitando falsos positivos en el índice "/soluciones") (RF-11, CL-3).
 */
export function isSolutionsSubmenuItemActive(
  pathname: string | null | undefined,
  href: string,
): boolean {
  const normalizedPathname = normalizePathname(pathname);
  const normalizedHref = normalizePathname(href);
  if (!normalizedPathname || !normalizedHref) {
    return false;
  }

  return normalizedPathname === normalizedHref;
}

/**
 * Resuelve qué ruta oficial debe marcarse como activa según el pathname actual.
 * Garantiza que en "/cotizador" solo el botón Cotizar reciba estado activo,
 * en "/soluciones" y sus subrutas se marque "soluciones", y en "/tecnologias"
 * y sus subrutas se marque "tecnologias" (RF-11, Spec 013 RF-1).
 */
export function getActiveNavKey(
  pathname: string | null | undefined,
): NavRouteKey | null {
  const normalized = normalizePathname(pathname);
  if (!normalized) {
    return null;
  }

  if (normalized === "/") {
    return "inicio";
  }

  if (normalized === "/soluciones" || normalized.startsWith("/soluciones/")) {
    return "soluciones";
  }

  if (normalized === "/tecnologias" || normalized.startsWith("/tecnologias/")) {
    return "tecnologias";
  }

  if (
    normalized === "/financiamiento" ||
    normalized.startsWith("/financiamiento/")
  ) {
    return "financiamiento";
  }

  if (normalized === "/nosotros" || normalized.startsWith("/nosotros/")) {
    return "nosotros";
  }

  if (normalized === "/postventa" || normalized.startsWith("/postventa/")) {
    return "postventa";
  }

  if (normalized === "/cotizador" || normalized.startsWith("/cotizador/")) {
    return "cotizador";
  }

  return null;
}

/**
 * Determina el estado visual de dos etapas y tres superficies de la barra fija Panelios:
 * - Si solapa un bloque oscuro ([data-navbar-dark-section], p. ej. #cobertura o Footer): "dark-surface"
 * - En rutas Hero oscuras (isHeroRoute(pathname)) con heroHeight > 0 y scrollY < NAVBAR_MORPH_SCROLL_PX (40) y scrollY < heroThreshold: "hero-overlay"
 *   (Estado 1: barra plana transparente 1:1 del HTML)
 * - En rutas Hero oscuras (isHeroRoute(pathname)) con heroHeight > 0 y NAVBAR_MORPH_SCROLL_PX <= scrollY < heroThreshold: "dark-surface"
 *   (Estado 2: pastilla flotante oscura con glassmorphism sobre la fotografía Hero)
 * - En cualquier otro caso (secciones claras y estado por defecto de /soluciones, /tecnologias, /cotizador, /financiamiento y /nosotros): "light-surface"
 */
export function resolveNavbarSurface(input: NavbarSurfaceInput): NavbarSurface {
  const {
    pathname,
    scrollY,
    heroHeight,
    navbarBottomOffset = DEFAULT_NAVBAR_BOTTOM_OFFSET_PX,
    isOverDarkSection,
  } = input;

  if (isOverDarkSection) {
    return "dark-surface";
  }

  const heroThreshold = Math.max(0, heroHeight - navbarBottomOffset);

  if (isHeroRoute(pathname) && heroHeight > 0) {
    if (scrollY < NAVBAR_MORPH_SCROLL_PX && scrollY < heroThreshold) {
      return "hero-overlay";
    }

    if (scrollY < heroThreshold) {
      return "dark-surface";
    }
  }

  return "light-surface";
}

/**
 * Indica si un cambio de ancho cruzó el umbral entre móvil (<= 860px) y escritorio (> 860px)
 * para cerrar automáticamente submenús y el cajón móvil (RF-12, CL-6).
 */
export function didCrossViewportBreakpoint(
  previousWidth: number,
  nextWidth: number,
  breakpoint = NAVBAR_BREAKPOINT_PX,
): boolean {
  const wasDesktop = previousWidth > breakpoint;
  const isDesktop = nextWidth > breakpoint;
  return wasDesktop !== isDesktop;
}

/**
 * Calcula la posición vertical de destino compensando la altura de la barra fija.
 */
export function computeCompensatedScrollTop(
  sectionTopInDocument: number,
  navbarOffsetPx = DEFAULT_SCROLL_COMPENSATION_PX,
): number {
  return Math.max(0, Math.round(sectionTopInDocument - navbarOffsetPx));
}

/**
 * Devuelve un nuevo estado limpio con el submenú de Soluciones y el cajón móvil cerrados.
 */
export function closeAllNavbarMenus(): NavbarMenuState {
  return {
    isSolutionsOpen: false,
    isMobileMenuOpen: false,
  };
}
