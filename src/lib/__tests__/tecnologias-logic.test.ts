import { describe, expect, it } from "vitest";
import { findRetiredPaletteMatches } from "@/lib/palette-audit";
import {
  ANCHOR_GUARANTEED_INTEGRITY,
  ANCHOR_HOTSPOTS,
  ANCHOR_STRESS_PRESETS,
  BATTERY_APPLIANCES,
  BATTERY_HOUSE_MODES,
  INVERTER_MOMENTS,
  INVERTER_NODES,
  PANEL_APPLIANCES,
  PANEL_DEFAULT_APPLIANCE_IDS,
  TECH_CATALOG,
  TECH_IMAGE_PATHS,
  TECH_TAB_KEYS,
  TECNOLOGIAS_HERO,
  TECNOLOGIAS_METADATA,
} from "@/lib/tecnologias-data";
import {
  BATTERY_DEFAULT_MODULES,
  BATTERY_MAX_MODULES,
  BATTERY_MIN_MODULES,
  PANEL_DEFAULT_COUNT,
  PANEL_MAX_COUNT,
  PANEL_MIN_COUNT,
  RESERVE_DEFAULT_PCT,
  RESERVE_MAX_PCT,
  RESERVE_MIN_PCT,
  advanceCanvasTime,
  advanceSimulationClock,
  clampBatteryModules,
  clampPanelCount,
  clampReservePct,
  clampStructuralStress,
  computeBatterySimulation,
  computeInverterSimulation,
  computePanelsSimulation,
  computePanelsSimulationFromLoad,
  computeSeismicSimulation,
  computeSolarCurvePoints,
  formatAutonomyDuration,
  resolveBatteryHouseMode,
  shouldMountWinterRain,
  shouldRunWinterRain,
  shouldRunWinterRainLoop,
} from "@/lib/tecnologias-logic";

describe("tecnologias-data (RF-5, RF-7, RF-9, RF-13, RF-19, RF-21, RF-22, RF-24)", () => {
  it("define las 4 pestañas en orden y nombre exacto", () => {
    expect(TECH_TAB_KEYS).toEqual(["paneles", "inversor", "bateria", "anclaje"]);
    expect(TECH_CATALOG.paneles.tabLabel).toBe("01 Paneles solares");
    expect(TECH_CATALOG.inversor.tabLabel).toBe("02 Inversor");
    expect(TECH_CATALOG.bateria.tabLabel).toBe("03 Batería");
    expect(TECH_CATALOG.anclaje.tabLabel).toBe("04 Anclaje Panelios");
    expect(TECNOLOGIAS_HERO.subtitle).toContain("nuestros paneles solares");
    expect(TECNOLOGIAS_HERO.subtitle).not.toContain("585W+");
  });

  it("expone exactamente los 4 modelos oficiales y 5 rutas locales bajo /assets/tecnologias/", () => {
    expect(TECH_CATALOG.paneles.modelName).toBe(
      "Paneles Monocristalinos 585W+",
    );
    expect(TECH_CATALOG.paneles.categoryLabel).toBe("");
    expect(TECH_CATALOG.inversor.modelName).toBe(
      "Inversor Huawei SUN2000 Híbrido L1",
    );
    expect(TECH_CATALOG.bateria.modelName).toBe("Batería Huawei LUNA2000-5-E0");
    expect(TECH_CATALOG.anclaje.modelName).toBe(
      "Anclaje Antisísmico Panelios 9.0+",
    );

    expect(TECH_IMAGE_PATHS).toEqual({
      hero: "/assets/tecnologias/hero.jpg",
      paneles: "/assets/tecnologias/panel-585w.jpg",
      inversor: "/assets/tecnologias/inversor-huawei.jpg",
      bateria: "/assets/tecnologias/bateria-huawei.jpg",
      anclaje: "/assets/tecnologias/anclaje-panelios.jpg",
    });

    expect(TECNOLOGIAS_HERO.imageSrc).toBe("/assets/tecnologias/hero.jpg");
    expect(TECNOLOGIAS_HERO.cta).toEqual({ label: "Cotizar", href: "/cotizador" });
    expect(TECH_CATALOG.paneles.imageSrc).toBe("/assets/tecnologias/panel-585w.jpg");
    expect(TECH_CATALOG.inversor.imageSrc).toBe(
      "/assets/tecnologias/inversor-huawei.jpg",
    );
    expect(TECH_CATALOG.bateria.imageSrc).toBe(
      "/assets/tecnologias/bateria-huawei.jpg",
    );
    expect(TECH_CATALOG.anclaje.imageSrc).toBe(
      "/assets/tecnologias/anclaje-panelios.jpg",
    );
  });

  it("provee 4 métricas Bento 2x2 y ficha técnica completa por cada tecnología", () => {
    for (const key of TECH_TAB_KEYS) {
      const item = TECH_CATALOG[key];
      expect(item.bentoMetrics).toHaveLength(4);
      expect(item.specSheet.length).toBeGreaterThanOrEqual(8);
      for (const metric of item.bentoMetrics) {
        expect(metric.value.trim().length).toBeGreaterThan(0);
        expect(metric.label.trim().length).toBeGreaterThan(0);
      }
      for (const row of item.specSheet) {
        expect(row.label.trim().length).toBeGreaterThan(0);
        expect(row.value.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it("excluye completamente Pylontech, URLs externas, Solar Wave, colores retirados y cianes externos", () => {
    const serialized = JSON.stringify({
      TECNOLOGIAS_METADATA,
      TECNOLOGIAS_HERO,
      TECH_CATALOG,
      PANEL_APPLIANCES,
      BATTERY_APPLIANCES,
      BATTERY_HOUSE_MODES,
      INVERTER_MOMENTS,
      INVERTER_NODES,
      ANCHOR_HOTSPOTS,
      ANCHOR_STRESS_PRESETS,
      ANCHOR_GUARANTEED_INTEGRITY,
    });

    expect(serialized).not.toMatch(/pylontech/i);
    expect(serialized).not.toMatch(/us5000/i);
    expect(serialized).not.toMatch(/https?:\/\//i);
    expect(serialized).not.toMatch(/solar\s*wave/i);
    expect(serialized).not.toMatch(/#00c2cb/i);
    expect(serialized).not.toMatch(/#0891b2/i);
    expect(findRetiredPaletteMatches(serialized)).toEqual([]);
  });

  it("define los 12 artefactos de Paneles (incluyendo Iluminación LED, Secador, Secadora y Cargador EV) sumando 250 W por defecto", () => {
    expect(PANEL_APPLIANCES).toHaveLength(12);
    expect(PANEL_APPLIANCES.map((a) => [a.label, a.watts])).toEqual([
      ["Celular", 20],
      ["Router Wi-Fi", 15],
      ["Notebook", 65],
      ["Refrigerador", 150],
      ["Iluminación LED", 60],
      ["TV LED", 90],
      ["Microondas", 800],
      ["Lavadora", 500],
      ["Aire Acondicionado", 1000],
      ["Secador de pelo", 1500],
      ["Secadora de ropa", 2200],
      ["Cargador rápido auto eléctrico", 7000],
    ]);

    const defaultSum = PANEL_APPLIANCES.filter((a) =>
      PANEL_DEFAULT_APPLIANCE_IDS.includes(a.id),
    ).reduce((sum, a) => sum + a.watts, 0);

    expect(defaultSum).toBe(250);
  });

  it("define los 12 artefactos propios de Batería (incluyendo Herramienta eléctrica, Secador, Secadora y Cargador EV) y los 4 Modos de Casa exactos (150/225/400/690 W)", () => {
    expect(BATTERY_APPLIANCES).toHaveLength(12);
    expect(BATTERY_APPLIANCES.map((a) => [a.label, a.watts])).toEqual([
      ["Refrigerador", 150],
      ["Router Wi-Fi", 15],
      ["Iluminación LED", 60],
      ["Notebook / PC", 65],
      ["Monitor + Oficina", 110],
      ["Smart TV", 90],
      ["Microondas prom.", 200],
      ["Carga Celulares", 20],
      ["Herramienta eléctrica", 450],
      ["Secador de pelo", 1500],
      ["Secadora de ropa", 2200],
      ["Cargador rápido auto eléctrico", 7000],
    ]);

    const wattsById = new Map(BATTERY_APPLIANCES.map((a) => [a.id, a.watts]));
    expect(BATTERY_HOUSE_MODES).toHaveLength(4);
    expect(
      BATTERY_HOUSE_MODES.map((m) => ({
        id: m.id,
        label: m.label,
        watts: m.watts,
        computedWatts: m.applianceIds.reduce(
          (sum, id) => sum + (wattsById.get(id) ?? 0),
          0,
        ),
      })),
    ).toEqual([
      { id: "solo-refrigerador", label: "Solo Refrigerador", watts: 150, computedWatts: 150 },
      { id: "esencial", label: "Modo Esencial", watts: 225, computedWatts: 225 },
      { id: "home-office", label: "Home Office", watts: 400, computedWatts: 400 },
      { id: "casa-activa", label: "Casa Activa", watts: 690, computedWatts: 690 },
    ]);
  });

  it("define los 5 nodos del inversor, 3 hotspots y 4 presets del anclaje antisísmico", () => {
    expect(INVERTER_MOMENTS).toHaveLength(3);
    expect(INVERTER_NODES).toHaveLength(5);
    expect(ANCHOR_HOTSPOTS).toHaveLength(3);
    expect(ANCHOR_HOTSPOTS.map((h) => h.id)).toEqual([1, 2, 3]);
    expect(ANCHOR_STRESS_PRESETS.map((p) => [p.stressPct, p.label])).toEqual([
      [0, "Reposo"],
      [35, "Viento 120 km/h"],
      [70, "Sismo 7.5"],
      [100, "Sismo 9.0+"],
    ]);
    expect(ANCHOR_GUARANTEED_INTEGRITY).toEqual({
      displacement: "0,0 mm",
      waterproofing: "100 % Hermético",
      safetyFactor: "> 2,8x",
    });
  });
});

describe("Pestaña 01 — Simulador de Paneles 585 W (RF-10, RF-11, RF-13, RF-14, CL-1, CL-2, CL-7)", () => {
  it("acota la cantidad de paneles en [1, 18] con valor inicial 2", () => {
    expect(PANEL_MIN_COUNT).toBe(1);
    expect(PANEL_MAX_COUNT).toBe(18);
    expect(PANEL_DEFAULT_COUNT).toBe(2);
    expect(clampPanelCount(0)).toBe(1);
    expect(clampPanelCount(-5)).toBe(1);
    expect(clampPanelCount(19)).toBe(18);
    expect(clampPanelCount(6.4)).toBe(6);
    expect(clampPanelCount(Number.NaN)).toBe(1);
  });

  it("calcula el escenario inicial (2 paneles, Verano, 4 artefactos = 250 W)", () => {
    const res = computePanelsSimulation(2, "verano", PANEL_DEFAULT_APPLIANCE_IDS);
    expect(res.panelCount).toBe(2);
    expect(res.installedWatts).toBe(1170);
    expect(res.dailyKwh).toBe(7.6);
    expect(res.peakSunHours).toBe(6.5);
    expect(res.wattsPerPanel).toBe(585);
    expect(res.availableWatts).toBe(1170);
    expect(res.activeLoadWatts).toBe(250);
    expect(res.isOverloaded).toBe(false);
    expect(res.recommendedAddCount).toBe(0);
    expect(res.exceedsMaxCapacity).toBe(false);
    expect(res.canDecrement).toBe(true);
    expect(res.canIncrement).toBe(true);
  });

  it("calcula Invierno con 3.0 h sol pico, 1.75 kWh/panel y ~269 W/panel (46 %)", () => {
    const res = computePanelsSimulation(2, "invierno", PANEL_DEFAULT_APPLIANCE_IDS);
    expect(res.installedWatts).toBe(1170);
    expect(res.dailyKwh).toBe(3.5);
    expect(res.peakSunHours).toBe(3.0);
    expect(res.wattsPerPanel).toBeCloseTo(269.1, 5);
    expect(res.availableWatts).toBe(538);
    expect(res.activeLoadWatts).toBe(250);
    expect(res.isOverloaded).toBe(false);
  });

  it("cumple CL-1 y cantidades 0–5: 2640 W en Invierno con 2 paneles recomiendan +8 para subir a 10 (2691 W) y multiplicar cantidades acota en 5", () => {
    const base8Ids = [
      "celular",
      "router",
      "notebook",
      "refrigerador",
      "tv-led",
      "microondas",
      "lavadora",
      "aire-acondicionado",
    ];
    const res = computePanelsSimulation(2, "invierno", base8Ids);
    expect(res.activeLoadWatts).toBe(2640);
    expect(res.availableWatts).toBe(538);
    expect(res.isOverloaded).toBe(true);
    expect(res.requiredPanels).toBe(10);
    expect(res.recommendedAddCount).toBe(8);
    expect(res.exceedsMaxCapacity).toBe(false);

    const afterAdd = computePanelsSimulation(10, "invierno", base8Ids);
    expect(afterAdd.availableWatts).toBe(2691);
    expect(afterAdd.isOverloaded).toBe(false);
    expect(afterAdd.recommendedAddCount).toBe(0);

    // Cantidades múltiples (acotado al máximo 5 por ítem): 8 solicitado -> 5 * 150W = 750W
    const multiQty = computePanelsSimulation(2, "verano", { refrigerador: 8 });
    expect(multiQty.activeLoadWatts).toBe(750);
  });

  it("cumple CL-1 techo 18: si requiredPanels > 18 o N = 18 sobrecargado, bloquea botón de agregado", () => {
    const overloadBeyond18 = computePanelsSimulationFromLoad(16, "invierno", 5200);
    expect(overloadBeyond18.isOverloaded).toBe(true);
    expect(overloadBeyond18.requiredPanels).toBe(20);
    expect(overloadBeyond18.recommendedAddCount).toBe(0);
    expect(overloadBeyond18.exceedsMaxCapacity).toBe(true);

    const atCeiling = computePanelsSimulationFromLoad(18, "invierno", 5200);
    expect(atCeiling.isOverloaded).toBe(true);
    expect(atCeiling.recommendedAddCount).toBe(0);
    expect(atCeiling.exceedsMaxCapacity).toBe(true);
    expect(atCeiling.canIncrement).toBe(false);
  });

  it("cumple CL-2 y CL-7: 0 artefactos activos no divide por cero ni alerta sobrecarga, y deshabilita límites 1 y 18", () => {
    const empty = computePanelsSimulation(1, "invierno", []);
    expect(empty.activeLoadWatts).toBe(0);
    expect(empty.isOverloaded).toBe(false);
    expect(empty.requiredPanels).toBe(0);
    expect(empty.recommendedAddCount).toBe(0);
    expect(empty.canDecrement).toBe(false);
    expect(empty.canIncrement).toBe(true);

    const max = computePanelsSimulation(18, "verano", []);
    expect(max.canDecrement).toBe(true);
    expect(max.canIncrement).toBe(false);
  });

  it("genera la curva solar determinista 07:00–19:00 (13 puntos) con pico en 13:00 y Verano > Invierno", () => {
    const curve = computeSolarCurvePoints(4);
    expect(curve).toHaveLength(13);
    expect(curve[0].label).toBe("07:00");
    expect(curve[0].summerWatts).toBe(0);
    expect(curve[0].winterWatts).toBe(0);
    expect(curve[6].label).toBe("13:00");
    expect(curve[6].summerWatts).toBe(4 * 585);
    expect(curve[6].winterWatts).toBe(Math.round(4 * 585 * 0.46));
    expect(curve[12].label).toBe("19:00");
    expect(curve[12].summerWatts).toBe(0);
    expect(curve[12].winterWatts).toBe(0);

    for (let i = 1; i <= 11; i++) {
      expect(curve[i].summerWatts).toBeGreaterThan(curve[i].winterWatts);
    }
  });
});

describe("Pestaña 02 — Simulador de Inversor Huawei SUN2000 (RF-15–RF-18, CL-4)", () => {
  it("acota la reserva intocable entre 10 % y 80 % con inicio en 30 %", () => {
    expect(RESERVE_MIN_PCT).toBe(10);
    expect(RESERVE_MAX_PCT).toBe(80);
    expect(RESERVE_DEFAULT_PCT).toBe(30);
    expect(clampReservePct(0)).toBe(10);
    expect(clampReservePct(95)).toBe(80);
    expect(clampReservePct(45)).toBe(45);
    expect(clampReservePct(Number.NaN)).toBe(30);
  });

  it("cumple los 3 momentos en operación normal", () => {
    const mediodia = computeInverterSimulation("mediodia", 30, false);
    expect(mediodia.socPct).toBe(85);
    expect(mediodia.gridDisconnected).toBe(false);
    expect(mediodia.transferTimeLabel).toBeNull();
    expect(mediodia.flows).toEqual({
      panelsToInverter: true,
      inverterToHome: true,
      inverterToBattery: true,
      batteryToInverter: false,
      gridToInverter: false,
    });

    const noche = computeInverterSimulation("noche", 30, false);
    expect(noche.socPct).toBe(62); // 30 + round(70 * 0.45) = 62
    expect(noche.gridDisconnected).toBe(false);
    expect(noche.flows).toEqual({
      panelsToInverter: false,
      inverterToHome: true,
      inverterToBattery: false,
      batteryToInverter: true,
      gridToInverter: false,
    });

    const nocheAlta = computeInverterSimulation("noche", 80, false);
    expect(nocheAlta.socPct).toBe(89);

    const madrugada = computeInverterSimulation("madrugada", 60, false);
    expect(madrugada.socPct).toBe(60);
    expect(madrugada.batteryProtected).toBe(true);
    expect(madrugada.flows).toEqual({
      panelsToInverter: false,
      inverterToHome: true,
      inverterToBattery: false,
      batteryToInverter: false,
      gridToInverter: true,
    });
  });

  it("cumple los 3 momentos en corte de luz simulado (< 10 ms) incluyendo CL-4", () => {
    const corteMediodia = computeInverterSimulation("mediodia", 30, true);
    expect(corteMediodia.gridDisconnected).toBe(true);
    expect(corteMediodia.transferTimeLabel).toBe("< 10 ms");
    expect(corteMediodia.socPct).toBe(24);
    expect(corteMediodia.flows).toEqual({
      panelsToInverter: true,
      inverterToHome: true,
      inverterToBattery: false,
      batteryToInverter: true,
      gridToInverter: false,
    });

    const corteNoche = computeInverterSimulation("noche", 10, true);
    expect(corteNoche.gridDisconnected).toBe(true);
    expect(corteNoche.socPct).toBe(12); // max(12, 10 - 6) = 12
    expect(corteNoche.flows).toEqual({
      panelsToInverter: false,
      inverterToHome: true,
      inverterToBattery: false,
      batteryToInverter: true,
      gridToInverter: false,
    });

    // CL-4: Madrugada con reserva intocable 60 % ante corte de luz
    const corteMadrugada = computeInverterSimulation("madrugada", 60, true);
    expect(corteMadrugada.gridDisconnected).toBe(true);
    expect(corteMadrugada.batteryProtected).toBe(false);
    expect(corteMadrugada.transferTimeLabel).toBe("< 10 ms");
    expect(corteMadrugada.socPct).toBe(54);
    expect(corteMadrugada.flows).toEqual({
      panelsToInverter: false,
      inverterToHome: true,
      inverterToBattery: false,
      batteryToInverter: true,
      gridToInverter: false,
    });
  });
});

describe("Pestaña 03 — Simulador de Batería Huawei LUNA2000-5-E0 (RF-19–RF-21, CL-2, CL-5, CL-7)", () => {
  it("acota módulos entre 1 y 4 con inicio en 1", () => {
    expect(BATTERY_MIN_MODULES).toBe(1);
    expect(BATTERY_MAX_MODULES).toBe(4);
    expect(BATTERY_DEFAULT_MODULES).toBe(1);
    expect(clampBatteryModules(0)).toBe(1);
    expect(clampBatteryModules(7)).toBe(4);
    expect(clampBatteryModules(Number.NaN)).toBe(1);
  });

  it("formatea horas y minutos en 'H h MM m' sin producir '60 m'", () => {
    expect(formatAutonomyDuration(30)).toBe("30 h 00 m");
    expect(formatAutonomyDuration(11.25)).toBe("11 h 15 m");
    expect(formatAutonomyDuration(6.521739)).toBe("6 h 31 m");
    expect(formatAutonomyDuration(1.999)).toBe("2 h 00 m");
    expect(formatAutonomyDuration(0)).toBe("0 h 00 m");
    expect(formatAutonomyDuration(Number.NaN)).toBe("0 h 00 m");
  });

  it("calcula 1–4 módulos × 5.0 kWh × 0.90 DoD, autonomía y barra acotada en 96 h", () => {
    const initial = computeBatterySimulation(1, ["refrigerador"]);
    expect(initial.modules).toBe(1);
    expect(initial.nominalKwh).toBe(5);
    expect(initial.usableKwh).toBe(4.5);
    expect(initial.activeLoadWatts).toBe(150);
    expect(initial.activeMode).toBe("solo-refrigerador");
    expect(initial.autonomyHours).toBe(30);
    expect(initial.autonomyLabel).toBe("30 h 00 m");
    expect(initial.timelinePct).toBeCloseTo((30 / 96) * 100, 5);
    expect(initial.canDecrement).toBe(false);
    expect(initial.canIncrement).toBe(true);

    // 4 módulos con Solo Refrigerador: 18 kWh / 150 W = 120 h -> barra acotada en 100 %
    const fourModules = computeBatterySimulation(4, ["refrigerador"]);
    expect(fourModules.nominalKwh).toBe(20);
    expect(fourModules.usableKwh).toBe(18);
    expect(fourModules.autonomyHours).toBe(120);
    expect(fourModules.autonomyLabel).toBe("120 h 00 m");
    expect(fourModules.timelinePct).toBe(100);
    expect(fourModules.exceedsFourDays).toBe(true);
    expect(fourModules.canDecrement).toBe(true);
    expect(fourModules.canIncrement).toBe(false);
  });

  it("detecta exactamente los 4 Modos de Casa y pasa a 'personalizado' al modificar artefactos (CL-5)", () => {
    for (const mode of BATTERY_HOUSE_MODES) {
      expect(resolveBatteryHouseMode(mode.applianceIds)).toBe(mode.id);
      const sim = computeBatterySimulation(2, mode.applianceIds);
      expect(sim.activeLoadWatts).toBe(mode.watts);
      expect(sim.activeMode).toBe(mode.id);
    }

    // Agregar Carga Celulares a Modo Esencial -> personalizado
    expect(
      resolveBatteryHouseMode([
        "refrigerador",
        "router",
        "iluminacion-led",
        "carga-celulares",
      ]),
    ).toBe("personalizado");

    // Volver a combinación exacta de Modo Esencial (incluso en otro orden) -> esencial
    expect(
      resolveBatteryHouseMode(["iluminacion-led", "refrigerador", "router"]),
    ).toBe("esencial");
  });

  it("cumple CL-2: con 0 artefactos activos muestra 'En espera' / 'Sin consumo' y barra en 0 % sin NaN ni Infinity", () => {
    const idle = computeBatterySimulation(2, []);
    expect(idle.activeLoadWatts).toBe(0);
    expect(idle.autonomyHours).toBeNull();
    expect(idle.autonomyLabel).toBe("En espera");
    expect(idle.subStatusLabel).toBe("Sin consumo");
    expect(idle.timelinePct).toBe(0);
    expect(idle.activeMode).toBe("personalizado");
  });
});

describe("Pestaña 04 — Simulador de Anclaje Antisísmico Panelios 9.0+ (RF-22, RF-23)", () => {
  it("acota exigencia estructural en [0, 100]", () => {
    expect(clampStructuralStress(-10)).toBe(0);
    expect(clampStructuralStress(120)).toBe(100);
    expect(clampStructuralStress(35.4)).toBe(35);
    expect(clampStructuralStress(Number.NaN)).toBe(0);
  });

  it("clasifica los 4 rangos textuales y mantiene integridad estructural constante en todo 0–100 %", () => {
    const cases: Array<{ pct: number; label: string; preset: string | null }> = [
      { pct: 0, label: "Reposo", preset: "reposo" },
      { pct: 1, label: "Viento 120 km/h", preset: null },
      { pct: 35, label: "Viento 120 km/h", preset: "viento" },
      { pct: 49, label: "Viento 120 km/h", preset: null },
      { pct: 50, label: "Sismo 7.5", preset: null },
      { pct: 70, label: "Sismo 7.5", preset: "sismo-75" },
      { pct: 84, label: "Sismo 7.5", preset: null },
      { pct: 85, label: "Sismo 9.0+", preset: null },
      { pct: 100, label: "Sismo 9.0+", preset: "sismo-90" },
    ];

    for (const c of cases) {
      const sim = computeSeismicSimulation(c.pct, 1);
      expect(sim.stressPct).toBe(c.pct);
      expect(sim.statusLabel).toBe(c.label);
      expect(sim.activePresetId).toBe(c.preset);
      expect(sim.intensity).toBeCloseTo(c.pct / 100, 5);
      expect(sim.integrity).toEqual({
        displacement: "0,0 mm",
        waterproofing: "100 % Hermético",
        safetyFactor: "> 2,8x",
      });
    }
  });

  it("resuelve el hotspot activo 1, 2 o 3 correctamente", () => {
    expect(computeSeismicSimulation(0, 1).activeHotspot.title).toBe(
      "Fijación a cercha estructural",
    );
    expect(computeSeismicSimulation(35, 2).activeHotspot.title).toBe(
      "Pernería de acero inoxidable A2/304",
    );
    expect(computeSeismicSimulation(100, 3).activeHotspot.title).toBe(
      "Sello EPDM bicapa impermeable",
    );
  });
});

describe("Ciclo de vida de lluvia invernal y reloj determinista (RF-12, RNF-2, RNF-3, CL-3)", () => {
  it("monta lluvia solo en pestaña 'paneles' + 'invierno' sin reducedMotion", () => {
    expect(
      shouldMountWinterRain({
        activeTab: "paneles",
        season: "invierno",
        reducedMotion: false,
      }),
    ).toBe(true);
    expect(
      shouldMountWinterRain({
        activeTab: "paneles",
        season: "verano",
        reducedMotion: false,
      }),
    ).toBe(false);
    expect(
      shouldMountWinterRain({
        activeTab: "inversor",
        season: "invierno",
        reducedMotion: false,
      }),
    ).toBe(false);
    expect(
      shouldMountWinterRain({
        activeTab: "paneles",
        season: "invierno",
        reducedMotion: true,
      }),
    ).toBe(false);
  });

  it("pausa el bucle de lluvia fuera de viewport, con pestaña oculta o con reducedMotion", () => {
    expect(
      shouldRunWinterRainLoop({
        mounted: true,
        inViewport: true,
        documentHidden: false,
        reducedMotion: false,
      }),
    ).toBe(true);
    expect(
      shouldRunWinterRainLoop({
        mounted: true,
        inViewport: false,
        documentHidden: false,
        reducedMotion: false,
      }),
    ).toBe(false);
    expect(
      shouldRunWinterRainLoop({
        mounted: true,
        inViewport: true,
        documentHidden: true,
        reducedMotion: false,
      }),
    ).toBe(false);
    expect(
      shouldRunWinterRainLoop({
        mounted: false,
        inViewport: true,
        documentHidden: false,
        reducedMotion: false,
      }),
    ).toBe(false);

    expect(
      shouldRunWinterRain({
        activeTab: "paneles",
        season: "invierno",
        inViewport: true,
        documentHidden: false,
        reducedMotion: false,
      }),
    ).toBe(true);
    expect(
      shouldRunWinterRain({
        activeTab: "paneles",
        season: "invierno",
        inViewport: false,
        documentHidden: false,
        reducedMotion: false,
      }),
    ).toBe(false);
    expect(
      shouldRunWinterRain({
        activeTab: "bateria",
        season: "invierno",
        inViewport: true,
        documentHidden: false,
        reducedMotion: false,
      }),
    ).toBe(false);
  });

  it("avanza el reloj de simulación acotando saltos grandes de frame (maxDtSec = 0.05)", () => {
    expect(advanceSimulationClock(1.0, 0.016)).toBeCloseTo(1.016, 6);
    expect(advanceSimulationClock(1.0, 2.5)).toBeCloseTo(1.05, 6);
    expect(advanceSimulationClock(1.0, -0.5)).toBe(1.0);
    expect(advanceSimulationClock(Number.NaN, 0.02)).toBeCloseTo(0.02, 6);
    expect(advanceCanvasTime(2.0, 0.04)).toBeCloseTo(2.04, 6);
  });
});
