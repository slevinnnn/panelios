import { describe, expect, it } from "vitest";
import {
  SPLIT_COVER_FOCUS_END_P,
  SPLIT_DOOR_ANGLE_DEG,
  SPLIT_DOOR_TRAVEL_PCT,
  SPLIT_DOORS_END_P,
  SPLIT_DOORS_START_P,
  SPLIT_NEXT_START_SCALE,
  SPLIT_SHADE_MAX_OPACITY,
  computeAestheticParallaxFrame,
  computeAestheticSplitFrame,
} from "@/lib/aesthetic-split-logic";

describe("aesthetic-split-logic", () => {
  it("mantiene las puertas cerradas durante la pausa inicial (0..0.18) mientras el texto de portada entra en foco cinematográfico", () => {
    const start = computeAestheticSplitFrame(0);
    const settledCover = computeAestheticSplitFrame(SPLIT_COVER_FOCUS_END_P);
    const beforeSplit = computeAestheticSplitFrame(SPLIT_DOORS_START_P);

    expect(start.coverFocusT).toBe(0);
    expect(start.coverBlurPx).toBeGreaterThan(4);
    expect(start.coverScale).toBeGreaterThan(1.05);
    expect(start.doorT).toBe(0);
    expect(start.leftTranslatePct).toBe(0);
    expect(start.rightTranslatePct).toBe(0);
    expect(start.leftRotateDeg).toBe(0);
    expect(start.rightRotateDeg).toBe(0);
    expect(start.shadeOpacity).toBe(0);
    expect(start.doorsVisible).toBe(true);
    expect(start.nextScale).toBeCloseTo(SPLIT_NEXT_START_SCALE, 4);
    expect(start.headlineLinesT).toEqual([0, 0]);
    expect(start.bodyRevealT).toBe(0);

    // En p = 0.15 el texto ya está 100 % nítido y las puertas siguen completamente cerradas hasta 0.18
    expect(settledCover.coverFocusT).toBe(1);
    expect(settledCover.coverBlurPx).toBe(0);
    expect(settledCover.coverScale).toBe(1);
    expect(settledCover.coverOpacity).toBe(1);
    expect(settledCover.doorT).toBe(0);

    expect(beforeSplit.doorT).toBe(0);
    expect(beforeSplit.leftTranslatePct).toBe(0);
  });

  it("abre ambas puertas en espejo exacto a mitad de apertura manteniendo el contenido escalando hacia adelante", () => {
    const midP = (SPLIT_DOORS_START_P + SPLIT_DOORS_END_P) * 0.5;
    const mid = computeAestheticSplitFrame(midP);

    expect(mid.doorT).toBeCloseTo(0.5, 4);
    expect(mid.leftTranslatePct).toBeCloseTo(-SPLIT_DOOR_TRAVEL_PCT * 0.5, 3);
    expect(mid.rightTranslatePct).toBeCloseTo(SPLIT_DOOR_TRAVEL_PCT * 0.5, 3);
    expect(mid.leftRotateDeg).toBeCloseTo(SPLIT_DOOR_ANGLE_DEG * 0.5, 3);
    expect(mid.rightRotateDeg).toBeCloseTo(-SPLIT_DOOR_ANGLE_DEG * 0.5, 3);
    expect(mid.shadeOpacity).toBeCloseTo(SPLIT_SHADE_MAX_OPACITY * 0.5, 3);
    expect(mid.nextScale).toBeGreaterThan(SPLIT_NEXT_START_SCALE);
    expect(mid.nextScale).toBeLessThan(1);
    expect(mid.headlineLinesT[0]).toBe(0);
  });

  it("despeja completamente las puertas (±72%, ±14deg) en p >= 0.79 y revela las líneas enmascaradas de forma escalonada", () => {
    const cleared = computeAestheticSplitFrame(0.81);
    const done = computeAestheticSplitFrame(1);

    expect(cleared.doorT).toBe(1);
    expect(cleared.doorsVisible).toBe(false);
    expect(cleared.nextScale).toBe(1);
    expect(cleared.headlineLinesT[0]).toBeGreaterThan(cleared.headlineLinesT[1]);

    expect(done.leftTranslatePct).toBe(-SPLIT_DOOR_TRAVEL_PCT);
    expect(done.rightTranslatePct).toBe(SPLIT_DOOR_TRAVEL_PCT);
    expect(done.leftRotateDeg).toBe(SPLIT_DOOR_ANGLE_DEG);
    expect(done.rightRotateDeg).toBe(-SPLIT_DOOR_ANGLE_DEG);
    expect(done.headlineLinesT).toEqual([1, 1]);
    expect(done.bodyRevealT).toBe(1);
  });

  it("separa las 2 fotos en profundidad opuesta (primary sube, secondary baja) con paneo interior acotado", () => {
    const start = computeAestheticParallaxFrame(0);
    const mid = computeAestheticParallaxFrame(0.5);
    const end = computeAestheticParallaxFrame(1);

    expect(mid.primaryOuterY).toBeCloseTo(0, 4);
    expect(mid.secondaryOuterY).toBeCloseTo(0, 4);
    expect(mid.primaryInnerY).toBeCloseTo(0, 4);
    expect(mid.secondaryInnerY).toBeCloseTo(0, 4);

    expect(end.primaryOuterY).toBeLessThan(start.primaryOuterY);
    expect(end.secondaryOuterY).toBeGreaterThan(start.secondaryOuterY);
    expect(Math.abs(end.primaryInnerY)).toBeLessThanOrEqual(65);
    expect(Math.abs(end.secondaryInnerY)).toBeLessThanOrEqual(45);
  });
});
