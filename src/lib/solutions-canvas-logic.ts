/**
 * Lógica pura y línea temporal determinista de las 3 maquetas isométricas 2.5D
 * de /soluciones (On-Grid, Off-Grid, Híbrido) en el lenguaje visual de la
 * maqueta de resiliencia sísmica de Inicio.
 */

import {
  hash,
  lerp,
  mixRGB,
  type EffectiveCanvasRunningFlags,
  type IsometricTreeSpec,
  type RGBTuple,
  type SkyStarSpec,
  type SolarPhotonSpec,
} from "@/lib/seismic-canvas-logic";

export { hash, lerp, mixRGB };
export type { EffectiveCanvasRunningFlags, IsometricTreeSpec, RGBTuple, SkyStarSpec, SolarPhotonSpec };

export type SolutionKey = "on-grid" | "off-grid" | "hibrido";
export type HousePowerSource = "solar" | "grid" | "battery";
export type NetBillingCreditPhase =
  | "none"
  | "idle"
  | "battery-first"
  | "earning"
  | "stored"
  | "spending"
  | "paused";

// Timeline (seconds) — smooth continuous 19.2 s day-dusk-night-dawn cycle
export const SOLUTION_CYCLE_DURATION = 19.2;
export const SOL_DAY_END = 7.4;
export const SOL_NIGHT_START = 10.0;
export const SOL_DAWN_START = 17.2;

// Híbrido night grid fault & blackout windows (NO camera shake)
export const HIBRIDO_FAULT_START = 12.2;
export const HIBRIDO_BLACKOUT_START = 13.3;

// Representative static frames under prefers-reduced-motion: reduce
export const REDUCED_MOTION_TIME_BY_SOLUTION: Readonly<Record<SolutionKey, number>> = {
  "on-grid": 4.4,
  "off-grid": 12.8,
  hibrido: 15.0,
};

// Isometric projection matching SeismicCanvasStage
export const SOL_ISO_X = 0.866;
export const SOL_ISO_Y = 0.47;

export interface SolutionCanvasMetrics {
  readonly solution: SolutionKey;
  readonly t: number;
  readonly hasBattery: boolean;
  readonly hasGrid: boolean;
  /** 0 = día pleno, 1 = noche plena */
  readonly nf: number;
  /** Resplandor cálido de atardecer / amanecer [0..1] */
  readonly duskGlow: number;
  /** Visibilidad y posición normalizada del Sol [0..1] */
  readonly sunVisibility: number;
  readonly sunArcProgress: number;
  /** Visibilidad y posición normalizada de la Luna [0..1] */
  readonly moonVisibility: number;
  readonly moonArcProgress: number;
  /** Intensidad de fotones solares dorados sobre los paneles [0..1] */
  readonly photonStrength: number;
  /** Flujos energéticos direccionales [0..1] */
  readonly flowPanelsToInverter: number;
  readonly flowInverterToHouse: number;
  readonly flowInverterToBattery: number;
  readonly flowBatteryToInverter: number;
  readonly flowInverterToGrid: number;
  readonly flowGridToInverter: number;
  /** Estado de batería (28..100%) y barras LED (1 | 2 | 3) */
  readonly batteryPct: number;
  readonly batteryBars: 1 | 2 | 3;
  /** Pulso luminoso al completar 100% de carga [0..1] */
  readonly batteryFullPulse: number;
  /** Onda expansiva de activación de respaldo en corte Híbrido [0..1] */
  readonly backupRingProgress: number;
  /** Red eléctrica y falla/corte en Híbrido */
  readonly gridOnline: boolean;
  readonly gridPower: number;
  readonly gridFaultActive: boolean;
  readonly gridFaultProgress: number;
  readonly sparksActive: boolean;
  readonly blackout: number;
  readonly backupActive: boolean;
  /** Iluminación interior cálida de ventanas de la casa [0..1] */
  readonly houseLit: number;
  readonly housePowerSource: HousePowerSource;
  /** Saldo y estado del crédito Net Billing acumulado en la red (On-Grid e Híbrido) */
  readonly gridCreditLevel: number;
  readonly gridCreditPhase: NetBillingCreditPhase;
  readonly gridCreditPulse: number;
}

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const k = clamp01((x - edge0) / (edge1 - edge0));
  return k * k * (3 - 2 * k);
}

export function normalizeSolutionTime(t: number): number {
  if (!Number.isFinite(t)) return 0;
  const mod = t % SOLUTION_CYCLE_DURATION;
  return mod < 0 ? mod + SOLUTION_CYCLE_DURATION : mod;
}

export function advanceSolutionTime(currentT: number, dtSeconds: number): number {
  const clampedDt = Math.max(0, Math.min(0.05, Number.isFinite(dtSeconds) ? dtSeconds : 0));
  return normalizeSolutionTime(currentT + clampedDt);
}

export function computeSolutionCanvasRunning(flags: EffectiveCanvasRunningFlags): boolean {
  return flags.inViewport && !flags.documentHidden && !flags.reducedMotion;
}

function toBatteryBars(pct: number): 1 | 2 | 3 {
  if (pct >= 84) return 3;
  if (pct >= 52) return 2;
  return 1;
}

export function getSolutionMetrics(
  solution: SolutionKey,
  rawT: number,
  options?: { readonly reducedMotion?: boolean },
): SolutionCanvasMetrics {
  const t = options?.reducedMotion
    ? REDUCED_MOTION_TIME_BY_SOLUTION[solution]
    : normalizeSolutionTime(rawT);

  const hasBattery = solution === "off-grid" || solution === "hibrido";
  const hasGrid = solution === "on-grid" || solution === "hibrido";

  // Day <-> Dusk <-> Night <-> Dawn sky factor
  let nf = 0;
  if (t >= SOL_DAY_END && t < SOL_NIGHT_START) {
    nf = smoothstep(SOL_DAY_END, SOL_NIGHT_START, t);
  } else if (t >= SOL_NIGHT_START && t < SOL_DAWN_START) {
    nf = 1;
  } else if (t >= SOL_DAWN_START) {
    nf = 1 - smoothstep(SOL_DAWN_START, SOLUTION_CYCLE_DURATION, t);
  }

  // Warm orange/rose dusk & soft dawn atmospheric glow
  const duskGlow = Math.sin(nf * Math.PI);

  // Sun visibility & smooth celestial arc (high left during day, sets in dusk, rises in dawn)
  let sunVisibility = 0;
  let sunArcProgress = 0.5;
  if (t < SOL_DAY_END) {
    sunVisibility = 1;
    sunArcProgress = lerp(0.18, 0.72, t / SOL_DAY_END);
  } else if (t < SOL_DAY_END + 1.8) {
    const k = (t - SOL_DAY_END) / 1.8;
    sunVisibility = 1 - smoothstep(0, 1, k);
    sunArcProgress = lerp(0.72, 1.0, k);
  } else if (t >= SOL_DAWN_START + 0.4) {
    const k = (t - (SOL_DAWN_START + 0.4)) / (SOLUTION_CYCLE_DURATION - (SOL_DAWN_START + 0.4));
    sunVisibility = smoothstep(0, 1, k);
    sunArcProgress = lerp(0.0, 0.18, k);
  }

  // Moon visibility & smooth celestial arc (rises in dusk, arches across night, sets in dawn)
  let moonVisibility = 0;
  let moonArcProgress = 0.5;
  if (t >= SOL_DAY_END + 0.9 && t < SOL_NIGHT_START) {
    const k = (t - (SOL_DAY_END + 0.9)) / (SOL_NIGHT_START - (SOL_DAY_END + 0.9));
    moonVisibility = smoothstep(0, 1, k);
    moonArcProgress = lerp(0.0, 0.25, k);
  } else if (t >= SOL_NIGHT_START && t < SOL_DAWN_START) {
    moonVisibility = 1;
    moonArcProgress = lerp(0.25, 0.80, (t - SOL_NIGHT_START) / (SOL_DAWN_START - SOL_NIGHT_START));
  } else if (t >= SOL_DAWN_START && t < SOL_DAWN_START + 1.4) {
    const k = (t - SOL_DAWN_START) / 1.4;
    moonVisibility = 1 - smoothstep(0, 1, k);
    moonArcProgress = lerp(0.80, 1.0, k);
  }

  // Solar photons falling onto roof panels
  let photonStrength = 0;
  if (t < SOL_DAY_END) {
    photonStrength = t < 0.45 ? smoothstep(0, 0.45, t) : 1;
  } else if (t < SOL_DAY_END + 1.3) {
    photonStrength = 1 - smoothstep(SOL_DAY_END, SOL_DAY_END + 1.3, t);
  }

  // Day solar conversion flows
  const flowPanelsToInverter = photonStrength > 0.04
    ? clamp01(smoothstep(0.25, 0.95, t) * photonStrength)
    : 0;

  // Battery state & charge/discharge flows
  let batteryPct = 0;
  let flowInverterToBattery = 0;
  let flowBatteryToInverter = 0;
  let batteryFullPulse = 0;
  let backupRingProgress = 0;

  // Grid state & flows
  let flowInverterToGrid = 0;
  let flowGridToInverter = 0;
  let gridOnline = hasGrid;
  let gridPower = hasGrid ? 1 : 0;
  let gridFaultActive = false;
  let gridFaultProgress = 0;
  let sparksActive = false;
  let blackout = 0;
  let backupActive = false;

  // Grid credit (Net Billing) accumulation & nighttime consumption
  let gridCreditLevel = 0;
  let gridCreditPhase: NetBillingCreditPhase = hasGrid ? "idle" : "none";
  let gridCreditPulse = 0;

  if (solution === "on-grid") {
    // Day: panels -> inverter -> house + surplus to grid
    if (t >= 1.6 && t < SOL_DAY_END + 1.2) {
      const rampIn = smoothstep(1.6, 2.2, t);
      const rampOut = t > SOL_DAY_END ? 1 - smoothstep(SOL_DAY_END, SOL_DAY_END + 1.2, t) : 1;
      flowInverterToGrid = rampIn * rampOut;
    }
    // Night: grid -> inverter -> house
    if (t >= SOL_NIGHT_START - 0.3 && t < SOL_DAWN_START + 0.5) {
      const rampIn = smoothstep(SOL_NIGHT_START - 0.3, SOL_NIGHT_START + 0.3, t);
      const rampOut = t > SOL_DAWN_START - 0.3 ? 1 - smoothstep(SOL_DAWN_START - 0.3, SOL_DAWN_START + 0.5, t) : 1;
      flowGridToInverter = rampIn * rampOut;
    }

    // Net Billing credit cycle for On-Grid:
    // 1.6 -> 8.6s: earns credit 0 -> 1 while injecting surplus
    // 8.6 -> 9.7s: stored at 100% during dusk
    // 9.7 -> 17.7s: spends credit 1 -> 0 while powering the house at night
    if (t >= 1.6 && t < SOL_DAY_END + 1.2) {
      gridCreditLevel = smoothstep(1.6, SOL_DAY_END + 0.8, t);
      gridCreditPhase = "earning";
      if (t >= SOL_DAY_END + 0.4) {
        gridCreditPulse = Math.sin(((t - (SOL_DAY_END + 0.4)) / 0.8) * Math.PI);
      }
    } else if (t >= SOL_DAY_END + 1.2 && t < SOL_NIGHT_START - 0.3) {
      gridCreditLevel = 1;
      gridCreditPhase = "stored";
    } else if (t >= SOL_NIGHT_START - 0.3 && t < SOL_DAWN_START + 0.5) {
      gridCreditLevel = 1 - smoothstep(SOL_NIGHT_START - 0.3, SOL_DAWN_START + 0.3, t);
      gridCreditPhase = "spending";
    } else {
      gridCreditLevel = 0;
      gridCreditPhase = "idle";
    }
  } else if (solution === "off-grid") {
    // Battery charge 28% -> 100% during day (1.6 -> 4.5s), full until night, discharge 100% -> 32% at night (10.0 -> 17.2s)
    if (t < 1.6) {
      batteryPct = 28;
    } else if (t < 4.5) {
      const k = (t - 1.6) / (4.5 - 1.6);
      batteryPct = lerp(28, 100, k);
      flowInverterToBattery = smoothstep(1.6, 2.0, t) * (1 - smoothstep(4.2, 4.7, t));
    } else if (t < SOL_NIGHT_START) {
      batteryPct = 100;
      if (t >= 4.4 && t < 5.8) {
        batteryFullPulse = Math.sin(((t - 4.4) / 1.4) * Math.PI);
      }
      // gentle trickle taper
      if (t < 5.0) {
        flowInverterToBattery = 1 - smoothstep(4.4, 5.0, t);
      }
    } else if (t < SOL_DAWN_START) {
      const k = (t - SOL_NIGHT_START) / (SOL_DAWN_START - SOL_NIGHT_START);
      batteryPct = lerp(100, 32, k);
      const rampIn = smoothstep(SOL_NIGHT_START - 0.2, SOL_NIGHT_START + 0.3, t);
      const rampOut = t > SOL_DAWN_START - 0.4 ? 1 - smoothstep(SOL_DAWN_START - 0.4, SOL_DAWN_START, t) : 1;
      flowBatteryToInverter = rampIn * rampOut;
    } else {
      const k = (t - SOL_DAWN_START) / (SOLUTION_CYCLE_DURATION - SOL_DAWN_START);
      batteryPct = lerp(32, 28, k);
    }
  } else {
    // Híbrido:
    // 1.6 -> 4.3s: Priority battery charge 28% -> 100%
    // 4.3 -> 8.4s: Battery 100% full pulse + surplus diverted to grid (earning Net Billing credit)
    // 10.0 -> 12.2s: Night drawing from grid (spending credit 1 -> 0.52, battery waiting at 100%)
    // 12.2 -> 13.3s: Grid instability & transformer sparks (credit pauses at 0.52)
    // 13.3 -> 17.2s: Grid blackout -> instant battery emerald backup (credit safely paused at 0.52)
    if (t < 1.6) {
      batteryPct = 28;
      gridCreditLevel = 0;
      gridCreditPhase = "idle";
    } else if (t < 4.3) {
      const k = (t - 1.6) / (4.3 - 1.6);
      batteryPct = lerp(28, 100, k);
      flowInverterToBattery = smoothstep(1.6, 2.0, t) * (1 - smoothstep(4.0, 4.35, t));
      gridCreditLevel = 0;
      gridCreditPhase = "battery-first";
    } else if (t < HIBRIDO_BLACKOUT_START) {
      batteryPct = 100;
      if (t >= 4.25 && t < 5.55) {
        batteryFullPulse = Math.sin(((t - 4.25) / 1.3) * Math.PI);
      }
      // Surplus diverted to grid after battery hits 100%
      if (t >= 4.35 && t < SOL_DAY_END + 1.1) {
        const rampIn = smoothstep(4.35, 4.95, t);
        const rampOut = t > SOL_DAY_END ? 1 - smoothstep(SOL_DAY_END, SOL_DAY_END + 1.1, t) : 1;
        flowInverterToGrid = rampIn * rampOut;
        gridCreditLevel = smoothstep(4.35, SOL_DAY_END + 0.8, t);
        gridCreditPhase = "earning";
        if (t >= SOL_DAY_END + 0.4) {
          gridCreditPulse = Math.sin(((t - (SOL_DAY_END + 0.4)) / 0.7) * Math.PI);
        }
      } else if (t >= SOL_DAY_END + 1.1 && t < SOL_NIGHT_START - 0.3) {
        gridCreditLevel = 1;
        gridCreditPhase = "stored";
      } else if (t >= 4.3 && t < 4.35) {
        gridCreditLevel = 0;
        gridCreditPhase = "battery-first";
      }
      // Night Phase A: drawing from grid cleanly (10.0 -> 12.2s)
      if (t >= SOL_NIGHT_START - 0.3 && t < HIBRIDO_FAULT_START) {
        flowGridToInverter = smoothstep(SOL_NIGHT_START - 0.3, SOL_NIGHT_START + 0.3, t);
        gridCreditLevel = lerp(1, 0.52, smoothstep(SOL_NIGHT_START - 0.3, HIBRIDO_FAULT_START, t));
        gridCreditPhase = "spending";
      } else if (t >= HIBRIDO_FAULT_START && t < HIBRIDO_BLACKOUT_START) {
        // Night Phase B1: Grid instability warning + sparks + voltage flicker
        gridFaultActive = true;
        sparksActive = true;
        gridFaultProgress = (t - HIBRIDO_FAULT_START) / (HIBRIDO_BLACKOUT_START - HIBRIDO_FAULT_START);
        const flicker = Math.sin(t * 52) > -0.15 ? 0.85 : 0.18;
        gridPower = flicker * (1 - gridFaultProgress * 0.72);
        flowGridToInverter = gridPower;
        gridCreditLevel = 0.52;
        gridCreditPhase = "paused";
      }
    } else if (t < SOL_DAWN_START) {
      // Night Phase B2: Blackout + immediate emerald battery backup!
      gridOnline = false;
      gridPower = 0;
      blackout = smoothstep(HIBRIDO_BLACKOUT_START, HIBRIDO_BLACKOUT_START + 0.45, t);
      backupActive = true;
      gridCreditLevel = 0.52;
      gridCreditPhase = "paused";
      if (t < HIBRIDO_BLACKOUT_START + 0.55) {
        sparksActive = true;
        gridFaultProgress = 1;
      }
      if (t >= HIBRIDO_BLACKOUT_START && t < HIBRIDO_BLACKOUT_START + 1.4) {
        backupRingProgress = (t - HIBRIDO_BLACKOUT_START) / 1.4;
      }
      const k = (t - HIBRIDO_BLACKOUT_START) / (SOL_DAWN_START - HIBRIDO_BLACKOUT_START);
      batteryPct = lerp(100, 34, k);
      const rampIn = smoothstep(HIBRIDO_BLACKOUT_START, HIBRIDO_BLACKOUT_START + 0.25, t);
      const rampOut = t > SOL_DAWN_START - 0.4 ? 1 - smoothstep(SOL_DAWN_START - 0.4, SOL_DAWN_START, t) : 1;
      flowBatteryToInverter = rampIn * rampOut;
    } else {
      // Dawn recovery
      const k = (t - SOL_DAWN_START) / (SOLUTION_CYCLE_DURATION - SOL_DAWN_START);
      batteryPct = lerp(34, 28, k);
      blackout = 1 - smoothstep(SOL_DAWN_START, SOL_DAWN_START + 1.1, t);
      gridOnline = k > 0.35;
      gridPower = smoothstep(SOL_DAWN_START + 0.5, SOLUTION_CYCLE_DURATION, t);
      gridCreditLevel = gridOnline
        ? lerp(0.52, 0, smoothstep(SOL_DAWN_START + 0.7, SOLUTION_CYCLE_DURATION - 0.1, t))
        : 0.52;
      gridCreditPhase = gridOnline ? "idle" : "paused";
    }
  }

  const flowInverterToHouse = Math.max(
    flowPanelsToInverter,
    flowGridToInverter,
    flowBatteryToInverter,
  );

  let housePowerSource: HousePowerSource = "solar";
  if (flowBatteryToInverter > 0.25) {
    housePowerSource = "battery";
  } else if (flowGridToInverter > 0.25) {
    housePowerSource = "grid";
  }

  // Brief realistic 90ms transfer dip at the moment Híbrido switches to battery
  const transferBlink = solution === "hibrido" && t > HIBRIDO_BLACKOUT_START - 0.04 && t < HIBRIDO_BLACKOUT_START + 0.07
    ? 0.62
    : 1.0;
  const houseLit = nf * transferBlink;

  return {
    solution,
    t,
    hasBattery,
    hasGrid,
    nf,
    duskGlow,
    sunVisibility,
    sunArcProgress,
    moonVisibility,
    moonArcProgress,
    photonStrength,
    flowPanelsToInverter,
    flowInverterToHouse,
    flowInverterToBattery,
    flowBatteryToInverter,
    flowInverterToGrid,
    flowGridToInverter,
    batteryPct,
    batteryBars: toBatteryBars(batteryPct),
    batteryFullPulse,
    backupRingProgress,
    gridOnline,
    gridPower,
    gridFaultActive,
    gridFaultProgress,
    sparksActive,
    blackout,
    backupActive,
    houseLit,
    housePowerSource,
    gridCreditLevel: clamp01(gridCreditLevel),
    gridCreditPhase,
    gridCreditPulse: clamp01(gridCreditPulse),
  };
}

// 56 deterministic sky stars (same aesthetic distribution as SeismicCanvasStage)
export const SOLUTION_STARS: readonly SkyStarSpec[] = Array.from({ length: 56 }, (_, i) => ({
  nx: hash(i * 17.3 + 4.1),
  ny: hash(i * 29.7 + 7.4) * 0.42,
  r: 0.7 + hash(i * 11.9 + 2.3) * 1.2,
  phase: hash(i * 41.3 + 1.9) * Math.PI * 2,
  twinkleSpeed: 1.2 + hash(i * 19.1 + 6.7) * 2.1,
  sparkle: i % 8 === 0,
}));

// 22 golden Bézier photons curving from upper-left sky sun onto the 2 solar panel rows
export const SOLUTION_PHOTONS: readonly SolarPhotonSpec[] = Array.from({ length: 22 }, (_, i) => {
  const row = i % 2;
  const col = (i % 6) / 5;
  const tx = lerp(-76, 34, col) + (hash(i * 19.3) - 0.5) * 9;
  const ty = (row === 0 ? -42 : -4) + (hash(i * 23.1) - 0.5) * 8;
  const tz = 136;
  const sx = -260 + (hash(i * 7.1) - 0.5) * 44;
  const sy = -195 + (hash(i * 13.7) - 0.5) * 34;
  const sz = 250 + hash(i * 5.9) * 32;
  return {
    sx,
    sy,
    sz,
    cx: (sx + tx) * 0.52 + (hash(i * 11.3) - 0.5) * 38,
    cy: (sy + ty) * 0.46 + (hash(i * 17.9) - 0.5) * 30,
    cz: (sz + tz) * 0.58 + 26 + hash(i * 29.3) * 18,
    tx,
    ty,
    tz,
    phaseOffset: i / 22,
    speed: 0.34 + hash(i * 31.1) * 0.14,
    size: 2.2 + hash(i * 37.7) * 1.4,
  };
});

// Architectural trees framing the close-up hero lot without obstructing inverter, battery or grid pole
export const SOLUTION_TREES: readonly IsometricTreeSpec[] = [
  { x: -168, y: -112, s: 1.22 },
  { x: -176, y: -22, s: 1.04 },
  { x: -158, y: 78, s: 1.12 },
  { x: -48, y: -136, s: 1.08 },
  { x: 64, y: -126, s: 0.96 },
  { x: -96, y: 122, s: 0.92 },
];
