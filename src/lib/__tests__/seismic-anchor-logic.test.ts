import { describe, expect, it } from "vitest";
import {
  CONTENT_REVEAL_START_P,
  SCREWS_LOCKED_P,
  SEISMIC_SCREWS,
  computeCharSpringOffsetY,
  computeSeismicAnchorFrame,
} from "@/lib/seismic-anchor-logic";

describe("seismic-anchor-logic (sismo irregular + 4 pernos hexagonales + ripple + retiro de sismógrafo)", () => {
  it("inicia con pantalla blanca limpia (subtítulo y maqueta ocultos, sismógrafo visible y sin temblor)", () => {
    const initial = computeSeismicAnchorFrame(0);
    expect(initial.tremorEnvelope).toBe(0);
    expect(initial.dividerOpacity).toBe(1);
    expect(initial.subtitleOpacity).toBe(0);
    expect(initial.stageOpacity).toBe(0);
    expect(initial.headerLiftT).toBe(0);
    expect(initial.screws).toHaveLength(4);
    for (const screw of initial.screws) {
      expect(screw.progress).toBe(0);
      expect(screw.threadOpacity).toBe(0);
      expect(screw.ledOpacity).toBe(0);
      expect(screw.rippleOpacity).toBe(0);
    }
  });

  it("arranca el temblor junto con la irregularidad del sismógrafo y deja caer los 4 pernos escalonados con hilos punteados y giro de rosca", () => {
    const earlyQuake = computeSeismicAnchorFrame(0.12);
    expect(earlyQuake.dividerPathLength).toBeGreaterThan(0.14);
    expect(earlyQuake.tremorEnvelope).toBeGreaterThan(0.75);
    const dy = computeCharSpringOffsetY(2, 11, 0.35, earlyQuake);
    expect(Math.abs(dy)).toBeGreaterThan(0.5);

    const midDrop = computeSeismicAnchorFrame(0.39);
    const progresses = midDrop.screws.map((s) => s.progress);
    expect(
      new Set(progresses.map((v) => v.toFixed(2))).size,
    ).toBeGreaterThanOrEqual(3);
    expect(midDrop.screws.some((s) => s.threadOpacity > 0.1)).toBe(true);
    expect(midDrop.screws.some((s) => s.threadSpinY > 0)).toBe(true);
    expect(SEISMIC_SCREWS.map((s) => s.dropStartP)).not.toEqual(
      [...SEISMIC_SCREWS.map((s) => s.dropStartP)].sort((a, b) => a - b),
    );
  });

  it("enciende el micro-LED cian y dispara pulso ripple al hacer tope cada perno, frenando el temblor a 0px tras el 4º perno", () => {
    // Justo después de aterrizar el 1er perno (dropEndP = 0.41) debe existir ripple activo y LED encendido
    const firstBoltImpact = computeSeismicAnchorFrame(0.435);
    const firstBolt = firstBoltImpact.screws[1];
    expect(firstBolt.ledOpacity).toBeGreaterThan(0.7);
    expect(firstBolt.rippleOpacity).toBeGreaterThan(0.2);
    expect(firstBolt.rippleScale).toBeGreaterThan(0.5);

    // Al aterrizar el 4º perno: temblor en 0px exacto, hilos punteados en 0 y LEDs en 1
    const locked = computeSeismicAnchorFrame(SCREWS_LOCKED_P + 0.04);
    expect(locked.tremorEnvelope).toBe(0);
    for (let i = 0; i < 11; i += 1) {
      expect(computeCharSpringOffsetY(i, 11, 1.2, locked)).toBe(0);
    }
    for (const screw of locked.screws) {
      expect(screw.progress).toBe(1);
      expect(screw.offsetY).toBe(0);
      expect(screw.threadOpacity).toBe(0);
      expect(screw.ledOpacity).toBe(1);
      expect(screw.seatedT).toBeGreaterThan(0.9);
    }
  });

  it("hace desaparecer la línea del sismógrafo al elevar el titular y revela subtítulo y maqueta 2.5D", () => {
    const beforeReveal = computeSeismicAnchorFrame(CONTENT_REVEAL_START_P - 0.04);
    const settled = computeSeismicAnchorFrame(0.96);

    expect(beforeReveal.dividerOpacity).toBe(1);
    expect(beforeReveal.subtitleOpacity).toBe(0);
    expect(beforeReveal.stageOpacity).toBe(0);

    expect(settled.dividerOpacity).toBe(0);
    expect(settled.headerLiftT).toBe(1);
    expect(settled.subtitleOpacity).toBe(1);
    expect(settled.stageOpacity).toBe(1);
    expect(settled.stageScale).toBe(1);
    expect(settled.railLockT).toBe(1);
  });
});
