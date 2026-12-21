import { describe, expect, it } from "vitest";
import type { NormalizedQuote } from "@/lib/admin-types";
import {
  MAINTENANCE_TYPES,
  TECHNICAL_VISIT_PRICE_CLP,
  buildPublicPostventaPortalRecord,
  computeMaintenanceHealth,
  computeMaintenancePriceClp,
  computeMaintenanceStats,
  computeServicePriceClp,
  filterMaintenances,
  generateUniqueSaleId,
  normalizeSaleId,
  resolveMaintenancePriceTier,
  verifyPostventaSecondaryCredential,
  type MaintenanceRecord,
} from "@/lib/postventa-logic";

const SAMPLE_CLOSED_QUOTE: NormalizedQuote = {
  id: "PNL-84K29M",
  createdAt: "2026-01-10T12:00:00.000Z",
  installedAt: "2026-02-15T18:00:00.000Z",
  status: "Cerrado",
  notes: "Nota privada interna del vendedor",
  source: "cotizador-interactivo-panelios",
  nombre: "Carolina Vega",
  telefono: "+56911112222",
  email: "carolina@privado.cl",
  ownerRelation: "Dueño/a",
  comuna: "Ñuñoa",
  direccion: "Calle Secreta 445",
  utility: "Enel",
  coordinates: { lat: -33.45, lng: -70.6 },
  sistema: "Híbrido",
  techo: "Teja chilena",
  rawTecho: "teja-chilena",
  estetica: 8,
  billClp: 120000,
  kwhMonth: 480,
  panels: 10,
  panelWatts: 580,
  panelType: "Tier 1 Monocristalino 580W",
  kwp: 5.8,
  estKwhMonth: 730,
  inverterLabel: "Inversor Híbrido 8 kW",
  batteryCount: 2,
  batteryKwh: 12,
  totalCostClp: 7936000,
  monthlyBenefitClp: 120000,
  annualSavingsClp: 1440000,
  surplusClpMonth: 0,
  paybackYears: 5.5,
};

describe("postventa-logic", () => {
  it("calcula los 3 tramos de mantención preventiva ($100k/$135k/$170k) y $15.000 para visita técnica", () => {
    expect(computeMaintenancePriceClp(1)).toBe(100_000);
    expect(computeMaintenancePriceClp(8)).toBe(100_000);
    expect(resolveMaintenancePriceTier(8).label).toBe("1–8 paneles");

    expect(computeMaintenancePriceClp(9)).toBe(135_000);
    expect(computeMaintenancePriceClp(14)).toBe(135_000);
    expect(resolveMaintenancePriceTier(10).label).toBe("9–14 paneles");

    expect(computeMaintenancePriceClp(15)).toBe(170_000);
    expect(computeMaintenancePriceClp(20)).toBe(170_000);
    expect(resolveMaintenancePriceTier(18).label).toBe("15–20 paneles");

    expect(TECHNICAL_VISIT_PRICE_CLP).toBe(15_000);
    expect(
      computeServicePriceClp("Visita de Revisión Técnica", 10),
    ).toBe(15_000);
    expect(
      computeServicePriceClp("Mantención Preventiva Completa", 10),
    ).toBe(135_000);
  });

  it("genera códigos únicos PNL-XXXXXX de 6 caracteres sin ambiguos evitando colisiones", () => {
    const existing = new Set(["PNL-222222"]);
    let callCount = 0;
    const fakeRandom = (size: number) => {
      callCount += 1;
      const fill = callCount === 1 ? 0 : 1;
      return new Uint8Array(size).fill(fill);
    };

    const generated = generateUniqueSaleId(existing, fakeRandom);
    expect(generated).toBe("PNL-333333");
    expect(generated).toMatch(/^PNL-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/);
    expect(normalizeSaleId("  pnl-84k29m ")).toBe("PNL-84K29M");
  });

  it("verifica la credencial secundaria aceptando correo exacto o últimos 4 dígitos del teléfono", () => {
    expect(
      verifyPostventaSecondaryCredential(
        SAMPLE_CLOSED_QUOTE,
        "CAROLINA@PRIVADO.CL",
      ),
    ).toBe(true);
    expect(
      verifyPostventaSecondaryCredential(SAMPLE_CLOSED_QUOTE, "2222"),
    ).toBe(true);
    expect(
      verifyPostventaSecondaryCredential(SAMPLE_CLOSED_QUOTE, "+56 9 1111-2222"),
    ).toBe(true);
    expect(
      verifyPostventaSecondaryCredential(SAMPLE_CLOSED_QUOTE, "9999"),
    ).toBe(false);
    expect(
      verifyPostventaSecondaryCredential(SAMPLE_CLOSED_QUOTE, "otro@correo.cl"),
    ).toBe(false);
  });

  it("construye la ficha pública de Postventa con detalle técnico y sin exponer teléfono, correo, dirección ni notas privadas", () => {
    const maintenances: MaintenanceRecord[] = [
      {
        id: "MNT-001",
        saleId: "PNL-84K29M",
        clientName: "Carolina Vega",
        comuna: "Ñuñoa",
        sistema: "Híbrido",
        panels: 10,
        type: MAINTENANCE_TYPES[0],
        status: "Realizada",
        estimatedPriceClp: 135_000,
        preferredDate: "2026-08-10",
        clientNotes: "",
        adminNotes: "Nota interna admin",
        createdAt: "2026-08-01T10:00:00.000Z",
        completedAt: "2026-08-12T15:00:00.000Z",
      },
      {
        id: "MNT-002",
        saleId: "PNL-84K29M",
        clientName: "Carolina Vega",
        comuna: "Ñuñoa",
        sistema: "Híbrido",
        panels: 10,
        type: MAINTENANCE_TYPES[1],
        status: "Solicitada",
        estimatedPriceClp: 15_000,
        preferredDate: "2026-12-28",
        clientNotes: "Revisar app",
        adminNotes: "",
        createdAt: "2026-12-20T10:00:00.000Z",
        completedAt: null,
      },
    ];

    const portal = buildPublicPostventaPortalRecord(
      SAMPLE_CLOSED_QUOTE,
      maintenances,
      new Date("2026-12-21T12:00:00.000Z"),
    );

    expect(portal.saleId).toBe("PNL-84K29M");
    expect(portal.clientName).toBe("Carolina Vega");
    expect(portal.installedAt).toBe("2026-02-15T18:00:00.000Z");
    expect(portal.panels).toBe(10);
    expect(portal.panelWatts).toBe(580);
    expect(portal.inverterLabel).toBe("Inversor Híbrido 8 kW");
    expect(portal.batteryCount).toBe(2);
    expect(portal.batteryKwh).toBe(12);
    expect(portal.estKwhMonth).toBe(730);
    expect(portal.techo).toBe("Teja chilena");
    expect(portal.utility).toBe("Enel");
    expect(portal.maintenancePriceClp).toBe(135_000);
    expect(portal.technicalVisitPriceClp).toBe(15_000);
    expect(portal.lastMaintenance).toEqual({
      id: "MNT-001",
      type: "Mantención Preventiva Completa",
      completedAt: "2026-08-12T15:00:00.000Z",
    });
    expect(portal.activeRequests).toHaveLength(1);
    expect(portal.health.status).toBe("al-dia");

    const serialized = JSON.stringify(portal);
    expect(serialized).not.toContain("+56911112222");
    expect(serialized).not.toContain("carolina@privado.cl");
    expect(serialized).not.toContain("Calle Secreta 445");
    expect(serialized).not.toContain("Nota privada interna");
    expect(serialized).not.toContain("Nota interna admin");
  });

  it("recomienda mantención preventiva cuando han pasado >= 12 meses y calcula filtros/estadísticas de mantenciones", () => {
    const overdue = computeMaintenanceHealth(
      "2025-01-01T00:00:00.000Z",
      null,
      new Date("2026-06-01T00:00:00.000Z"),
    );
    expect(overdue.status).toBe("recomendada");

    const records: MaintenanceRecord[] = [
      {
        id: "MNT-1",
        saleId: "PNL-84K29M",
        clientName: "Carolina Vega",
        comuna: "Ñuñoa",
        sistema: "Híbrido",
        panels: 10,
        type: MAINTENANCE_TYPES[0],
        status: "Solicitada",
        estimatedPriceClp: 135_000,
        preferredDate: null,
        clientNotes: "",
        adminNotes: "",
        createdAt: "2026-12-20T10:00:00.000Z",
        completedAt: null,
      },
      {
        id: "MNT-2",
        saleId: "PNL-99A11B",
        clientName: "Pedro Ruiz",
        comuna: "Maipú",
        sistema: "On-Grid",
        panels: 6,
        type: MAINTENANCE_TYPES[1],
        status: "Realizada",
        estimatedPriceClp: 15_000,
        preferredDate: null,
        clientNotes: "",
        adminNotes: "",
        createdAt: "2026-11-10T10:00:00.000Z",
        completedAt: "2026-11-15T15:00:00.000Z",
      },
    ];

    const stats = computeMaintenanceStats(records);
    expect(stats.total).toBe(2);
    expect(stats.pendingCount).toBe(1);
    expect(stats.completedCount).toBe(1);
    expect(stats.estimatedRevenueClp).toBe(150_000);

    expect(filterMaintenances(records, { status: "Solicitada" })).toHaveLength(1);
    expect(filterMaintenances(records, { query: "maipú" })).toHaveLength(1);
  });
});
