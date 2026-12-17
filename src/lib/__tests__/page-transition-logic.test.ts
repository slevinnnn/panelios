import { describe, expect, it } from "vitest";
import * as transitionLogic from "@/lib/page-transition-logic";
import {
  LOADING_LOGO_DELAY_MS,
  NAVIGATION_SAFETY_TIMEOUT_MS,
  ROUTE_ENTER_DEDICATED_MS,
  ROUTE_ENTER_PUBLIC_MS,
  ROUTE_EXIT_MS,
  didRouteResolve,
  isPublicShowcaseRoute,
  normalizePathname,
  resolveRouteEnterDurationMs,
  shouldInterceptLinkClick,
  shouldRevealDelayedLoader,
} from "@/lib/page-transition-logic";
import type { LinkInterceptionInput } from "@/lib/page-transition-logic";

const BASE_CLICK: LinkInterceptionInput = {
  href: "/cotizador",
  target: null,
  hasDownload: false,
  defaultPrevented: false,
  button: 0,
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  currentPathname: "/",
  currentOrigin: "https://panelios.cl",
};

describe("page-transition-logic", () => {
  it("expone tiempos estilo Openbrief dentro de las cotas de Spec 011 y sin restos de Iris", () => {
    expect(ROUTE_EXIT_MS).toBe(160);
    expect(ROUTE_EXIT_MS).toBeGreaterThanOrEqual(140);
    expect(ROUTE_EXIT_MS).toBeLessThanOrEqual(180);

    expect(ROUTE_ENTER_PUBLIC_MS).toBe(140);
    expect(ROUTE_ENTER_PUBLIC_MS).toBeLessThanOrEqual(160);

    expect(ROUTE_ENTER_DEDICATED_MS).toBe(220);
    expect(ROUTE_ENTER_DEDICATED_MS).toBeGreaterThanOrEqual(180);
    expect(ROUTE_ENTER_DEDICATED_MS).toBeLessThanOrEqual(260);

    expect(LOADING_LOGO_DELAY_MS).toBe(180);
    expect(NAVIGATION_SAFETY_TIMEOUT_MS).toBe(6000);

    expect("IRIS_EXPAND_MS" in transitionLogic).toBe(false);
    expect("IRIS_CONTRACT_MS" in transitionLogic).toBe(false);
    expect("computeIrisRadius" in transitionLogic).toBe(false);
  });

  it("identifica exactamente las 8 rutas públicas con pie de página frente a las rutas dedicadas", () => {
    const publicRoutes = [
      "/",
      "/soluciones",
      "/soluciones/",
      "/soluciones/on-grid",
      "/soluciones/off-grid",
      "/soluciones/hibrido",
      "/soluciones/hibrido/",
      "/tecnologias",
      "/tecnologias/",
      "/financiamiento",
      "/nosotros",
    ];
    for (const route of publicRoutes) {
      expect(isPublicShowcaseRoute(route)).toBe(true);
      expect(resolveRouteEnterDurationMs(route)).toBe(ROUTE_ENTER_PUBLIC_MS);
    }

    const dedicatedRoutes = [
      "/cotizador",
      "/cotizador/",
      "/ingresar",
      "/administrador",
      "/admin",
      "/pausa",
      "/mantencion",
      "/soluciones/inexistente",
    ];
    for (const route of dedicatedRoutes) {
      expect(isPublicShowcaseRoute(route)).toBe(false);
      expect(resolveRouteEnterDurationMs(route)).toBe(ROUTE_ENTER_DEDICATED_MS);
    }
  });

  it("normaliza rutas con y sin barra final", () => {
    expect(normalizePathname("")).toBe("/");
    expect(normalizePathname("/")).toBe("/");
    expect(normalizePathname("/soluciones/")).toBe("/soluciones");
    expect(normalizePathname("/soluciones/hibrido/")).toBe(
      "/soluciones/hibrido",
    );
    expect(normalizePathname("/tecnologias/")).toBe("/tecnologias");
    expect(normalizePathname("/cotizador")).toBe("/cotizador");
  });

  it("resuelve tanto llegadas directas como redirecciones de servidor mediante didRouteResolve", () => {
    expect(didRouteResolve("/", "/")).toBe(false);
    expect(didRouteResolve("/soluciones/", "/soluciones")).toBe(false);

    expect(didRouteResolve("/cotizador", "/")).toBe(true);
    expect(didRouteResolve("/administrador", "/admin")).toBe(true);
    expect(didRouteResolve("/ingresar", "/administrador")).toBe(true);
    expect(didRouteResolve("/administrador", "/ingresar")).toBe(true);
  });

  it("muestra el loader retrasado únicamente en fase waiting al alcanzar el umbral de 180 ms", () => {
    expect(shouldRevealDelayedLoader("idle", 500)).toBe(false);
    expect(shouldRevealDelayedLoader("exiting", 500)).toBe(false);
    expect(shouldRevealDelayedLoader("entering", 500)).toBe(false);

    expect(shouldRevealDelayedLoader("waiting", 0)).toBe(false);
    expect(shouldRevealDelayedLoader("waiting", 179)).toBe(false);
    expect(shouldRevealDelayedLoader("waiting", 180)).toBe(true);
    expect(shouldRevealDelayedLoader("waiting", 320)).toBe(true);
    expect(shouldRevealDelayedLoader("waiting", 200, 250)).toBe(false);
    expect(shouldRevealDelayedLoader("waiting", 250, 250)).toBe(true);
  });

  it("intercepta clics primarios hacia rutas internas distintas y conserva query y hash", () => {
    expect(shouldInterceptLinkClick(BASE_CLICK)).toEqual({
      destinationUrl: "/cotizador",
      destinationPathname: "/cotizador",
    });

    expect(
      shouldInterceptLinkClick({
        ...BASE_CLICK,
        href: "/soluciones/hibrido?origen=hero#beneficios",
      }),
    ).toEqual({
      destinationUrl: "/soluciones/hibrido?origen=hero#beneficios",
      destinationPathname: "/soluciones/hibrido",
    });

    expect(
      shouldInterceptLinkClick({
        ...BASE_CLICK,
        href: "https://panelios.cl/nosotros",
      }),
    ).toEqual({
      destinationUrl: "/nosotros",
      destinationPathname: "/nosotros",
    });

    expect(
      shouldInterceptLinkClick({
        ...BASE_CLICK,
        href: "/administrador",
        currentPathname: "/ingresar",
      }),
    ).toEqual({
      destinationUrl: "/administrador",
      destinationPathname: "/administrador",
    });

    // Navegación entre rutas distintas con ancla #hash (CL-2)
    expect(
      shouldInterceptLinkClick({
        ...BASE_CLICK,
        href: "/#postventa",
        currentPathname: "/nosotros",
      }),
    ).toEqual({
      destinationUrl: "/#postventa",
      destinationPathname: "/",
    });
  });

  it("ignora clics con modificadores, botón secundario, target=_blank, download o defaultPrevented", () => {
    expect(
      shouldInterceptLinkClick({ ...BASE_CLICK, ctrlKey: true }),
    ).toBeNull();
    expect(
      shouldInterceptLinkClick({ ...BASE_CLICK, metaKey: true }),
    ).toBeNull();
    expect(
      shouldInterceptLinkClick({ ...BASE_CLICK, shiftKey: true }),
    ).toBeNull();
    expect(
      shouldInterceptLinkClick({ ...BASE_CLICK, altKey: true }),
    ).toBeNull();
    expect(shouldInterceptLinkClick({ ...BASE_CLICK, button: 1 })).toBeNull();
    expect(
      shouldInterceptLinkClick({ ...BASE_CLICK, target: "_blank" }),
    ).toBeNull();
    expect(
      shouldInterceptLinkClick({ ...BASE_CLICK, hasDownload: true }),
    ).toBeNull();
    expect(
      shouldInterceptLinkClick({ ...BASE_CLICK, defaultPrevented: true }),
    ).toBeNull();
  });

  it("ignora enlaces externos, protocolos mailto/tel/javascript, anclas locales y misma ruta", () => {
    expect(
      shouldInterceptLinkClick({
        ...BASE_CLICK,
        href: "https://externo.example.com/cotizador",
      }),
    ).toBeNull();
    expect(
      shouldInterceptLinkClick({
        ...BASE_CLICK,
        href: "mailto:gmromanivan@gmail.com",
      }),
    ).toBeNull();
    expect(
      shouldInterceptLinkClick({
        ...BASE_CLICK,
        href: "tel:+56965919089",
      }),
    ).toBeNull();
    expect(
      shouldInterceptLinkClick({
        ...BASE_CLICK,
        href: "javascript:void(0)",
      }),
    ).toBeNull();
    expect(
      shouldInterceptLinkClick({
        ...BASE_CLICK,
        href: "#cobertura",
      }),
    ).toBeNull();
    expect(
      shouldInterceptLinkClick({
        ...BASE_CLICK,
        href: "/soluciones/hibrido#faq",
        currentPathname: "/soluciones/hibrido",
      }),
    ).toBeNull();
    expect(
      shouldInterceptLinkClick({
        ...BASE_CLICK,
        href: "/soluciones/",
        currentPathname: "/soluciones",
      }),
    ).toBeNull();
  });
});
