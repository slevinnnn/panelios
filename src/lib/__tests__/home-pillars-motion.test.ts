import { describe, expect, it } from "vitest";
import {
  PILLAR_CARD_BASE_HEIGHT_PX,
  PILLAR_CARD_MIN_HEIGHT_PX,
  PILLAR_PARALLAX_RANGE_PX,
  PILLAR_WAVE_MAX_INSET_PX,
  computeCursorProximityCardTargets,
  computePillarParallaxOffsetY,
  computePillarsViewportProgress,
} from "@/lib/home-pillars-motion";

describe("home-pillars-motion", () => {
  const CENTERS_X = [275, 575, 875, 1175] as const; // paso = 300px

  it("normaliza correctamente el progreso de viewport en los bordes y el centro", () => {
    expect(computePillarsViewportProgress(900, 560, 900)).toBe(0);
    expect(computePillarsViewportProgress(170, 560, 900)).toBeCloseTo(0.5, 4);
    expect(computePillarsViewportProgress(-560, 560, 900)).toBe(1);
    expect(computePillarsViewportProgress(1400, 560, 900)).toBe(0);
    expect(computePillarsViewportProgress(-900, 560, 900)).toBe(1);
  });

  it("desplaza el parallax vertical de -72px a +72px sin superar el margen seguro", () => {
    expect(computePillarParallaxOffsetY(0)).toBeCloseTo(
      -PILLAR_PARALLAX_RANGE_PX,
      4,
    );
    expect(computePillarParallaxOffsetY(0.5)).toBeCloseTo(0, 4);
    expect(computePillarParallaxOffsetY(1)).toBeCloseTo(
      PILLAR_PARALLAX_RANGE_PX,
      4,
    );
  });

  it("al alinear el cursor en X con una tarjeta, esa alcanza 560px, sus vecinas equidistantes a 1 tarjeta 500px y a >=2 tarjetas quedan en 440px", () => {
    const targets = computeCursorProximityCardTargets(575, CENTERS_X);

    expect(targets).toHaveLength(4);
    // Tarjeta 2 (centro exacto del cursor): máxima altura 560px
    expect(targets[1].visibleHeightPx).toBeCloseTo(
      PILLAR_CARD_BASE_HEIGHT_PX,
      2,
    );
    expect(targets[1].insetY).toBeCloseTo(0, 4);

    // Tarjetas 1 y 3 (equidistantes a 1 tarjeta de distancia): exactamente iguales en 500px
    expect(targets[0].visibleHeightPx).toBeCloseTo(500, 2);
    expect(targets[2].visibleHeightPx).toBeCloseTo(500, 2);
    expect(targets[0].visibleHeightPx).toBeCloseTo(
      targets[2].visibleHeightPx,
      4,
    );

    // Tarjeta 4 (a 2 tarjetas de distancia): sin crecimiento adicional (440px base)
    expect(targets[3].visibleHeightPx).toBeCloseTo(
      PILLAR_CARD_MIN_HEIGHT_PX,
      2,
    );
    expect(targets[3].insetY).toBeCloseTo(PILLAR_WAVE_MAX_INSET_PX, 4);
  });

  it("cuando el cursor está justo entre 2 tarjetas, ambas tienen exactamente la misma altura y las adyacentes caen simétricamente", () => {
    // Punto medio exacto entre tarjeta 2 (575) y tarjeta 3 (875) -> X = 725
    const targets = computeCursorProximityCardTargets(725, CENTERS_X);

    expect(targets[1].visibleHeightPx).toBeCloseTo(
      targets[2].visibleHeightPx,
      4,
    );
    expect(targets[1].visibleHeightPx).toBeGreaterThan(530);
    expect(targets[1].visibleHeightPx).toBeLessThan(PILLAR_CARD_BASE_HEIGHT_PX);

    // Tarjetas 1 y 4 son equidistantes al punto medio (1.5 pasos cada una)
    expect(targets[0].visibleHeightPx).toBeCloseTo(
      targets[3].visibleHeightPx,
      4,
    );
    expect(targets[0].visibleHeightPx).toBeLessThan(targets[1].visibleHeightPx);
  });

  it("antes del primer movimiento del puntero (cursorX = null), todas descansan parejas en la altura base", () => {
    const targets = computeCursorProximityCardTargets(null, CENTERS_X);
    for (const target of targets) {
      expect(target.visibleHeightPx).toBeCloseTo(PILLAR_CARD_MIN_HEIGHT_PX, 2);
      expect(target.insetY).toBeCloseTo(PILLAR_WAVE_MAX_INSET_PX, 4);
    }
  });
});
