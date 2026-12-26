import { describe, expect, it } from "vitest";
import {
  COLOR_FADE_END,
  COLOR_FADE_START,
  HANDOFF_THRESHOLD,
  HEADING_EXIT_START,
  ZOOM_OUT_END,
  ZOOM_OUT_START,
  computeStageBrandZoomState,
  findEuclideanFocalPointFromAlpha,
  resolvePivotCharIndex,
} from "@/lib/stage-brand-zoom-logic";

describe("stage-brand-zoom-logic (Apple-style window zoom-out desde la 's' central)", () => {
  it("mantiene la maqueta 2.5D intacta durante toda la pausa inicial antes de HEADING_EXIT_START", () => {
    const atStart = computeStageBrandZoomState(0, 85);
    const duringHold = computeStageBrandZoomState(
      HEADING_EXIT_START - 0.02,
      85,
    );

    for (const s of [atStart, duringHold]) {
      expect(s.stageHeadingOpacity).toBe(1);
      expect(s.stageHeadingY).toBe(0);
      expect(s.portalActive).toBe(false);
      expect(s.scale).toBeCloseTo(85, 4);
      expect(s.editorialHeadlineOpacity).toBe(0);
      expect(s.handoffToRealSection).toBe(false);
    }
  });

  it("selecciona exactamente la 's' central de 'Un oasis' usando el prefijo de alineación 'Un oa'", () => {
    const idx = resolvePivotCharIndex("Un oasis", "Un oa");
    expect(idx).toBe(5);
    expect("Un oasis"[idx]).toBe("s");

    // Fallback reutilizable cuando una solución futura no define alignPrefix
    const fallbackIdx = resolvePivotCharIndex("Energía");
    expect("Energía"[fallbackIdx].trim().length).toBeGreaterThan(0);
  });

  it("ejecuta zoom-out exponencial front-loaded rápido al inicio para mostrar letras desde el primer cuarto", () => {
    const start = computeStageBrandZoomState(ZOOM_OUT_START, 90);
    const early = computeStageBrandZoomState(
      ZOOM_OUT_START + (ZOOM_OUT_END - ZOOM_OUT_START) * 0.2,
      90,
    );
    const mid = computeStageBrandZoomState(
      (ZOOM_OUT_START + ZOOM_OUT_END) / 2,
      90,
    );
    const end = computeStageBrandZoomState(ZOOM_OUT_END, 90);

    expect(start.portalActive).toBe(true);
    expect(start.scale).toBeCloseTo(90, 3);
    // Front-loaded ease-out: ya en el 20 % del zoom-out bajó de 90x a < 12x para mostrar letras rápido
    expect(early.scale).toBeLessThan(12);
    expect(mid.scale).toBeGreaterThan(1);
    expect(mid.scale).toBeLessThan(early.scale);
    expect(end.scale).toBe(1);
  });

  it("hace crossfade de color hacia el titular real en Fase 2 y releva al DOM solo al llegar a <= 0.5px del final (cero salto de 42px)", () => {
    const beforeColor = computeStageBrandZoomState(COLOR_FADE_START, 80, 1200);
    const midColor = computeStageBrandZoomState(
      (COLOR_FADE_START + COLOR_FADE_END) / 2,
      80,
      900,
    );
    const afterColor = computeStageBrandZoomState(COLOR_FADE_END, 80, 650);
    // En riel de 5265px, p=0.992 todavía tiene ~42px pendientes: NO debe relevar antes de tiempo
    const still42PxAway = computeStageBrandZoomState(0.992, 80, 42);
    const atExactPixelHandoff = computeStageBrandZoomState(1, 80, 0.4);
    const atFallbackHandoff = computeStageBrandZoomState(HANDOFF_THRESHOLD, 80);

    expect(beforeColor.editorialHeadlineOpacity).toBe(0);
    expect(midColor.editorialHeadlineOpacity).toBeGreaterThan(0);
    expect(midColor.editorialHeadlineOpacity).toBeLessThan(1);
    expect(afterColor.editorialHeadlineOpacity).toBe(1);
    expect(afterColor.handoffToRealSection).toBe(false);
    expect(still42PxAway.handoffToRealSection).toBe(false);
    expect(atExactPixelHandoff.handoffToRealSection).toBe(true);
    expect(atExactPixelHandoff.portalActive).toBe(false);
    expect(atFallbackHandoff.handoffToRealSection).toBe(true);
  });

  it("calcula el punto focal euclidiano dentro del glifo pivote cubriendo exactamente el marco 2.5D", () => {
    const w = 50;
    const h = 50;
    const rgba = new Uint8ClampedArray(w * h * 4);

    // Bloque sólido 16x16 centrado en (25, 25) simulando la espina central de la "s"
    for (let y = 17; y <= 33; y++) {
      for (let x = 17; x <= 33; x++) {
        rgba[(y * w + x) * 4 + 3] = 255;
      }
    }

    const focal = findEuclideanFocalPointFromAlpha(rgba, w, h, {
      sampleScale: 1,
      originX: 400,
      originY: 300,
      targetCoverW: 1092,
      targetCoverH: 640,
    });

    expect(focal.fx).toBeGreaterThanOrEqual(423);
    expect(focal.fx).toBeLessThanOrEqual(427);
    expect(focal.fy).toBeGreaterThanOrEqual(323);
    expect(focal.fy).toBeLessThanOrEqual(327);
    expect(focal.r).toBeGreaterThanOrEqual(7);
    expect(focal.r * focal.startScale).toBeGreaterThan(
      0.5 * Math.hypot(1092, 640),
    );
  });
});
