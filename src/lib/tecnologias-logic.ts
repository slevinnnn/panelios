/**
 * Lógica pura y determinista de los 4 simuladores 2.5D y del ciclo de vida
 * de la lluvia invernal en /tecnologias (Spec 013 — RF-10 a RF-23, RNF-2, RNF-3, CL-1 a CL-7).
 *
 * Todas las funciones reciben sus entradas explícitamente y no acceden a window,
 * document ni relojes globales.
 */

import {
  ANCHOR_GUARANTEED_INTEGRITY,
  ANCHOR_HOTSPOTS,
  BATTERY_APPLIANCES,
  BATTERY_HOUSE_MODES,
  PANEL_APPLIANCES,
  type AnchorGuaranteedIntegrity,
  type AnchorHotspotId,
  type AnchorHotspotSpec,
  type AnchorStressLevel,
  type BatteryHouseModeId,
  type InverterMoment,
  type SeasonKey,
  type TechTabKey,
} from "@/lib/tecnologias-data";

// ── Constantes del modelo determinista ───────────────────────────────────────

export const PANEL_MIN_COUNT = 1;
export const PANEL_MAX_COUNT = 18;
export const PANEL_DEFAULT_COUNT = 2;
export const PANEL_RATED_WATTS = 585;
export const APPLIANCE_MAX_QTY = 5;
export const SUMMER_PEAK_SUN_HOURS = 6.5;
export const WINTER_PEAK_SUN_HOURS = 3.0;
export const SUMMER_DAILY_KWH_PER_PANEL = 3.8;
export const WINTER_DAILY_KWH_PER_PANEL = 1.75;
export const WINTER_POWER_FACTOR = 0.46;

export const RESERVE_MIN_PCT = 10;
export const RESERVE_MAX_PCT = 80;
export const RESERVE_DEFAULT_PCT = 30;
export const INVERTER_DEFAULT_MOMENT: InverterMoment = "mediodia";

export const BATTERY_MIN_MODULES = 1;
export const BATTERY_MAX_MODULES = 4;
export const BATTERY_DEFAULT_MODULES = 1;
export const BATTERY_NOMINAL_KWH_PER_MODULE = 5.0;
export const BATTERY_DOD = 0.9;
export const BATTERY_USABLE_KWH_PER_MODULE = 4.5;
export const BATTERY_TIMELINE_MAX_HOURS = 96;

export const ANCHOR_MIN_STRESS = 0;
export const ANCHOR_MAX_STRESS = 100;
export const ANCHOR_DEFAULT_STRESS = 0;
export const ANCHOR_DEFAULT_HOTSPOT: AnchorHotspotId = 1;

// ── Tipos de resultado ───────────────────────────────────────────────────────

export interface PanelsSimulationResult {
  readonly panelCount: number;
  readonly season: SeasonKey;
  readonly installedWatts: number;
  readonly dailyKwh: number;
  readonly peakSunHours: number;
  readonly wattsPerPanel: number;
  readonly availableWatts: number;
  readonly activeLoadWatts: number;
  readonly surplusWatts: number;
  readonly deficitWatts: number;
  readonly usagePct: number;
  readonly isOverloaded: boolean;
  readonly requiredPanels: number;
  readonly recommendedAddCount: number;
  readonly targetPanels: number;
  readonly exceedsMaxCapacity: boolean;
  readonly canDecrement: boolean;
  readonly canIncrement: boolean;
}

export interface SolarCurvePoint {
  readonly hour: number;
  readonly label: string;
  readonly summerWatts: number;
  readonly winterWatts: number;
}

export interface InverterEnergyFlows {
  readonly panelsToInverter: boolean;
  readonly inverterToHome: boolean;
  readonly inverterToBattery: boolean;
  readonly batteryToInverter: boolean;
  readonly gridToInverter: boolean;
}

export interface InverterSimulationResult {
  readonly moment: InverterMoment;
  readonly reservePct: number;
  readonly blackout: boolean;
  readonly socPct: number;
  readonly gridDisconnected: boolean;
  readonly batteryProtected: boolean;
  readonly transferTimeLabel: "< 10 ms" | null;
  readonly flows: InverterEnergyFlows;
  readonly bannerTitle: string;
  readonly bannerMessage: string;
}

export interface BatterySimulationResult {
  readonly modules: number;
  readonly nominalKwh: number;
  readonly usableKwh: number;
  readonly activeLoadWatts: number;
  readonly activeMode: BatteryHouseModeId | "personalizado";
  readonly autonomyHours: number | null;
  readonly autonomyLabel: string;
  readonly subStatusLabel: string;
  readonly timelinePct: number;
  readonly timelineDays: number;
  readonly exceedsFourDays: boolean;
  readonly canDecrement: boolean;
  readonly canIncrement: boolean;
}

export interface SeismicSimulationResult {
  readonly stressPct: number;
  readonly level: AnchorStressLevel;
  readonly statusLabel: string;
  readonly activePresetId: AnchorStressLevel | null;
  readonly intensity: number;
  readonly waveAmplitude: number;
  readonly windForceVector: number;
  readonly seismicShearVector: number;
  readonly activeHotspot: AnchorHotspotSpec;
  readonly integrity: AnchorGuaranteedIntegrity;
}

export interface WinterRainMountFlags {
  readonly activeTab: TechTabKey;
  readonly season: SeasonKey;
  readonly reducedMotion: boolean;
}

export interface WinterRainLoopFlags {
  readonly mounted: boolean;
  readonly inViewport: boolean;
  readonly documentHidden: boolean;
  readonly reducedMotion: boolean;
}

export interface WinterRainFlags {
  readonly activeTab: TechTabKey;
  readonly season: SeasonKey;
  readonly inViewport: boolean;
  readonly documentHidden: boolean;
  readonly reducedMotion: boolean;
}

// ── Pestaña 01 — Paneles 585 W ───────────────────────────────────────────────

export function clampPanelCount(n: number): number {
  if (Number.isNaN(n)) return PANEL_MIN_COUNT;
  return Math.min(PANEL_MAX_COUNT, Math.max(PANEL_MIN_COUNT, Math.round(n)));
}

export function computePanelsSimulationFromLoad(
  panelCount: number,
  season: SeasonKey,
  rawLoadWatts: number,
  ratedPanelWatts: number = PANEL_RATED_WATTS,
): PanelsSimulationResult {
  const count = clampPanelCount(panelCount);
  const safeRatedWatts =
    Number.isFinite(ratedPanelWatts) && ratedPanelWatts >= 300 && ratedPanelWatts <= 1000
      ? Math.round(ratedPanelWatts)
      : PANEL_RATED_WATTS;
  const scale = safeRatedWatts / PANEL_RATED_WATTS;
  const activeLoadWatts =
    Number.isFinite(rawLoadWatts) && rawLoadWatts > 0 ? Math.round(rawLoadWatts) : 0;

  const installedWatts = count * safeRatedWatts;
  const peakSunHours =
    season === "verano" ? SUMMER_PEAK_SUN_HOURS : WINTER_PEAK_SUN_HOURS;
  const dailyKwhPerPanel =
    (season === "verano"
      ? SUMMER_DAILY_KWH_PER_PANEL
      : WINTER_DAILY_KWH_PER_PANEL) * scale;
  const dailyKwh = Math.round(count * dailyKwhPerPanel * 100) / 100;

  const wattsPerPanel =
    season === "verano" ? safeRatedWatts : safeRatedWatts * WINTER_POWER_FACTOR;
  const availableWatts =
    season === "verano"
      ? installedWatts
      : Math.round(installedWatts * WINTER_POWER_FACTOR);

  const isOverloaded = activeLoadWatts > availableWatts;
  const deficitWatts = isOverloaded ? activeLoadWatts - availableWatts : 0;
  const surplusWatts = isOverloaded ? 0 : availableWatts - activeLoadWatts;
  const usagePct =
    availableWatts > 0
      ? Math.min(100, Math.round((activeLoadWatts / availableWatts) * 100))
      : 0;

  const requiredPanels =
    activeLoadWatts === 0 ? 0 : Math.ceil(activeLoadWatts / wattsPerPanel);
  const exceedsMaxCapacity =
    isOverloaded && (count >= PANEL_MAX_COUNT || requiredPanels > PANEL_MAX_COUNT);
  const recommendedAddCount =
    isOverloaded && !exceedsMaxCapacity ? Math.max(0, requiredPanels - count) : 0;
  const targetPanels = recommendedAddCount > 0 ? requiredPanels : count;

  return {
    panelCount: count,
    season,
    installedWatts,
    dailyKwh,
    peakSunHours,
    wattsPerPanel,
    availableWatts,
    activeLoadWatts,
    surplusWatts,
    deficitWatts,
    usagePct,
    isOverloaded,
    requiredPanels,
    recommendedAddCount,
    targetPanels,
    exceedsMaxCapacity,
    canDecrement: count > PANEL_MIN_COUNT,
    canIncrement: count < PANEL_MAX_COUNT,
  };
}

export type ApplianceQuantities = Readonly<Record<string, number>>;

export function clampApplianceQty(qty: number): number {
  if (!Number.isFinite(qty) || qty <= 0) return 0;
  return Math.min(APPLIANCE_MAX_QTY, Math.round(qty));
}

export function createApplianceQuantitiesFromIds(
  ids: readonly string[],
): Record<string, number> {
  const result: Record<string, number> = {};
  for (const id of ids) {
    result[id] = clampApplianceQty((result[id] ?? 0) + 1);
  }
  return result;
}

export function setApplianceQuantity(
  current: ApplianceQuantities,
  id: string,
  nextQty: number,
): Record<string, number> {
  const clamped = clampApplianceQty(nextQty);
  const copy: Record<string, number> = {};
  for (const [key, val] of Object.entries(current)) {
    if (key === id) continue;
    const safeVal = clampApplianceQty(val);
    if (safeVal > 0) copy[key] = safeVal;
  }
  if (clamped > 0) {
    copy[id] = clamped;
  }
  return copy;
}

function normalizeApplianceQuantities(
  input: readonly string[] | ApplianceQuantities,
): Record<string, number> {
  if (Array.isArray(input)) {
    const map: Record<string, number> = {};
    for (const id of input) {
      map[id] = 1;
    }
    return map;
  }
  const map: Record<string, number> = {};
  for (const [id, rawQty] of Object.entries(input)) {
    const qty = clampApplianceQty(rawQty);
    if (qty > 0) map[id] = qty;
  }
  return map;
}

export function computePanelsSimulation(
  panelCount: number,
  season: SeasonKey,
  activeAppliances: readonly string[] | ApplianceQuantities,
  ratedPanelWatts: number = PANEL_RATED_WATTS,
): PanelsSimulationResult {
  const qtyMap = normalizeApplianceQuantities(activeAppliances);
  const activeLoadWatts = PANEL_APPLIANCES.reduce(
    (sum, item) => sum + item.watts * (qtyMap[item.id] ?? 0),
    0,
  );
  return computePanelsSimulationFromLoad(
    panelCount,
    season,
    activeLoadWatts,
    ratedPanelWatts,
  );
}

export function computeSolarCurvePoints(
  panelCount: number,
  ratedPanelWatts: number = PANEL_RATED_WATTS,
): SolarCurvePoint[] {
  const count = clampPanelCount(panelCount);
  const safeRatedWatts =
    Number.isFinite(ratedPanelWatts) && ratedPanelWatts >= 300 && ratedPanelWatts <= 1000
      ? Math.round(ratedPanelWatts)
      : PANEL_RATED_WATTS;
  const peakSummer = count * safeRatedWatts;
  const peakWinter = count * safeRatedWatts * WINTER_POWER_FACTOR;
  const points: SolarCurvePoint[] = [];

  for (let hour = 7; hour <= 19; hour += 1) {
    const phase = (hour - 7) / 12;
    const sine = Math.max(0, Math.sin(phase * Math.PI));
    const summerWatts = hour === 7 || hour === 19 ? 0 : Math.round(peakSummer * sine);
    const winterWatts =
      hour === 7 || hour === 19
        ? 0
        : Math.round(peakWinter * Math.pow(sine, 1.35));

    points.push({
      hour,
      label: `${String(hour).padStart(2, "0")}:00`,
      summerWatts,
      winterWatts,
    });
  }

  return points;
}

// ── Pestaña 02 — Inversor Huawei SUN2000 Híbrido L1 ──────────────────────────

export function clampReservePct(pct: number): number {
  if (Number.isNaN(pct)) return RESERVE_DEFAULT_PCT;
  return Math.min(RESERVE_MAX_PCT, Math.max(RESERVE_MIN_PCT, Math.round(pct)));
}

export function computeInverterSimulation(
  moment: InverterMoment,
  reservePct: number,
  blackout: boolean,
  ratedPanelWatts: number = PANEL_RATED_WATTS,
): InverterSimulationResult {
  const reserve = clampReservePct(reservePct);
  const safeRatedWatts =
    Number.isFinite(ratedPanelWatts) && ratedPanelWatts >= 300 && ratedPanelWatts <= 1000
      ? Math.round(ratedPanelWatts)
      : PANEL_RATED_WATTS;

  if (blackout) {
    const socPct = Math.max(12, reserve - 6);
    if (moment === "mediodia") {
      return {
        moment,
        reservePct: reserve,
        blackout: true,
        socPct,
        gridDisconnected: true,
        batteryProtected: false,
        transferTimeLabel: "< 10 ms",
        flows: {
          panelsToInverter: true,
          inverterToHome: true,
          inverterToBattery: false,
          batteryToInverter: true,
          gridToInverter: false,
        },
        bannerTitle: "Corte de luz — Respaldo instantáneo (< 10 ms)",
        bannerMessage: `Red eléctrica desconectada. Tus paneles ${safeRatedWatts}W+ y la batería Huawei LUNA2000 sostienen tu hogar sin interrupciones.`,
      };
    }

    if (moment === "madrugada") {
      return {
        moment,
        reservePct: reserve,
        blackout: true,
        socPct,
        gridDisconnected: true,
        batteryProtected: false,
        transferTimeLabel: "< 10 ms",
        flows: {
          panelsToInverter: false,
          inverterToHome: true,
          inverterToBattery: false,
          batteryToInverter: true,
          gridToInverter: false,
        },
        bannerTitle: "Corte de luz en madrugada — Reserva activada (< 10 ms)",
        bannerMessage: `Red eléctrica desconectada. Tu reserva intocable del ${reserve} % respalda tu hogar automáticamente.`,
      };
    }

    return {
      moment,
      reservePct: reserve,
      blackout: true,
      socPct,
      gridDisconnected: true,
      batteryProtected: false,
      transferTimeLabel: "< 10 ms",
      flows: {
        panelsToInverter: false,
        inverterToHome: true,
        inverterToBattery: false,
        batteryToInverter: true,
        gridToInverter: false,
      },
      bannerTitle: "Corte de luz nocturno — Respaldo UPS (< 10 ms)",
      bannerMessage:
        "Red eléctrica desconectada. La batería Huawei LUNA2000 asume la carga de tu vivienda en menos de 10 ms.",
    };
  }

  if (moment === "mediodia") {
    return {
      moment,
      reservePct: reserve,
      blackout: false,
      socPct: 85,
      gridDisconnected: false,
      batteryProtected: false,
      transferTimeLabel: null,
      flows: {
        panelsToInverter: true,
        inverterToHome: true,
        inverterToBattery: true,
        batteryToInverter: false,
        gridToInverter: false,
      },
      bannerTitle: "Mediodía Solar — Generación directa y carga",
      bannerMessage:
        "Los paneles abastecen tu hogar directamente y almacenan el excedente en la batería Huawei LUNA2000.",
    };
  }

  if (moment === "noche") {
    const socPct = Math.min(95, reserve + Math.round((100 - reserve) * 0.45));
    return {
      moment,
      reservePct: reserve,
      blackout: false,
      socPct,
      gridDisconnected: false,
      batteryProtected: false,
      transferTimeLabel: null,
      flows: {
        panelsToInverter: false,
        inverterToHome: true,
        inverterToBattery: false,
        batteryToInverter: true,
        gridToInverter: false,
      },
      bannerTitle: "Noche (Ahorro) — Descarga inteligente",
      bannerMessage: `La batería Huawei LUNA2000 alimenta tu casa cuidando siempre tu reserva intocable del ${reserve} %.`,
    };
  }

  return {
    moment,
    reservePct: reserve,
    blackout: false,
    socPct: reserve,
    gridDisconnected: false,
    batteryProtected: true,
    transferTimeLabel: null,
    flows: {
      panelsToInverter: false,
      inverterToHome: true,
      inverterToBattery: false,
      batteryToInverter: false,
      gridToInverter: true,
    },
    bannerTitle: "Madrugada (En Reserva) — Batería protegida",
    bannerMessage: `La batería se detuvo en tu reserva intocable del ${reserve} % y la red eléctrica abastece el hogar hasta el amanecer.`,
  };
}

// ── Pestaña 03 — Batería Modular Huawei LUNA2000-5-E0 ────────────────────────

const VALID_BATTERY_APPLIANCE_IDS = new Set(BATTERY_APPLIANCES.map((a) => a.id));

export function clampBatteryModules(m: number): number {
  if (Number.isNaN(m)) return BATTERY_MIN_MODULES;
  return Math.min(
    BATTERY_MAX_MODULES,
    Math.max(BATTERY_MIN_MODULES, Math.round(m)),
  );
}

export function resolveBatteryHouseMode(
  activeAppliances: readonly string[] | ApplianceQuantities,
): BatteryHouseModeId | "personalizado" {
  const qtyMap = normalizeApplianceQuantities(activeAppliances);
  const activeEntries = Object.entries(qtyMap).filter(
    ([id, qty]) => VALID_BATTERY_APPLIANCE_IDS.has(id) && qty > 0,
  );

  // Un modo predefinido coincide solo si todos sus ítems están en cantidad exacta 1 y no hay otros activos
  if (activeEntries.some(([, qty]) => qty !== 1)) {
    return "personalizado";
  }
  const normalized = new Set(activeEntries.map(([id]) => id));

  for (const mode of BATTERY_HOUSE_MODES) {
    if (
      normalized.size === mode.applianceIds.length &&
      mode.applianceIds.every((id) => normalized.has(id))
    ) {
      return mode.id;
    }
  }

  return "personalizado";
}

export function formatAutonomyDuration(hours: number): string {
  if (!Number.isFinite(hours) || hours <= 0) {
    return "0 h 00 m";
  }
  const totalMinutes = Math.round(hours * 60);
  const wholeHours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${wholeHours} h ${String(minutes).padStart(2, "0")} m`;
}

export function computeBatterySimulation(
  modules: number,
  activeAppliances: readonly string[] | ApplianceQuantities,
): BatterySimulationResult {
  const clampedModules = clampBatteryModules(modules);
  const nominalKwh =
    Math.round(clampedModules * BATTERY_NOMINAL_KWH_PER_MODULE * 10) / 10;
  const usableKwh =
    Math.round(clampedModules * BATTERY_NOMINAL_KWH_PER_MODULE * BATTERY_DOD * 10) /
    10;

  const qtyMap = normalizeApplianceQuantities(activeAppliances);
  const activeLoadWatts = BATTERY_APPLIANCES.reduce(
    (sum, item) => sum + item.watts * (qtyMap[item.id] ?? 0),
    0,
  );
  const activeMode = resolveBatteryHouseMode(qtyMap);
  const canDecrement = clampedModules > BATTERY_MIN_MODULES;
  const canIncrement = clampedModules < BATTERY_MAX_MODULES;

  if (activeLoadWatts === 0) {
    return {
      modules: clampedModules,
      nominalKwh,
      usableKwh,
      activeLoadWatts: 0,
      activeMode,
      autonomyHours: null,
      autonomyLabel: "En espera",
      subStatusLabel: "Sin consumo",
      timelinePct: 0,
      timelineDays: 0,
      exceedsFourDays: false,
      canDecrement,
      canIncrement,
    };
  }

  const autonomyHours = (usableKwh * 1000) / activeLoadWatts;
  const autonomyLabel = formatAutonomyDuration(autonomyHours);
  const timelinePct = Math.min(
    100,
    (autonomyHours / BATTERY_TIMELINE_MAX_HOURS) * 100,
  );
  const timelineDays = Math.round((autonomyHours / 24) * 10) / 10;
  const exceedsFourDays = autonomyHours >= BATTERY_TIMELINE_MAX_HOURS;
  const formattedDays = String(timelineDays).replace(".", ",");
  const subStatusLabel = exceedsFourDays
    ? "Más de 4 días continuos"
    : timelineDays === 1
      ? "1 día continuo"
      : `${formattedDays} días continuos`;

  return {
    modules: clampedModules,
    nominalKwh,
    usableKwh,
    activeLoadWatts,
    activeMode,
    autonomyHours,
    autonomyLabel,
    subStatusLabel,
    timelinePct,
    timelineDays,
    exceedsFourDays,
    canDecrement,
    canIncrement,
  };
}

// ── Pestaña 04 — Anclaje Antisísmico Panelios 9.0+ ───────────────────────────

export function clampStructuralStress(pct: number): number {
  if (Number.isNaN(pct)) return ANCHOR_MIN_STRESS;
  return Math.min(ANCHOR_MAX_STRESS, Math.max(ANCHOR_MIN_STRESS, Math.round(pct)));
}

export function classifyStructuralStress(stressPct: number): {
  readonly level: AnchorStressLevel;
  readonly label: string;
} {
  const stress = clampStructuralStress(stressPct);
  if (stress === 0) return { level: "reposo", label: "Reposo" };
  if (stress <= 49) return { level: "viento", label: "Viento 120 km/h" };
  if (stress <= 84) return { level: "sismo-75", label: "Sismo 7.5" };
  return { level: "sismo-90", label: "Sismo 9.0+" };
}

export function resolveAnchorPresetId(
  stressPct: number,
): AnchorStressLevel | null {
  const stress = clampStructuralStress(stressPct);
  if (stress === 0) return "reposo";
  if (stress === 35) return "viento";
  if (stress === 70) return "sismo-75";
  if (stress === 100) return "sismo-90";
  return null;
}

export function computeSeismicSimulation(
  stressPct: number,
  hotspotId: AnchorHotspotId,
): SeismicSimulationResult {
  const stress = clampStructuralStress(stressPct);
  const { level, label } = classifyStructuralStress(stress);
  const intensity = stress / 100;
  const activeHotspot =
    ANCHOR_HOTSPOTS.find((item) => item.id === hotspotId) ?? ANCHOR_HOTSPOTS[0];

  return {
    stressPct: stress,
    level,
    statusLabel: label,
    activePresetId: resolveAnchorPresetId(stress),
    intensity,
    waveAmplitude: intensity,
    windForceVector: stress === 0 ? 0 : Math.min(1, stress / 50),
    seismicShearVector: stress < 50 ? 0 : (stress - 45) / 55,
    activeHotspot,
    integrity: ANCHOR_GUARANTEED_INTEGRITY,
  };
}

// ── Ciclo de vida de lluvia invernal y reloj determinista ────────────────────

export function shouldMountWinterRain(flags: WinterRainMountFlags): boolean {
  return (
    flags.activeTab === "paneles" &&
    flags.season === "invierno" &&
    !flags.reducedMotion
  );
}

export function shouldRunWinterRainLoop(flags: WinterRainLoopFlags): boolean {
  return (
    flags.mounted &&
    flags.inViewport &&
    !flags.documentHidden &&
    !flags.reducedMotion
  );
}

export function shouldRunWinterRain(flags: WinterRainFlags): boolean {
  return (
    shouldMountWinterRain({
      activeTab: flags.activeTab,
      season: flags.season,
      reducedMotion: flags.reducedMotion,
    }) &&
    flags.inViewport &&
    !flags.documentHidden
  );
}

export function advanceSimulationClock(
  currentSec: number,
  dtSec: number,
  maxDtSec = 0.05,
): number {
  const safeCurrent =
    Number.isFinite(currentSec) && currentSec >= 0 ? currentSec : 0;
  if (!Number.isFinite(dtSec) || dtSec <= 0) {
    return safeCurrent;
  }
  const safeMax = Number.isFinite(maxDtSec) && maxDtSec > 0 ? maxDtSec : 0.05;
  return safeCurrent + Math.min(dtSec, safeMax);
}

export const advanceCanvasTime = advanceSimulationClock;
