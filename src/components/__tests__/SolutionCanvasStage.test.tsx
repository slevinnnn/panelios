import fs from "node:fs";
import path from "node:path";
import React from "react";
import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SolutionCanvasStage } from "@/components/SolutionCanvasStage";
import { findRetiredPaletteMatches } from "@/lib/palette-audit";

function createMock2DContext(): CanvasRenderingContext2D {
  const grad = { addColorStop: vi.fn() } as unknown as CanvasGradient;
  return {
    setTransform: vi.fn(),
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    arc: vi.fn(),
    ellipse: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    setLineDash: vi.fn(),
    fillText: vi.fn(),
    createLinearGradient: vi.fn(() => grad),
    createRadialGradient: vi.fn(() => grad),
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    lineCap: "butt",
    lineJoin: "miter",
    shadowColor: "",
    shadowBlur: 0,
    shadowOffsetY: 0,
    globalAlpha: 1,
    filter: "none",
    font: "",
    textAlign: "left",
    textBaseline: "alphabetic",
  } as unknown as CanvasRenderingContext2D;
}

describe("SolutionCanvasStage — escenario isométrico 2.5D limpio para /soluciones", () => {
  let mockCtx: CanvasRenderingContext2D;

  beforeEach(() => {
    mockCtx = createMock2DContext();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
      () => mockCtx,
    );
    vi.spyOn(window, "requestAnimationFrame").mockImplementation(() => 1);
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renderiza el marco limpio .sw-solution-frame con 0 textos y 0 botones internos", () => {
    const { container } = render(
      <SolutionCanvasStage
        solution="on-grid"
        ariaLabel="Animación 2.5D del Sistema On-Grid"
      />,
    );

    const figure = container.querySelector("figure.sw-solution-frame");
    expect(figure).not.toBeNull();
    expect(figure).toHaveAttribute("role", "img");
    expect(figure).toHaveAttribute("aria-label", "Animación 2.5D del Sistema On-Grid");
    expect(figure).toHaveAttribute("data-solution-stage", "on-grid");
    expect(figure?.textContent?.trim()).toBe("");
    expect(figure?.querySelectorAll("button")).toHaveLength(0);

    const canvas = figure?.querySelector("canvas.sw-solution-canvas");
    expect(canvas).not.toBeNull();
    expect(canvas).toHaveAttribute("aria-hidden", "true");
    expect(mockCtx.fillRect).toHaveBeenCalled();
    expect(mockCtx.fillText).toHaveBeenCalledWith(
      "Crédito Net Billing",
      expect.any(Number),
      expect.any(Number),
    );
  });

  it("no dibuja el HUD de Crédito Net Billing en Off-Grid (sin conexión a red)", () => {
    render(<SolutionCanvasStage solution="off-grid" ariaLabel="Off-Grid" />);
    expect(mockCtx.fillText).not.toHaveBeenCalledWith(
      "Crédito Net Billing",
      expect.any(Number),
      expect.any(Number),
    );
  });

  it("re-renderiza limpiamente al alternar entre on-grid, off-grid e hibrido", () => {
    const { container, rerender } = render(
      <SolutionCanvasStage solution="on-grid" ariaLabel="On-Grid" />,
    );
    expect(container.querySelector("figure")).toHaveAttribute(
      "data-solution-stage",
      "on-grid",
    );

    rerender(<SolutionCanvasStage solution="off-grid" ariaLabel="Off-Grid" />);
    expect(container.querySelector("figure")).toHaveAttribute(
      "data-solution-stage",
      "off-grid",
    );

    rerender(<SolutionCanvasStage solution="hibrido" ariaLabel="Híbrido" />);
    expect(container.querySelector("figure")).toHaveAttribute(
      "data-solution-stage",
      "hibrido",
    );
  });

  it("pausa el bucle bajo prefers-reduced-motion: reduce y degrada sin errores si getContext('2d') devuelve null", () => {
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === "(prefers-reduced-motion: reduce)",
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    const { container, unmount } = render(
      <SolutionCanvasStage solution="hibrido" ariaLabel="Híbrido" />,
    );
    expect(container.querySelector("figure")).toHaveAttribute(
      "data-reduced-motion",
      "true",
    );
    expect(container.querySelector("figure")).toHaveAttribute("data-running", "false");
    unmount();

    window.matchMedia = originalMatchMedia;

    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    expect(() => {
      act(() => {
        render(<SolutionCanvasStage solution="off-grid" ariaLabel="Off-Grid" />);
      });
    }).not.toThrow();
  });

  it("conserva el marco estilo sismo (16 / 9.4, 24px, sombra) y 0 colores retirados", () => {
    const css = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/solution-canvas-stage.css"),
      "utf-8",
    );
    const tsx = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/SolutionCanvasStage.tsx"),
      "utf-8",
    );
    expect(css).toMatch(/aspect-ratio:\s*16\s*\/\s*9\.4/);
    expect(css).toMatch(/border-radius:\s*24px/);
    expect(css).toMatch(/box-shadow:\s*0 24px 64px rgba\(15, 23, 42, 0\.12\)/);
    expect(findRetiredPaletteMatches(css)).toEqual([]);
    expect(findRetiredPaletteMatches(tsx)).toEqual([]);
    expect(tsx).not.toContain("pathInvToHouse");
    expect(tsx).toContain("outerAlpha");
    expect(tsx).toContain("innerBeta");
  });
});
