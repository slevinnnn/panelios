import { readFileSync } from "node:fs";
import path from "node:path";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SeismicCanvasStage } from "@/components/SeismicCanvasStage";
import { findRetiredPaletteMatches } from "@/lib/palette-audit";

interface MockMatchMediaController {
  matches: boolean;
  setMatches: (next: boolean) => void;
  listeners: Set<(event: MediaQueryListEvent) => void>;
}

function createMatchMediaMock(initialMatches = false): MockMatchMediaController {
  const listeners = new Set<(event: MediaQueryListEvent) => void>();
  const controller: MockMatchMediaController = {
    matches: initialMatches,
    listeners,
    setMatches(next: boolean) {
      controller.matches = next;
      const event = { matches: next, media: "(prefers-reduced-motion: reduce)" } as MediaQueryListEvent;
      for (const listener of listeners) {
        listener(event);
      }
    },
  };

  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      get matches() {
        return query.includes("prefers-reduced-motion") ? controller.matches : false;
      },
      media: query,
      onchange: null,
      addEventListener: vi.fn((_type: string, cb: (event: MediaQueryListEvent) => void) => {
        listeners.add(cb);
      }),
      removeEventListener: vi.fn((_type: string, cb: (event: MediaQueryListEvent) => void) => {
        listeners.delete(cb);
      }),
      addListener: vi.fn((cb: (event: MediaQueryListEvent) => void) => {
        listeners.add(cb);
      }),
      removeListener: vi.fn((cb: (event: MediaQueryListEvent) => void) => {
        listeners.delete(cb);
      }),
      dispatchEvent: vi.fn(),
    })),
  });

  return controller;
}

function createMockCanvas2DContext(): CanvasRenderingContext2D {
  const gradientStub = {
    addColorStop: vi.fn(),
  };

  return {
    save: vi.fn(),
    restore: vi.fn(),
    scale: vi.fn(),
    setTransform: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    arc: vi.fn(),
    ellipse: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    setLineDash: vi.fn(),
    createLinearGradient: vi.fn(() => gradientStub),
    createRadialGradient: vi.fn(() => gradientStub),
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    lineCap: "butt",
    lineJoin: "miter",
    lineDashOffset: 0,
    globalAlpha: 1,
    filter: "none",
    shadowColor: "",
    shadowBlur: 0,
  } as unknown as CanvasRenderingContext2D;
}

let originalIntersectionObserver: typeof IntersectionObserver | undefined;
let originalResizeObserver: typeof ResizeObserver | undefined;
let originalGetContext: typeof HTMLCanvasElement.prototype.getContext;
let originalHiddenDescriptor: PropertyDescriptor | undefined;

beforeEach(() => {
  originalIntersectionObserver = globalThis.IntersectionObserver;
  originalResizeObserver = globalThis.ResizeObserver;
  originalGetContext = HTMLCanvasElement.prototype.getContext;
  originalHiddenDescriptor = Object.getOwnPropertyDescriptor(document, "hidden");
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  globalThis.IntersectionObserver = originalIntersectionObserver as typeof IntersectionObserver;
  globalThis.ResizeObserver = originalResizeObserver as typeof ResizeObserver;
  HTMLCanvasElement.prototype.getContext = originalGetContext;
  if (originalHiddenDescriptor) {
    Object.defineProperty(document, "hidden", originalHiddenDescriptor);
  } else {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => false,
    });
  }
});

describe("SeismicCanvasStage (Spec 005 T8: RF-12 a RF-17, RNF-1 a RNF-4, CL-2 a CL-6)", () => {
  it("renderiza un marco oscuro limpio sin excepciones cuando getContext('2d') devuelve null: 0 textos visibles, 0 botones y 0 aria-live (CL-2, RF-14, RF-15)", () => {
    createMatchMediaMock(false);
    // @ts-expect-error simulación intencional de ausencia en JSDOM
    globalThis.IntersectionObserver = undefined;
    HTMLCanvasElement.prototype.getContext = vi.fn(() => null);

    const { container } = render(<SeismicCanvasStage />);

    const frame = container.querySelector<HTMLElement>(".sw-seismic-frame.sw-canvas-stage");
    expect(frame).not.toBeNull();
    expect(frame).toHaveAttribute("data-canvas-fallback", "true");
    expect(frame?.getAttribute("aria-label")?.trim().length).toBeGreaterThan(10);

    const canvas = container.querySelector<HTMLCanvasElement>("canvas");
    expect(canvas).not.toBeNull();
    expect(canvas).toHaveAttribute("aria-hidden", "true");
    expect(canvas).not.toHaveAttribute("tabindex");

    // 0 botones, 0 textos visibles, 0 aria-live y 0 overlays de estado/controles
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(container.textContent?.trim()).toBe("");
    expect(container.querySelector("[aria-live]")).toBeNull();
    expect(container.querySelector(".frame-status, .sw-seismic-badge")).toBeNull();
    expect(container.querySelector(".frame-controls, .sw-seismic-controls")).toBeNull();
  });

  it("ejecuta el bucle rAF con contexto 2D dibujando la escena sin textos ni controles superpuestos (RF-12, RF-13, RF-14, RF-15)", () => {
    createMatchMediaMock(false);
    const mockCtx = createMockCanvas2DContext();
    HTMLCanvasElement.prototype.getContext = vi.fn(() => mockCtx) as unknown as typeof HTMLCanvasElement.prototype.getContext;

    const rafCallbacks: FrameRequestCallback[] = [];
    let rafIdCounter = 1;
    const rafSpy = vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      rafCallbacks.push(cb);
      return rafIdCounter++;
    });

    const { container } = render(<SeismicCanvasStage />);
    const frame = container.querySelector<HTMLElement>(".sw-seismic-frame.sw-canvas-stage");
    expect(frame).toHaveAttribute("data-canvas-fallback", "false");

    // 0 botones, 0 textos visibles, 0 aria-live
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(container.textContent?.trim()).toBe("");
    expect(container.querySelector("[aria-live]")).toBeNull();

    // El lienzo dibuja la escena y avanza ticks de rAF
    expect(mockCtx.fillRect).toHaveBeenCalled();
    expect(mockCtx.arc).toHaveBeenCalled();
    expect(rafSpy).toHaveBeenCalled();

    act(() => {
      const cb1 = rafCallbacks.shift();
      cb1?.(1000);
      const cb2 = rafCallbacks.shift();
      cb2?.(1040);
    });

    expect(rafSpy.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it("pausa automáticamente al salir del viewport o al ocultarse la pestaña, reanuda al volver y limpia observadores al desmontar (RF-16, CL-3, RNF-4)", () => {
    createMatchMediaMock(false);
    const mockCtx = createMockCanvas2DContext();
    HTMLCanvasElement.prototype.getContext = vi.fn(() => mockCtx) as unknown as typeof HTMLCanvasElement.prototype.getContext;

    let ioCallback: IntersectionObserverCallback | null = null;
    const ioDisconnect = vi.fn();
    const roDisconnect = vi.fn();

    class MockIntersectionObserver {
      constructor(cb: IntersectionObserverCallback) {
        ioCallback = cb;
      }
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = ioDisconnect;
      takeRecords = vi.fn(() => []);
      root = null;
      rootMargin = "";
      thresholds = [];
    }

    class MockResizeObserver {
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = roDisconnect;
    }

    globalThis.IntersectionObserver = MockIntersectionObserver as unknown as typeof IntersectionObserver;
    globalThis.ResizeObserver = MockResizeObserver as unknown as typeof ResizeObserver;

    let rafId = 1;
    const rafSpy = vi.spyOn(window, "requestAnimationFrame").mockImplementation(() => rafId++);
    const cancelSpy = vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});

    let isHidden = false;
    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => isHidden,
    });

    const { unmount } = render(<SeismicCanvasStage />);
    expect(rafSpy).toHaveBeenCalledTimes(1);

    // Sale del viewport -> cancela rAF
    act(() => {
      ioCallback?.(
        [{ isIntersecting: false } as IntersectionObserverEntry],
        {} as IntersectionObserver,
      );
    });
    expect(cancelSpy).toHaveBeenCalled();

    // Vuelve al viewport -> reanuda rAF
    const callsAfterLeave = rafSpy.mock.calls.length;
    act(() => {
      ioCallback?.(
        [{ isIntersecting: true } as IntersectionObserverEntry],
        {} as IntersectionObserver,
      );
    });
    expect(rafSpy.mock.calls.length).toBeGreaterThan(callsAfterLeave);

    // Pestaña pasa a segundo plano -> cancela rAF; al volver -> reanuda rAF
    const cancelCountBeforeHide = cancelSpy.mock.calls.length;
    const rafCountBeforeHide = rafSpy.mock.calls.length;
    act(() => {
      isHidden = true;
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(cancelSpy.mock.calls.length).toBeGreaterThan(cancelCountBeforeHide);

    act(() => {
      isHidden = false;
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(rafSpy.mock.calls.length).toBeGreaterThan(rafCountBeforeHide);

    // Desmontar limpia observadores y rAF sin errores (RNF-4)
    unmount();
    expect(ioDisconnect).toHaveBeenCalledTimes(1);
    expect(roDisconnect).toHaveBeenCalledTimes(1);
  });

  it("bajo prefers-reduced-motion: reduce muestra fotograma estático oasis (15.0 s) sin rAF y reacciona en vivo a matchMedia (RF-17, CL-4)", () => {
    const media = createMatchMediaMock(true);
    const mockCtx = createMockCanvas2DContext();
    HTMLCanvasElement.prototype.getContext = vi.fn(() => mockCtx) as unknown as typeof HTMLCanvasElement.prototype.getContext;

    const rafSpy = vi.spyOn(window, "requestAnimationFrame").mockImplementation(() => 1);
    const cancelSpy = vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});

    const { container } = render(<SeismicCanvasStage />);
    const frame = container.querySelector<HTMLElement>(".sw-seismic-frame.sw-canvas-stage");

    expect(frame).toHaveAttribute("data-reduced-motion", "true");
    // No inicia bucle continuo rAF, pero sí dibuja el fotograma estático oasis
    expect(rafSpy).not.toHaveBeenCalled();
    expect(mockCtx.fillRect).toHaveBeenCalled();

    // Cambio dinámico en matchMedia: reduce -> no-preference reanuda el ciclo
    act(() => {
      media.setMatches(false);
    });
    expect(frame).toHaveAttribute("data-reduced-motion", "false");
    expect(rafSpy).toHaveBeenCalled();

    // Cambio dinámico de vuelta a reduce -> detiene el ciclo y regresa a fotograma estático oasis
    act(() => {
      media.setMatches(true);
    });
    expect(frame).toHaveAttribute("data-reduced-motion", "true");
    expect(cancelSpy).toHaveBeenCalled();
  });

  it("cumple auditoría de 0 colores retirados y estilos exactos del marco HTML original (RF-12, RF-14, RNF-2, RNF-3)", () => {
    const tsxPath = path.resolve(__dirname, "../SeismicCanvasStage.tsx");
    const cssPath = path.resolve(__dirname, "../seismic-canvas-stage.css");
    const tsx = readFileSync(tsxPath, "utf8");
    const css = readFileSync(cssPath, "utf8");

    expect(findRetiredPaletteMatches(tsx)).toEqual([]);
    expect(findRetiredPaletteMatches(css)).toEqual([]);

    // Contratos del marco idénticos al HTML original
    expect(css).toMatch(/aspect-ratio:\s*16\s*\/\s*9\.4/);
    expect(css).toMatch(/min-height:\s*360px/);
    expect(css).toMatch(/max-height:\s*640px/);
    expect(css).toMatch(/border-radius:\s*24px/);
    expect(css).toMatch(/background:\s*#080c13/i);
    expect(css).toMatch(/box-shadow:\s*0\s+24px\s+64px\s+rgba\(\s*15,\s*23,\s*42,\s*0\.12\s*\)/);
    expect(css).toMatch(/@media\s*\(\s*max-width:\s*720px\s*\)/);
    expect(css).toMatch(/aspect-ratio:\s*4\s*\/\s*3/);
    expect(css).toMatch(/border-radius:\s*18px/);

    // Sin clases ni controles superpuestos dentro de la animación
    expect(tsx).not.toMatch(/frame-status|frame-controls|sw-seismic-badge|sw-seismic-controls|aria-live/);
    expect(css).not.toMatch(/frame-status|frame-controls|sw-seismic-badge|sw-seismic-controls/);
  });
});
