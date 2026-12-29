import { describe, expect, it } from "vitest";
import rawCotizaciones from "../../../data/cotizaciones.json";
import {
  LEAD_STATUSES,
  OFFICIAL_ROOF_LABELS,
  OFFICIAL_UTILITIES,
  OTHER_ROOF_LABEL,
  UNSPECIFIED_UTILITY_LABEL,
  type NormalizedQuote,
} from "@/lib/admin-types";
import {
  ADMIN_TIMEZONE,
  CSV_HEADERS,
  INITIAL_PERIOD_FILTER,
  SPANISH_MONTH_OPTIONS,
  buildGoogleMapsSatelliteUrl,
  buildQuotesCsv,
  classifyAestheticsPreference,
  computeDashboardStats,
  extractValidCoordinates,
  filterQuotes,
  filterQuotesByPeriod,
  formatCsvExportAuditAction,
  formatPeriodLabel,
  formatQuotesCsvFilename,
  getAvailableYears,
  getChileYearMonth,
  getChileYearMonthFromDate,
  getCurrentChileYear,
  hasActiveQuoteFilters,
  isPeriodFilterActive,
  normalizeLegacyStatus,
  normalizeQuoteRecord,
  normalizeQuotesList,
  normalizeRoofLabel,
  normalizeSystemType,
  normalizeUtilityLabel,
  parseExportPeriodParams,
  resolvePeriodSelection,
} from "@/lib/admin-quotes-logic";

function makeQuote(overrides: Partial<NormalizedQuote> = {}): NormalizedQuote {
  return {
    id: "PNL-1000001",
    createdAt: "2026-12-01T12:00:00.000Z",
    status: "Nuevo",
    notes: "",
    source: "cotizador-interactivo-panelios",
    nombre: "Camila Rojas",
    telefono: "+56987654321",
    email: "camila@ejemplo.cl",
    ownerRelation: "Propietario",
    comuna: "Las Condes",
    direccion: "Av. Apoquindo 4500",
    utility: "Enel",
    coordinates: { lat: -33.4117, lng: -70.5669 },
    sistema: "On-Grid",
    techo: "Teja chilena",
    rawTecho: "teja-chilena",
    estetica: 5,
    billClp: 85000,
    kwhMonth: 345,
    panels: 8,
    panelWatts: 580,
    panelType: "Tier 1 Monocristalino 580W",
    kwp: 4.64,
    estKwhMonth: 585,
    inverterLabel: "Inversor On-Grid 5 kW",
    batteryCount: 0,
    batteryKwh: 0,
    totalCostClp: 3944000,
    monthlyBenefitClp: 88000,
    annualSavingsClp: 1056000,
    surplusClpMonth: 3000,
    paybackYears: 3.73,
    ...overrides,
  };
}

describe("admin-quotes-logic — mapeo de estados oficiales y heredados (RF-17, CL-4)", () => {
  it("mantiene exactamente los 5 estados comerciales oficiales", () => {
    expect(LEAD_STATUSES).toEqual([
      "Nuevo",
      "Contactado",
      "Visita técnica",
      "Cerrado",
      "Descartado",
    ]);

    for (const status of LEAD_STATUSES) {
      expect(normalizeLegacyStatus(status)).toBe(status);
    }
  });

  it("mapea determinísticamente los 7 estados heredados a los 5 estados oficiales", () => {
    expect(normalizeLegacyStatus("Aún sin contactar")).toBe("Nuevo");
    expect(normalizeLegacyStatus("Contacto realizado")).toBe("Contactado");
    expect(normalizeLegacyStatus("Comienzo de instalación")).toBe("Visita técnica");
    expect(normalizeLegacyStatus("Instalación finalizada")).toBe("Cerrado");
    expect(normalizeLegacyStatus("Pago completado")).toBe("Cerrado");
    expect(normalizeLegacyStatus("Pago en progreso (cuotas)")).toBe("Cerrado");
    expect(normalizeLegacyStatus("Cancelado")).toBe("Descartado");
  });

  it("tolera espacios, mayúsculas y ausencia de tildes, y usa Nuevo como respaldo seguro", () => {
    expect(normalizeLegacyStatus("  aun sin contactar  ")).toBe("Nuevo");
    expect(normalizeLegacyStatus("VISITA TECNICA")).toBe("Visita técnica");
    expect(normalizeLegacyStatus("cancelado")).toBe("Descartado");
    expect(normalizeLegacyStatus("")).toBe("Nuevo");
    expect(normalizeLegacyStatus("Estado desconocido")).toBe("Nuevo");
    expect(normalizeLegacyStatus(null)).toBe("Nuevo");
    expect(normalizeLegacyStatus(undefined)).toBe("Nuevo");
    expect(normalizeLegacyStatus(42)).toBe("Nuevo");
  });
});

describe("admin-quotes-logic — validación de coordenadas y enlace Google Maps (RF-21, CL-4)", () => {
  it("extrae coordenadas válidas desde formato vigente y desde respaldo heredado roofPin", () => {
    expect(
      extractValidCoordinates({
        ubicacion: { lat: -34.3849562, lng: -70.8504533 },
      })
    ).toEqual({ lat: -34.3849562, lng: -70.8504533 });

    expect(
      extractValidCoordinates({
        ubicacion: {
          roofPin: { lat: -33.408677, lng: -70.56712 },
        },
      })
    ).toEqual({ lat: -33.408677, lng: -70.56712 });

    // Si ubicacion.lat/lng es inválido (0, 0), cae al respaldo roofPin si es válido
    expect(
      extractValidCoordinates({
        ubicacion: {
          lat: 0,
          lng: 0,
          roofPin: { lat: -33.45, lng: -70.66 },
        },
      })
    ).toEqual({ lat: -33.45, lng: -70.66 });
  });

  it("acepta extremos válidos (-90..90, -180..180) y rechaza (0,0), fuera de rango y no numéricos", () => {
    expect(extractValidCoordinates({ ubicacion: { lat: -90, lng: -180 } })).toEqual({
      lat: -90,
      lng: -180,
    });
    expect(extractValidCoordinates({ ubicacion: { lat: 90, lng: 180 } })).toEqual({
      lat: 90,
      lng: 180,
    });
    expect(extractValidCoordinates({ ubicacion: { lat: 0, lng: -70.5 } })).toEqual({
      lat: 0,
      lng: -70.5,
    });
    expect(extractValidCoordinates({ ubicacion: { lat: -33.4, lng: 0 } })).toEqual({
      lat: -33.4,
      lng: 0,
    });

    expect(extractValidCoordinates({ ubicacion: { lat: 0, lng: 0 } })).toBeNull();
    expect(extractValidCoordinates({ ubicacion: { lat: 90.001, lng: -70 } })).toBeNull();
    expect(extractValidCoordinates({ ubicacion: { lat: -90.001, lng: -70 } })).toBeNull();
    expect(extractValidCoordinates({ ubicacion: { lat: -33, lng: 180.001 } })).toBeNull();
    expect(extractValidCoordinates({ ubicacion: { lat: -33, lng: -180.001 } })).toBeNull();
    expect(extractValidCoordinates({ ubicacion: { lat: Number.NaN, lng: -70 } })).toBeNull();
    expect(
      extractValidCoordinates({ ubicacion: { lat: Number.POSITIVE_INFINITY, lng: -70 } })
    ).toBeNull();
    expect(extractValidCoordinates({ ubicacion: { lat: "-33.4", lng: "-70.6" } })).toBeNull();
    expect(extractValidCoordinates({ ubicacion: { lat: null, lng: null } })).toBeNull();
    expect(extractValidCoordinates({})).toBeNull();
    expect(extractValidCoordinates(null)).toBeNull();
  });

  it("construye URL satelital de Google Maps solo para coordenadas válidas", () => {
    expect(buildGoogleMapsSatelliteUrl({ lat: -33.4117, lng: -70.5669 })).toBe(
      "https://www.google.com/maps?q=-33.4117,-70.5669&t=k"
    );
    expect(buildGoogleMapsSatelliteUrl({ lat: 0, lng: 0 })).toBeNull();
    expect(buildGoogleMapsSatelliteUrl({ lat: 95, lng: -70 })).toBeNull();
    expect(buildGoogleMapsSatelliteUrl(null)).toBeNull();
  });
});

describe("admin-quotes-logic — normalización de registros reales nuevos y heredados (RF-17, CL-4)", () => {
  it("normaliza techos, distribuidoras y soluciones correctamente", () => {
    expect(normalizeRoofLabel("teja-chilena")).toBe("Teja chilena");
    expect(normalizeRoofLabel("Teja chilena")).toBe("Teja chilena");
    expect(normalizeRoofLabel("teja-asfaltica")).toBe("Teja asfáltica");
    expect(normalizeRoofLabel("zinc")).toBe("Zinc metálico");
    expect(normalizeRoofLabel("Zinc metálico")).toBe("Zinc metálico");
    expect(normalizeRoofLabel("teja-cemento")).toBe("Teja de cemento");
    expect(normalizeRoofLabel("losa-cemento")).toBe("Losa de cemento");
    expect(normalizeRoofLabel("pizarreno")).toBe("Pizarreño");
    expect(normalizeRoofLabel("Pizarreño")).toBe("Pizarreño");
    expect(normalizeRoofLabel("teja")).toBe(OTHER_ROOF_LABEL);
    expect(normalizeRoofLabel("")).toBe(OTHER_ROOF_LABEL);
    expect(normalizeRoofLabel(null)).toBe(OTHER_ROOF_LABEL);

    expect(normalizeUtilityLabel("Enel")).toBe("Enel");
    expect(normalizeUtilityLabel("Enel Distribución")).toBe("Enel");
    expect(normalizeUtilityLabel("CGE")).toBe("CGE");
    expect(normalizeUtilityLabel("EEPA")).toBe("EEPA");
    expect(normalizeUtilityLabel("Luz Andes")).toBe("Luz Andes");
    expect(normalizeUtilityLabel("Sin conexión")).toBe("Sin conexión");
    expect(normalizeUtilityLabel("Sin conexión eléctrica")).toBe("Sin conexión");
    expect(normalizeUtilityLabel("")).toBe(UNSPECIFIED_UTILITY_LABEL);
    expect(normalizeUtilityLabel(undefined)).toBe(UNSPECIFIED_UTILITY_LABEL);

    expect(normalizeSystemType("On-Grid")).toBe("On-Grid");
    expect(normalizeSystemType("hibrido")).toBe("Híbrido");
    expect(normalizeSystemType("Híbrido")).toBe("Híbrido");
    expect(normalizeSystemType("off-grid")).toBe("Off-Grid");
    expect(normalizeSystemType(undefined)).toBe("On-Grid");
  });

  it("normaliza fielmente los 4 registros reales de data/cotizaciones.json (2 nuevos + 2 heredados)", () => {
    const normalized = normalizeQuotesList(rawCotizaciones);
    expect(normalized).toHaveLength(4);

    // Orden cronológico inverso (más reciente primero)
    expect(normalized.map((q) => q.id)).toEqual([
      "PNL-1796608078054",
      "PNL-1795879079232",
      "PNL-1795756216561",
      "SW-1793294298981",
    ]);

    // Registro 1: vigente Off-Grid (el estado puede evolucionar en data/cotizaciones.json en vivo)
    const r1 = normalized[0];
    expect(["Nuevo", "Contactado", "Visita técnica", "Cerrado", "Descartado"]).toContain(
      r1.status,
    );
    expect(r1.nombre).toBe("daniel ayala");
    expect(r1.telefono).toBe("+56942962046");
    expect(r1.email).toBe("danielbm3012@gmail.com");
    expect(r1.comuna).toBe("El Bosque");
    expect(r1.direccion).toBe("rio tolten 5058");
    expect(r1.utility).toBe("CGE");
    expect(r1.coordinates).toEqual({ lat: -34.3849562, lng: -70.8504533 });
    expect(r1.sistema).toBe("Off-Grid");
    expect(r1.techo).toBe("Losa de cemento");
    expect(r1.panels).toBe(9);
    expect(r1.panelType).toBe("Tier 1 Monocristalino 580W");
    expect(r1.kwp).toBe(5.22);
    expect(r1.batteryCount).toBe(1);
    expect(r1.totalCostClp).toBe(6102400);
    expect(r1.monthlyBenefitClp).toBe(85000);
    expect(r1.ownerRelation).toBe("Propietario");

    // Registro 2: vigente Híbrido
    const r2 = normalized[1];
    expect(r2.sistema).toBe("Híbrido");
    expect(r2.techo).toBe("Teja asfáltica");
    expect(r2.utility).toBe("Enel");
    expect(r2.panels).toBe(7);
    expect(r2.kwp).toBe(4.06);
    expect(r2.totalCostClp).toBe(5035200);
    expect(r2.monthlyBenefitClp).toBe(71151);

    // Registro 3: heredado plano PNL-* (sin cálculo, techo "teja", sin distribuidora ni coordenadas)
    const r3 = normalized[2];
    expect(r3.status).toBe("Nuevo");
    expect(r3.nombre).toBe("Prueba Verificacion");
    expect(r3.telefono).toBe("+56912345678");
    expect(r3.email).toBe("prueba@example.com");
    expect(r3.comuna).toBe("Providencia");
    expect(r3.sistema).toBe("Híbrido");
    expect(r3.techo).toBe(OTHER_ROOF_LABEL);
    expect(r3.utility).toBe(UNSPECIFIED_UTILITY_LABEL);
    expect(r3.coordinates).toBeNull();
    expect(r3.billClp).toBe(120000);
    expect(r3.panels).toBeNull();
    expect(r3.panelType).toBeNull();
    expect(r3.kwp).toBeNull();
    expect(r3.totalCostClp).toBeNull();
    expect(r3.estetica).toBeNull();

    // Registro 4: heredado SW-* (roofPin, materialTecho, empresaElectrica, importanciaEstetica, panelCount/totalKwp/totalEstimadoClp)
    const r4 = normalized[3];
    expect(r4.status).toBe("Nuevo");
    expect(r4.nombre).toBe("");
    expect(r4.telefono).toBe("+56942962046");
    expect(r4.email).toBe("daniel.ayala@ug.uchile.cl");
    expect(r4.comuna).toBe("Calera de Tango");
    expect(r4.direccion).toBe("rio tolten 5058");
    expect(r4.utility).toBe("Enel");
    expect(r4.coordinates).toEqual({ lat: -33.408677, lng: -70.56712 });
    expect(r4.sistema).toBe("On-Grid");
    expect(r4.techo).toBe("Teja chilena");
    expect(r4.ownerRelation).toBe("Dueño");
    expect(r4.billClp).toBe(80000);
    expect(r4.kwhMonth).toBe(400);
    expect(r4.estetica).toBe(7);
    expect(r4.panels).toBe(8);
    expect(r4.panelWatts).toBe(580);
    expect(r4.panelType).toBeNull();
    expect(r4.kwp).toBe(4.64);
    expect(r4.totalCostClp).toBe(5490000);
  });

  it("convierte montos numéricos no positivos a null y preserva batteryCount = 0", () => {
    const q = normalizeQuoteRecord({
      id: "PNL-ZERO",
      createdAt: "2026-12-02T00:00:00.000Z",
      status: "Contactado",
      sistema: "On-Grid",
      calculo: {
        panels: 0,
        kwp: -2,
        totalCostClp: 0,
        batteryCount: 0,
      },
      notes: "Cliente pidió llamada tarde",
    });

    expect(q.panels).toBeNull();
    expect(q.kwp).toBeNull();
    expect(q.totalCostClp).toBeNull();
    expect(q.batteryCount).toBe(0);
    expect(q.notes).toBe("Cliente pidió llamada tarde");
  });
});

describe("admin-quotes-logic — filtros combinables en vivo (RF-18)", () => {
  const quotes = normalizeQuotesList(rawCotizaciones);

  it("detecta correctamente si hay filtros activos y devuelve todo sin filtros", () => {
    expect(hasActiveQuoteFilters({})).toBe(false);
    expect(
      hasActiveQuoteFilters({ query: "   ", sistema: "Todas", techo: "Todos", status: "Todos" })
    ).toBe(false);
    expect(hasActiveQuoteFilters({ query: "PNL" })).toBe(true);
    expect(hasActiveQuoteFilters({ sistema: "Híbrido" })).toBe(true);
    expect(hasActiveQuoteFilters({ techo: OTHER_ROOF_LABEL })).toBe(true);
    expect(hasActiveQuoteFilters({ status: "Cerrado" })).toBe(true);

    expect(filterQuotes(quotes, {})).toHaveLength(4);
  });

  it("filtra por folio, nombre, teléfono, correo, comuna y dirección (insensible a tildes y mayúsculas)", () => {
    // Folio
    expect(filterQuotes(quotes, { query: "sw-1793" }).map((q) => q.id)).toEqual([
      "SW-1793294298981",
    ]);
    expect(filterQuotes(quotes, { query: "PNL-1795756" }).map((q) => q.id)).toEqual([
      "PNL-1795756216561",
    ]);

    // Teléfono (incluyendo búsqueda parcial o sin espacios)
    expect(filterQuotes(quotes, { query: "12345678" }).map((q) => q.id)).toEqual([
      "PNL-1795756216561",
    ]);
    expect(filterQuotes(quotes, { query: "+569 1234 5678" }).map((q) => q.id)).toEqual([
      "PNL-1795756216561",
    ]);

    // Nombre con/sin tildes
    expect(filterQuotes(quotes, { query: "verificación" }).map((q) => q.id)).toEqual([
      "PNL-1795756216561",
    ]);

    // Correo
    expect(filterQuotes(quotes, { query: "UG.UCHILE.CL" }).map((q) => q.id)).toEqual([
      "SW-1793294298981",
    ]);

    // Comuna y dirección
    expect(filterQuotes(quotes, { query: "las condes" }).map((q) => q.id)).toEqual([
      "PNL-1795879079232",
    ]);
    expect(filterQuotes(quotes, { query: "rio tolten" }).map((q) => q.id)).toEqual([
      "PNL-1796608078054",
      "SW-1793294298981",
    ]);

    // Comuna con tilde/ñ
    const withAccents = [
      makeQuote({ id: "PNL-NUNOA", comuna: "Ñuñoa", nombre: "Sofía Pérez" }),
    ];
    expect(filterQuotes(withAccents, { query: "nunoa" })).toHaveLength(1);
    expect(filterQuotes(withAccents, { query: "sofia perez" })).toHaveLength(1);
  });

  it("combina búsqueda con solución, tipo de techo y estado comercial", () => {
    const sample = [
      makeQuote({
        id: "PNL-1",
        sistema: "Híbrido",
        techo: "Teja asfáltica",
        status: "Contactado",
        comuna: "Providencia",
      }),
      makeQuote({
        id: "PNL-2",
        sistema: "Híbrido",
        techo: OTHER_ROOF_LABEL,
        status: "Contactado",
        comuna: "Providencia",
      }),
      makeQuote({
        id: "PNL-3",
        sistema: "On-Grid",
        techo: OTHER_ROOF_LABEL,
        status: "Cerrado",
        comuna: "Providencia",
      }),
    ];

    expect(
      filterQuotes(sample, {
        query: "providencia",
        sistema: "Híbrido",
        techo: OTHER_ROOF_LABEL,
        status: "Contactado",
      }).map((q) => q.id)
    ).toEqual(["PNL-2"]);

    expect(
      filterQuotes(sample, {
        sistema: "Off-Grid",
      })
    ).toEqual([]);
  });
});

describe("admin-quotes-logic — KPIs y 4 gráficos analíticos (RF-15, RF-16, CL-3, CL-4)", () => {
  it("retorna ceros seguros sin NaN ni divisiones por cero con 0 cotizaciones (CL-3)", () => {
    const stats = computeDashboardStats([]);

    expect(stats.totalQuotes).toBe(0);
    expect(stats.newCount).toBe(0);
    expect(stats.pipelineClp).toBe(0);
    expect(stats.pipelineQuoteCount).toBe(0);
    expect(stats.avgTicketClp).toBe(0);
    expect(stats.avgKwp).toBe(0);
    expect(stats.avgPanels).toBe(0);
    expect(stats.visitsOrClosedCount).toBe(0);
    expect(stats.visitsOrClosedPct).toBe(0);

    expect(stats.bySystem).toEqual([
      { label: "On-Grid", count: 0, percentage: 0 },
      { label: "Híbrido", count: 0, percentage: 0 },
      { label: "Off-Grid", count: 0, percentage: 0 },
    ]);
    expect(stats.byRoof).toHaveLength(OFFICIAL_ROOF_LABELS.length);
    expect(stats.byRoof.every((r) => r.count === 0 && r.percentage === 0)).toBe(true);
    expect(stats.topComunas).toEqual([]);
    expect(stats.aestheticsBreakdown).toEqual({
      fullBlackCount: 0,
      standardCount: 0,
      classifiedTotal: 0,
      omittedCount: 0,
      fullBlackPct: 0,
      standardPct: 0,
    });
    expect(stats.byUtility).toHaveLength(OFFICIAL_UTILITIES.length);
    expect(stats.byUtility.every((u) => u.count === 0 && u.percentage === 0)).toBe(true);
  });

  it("calcula KPIs y 4 gráficos con los 4 registros reales (denominadores > 0, heredados y omisión estética)", () => {
    const quotes = normalizeQuotesList(rawCotizaciones);
    const stats = computeDashboardStats(quotes);

    const expectedNewCount = quotes.filter((q) => q.status === "Nuevo").length;
    const expectedVisitsOrClosed = quotes.filter(
      (q) => q.status === "Visita técnica" || q.status === "Cerrado",
    ).length;

    expect(stats.totalQuotes).toBe(4);
    expect(stats.newCount).toBe(expectedNewCount);
    // Solo 3 registros tienen totalCostClp > 0: 6102400 + 5035200 + 5490000 = 16627600
    expect(stats.pipelineClp).toBe(16627600);
    expect(stats.pipelineQuoteCount).toBe(3);
    expect(stats.avgTicketClp).toBe(Math.round(16627600 / 3));
    // kwp válidos: (5.22 + 4.06 + 4.64) / 3 = 4.64
    expect(stats.avgKwp).toBe(4.64);
    // panels válidos: (9 + 7 + 8) / 3 = 8
    expect(stats.avgPanels).toBe(8);
    expect(stats.visitsOrClosedCount).toBe(expectedVisitsOrClosed);
    expect(stats.visitsOrClosedPct).toBe(
      Math.round((expectedVisitsOrClosed / 4) * 1000) / 10,
    );

    // Soluciones: 1 On-Grid, 2 Híbrido, 1 Off-Grid
    expect(stats.bySystem).toEqual([
      { label: "On-Grid", count: 1, percentage: 25 },
      { label: "Híbrido", count: 2, percentage: 50 },
      { label: "Off-Grid", count: 1, percentage: 25 },
    ]);

    // Techos: incluye "Otro / sin especificar" (count 1)
    expect(stats.byRoof).toHaveLength(7);
    expect(stats.byRoof.find((r) => r.label === OTHER_ROOF_LABEL)).toEqual({
      label: OTHER_ROOF_LABEL,
      count: 1,
      percentage: 25,
    });

    // Distribuidoras: incluye "Sin especificar" (count 1)
    expect(stats.byUtility).toHaveLength(6);
    expect(stats.byUtility.find((u) => u.label === UNSPECIFIED_UTILITY_LABEL)).toEqual({
      label: UNSPECIFIED_UTILITY_LABEL,
      count: 1,
      percentage: 25,
    });
    expect(stats.byUtility.find((u) => u.label === "Enel")).toEqual({
      label: "Enel",
      count: 2,
      percentage: 50,
    });

    // Estética: R1 y R2 standard por panelType, R4 full-black por respaldo estetica 7 > 5, R3 omitido
    expect(stats.aestheticsBreakdown).toEqual({
      fullBlackCount: 1,
      standardCount: 2,
      classifiedTotal: 3,
      omittedCount: 1,
      fullBlackPct: 33.3,
      standardPct: 66.7,
    });
  });

  it("excluye Descartado del pipeline y ticket promedio y calcula denominadores independientes > 0", () => {
    const sample = [
      makeQuote({
        id: "PNL-A",
        status: "Visita técnica",
        totalCostClp: 4000000,
        kwp: 4.0,
        panels: 7,
      }),
      makeQuote({
        id: "PNL-B",
        status: "Cerrado",
        totalCostClp: 6000000,
        kwp: 6.0,
        panels: null,
      }),
      makeQuote({
        id: "PNL-C",
        status: "Descartado",
        totalCostClp: 50000000,
        kwp: 8.0,
        panels: 14,
      }),
      makeQuote({
        id: "PNL-D",
        status: "Nuevo",
        totalCostClp: null,
        kwp: null,
        panels: null,
      }),
    ];

    const stats = computeDashboardStats(sample);

    expect(stats.totalQuotes).toBe(4);
    expect(stats.newCount).toBe(1);
    // Pipeline solo incluye PNL-A y PNL-B (excluye Descartado PNL-C y null PNL-D)
    expect(stats.pipelineClp).toBe(10000000);
    expect(stats.pipelineQuoteCount).toBe(2);
    expect(stats.avgTicketClp).toBe(5000000);
    // kWp promedia sobre A (4), B (6), C (8) => 6
    expect(stats.avgKwp).toBe(6);
    // panels promedia sobre A (7), C (14) => 10.5
    expect(stats.avgPanels).toBe(10.5);
    // Visita técnica (1) + Cerrado (1) = 2 / 4 = 50%
    expect(stats.visitsOrClosedCount).toBe(2);
    expect(stats.visitsOrClosedPct).toBe(50);

    // Ningún registro tiene techo "Otro / sin especificar" ni distribuidora "Sin especificar"
    expect(stats.byRoof).toHaveLength(6);
    expect(stats.byRoof.some((r) => r.label === OTHER_ROOF_LABEL)).toBe(false);
    expect(stats.byUtility).toHaveLength(5);
    expect(stats.byUtility.some((u) => u.label === UNSPECIFIED_UTILITY_LABEL)).toBe(false);
  });

  it("prioriza el tipo de panel efectivo guardado sobre estetica > 5 en classifyAestheticsPreference", () => {
    expect(
      classifyAestheticsPreference({ panelType: "Full Black 445W", estetica: 2 })
    ).toBe("full-black");
    expect(
      classifyAestheticsPreference({ panelType: "Tier 1 Monocristalino 580W", estetica: 10 })
    ).toBe("standard");
    expect(classifyAestheticsPreference({ panelType: null, estetica: 6 })).toBe("full-black");
    expect(classifyAestheticsPreference({ panelType: null, estetica: 5 })).toBe("standard");
    expect(classifyAestheticsPreference({ panelType: null, estetica: null })).toBeNull();
  });

  it("limita Top comunas a 6 y resuelve empates por orden alfabético español (es-CL)", () => {
    const sample = [
      makeQuote({ id: "1", comuna: "Vitacura" }),
      makeQuote({ id: "2", comuna: "Vitacura" }),
      makeQuote({ id: "3", comuna: "Vitacura" }),
      makeQuote({ id: "4", comuna: "Providencia" }),
      makeQuote({ id: "5", comuna: "Providencia" }),
      makeQuote({ id: "6", comuna: "Ñuñoa" }),
      makeQuote({ id: "7", comuna: "Maipú" }),
      makeQuote({ id: "8", comuna: "Macul" }),
      makeQuote({ id: "9", comuna: "Álamo" }),
      makeQuote({ id: "10", comuna: "Las Condes" }),
      makeQuote({ id: "11", comuna: "Quilicura" }),
      makeQuote({ id: "12", comuna: "Peñalolén" }),
    ];

    const stats = computeDashboardStats(sample);

    expect(stats.topComunas).toHaveLength(6);
    // Orden esperado: Vitacura (3), Providencia (2), luego empate a 1 en orden español:
    // Álamo, Las Condes, Macul, Maipú (Ñuñoa, Peñalolén, Quilicura quedan fuera del Top 6)
    expect(stats.topComunas.map((c) => c.name)).toEqual([
      "Vitacura",
      "Providencia",
      "Álamo",
      "Las Condes",
      "Macul",
      "Maipú",
    ]);
    expect(stats.topComunas[0]).toEqual({ name: "Vitacura", count: 3, percentage: 25 });
  });
});

describe("admin-quotes-logic — exportación CSV UTF-8 con BOM y neutralización de fórmulas (RF-22, CL-3, CL-8)", () => {
  it("retorna null cuando hay 0 cotizaciones", () => {
    expect(buildQuotesCsv([])).toBeNull();
  });

  it("genera CSV con BOM UTF-8 y las 19 columnas exactas en orden incluyendo Plan de financiamiento", () => {
    expect(CSV_HEADERS).toEqual([
      "Folio",
      "Fecha",
      "Nombre",
      "Teléfono",
      "Correo",
      "Comuna",
      "Dirección",
      "Distribuidora",
      "Techo",
      "Solución",
      "Paneles",
      "Tipo de panel",
      "kWp",
      "Baterías",
      "Estimación CLP",
      "Ahorro mensual CLP",
      "Plan de financiamiento",
      "Estado",
      "Notas internas",
    ]);
    expect(CSV_HEADERS).toHaveLength(19);

    const csv = buildQuotesCsv([
      makeQuote({
        id: "PNL-2026",
        createdAt: "2026-12-07T01:47:58.054Z",
        nombre: "María José",
        telefono: "987654321",
        email: "maria@panelios.cl",
        comuna: "Ñuñoa",
        direccion: "Irarrázaval 2500",
        utility: "Enel",
        techo: "Pizarreño",
        sistema: "Híbrido",
        panels: 8,
        panelType: "Full Black 445W",
        kwp: 3.56,
        batteryCount: 1,
        totalCostClp: 4575200,
        monthlyBenefitClp: 92000,
        status: "Visita técnica",
        notes: "Revisar tablero principal",
      }),
    ]);

    expect(csv).not.toBeNull();
    expect(csv?.startsWith("\uFEFF")).toBe(true);

    const lines = (csv as string).slice(1).split("\r\n");
    expect(lines).toHaveLength(2);
    expect(lines[0]).toBe(CSV_HEADERS.join(","));
    expect(lines[1]).toBe(
      "PNL-2026,2026-12-07T01:47:58.054Z,María José,987654321,maria@panelios.cl,Ñuñoa,Irarrázaval 2500,Enel,Pizarreño,Híbrido,8,Full Black 445W,3.56,1,4575200,92000,,Visita técnica,Revisar tablero principal"
    );
  });

  it("escapa comas, comillas dobles, saltos de línea y neutraliza inyección de fórmulas (=, +, -, @, tab, cr) (CL-8)", () => {
    const dangerousQuote = makeQuote({
      id: "PNL-SEC",
      nombre: '=HYPERLINK("http://evil.test","Click")',
      telefono: "+56942962046",
      direccion: "-Av. Providencia, Depto 402",
      comuna: "@SUM(A1:A2)",
      notes: 'Llamar mañana, "urgente"\nConfirmar techo\t=1+1',
      panels: null,
      panelType: null,
      kwp: null,
      batteryCount: null,
      totalCostClp: null,
      monthlyBenefitClp: null,
    });

    const csv = buildQuotesCsv([dangerousQuote]);
    expect(csv).not.toBeNull();

    const body = (csv as string).slice(1);
    // Cada fórmula debe ir prefijada con apóstrofo '
    expect(body).toContain(`"'=HYPERLINK(""http://evil.test"",""Click"")"`);
    expect(body).toContain("'+56942962046");
    expect(body).toContain(`"'-Av. Providencia, Depto 402"`);
    expect(body).toContain("'@SUM(A1:A2)");
    expect(body).toContain(`"Llamar mañana, ""urgente""\nConfirmar techo\t=1+1"`);

    // También neutraliza celdas que inicien con \t o \r
    const tabCrQuote = makeQuote({
      nombre: "\t=2+2",
      notes: "\r+3+3",
    });
    const csvTabCr = buildQuotesCsv([tabCrQuote]) as string;
    expect(csvTabCr).toContain("'\t=2+2");
    expect(csvTabCr).toContain(`"'\r+3+3"`);
  });
});

describe("admin-quotes-logic — filtro de período Mes/Año en America/Santiago (Spec 014: T1)", () => {
  it("define constantes iniciales de zona horaria, estado inicial y 12 meses en español (RF-2, RF-3)", () => {
    expect(ADMIN_TIMEZONE).toBe("America/Santiago");
    expect(INITIAL_PERIOD_FILTER).toEqual({ year: "all", month: "all" });
    expect(SPANISH_MONTH_OPTIONS).toEqual([
      { value: 1, label: "Enero" },
      { value: 2, label: "Febrero" },
      { value: 3, label: "Marzo" },
      { value: 4, label: "Abril" },
      { value: 5, label: "Mayo" },
      { value: 6, label: "Junio" },
      { value: 7, label: "Julio" },
      { value: 8, label: "Agosto" },
      { value: 9, label: "Septiembre" },
      { value: 10, label: "Octubre" },
      { value: 11, label: "Noviembre" },
      { value: 12, label: "Diciembre" },
    ]);
  });

  it("clasifica fechas en America/Santiago manejando bordes UTC invierno/verano y fechas inválidas (RF-5, CL-4, CL-5)", () => {
    // Invierno Chile (UTC-4): 1 de mayo 01:30 UTC corresponde al 30 de abril 21:30 en Chile
    expect(getChileYearMonth("2026-05-01T01:30:00.000Z")).toEqual({
      year: 2026,
      month: 4,
    });
    // Verano Chile (UTC-3): 1 de enero 01:30 UTC corresponde al 31 de diciembre 22:30 del año anterior
    expect(getChileYearMonth("2026-01-01T01:30:00.000Z")).toEqual({
      year: 2025,
      month: 12,
    });
    // Fecha normal dentro del mes
    expect(getChileYearMonth("2026-04-15T15:00:00.000Z")).toEqual({
      year: 2026,
      month: 4,
    });
    expect(getChileYearMonthFromDate(new Date("2026-05-01T01:30:00.000Z"))).toEqual({
      year: 2026,
      month: 4,
    });

    // Fechas vacías o corruptas -> null
    expect(getChileYearMonth("")).toBeNull();
    expect(getChileYearMonth("   ")).toBeNull();
    expect(getChileYearMonth("fecha-invalida")).toBeNull();

    // getCurrentChileYear con now inyectable en cambio de año
    expect(getCurrentChileYear(new Date("2026-01-01T01:00:00.000Z"))).toBe(2025);
    expect(getCurrentChileYear(new Date("2026-01-01T04:00:00.000Z"))).toBe(2026);
  });

  it("obtiene años disponibles incluyendo año actual sin duplicados en orden descendente (RF-3, CL-5, CL-6)", () => {
    const fixedNow = new Date("2026-06-15T12:00:00.000Z");

    // Base vacía -> devuelve al menos el año calendario actual en Chile (CL-6)
    expect(getAvailableYears([], fixedNow)).toEqual([2026]);

    // Con registros válidos, duplicados, borde UTC/Chile y fechas inválidas
    const sample = [
      makeQuote({ id: "Q1", createdAt: "2024-07-10T12:00:00.000Z" }),
      makeQuote({ id: "Q2", createdAt: "2025-01-01T01:30:00.000Z" }), // 31 dic 2024 en Chile
      makeQuote({ id: "Q3", createdAt: "2026-04-10T12:00:00.000Z" }),
      makeQuote({ id: "Q4", createdAt: "2023-11-20T12:00:00.000Z" }),
      makeQuote({ id: "Q5", createdAt: "" }),
      makeQuote({ id: "Q6", createdAt: "corrupto" }),
    ];

    expect(getAvailableYears(sample, fixedNow)).toEqual([2026, 2024, 2023]);
  });

  it("aplica reglas deterministas de combinación entre Año y Mes (RF-4, CL-1, CL-2)", () => {
    const fixedNow = new Date("2026-04-10T16:00:00.000Z");

    // CL-1: elegir mes desde "all" fija automáticamente el año actual en America/Santiago
    expect(
      resolvePeriodSelection({ year: "all", month: "all" }, { month: 3 }, fixedNow)
    ).toEqual({ year: 2026, month: 3 });

    // CL-2: volver año a "all" restablece mes a "all"
    expect(
      resolvePeriodSelection({ year: 2026, month: 4 }, { year: "all" }, fixedNow)
    ).toEqual({ year: "all", month: "all" });

    // Cambiar año manteniendo mes seleccionado conserva el mes
    expect(
      resolvePeriodSelection({ year: 2026, month: 4 }, { year: 2025 }, fixedNow)
    ).toEqual({ year: 2025, month: 4 });

    // Cambiar mes manteniendo un año específico conserva ese año
    expect(
      resolvePeriodSelection({ year: 2025, month: "all" }, { month: 9 }, fixedNow)
    ).toEqual({ year: 2025, month: 9 });

    // Cambiar mes a "all" conserva el año específico
    expect(
      resolvePeriodSelection({ year: 2025, month: 9 }, { month: "all" }, fixedNow)
    ).toEqual({ year: 2025, month: "all" });
  });

  it("identifica período activo y formatea etiqueta legible (RF-1, RF-4)", () => {
    expect(isPeriodFilterActive({ year: "all", month: "all" })).toBe(false);
    expect(isPeriodFilterActive({ year: 2026, month: "all" })).toBe(true);
    expect(isPeriodFilterActive({ year: 2026, month: 4 })).toBe(true);

    expect(formatPeriodLabel({ year: "all", month: "all" })).toBe("Histórico completo");
    expect(formatPeriodLabel({ year: 2026, month: "all" })).toBe("Año 2026");
    expect(formatPeriodLabel({ year: 2026, month: 4 })).toBe("Abril 2026");
    expect(formatPeriodLabel({ year: 2025, month: 12 })).toBe("Diciembre 2025");
  });

  it("filtra cotizaciones por período en America/Santiago e integra con filterQuotes y hasActiveQuoteFilters (RF-5, RNF-5, CL-4, CL-5)", () => {
    const sample = [
      makeQuote({
        id: "Q-ABR-BORDE",
        createdAt: "2026-05-01T01:30:00.000Z", // 30 abr 2026 21:30 Chile
        sistema: "Híbrido",
        comuna: "Las Condes",
      }),
      makeQuote({
        id: "Q-MAY",
        createdAt: "2026-05-01T14:00:00.000Z", // 1 may 2026 10:00 Chile
        sistema: "Híbrido",
        comuna: "Las Condes",
      }),
      makeQuote({
        id: "Q-DIC-2025",
        createdAt: "2026-01-01T01:30:00.000Z", // 31 dic 2025 22:30 Chile
        sistema: "On-Grid",
        comuna: "Providencia",
      }),
      makeQuote({
        id: "Q-SIN-FECHA",
        createdAt: "",
        sistema: "On-Grid",
        comuna: "Ñuñoa",
      }),
      makeQuote({
        id: "Q-FECHA-INVALIDA",
        createdAt: "invalid-date",
        sistema: "Off-Grid",
        comuna: "Maipú",
      }),
    ];

    // Histórico completo incluye registros sin fecha o con fecha inválida (CL-5, RNF-5)
    expect(
      filterQuotesByPeriod(sample, { year: "all", month: "all" }).map((q) => q.id)
    ).toEqual([
      "Q-ABR-BORDE",
      "Q-MAY",
      "Q-DIC-2025",
      "Q-SIN-FECHA",
      "Q-FECHA-INVALIDA",
    ]);

    // Año 2026 incluye abril y mayo 2026, excluye dic 2025 y fechas inválidas
    expect(
      filterQuotesByPeriod(sample, { year: 2026, month: "all" }).map((q) => q.id)
    ).toEqual(["Q-ABR-BORDE", "Q-MAY"]);

    // Abril 2026 incluye borde UTC 2026-05-01T01:30:00.000Z (CL-4)
    expect(
      filterQuotesByPeriod(sample, { year: 2026, month: 4 }).map((q) => q.id)
    ).toEqual(["Q-ABR-BORDE"]);

    // Mayo 2026 no incluye el borde de abril (CL-4)
    expect(
      filterQuotesByPeriod(sample, { year: 2026, month: 5 }).map((q) => q.id)
    ).toEqual(["Q-MAY"]);

    // Diciembre 2025 incluye borde UTC 2026-01-01T01:30:00.000Z (CL-4)
    expect(
      filterQuotesByPeriod(sample, { year: 2025, month: 12 }).map((q) => q.id)
    ).toEqual(["Q-DIC-2025"]);

    // Integración retrocompatible con filterQuotes y hasActiveQuoteFilters
    expect(hasActiveQuoteFilters({ year: "all", month: "all" })).toBe(false);
    expect(hasActiveQuoteFilters({ year: 2026 })).toBe(true);
    expect(hasActiveQuoteFilters({ year: 2026, month: 4 })).toBe(true);

    expect(
      filterQuotes(sample, {
        year: 2026,
        month: 4,
        sistema: "Híbrido",
        query: "las condes",
      }).map((q) => q.id)
    ).toEqual(["Q-ABR-BORDE"]);
  });

  it("valida estrictamente parámetros year y month para exportación CSV en servidor (RF-10, RNF-4, CL-7)", () => {
    // Ausentes o vacíos -> histórico completo
    expect(parseExportPeriodParams(null, null)).toEqual({
      ok: true,
      period: { year: "all", month: "all" },
    });
    expect(parseExportPeriodParams("", "")).toEqual({
      ok: true,
      period: { year: "all", month: "all" },
    });
    expect(parseExportPeriodParams("   ", "  ")).toEqual({
      ok: true,
      period: { year: "all", month: "all" },
    });

    // Año válido solo
    expect(parseExportPeriodParams("2026", null)).toEqual({
      ok: true,
      period: { year: 2026, month: "all" },
    });
    expect(parseExportPeriodParams("2026", "")).toEqual({
      ok: true,
      period: { year: 2026, month: "all" },
    });

    // Año + mes válidos (incluyendo límites 2000..2100 y 1..12 con o sin cero inicial)
    expect(parseExportPeriodParams("2026", "4")).toEqual({
      ok: true,
      period: { year: 2026, month: 4 },
    });
    expect(parseExportPeriodParams("2026", "04")).toEqual({
      ok: true,
      period: { year: 2026, month: 4 },
    });
    expect(parseExportPeriodParams("2000", "1")).toEqual({
      ok: true,
      period: { year: 2000, month: 1 },
    });
    expect(parseExportPeriodParams("2100", "12")).toEqual({
      ok: true,
      period: { year: 2100, month: 12 },
    });

    // Casos inválidos (CL-7)
    expect(parseExportPeriodParams(null, "4").ok).toBe(false);
    expect(parseExportPeriodParams("", "4").ok).toBe(false);
    expect(parseExportPeriodParams("abc", null).ok).toBe(false);
    expect(parseExportPeriodParams("26", null).ok).toBe(false);
    expect(parseExportPeriodParams("1999", null).ok).toBe(false);
    expect(parseExportPeriodParams("2101", null).ok).toBe(false);
    expect(parseExportPeriodParams("2026.5", null).ok).toBe(false);
    expect(parseExportPeriodParams("2026", "0").ok).toBe(false);
    expect(parseExportPeriodParams("2026", "13").ok).toBe(false);
    expect(parseExportPeriodParams("2026", "-1").ok).toBe(false);
    expect(parseExportPeriodParams("2026", "abc").ok).toBe(false);
  });

  it("genera nombres de archivo CSV y mensajes de auditoría por período preservando histórico (RF-10, RNF-5)", () => {
    const fixedNow = new Date("2026-04-09T15:00:00.000Z");

    expect(
      formatQuotesCsvFilename({ year: "all", month: "all" }, fixedNow)
    ).toBe("panelios-cotizaciones-2026-04-09.csv");
    expect(
      formatQuotesCsvFilename({ year: 2026, month: "all" }, fixedNow)
    ).toBe("panelios-cotizaciones-2026.csv");
    expect(
      formatQuotesCsvFilename({ year: 2026, month: 4 }, fixedNow)
    ).toBe("panelios-cotizaciones-2026-04.csv");
    expect(
      formatQuotesCsvFilename({ year: 2026, month: 12 }, fixedNow)
    ).toBe("panelios-cotizaciones-2026-12.csv");

    // Auditoría: preserva mensaje exacto en histórico completo y agrega sufijo cuando hay período activo
    expect(
      formatCsvExportAuditAction(4, { year: "all", month: "all" })
    ).toBe("Exportó 4 cotizaciones en CSV");
    expect(
      formatCsvExportAuditAction(1, { year: "all", month: "all" })
    ).toBe("Exportó 1 cotización en CSV");
    expect(
      formatCsvExportAuditAction(3, { year: 2026, month: "all" })
    ).toBe("Exportó 3 cotizaciones en CSV (Año 2026)");
    expect(
      formatCsvExportAuditAction(1, { year: 2026, month: 4 })
    ).toBe("Exportó 1 cotización en CSV (Abril 2026)");
  });
});
