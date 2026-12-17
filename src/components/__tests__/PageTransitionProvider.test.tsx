import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  PageTransitionProvider,
  usePageTransition,
} from "@/components/PageTransitionProvider";
import { NAVIGATION_SAFETY_TIMEOUT_MS } from "@/lib/page-transition-logic";
import { findRetiredPaletteMatches } from "@/lib/palette-audit";

const pushMock = vi.fn();
let mockedPathname = "/";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: pushMock,
  }),
  usePathname: () => mockedPathname,
}));

function mockMatchMedia(reducedMotion: boolean) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches:
        query === "(prefers-reduced-motion: reduce)" ? reducedMotion : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

function ProgrammaticTrigger({
  href = "/soluciones/hibrido",
}: {
  readonly href?: string;
}) {
  const transition = usePageTransition();
  return (
    <button type="button" onClick={() => transition?.navigateTo(href)}>
      Ir desde carrusel
    </button>
  );
}

describe("PageTransitionProvider (cambio directo estilo Openbrief: 0 flash blanco, 0 velo, 0 logo)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    pushMock.mockReset();
    mockedPathname = "/";
    mockMatchMedia(false);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("inicia en fase idle con data-route-kind='public' en Inicio y sin cortina Iris ni loader", () => {
    const { container } = render(
      <PageTransitionProvider>
        <a href="/cotizador">Cotizar</a>
      </PageTransitionProvider>,
    );

    const stage = container.querySelector(".sw-page-stage");
    expect(stage).not.toBeNull();
    expect(stage?.getAttribute("data-transition-phase")).toBe("idle");
    expect(stage?.getAttribute("data-route-kind")).toBe("public");
    expect(container.querySelector(".sw-route-loader-backdrop")).toBeNull();
    expect(container.querySelector(".sw-iris-overlay")).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("dispara router.push de inmediato manteniendo la vista visible y resuelve directo a idle sin flash de opacity: 0", () => {
    const { container, rerender } = render(
      <PageTransitionProvider>
        <a href="/cotizador">Cotizar</a>
      </PageTransitionProvider>,
    );

    const link = screen.getByRole("link", { name: "Cotizar" });
    const clickEvent = new MouseEvent("click", {
      bubbles: true,
      cancelable: true,
      button: 0,
    });

    act(() => {
      link.dispatchEvent(clickEvent);
    });

    expect(clickEvent.defaultPrevented).toBe(true);
    expect(pushMock).toHaveBeenCalledTimes(1);
    expect(pushMock).toHaveBeenCalledWith("/cotizador");
    expect(
      container.querySelector('[data-transition-phase="waiting"]'),
    ).not.toBeNull();

    // Sin pantalla blanca ni logo aunque demore
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(screen.queryByRole("status")).toBeNull();
    expect(container.querySelector(".sw-route-loader-backdrop")).toBeNull();

    mockedPathname = "/cotizador";
    rerender(
      <PageTransitionProvider>
        <a href="/cotizador">Cotizar</a>
      </PageTransitionProvider>,
    );

    const stage = container.querySelector(".sw-page-stage");
    expect(stage?.getAttribute("data-transition-phase")).toBe("idle");
    expect(stage?.getAttribute("data-route-kind")).toBe("dedicated");
  });

  it("en rutas públicas (incluyendo /nosotros -> /#postventa) cambia directo a idle con data-route-kind='public'", () => {
    mockedPathname = "/nosotros";
    const { container, rerender } = render(
      <PageTransitionProvider>
        <a href="/#postventa">Postventa</a>
      </PageTransitionProvider>,
    );

    act(() => {
      fireEvent.click(screen.getByRole("link", { name: "Postventa" }));
    });
    expect(pushMock).toHaveBeenCalledWith("/#postventa");

    mockedPathname = "/";
    rerender(
      <PageTransitionProvider>
        <a href="/#postventa">Postventa</a>
      </PageTransitionProvider>,
    );

    const stage = container.querySelector(".sw-page-stage");
    expect(stage?.getAttribute("data-transition-phase")).toBe("idle");
    expect(stage?.getAttribute("data-route-kind")).toBe("public");
  });

  it("resuelve redirecciones del servidor (ej. /administrador -> /ingresar) y resguardo de 6000 ms", () => {
    const { container, rerender } = render(
      <PageTransitionProvider>
        <a href="/administrador">Admin</a>
        <a href="/nosotros">Nosotros</a>
      </PageTransitionProvider>,
    );

    act(() => {
      fireEvent.click(screen.getByRole("link", { name: "Admin" }));
    });
    mockedPathname = "/ingresar";
    rerender(
      <PageTransitionProvider>
        <a href="/administrador">Admin</a>
        <a href="/nosotros">Nosotros</a>
      </PageTransitionProvider>,
    );
    expect(
      container.querySelector('[data-transition-phase="idle"]'),
    ).not.toBeNull();

    act(() => {
      fireEvent.click(screen.getByRole("link", { name: "Nosotros" }));
    });
    expect(
      container.querySelector('[data-transition-phase="waiting"]'),
    ).not.toBeNull();

    act(() => {
      vi.advanceTimersByTime(NAVIGATION_SAFETY_TIMEOUT_MS);
    });
    expect(
      container.querySelector('[data-transition-phase="idle"]'),
    ).not.toBeNull();
  });

  it("soporta navegación programática vía usePageTransition() y cancela si ocurre popstate", () => {
    const { container } = render(
      <PageTransitionProvider>
        <ProgrammaticTrigger />
      </PageTransitionProvider>,
    );

    act(() => {
      fireEvent.click(
        screen.getByRole("button", { name: "Ir desde carrusel" }),
      );
    });
    expect(pushMock).toHaveBeenCalledWith("/soluciones/hibrido");

    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(
      container.querySelector('[data-transition-phase="idle"]'),
    ).not.toBeNull();
  });

  it("no intercepta enlaces externos, mailto, tel, anclas locales, nueva pestaña ni aria-disabled", () => {
    render(
      <PageTransitionProvider>
        <a href="https://example.com">Externo</a>
        <a href="mailto:hola@panelios.cl">Correo</a>
        <a href="tel:+56965919089">Teléfono</a>
        <a href="#proposito">Ancla</a>
        <a href="/nosotros" target="_blank" rel="noreferrer">
          Nueva pestaña
        </a>
        <a href="/nosotros" aria-disabled="true">
          Deshabilitado
        </a>
      </PageTransitionProvider>,
    );

    for (const name of [
      "Externo",
      "Correo",
      "Teléfono",
      "Ancla",
      "Nueva pestaña",
      "Deshabilitado",
    ]) {
      act(() => {
        fireEvent.click(screen.getByRole("link", { name }));
      });
    }

    expect(pushMock).not.toHaveBeenCalled();
  });

  it("elimina src/app/loading.tsx y mantiene page-transition.css sin opacity: 0 en .sw-page-stage ni velos blancos", () => {
    expect(existsSync(resolve(process.cwd(), "src/app/loading.tsx"))).toBe(
      false,
    );

    const css = readFileSync(
      resolve(process.cwd(), "src/components/page-transition.css"),
      "utf-8",
    );

    const stageBlockMatch = css.match(/\.sw-page-stage\s*\{[^}]*\}/);
    expect(stageBlockMatch).not.toBeNull();
    expect(stageBlockMatch?.[0]).not.toMatch(/opacity:\s*0(?:\s|;|})/);
    expect(css).not.toMatch(/sw-route-loader-backdrop/);
    expect(css).not.toMatch(/sw-route-loading-screen/);
    expect(css).not.toMatch(/swRouteExit/);
    expect(css).not.toMatch(/swRouteEnter/);
    expect(findRetiredPaletteMatches(css)).toEqual([]);
  });
});
