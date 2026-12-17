import { readFileSync } from "node:fs";
import path from "node:path";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TecnologiasCanvas25D } from "@/components/TecnologiasCanvas25D";
import { findRetiredPaletteMatches } from "@/lib/palette-audit";
import {
  computeBatterySimulation,
  computeInverterSimulation,
  computePanelsSimulation,
  computeSeismicSimulation,
} from "@/lib/tecnologias-logic";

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
      const event = {
        matches: next,
        media: "(prefers-reduced-motion: reduce)",
      } as MediaQueryListEvent;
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
      addEventListener: vi.fn(
        (_type: string, cb: (event: MediaQueryListEvent) => void) => {
          listeners.add(cb);
        },
      ),
      removeEventListener: vi.fn(
        (_type: string, cb: (event: MediaQueryListEvent) => void) => {
          listeners.delete(cb);
        },
      ),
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
    bezierCurveTo: vi.fn(),
    arc: vi.fn(),
    ellipse: vi.fn(),
    roundRect: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    fillText: vi.fn(),
    strokeText: vi.fn(),
    measureText: vi.fn(() => ({ width: 40 })),
    setLineDash: vi.fn(),
    createLinearGradient: vi.fn(() => gradientStub),
    createRadialGradient: vi.fn(() => gradientStub),
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    lineCap: "butt",
    lineJoin: "miter",
    lineDashOffset: 0,
    font: "",
    textAlign: "left",
    textBaseline: "alphabetic",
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
let originalDprDescriptor: PropertyDescriptor | undefined;

beforeEach(() => {
  originalIntersectionObserver = globalThis.IntersectionObserver;
  originalResizeObserver = globalThis.ResizeObserver;
  originalGetContext = HTMLCanvasElement.prototype.getContext;
  originalHiddenDescriptor = Object.getOwnPropertyDescriptor(document, "hidden");
  originalDprDescriptor = Object.getOwnPropertyDescriptor(window, "devicePixelRatio");
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  globalThis.IntersectionObserver =
    originalIntersectionObserver as typeof IntersectionObserver;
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
  if (originalDprDescriptor) {
    Object.defineProperty(window, "devicePixelRatio", originalDprDescriptor);
  }
});

describe("TecnologiasCanvas25D (Spec 013 T3: 4 escenas isométricas 2.5D)", () => {
  it("renderiza respaldo limpio sin excepciones cuando getContext('2d') devuelve null", () => {
    createMatchMediaMock(false);
    // @ts-expect-error simulación intencional en JSDOM
    globalThis.IntersectionObserver = undefined;
    HTMLCanvasElement.prototype.getContext = vi.fn(() => null);
    const rafSpy = vi.spyOn(window, "requestAnimationFrame").mockImplementation(() => 1);

    const panelsSim = computePanelsSimulation(2, "verano", [
      "celular",
      "router",
      "notebook",
      "refrigerador",
    ]);

    const { container } = render(
      <TecnologiasCanvas25D tab="paneles" simulation={panelsSim} />,
    );

    const figure = container.querySelector<HTMLElement>("figure.sw-tech-canvas-stage");
    expect(figure).not.toBeNull();
    expect(figure).toHaveAttribute("role", "img");
    expect(figure).toHaveAttribute("data-tech-scene", "paneles");
    expect(figure).toHaveAttribute("data-canvas-fallback", "true");
    expect(figure?.getAttribute("aria-label")?.length).toBeGreaterThan(10);
    expect(rafSpy).not.toHaveBeenCalled();
  });

  it("dibuja las 4 escenas 2.5D (Paneles, Inversor 6 estados, Batería LUNA2000 y Anclaje 9.0+) sin errores y capando DPR <= 2", () => {
    createMatchMediaMock(false);
    const mockCtx = createMockCanvas2DContext();
    HTMLCanvasElement.prototype.getContext = vi.fn(
      () => mockCtx,
    ) as unknown as typeof HTMLCanvasElement.prototype.getContext;

    Object.defineProperty(window, "devicePixelRatio", {
      configurable: true,
      get: () => 3,
    });

    const rafCallbacks: FrameRequestCallback[] = [];
    let rafId = 1;
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      rafCallbacks.push(cb);
      return rafId++;
    });

    // 1) Paneles — Verano e Invierno sobrecargado
    const summerPanels = computePanelsSimulation(2, "verano", [
      "celular",
      "router",
      "notebook",
      "refrigerador",
    ]);
    const { container, rerender } = render(
      <TecnologiasCanvas25D tab="paneles" simulation={summerPanels} />,
    );

    expect(container.querySelector("figure")).toHaveAttribute(
      "data-tech-scene",
      "paneles",
    );
    expect(container.querySelector("figure")).toHaveAttribute(
      "data-canvas-fallback",
      "false",
    );
    expect(mockCtx.setTransform).toHaveBeenCalledWith(2, 0, 0, 2, 0, 0);
    expect(mockCtx.fillRect).toHaveBeenCalled();

    const winterPanels = computePanelsSimulation(2, "invierno", [
      "celular",
      "router",
      "notebook",
      "refrigerador",
      "microondas",
      "aire-acondicionado",
    ]);
    rerender(<TecnologiasCanvas25D tab="paneles" simulation={winterPanels} />);

    // Avanzar un tick rAF
    act(() => {
      const cb = rafCallbacks.shift();
      cb?.(1000);
      const cb2 = rafCallbacks.shift();
      cb2?.(1033);
    });

    // 2) Inversor Huawei SUN2000 — los 6 escenarios (3 momentos × normal/corte)
    const moments = ["mediodia", "noche", "madrugada"] as const;
    for (const moment of moments) {
      for (const blackout of [false, true]) {
        const invSim = computeInverterSimulation(moment, 30, blackout);
        rerender(<TecnologiasCanvas25D tab="inversor" simulation={invSim} />);
      }
    }
    expect(container.querySelector("figure")).toHaveAttribute(
      "data-tech-scene",
      "inversor",
    );
    expect(mockCtx.fillText).toHaveBeenCalledWith(
      expect.stringContaining("< 10 ms"),
      expect.any(Number),
      expect.any(Number),
    );

    // 3) Batería Huawei LUNA2000 — con consumo activo y en espera (0 W)
    const batActive = computeBatterySimulation(3, [
      "refrigerador",
      "router",
      "iluminacion-led",
    ]);
    rerender(<TecnologiasCanvas25D tab="bateria" simulation={batActive} />);
    expect(container.querySelector("figure")).toHaveAttribute(
      "data-tech-scene",
      "bateria",
    );

    const batStandby = computeBatterySimulation(1, []);
    rerender(<TecnologiasCanvas25D tab="bateria" simulation={batStandby} />);

    // 4) Anclaje Antisísmico Panelios 9.0+ — presets y los 3 hotspots
    for (const [stress, hotspot] of [
      [0, 1],
      [35, 2],
      [70, 3],
      [100, 1],
    ] as const) {
      const seismicSim = computeSeismicSimulation(stress, hotspot);
      rerender(<TecnologiasCanvas25D tab="anclaje" simulation={seismicSim} />);
    }
    expect(container.querySelector("figure")).toHaveAttribute(
      "data-tech-scene",
      "anclaje",
    );
  });

  it("pausa el bucle rAF fuera del viewport y en document.hidden, reanuda al volver y limpia observadores al desmontar", () => {
    createMatchMediaMock(false);
    const mockCtx = createMockCanvas2DContext();
    HTMLCanvasElement.prototype.getContext = vi.fn(
      () => mockCtx,
    ) as unknown as typeof HTMLCanvasElement.prototype.getContext;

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

    globalThis.IntersectionObserver =
      MockIntersectionObserver as unknown as typeof IntersectionObserver;
    globalThis.ResizeObserver =
      MockResizeObserver as unknown as typeof ResizeObserver;

    let rafId = 1;
    const rafSpy = vi.spyOn(window, "requestAnimationFrame").mockImplementation(() => rafId++);
    const cancelSpy = vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});

    let isHidden = false;
    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => isHidden,
    });

    const sim = computeSeismicSimulation(70, 2);
    const { unmount } = render(
      <TecnologiasCanvas25D tab="anclaje" simulation={sim} />,
    );
    expect(rafSpy).toHaveBeenCalledTimes(1);

    // Sale del viewport -> cancela rAF
    act(() => {
      ioCallback?.(
        [{ isIntersecting: false } as IntersectionObserverEntry],
        {} as IntersectionObserver,
      );
    });
    expect(cancelSpy).toHaveBeenCalled();

    // Regresa al viewport -> reanuda rAF
    const rafAfterLeave = rafSpy.mock.calls.length;
    act(() => {
      ioCallback?.(
        [{ isIntersecting: true } as IntersectionObserverEntry],
        {} as IntersectionObserver,
      );
    });
    expect(rafSpy.mock.calls.length).toBeGreaterThan(rafAfterLeave);

    // Pestaña oculta -> cancela rAF; visible -> reanuda rAF
    const cancelBeforeHide = cancelSpy.mock.calls.length;
    const rafBeforeHide = rafSpy.mock.calls.length;
    act(() => {
      isHidden = true;
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(cancelSpy.mock.calls.length).toBeGreaterThan(cancelBeforeHide);

    act(() => {
      isHidden = false;
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(rafSpy.mock.calls.length).toBeGreaterThan(rafBeforeHide);

    unmount();
    expect(ioDisconnect).toHaveBeenCalledTimes(1);
    expect(roDisconnect).toHaveBeenCalledTimes(1);
  });

  it("bajo prefers-reduced-motion: reduce dibuja fotograma estático sin iniciar rAF y responde a matchMedia en vivo", () => {
    const media = createMatchMediaMock(true);
    const mockCtx = createMockCanvas2DContext();
    HTMLCanvasElement.prototype.getContext = vi.fn(
      () => mockCtx,
    ) as unknown as typeof HTMLCanvasElement.prototype.getContext;

    const rafSpy = vi.spyOn(window, "requestAnimationFrame").mockImplementation(() => 1);
    const cancelSpy = vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});

    const sim = computeInverterSimulation("mediodia", 30, true);
    const { container } = render(
      <TecnologiasCanvas25D tab="inversor" simulation={sim} />,
    );
    const figure = container.querySelector("figure");

    expect(figure).toHaveAttribute("data-reduced-motion", "true");
    expect(rafSpy).not.toHaveBeenCalled();
    expect(mockCtx.fillRect).toHaveBeenCalled();

    act(() => {
      media.setMatches(false);
    });
    expect(figure).toHaveAttribute("data-reduced-motion", "false");
    expect(rafSpy).toHaveBeenCalled();

    act(() => {
      media.setMatches(true);
    });
    expect(figure).toHaveAttribute("data-reduced-motion", "true");
    expect(cancelSpy).toHaveBeenCalled();
  });

  it("cumple 0 colores retirados, 0 cianes externos, 0 Pylontech y 0 dependencias 3D pesadas", () => {
    const src = readFileSync(
      path.resolve(__dirname, "../TecnologiasCanvas25D.tsx"),
      "utf8",
    );
    expect(findRetiredPaletteMatches(src)).toEqual([]);
    expect(src.toLowerCase()).not.toContain("#00c2cb");
    expect(src.toLowerCase()).not.toContain("#0891b2");
    expect(src.toLowerCase()).not.toContain("pylontech");
    expect(src).not.toMatch(/from\s+["'](?:three|@react-three|babylonjs)/i);
  });
});
