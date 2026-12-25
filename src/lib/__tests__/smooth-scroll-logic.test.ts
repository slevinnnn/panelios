import { describe, expect, it } from "vitest";
import {
  SMOOTH_SCROLL_CONFIG,
  isDocumentScrollLocked,
  shouldEnableSmoothScroll,
  shouldPreventSmoothScrollNode,
} from "@/lib/smooth-scroll-logic";

describe("smooth-scroll-logic (Lenis editorial en rutas públicas)", () => {
  it("expone la calibración editorial estilo ClearPath (wheelMultiplier < 1, lerp suave, táctil nativo)", () => {
    expect(SMOOTH_SCROLL_CONFIG.wheelMultiplier).toBe(0.72);
    expect(SMOOTH_SCROLL_CONFIG.lerp).toBe(0.085);
    expect(SMOOTH_SCROLL_CONFIG.smoothWheel).toBe(true);
    expect(SMOOTH_SCROLL_CONFIG.syncTouch).toBe(false);
    expect(SMOOTH_SCROLL_CONFIG.anchorOffsetPx).toBe(-112);
  });

  it("habilita Smooth Scroll en todas las páginas públicas editoriales y postventa", () => {
    const enabledRoutes = [
      "/",
      "/soluciones",
      "/soluciones/on-grid",
      "/soluciones/off-grid",
      "/soluciones/hibrido",
      "/soluciones/hibrido/",
      "/tecnologias",
      "/financiamiento",
      "/nosotros",
      "/postventa",
      "/postventa/mi-sistema",
    ];

    for (const route of enabledRoutes) {
      expect(shouldEnableSmoothScroll(route), route).toBe(true);
    }
  });

  it("deshabilita Smooth Scroll en herramientas utilitarias (/cotizador, /administrador, /admin, /ingresar)", () => {
    const excludedRoutes = [
      "/cotizador",
      "/cotizador/",
      "/administrador",
      "/administrador/cotizaciones",
      "/admin",
      "/admin/panel",
      "/ingresar",
    ];

    for (const route of excludedRoutes) {
      expect(shouldEnableSmoothScroll(route), route).toBe(false);
    }
  });

  it("previene la interceptación sobre modales, diálogos accesibles y contenedores data-lenis-prevent", () => {
    const normalDiv = document.createElement("div");
    expect(shouldPreventSmoothScrollNode(normalDiv)).toBe(false);
    expect(shouldPreventSmoothScrollNode(null)).toBe(false);

    const preventDiv = document.createElement("div");
    preventDiv.setAttribute("data-lenis-prevent", "");
    expect(shouldPreventSmoothScrollNode(preventDiv)).toBe(true);

    const dialog = document.createElement("div");
    dialog.setAttribute("role", "dialog");
    expect(shouldPreventSmoothScrollNode(dialog)).toBe(true);

    const modal = document.createElement("div");
    modal.setAttribute("aria-modal", "true");
    expect(shouldPreventSmoothScrollNode(modal)).toBe(true);
  });

  it("detecta cuando un modal o cajón bloquea el scroll del documento", () => {
    expect(isDocumentScrollLocked("", "")).toBe(false);
    expect(isDocumentScrollLocked("auto", "")).toBe(false);
    expect(isDocumentScrollLocked("hidden", "")).toBe(true);
    expect(isDocumentScrollLocked("clip", "")).toBe(true);
    expect(isDocumentScrollLocked("", "hidden")).toBe(true);
  });
});
