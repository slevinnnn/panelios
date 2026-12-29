import { describe, expect, it } from "vitest";
import {
  buildCotizadorRuntimePricing,
  createDefaultPlatformConfig,
} from "@/lib/admin-config-logic";
import {
  BLACK_ROOF_COMPATIBLE,
  CGE_ONLY_COMUNAS,
  COMUNAS_SANTIAGO,
  DEFAULT_BATTERY_PRICE_CLP,
  DEFAULT_CLP_PER_WATT,
  DEFAULT_HYBRID_OFF_GRID_PRICE_PER_KWP,
  DEFAULT_ON_GRID_PRICE_PER_KWP,
  INITIAL_COTIZADOR_STATE,
  MAX_PANELS,
  MULTI_UTILITY_COMUNAS,
  ROOF_NAMES,
  ROOF_OPTIONS,
  TOTAL_STEPS,
  UTILITY_TARIFFS,
  buildCotizacionPayload,
  canProceedStep,
  computeQuote,
  convertBillOnSliderInput,
  filterComunas,
  formatPayback,
  getActiveTariff,
  getDefaultUtilityForComuna,
  normalizeStr,
  resolveUtilityOnDisableNoGrid,
  type CotizadorRuntimePricing,
  type CotizadorState,
} from "@/lib/cotizador-logic";

describe("cotizador-logic — catálogo y constantes exactas 1:1", () => {
  it("define TOTAL_STEPS = 7, MAX_PANELS = 20 e INITIAL_COTIZADOR_STATE exactos", () => {
    expect(TOTAL_STEPS).toBe(7);
    expect(MAX_PANELS).toBe(20);
    expect(INITIAL_COTIZADOR_STATE).toEqual({
      step: 1,
      owner: null,
      comuna: "La Florida",
      address: "",
      lat: -33.5227,
      lng: -70.5983,
      pinConfirmed: false,
      utility: "Enel",
      billMode: "clp",
      billClp: 0,
      kwhMonth: 0,
      system: null,
      autonomyHours: 8,
      roof: null,
      aesthetics: 5,
    });
  });

  it("exporta exactamente las 37 comunas del Gran Santiago con lat/lng literales", () => {
    expect(COMUNAS_SANTIAGO).toHaveLength(37);
    expect(COMUNAS_SANTIAGO).toEqual([
      { name: "Cerrillos", lat: -33.4969, lng: -70.7131 },
      { name: "Cerro Navia", lat: -33.4239, lng: -70.7428 },
      { name: "Conchalí", lat: -33.3845, lng: -70.6742 },
      { name: "El Bosque", lat: -33.5625, lng: -70.6758 },
      { name: "Estación Central", lat: -33.4586, lng: -70.6994 },
      { name: "Huechuraba", lat: -33.3683, lng: -70.6353 },
      { name: "Independencia", lat: -33.4161, lng: -70.6636 },
      { name: "La Cisterna", lat: -33.5333, lng: -70.6625 },
      { name: "La Florida", lat: -33.5227, lng: -70.5983 },
      { name: "La Granja", lat: -33.5389, lng: -70.6253 },
      { name: "La Pintana", lat: -33.5833, lng: -70.6333 },
      { name: "La Reina", lat: -33.4444, lng: -70.5389 },
      { name: "Las Condes", lat: -33.4117, lng: -70.5669 },
      { name: "Lo Barnechea", lat: -33.3522, lng: -70.5178 },
      { name: "Lo Espejo", lat: -33.5225, lng: -70.6869 },
      { name: "Lo Prado", lat: -33.4453, lng: -70.7256 },
      { name: "Macul", lat: -33.4886, lng: -70.6 },
      { name: "Maipú", lat: -33.5106, lng: -70.7573 },
      { name: "Ñuñoa", lat: -33.4569, lng: -70.6036 },
      { name: "Padre Hurtado", lat: -33.5719, lng: -70.8181 },
      { name: "Pedro Aguirre Cerda", lat: -33.4892, lng: -70.6761 },
      { name: "Peñalolén", lat: -33.4864, lng: -70.5419 },
      { name: "Pirque", lat: -33.6333, lng: -70.5736 },
      { name: "Providencia", lat: -33.4288, lng: -70.6111 },
      { name: "Pudahuel", lat: -33.4417, lng: -70.7706 },
      { name: "Puente Alto", lat: -33.6117, lng: -70.5758 },
      { name: "Quilicura", lat: -33.3642, lng: -70.7289 },
      { name: "Quinta Normal", lat: -33.4286, lng: -70.6994 },
      { name: "Recoleta", lat: -33.4061, lng: -70.6425 },
      { name: "Renca", lat: -33.4033, lng: -70.7278 },
      { name: "San Bernardo", lat: -33.5922, lng: -70.7 },
      { name: "San Joaquín", lat: -33.4958, lng: -70.6283 },
      { name: "San José de Maipo", lat: -33.6406, lng: -70.3536 },
      { name: "San Miguel", lat: -33.4964, lng: -70.6514 },
      { name: "San Ramón", lat: -33.5417, lng: -70.6428 },
      { name: "Santiago", lat: -33.4489, lng: -70.6693 },
      { name: "Vitacura", lat: -33.3908, lng: -70.5778 },
    ]);
  });

  it("exporta ROOF_NAMES, ROOF_OPTIONS y BLACK_ROOF_COMPATIBLE exactos", () => {
    expect(ROOF_NAMES).toEqual({
      "teja-chilena": "Teja chilena",
      "teja-asfaltica": "Teja asfáltica",
      zinc: "Zinc metálico",
      pizarreno: "Pizarreño",
      "teja-cemento": "Teja de cemento",
      "losa-cemento": "Losa de cemento",
    });

    expect(ROOF_OPTIONS).toEqual([
      { id: "teja-chilena", title: "Teja chilena", swatch: "#b4532a", imageSrc: "/assets/cotizador/techos/teja-chilena.webp", desc: "Arcilla curva tradicional" },
      { id: "teja-asfaltica", title: "Teja asfáltica", swatch: "#374151", imageSrc: "/assets/cotizador/techos/teja-asfaltica.webp", desc: "Compatible con acabado negro" },
      { id: "zinc", title: "Zinc", swatch: "#94a3b8", imageSrc: "/assets/cotizador/techos/zinc.webp", desc: "Plancha metálica acanalada" },
      { id: "pizarreno", title: "Pizarreño", swatch: "#64748b", imageSrc: "/assets/cotizador/techos/pizarreno.webp", desc: "Fibrocemento ondulado" },
      { id: "teja-cemento", title: "Teja de cemento", swatch: "#57534e", imageSrc: "/assets/cotizador/techos/teja-cemento.webp", desc: "Compatible con acabado negro" },
      { id: "losa-cemento", title: "Losa de cemento", swatch: "#cbd5e1", imageSrc: "/assets/cotizador/techos/losa-cemento.webp", desc: "Techo plano con soportes" },
    ]);

    expect([...BLACK_ROOF_COMPATIBLE].sort()).toEqual(["teja-asfaltica", "teja-cemento", "zinc"]);
  });

  it("exporta las tarifas reguladas vigentes Nov 2026 sin alterar un solo dígito", () => {
    expect(UTILITY_TARIFFS).toEqual({
      Enel: { name: "Enel Distribución", buyRate: 246.51, injectRate: 110.46 },
      CGE: { name: "CGE", buyRate: 248.38, injectRate: 107.24 },
      EEPA: { name: "EEPA", buyRate: 273.44, injectRate: 100.05 },
      "Luz Andes": { name: "Luz Andes", buyRate: 240.62, injectRate: 110.46 },
      "Sin conexión": { name: "Sin conexión eléctrica", buyRate: 246.51, injectRate: 0 },
    });
  });

  it("clasifica las 37 comunas en 4 multi-distribuidora, 6 CGE-only y 27 Enel", () => {
    expect(MULTI_UTILITY_COMUNAS).toEqual({
      "Puente Alto": ["CGE", "EEPA"],
      Maipú: ["Enel", "CGE"],
      "Lo Barnechea": ["Enel", "Luz Andes"],
      "La Granja": ["Enel", "CGE"],
    });

    expect([...CGE_ONLY_COMUNAS].sort()).toEqual([
      "El Bosque",
      "La Pintana",
      "Padre Hurtado",
      "Pirque",
      "San Bernardo",
      "San José de Maipo",
    ]);

    let multiCount = 0;
    let cgeCount = 0;
    let enelCount = 0;

    for (const c of COMUNAS_SANTIAGO) {
      const def = getDefaultUtilityForComuna(c.name);
      if (def === null) multiCount++;
      else if (def === "CGE") cgeCount++;
      else if (def === "Enel") enelCount++;
    }

    expect(multiCount).toBe(4);
    expect(cgeCount).toBe(6);
    expect(enelCount).toBe(27);
  });
});

describe("cotizador-logic — búsqueda, tarifas y toggle Sin conexión", () => {
  it("normaliza diacríticos y mayúsculas y filtra comunas correctamente", () => {
    expect(normalizeStr("Ñuñoa")).toBe("nunoa");
    expect(normalizeStr("Peñalolén")).toBe("penalolen");
    expect(normalizeStr("San José de Maipo")).toBe("san jose de maipo");
    expect(normalizeStr("MAIPÚ")).toBe("maipu");

    expect(filterComunas("")).toHaveLength(37);
    expect(filterComunas("   ")).toHaveLength(37);
    expect(filterComunas("nunoa").map((c) => c.name)).toEqual(["Ñuñoa"]);
    expect(filterComunas("maipu").map((c) => c.name)).toEqual(["Maipú"]);
    expect(filterComunas("san jose").map((c) => c.name)).toEqual(["San José de Maipo"]);
    expect(filterComunas("comuna inexistente")).toEqual([]);
  });

  it("resuelve getActiveTariff con fallback seguro a Enel en comunas multi-distribuidora sin selección", () => {
    expect(getActiveTariff("La Florida", "Enel")).toEqual(UTILITY_TARIFFS["Enel"]);
    expect(getActiveTariff("San Bernardo", null)).toEqual(UTILITY_TARIFFS["CGE"]);
    expect(getActiveTariff("Puente Alto", "EEPA")).toEqual(UTILITY_TARIFFS["EEPA"]);
    expect(getActiveTariff("Lo Barnechea", "Luz Andes")).toEqual(UTILITY_TARIFFS["Luz Andes"]);
    expect(getActiveTariff("Puente Alto", null)).toEqual(UTILITY_TARIFFS["Enel"]);
    expect(getActiveTariff("La Florida", "Sin conexión")).toEqual(UTILITY_TARIFFS["Sin conexión"]);
  });

  it("resolveUtilityOnDisableNoGrid replica exactamente la línea 2235 del HTML (CL-7)", () => {
    expect(resolveUtilityOnDisableNoGrid("La Florida")).toBe("Enel");
    expect(resolveUtilityOnDisableNoGrid("San Bernardo")).toBe("CGE");
    expect(resolveUtilityOnDisableNoGrid("Puente Alto")).toBe("CGE");
    expect(resolveUtilityOnDisableNoGrid("Maipú")).toBe("Enel");
    expect(resolveUtilityOnDisableNoGrid("Lo Barnechea")).toBe("Enel");
    expect(resolveUtilityOnDisableNoGrid("La Granja")).toBe("Enel");
  });

  it("convertBillOnSliderInput convierte CLP <-> kWh con buyRate activo", () => {
    const enelBuy = UTILITY_TARIFFS["Enel"].buyRate; // 246.51
    expect(convertBillOnSliderInput("clp", 100000, enelBuy)).toEqual({
      billClp: 100000,
      kwhMonth: Math.round(100000 / 246.51), // 406
    });

    const eepaBuy = UTILITY_TARIFFS["EEPA"].buyRate; // 273.44
    expect(convertBillOnSliderInput("kwh", 400, eepaBuy)).toEqual({
      kwhMonth: 400,
      billClp: Math.round(400 * 273.44), // 109376
    });

    expect(convertBillOnSliderInput("clp", 0, enelBuy)).toEqual({ billClp: 0, kwhMonth: 0 });
    expect(convertBillOnSliderInput("kwh", 0, enelBuy)).toEqual({ billClp: 0, kwhMonth: 0 });
  });
});

describe("cotizador-logic — motor determinista computeQuote (RF-14)", () => {
  it("retorna 0 paneles y $0 cuando billClp = 0", () => {
    const q = computeQuote({
      billClp: 0,
      aesthetics: 5,
      system: "On-Grid",
      roof: "teja-chilena",
      comuna: "La Florida",
      utility: "Enel",
    });

    expect(q.panels).toBe(0);
    expect(q.panelWatts).toBe(585);
    expect(q.kwp).toBe(0);
    expect(q.estKwhMonth).toBe(0);
    expect(q.totalCostClp).toBe(0);
    expect(q.billCoveredClp).toBe(0);
    expect(q.surplusClpMonth).toBe(0);
    expect(q.monthlyBenefitClp).toBe(0);
    expect(q.annualSavingsClp).toBe(0);
    expect(q.paybackYears).toBe(0);
    expect(q.batteryCount).toBe(0);
    expect(q.inverterLabel).toBe("Inversor On-Grid 3 kW");
  });

  it("calcula exactamente On-Grid con $60.000 CLP, estética 5 (585W+) en La Florida (Enel) usando BT1 y precio por panel", () => {
    const q = computeQuote({
      billClp: 60000,
      aesthetics: 5,
      system: "On-Grid",
      roof: "teja-asfaltica",
      comuna: "La Florida",
      utility: "Enel",
    });

    const kwhNeededMonth = 60000 / 246.51; // 243.3978...
    const kwhPerPanel = 130 * 0.585; // 76.05
    const panels = Math.ceil(kwhNeededMonth / kwhPerPanel); // 4
    const kwp = (panels * 585) / 1000; // 2.34
    const surplusKwh = kwp * 130 - kwhNeededMonth;
    const expectedSurplusClp = Math.round(surplusKwh * 110.46);
    const expectedBaseCost = panels * 850000; // 3400000

    expect(q.isFullBlack).toBe(false);
    expect(q.panelWatts).toBe(585);
    expect(q.panelType).toBe("Monocristalino Tier 1 585W+");
    expect(q.panels).toBe(4);
    expect(q.kwp).toBeCloseTo(2.34, 6);
    expect(q.estKwhMonth).toBe(Math.round(2.34 * 130)); // 304
    expect(q.inverterLabel).toBe("Inversor On-Grid 3 kW");
    expect(q.pricePerPanel).toBe(850000);
    expect(q.pricePerKwp).toBe(850000);
    expect(q.batteryCount).toBe(0);
    expect(q.batteryModules).toBe(0);
    expect(q.batteryKwh).toBe(0);
    expect(q.totalCostClp).toBe(expectedBaseCost);
    expect(q.canInject).toBe(true);
    expect(q.surplusClpMonth).toBe(expectedSurplusClp);
    expect(q.monthlyBenefitClp).toBe(60000 + expectedSurplusClp);
    expect(q.annualSavingsClp).toBe((60000 + expectedSurplusClp) * 12);
    expect(q.paybackYears).toBeCloseTo(expectedBaseCost / ((60000 + expectedSurplusClp) * 12), 6);
    expect(q.blackRoofApplied).toBe(false);
  });

  it("mantiene paneles 585W+ sin activar Full Black ni blackRoofApplied incluso cuando aesthetics > 5", () => {
    const qHighAes = computeQuote({
      billClp: 60000,
      aesthetics: 8,
      system: "On-Grid",
      roof: "teja-asfaltica",
      comuna: "La Florida",
      utility: "Enel",
    });

    expect(qHighAes.isFullBlack).toBe(false);
    expect(qHighAes.panelWatts).toBe(585);
    expect(qHighAes.panelType).toBe("Monocristalino Tier 1 585W+");
    expect(qHighAes.panels).toBe(4);
    expect(qHighAes.kwp).toBeCloseTo(2.34, 6);
    expect(qHighAes.blackRoofApplied).toBe(false);
  });

  it("respeta el tope máximo de 20 paneles (585W) con cuentas altas", () => {
    const q = computeQuote({
      billClp: 450000,
      aesthetics: 8,
      system: "Híbrido",
      roof: "zinc",
      comuna: "Puente Alto",
      utility: "EEPA",
    });

    // 450000 / 273.44 = 1645.7 kWh / 76.05 = 21.64 -> acotado a 20
    expect(q.panels).toBe(20);
    expect(q.kwp).toBeCloseTo(11.7, 6);
    expect(q.inverterLabel).toBe("Inversor Híbrido 10 kW");
    expect(q.batteryCount).toBe(2); // ceil(11.7 / 6) = 2
    expect(q.batteryKwh).toBe(12);
    expect(q.batteryModules).toBe(2);
    expect(q.pricePerPanel).toBe(920000);
    expect(q.baseSystemCostClp).toBe(20 * 920000); // 18400000
    expect(q.batteriesCostClp).toBe(2 * 1300000); // 2600000
    expect(q.totalCostClp).toBe(20 * 920000 + 2600000);
    // kwp (11.7 -> 1521 kWh) < kwhNeeded (1645.7 kWh) => surplusKwp = 0
    expect(q.surplusKwp).toBe(0);
    expect(q.surplusClpMonth).toBe(0);
  });

  it("respeta los 4 umbrales exactos del inversor (3, 5, 8 y 10 kW)", () => {
    // kwp <= 3.2 -> 3 kW (5 * 585W = 2.925 kWp)
    expect(
      computeQuote({ billClp: 80000, aesthetics: 5, system: "On-Grid", roof: "zinc", comuna: "La Florida", utility: "Enel" }).inverterLabel
    ).toBe("Inversor On-Grid 3 kW");

    // 3.2 < kwp <= 5.2 -> 5 kW (6 * 585W = 3.51 kWp)
    expect(
      computeQuote({ billClp: 100000, aesthetics: 5, system: "On-Grid", roof: "zinc", comuna: "La Florida", utility: "Enel" }).inverterLabel
    ).toBe("Inversor On-Grid 5 kW");

    // 5.2 < kwp <= 8.2 -> 8 kW (10 * 585W = 5.85 kWp)
    expect(
      computeQuote({ billClp: 180000, aesthetics: 5, system: "On-Grid", roof: "zinc", comuna: "La Florida", utility: "Enel" }).inverterLabel
    ).toBe("Inversor On-Grid 8 kW");

    // kwp > 8.2 -> 10 kW (15 * 585W = 8.775 kWp)
    expect(
      computeQuote({ billClp: 280000, aesthetics: 5, system: "On-Grid", roof: "zinc", comuna: "La Florida", utility: "Enel" }).inverterLabel
    ).toBe("Inversor On-Grid 10 kW");
  });

  it("asigna 1 batería por defecto en Híbrido/Off-Grid cuando kwp === 0 y acota batteryModules a 3", () => {
    const qZeroHybrid = computeQuote({
      billClp: 0,
      aesthetics: 5,
      system: "Híbrido",
      roof: "zinc",
      comuna: "La Florida",
      utility: "Enel",
    });
    expect(qZeroHybrid.batteryCount).toBe(1);
    expect(qZeroHybrid.batteryModules).toBe(1);
    expect(qZeroHybrid.totalCostClp).toBe(0);

    // 450.000 CLP -> 20 paneles * 585W = 11.7 kWp -> ceil(11.7 / 6) = 2 baterías
    const qMax580 = computeQuote({
      billClp: 450000,
      aesthetics: 5,
      system: "Off-Grid",
      roof: "zinc",
      comuna: "La Florida",
      utility: "Sin conexión",
    });
    expect(qMax580.batteryCount).toBe(2);
    expect(qMax580.batteryModules).toBe(2);
    expect(qMax580.canInject).toBe(false);
    expect(qMax580.surplusKwhMonth).toBe(0);
    expect(qMax580.surplusClpMonth).toBe(0);
  });

  it("anula inyección Net Billing tanto en Off-Grid como cuando utility === 'Sin conexión'", () => {
    // Caso Off-Grid con distribuidora Enel
    const qOffGrid = computeQuote({
      billClp: 60000,
      aesthetics: 5,
      system: "Off-Grid",
      roof: "zinc",
      comuna: "La Florida",
      utility: "Enel",
    });
    expect(qOffGrid.canInject).toBe(false);
    expect(qOffGrid.surplusKwhMonth).toBe(0);
    expect(qOffGrid.surplusClpMonth).toBe(0);
    expect(qOffGrid.monthlyBenefitClp).toBe(60000);

    // Caso Híbrido con utility Sin conexión
    const qNoGrid = computeQuote({
      billClp: 60000,
      aesthetics: 5,
      system: "Híbrido",
      roof: "zinc",
      comuna: "La Florida",
      utility: "Sin conexión",
    });
    expect(qNoGrid.canInject).toBe(false);
    expect(qNoGrid.surplusClpMonth).toBe(0);
    expect(qNoGrid.monthlyBenefitClp).toBe(60000);
  });

  it("usa las tasas de compra BT1 e inyección específicas de Enel, CGE, EEPA y Luz Andes", () => {
    const base = { billClp: 60000, aesthetics: 5, system: "On-Grid" as const, roof: "zinc" as const };
    const qEnel = computeQuote({ ...base, comuna: "La Florida", utility: "Enel" });
    const qCge = computeQuote({ ...base, comuna: "San Bernardo", utility: "CGE" });
    const qEepa = computeQuote({ ...base, comuna: "Puente Alto", utility: "EEPA" });
    const qLuzAndes = computeQuote({ ...base, comuna: "Lo Barnechea", utility: "Luz Andes" });

    expect(qEnel.tariff).toEqual(UTILITY_TARIFFS.Enel);
    expect(qCge.tariff).toEqual(UTILITY_TARIFFS.CGE);
    expect(qEepa.tariff).toEqual(UTILITY_TARIFFS.EEPA);
    expect(qLuzAndes.tariff).toEqual(UTILITY_TARIFFS["Luz Andes"]);
    // Cada distribuidora valoriza excedente con su propia tasa de inyección
    expect(qEnel.surplusClpMonth).toBe(
      Math.round((qEnel.kwp * 130 - 60000 / UTILITY_TARIFFS.Enel.buyRate) * UTILITY_TARIFFS.Enel.injectRate)
    );
    expect(qCge.surplusClpMonth).toBe(
      Math.round((qCge.kwp * 130 - 60000 / UTILITY_TARIFFS.CGE.buyRate) * UTILITY_TARIFFS.CGE.injectRate)
    );
    expect(qEepa.surplusClpMonth).toBe(
      Math.round((qEepa.kwp * 130 - 60000 / UTILITY_TARIFFS.EEPA.buyRate) * UTILITY_TARIFFS.EEPA.injectRate)
    );
    expect(qLuzAndes.surplusClpMonth).toBe(
      Math.round((qLuzAndes.kwp * 130 - 60000 / UTILITY_TARIFFS["Luz Andes"].buyRate) * UTILITY_TARIFFS["Luz Andes"].injectRate)
    );
  });
});

describe("cotizador-logic — formatPayback, canProceedStep y buildCotizacionPayload", () => {
  it("formatea formatPayback en todos los casos (inválido, meses, años exactos, años y meses)", () => {
    expect(formatPayback(0)).toBe("—");
    expect(formatPayback(-2)).toBe("—");
    expect(formatPayback(Number.NaN)).toBe("—");
    expect(formatPayback(Number.POSITIVE_INFINITY)).toBe("—");
    expect(formatPayback(1 / 12)).toBe("1 mes");
    expect(formatPayback(8 / 12)).toBe("8 meses");
    expect(formatPayback(1)).toBe("1 año");
    expect(formatPayback(4)).toBe("4 años");
    expect(formatPayback(1 + 1 / 12)).toBe("1 año y 1 mes");
    expect(formatPayback(3 + 5 / 12)).toBe("3 años y 5 meses");
    expect(formatPayback(4 + 1 / 12)).toBe("4 años y 1 mes");
  });

  it("valida canProceedStep en los 7 pasos incluyendo arrendatario (CL-1) y comunas multi-distribuidora (CL-2)", () => {
    // Paso 1
    expect(canProceedStep({ ...INITIAL_COTIZADOR_STATE, step: 1, owner: null })).toBe(false);
    expect(canProceedStep({ ...INITIAL_COTIZADOR_STATE, step: 1, owner: "tenant" })).toBe(false);
    expect(canProceedStep({ ...INITIAL_COTIZADOR_STATE, step: 1, owner: "owner" })).toBe(true);
    expect(canProceedStep({ ...INITIAL_COTIZADOR_STATE, step: 1, owner: "third" })).toBe(true);

    // Paso 2 (requiere pinConfirmed = true además de distribuidora válida)
    expect(canProceedStep({ ...INITIAL_COTIZADOR_STATE, step: 2, comuna: "La Florida", utility: "Enel", pinConfirmed: false })).toBe(false);
    expect(canProceedStep({ ...INITIAL_COTIZADOR_STATE, step: 2, comuna: "La Florida", utility: "Enel", pinConfirmed: true })).toBe(true);
    expect(canProceedStep({ ...INITIAL_COTIZADOR_STATE, step: 2, comuna: "Puente Alto", utility: null, pinConfirmed: true })).toBe(false);
    expect(canProceedStep({ ...INITIAL_COTIZADOR_STATE, step: 2, comuna: "Puente Alto", utility: "EEPA", pinConfirmed: false })).toBe(false);
    expect(canProceedStep({ ...INITIAL_COTIZADOR_STATE, step: 2, comuna: "Puente Alto", utility: "EEPA", pinConfirmed: true })).toBe(true);
    expect(canProceedStep({ ...INITIAL_COTIZADOR_STATE, step: 2, comuna: "Maipú", utility: null, pinConfirmed: true })).toBe(false);
    expect(canProceedStep({ ...INITIAL_COTIZADOR_STATE, step: 2, comuna: "Maipú", utility: "Sin conexión", pinConfirmed: true })).toBe(true);

    // Paso 3
    expect(canProceedStep({ ...INITIAL_COTIZADOR_STATE, step: 3, roof: null })).toBe(false);
    expect(canProceedStep({ ...INITIAL_COTIZADOR_STATE, step: 3, roof: "pizarreno" })).toBe(true);

    // Paso 4
    expect(canProceedStep({ ...INITIAL_COTIZADOR_STATE, step: 4, billClp: 0 })).toBe(false);
    expect(canProceedStep({ ...INITIAL_COTIZADOR_STATE, step: 4, billClp: 5000 })).toBe(true);

    // Paso 5
    expect(canProceedStep({ ...INITIAL_COTIZADOR_STATE, step: 5, system: null })).toBe(false);
    expect(canProceedStep({ ...INITIAL_COTIZADOR_STATE, step: 5, system: "Híbrido" })).toBe(true);

    // Paso 6
    expect(canProceedStep({ ...INITIAL_COTIZADOR_STATE, step: 6, aesthetics: 0 })).toBe(false);
    expect(canProceedStep({ ...INITIAL_COTIZADOR_STATE, step: 6, aesthetics: 5 })).toBe(true);

    // Paso 7
    expect(canProceedStep({ ...INITIAL_COTIZADOR_STATE, step: 7 })).toBe(false);
  });

  it("construye el payload JSON exacto requerido por RF-13.4 para POST /api/cotizaciones", () => {
    const state: CotizadorState = {
      step: 7,
      owner: "owner",
      comuna: "Puente Alto",
      address: "Av. Concha y Toro 1234",
      lat: -33.6117,
      lng: -70.5758,
      pinConfirmed: true,
      utility: "EEPA",
      billMode: "clp",
      billClp: 90000,
      kwhMonth: 329,
      system: "Híbrido",
      autonomyHours: 8,
      roof: "teja-asfaltica",
      aesthetics: 8,
    };
    const quote = computeQuote(state);
    const contact = {
      nombre: "Francisca Soto",
      telefono: "+56 9 1234 5678",
      email: "francisca@correo.cl",
    };

    const payload = buildCotizacionPayload(state, quote, contact);

    expect(payload).toEqual({
      source: "cotizador-interactivo-panelios",
      owner: "owner",
      ubicacion: {
        comuna: "Puente Alto",
        address: "Av. Concha y Toro 1234",
        lat: -33.6117,
        lng: -70.5758,
        utility: "EEPA",
      },
      consumo: {
        billMode: "clp",
        billClp: 90000,
        kwhMonth: 329,
      },
      sistema: "Híbrido",
      techo: "teja-asfaltica",
      estetica: 8,
      calculo: {
        panels: quote.panels,
        panelWatts: quote.panelWatts,
        panelType: quote.panelType,
        kwp: quote.kwp,
        estKwhMonth: quote.estKwhMonth,
        inverterLabel: quote.inverterLabel,
        batteryCount: quote.batteryCount,
        batteryKwh: quote.batteryKwh,
        totalCostClp: quote.totalCostClp,
        monthlyBenefitClp: quote.monthlyBenefitClp,
        annualSavingsClp: quote.annualSavingsClp,
        surplusClpMonth: quote.surplusClpMonth,
        paybackYears: quote.paybackYears,
      },
      contacto: {
        nombre: "Francisca Soto",
        telefono: "+56 9 1234 5678",
        email: "francisca@correo.cl",
      },
    });
  });
});

describe("cotizador-logic — cálculo en vivo con parámetros personalizados (RF-26, RF-28)", () => {
  it("exporta constantes por defecto idénticas a la fórmula oficial", () => {
    expect(DEFAULT_ON_GRID_PRICE_PER_KWP).toBe(850000);
    expect(DEFAULT_HYBRID_OFF_GRID_PRICE_PER_KWP).toBe(920000);
    expect(DEFAULT_BATTERY_PRICE_CLP).toBe(1300000);
    expect(DEFAULT_CLP_PER_WATT).toBe(17.6);
  });

  it("permite sobrescribir tarifas en getActiveTariff manteniendo retrocompatibilidad y derivación de Sin conexión", () => {
    const customTariffs = {
      Enel: { name: "Enel Distribución", buyRate: 280.25, injectRate: 130.5 },
      CGE: { name: "CGE", buyRate: 265.1, injectRate: 112.0 },
    };

    expect(getActiveTariff("La Florida", "Enel", customTariffs)).toEqual(
      customTariffs.Enel
    );
    expect(getActiveTariff("San Bernardo", null, customTariffs)).toEqual(
      customTariffs.CGE
    );
    // Deriva Sin conexión desde Enel personalizada con inyección 0 incluso en mapa parcial
    expect(
      getActiveTariff("La Florida", "Sin conexión", customTariffs)
    ).toEqual({
      name: "Sin conexión eléctrica",
      buyRate: 280.25,
      injectRate: 0,
    });
    // Fallback a tarifa oficial para distribuidora no incluida en mapa parcial
    expect(getActiveTariff("Puente Alto", "EEPA", customTariffs)).toEqual(
      UTILITY_TARIFFS.EEPA
    );
    // Sin tercer parámetro se comporta idéntico a antes
    expect(getActiveTariff("La Florida", "Enel")).toEqual(UTILITY_TARIFFS.Enel);
  });

  it("computeQuote sin runtimePricing coincide 100 % con los valores por defecto", () => {
    const input = {
      billClp: 85000,
      aesthetics: 7,
      system: "Híbrido" as const,
      roof: "teja-asfaltica" as const,
      comuna: "Puente Alto",
      utility: "EEPA" as const,
    };

    const withoutRuntime = computeQuote(input);
    const withDefaultRuntime = computeQuote(
      input,
      buildCotizadorRuntimePricing(createDefaultPlatformConfig())
    );

    expect(withDefaultRuntime).toEqual(withoutRuntime);
  });

  it("computeQuote aplica precios personalizados por panel (On-Grid, Híbrido/Off-Grid), batería y kwhPerKwpMonth", () => {
    const customRuntime: CotizadorRuntimePricing = {
      onGridPricePerKwp: 950000,
      hybridOffGridPricePerKwp: 1010000,
      batteryPriceClp: 1500000,
      kwhPerKwpMonth: 130,
      panelWatts: 625,
    };

    // Caso de referencia oficial: $90.000 Enel (246.51) -> 365 kWh/mes -> ceil(365.1 / 81.25) = 5 paneles (625W+)
    const qOnGrid = computeQuote(
      {
        billClp: 90000,
        aesthetics: 5,
        system: "On-Grid",
        roof: "zinc",
        comuna: "La Florida",
        utility: "Enel",
      },
      customRuntime
    );

    expect(Math.round(qOnGrid.kwhNeededMonth)).toBe(365);
    expect(qOnGrid.panels).toBe(5);
    expect(qOnGrid.kwp).toBeCloseTo(3.125, 6);
    expect(qOnGrid.pricePerPanel).toBe(950000);
    expect(qOnGrid.batteryPriceClp).toBe(1500000);
    expect(qOnGrid.baseSystemCostClp).toBe(5 * 950000); // 4.750.000
    expect(qOnGrid.batteriesCostClp).toBe(0);
    expect(qOnGrid.totalCostClp).toBe(4750000);

    // Híbrido 5 paneles: 5 * $1.010.000 + 1 batería ($1.500.000) = $6.550.000 CLP
    const qHybrid5 = computeQuote(
      {
        billClp: 90000,
        aesthetics: 5,
        system: "Híbrido",
        roof: "zinc",
        comuna: "La Florida",
        utility: "Enel",
      },
      customRuntime
    );

    expect(qHybrid5.pricePerPanel).toBe(1010000);
    expect(qHybrid5.batteryCount).toBe(1);
    expect(qHybrid5.baseSystemCostClp).toBe(5050000);
    expect(qHybrid5.batteriesCostClp).toBe(1500000);
    expect(qHybrid5.totalCostClp).toBe(6550000);

    // Híbrido 9 paneles ($180.000 Enel -> 730.2 kWh / 81.25 = 8.99 -> 9 paneles, 5.625 kWp <= 6 -> 1 batería):
    // 9 * $1.010.000 + $1.500.000 = $10.590.000 CLP
    const qHybrid9 = computeQuote(
      {
        billClp: 180000,
        aesthetics: 5,
        system: "Híbrido",
        roof: "zinc",
        comuna: "La Florida",
        utility: "Enel",
      },
      customRuntime
    );
    expect(qHybrid9.panels).toBe(9);
    expect(qHybrid9.batteryCount).toBe(1);
    expect(qHybrid9.totalCostClp).toBe(10590000);
  });

  it("computeQuote recalcula excedente Net Billing, beneficio mensual y payback con tarifas personalizadas", () => {
    const customConfig = createDefaultPlatformConfig();
    customConfig.tariffs.Enel = {
      name: "Enel Distribución",
      buyRate: 300,
      injectRate: 200,
    };

    const runtime = buildCotizadorRuntimePricing(customConfig);

    const qDefault = computeQuote({
      billClp: 60000,
      aesthetics: 5,
      system: "On-Grid",
      roof: "zinc",
      comuna: "La Florida",
      utility: "Enel",
    });

    const qCustom = computeQuote(
      {
        billClp: 60000,
        aesthetics: 5,
        system: "On-Grid",
        roof: "zinc",
        comuna: "La Florida",
        utility: "Enel",
      },
      runtime
    );

    expect(qCustom.tariff).toEqual(customConfig.tariffs.Enel);
    expect(qCustom.surplusClpMonth).toBe(
      Math.round((qCustom.kwp * 130 - 60000 / 300) * 200)
    );
    expect(qCustom.monthlyBenefitClp).toBe(60000 + qCustom.surplusClpMonth);
    expect(qCustom.paybackYears).toBeLessThan(qDefault.paybackYears);

    // Con Sin conexión hereda buyRate personalizado de Enel pero inyección sigue en 0
    const qNoGrid = computeQuote(
      {
        billClp: 60000,
        aesthetics: 5,
        system: "Off-Grid",
        roof: "zinc",
        comuna: "La Florida",
        utility: "Sin conexión",
      },
      runtime
    );
    expect(qNoGrid.tariff).toEqual({
      name: "Sin conexión eléctrica",
      buyRate: 300,
      injectRate: 0,
    });
    expect(qNoGrid.canInject).toBe(false);
    expect(qNoGrid.surplusClpMonth).toBe(0);
  });

  it("computeQuote ignora parámetros numéricos inválidos en runtimePricing cayendo a valores por defecto", () => {
    const input = {
      billClp: 60000,
      aesthetics: 5,
      system: "Híbrido" as const,
      roof: "zinc" as const,
      comuna: "La Florida",
      utility: "Enel" as const,
    };

    const baseline = computeQuote(input);
    const withInvalid = computeQuote(input, {
      onGridPricePerKwp: 0,
      hybridOffGridPricePerKwp: -500,
      batteryPriceClp: Number.NaN,
      kwhPerKwpMonth: Number.POSITIVE_INFINITY,
    });

    expect(withInvalid).toEqual(baseline);
  });

  it("computeQuote recalcula paneles, kWp y etiqueta usando panelWatts configurado en vivo", () => {
    const input = {
      billClp: 110000,
      aesthetics: 5,
      system: "On-Grid" as const,
      roof: "teja-chilena" as const,
      comuna: "Las Condes",
      utility: "Enel" as const,
    };

    const q620 = computeQuote(input, { panelWatts: 620 });
    expect(q620.panelWatts).toBe(620);
    expect(q620.panelType).toBe("Monocristalino Tier 1 620W+");
    // 110000 / 246.51 = 446.23 kWh -> ceil(446.23 / (130 * 0.62)) = ceil(5.536) = 6 paneles -> 3.72 kWp
    expect(q620.panels).toBe(6);
    expect(q620.kwp).toBeCloseTo(3.72, 2);

    // Valores fuera de rango caen al valor estándar 585W
    const qInvalid = computeQuote(input, { panelWatts: 250 });
    expect(qInvalid.panelWatts).toBe(585);
  });
});
