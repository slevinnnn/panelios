import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { findRetiredPaletteMatches } from "@/lib/palette-audit";
import * as seismicLogic from "@/lib/seismic-canvas-logic";
import {
  CYCLE_DURATION_S,
  DAWN_START,
  DAY_END,
  HOUSES,
  NIGHT_FULL,
  PHOTONS,
  QUAKE_END,
  QUAKE_START,
  REDUCED_MOTION_OASIS_TIME_S,
  REDUCED_MOTION_STATIC_TIME,
  STARS,
  STREETLIGHTS,
  TOTAL_DURATION,
  TREES,
  advanceCycleTime,
  advanceSimulationTime,
  computeEffectiveCanvasRunning,
  evaluateSeismicTimeline,
  getGridPower,
  getSeismicCanvasMetrics,
  hash,
  lerp,
  mixRGB,
  normalizeCycleTime,
} from "@/lib/seismic-canvas-logic";

describe("seismic-canvas-logic (Spec 005 T8: RF-12, RF-13, RF-14, RF-16, RF-17, RNF-3)", () => {
  describe("constantes exactas de la línea de tiempo y limpieza de helpers de controles", () => {
    it("expone las constantes exactas del ciclo de 20,5 s de la maqueta HTML original", () => {
      expect(TOTAL_DURATION).toBe(20.5);
      expect(CYCLE_DURATION_S).toBe(20.5);
      expect(DAY_END).toBe(5.4);
      expect(NIGHT_FULL).toBe(8.0);
      expect(QUAKE_START).toBe(8.8);
      expect(QUAKE_END).toBe(14.0);
      expect(DAWN_START).toBe(18.6);
      expect(REDUCED_MOTION_STATIC_TIME).toBe(15.0);
      expect(REDUCED_MOTION_OASIS_TIME_S).toBe(15.0);
    });

    it("no exporta helpers retirados de descripciones/controles internos (RF-14)", () => {
      const exportedKeys = Object.keys(seismicLogic);
      expect(exportedKeys).not.toContain("getSeismicCanvasStatus");
      expect(exportedKeys).not.toContain("resolveActiveControlButton");
      expect(exportedKeys).not.toContain("DAY_JUMP_TIME");
      expect(exportedKeys).not.toContain("QUAKE_JUMP_TIME");
      expect(exportedKeys).not.toContain("DAY_JUMP_TIME_S");
      expect(exportedKeys).not.toContain("NIGHT_QUAKE_JUMP_TIME_S");
    });
  });

  describe("utilidades matemáticas y cromáticas puras", () => {
    it("hash es determinista y devuelve valores en [0, 1)", () => {
      const a = hash(42);
      const b = hash(42);
      const c = hash(43);

      expect(a).toBe(b);
      expect(a).not.toBe(c);
      expect(a).toBeGreaterThanOrEqual(0);
      expect(a).toBeLessThan(1);
    });

    it("lerp interpola linealmente entre a y b", () => {
      expect(lerp(10, 20, 0)).toBe(10);
      expect(lerp(10, 20, 0.5)).toBe(15);
      expect(lerp(10, 20, 1)).toBe(20);
    });

    it("mixRGB interpola canales RGB acotando t a [0, 1]", () => {
      expect(mixRGB([0, 100, 200], [100, 200, 0], 0)).toBe("rgb(0,100,200)");
      expect(mixRGB([0, 100, 200], [100, 200, 0], 0.5)).toBe("rgb(50,150,100)");
      expect(mixRGB([0, 100, 200], [100, 200, 0], 1)).toBe("rgb(100,200,0)");
      expect(mixRGB([0, 100, 200], [100, 200, 0], -0.5)).toBe("rgb(0,100,200)");
      expect(mixRGB([0, 100, 200], [100, 200, 0], 1.5)).toBe("rgb(100,200,0)");
    });

    it("normalizeCycleTime, advanceSimulationTime y advanceCycleTime mantienen t en [0, 20.5) con dt acotado", () => {
      expect(normalizeCycleTime(0)).toBe(0);
      expect(normalizeCycleTime(20.5)).toBe(0);
      expect(normalizeCycleTime(-0.5)).toBeCloseTo(20.0, 5);
      expect(advanceSimulationTime(20.48, 0.04)).toBeCloseTo(0.02, 5);
      expect(advanceSimulationTime(1.0, 3.0)).toBeLessThanOrEqual(1.1);
      expect(advanceSimulationTime(5.0, -1)).toBe(5.0);
      expect(advanceCycleTime(1.0, 3000)).toBeLessThanOrEqual(1.1);
    });
  });

  describe("getSeismicCanvasMetrics / evaluateSeismicTimeline y modo reducido (RF-13, RF-17)", () => {
    it("calcula correctamente día pleno, anochecer, sismo con sacudida, oasis nocturno y amanecer", () => {
      const day = getSeismicCanvasMetrics(0.6);
      expect(day.night).toBe(0);
      expect(day.photonStrength).toBe(1);
      expect(day.quake).toBe(0);
      expect(day.shakeX).toBe(0);
      expect(day.shakeY).toBe(0);
      expect(day.backupActive).toBe(false);

      const dusk = getSeismicCanvasMetrics(7.5);
      expect(dusk.night).toBeGreaterThan(0.8);
      expect(dusk.night).toBeLessThan(1);
      expect(dusk.photonStrength).toBeLessThanOrEqual(0.2);
      expect(dusk.quake).toBe(0);

      const quakeMid = getSeismicCanvasMetrics(11.4);
      expect(quakeMid.night).toBe(1);
      expect(quakeMid.quake).toBeGreaterThan(0);
      expect(Math.abs(quakeMid.shakeX) + Math.abs(quakeMid.shakeY)).toBeGreaterThan(0);
      expect(quakeMid.backupActive).toBe(true);

      const oasis = evaluateSeismicTimeline(15.0);
      expect(oasis.night).toBe(1);
      expect(oasis.quake).toBe(0);
      expect(oasis.shakeX).toBe(0);
      expect(oasis.shakeY).toBe(0);
      expect(oasis.backupActive).toBe(true);

      const dawn = getSeismicCanvasMetrics(20.1);
      expect(dawn.night).toBeLessThan(0.5);
      expect(dawn.photonStrength).toBeGreaterThan(0.2);
      expect(dawn.quake).toBe(0);
      expect(dawn.backupActive).toBe(false);
    });

    it("anula la sacudida (quake = 0, shakeX = 0, shakeY = 0) cuando reducedMotion está activo", () => {
      const quakeReduced = getSeismicCanvasMetrics(11.4, { reducedMotion: true });
      expect(quakeReduced.quake).toBe(0);
      expect(quakeReduced.shakeX).toBe(0);
      expect(quakeReduced.shakeY).toBe(0);
      expect(quakeReduced.night).toBe(1);
      expect(quakeReduced.backupActive).toBe(true);

      const oasisReduced = evaluateSeismicTimeline(REDUCED_MOTION_STATIC_TIME, true);
      expect(oasisReduced.quake).toBe(0);
      expect(oasisReduced.shakeX).toBe(0);
      expect(oasisReduced.shakeY).toBe(0);
      expect(oasisReduced.backupActive).toBe(true);
    });
  });

  describe("getGridPower y ejecución efectiva sin pausa manual (RF-14, RF-16, RF-17)", () => {
    it("mantiene energía en 1 antes del sismo y tras el amanecer, y en 0 durante el apagón", () => {
      expect(getGridPower(2.0, 10.2, 3)).toBe(1);
      expect(getGridPower(15.5, 10.2, 3)).toBe(0);
      expect(getGridPower(19.5, 10.2, 3)).toBe(1);

      const duringFlicker = getGridPower(10.2, 10.2, 3);
      expect(duringFlicker).toBeGreaterThanOrEqual(0);
      expect(duringFlicker).toBeLessThanOrEqual(1);
    });

    it("computeEffectiveCanvasRunning exige estar en viewport, pestaña visible y sin reducedMotion", () => {
      expect(
        computeEffectiveCanvasRunning({
          inViewport: true,
          documentHidden: false,
          reducedMotion: false,
        }),
      ).toBe(true);

      expect(
        computeEffectiveCanvasRunning({
          inViewport: false,
          documentHidden: false,
          reducedMotion: false,
        }),
      ).toBe(false);

      expect(
        computeEffectiveCanvasRunning({
          inViewport: true,
          documentHidden: true,
          reducedMotion: false,
        }),
      ).toBe(false);

      expect(
        computeEffectiveCanvasRunning({
          inViewport: true,
          documentHidden: false,
          reducedMotion: true,
        }),
      ).toBe(false);
    });
  });

  describe("geometría pura del vecindario 3×3 y auditoría cromática (RF-12, RNF-3)", () => {
    it("contiene exactamente 68 estrellas, 9 casas (1 protagonista solar al centro), 6 luminarias, 10 árboles y 26 fotones", () => {
      expect(STARS).toHaveLength(68);
      expect(HOUSES).toHaveLength(9);
      const solarHouses = HOUSES.filter((h) => h.isSolar);
      expect(solarHouses).toHaveLength(1);
      expect(solarHouses[0]).toMatchObject({
        id: 4,
        x: -54,
        y: -46,
        dx: 110,
        dy: 82,
        dz: 42,
        isSolar: true,
        failAt: 999,
      });

      expect(STREETLIGHTS).toHaveLength(6);
      expect(TREES).toHaveLength(10);
      expect(PHOTONS).toHaveLength(26);
    });

    it("no introduce ninguno de los 21 colores retirados de palette-audit.ts en seismic-canvas-logic.ts", () => {
      const sourcePath = path.resolve(__dirname, "../seismic-canvas-logic.ts");
      const source = readFileSync(sourcePath, "utf8");
      expect(findRetiredPaletteMatches(source)).toEqual([]);
    });
  });
});
