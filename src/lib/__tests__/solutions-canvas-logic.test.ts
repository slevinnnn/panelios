import { describe, expect, it } from "vitest";
import {
  REDUCED_MOTION_TIME_BY_SOLUTION,
  SOLUTION_CYCLE_DURATION,
  SOLUTION_PHOTONS,
  SOLUTION_STARS,
  SOLUTION_TREES,
  advanceSolutionTime,
  computeSolutionCanvasRunning,
  getSolutionMetrics,
  normalizeSolutionTime,
  type SolutionKey,
} from "@/lib/solutions-canvas-logic";

describe("solutions-canvas-logic — simulación determinista 2.5D para On-Grid, Off-Grid e Híbrido", () => {
  it("normaliza y avanza el reloj del ciclo continuo acotando dt <= 0.05 s", () => {
    expect(normalizeSolutionTime(0)).toBe(0);
    expect(normalizeSolutionTime(SOLUTION_CYCLE_DURATION)).toBe(0);
    expect(normalizeSolutionTime(-1)).toBeCloseTo(SOLUTION_CYCLE_DURATION - 1, 5);
    expect(normalizeSolutionTime(Number.NaN)).toBe(0);

    expect(advanceSolutionTime(2.0, 0.016)).toBeCloseTo(2.016, 5);
    expect(advanceSolutionTime(2.0, 1.5)).toBeCloseTo(2.05, 5);
    expect(advanceSolutionTime(SOLUTION_CYCLE_DURATION - 0.01, 0.03)).toBeCloseTo(0.02, 5);
  });

  it("decide ejecución efectiva pausando fuera de viewport, en pestaña oculta o con reduced-motion", () => {
    expect(
      computeSolutionCanvasRunning({
        inViewport: true,
        documentHidden: false,
        reducedMotion: false,
      }),
    ).toBe(true);
    expect(
      computeSolutionCanvasRunning({
        inViewport: false,
        documentHidden: false,
        reducedMotion: false,
      }),
    ).toBe(false);
    expect(
      computeSolutionCanvasRunning({
        inViewport: true,
        documentHidden: true,
        reducedMotion: false,
      }),
    ).toBe(false);
    expect(
      computeSolutionCanvasRunning({
        inViewport: true,
        documentHidden: false,
        reducedMotion: true,
      }),
    ).toBe(false);
  });

  it("expone estrellas, fotones dorados Bézier y árboles deterministas no vacíos", () => {
    expect(SOLUTION_STARS.length).toBeGreaterThanOrEqual(45);
    expect(SOLUTION_PHOTONS.length).toBeGreaterThanOrEqual(18);
    expect(SOLUTION_TREES.length).toBeGreaterThanOrEqual(4);
    for (const st of SOLUTION_STARS) {
      expect(st.nx).toBeGreaterThanOrEqual(0);
      expect(st.nx).toBeLessThanOrEqual(1);
      expect(st.ny).toBeGreaterThanOrEqual(0);
      expect(st.ny).toBeLessThanOrEqual(0.5);
    }
  });

  it("On-Grid: sin batería, con poste de red, inyecta excedente de día y consume de red de noche", () => {
    const day = getSolutionMetrics("on-grid", 4.5);
    expect(day.hasBattery).toBe(false);
    expect(day.hasGrid).toBe(true);
    expect(day.nf).toBe(0);
    expect(day.sunVisibility).toBeGreaterThan(0.9);
    expect(day.moonVisibility).toBe(0);
    expect(day.photonStrength).toBeGreaterThan(0.8);
    expect(day.flowPanelsToInverter).toBeGreaterThan(0.8);
    expect(day.flowInverterToHouse).toBeGreaterThan(0.8);
    expect(day.flowInverterToGrid).toBeGreaterThan(0.8);
    expect(day.flowGridToInverter).toBe(0);
    expect(day.flowInverterToBattery).toBe(0);
    expect(day.flowBatteryToInverter).toBe(0);
    expect(day.gridFaultActive).toBe(false);
    expect(day.blackout).toBe(0);
    expect(day.gridCreditPhase).toBe("earning");
    expect(day.gridCreditLevel).toBeGreaterThan(0.1);
    expect(day.gridCreditLevel).toBeLessThan(1);

    const duskStored = getSolutionMetrics("on-grid", 9.1);
    expect(duskStored.gridCreditPhase).toBe("stored");
    expect(duskStored.gridCreditLevel).toBe(1);

    const night = getSolutionMetrics("on-grid", 13.0);
    expect(night.nf).toBe(1);
    expect(night.moonVisibility).toBeGreaterThan(0.9);
    expect(night.sunVisibility).toBe(0);
    expect(night.photonStrength).toBe(0);
    expect(night.flowInverterToGrid).toBe(0);
    expect(night.flowGridToInverter).toBeGreaterThan(0.8);
    expect(night.flowInverterToHouse).toBeGreaterThan(0.8);
    expect(night.housePowerSource).toBe("grid");
    expect(night.gridOnline).toBe(true);
    expect(night.blackout).toBe(0);
    expect(night.gridCreditPhase).toBe("spending");
    expect(night.gridCreditLevel).toBeGreaterThan(0.1);
    expect(night.gridCreditLevel).toBeLessThan(0.9);

    const nightLate = getSolutionMetrics("on-grid", 16.5);
    expect(nightLate.gridCreditLevel).toBeLessThan(night.gridCreditLevel);
  });

  it("Off-Grid: sin poste de red, carga batería 1→3 de día y descarga 3→1 de noche alimentando la casa", () => {
    const startCharge = getSolutionMetrics("off-grid", 2.0);
    const fullCharge = getSolutionMetrics("off-grid", 4.6);
    expect(startCharge.hasBattery).toBe(true);
    expect(startCharge.hasGrid).toBe(false);
    expect(startCharge.flowInverterToBattery).toBeGreaterThan(0.7);
    expect(startCharge.flowInverterToGrid).toBe(0);
    expect(startCharge.flowGridToInverter).toBe(0);
    expect(startCharge.gridCreditPhase).toBe("none");
    expect(startCharge.gridCreditLevel).toBe(0);
    expect(fullCharge.batteryPct).toBe(100);
    expect(fullCharge.batteryBars).toBe(3);
    expect(fullCharge.batteryFullPulse).toBeGreaterThan(0);

    const nightEarly = getSolutionMetrics("off-grid", 10.6);
    const nightLate = getSolutionMetrics("off-grid", 16.4);
    expect(nightEarly.nf).toBe(1);
    expect(nightEarly.flowBatteryToInverter).toBeGreaterThan(0.8);
    expect(nightEarly.flowInverterToHouse).toBeGreaterThan(0.8);
    expect(nightEarly.flowGridToInverter).toBe(0);
    expect(nightEarly.housePowerSource).toBe("battery");
    expect(nightLate.batteryPct).toBeLessThan(nightEarly.batteryPct);
    expect(nightLate.batteryBars).toBe(1);
  });

  it("Híbrido: carga batería primero, desvía excedente a red, usa red de noche, falla el poste con chispas y pasa a respaldo de batería", () => {
    const charging = getSolutionMetrics("hibrido", 2.6);
    expect(charging.hasBattery).toBe(true);
    expect(charging.hasGrid).toBe(true);
    expect(charging.flowInverterToBattery).toBeGreaterThan(0.7);
    expect(charging.flowInverterToGrid).toBe(0);
    expect(charging.gridCreditPhase).toBe("battery-first");
    expect(charging.gridCreditLevel).toBe(0);

    const diverting = getSolutionMetrics("hibrido", 5.8);
    expect(diverting.batteryPct).toBe(100);
    expect(diverting.batteryBars).toBe(3);
    expect(diverting.flowInverterToBattery).toBe(0);
    expect(diverting.flowInverterToGrid).toBeGreaterThan(0.8);
    expect(diverting.gridCreditPhase).toBe("earning");
    expect(diverting.gridCreditLevel).toBeGreaterThan(0.1);

    const nightGrid = getSolutionMetrics("hibrido", 11.2);
    expect(nightGrid.nf).toBe(1);
    expect(nightGrid.flowGridToInverter).toBeGreaterThan(0.8);
    expect(nightGrid.flowBatteryToInverter).toBe(0);
    expect(nightGrid.housePowerSource).toBe("grid");
    expect(nightGrid.gridOnline).toBe(true);
    expect(nightGrid.gridFaultActive).toBe(false);
    expect(nightGrid.gridCreditPhase).toBe("spending");
    expect(nightGrid.gridCreditLevel).toBeGreaterThan(0.5);
    expect(nightGrid.gridCreditLevel).toBeLessThan(1);

    const fault = getSolutionMetrics("hibrido", 12.7);
    expect(fault.gridFaultActive).toBe(true);
    expect(fault.sparksActive).toBe(true);
    expect(fault.gridCreditPhase).toBe("paused");

    const backup = getSolutionMetrics("hibrido", 15.0);
    expect(backup.gridOnline).toBe(false);
    expect(backup.blackout).toBeGreaterThan(0.9);
    expect(backup.backupActive).toBe(true);
    expect(backup.gridCreditPhase).toBe("paused");
    expect(backup.gridCreditLevel).toBeCloseTo(0.52, 2);
    expect(backup.flowGridToInverter).toBe(0);
    expect(backup.flowBatteryToInverter).toBeGreaterThan(0.8);
    expect(backup.flowInverterToHouse).toBeGreaterThan(0.8);
    expect(backup.housePowerSource).toBe("battery");
    expect(backup.batteryPct).toBeLessThan(100);
    expect(backup.houseLit).toBeGreaterThan(0.9);
  });

  it("transiciones suaves de atardecer y amanecer + fotograma representativo bajo reducedMotion", () => {
    const dusk = getSolutionMetrics("on-grid", 8.6);
    expect(dusk.nf).toBeGreaterThan(0.1);
    expect(dusk.nf).toBeLessThan(0.9);
    expect(dusk.duskGlow).toBeGreaterThan(0.3);

    const dawn = getSolutionMetrics("on-grid", 18.2);
    expect(dawn.nf).toBeGreaterThan(0.1);
    expect(dawn.nf).toBeLessThan(0.9);

    (["on-grid", "off-grid", "hibrido"] as SolutionKey[]).forEach((sol) => {
      const reduced = getSolutionMetrics(sol, 0, { reducedMotion: true });
      expect(reduced.t).toBe(REDUCED_MOTION_TIME_BY_SOLUTION[sol]);
    });
  });
});
