import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import HomePage from "@/app/page";
import {
  PageTransitionProvider,
  usePageTransition,
} from "@/components/PageTransitionProvider";
import { SolutionHero } from "@/components/SolutionHero";
import {
  SOLUTIONS_ACCORDION_CONFIG,
  computeAccordionSlotGeometryPx,
} from "@/lib/gpu-accordion-logic";
import {
  HERO_MORPH_EXPANDED_CLIP_PATH,
  HERO_MORPH_EXPAND_MS,
  HERO_MORPH_HANDOFF_FADE_MS,
  HERO_MORPH_PREVIEW_RADIUS_PX,
  HERO_MORPH_ROW_RADIUS_PX,
  HERO_MORPH_SAFETY_MS,
  computeHeroMorphClipPath,
} from "@/lib/hero-morph-logic";
import type { ResolvedMorphOrigin, ViewportRect } from "@/lib/hero-morph-logic";
import { findRetiredPaletteMatches } from "@/lib/palette-audit";
import {
  HERO_CASCADE_DELAYS_MS,
  HERO_MORPH_HANDOFF_DELAYS_MS,
  REVEAL_CTA_STAGGER_MS,
} from "@/lib/reveal-logic";
import { SOLUTIONS_CATALOG } from "@/lib/solutions-data";

const pushMock = vi.fn();
let mockedPathname = "/";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: pushMock,
  }),
  usePathname: () => mockedPathname,
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    onClick,
    ...rest
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a
      href={href}
      {...rest}
      onClick={(event) => {
        onClick?.(event);
      }}
    >
      {children}
    </a>
  ),
}));

function mockMatchMedia(reducedMotion: boolean, hoverNone = false) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches:
        query === "(prefers-reduced-motion: reduce)"
          ? reducedMotion
          : query === "(hover: none)"
            ? hoverNone
            : false,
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

const SAMPLE_ORIGIN: ResolvedMorphOrigin = {
  rect: { top: 240, left: 680, width: 220, height: 140 },
  borderRadiusPx: HERO_MORPH_PREVIEW_RADIUS_PX,
  source: "preview",
};

interface MorphHarnessProps {
  readonly onStartResult?: (started: boolean) => void;
}

function MorphHarness({ onStartResult }: MorphHarnessProps) {
  const transition = usePageTransition();

  return (
    <div>
      <button
        type="button"
        onClick={() => {
          const started =
            transition?.startHeroMorph({
              solutionId: "on-grid",
              destinationUrl: "/soluciones/on-grid",
              imageSrc: "/assets/solutions/on-grid-1.jpg",
              imageAlt: "Sistema solar On-Grid",
              origin: SAMPLE_ORIGIN,
              viewportWidth: 1440,
              viewportHeight: 900,
            }) ?? false;
          onStartResult?.(started);
        }}
      >
        Iniciar On-Grid
      </button>

      <button
        type="button"
        onClick={() => {
          const started =
            transition?.startHeroMorph({
              solutionId: "off-grid",
              destinationUrl: "/soluciones/off-grid",
              imageSrc: "/assets/solutions/off-grid-1.jpg",
              imageAlt: "Sistema solar Off-Grid",
              origin: SAMPLE_ORIGIN,
              viewportWidth: 1440,
              viewportHeight: 900,
            }) ?? false;
          onStartResult?.(started);
        }}
      >
        Iniciar Off-Grid
      </button>

      <a href="/soluciones/hibrido" data-hero-morph-trigger="true">
        Trigger Morph
      </a>

      <span data-testid="active-morph-id">
        {transition?.activeMorphSolutionId ?? "none"}
      </span>
      <span data-testid="arrival-path">
        {transition?.heroMorphArrival?.destinationPathname ?? "none"}
      </span>
      <span data-testid="arrival-ready">
        {transition?.heroMorphArrival
          ? String(transition.heroMorphArrival.readyForCascade)
          : "none"}
      </span>
    </div>
  );
}

describe("PageTransitionProvider — motor Hero Morph y overlay GPU-composited (T2)", () => {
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

  it("inicia startHeroMorph montando overlay fijo aria-hidden='true' con clip-path inicial -> expandido y router.push en paralelo", () => {
    const onStartResult = vi.fn();
    const { container } = render(
      <PageTransitionProvider>
        <MorphHarness onStartResult={onStartResult} />
      </PageTransitionProvider>,
    );

    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Iniciar On-Grid" }));
    });

    expect(onStartResult).toHaveBeenCalledWith(true);
    expect(pushMock).toHaveBeenCalledTimes(1);
    expect(pushMock).toHaveBeenCalledWith("/soluciones/on-grid");

    expect(screen.getByTestId("active-morph-id").textContent).toBe("on-grid");
    expect(screen.getByTestId("arrival-path").textContent).toBe(
      "/soluciones/on-grid",
    );
    expect(screen.getByTestId("arrival-ready").textContent).toBe("false");

    const overlay = container.querySelector(
      ".sw-hero-morph-overlay",
    ) as HTMLElement | null;
    expect(overlay).not.toBeNull();
    expect(overlay?.getAttribute("aria-hidden")).toBe("true");
    expect(overlay?.getAttribute("data-morph-phase")).toBe("expanding");
    expect(overlay?.getAttribute("data-morph-expanded")).toBe("false");

    const expectedInitialClip = computeHeroMorphClipPath(
      SAMPLE_ORIGIN.rect,
      1440,
      900,
      SAMPLE_ORIGIN.borderRadiusPx,
    );
    expect(overlay?.style.clipPath).toBe(expectedInitialClip);

    const img = overlay?.querySelector(
      ".sw-hero-morph-img",
    ) as HTMLImageElement | null;
    expect(img).not.toBeNull();
    expect(img?.getAttribute("src")).toBe("/assets/solutions/on-grid-1.jpg");
    expect(overlay?.querySelector(".sw-hero-morph-scrim")).not.toBeNull();

    // En el siguiente frame de animación el clip-path cambia al área destino completa
    act(() => {
      vi.advanceTimersByTime(20);
    });

    expect(overlay?.getAttribute("data-morph-expanded")).toBe("true");
    expect(overlay?.style.clipPath).toBe(HERO_MORPH_EXPANDED_CLIP_PATH);
  });

  it("bloquea deterministamente re-entradas mientras el Hero Morph está activo (CL-3)", () => {
    const onStartResult = vi.fn();
    const { container } = render(
      <PageTransitionProvider>
        <MorphHarness onStartResult={onStartResult} />
      </PageTransitionProvider>,
    );

    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Iniciar On-Grid" }));
    });
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Iniciar Off-Grid" }));
    });

    expect(onStartResult).toHaveBeenNthCalledWith(1, true);
    expect(onStartResult).toHaveBeenNthCalledWith(2, false);
    expect(pushMock).toHaveBeenCalledTimes(1);
    expect(pushMock).toHaveBeenCalledWith("/soluciones/on-grid");
    expect(screen.getByTestId("active-morph-id").textContent).toBe("on-grid");
    expect(container.querySelectorAll(".sw-hero-morph-overlay")).toHaveLength(
      1,
    );
  });

  it("retiene readyForCascade cuando la ruta resuelve rápido (< 150 ms) y entrega relevo limpio tras 600 ms + 90 ms", () => {
    const { container, rerender } = render(
      <PageTransitionProvider>
        <MorphHarness />
      </PageTransitionProvider>,
    );

    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Iniciar On-Grid" }));
    });

    // La ruta resuelve en 100 ms (antes de completar los 600 ms de expansión)
    act(() => {
      vi.advanceTimersByTime(100);
    });
    mockedPathname = "/soluciones/on-grid";
    rerender(
      <PageTransitionProvider>
        <MorphHarness />
      </PageTransitionProvider>,
    );

    // Sigue en expanding y readyForCascade retenido en false (RF-7)
    expect(
      container
        .querySelector(".sw-hero-morph-overlay")
        ?.getAttribute("data-morph-phase"),
    ).toBe("expanding");
    expect(screen.getByTestId("arrival-ready").textContent).toBe("false");

    // Al completar los 600 ms totales de expansión entra a handoff y libera cascada
    act(() => {
      vi.advanceTimersByTime(HERO_MORPH_EXPAND_MS - 100);
    });

    expect(
      container
        .querySelector(".sw-hero-morph-overlay")
        ?.getAttribute("data-morph-phase"),
    ).toBe("handoff");
    expect(screen.getByTestId("arrival-ready").textContent).toBe("true");

    // Tras 90 ms de fundido de retiro el overlay se desmonta y activeMorphSolutionId vuelve a null
    act(() => {
      vi.advanceTimersByTime(HERO_MORPH_HANDOFF_FADE_MS);
    });

    expect(container.querySelector(".sw-hero-morph-overlay")).toBeNull();
    expect(screen.getByTestId("active-morph-id").textContent).toBe("none");
    // heroMorphArrival sigue activo mientras permanece en la ruta destino
    expect(screen.getByTestId("arrival-path").textContent).toBe(
      "/soluciones/on-grid",
    );
    expect(screen.getByTestId("arrival-ready").textContent).toBe("true");

    // Al salir hacia otra ruta se limpia heroMorphArrival para no afectar futuras visitas estándar (RF-8)
    mockedPathname = "/";
    rerender(
      <PageTransitionProvider>
        <MorphHarness />
      </PageTransitionProvider>,
    );
    expect(screen.getByTestId("arrival-path").textContent).toBe("none");
    expect(screen.getByTestId("arrival-ready").textContent).toBe("none");
  });

  it("mantiene el overlay cubriendo el viewport si la ruta tarda > 600 ms y releva al resolver (RF-9)", () => {
    const { container, rerender } = render(
      <PageTransitionProvider>
        <MorphHarness />
      </PageTransitionProvider>,
    );

    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Iniciar On-Grid" }));
    });

    // Pasan 1200 ms (> 600 ms) y la ruta todavía no resuelve
    act(() => {
      vi.advanceTimersByTime(1200);
    });

    const overlay = container.querySelector(".sw-hero-morph-overlay");
    expect(overlay).not.toBeNull();
    expect(overlay?.getAttribute("data-morph-phase")).toBe("expanding");
    expect(screen.getByTestId("arrival-ready").textContent).toBe("false");
    expect(screen.queryByRole("status")).toBeNull();

    // Resuelve la ruta a los 1200 ms -> entra de inmediato a handoff
    mockedPathname = "/soluciones/on-grid";
    rerender(
      <PageTransitionProvider>
        <MorphHarness />
      </PageTransitionProvider>,
    );

    expect(
      container
        .querySelector(".sw-hero-morph-overlay")
        ?.getAttribute("data-morph-phase"),
    ).toBe("handoff");
    expect(screen.getByTestId("arrival-ready").textContent).toBe("true");

    act(() => {
      vi.advanceTimersByTime(HERO_MORPH_HANDOFF_FADE_MS);
    });
    expect(container.querySelector(".sw-hero-morph-overlay")).toBeNull();
  });

  it("aborta limpiamente al vencer el resguardo de 6000 ms sin resolverse la ruta (RF-10)", () => {
    const { container } = render(
      <PageTransitionProvider>
        <MorphHarness />
      </PageTransitionProvider>,
    );

    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Iniciar On-Grid" }));
    });
    expect(container.querySelector(".sw-hero-morph-overlay")).not.toBeNull();

    act(() => {
      vi.advanceTimersByTime(HERO_MORPH_SAFETY_MS);
    });

    expect(container.querySelector(".sw-hero-morph-overlay")).toBeNull();
    expect(screen.getByTestId("active-morph-id").textContent).toBe("none");
    expect(screen.getByTestId("arrival-path").textContent).toBe("none");
  });

  it("cancela inmediatamente el Hero Morph y restaura el estado al dispararse popstate (RF-10, CL-5)", () => {
    const { container } = render(
      <PageTransitionProvider>
        <MorphHarness />
      </PageTransitionProvider>,
    );

    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Iniciar On-Grid" }));
    });
    expect(container.querySelector(".sw-hero-morph-overlay")).not.toBeNull();

    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate"));
    });

    expect(container.querySelector(".sw-hero-morph-overlay")).toBeNull();
    expect(screen.getByTestId("active-morph-id").textContent).toBe("none");
    expect(screen.getByTestId("arrival-path").textContent).toBe("none");
  });

  it("omite el Hero Morph bajo prefers-reduced-motion: reduce (RF-12)", () => {
    mockMatchMedia(true);
    const onStartResult = vi.fn();
    const { container } = render(
      <PageTransitionProvider>
        <MorphHarness onStartResult={onStartResult} />
      </PageTransitionProvider>,
    );

    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Iniciar On-Grid" }));
    });

    expect(onStartResult).toHaveBeenCalledWith(false);
    expect(pushMock).not.toHaveBeenCalled();
    expect(container.querySelector(".sw-hero-morph-overlay")).toBeNull();
    expect(screen.getByTestId("active-morph-id").textContent).toBe("none");
  });

  it("degrada al fondo arquitectónico oscuro #0b1526 si falla la carga de la imagen del overlay (CL-4)", () => {
    const { container } = render(
      <PageTransitionProvider>
        <MorphHarness />
      </PageTransitionProvider>,
    );

    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Iniciar On-Grid" }));
    });

    const img = container.querySelector(".sw-hero-morph-img") as HTMLImageElement;
    expect(img).not.toBeNull();

    act(() => {
      fireEvent.error(img);
    });

    const overlay = container.querySelector(".sw-hero-morph-overlay");
    expect(overlay).not.toBeNull();
    expect(overlay?.getAttribute("data-morph-image-failed")).toBe("true");
    expect(container.querySelector(".sw-hero-morph-img")).toBeNull();
  });

  it("no intercepta en fase capture enlaces marcados con data-hero-morph-trigger='true'", () => {
    render(
      <PageTransitionProvider>
        <MorphHarness />
      </PageTransitionProvider>,
    );

    const triggerLink = screen.getByRole("link", { name: "Trigger Morph" });
    const clickEvent = new MouseEvent("click", {
      bubbles: true,
      cancelable: true,
      button: 0,
    });

    act(() => {
      triggerLink.dispatchEvent(clickEvent);
    });

    expect(clickEvent.defaultPrevented).toBe(false);
    expect(pushMock).not.toHaveBeenCalled();
  });

  it("mantiene estilos GPU-composited en page-transition.css sin animar top/left/width/height ni colores retirados", () => {
    const css = readFileSync(
      resolve(process.cwd(), "src/components/page-transition.css"),
      "utf-8",
    );

    expect(css).toMatch(/\.sw-hero-morph-overlay/);
    expect(css).toMatch(/z-index:\s*200/);
    expect(css).toMatch(/cubic-bezier\(0\.16,\s*1,\s*0\.3,\s*1\)/);
    expect(css).toMatch(/clip-path\s+600ms/);
    expect(css).toMatch(/opacity\s+90ms/);
    expect(css).toMatch(/object-position:\s*center 48%/);
    expect(css).toMatch(/#0b1526/i);
    expect(css).not.toMatch(/transition:[^;]*(?:\btop\b|\bleft\b|\bwidth\b|\bheight\b)/);
    expect(findRetiredPaletteMatches(css)).toEqual([]);
  });
});

function makeDomRect(rect: ViewportRect): DOMRect {
  return {
    top: rect.top,
    left: rect.left,
    width: rect.width,
    height: rect.height,
    right: rect.left + rect.width,
    bottom: rect.top + rect.height,
    x: rect.left,
    y: rect.top,
    toJSON: () => ({}),
  } as DOMRect;
}

function setViewportSize(width: number, height: number) {
  Object.defineProperty(window, "innerWidth", {
    writable: true,
    configurable: true,
    value: width,
  });
  Object.defineProperty(window, "innerHeight", {
    writable: true,
    configurable: true,
    value: height,
  });
}

describe("HomePage #soluciones — captura de origen y despeje en paralelo (T3)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    pushMock.mockReset();
    mockedPathname = "/";
    mockMatchMedia(false);
    setViewportSize(1440, 900);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("captura el rectángulo visible recortado real desde clip-path computado a mitad de expansión con radio 20px, activa data-morph-active y bloquea re-entrada (RF-10, CL-3)", () => {
    const { container } = render(
      <PageTransitionProvider>
        <HomePage />
      </PageTransitionProvider>,
    );

    const solutions = container.querySelector<HTMLElement>("#soluciones")!;
    const solutionsList = solutions.querySelector<HTMLUListElement>(
      "ul.home-solutions-list",
    )!;
    const rowLinks = within(solutions).getAllByRole("link");
    const onGridRow = rowLinks[0];
    const offGridRow = rowLinks[1];

    expect(onGridRow).toHaveAttribute("data-hero-morph-trigger", "true");
    expect(offGridRow).toHaveAttribute("data-hero-morph-trigger", "true");

    const stageRect: ViewportRect = {
      top: 140,
      left: 140,
      width: 1160,
      height: 540,
    };
    solutionsList.getBoundingClientRect = () => makeDomRect(stageRect);
    onGridRow.getBoundingClientRect = () => makeDomRect(stageRect);

    // Simula un frame intermedio real a ~300 ms de la transición de 950 ms
    const originalGetComputedStyle = window.getComputedStyle.bind(window);
    vi.spyOn(window, "getComputedStyle").mockImplementation((el) => {
      if (el === onGridRow) {
        return {
          clipPath: "inset(0px 580.5px 0px 0px round 20px)",
        } as CSSStyleDeclaration;
      }
      return originalGetComputedStyle(el);
    });

    const expectedMidFlightRect: ViewportRect = {
      top: 140,
      left: 140,
      width: 1160 - 580.5,
      height: 540,
    };

    act(() => {
      fireEvent.pointerEnter(onGridRow, { pointerType: "mouse" });
      fireEvent.click(onGridRow);
    });

    expect(solutions).toHaveAttribute("data-morph-active", "true");
    expect(solutions).toHaveAttribute("data-morph-selected", "on-grid");

    const overlay = container.querySelector<HTMLElement>(
      ".sw-hero-morph-overlay",
    );
    expect(overlay).not.toBeNull();
    expect(overlay).toHaveAttribute("aria-hidden", "true");
    expect(overlay?.style.clipPath).toBe(
      computeHeroMorphClipPath(
        expectedMidFlightRect,
        1440,
        900,
        HERO_MORPH_PREVIEW_RADIUS_PX,
      ),
    );
    expect(overlay?.style.clipPath).toContain("round 20px");
    const img = overlay?.querySelector<HTMLImageElement>(".sw-hero-morph-img");
    expect(img).toHaveAttribute("src", "/assets/solutions/on-grid-1.jpg");

    expect(pushMock).toHaveBeenCalledTimes(1);
    expect(pushMock).toHaveBeenCalledWith("/soluciones/on-grid");

    // Clic rápido en otra tarjeta mientras está activo: ignorado deterministamente (CL-3)
    act(() => {
      fireEvent.click(offGridRow);
    });
    expect(pushMock).toHaveBeenCalledTimes(1);
    expect(solutions).toHaveAttribute("data-morph-selected", "on-grid");
    expect(container.querySelectorAll(".sw-hero-morph-overlay")).toHaveLength(1);
  });

  it("aplica fallback determinista en JSDOM desde stageRect y expandedIndex cuando clip-path computado es vacío o 'none' con radio 20px (RF-10)", () => {
    const { container } = render(
      <PageTransitionProvider>
        <HomePage />
      </PageTransitionProvider>,
    );

    const solutions = container.querySelector<HTMLElement>("#soluciones")!;
    const solutionsList = solutions.querySelector<HTMLUListElement>(
      "ul.home-solutions-list",
    )!;
    const offGridRow = within(solutions).getAllByRole("link")[1];

    const stageRect: ViewportRect = {
      top: 150,
      left: 140,
      width: 1160,
      height: 520,
    };
    solutionsList.getBoundingClientRect = () => makeDomRect(stageRect);
    offGridRow.getBoundingClientRect = () => makeDomRect(stageRect);

    // En JSDOM getComputedStyle(offGridRow).clipPath suele ser "" o "none"
    const originalGetComputedStyle = window.getComputedStyle.bind(window);
    vi.spyOn(window, "getComputedStyle").mockImplementation((el) => {
      if (el === offGridRow) {
        return {
          clipPath: "none",
        } as CSSStyleDeclaration;
      }
      return originalGetComputedStyle(el);
    });

    act(() => {
      fireEvent.pointerEnter(offGridRow, { pointerType: "mouse" });
    });
    expect(solutionsList).toHaveAttribute("data-expanded-index", "1");

    act(() => {
      fireEvent.click(offGridRow);
    });

    const expectedGeom = computeAccordionSlotGeometryPx(
      SOLUTIONS_ACCORDION_CONFIG,
      1,
      1,
      stageRect.width,
    );
    const expectedSlotRect: ViewportRect = {
      top: stageRect.top,
      left: stageRect.left + expectedGeom.leftPx,
      width: expectedGeom.widthPx,
      height: stageRect.height,
    };

    const overlay = container.querySelector<HTMLElement>(
      ".sw-hero-morph-overlay",
    );
    expect(overlay).not.toBeNull();
    expect(overlay?.style.clipPath).toBe(
      computeHeroMorphClipPath(
        expectedSlotRect,
        1440,
        900,
        HERO_MORPH_ROW_RADIUS_PX,
      ),
    );
    expect(pushMock).toHaveBeenCalledWith("/soluciones/off-grid");
  });

  it("usa el rectángulo directo de la tarjeta en móvil (<= 899px) con radio 20px (RF-10, RF-13, CL-5)", () => {
    setViewportSize(360, 640);

    const { container } = render(
      <PageTransitionProvider>
        <HomePage />
      </PageTransitionProvider>,
    );

    const solutions = container.querySelector<HTMLElement>("#soluciones")!;
    const solutionsList = solutions.querySelector<HTMLUListElement>(
      "ul.home-solutions-list",
    )!;
    const offGridRow = within(solutions).getAllByRole("link")[1];

    const stageRect: ViewportRect = {
      top: 120,
      left: 20,
      width: 320,
      height: 860,
    };
    const rowRect: ViewportRect = {
      top: 406,
      left: 20,
      width: 320,
      height: 270,
    };
    solutionsList.getBoundingClientRect = () => makeDomRect(stageRect);
    offGridRow.getBoundingClientRect = () => makeDomRect(rowRect);

    act(() => {
      fireEvent.click(offGridRow);
    });

    expect(solutions).toHaveAttribute("data-morph-active", "true");
    expect(solutions).toHaveAttribute("data-morph-selected", "off-grid");

    const overlay = container.querySelector<HTMLElement>(
      ".sw-hero-morph-overlay",
    );
    expect(overlay).not.toBeNull();
    expect(overlay?.style.clipPath).toBe(
      computeHeroMorphClipPath(rowRect, 360, 640, HERO_MORPH_ROW_RADIUS_PX),
    );
    expect(pushMock).toHaveBeenCalledWith("/soluciones/off-grid");
  });

  it("usa el rectángulo directo de la tarjeta en tableta táctil >= 900px con (hover: none) y radio 20px (RF-10, RF-13, CL-5)", () => {
    setViewportSize(1024, 768);
    mockMatchMedia(false, true);

    const { container } = render(
      <PageTransitionProvider>
        <HomePage />
      </PageTransitionProvider>,
    );

    const solutions = container.querySelector<HTMLElement>("#soluciones")!;
    const solutionsList = solutions.querySelector<HTMLUListElement>(
      "ul.home-solutions-list",
    )!;
    const hibridoRow = within(solutions).getAllByRole("link")[2];

    const stageRect: ViewportRect = {
      top: 120,
      left: 40,
      width: 944,
      height: 860,
    };
    const rowRect: ViewportRect = {
      top: 420,
      left: 40,
      width: 944,
      height: 270,
    };
    solutionsList.getBoundingClientRect = () => makeDomRect(stageRect);
    hibridoRow.getBoundingClientRect = () => makeDomRect(rowRect);

    act(() => {
      fireEvent.click(hibridoRow);
    });

    const overlay = container.querySelector<HTMLElement>(
      ".sw-hero-morph-overlay",
    );
    expect(overlay).not.toBeNull();
    expect(overlay?.style.clipPath).toBe(
      computeHeroMorphClipPath(rowRect, 1024, 768, HERO_MORPH_ROW_RADIUS_PX),
    );
    expect(pushMock).toHaveBeenCalledWith("/soluciones/hibrido");
  });

  it("respeta exclusiones nativas (Ctrl, Cmd, Shift, Alt, botón medio) sin disparar Hero Morph ni alterar #soluciones (RF-11)", () => {
    const { container } = render(
      <PageTransitionProvider>
        <HomePage />
      </PageTransitionProvider>,
    );

    const solutions = container.querySelector<HTMLElement>("#soluciones")!;
    const onGridRow = within(solutions).getAllByRole("link")[0];
    onGridRow.getBoundingClientRect = () =>
      makeDomRect({ top: 200, left: 100, width: 1000, height: 120 });

    const nativeClicks: MouseEventInit[] = [
      { ctrlKey: true, button: 0 },
      { metaKey: true, button: 0 },
      { shiftKey: true, button: 0 },
      { altKey: true, button: 0 },
      { button: 1 },
    ];

    for (const init of nativeClicks) {
      act(() => {
        fireEvent.click(onGridRow, init);
      });
    }

    expect(solutions).not.toHaveAttribute("data-morph-active");
    expect(solutions).not.toHaveAttribute("data-morph-selected");
    expect(container.querySelector(".sw-hero-morph-overlay")).toBeNull();
    expect(pushMock).not.toHaveBeenCalled();
  });

  it("omite el Hero Morph y navega directo bajo prefers-reduced-motion: reduce (RF-12)", () => {
    mockMatchMedia(true);

    const { container } = render(
      <PageTransitionProvider>
        <HomePage />
      </PageTransitionProvider>,
    );

    const solutions = container.querySelector<HTMLElement>("#soluciones")!;
    const onGridRow = within(solutions).getAllByRole("link")[0];
    onGridRow.getBoundingClientRect = () =>
      makeDomRect({ top: 200, left: 100, width: 1000, height: 120 });

    act(() => {
      fireEvent.click(onGridRow);
    });

    expect(solutions).not.toHaveAttribute("data-morph-active");
    expect(container.querySelector(".sw-hero-morph-overlay")).toBeNull();
    expect(pushMock).toHaveBeenCalledTimes(1);
    expect(pushMock).toHaveBeenCalledWith("/soluciones/on-grid");
  });

  it("restaura completamente la visibilidad, interactividad y estado expandedIndex='none' de #soluciones tras popstate (RF-10, CL-4, CL-5)", () => {
    const { container } = render(
      <PageTransitionProvider>
        <HomePage />
      </PageTransitionProvider>,
    );

    const solutions = container.querySelector<HTMLElement>("#soluciones")!;
    const solutionsList = solutions.querySelector<HTMLUListElement>(
      "ul.home-solutions-list",
    )!;
    const onGridRow = within(solutions).getAllByRole("link")[0];
    onGridRow.getBoundingClientRect = () =>
      makeDomRect({ top: 200, left: 100, width: 1000, height: 120 });

    act(() => {
      fireEvent.pointerEnter(onGridRow, { pointerType: "mouse" });
      fireEvent.click(onGridRow);
    });
    expect(solutions).toHaveAttribute("data-morph-active", "true");
    expect(solutions).toHaveAttribute("data-morph-selected", "on-grid");

    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate"));
    });

    expect(solutions).not.toHaveAttribute("data-morph-active");
    expect(solutions).not.toHaveAttribute("data-morph-selected");
    expect(solutionsList).toHaveAttribute("data-expanded-index", "none");
    expect(container.querySelector(".sw-hero-morph-overlay")).toBeNull();
  });

  it("define despeje en paralelo (200ms, cubic-bezier(0.16, 1, 0.3, 1)), motor GPU-only en escritorio >= 900px con hover: hover y desactiva en reduced-motion en home.css (RF-1, RF-4, RF-10, RF-14, RNF-4)", () => {
    const css = readFileSync(
      resolve(process.cwd(), "src/app/home.css"),
      "utf-8",
    );

    expect(css).toMatch(/\.home-solutions-section\[data-morph-active="true"\]/);
    expect(css).toMatch(/200ms\s+cubic-bezier\(0\.16,\s*1,\s*0\.3,\s*1\)/);
    expect(css).toMatch(
      /@media\s*\(min-width:\s*900px\)\s+and\s+\(hover:\s*hover\)[\s\S]*?clip-path:\s*var\(--gpu-slot-clip\)[\s\S]*?\.home-solution-accordion-details/,
    );
    expect(css).toMatch(
      /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*?\.home-solutions-section\[data-morph-active="true"\]/,
    );
    expect(findRetiredPaletteMatches(css)).toEqual([]);
  });
});

describe("SolutionHero — relevo sin doble efecto y sincronización de cascada (T4)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    pushMock.mockReset();
    mockedPathname = "/";
    mockMatchMedia(false);
    setViewportSize(1440, 900);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("aplica data-morph-arrival, sostiene data-ken-burns-hold y retiene cascada si la ruta resuelve en < 150 ms; dispara cascada al relevo y libera Ken Burns suavemente (RF-6, RF-7, CL-6)", () => {
    const onGridSpec = SOLUTIONS_CATALOG["on-grid"];

    const { container, rerender } = render(
      <PageTransitionProvider>
        <MorphHarness />
      </PageTransitionProvider>,
    );

    // 1. Inicia Hero Morph desde Inicio (t = 0 ms)
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Iniciar On-Grid" }));
    });

    // 2. La ruta /soluciones/on-grid resuelve rápido (t = 100 ms < 600 ms)
    act(() => {
      vi.advanceTimersByTime(100);
    });
    mockedPathname = "/soluciones/on-grid";
    rerender(
      <PageTransitionProvider>
        <SolutionHero spec={onGridSpec} />
      </PageTransitionProvider>,
    );

    const heroSection = container.querySelector<HTMLElement>("section.hero");
    expect(heroSection).not.toBeNull();
    expect(heroSection).toHaveAttribute("data-morph-arrival", "true");
    expect(heroSection).toHaveAttribute("data-ken-burns-hold", "true");
    expect(heroSection).toHaveAttribute("data-morph-cascade-ready", "false");
    expect(
      container
        .querySelector(".sw-hero-morph-overlay")
        ?.getAttribute("data-morph-phase"),
    ).toBe("expanding");

    const headingBeforeHandoff =
      container.querySelector<HTMLElement>("h1.hero-title");
    const subtitleBeforeHandoff =
      container.querySelector<HTMLElement>("p.hero-subtitle");
    const ctaRevealBeforeHandoff = container
      .querySelector<HTMLElement>(".hero-right-corner .btn-primary")
      ?.closest<HTMLElement>(".sw-scroll-reveal");
    const controlsRevealBeforeHandoff = container
      .querySelector<HTMLElement>(".hero-right-corner .slide-controls")
      ?.closest<HTMLElement>(".sw-scroll-reveal");

    // 3. Al completarse los 600 ms de expansión -> handoff: libera cascada Hero Morph (100 / 580 / 720 / 810 ms)
    act(() => {
      vi.advanceTimersByTime(HERO_MORPH_EXPAND_MS - 100);
    });

    expect(heroSection).toHaveAttribute("data-morph-arrival", "true");
    expect(heroSection).toHaveAttribute("data-morph-cascade-ready", "true");
    // Durante el fundido de retiro de 90 ms del overlay, Foto 1 sigue sostenida en escala neutra 1,0
    expect(heroSection).toHaveAttribute("data-ken-burns-hold", "true");

    const headingAfterHandoff =
      container.querySelector<HTMLElement>("h1.hero-title");
    const subtitleAfterHandoff =
      container.querySelector<HTMLElement>("p.hero-subtitle");
    const rightCornerAfterHandoff =
      container.querySelector<HTMLElement>(".hero-right-corner");
    const ctaRevealAfterHandoff = rightCornerAfterHandoff
      ?.querySelector<HTMLElement>(".btn-primary")
      ?.closest<HTMLElement>(".sw-scroll-reveal");
    const controlsRevealAfterHandoff = rightCornerAfterHandoff
      ?.querySelector<HTMLElement>(".slide-controls")
      ?.closest<HTMLElement>(".sw-scroll-reveal");
    const firstWord = headingAfterHandoff?.querySelector<HTMLElement>(
      '.sw-reveal-word[data-reveal-word-index="0"]',
    );

    // Los nodos de cascada se remontan limpios al entregarse el relevo (nunca corrieron ocultos detrás del overlay)
    expect(headingAfterHandoff).not.toBe(headingBeforeHandoff);
    expect(subtitleAfterHandoff).not.toBe(subtitleBeforeHandoff);
    expect(ctaRevealAfterHandoff).not.toBe(ctaRevealBeforeHandoff);
    expect(controlsRevealAfterHandoff).not.toBe(controlsRevealBeforeHandoff);

    expect(rightCornerAfterHandoff).not.toHaveClass("sw-scroll-reveal");
    expect(headingAfterHandoff).toHaveAttribute("data-reveal-immediate", "true");
    expect(headingAfterHandoff).toHaveAttribute("data-reveal-level", "h1");
    expect(firstWord?.style.getPropertyValue("--sw-reveal-delay")).toBe(
      `${HERO_MORPH_HANDOFF_DELAYS_MS.heading}ms`,
    );
    expect(subtitleAfterHandoff).toHaveAttribute("data-reveal-immediate", "true");
    expect(subtitleAfterHandoff?.style.getPropertyValue("--sw-reveal-delay")).toBe(
      `${HERO_MORPH_HANDOFF_DELAYS_MS.subtitle}ms`,
    );
    expect(ctaRevealAfterHandoff).toHaveAttribute("data-reveal-variant", "cta");
    expect(ctaRevealAfterHandoff).toHaveAttribute(
      "data-reveal-immediate",
      "true",
    );
    expect(
      ctaRevealAfterHandoff?.style.getPropertyValue("--sw-reveal-delay"),
    ).toBe(`${HERO_MORPH_HANDOFF_DELAYS_MS.cta}ms`);

    expect(controlsRevealAfterHandoff).not.toBe(ctaRevealAfterHandoff);
    expect(controlsRevealAfterHandoff).toHaveAttribute(
      "data-reveal-variant",
      "cta",
    );
    expect(controlsRevealAfterHandoff).toHaveAttribute(
      "data-reveal-immediate",
      "true",
    );
    expect(
      controlsRevealAfterHandoff?.style.getPropertyValue("--sw-reveal-delay"),
    ).toBe(`${HERO_MORPH_HANDOFF_DELAYS_MS.controls}ms`);

    const morphCtaDelay = Number.parseInt(
      ctaRevealAfterHandoff?.style.getPropertyValue("--sw-reveal-delay") ?? "0",
      10,
    );
    const morphControlsDelay = Number.parseInt(
      controlsRevealAfterHandoff?.style.getPropertyValue("--sw-reveal-delay") ??
        "0",
      10,
    );
    expect(morphCtaDelay).toBe(720);
    expect(morphControlsDelay).toBe(810);
    expect(morphControlsDelay - morphCtaDelay).toBe(REVEAL_CTA_STAGGER_MS);

    // 4. Tras los 90 ms de fundido del overlay: overlay desmontado, data-morph-arrival permanece (sin re-disparar swHeroBackdropSettle) y Ken Burns se libera suavemente
    act(() => {
      vi.advanceTimersByTime(HERO_MORPH_HANDOFF_FADE_MS);
    });

    expect(container.querySelector(".sw-hero-morph-overlay")).toBeNull();
    expect(heroSection).toHaveAttribute("data-morph-arrival", "true");
    expect(heroSection).toHaveAttribute("data-morph-cascade-ready", "true");
    expect(heroSection).not.toHaveAttribute("data-ken-burns-hold", "true");
  });

  it("preserva intacta la entrada estándar (sin data-morph-arrival ni data-ken-burns-hold) con cascada 620 / 1200 / 1340 / 1430 ms al llegar por URL directa, Navbar o historial (RF-3, RF-10)", () => {
    mockedPathname = "/soluciones/off-grid";
    const offGridSpec = SOLUTIONS_CATALOG["off-grid"];

    const { container } = render(
      <PageTransitionProvider>
        <SolutionHero spec={offGridSpec} />
      </PageTransitionProvider>,
    );

    const heroSection = container.querySelector<HTMLElement>("section.hero");
    expect(heroSection).not.toBeNull();
    expect(heroSection).not.toHaveAttribute("data-morph-arrival");
    expect(heroSection).not.toHaveAttribute("data-ken-burns-hold");
    expect(heroSection).not.toHaveAttribute("data-morph-cascade-ready");

    const heading = container.querySelector<HTMLElement>("h1.hero-title");
    const firstWord = heading?.querySelector<HTMLElement>(
      '.sw-reveal-word[data-reveal-word-index="0"]',
    );
    const subtitle = container.querySelector<HTMLElement>("p.hero-subtitle");
    const rightCorner =
      container.querySelector<HTMLElement>(".hero-right-corner");
    const ctaReveal = rightCorner
      ?.querySelector<HTMLElement>(".btn-primary")
      ?.closest<HTMLElement>(".sw-scroll-reveal");
    const controlsReveal = rightCorner
      ?.querySelector<HTMLElement>(".slide-controls")
      ?.closest<HTMLElement>(".sw-scroll-reveal");

    expect(rightCorner).not.toHaveClass("sw-scroll-reveal");
    expect(heading).toHaveAttribute("data-reveal-immediate", "true");
    expect(heading).toHaveAttribute("data-reveal-level", "h1");
    expect(firstWord?.style.getPropertyValue("--sw-reveal-delay")).toBe(
      `${HERO_CASCADE_DELAYS_MS.heading}ms`,
    );
    expect(subtitle?.style.getPropertyValue("--sw-reveal-delay")).toBe(
      `${HERO_CASCADE_DELAYS_MS.subtitle}ms`,
    );
    expect(ctaReveal).toHaveAttribute("data-reveal-variant", "cta");
    expect(ctaReveal).toHaveAttribute("data-reveal-immediate", "true");
    expect(ctaReveal?.style.getPropertyValue("--sw-reveal-delay")).toBe(
      `${HERO_CASCADE_DELAYS_MS.cta}ms`,
    );
    expect(controlsReveal).not.toBe(ctaReveal);
    expect(controlsReveal).toHaveAttribute("data-reveal-variant", "cta");
    expect(controlsReveal).toHaveAttribute("data-reveal-immediate", "true");
    expect(controlsReveal?.style.getPropertyValue("--sw-reveal-delay")).toBe(
      `${HERO_CASCADE_DELAYS_MS.controls}ms`,
    );

    const stdCtaDelay = Number.parseInt(
      ctaReveal?.style.getPropertyValue("--sw-reveal-delay") ?? "0",
      10,
    );
    const stdControlsDelay = Number.parseInt(
      controlsReveal?.style.getPropertyValue("--sw-reveal-delay") ?? "0",
      10,
    );
    expect(stdCtaDelay).toBe(1340);
    expect(stdControlsDelay).toBe(1430);
    expect(stdControlsDelay - stdCtaDelay).toBe(REVEAL_CTA_STAGGER_MS);
  });

  it("no activa modo Hero Morph si heroMorphArrival pertenece a otra ruta de solución (RF-8)", () => {
    const hibridoSpec = SOLUTIONS_CATALOG.hibrido;

    const { container, rerender } = render(
      <PageTransitionProvider>
        <MorphHarness />
      </PageTransitionProvider>,
    );

    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Iniciar On-Grid" }));
    });

    // Renderizamos SolutionHero de hibrido mientras el morph activo era para on-grid
    rerender(
      <PageTransitionProvider>
        <SolutionHero spec={hibridoSpec} />
      </PageTransitionProvider>,
    );

    const heroSection = container.querySelector<HTMLElement>("section.hero");
    expect(heroSection).not.toBeNull();
    expect(heroSection).not.toHaveAttribute("data-morph-arrival");
    expect(heroSection).not.toHaveAttribute("data-ken-burns-hold");
    expect(heroSection).not.toHaveAttribute("data-morph-cascade-ready");
  });

  it("suprime swHeroBackdropSettle (1350ms, scale 0.94 -> 1, sin blur) y Ken Burns solo bajo data-morph-arrival / data-ken-burns-hold en hero-section.css sin alterar llegadas estándar (RF-2, RF-10, CL-1)", () => {
    const css = readFileSync(
      resolve(process.cwd(), "src/components/hero-section.css"),
      "utf-8",
    );

    // Entrada estándar calibrada a 1350ms, scale(0.94 -> 1), opacity 0.12 -> 1, sin blur
    const keyframeMatch = css.match(
      /@keyframes\s+swHeroBackdropSettle\s*\{[\s\S]*?\n\}/,
    );
    expect(keyframeMatch).not.toBeNull();
    expect(keyframeMatch![0]).toContain("opacity: 0.12");
    expect(keyframeMatch![0]).toContain("scale(0.94)");
    expect(keyframeMatch![0]).not.toMatch(/blur\s*\(/i);
    expect(keyframeMatch![0]).not.toMatch(/clip-path/i);

    expect(css).toMatch(
      /\.hero\s+\.hero-slides\s*\{[^}]*animation:\s*swHeroBackdropSettle\s+1350ms\s+cubic-bezier\(0\.16,\s*1,\s*0\.3,\s*1\)\s+both/is,
    );
    expect(css).toMatch(
      /\.hero\s+\.slide\.active\s+img\s*\{[^}]*transform:\s*scale\(1\.06\)/is,
    );

    // Reglas de relevo Hero Morph
    expect(css).toMatch(
      /\.hero\[data-morph-arrival="true"\]\s+\.hero-slides\s*\{[^}]*animation:\s*none/is,
    );
    expect(css).toMatch(
      /\.hero\[data-ken-burns-hold="true"\]\s+\.slide\.active\s+img\s*\{[^}]*transform:\s*scale\(1\)[^}]*transition:\s*none/is,
    );
    expect(css).toMatch(
      /\.hero\[data-morph-cascade-ready="false"\]\s+\.hero-body\s*\{[^}]*opacity:\s*0/is,
    );
    expect(findRetiredPaletteMatches(css)).toEqual([]);
  });
});
