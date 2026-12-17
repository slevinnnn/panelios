import { readFileSync } from "node:fs";
import path from "node:path";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  WINTER_RAIN_DROP_COUNT,
  WinterRainOverlay,
} from "@/components/WinterRainOverlay";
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
  return {
    save: vi.fn(),
    restore: vi.fn(),
    scale: vi.fn(),
    setTransform: vi.fn(),
    clearRect: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    strokeStyle: "",
    lineWidth: 1,
    lineCap: "butt",
    globalAlpha: 1,
  } as unknown as CanvasRenderingContext2D;
}

let originalIntersectionObserver: typeof IntersectionObserver | undefined;
let originalGetContext: typeof HTMLCanvasElement.prototype.getContext;
let originalHiddenDescriptor: PropertyDescriptor | undefined;
let originalDprDescriptor: PropertyDescriptor | undefined;

beforeEach(() => {
  originalIntersectionObserver = globalThis.IntersectionObserver;
  originalGetContext = HTMLCanvasElement.prototype.getContext;
  originalHiddenDescriptor = Object.getOwnPropertyDescriptor(document, "hidden");
  originalDprDescriptor = Object.getOwnPropertyDescriptor(window, "devicePixelRatio");
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  globalThis.IntersectionObserver =
    originalIntersectionObserver as typeof IntersectionObserver;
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

describe("WinterRainOverlay (Spec 013 T3: RF-12, RNF-2, RNF-3, CL-3)", () => {
  it("no se monta ni inicia rAF cuando active=false, en Verano o fuera de la pestaña Paneles", () => {
    createMatchMediaMock(false);
    const mockCtx = createMockCanvas2DContext();
    HTMLCanvasElement.prototype.getContext = vi.fn(
      () => mockCtx,
    ) as unknown as typeof HTMLCanvasElement.prototype.getContext;
    const rafSpy = vi.spyOn(window, "requestAnimationFrame").mockImplementation(() => 1);

    const { container, rerender } = render(
      <WinterRainOverlay activeTab="paneles" season="verano" />,
    );
    expect(container.querySelector("canvas")).toBeNull();
    expect(rafSpy).not.toHaveBeenCalled();

    rerender(<WinterRainOverlay activeTab="inversor" season="invierno" />);
    expect(container.querySelector("canvas")).toBeNull();
    expect(rafSpy).not.toHaveBeenCalled();

    rerender(<WinterRainOverlay active={false} />);
    expect(container.querySelector("canvas")).toBeNull();
    expect(rafSpy).not.toHaveBeenCalled();
  });

  it("monta el overlay fijo a viewport completo debajo de Navbar/Drawer con pointer-events: none, <= 75 gotas y dpr <= 2", () => {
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
    let nextId = 1;
    const rafSpy = vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      rafCallbacks.push(cb);
      return nextId++;
    });

    const { container } = render(
      <WinterRainOverlay activeTab="paneles" season="invierno" />,
    );

    expect(WINTER_RAIN_DROP_COUNT).toBeGreaterThan(0);
    expect(WINTER_RAIN_DROP_COUNT).toBeLessThanOrEqual(75);

    const overlay = container.querySelector<HTMLElement>("[data-winter-rain='true']");
    expect(overlay).not.toBeNull();
    expect(overlay).toHaveAttribute("aria-hidden", "true");
    expect(overlay?.style.position).toBe("fixed");
    expect(overlay?.style.pointerEvents).toBe("none");
    expect(Number(overlay?.style.zIndex)).toBe(50);
    expect(Number(overlay?.style.zIndex)).toBeLessThan(100);

    const canvas = overlay?.querySelector<HTMLCanvasElement>("canvas");
    expect(canvas).not.toBeNull();
    expect(canvas).toHaveAttribute("aria-hidden", "true");
    expect(mockCtx.setTransform).toHaveBeenCalledWith(2, 0, 0, 2, 0, 0);
    expect(rafSpy).toHaveBeenCalledTimes(1);

    act(() => {
      const cb = rafCallbacks.shift();
      cb?.(1000);
      const cb2 = rafCallbacks.shift();
      cb2?.(1032);
    });

    expect(mockCtx.clearRect).toHaveBeenCalled();
    expect(mockCtx.stroke).toHaveBeenCalled();
    expect(rafSpy.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it("pausa rAF y desvanece opacidad al salir del viewport, pausa en document.hidden y limpia observadores al desmontar", () => {
    createMatchMediaMock(false);
    const mockCtx = createMockCanvas2DContext();
    HTMLCanvasElement.prototype.getContext = vi.fn(
      () => mockCtx,
    ) as unknown as typeof HTMLCanvasElement.prototype.getContext;

    let ioCallback: IntersectionObserverCallback | null = null;
    const ioObserve = vi.fn();
    const ioDisconnect = vi.fn();

    class MockIntersectionObserver {
      constructor(cb: IntersectionObserverCallback) {
        ioCallback = cb;
      }
      observe = ioObserve;
      unobserve = vi.fn();
      disconnect = ioDisconnect;
      takeRecords = vi.fn(() => []);
      root = null;
      rootMargin = "";
      thresholds = [];
    }

    globalThis.IntersectionObserver =
      MockIntersectionObserver as unknown as typeof IntersectionObserver;

    let rafId = 1;
    const rafSpy = vi.spyOn(window, "requestAnimationFrame").mockImplementation(() => rafId++);
    const cancelSpy = vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});

    let isHidden = false;
    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => isHidden,
    });

    const targetEl = document.createElement("section");
    targetEl.id = "simulador-tecnologias";
    document.body.appendChild(targetEl);

    const { container, rerender, unmount } = render(
      <WinterRainOverlay activeTab="paneles" season="invierno" />,
    );

    const overlay = container.querySelector<HTMLElement>("[data-winter-rain='true']");
    expect(ioObserve).toHaveBeenCalledWith(targetEl);
    expect(overlay?.style.opacity).toBe("1");
    expect(rafSpy).toHaveBeenCalledTimes(1);

    // Sale del viewport -> pausa rAF y desvanece a opacity 0
    act(() => {
      ioCallback?.(
        [{ isIntersecting: false } as IntersectionObserverEntry],
        {} as IntersectionObserver,
      );
    });
    expect(cancelSpy).toHaveBeenCalled();
    expect(overlay?.style.opacity).toBe("0");
    expect(overlay).toHaveAttribute("data-in-viewport", "false");

    // Reingresa al viewport -> reanuda rAF y restaura opacity 1
    const rafBeforeReenter = rafSpy.mock.calls.length;
    act(() => {
      ioCallback?.(
        [{ isIntersecting: true } as IntersectionObserverEntry],
        {} as IntersectionObserver,
      );
    });
    expect(overlay?.style.opacity).toBe("1");
    expect(rafSpy.mock.calls.length).toBeGreaterThan(rafBeforeReenter);

    // Pestaña pasa a segundo plano -> pausa rAF; al regresar -> reanuda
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

    // Cambiar a Verano desmonta inmediatamente el overlay y limpia rAF + IO
    const cancelBeforeSummer = cancelSpy.mock.calls.length;
    rerender(<WinterRainOverlay activeTab="paneles" season="verano" />);
    expect(container.querySelector("[data-winter-rain='true']")).toBeNull();
    expect(cancelSpy.mock.calls.length).toBeGreaterThan(cancelBeforeSummer);
    expect(ioDisconnect).toHaveBeenCalled();

    unmount();
    targetEl.remove();
  });

  it("se desmonta completamente bajo prefers-reduced-motion: reduce (inicial y cambio en vivo)", () => {
    const media = createMatchMediaMock(true);
    const mockCtx = createMockCanvas2DContext();
    HTMLCanvasElement.prototype.getContext = vi.fn(
      () => mockCtx,
    ) as unknown as typeof HTMLCanvasElement.prototype.getContext;
    const rafSpy = vi.spyOn(window, "requestAnimationFrame").mockImplementation(() => 1);
    const cancelSpy = vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});

    const { container } = render(<WinterRainOverlay active={true} />);
    expect(container.querySelector("[data-winter-rain='true']")).toBeNull();
    expect(rafSpy).not.toHaveBeenCalled();

    // Si el usuario desactiva reduced-motion -> monta e inicia rAF
    act(() => {
      media.setMatches(false);
    });
    expect(container.querySelector("[data-winter-rain='true']")).not.toBeNull();
    expect(rafSpy).toHaveBeenCalled();

    // Si vuelve a activar reduced-motion -> desmonta y cancela rAF
    act(() => {
      media.setMatches(true);
    });
    expect(container.querySelector("[data-winter-rain='true']")).toBeNull();
    expect(cancelSpy).toHaveBeenCalled();
  });

  it("degrada sin excepciones si getContext('2d') devuelve null", () => {
    createMatchMediaMock(false);
    HTMLCanvasElement.prototype.getContext = vi.fn(() => null);
    const rafSpy = vi.spyOn(window, "requestAnimationFrame").mockImplementation(() => 1);

    expect(() => {
      render(<WinterRainOverlay active={true} />);
    }).not.toThrow();
    expect(rafSpy).not.toHaveBeenCalled();
  });

  it("cumple 0 colores retirados, 0 cianes externos y 0 referencias a Pylontech", () => {
    const src = readFileSync(
      path.resolve(__dirname, "../WinterRainOverlay.tsx"),
      "utf8",
    );
    expect(findRetiredPaletteMatches(src)).toEqual([]);
    expect(src.toLowerCase()).not.toContain("#00c2cb");
    expect(src.toLowerCase()).not.toContain("#0891b2");
    expect(src.toLowerCase()).not.toContain("pylontech");
  });
});
