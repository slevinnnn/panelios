import { describe, expect, it } from "vitest";
import {
  HERO_ROUTES,
  NAVBAR_BREAKPOINT_PX,
  NAVBAR_CTA_ITEM,
  NAVBAR_LOGIN_ITEM,
  NAVBAR_MORPH_SCROLL_PX,
  PRIMARY_NAV_ITEMS,
  SOLUTIONS_SUBMENU_ITEMS,
  closeAllNavbarMenus,
  computeCompensatedScrollTop,
  didCrossViewportBreakpoint,
  getActiveNavKey,
  isHeroRoute,
  isSolutionsSubmenuItemActive,
  resolveNavbarSurface,
  shouldShowAdminLoginInNavbar,
} from "@/lib/navbar-logic";

describe("navbar-logic", () => {
  describe("catálogo Panelios, submenú Soluciones y enlace activo Tecnologías (Spec 006 + Spec 013 RF-1)", () => {
    it("define en orden Soluciones, Tecnologías (/tecnologias), Financiamiento, Nosotros y Postventa sin Inicio, y CTA Cotizar", () => {
      expect(PRIMARY_NAV_ITEMS).toHaveLength(5);
      expect(PRIMARY_NAV_ITEMS.map((item) => item.label)).toEqual([
        "Soluciones",
        "Tecnologías",
        "Financiamiento",
        "Nosotros",
        "Postventa",
      ]);
      expect(PRIMARY_NAV_ITEMS.map((item) => item.href)).toEqual([
        "/soluciones/off-grid",
        "/tecnologias",
        "/financiamiento",
        "/nosotros",
        "/postventa",
      ]);
      expect(PRIMARY_NAV_ITEMS.some((item) => item.label === "Inicio")).toBe(false);

      const solucionesItem = PRIMARY_NAV_ITEMS.find((item) => item.key === "soluciones");
      expect(solucionesItem?.hasSubmenu).toBe(true);

      const tecnologiasItem = PRIMARY_NAV_ITEMS.find((item) => item.key === "tecnologias");
      expect(tecnologiasItem).toEqual({
        key: "tecnologias",
        label: "Tecnologías",
        href: "/tecnologias",
      });

      expect(NAVBAR_CTA_ITEM).toEqual({
        key: "cotizador",
        label: "Cotizar",
        href: "/cotizador",
      });
    });

    it("expone las tres subopciones de Soluciones con las descripciones literales del HTML enlazadas a sus rutas dedicadas /soluciones/* (RF-10, RF-20)", () => {
      expect(SOLUTIONS_SUBMENU_ITEMS).toEqual([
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
      ]);
    });
  });

  describe("HERO_ROUTES, isHeroRoute e isSolutionsSubmenuItemActive (RF-11, RF-16, RF-20, CL-2)", () => {
    it("exporta exactamente las 4 rutas Hero oficiales y reconoce barras finales", () => {
      expect(HERO_ROUTES).toEqual([
        "/",
        "/soluciones/on-grid",
        "/soluciones/off-grid",
        "/soluciones/hibrido",
      ]);

      for (const route of [
        "/",
        "/soluciones/on-grid",
        "/soluciones/on-grid/",
        "/soluciones/off-grid",
        "/soluciones/off-grid/",
        "/soluciones/hibrido",
        " /soluciones/hibrido/// ",
      ]) {
        expect(isHeroRoute(route)).toBe(true);
      }

      for (const route of [
        "/soluciones",
        "/soluciones/",
        "/tecnologias",
        "/tecnologias/",
        "/cotizador",
        "/financiamiento",
        "/nosotros",
        "/soluciones/desconocida",
        "",
        null,
        undefined,
      ]) {
        expect(isHeroRoute(route)).toBe(false);
      }
    });

    it("detecta coincidencia exacta normalizada para subenlaces de Soluciones sin falsos positivos en el índice /soluciones", () => {
      expect(isSolutionsSubmenuItemActive("/soluciones/on-grid", "/soluciones/on-grid")).toBe(true);
      expect(isSolutionsSubmenuItemActive("/soluciones/on-grid/", "/soluciones/on-grid")).toBe(true);
      expect(isSolutionsSubmenuItemActive("/soluciones/off-grid", "/soluciones/off-grid")).toBe(true);
      expect(isSolutionsSubmenuItemActive("/soluciones/hibrido/", "/soluciones/hibrido")).toBe(true);

      expect(isSolutionsSubmenuItemActive("/soluciones", "/soluciones/on-grid")).toBe(false);
      expect(isSolutionsSubmenuItemActive("/soluciones/", "/soluciones/off-grid")).toBe(false);
      expect(isSolutionsSubmenuItemActive("/soluciones/on-grid", "/soluciones/off-grid")).toBe(false);
      expect(isSolutionsSubmenuItemActive("/", "/soluciones/hibrido")).toBe(false);
      expect(isSolutionsSubmenuItemActive(null, "/soluciones/on-grid")).toBe(false);
      expect(isSolutionsSubmenuItemActive(undefined, "/soluciones/on-grid")).toBe(false);
      expect(isSolutionsSubmenuItemActive("", "/soluciones/on-grid")).toBe(false);
    });
  });

  describe("resolveNavbarSurface y umbral NAVBAR_MORPH_SCROLL_PX = 40 (RF-8, RF-9, CL-7)", () => {
    it("exporta el umbral determinista de morph en 40 px", () => {
      expect(NAVBAR_MORPH_SCROLL_PX).toBe(40);
    });

    it("devuelve hero-overlay en Inicio únicamente mientras scrollY < 40 y dentro de la portada", () => {
      expect(
        resolveNavbarSurface({
          pathname: "/",
          scrollY: 0,
          heroHeight: 820,
          isOverDarkSection: false,
        }),
      ).toBe("hero-overlay");

      expect(
        resolveNavbarSurface({
          pathname: "/",
          scrollY: 39,
          heroHeight: 820,
          navbarBottomOffset: 88,
          isOverDarkSection: false,
        }),
      ).toBe("hero-overlay");
    });

    it("cambia a dark-surface en Inicio al alcanzar scrollY >= 40 mientras permanece sobre la fotografía Hero", () => {
      expect(
        resolveNavbarSurface({
          pathname: "/",
          scrollY: 40,
          heroHeight: 820,
          navbarBottomOffset: 88,
          isOverDarkSection: false,
        }),
      ).toBe("dark-surface");

      expect(
        resolveNavbarSurface({
          pathname: "/",
          scrollY: 731,
          heroHeight: 820,
          navbarBottomOffset: 88,
          isOverDarkSection: false,
        }),
      ).toBe("dark-surface");
    });

    it("devuelve light-surface en Inicio al superar el umbral del Hero sobre secciones claras", () => {
      expect(
        resolveNavbarSurface({
          pathname: "/",
          scrollY: 732,
          heroHeight: 820,
          navbarBottomOffset: 88,
          isOverDarkSection: false,
        }),
      ).toBe("light-surface");

      expect(
        resolveNavbarSurface({
          pathname: "/",
          scrollY: 1400,
          heroHeight: 820,
          isOverDarkSection: false,
        }),
      ).toBe("light-surface");
    });

    it("conmuta deterministamente en un recorrido completo por Inicio y al volver a scrollY < 40 (CL-7)", () => {
      const steps = [
        { scrollY: 0, isOverDarkSection: false, expected: "hero-overlay" },
        { scrollY: 40, isOverDarkSection: false, expected: "dark-surface" },
        { scrollY: 800, isOverDarkSection: false, expected: "light-surface" },
        { scrollY: 1600, isOverDarkSection: true, expected: "dark-surface" },
        { scrollY: 2400, isOverDarkSection: false, expected: "light-surface" },
        { scrollY: 3600, isOverDarkSection: true, expected: "dark-surface" },
        { scrollY: 20, isOverDarkSection: false, expected: "hero-overlay" },
      ] as const;

      for (const step of steps) {
        expect(
          resolveNavbarSurface({
            pathname: "/",
            scrollY: step.scrollY,
            heroHeight: 820,
            navbarBottomOffset: 88,
            isOverDarkSection: step.isOverDarkSection,
          }),
        ).toBe(step.expected);
      }
    });

    it("devuelve light-surface en Inicio cuando heroHeight es 0 o cuando scrollY alcanza heroThreshold menor a 40 px", () => {
      expect(
        resolveNavbarSurface({
          pathname: "/",
          scrollY: 0,
          heroHeight: 0,
          isOverDarkSection: false,
        }),
      ).toBe("light-surface");

      expect(
        resolveNavbarSurface({
          pathname: "/",
          scrollY: 0,
          heroHeight: 100,
          navbarBottomOffset: 88,
          isOverDarkSection: false,
        }),
      ).toBe("hero-overlay");

      expect(
        resolveNavbarSurface({
          pathname: "/",
          scrollY: 12,
          heroHeight: 100,
          navbarBottomOffset: 88,
          isOverDarkSection: false,
        }),
      ).toBe("light-surface");
    });

    it("activa hero-overlay -> dark-surface -> light-surface -> dark-surface respetando heroThreshold en las 3 rutas dedicadas de soluciones (RF-16, CL-2)", () => {
      const solutionHeroRoutes = [
        "/soluciones/on-grid",
        "/soluciones/on-grid/",
        "/soluciones/off-grid",
        "/soluciones/hibrido",
      ];

      const steps = [
        { scrollY: 0, isOverDarkSection: false, expected: "hero-overlay" },
        { scrollY: 39, isOverDarkSection: false, expected: "hero-overlay" },
        { scrollY: 40, isOverDarkSection: false, expected: "dark-surface" },
        { scrollY: 731, isOverDarkSection: false, expected: "dark-surface" },
        { scrollY: 732, isOverDarkSection: false, expected: "light-surface" },
        { scrollY: 1600, isOverDarkSection: true, expected: "dark-surface" },
        { scrollY: 15, isOverDarkSection: false, expected: "hero-overlay" },
      ] as const;

      for (const route of solutionHeroRoutes) {
        for (const step of steps) {
          expect(
            resolveNavbarSurface({
              pathname: route,
              scrollY: step.scrollY,
              heroHeight: 820,
              navbarBottomOffset: 88,
              isOverDarkSection: step.isOverDarkSection,
            }),
          ).toBe(step.expected);
        }
      }
    });

    it("respeta heroThreshold = Math.max(0, heroHeight - navbarBottomOffset) cuando heroHeight <= navbarBottomOffset (CL-2)", () => {
      for (const route of HERO_ROUTES) {
        expect(
          resolveNavbarSurface({
            pathname: route,
            scrollY: 0,
            heroHeight: 88,
            navbarBottomOffset: 88,
            isOverDarkSection: false,
          }),
        ).toBe("light-surface");

        expect(
          resolveNavbarSurface({
            pathname: route,
            scrollY: 0,
            heroHeight: 60,
            navbarBottomOffset: 88,
            isOverDarkSection: false,
          }),
        ).toBe("light-surface");

        expect(
          resolveNavbarSurface({
            pathname: route,
            scrollY: 0,
            heroHeight: 60,
            navbarBottomOffset: 88,
            isOverDarkSection: true,
          }),
        ).toBe("dark-surface");
      }
    });

    it("devuelve light-surface por defecto en las subpáginas claras y en /tecnologias (portada blanca de estudio)", () => {
      for (const route of [
        "/soluciones",
        "/tecnologias",
        "/tecnologias/",
        "/cotizador",
        "/financiamiento",
        "/nosotros",
      ]) {
        for (const scrollY of [0, 40, 600]) {
          expect(
            resolveNavbarSurface({
              pathname: route,
              scrollY,
              heroHeight: 0,
              isOverDarkSection: false,
            }),
          ).toBe("light-surface");

          // Incluso si hubiese heroHeight > 0 en DOM, no son rutas Hero oscuras
          expect(
            resolveNavbarSurface({
              pathname: route,
              scrollY,
              heroHeight: 800,
              isOverDarkSection: false,
            }),
          ).toBe("light-surface");
        }
      }
    });

    it("cambia a dark-surface en cualquier ruta cuando solapa una sección oscura (isOverDarkSection: true)", () => {
      for (const route of [
        "/",
        "/soluciones",
        "/soluciones/on-grid",
        "/soluciones/off-grid",
        "/soluciones/hibrido",
        "/tecnologias",
        "/cotizador",
        "/financiamiento",
        "/nosotros",
      ]) {
        expect(
          resolveNavbarSurface({
            pathname: route,
            scrollY: 1600,
            heroHeight: isHeroRoute(route) ? 820 : 0,
            isOverDarkSection: true,
          }),
        ).toBe("dark-surface");
      }
    });
  });

  describe("getActiveNavKey (RF-11, Spec 013 RF-1)", () => {
    it("identifica correctamente cada una de las seis rutas oficiales del sitio incluyendo /tecnologias", () => {
      expect(getActiveNavKey("/")).toBe("inicio");
      expect(getActiveNavKey("/soluciones")).toBe("soluciones");
      expect(getActiveNavKey("/tecnologias")).toBe("tecnologias");
      expect(getActiveNavKey("/financiamiento")).toBe("financiamiento");
      expect(getActiveNavKey("/nosotros")).toBe("nosotros");
      expect(getActiveNavKey("/cotizador")).toBe("cotizador");
    });

    it("soporta barras finales o subrutas y no marca enlaces primarios en / ni en /cotizador", () => {
      expect(getActiveNavKey("/soluciones/")).toBe("soluciones");
      expect(getActiveNavKey("/soluciones/on-grid")).toBe("soluciones");
      expect(getActiveNavKey("/soluciones/off-grid")).toBe("soluciones");
      expect(getActiveNavKey("/soluciones/hibrido")).toBe("soluciones");
      expect(getActiveNavKey("/tecnologias/")).toBe("tecnologias");
      expect(getActiveNavKey("/tecnologias/detalle")).toBe("tecnologias");
      expect(getActiveNavKey("/cotizador/")).toBe("cotizador");

      const activeOnHome = getActiveNavKey("/");
      expect(PRIMARY_NAV_ITEMS.some((item) => item.key === activeOnHome)).toBe(false);

      const activeOnCotizador = getActiveNavKey("/cotizador");
      expect(PRIMARY_NAV_ITEMS.some((item) => item.key === activeOnCotizador)).toBe(false);
    });

    it("devuelve null cuando el pathname es nulo, indefinido o desconocido", () => {
      expect(getActiveNavKey(null)).toBeNull();
      expect(getActiveNavKey(undefined)).toBeNull();
      expect(getActiveNavKey("")).toBeNull();
      expect(getActiveNavKey("/ruta-inexistente")).toBeNull();
    });
  });

  describe("didCrossViewportBreakpoint (RF-12, CL-6)", () => {
    it("detecta cuando el ancho cruza el umbral de 860 px (<= 860 móvil vs > 860 escritorio) en ambos sentidos", () => {
      expect(NAVBAR_BREAKPOINT_PX).toBe(860);
      expect(didCrossViewportBreakpoint(375, 1280)).toBe(true);
      expect(didCrossViewportBreakpoint(1280, 375)).toBe(true);
      expect(didCrossViewportBreakpoint(860, 861)).toBe(true);
      expect(didCrossViewportBreakpoint(861, 860)).toBe(true);
    });

    it("devuelve false cuando ambos anchos permanecen del mismo lado del umbral de 860 px", () => {
      expect(didCrossViewportBreakpoint(360, 860)).toBe(false);
      expect(didCrossViewportBreakpoint(861, 1440)).toBe(false);
      expect(didCrossViewportBreakpoint(860, 860)).toBe(false);
    });

    it("respeta un breakpoint personalizado cuando se especifica", () => {
      expect(didCrossViewportBreakpoint(768, 769, 768)).toBe(true);
      expect(didCrossViewportBreakpoint(769, 1024, 768)).toBe(false);
    });
  });

  describe("computeCompensatedScrollTop", () => {
    it("resta el desplazamiento de la barra fija por defecto (104 px) al tope de la sección", () => {
      expect(computeCompensatedScrollTop(900)).toBe(796);
      expect(computeCompensatedScrollTop(1200, 120)).toBe(1080);
    });

    it("nunca retorna valores negativos si la sección está cerca del borde superior", () => {
      expect(computeCompensatedScrollTop(50)).toBe(0);
      expect(computeCompensatedScrollTop(0)).toBe(0);
    });
  });

  describe("closeAllNavbarMenus (RF-12)", () => {
    it("devuelve ambos menús cerrados de forma inmutable", () => {
      expect(closeAllNavbarMenus()).toEqual({
        isSolutionsOpen: false,
        isMobileMenuOpen: false,
      });
    });
  });

  describe("NAVBAR_LOGIN_ITEM y shouldShowAdminLoginInNavbar (Spec 009 — RF-1)", () => {
    it("exporta el enlace Ingresar apuntando a /ingresar", () => {
      expect(NAVBAR_LOGIN_ITEM).toEqual({
        key: "ingresar",
        label: "Ingresar",
        href: "/ingresar",
      });
    });

    it("retorna true exclusivamente en Inicio ('/') y false en el resto de las rutas", () => {
      expect(shouldShowAdminLoginInNavbar("/")).toBe(true);
      expect(shouldShowAdminLoginInNavbar(" / ")).toBe(true);

      for (const route of [
        "/soluciones",
        "/soluciones/",
        "/soluciones/on-grid",
        "/soluciones/off-grid",
        "/soluciones/hibrido",
        "/tecnologias",
        "/tecnologias/",
        "/financiamiento",
        "/nosotros",
        "/cotizador",
        "/ingresar",
        "/administrador",
        "/admin",
        "",
        null,
        undefined,
      ]) {
        expect(shouldShowAdminLoginInNavbar(route)).toBe(false);
      }
    });
  });
});
