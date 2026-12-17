import fs from "node:fs";
import path from "node:path";
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SantiagoCoverageMap } from "@/components/SantiagoCoverageMap";
import { findRetiredPaletteMatches } from "@/lib/palette-audit";
import {
  MAP_VIEWBOX_HEIGHT,
  MAP_VIEWBOX_WIDTH,
  OUTER_SILHOUETTE_PATH_D,
  REDUCED_MOTION_STATIC_ARCS,
  SANTIAGO_COMMUNES,
  SANTIAGO_COMMUNE_COUNT,
  getAlphabeticalCommuneIds,
} from "@/lib/santiago-map-data";

type MediaChangeListener = (event: MediaQueryListEvent) => void;

interface MockMatchMediaController {
  setMatches: (nextMatches: boolean) => void;
}

function setupMockMatchMedia(initialMatches = false): MockMatchMediaController {
  let matches = initialMatches;
  const listeners = new Set<MediaChangeListener>();

  const mql = {
    get matches() {
      return matches;
    },
    media: "(prefers-reduced-motion: reduce)",
    onchange: null,
    addEventListener: vi.fn((event: string, cb: MediaChangeListener) => {
      if (event === "change") {
        listeners.add(cb);
      }
    }),
    removeEventListener: vi.fn((event: string, cb: MediaChangeListener) => {
      if (event === "change") {
        listeners.delete(cb);
      }
    }),
    addListener: vi.fn((cb: MediaChangeListener) => {
      listeners.add(cb);
    }),
    removeListener: vi.fn((cb: MediaChangeListener) => {
      listeners.delete(cb);
    }),
    dispatchEvent: vi.fn(),
  };

  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation(() => mql),
  });

  return {
    setMatches(nextMatches: boolean) {
      matches = nextMatches;
      const event = {
        matches: nextMatches,
        media: "(prefers-reduced-motion: reduce)",
      } as MediaQueryListEvent;
      for (const listener of listeners) {
        listener(event);
      }
    },
  };
}

interface MockIntersectionController {
  trigger: (isIntersecting: boolean) => void;
}

function setupMockIntersectionObserver(): MockIntersectionController {
  let activeCallback: IntersectionObserverCallback | null = null;
  let observedElement: Element | null = null;

  class MockIntersectionObserver implements IntersectionObserver {
    readonly root: Element | Document | null = null;
    readonly rootMargin = "0px";
    readonly thresholds: readonly number[] = [0];

    constructor(callback: IntersectionObserverCallback) {
      activeCallback = callback;
    }

    observe(target: Element): void {
      observedElement = target;
    }

    unobserve(): void {}
    disconnect(): void {
      activeCallback = null;
      observedElement = null;
    }
    takeRecords(): IntersectionObserverEntry[] {
      return [];
    }
  }

  Object.defineProperty(window, "IntersectionObserver", {
    writable: true,
    configurable: true,
    value: MockIntersectionObserver,
  });

  return {
    trigger(isIntersecting: boolean) {
      if (!activeCallback || !observedElement) return;
      const entry = {
        isIntersecting,
        intersectionRatio: isIntersecting ? 1 : 0,
        target: observedElement,
        boundingClientRect: observedElement.getBoundingClientRect(),
        intersectionRect: observedElement.getBoundingClientRect(),
        rootBounds: null,
        time: performance.now(),
      } as IntersectionObserverEntry;
      activeCallback([entry], {} as IntersectionObserver);
    },
  };
}

interface MockRafController {
  flushNextFrame: (timestampMs: number) => void;
  pendingCount: () => number;
  requestSpy: ReturnType<typeof vi.fn>;
  cancelSpy: ReturnType<typeof vi.fn>;
}

function setupMockRaf(): MockRafController {
  let nextId = 1;
  const callbacks = new Map<number, FrameRequestCallback>();

  const requestSpy = vi.fn((cb: FrameRequestCallback) => {
    const id = nextId;
    nextId += 1;
    callbacks.set(id, cb);
    return id;
  });

  const cancelSpy = vi.fn((id: number) => {
    callbacks.delete(id);
  });

  Object.defineProperty(window, "requestAnimationFrame", {
    writable: true,
    configurable: true,
    value: requestSpy,
  });

  Object.defineProperty(window, "cancelAnimationFrame", {
    writable: true,
    configurable: true,
    value: cancelSpy,
  });

  return {
    flushNextFrame(timestampMs: number) {
      const entries = Array.from(callbacks.entries());
      callbacks.clear();
      for (const [, cb] of entries) {
        cb(timestampMs);
      }
    },
    pendingCount: () => callbacks.size,
    requestSpy,
    cancelSpy,
  };
}

function createSeededRng(seed = 42): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function setDocumentVisibility(state: "visible" | "hidden") {
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => state,
  });
  document.dispatchEvent(new Event("visibilitychange"));
}

const COMMUNE_BY_ID = new Map(
  SANTIAGO_COMMUNES.map((commune) => [commune.id, commune]),
);

function getButtonsByAccessibleName(): Map<string, HTMLElement> {
  const buttons = screen.getAllByRole("button");
  const byName = new Map<string, HTMLElement>();
  for (const btn of buttons) {
    const label = btn.getAttribute("aria-label") ?? btn.textContent?.trim() ?? "";
    if (label) {
      byName.set(label, btn);
    }
  }
  return byName;
}

describe("SantiagoCoverageMap (37 comunas, polígonos fieles y ola expansiva recortada)", () => {
  let matchMediaCtrl: MockMatchMediaController;
  let ioCtrl: MockIntersectionController;
  let rafCtrl: MockRafController;

  beforeEach(() => {
    matchMediaCtrl = setupMockMatchMedia(false);
    ioCtrl = setupMockIntersectionObserver();
    rafCtrl = setupMockRaf();
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "visible",
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("render inicial, 37 polígonos, 37 clipPaths, trama de puntos, contornos y 0 <text> (RF-9, RF-10, RF-14, RF-19)", () => {
    it("renderiza viewBox 1000×820, 37 polígonos interactivos, 37 clipPaths memoizados, contornos exterior/internos, trama de puntos y 0 <text> sin selección inicial", () => {
      const { container } = render(
        <SantiagoCoverageMap rng={createSeededRng(7)} />,
      );

      const region = container.querySelector('.sw-coverage-map[role="region"]');
      expect(region).not.toBeNull();
      const regionLabel = region?.getAttribute("aria-label") ?? "";
      expect(regionLabel).toContain("37 comunas");
      expect(regionLabel).not.toContain("52");

      const svg = container.querySelector("svg.sw-coverage-map-svg");
      expect(svg).not.toBeNull();
      expect(svg).toHaveAttribute(
        "viewBox",
        `0 0 ${MAP_VIEWBOX_WIDTH} ${MAP_VIEWBOX_HEIGHT}`,
      );
      expect(svg).toHaveAttribute("preserveAspectRatio", "xMidYMid meet");
      const svgLabel = svg?.getAttribute("aria-label") ?? "";
      expect(svgLabel).toContain("37 comunas");
      expect(svgLabel).not.toContain("52");
      expect(svgLabel).not.toMatch(/Regi[oó]n Metropolitana/i);

      // 0 elementos <text> dentro del SVG en reposo (RF-9, RF-14)
      expect(svg?.querySelectorAll("text")).toHaveLength(0);

      // 37 <clipPath id="sw-commune-clip-..."> + gradiente radial en <defs> (RF-12)
      const clipPaths = svg?.querySelectorAll("defs clipPath") ?? [];
      expect(clipPaths).toHaveLength(SANTIAGO_COMMUNE_COUNT);
      for (const commune of SANTIAGO_COMMUNES) {
        const clip = svg?.querySelector(`clipPath#sw-commune-clip-${commune.id}`);
        expect(clip).not.toBeNull();
        expect(clip?.querySelector("path")?.getAttribute("d")).toBe(commune.pathD);
      }
      expect(svg?.querySelector("defs radialGradient#sw-wave-gradient")).not.toBeNull();

      // Capas de límites internos, trama de puntos y contorno exterior diferenciados (RF-9)
      const internalLayer = container.querySelector(
        '[data-map-layer="internal-boundaries"]',
      );
      expect(internalLayer).not.toBeNull();
      expect(internalLayer).toHaveAttribute("aria-hidden", "true");
      expect(
        internalLayer?.querySelectorAll("path.sw-map-commune-base"),
      ).toHaveLength(37);

      const dotLayer = container.querySelector('[data-map-layer="dot-matrix"]');
      expect(dotLayer).not.toBeNull();
      expect(dotLayer).toHaveAttribute("aria-hidden", "true");
      expect(
        dotLayer?.querySelectorAll("circle.sw-map-matrix-dot").length,
      ).toBeGreaterThan(200);

      const outerLayer = container.querySelector(
        '[data-map-layer="outer-contour"]',
      );
      expect(outerLayer).not.toBeNull();
      expect(outerLayer).toHaveAttribute("aria-hidden", "true");
      const outerPath = outerLayer?.querySelector("path.sw-map-outer-contour");
      expect(outerPath).not.toBeNull();
      expect(outerPath?.getAttribute("d")).toBe(OUTER_SILHOUETTE_PATH_D);

      // Exactamente 37 comunas interactivas con su polígono completo y nodo central interior (RF-10)
      const communeButtons = screen.getAllByRole("button");
      expect(communeButtons).toHaveLength(37);

      const renderedNames = communeButtons.map((btn) =>
        btn.getAttribute("aria-label"),
      );
      for (const commune of SANTIAGO_COMMUNES) {
        expect(renderedNames).toContain(commune.name);
      }
      expect(renderedNames).not.toContain("Alhué");
      expect(renderedNames).not.toContain("Tiltil");
      expect(renderedNames).not.toContain("Buin");

      // Estado inicial sin selección ni tooltip (RF-14)
      expect(container.querySelector('[data-map-tooltip="true"]')).toBeNull();
      for (const btn of communeButtons) {
        const communeId = btn.getAttribute("data-commune-id") ?? "";
        const expectedCommune = COMMUNE_BY_ID.get(communeId);
        expect(expectedCommune).toBeDefined();

        expect(btn).toHaveAttribute("data-node-state", "resting");
        expect(btn).toHaveAttribute("aria-pressed", "false");

        const polyPath = btn.querySelector("path.sw-map-commune-polygon");
        expect(polyPath).not.toBeNull();
        expect(polyPath?.getAttribute("d")).toBe(expectedCommune?.pathD);

        const coreCircle = btn.querySelector("circle.sw-map-node-core");
        expect(coreCircle).not.toBeNull();
        expect(Number(coreCircle?.getAttribute("cx"))).toBeCloseTo(
          expectedCommune!.x,
          2,
        );
        expect(Number(coreCircle?.getAttribute("cy"))).toBeCloseTo(
          expectedCommune!.y,
          2,
        );
      }
    });
  });

  describe("interacción sobre polígono completo, etiqueta flotante, puntero, clic, toque y Escape (RF-5, RF-10, RF-14, RF-15)", () => {
    it("activa y muestra únicamente el nombre oficial al hacer hover sobre el polígono completo, persiste sobre el tooltip (WCAG 1.4.13) y se descarta con Escape o al salir", async () => {
      const user = userEvent.setup();
      const { container } = render(
        <SantiagoCoverageMap rng={createSeededRng(11)} />,
      );

      const nunoaGroup = screen.getByRole("button", { name: "Ñuñoa" });
      const nunoaPolygon = nunoaGroup.querySelector(
        "path.sw-map-commune-polygon",
      ) as SVGPathElement;
      expect(nunoaPolygon).not.toBeNull();

      await user.hover(nunoaPolygon);

      expect(nunoaGroup).toHaveAttribute("data-node-state", "active");
      expect(nunoaGroup).toHaveClass("is-active");
      const tooltip = container.querySelector('[data-map-tooltip="true"]');
      expect(tooltip).not.toBeNull();
      expect(tooltip?.textContent?.trim()).toBe("Ñuñoa");
      expect(tooltip?.textContent).not.toMatch(/%|cobertura|instalaci|\d/i);

      // Persistente al mover el puntero hacia la propia etiqueta (WCAG 1.4.13)
      if (tooltip) {
        await user.hover(tooltip);
      }
      expect(container.querySelector('[data-map-tooltip="true"]')).not.toBeNull();

      // Descartable con Escape mientras el puntero está sobre la etiqueta
      await user.keyboard("{Escape}");
      expect(container.querySelector('[data-map-tooltip="true"]')).toBeNull();

      // Nuevo hover vuelve a mostrarla y retirar el puntero la oculta
      await user.hover(nunoaPolygon);
      expect(
        container.querySelector('[data-map-tooltip="true"]')?.textContent?.trim(),
      ).toBe("Ñuñoa");
      await user.unhover(nunoaPolygon);
      expect(container.querySelector('[data-map-tooltip="true"]')).toBeNull();
    });

    it("permite seleccionar por toque en móvil usando pertenencia al polígono (findCommuneAtPoint) y liberar tocando área vacía", () => {
      const { container } = render(
        <SantiagoCoverageMap rng={createSeededRng(15)} />,
      );

      const svg = container.querySelector(
        "svg.sw-coverage-map-svg",
      ) as SVGSVGElement;
      vi.spyOn(svg, "getBoundingClientRect").mockReturnValue({
        left: 0,
        top: 0,
        right: MAP_VIEWBOX_WIDTH,
        bottom: MAP_VIEWBOX_HEIGHT,
        width: MAP_VIEWBOX_WIDTH,
        height: MAP_VIEWBOX_HEIGHT,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      } as DOMRect);

      const maipu = COMMUNE_BY_ID.get("maipu")!;
      const maipuNode = screen.getByRole("button", { name: "Maipú" });

      // Toque dentro del polígono de Maipú (desplazado respecto del centro visual)
      fireEvent.pointerDown(svg, { pointerType: "touch" });
      fireEvent.click(svg, { clientX: maipu.x + 12, clientY: maipu.y + 8 });

      expect(maipuNode).toHaveAttribute("aria-pressed", "true");
      expect(
        container.querySelector('[data-map-tooltip="true"]')?.textContent?.trim(),
      ).toBe("Maipú");

      // Toque en área vacía fuera de las 37 comunas libera la selección
      fireEvent.pointerDown(svg, { pointerType: "touch" });
      fireEvent.click(svg, { clientX: 5, clientY: 5 });

      expect(maipuNode).toHaveAttribute("aria-pressed", "false");
      expect(container.querySelector('[data-map-tooltip="true"]')).toBeNull();
    });

    it("fija una comuna al hacer clic sobre su polígono con prioridad sobre hover, la suelta al repetir clic o al pulsar área vacía", async () => {
      const user = userEvent.setup();
      const { container } = render(
        <SantiagoCoverageMap rng={createSeededRng(13)} />,
      );

      const byName = getButtonsByAccessibleName();
      const pedroGroup = byName.get("Pedro Aguirre Cerda")!;
      const pedroPolygon = pedroGroup.querySelector(
        "path.sw-map-commune-polygon",
      ) as SVGPathElement;
      const vitacuraGroup = byName.get("Vitacura")!;
      const vitacuraPolygon = vitacuraGroup.querySelector(
        "path.sw-map-commune-polygon",
      ) as SVGPathElement;

      // Clic sobre el polígono fija la comuna
      await user.click(pedroPolygon);
      expect(pedroGroup).toHaveAttribute("aria-pressed", "true");
      expect(pedroGroup).toHaveAttribute("data-node-state", "active");
      expect(
        container.querySelector('[data-map-tooltip="true"]')?.textContent?.trim(),
      ).toBe("Pedro Aguirre Cerda");

      // Hover accidental en otra comuna NO reemplaza la comuna fijada
      await user.hover(vitacuraPolygon);
      expect(
        container.querySelector('[data-map-tooltip="true"]')?.textContent?.trim(),
      ).toBe("Pedro Aguirre Cerda");
      expect(pedroGroup).toHaveAttribute("data-node-state", "active");

      // Volver a hacer clic en la misma comuna la suelta
      await user.click(pedroPolygon);
      expect(pedroGroup).toHaveAttribute("aria-pressed", "false");
      expect(container.querySelector('[data-map-tooltip="true"]')).toBeNull();

      // Fijar otra comuna y liberar tocando/haciendo clic en área vacía del SVG
      await user.click(vitacuraPolygon);
      expect(vitacuraGroup).toHaveAttribute("aria-pressed", "true");
      const svg = container.querySelector("svg.sw-coverage-map-svg");
      expect(svg).not.toBeNull();
      if (svg) {
        fireEvent.click(svg);
      }
      expect(vitacuraGroup).toHaveAttribute("aria-pressed", "false");
      expect(container.querySelector('[data-map-tooltip="true"]')).toBeNull();
    });

    it("muestra correctamente nombres compuestos, tildes y eñes de las 37 comunas sin truncarlos", async () => {
      const user = userEvent.setup();
      const { container } = render(
        <SantiagoCoverageMap rng={createSeededRng(17)} />,
      );

      const byName = getButtonsByAccessibleName();
      for (const name of [
        "San José de Maipo",
        "Pedro Aguirre Cerda",
        "Peñalolén",
        "Estación Central",
        "Padre Hurtado",
      ]) {
        const group = byName.get(name)!;
        expect(group).toBeDefined();
        await user.click(group);
        expect(
          container.querySelector('[data-map-tooltip="true"]')?.textContent?.trim(),
        ).toBe(name);
      }
    });
  });

  describe("navegación por teclado y roving tabindex sobre 37 comunas (RF-15, RF-17, RNF-1)", () => {
    it("expone exactamente 1 parada de Tab (Cerrillos) y recorre las 37 comunas en orden alfabético español (Cerrillos ↔ Vitacura) manteniendo foco al pulsar Escape", async () => {
      const user = userEvent.setup();
      const alphabeticalIds = getAlphabeticalCommuneIds();
      const { container } = render(
        <div>
          <button type="button">Antes del mapa</button>
          <SantiagoCoverageMap rng={createSeededRng(19)} />
          <button type="button">Después del mapa</button>
        </div>,
      );

      const allButtons = screen.getAllByRole("button");
      const byName = new Map<string, HTMLElement>(
        allButtons.map((el) => [
          el.getAttribute("aria-label") ?? el.textContent?.trim() ?? "",
          el,
        ]),
      );
      const communeButtons = allButtons.filter((el) =>
        el.hasAttribute("data-commune-id"),
      );
      expect(communeButtons).toHaveLength(37);

      const communeNames = communeButtons.map((el) =>
        el.getAttribute("aria-label"),
      );
      expect(new Set(communeNames).size).toBe(37);
      for (const commune of SANTIAGO_COMMUNES) {
        expect(communeNames).toContain(commune.name);
      }

      const tabStops = communeButtons.filter(
        (el) => el.getAttribute("tabindex") === "0",
      );
      expect(tabStops).toHaveLength(1);
      expect(tabStops[0]).toHaveAttribute("data-commune-id", alphabeticalIds[0]);
      expect(tabStops[0]).toHaveAttribute("aria-label", "Cerrillos");

      // 1 solo Tab desde el botón previo entra en Cerrillos
      const beforeBtn = byName.get("Antes del mapa")!;
      beforeBtn.focus();
      await user.tab();
      const cerrillosNode = byName.get("Cerrillos")!;
      expect(cerrillosNode).toHaveFocus();
      expect(cerrillosNode).toHaveClass("is-focused");
      expect(
        container.querySelector('[data-map-tooltip="true"]')?.textContent?.trim(),
      ).toBe("Cerrillos");

      const liveRegion = container.querySelector('[aria-live="polite"]');
      expect(liveRegion?.textContent?.trim()).toBe("Cerrillos");

      // Flechas avanzan y retroceden circularmente en orden alfabético español
      await user.keyboard("{ArrowRight}");
      const cerroNaviaNode = byName.get("Cerro Navia")!;
      expect(cerroNaviaNode).toHaveFocus();
      expect(cerroNaviaNode).toHaveAttribute("tabindex", "0");
      expect(cerrillosNode).toHaveAttribute("tabindex", "-1");
      expect(
        container.querySelector('[data-map-tooltip="true"]')?.textContent?.trim(),
      ).toBe("Cerro Navia");

      await user.keyboard("{ArrowDown}");
      const conchaliNode = byName.get("Conchalí")!;
      expect(conchaliNode).toHaveFocus();

      await user.keyboard("{ArrowUp}");
      expect(cerroNaviaNode).toHaveFocus();

      // Home -> Cerrillos, ArrowLeft circular -> Vitacura, End -> Vitacura
      await user.keyboard("{Home}");
      expect(cerrillosNode).toHaveFocus();

      await user.keyboard("{ArrowLeft}");
      const vitacuraNode = byName.get("Vitacura")!;
      expect(vitacuraNode).toHaveFocus();
      expect(
        container.querySelector('[data-map-tooltip="true"]')?.textContent?.trim(),
      ).toBe("Vitacura");

      await user.keyboard("{Home}");
      await user.keyboard("{End}");
      expect(vitacuraNode).toHaveFocus();

      // Enter fija y Espacio suelta; Enter fija nuevamente
      await user.keyboard("{Enter}");
      expect(vitacuraNode).toHaveAttribute("aria-pressed", "true");
      await user.keyboard(" ");
      expect(vitacuraNode).toHaveAttribute("aria-pressed", "false");
      expect(container.querySelector('[data-map-tooltip="true"]')).toBeNull();

      await user.keyboard("{Enter}");
      expect(vitacuraNode).toHaveAttribute("aria-pressed", "true");
      expect(
        container.querySelector('[data-map-tooltip="true"]')?.textContent?.trim(),
      ).toBe("Vitacura");

      // Escape cierra la etiqueta CONSERVANDO el foco en Vitacura (RF-15, RF-17)
      await user.keyboard("{Escape}");
      expect(container.querySelector('[data-map-tooltip="true"]')).toBeNull();
      expect(vitacuraNode).toHaveFocus();
      expect(vitacuraNode).toHaveAttribute("aria-pressed", "false");

      // Un solo Tab desde dentro del mapa sale directamente al botón posterior
      await user.tab();
      const afterBtn = byName.get("Después del mapa")!;
      expect(afterBtn).toHaveFocus();
      expect(container.querySelector('[data-map-tooltip="true"]')).toBeNull();
    });
  });

  describe("animación de haces desde centros visuales y ola expansiva recortada por clipPath (RF-11, RF-12)", () => {
    it("genera 3 a 5 haces entre centros visuales y dispara olas expansivas recortadas al <clipPath> exacto de la comuna destino sin alterar la selección activa del usuario", async () => {
      const user = userEvent.setup();
      let mockNow = 1000;
      vi.spyOn(performance, "now").mockImplementation(() => mockNow);

      const { container } = render(
        <SantiagoCoverageMap rng={createSeededRng(23)} />,
      );

      const beams = container.querySelectorAll("[data-beam-id]");
      expect(beams.length).toBeGreaterThanOrEqual(3);
      expect(beams.length).toBeLessThanOrEqual(5);
      expect(container.querySelectorAll("[data-static-arc]")).toHaveLength(0);

      // Cada haz nace y termina exactamente en el centro visual de dos comunas distintas
      for (const beamEl of Array.from(beams)) {
        const fromId = beamEl.getAttribute("data-beam-from") ?? "";
        const toId = beamEl.getAttribute("data-beam-to") ?? "";
        expect(fromId).not.toBe(toId);
        const from = COMMUNE_BY_ID.get(fromId);
        const to = COMMUNE_BY_ID.get(toId);
        expect(from).toBeDefined();
        expect(to).toBeDefined();

        const guideD =
          beamEl.querySelector("path.sw-map-beam-guide")?.getAttribute("d") ??
          "";
        const coords = guideD.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
        expect(coords.length).toBe(6);
        expect(coords[0]).toBeCloseTo(from!.x, 1);
        expect(coords[1]).toBeCloseTo(from!.y, 1);
        expect(coords[4]).toBeCloseTo(to!.x, 1);
        expect(coords[5]).toBeCloseTo(to!.y, 1);
      }

      // Usuario fija Providencia
      const providenciaNode = screen.getByRole("button", {
        name: "Providencia",
      });
      await user.click(providenciaNode);
      expect(providenciaNode).toHaveAttribute("aria-pressed", "true");
      expect(
        container.querySelector('[data-map-tooltip="true"]')?.textContent?.trim(),
      ).toBe("Providencia");

      // Avanzamos frames en pasos de 120ms hasta producir impactos (olas expansivas recortadas)
      let sawRipple = false;
      for (let step = 0; step < 30; step += 1) {
        mockNow += 120;
        act(() => {
          rafCtrl.flushNextFrame(mockNow);
        });
        const ripples = container.querySelectorAll("[data-ripple-commune]");
        if (ripples.length > 0) {
          sawRipple = true;

          // Verificar recorte estricto con <clipPath id="sw-commune-clip-..."> y ola desde centro visual
          for (const rippleEl of Array.from(ripples)) {
            const targetId = rippleEl.getAttribute("data-ripple-commune") ?? "";
            const target = COMMUNE_BY_ID.get(targetId);
            expect(target).toBeDefined();
            expect(rippleEl.getAttribute("clip-path")).toBe(
              `url(#sw-commune-clip-${targetId})`,
            );
            expect(
              container.querySelector(`clipPath#sw-commune-clip-${targetId}`),
            ).not.toBeNull();

            const waveCircle = rippleEl.querySelector("circle.sw-map-wave-fill");
            expect(waveCircle).not.toBeNull();
            expect(waveCircle?.getAttribute("fill")).toBe("url(#sw-wave-gradient)");
            expect(Number(waveCircle?.getAttribute("cx"))).toBeCloseTo(
              target!.x,
              2,
            );
            expect(Number(waveCircle?.getAttribute("cy"))).toBeCloseTo(
              target!.y,
              2,
            );
            const waveR = Number(waveCircle?.getAttribute("r"));
            expect(waveR).toBeGreaterThanOrEqual(4);
            expect(waveR).toBeLessThanOrEqual(target!.maxRadius + 0.01);

            const surfaceFlash = rippleEl.querySelector(
              "path.sw-map-wave-surface",
            );
            expect(surfaceFlash?.getAttribute("d")).toBe(target!.pathD);

            const targetButton = container.querySelector(
              `[data-commune-id="${targetId}"]`,
            );
            expect(targetButton).toHaveClass("is-impacted");
          }
          break;
        }
      }

      expect(sawRipple).toBe(true);

      // Los haces permanecen acotados entre 3 y 5
      const beamsAfter = container.querySelectorAll("[data-beam-id]");
      expect(beamsAfter.length).toBeGreaterThanOrEqual(3);
      expect(beamsAfter.length).toBeLessThanOrEqual(5);

      // La comuna seleccionada por el usuario NO fue alterada ni cerrada (RF-12)
      expect(providenciaNode).toHaveAttribute("aria-pressed", "true");
      expect(providenciaNode).toHaveAttribute("data-node-state", "active");
      expect(
        container.querySelector('[data-map-tooltip="true"]')?.textContent?.trim(),
      ).toBe("Providencia");
    });
  });

  describe("preferencia de movimiento reducido inicial y conmutación en vivo (RF-18)", () => {
    it("muestra exactamente los 8 arcos estáticos deterministas dentro de las 37 comunas sin rAF cuando movimiento reducido inicia activo y conserva exploración completa", async () => {
      matchMediaCtrl = setupMockMatchMedia(true);
      const user = userEvent.setup();

      const { container } = render(
        <SantiagoCoverageMap rng={createSeededRng(29)} />,
      );

      const staticArcs = container.querySelectorAll("[data-static-arc]");
      expect(staticArcs).toHaveLength(REDUCED_MOTION_STATIC_ARCS.length);
      expect(staticArcs).toHaveLength(8);
      expect(container.querySelectorAll("[data-beam-id]")).toHaveLength(0);
      expect(container.querySelectorAll("[data-ripple-commune]")).toHaveLength(0);
      expect(rafCtrl.pendingCount()).toBe(0);

      // Exploración plenamente operativa bajo movimiento reducido
      const maipuNode = screen.getByRole("button", { name: "Maipú" });
      await user.click(maipuNode);
      expect(
        container.querySelector('[data-map-tooltip="true"]')?.textContent?.trim(),
      ).toBe("Maipú");
    });

    it("conmuta en vivo entre los 8 arcos estáticos y los haces animados cuando cambia prefers-reduced-motion durante la sesión", () => {
      matchMediaCtrl = setupMockMatchMedia(true);
      const { container } = render(
        <SantiagoCoverageMap rng={createSeededRng(31)} />,
      );

      expect(container.querySelectorAll("[data-static-arc]")).toHaveLength(8);
      expect(container.querySelectorAll("[data-beam-id]")).toHaveLength(0);

      // Desactivar movimiento reducido en vivo -> reanuda haces animados
      act(() => {
        matchMediaCtrl.setMatches(false);
      });
      expect(container.querySelectorAll("[data-static-arc]")).toHaveLength(0);
      const liveBeams = container.querySelectorAll("[data-beam-id]");
      expect(liveBeams.length).toBeGreaterThanOrEqual(3);
      expect(liveBeams.length).toBeLessThanOrEqual(5);
      expect(rafCtrl.pendingCount()).toBeGreaterThan(0);

      // Reactivar movimiento reducido en vivo -> detiene animación y restaura 8 arcos estáticos
      act(() => {
        matchMediaCtrl.setMatches(true);
      });
      expect(container.querySelectorAll("[data-static-arc]")).toHaveLength(8);
      expect(container.querySelectorAll("[data-beam-id]")).toHaveLength(0);
      expect(rafCtrl.pendingCount()).toBe(0);
    });
  });

  describe("pausa y reanudación limpia con IntersectionObserver y visibilitychange (RF-13, RNF-4)", () => {
    it("pausa el bucle al salir del viewport y reinicia limpiamente el reloj sin ráfagas acumuladas al regresar", () => {
      let mockNow = 2000;
      vi.spyOn(performance, "now").mockImplementation(() => mockNow);

      const { container } = render(
        <SantiagoCoverageMap rng={createSeededRng(37)} />,
      );
      expect(rafCtrl.pendingCount()).toBeGreaterThan(0);

      // Sale de pantalla -> pausa rAF
      act(() => {
        ioCtrl.trigger(false);
      });
      expect(rafCtrl.cancelSpy).toHaveBeenCalled();
      expect(rafCtrl.pendingCount()).toBe(0);

      // Transcurren 20 segundos fuera de pantalla
      mockNow += 20_000;

      // Vuelve a pantalla -> reanuda sin soltar ráfagas de ondas expiradas
      act(() => {
        ioCtrl.trigger(true);
      });
      expect(rafCtrl.pendingCount()).toBeGreaterThan(0);

      mockNow += 16;
      act(() => {
        rafCtrl.flushNextFrame(mockNow);
      });

      expect(container.querySelectorAll("[data-ripple-commune]")).toHaveLength(0);
      const beams = container.querySelectorAll("[data-beam-id]");
      expect(beams.length).toBeGreaterThanOrEqual(3);
      expect(beams.length).toBeLessThanOrEqual(5);
    });

    it("pausa el bucle cuando la pestaña queda inactiva (visibilitychange) y reanuda limpiamente al volver", () => {
      let mockNow = 5000;
      vi.spyOn(performance, "now").mockImplementation(() => mockNow);

      const { container } = render(
        <SantiagoCoverageMap rng={createSeededRng(41)} />,
      );
      expect(rafCtrl.pendingCount()).toBeGreaterThan(0);

      // Pestaña pasa a segundo plano
      act(() => {
        setDocumentVisibility("hidden");
      });
      expect(rafCtrl.pendingCount()).toBe(0);

      // Pasan 15 segundos en segundo plano
      mockNow += 15_000;

      // Pestaña vuelve a primer plano
      act(() => {
        setDocumentVisibility("visible");
      });
      expect(rafCtrl.pendingCount()).toBeGreaterThan(0);

      mockNow += 16;
      act(() => {
        rafCtrl.flushNextFrame(mockNow);
      });

      expect(container.querySelectorAll("[data-ripple-commune]")).toHaveLength(0);
      const beams = container.querySelectorAll("[data-beam-id]");
      expect(beams.length).toBeGreaterThanOrEqual(3);
      expect(beams.length).toBeLessThanOrEqual(5);
    });
  });

  describe("reposicionamiento y clamping de etiqueta en los bordes extremos (RF-16)", () => {
    it("mantiene la etiqueta flotante estrictamente dentro de los límites visibles para comunas periféricas (Lo Barnechea, Quilicura, Padre Hurtado, San José de Maipo, Pirque)", async () => {
      const user = userEvent.setup();
      const { container } = render(
        <SantiagoCoverageMap rng={createSeededRng(43)} />,
      );

      const mapBox = container.querySelector(".sw-coverage-map") as HTMLElement;
      const svg = container.querySelector(
        "svg.sw-coverage-map-svg",
      ) as SVGSVGElement;

      const boxRect = {
        left: 0,
        top: 0,
        right: 360,
        bottom: 240,
        width: 360,
        height: 240,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      } as DOMRect;

      vi.spyOn(mapBox, "getBoundingClientRect").mockReturnValue(boxRect);
      vi.spyOn(svg, "getBoundingClientRect").mockReturnValue(boxRect);

      const byName = getButtonsByAccessibleName();
      for (const communeName of [
        "Lo Barnechea",
        "Quilicura",
        "Padre Hurtado",
        "San José de Maipo",
        "Pirque",
      ]) {
        const node = byName.get(communeName)!;
        expect(node).toBeDefined();
        await user.click(node);

        const tooltip = container.querySelector(
          '[data-map-tooltip="true"]',
        ) as HTMLElement | null;
        expect(tooltip).not.toBeNull();

        const left = Number.parseFloat(tooltip?.style.left ?? "NaN");
        const top = Number.parseFloat(tooltip?.style.top ?? "NaN");
        expect(Number.isFinite(left)).toBe(true);
        expect(Number.isFinite(top)).toBe(true);
        expect(left).toBeGreaterThanOrEqual(12);
        expect(top).toBeGreaterThanOrEqual(12);
        expect(left).toBeLessThan(boxRect.width);
        expect(top).toBeLessThan(boxRect.height);
      }
    });
  });

  describe("contrato CSS Platino & Aqua Volt, memoización y cero colores retirados (RF-5, RF-9, RF-17, RF-18, RF-19, RNF-1, RNF-2, RNF-4, RNF-5)", () => {
    it("cumple la paleta Platino & Aqua Volt, diferenciación de contornos, foco 2px #85ced1, reduced-motion, responsivo, memoización y 0 de los 21 colores retirados en TSX y CSS", () => {
      const tsxPath = path.resolve(
        process.cwd(),
        "src/components/SantiagoCoverageMap.tsx",
      );
      const cssPath = path.resolve(
        process.cwd(),
        "src/components/santiago-coverage-map.css",
      );

      expect(fs.existsSync(tsxPath)).toBe(true);
      expect(fs.existsSync(cssPath)).toBe(true);

      const tsx = fs.readFileSync(tsxPath, "utf-8");
      const css = fs.readFileSync(cssPath, "utf-8");

      // Capas estáticas memoizadas con React.memo para 60 FPS (RNF-4)
      expect(tsx).toMatch(/memo\(/);
      expect(tsx).toMatch(/computeCommunalWaveState/);
      expect(tsx).toMatch(/OUTER_SILHOUETTE_PATH_D/);

      // Paleta Platino & Aqua Volt en superficie carbono y etiqueta elevada
      expect(css).toMatch(/#0c1317/i);
      expect(css).toMatch(/#142026/i);
      expect(css).toMatch(/#b6c2cc/i);
      expect(css).toMatch(/#85ced1/i);
      expect(css).toMatch(/#f8fafc/i);

      // Diferenciación visual entre contorno exterior y divisiones internas en platino #b6c2cc (RF-9)
      const baseBoundaryRule = css.match(
        /\.sw-map-commune-base\s*\{[^}]*\}/,
      );
      const outerContourRule = css.match(
        /\.sw-map-outer-contour\s*\{[^}]*\}/,
      );
      expect(baseBoundaryRule).not.toBeNull();
      expect(outerContourRule).not.toBeNull();
      expect(baseBoundaryRule?.[0] ?? "").toMatch(/#b6c2cc/i);
      expect(outerContourRule?.[0] ?? "").toMatch(/#b6c2cc/i);
      expect(baseBoundaryRule?.[0]).not.toBe(outerContourRule?.[0]);

      // Estado activo del polígono comunal en Aqua Volt (RF-5, RF-14)
      const activePolygonRule = css.match(
        /\.sw-map-node\.is-active\s+\.sw-map-commune-polygon\s*\{[^}]*\}/,
      );
      expect(activePolygonRule).not.toBeNull();
      expect(activePolygonRule?.[0] ?? "").toMatch(/#85ced1/i);

      // Línea interior blanca semitransparente 12%-22% en la etiqueta flotante
      expect(css).toMatch(
        /inset\s+0\s+1px\s+0\s+rgba\(\s*255,\s*255,\s*255,\s*0\.(1[2-9]|2[0-2])\s*\)/,
      );

      // Foco visible 2px en Aqua Volt (#85ced1)
      expect(css).toMatch(/:focus-visible/);
      expect(css).toMatch(/2px\s+solid\s+#85ced1/i);

      // Estado 3: núcleo de nodo impactado iluminado en Aqua Volt (#85ced1) (RF-5, RF-12)
      const impactedCoreRule = css.match(
        /\.sw-map-node\.is-impacted\s+\.sw-map-node-core\s*\{[^}]*\}/,
      );
      expect(impactedCoreRule).not.toBeNull();
      expect(impactedCoreRule?.[0] ?? "").toMatch(/fill:\s*#85ced1/i);

      // Etiqueta flotante con ajuste de línea global para zoom al 200% sin nowrap ni desborde (RF-16, RF-19, RNF-5)
      const tooltipBaseRule = css.match(
        /(?:^|\r?\n)\.sw-map-tooltip\s*\{[^}]*\}/,
      );
      expect(tooltipBaseRule).not.toBeNull();
      const tooltipBaseBody = tooltipBaseRule?.[0] ?? "";
      expect(tooltipBaseBody).not.toMatch(/white-space:\s*nowrap/i);
      expect(tooltipBaseBody).toMatch(/white-space:\s*normal/i);
      expect(tooltipBaseBody).toMatch(/overflow-wrap:\s*break-word/i);

      // Movimiento reducido y adaptabilidad responsiva
      expect(css).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)/);
      expect(css).toMatch(/@media\s*\(max-width:/);
      expect(css).toMatch(/@media\s*\(max-height:/);

      // Prohibiciones editoriales/visuales: sin texto con gradiente
      expect(css).not.toMatch(/background-clip:\s*text/i);
      expect(css).not.toMatch(/-webkit-background-clip:\s*text/i);

      // Auditoría cero colores heredados retirados (21 colores)
      expect(findRetiredPaletteMatches(tsx)).toEqual([]);
      expect(findRetiredPaletteMatches(css)).toEqual([]);
    });
  });
});
