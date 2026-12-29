// @vitest-environment node
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LEAD_STATUSES } from "@/lib/admin-types";
import { createDefaultPlatformConfig } from "@/lib/admin-config-logic";
import {
  readRawQuotes,
  writePlatformConfig,
  writeRawQuotes,
} from "@/lib/server/admin-storage";
import {
  ADMIN_SESSION_COOKIE_NAME,
  DEFAULT_DEV_ADMIN_EMAIL,
  DEFAULT_DEV_ADMIN_PASSWORD,
  DEFAULT_DEV_SUPERADMIN_EMAIL,
  DEFAULT_DEV_SUPERADMIN_PASSWORD,
  authenticateWithCredentials,
} from "@/lib/server/admin-auth";
import * as cotizacionesRoute from "@/app/api/cotizaciones/route";

const cookieJar = new Map<string, string>();

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) => {
      const value = cookieJar.get(name);
      return value ? { name, value } : undefined;
    },
    set: (name: string, value: string) => {
      cookieJar.set(name, value);
    },
    delete: (name: string) => {
      cookieJar.delete(name);
    },
  })),
}));

let tempDir = "";
let previousDataDir: string | undefined;

async function loginAs(email: string, password: string) {
  const result = await authenticateWithCredentials({ email, password });
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error("Failed test login");
  cookieJar.set(ADMIN_SESSION_COOKIE_NAME, result.token);
  return result;
}

beforeEach(async () => {
  cookieJar.clear();
  previousDataDir = process.env.PANELIOS_DATA_DIR;
  tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "panelios-quotes-api-"));
  process.env.PANELIOS_DATA_DIR = tempDir;
});

afterEach(async () => {
  cookieJar.clear();
  if (previousDataDir === undefined) {
    delete process.env.PANELIOS_DATA_DIR;
  } else {
    process.env.PANELIOS_DATA_DIR = previousDataDir;
  }
  if (tempDir) {
    await fs.rm(tempDir, { recursive: true, force: true });
    tempDir = "";
  }
});

describe("API /api/cotizaciones — protección, estado Nuevo y configuración en vivo (RF-4, RF-17, RF-28, RF-29, CL-1, CL-6, CL-7)", () => {
  it("declara runtime nodejs y dynamic force-dynamic para evitar caché", () => {
    expect(cotizacionesRoute.runtime).toBe("nodejs");
    expect(cotizacionesRoute.dynamic).toBe("force-dynamic");
  });

  describe("GET /api/cotizaciones", () => {
    it("responde 401 sin sesión autenticada y no expone cotizaciones almacenadas (RF-4, CL-1)", async () => {
      await writeRawQuotes([
        {
          id: "PNL-1700000000001",
          createdAt: "2026-12-01T10:00:00.000Z",
          status: "Nuevo",
          contacto: { nombre: "Cliente Privado", email: "privado@ejemplo.cl" },
        },
      ]);

      const response = await cotizacionesRoute.GET();
      expect(response.status).toBe(401);
      expect(response.headers.get("cache-control")).toContain("no-store");

      const data = await response.json();
      expect(data.ok).toBe(false);
      expect(data.quotes).toBeUndefined();
      expect(JSON.stringify(data)).not.toContain("Cliente Privado");
    });

    it("retorna los 5 estados oficiales y cotizaciones normalizadas en orden inverso para Admin y Super Admin (RF-17)", async () => {
      await writeRawQuotes([
        {
          id: "SW-1700000000001",
          createdAt: "2026-10-01T10:00:00.000Z",
          status: "Aún sin contactar",
          sistema: "On-Grid",
          techo: "teja",
          nombre: "Cliente Heredado",
          email: "heredado@ejemplo.cl",
          telefono: "+56911112222",
        },
        {
          id: "PNL-1700000000002",
          createdAt: "2026-12-05T15:00:00.000Z",
          status: "Contacto realizado",
          sistema: "Híbrido",
          techo: "zinc",
          ubicacion: {
            comuna: "Las Condes",
            address: "Av. Apoquindo 4500",
            utility: "Enel",
            lat: -33.4117,
            lng: -70.5669,
          },
          contacto: {
            nombre: "Cliente Reciente",
            email: "reciente@ejemplo.cl",
            telefono: "+56988887777",
          },
        },
      ]);

      await loginAs(DEFAULT_DEV_ADMIN_EMAIL, DEFAULT_DEV_ADMIN_PASSWORD);

      const adminRes = await cotizacionesRoute.GET();
      expect(adminRes.status).toBe(200);
      expect(adminRes.headers.get("cache-control")).toContain("no-store");

      const adminData = await adminRes.json();
      expect(adminData.statuses).toEqual([...LEAD_STATUSES]);
      expect(adminData.total).toBe(2);
      expect(adminData.quotes).toHaveLength(2);
      expect(adminData.quotes[0].id).toBe("PNL-1700000000002");
      expect(adminData.quotes[0].status).toBe("Contactado");
      expect(adminData.quotes[0].techo).toBe("Zinc metálico");
      expect(adminData.quotes[1].id).toBe("SW-1700000000001");
      expect(adminData.quotes[1].status).toBe("Nuevo");
      expect(adminData.quotes[1].techo).toBe("Otro / sin especificar");
      expect(adminData.quotes[1].utility).toBe("Sin especificar");

      // Super Admin también tiene acceso
      cookieJar.clear();
      await loginAs(
        DEFAULT_DEV_SUPERADMIN_EMAIL,
        DEFAULT_DEV_SUPERADMIN_PASSWORD
      );
      const superRes = await cotizacionesRoute.GET();
      expect(superRes.status).toBe(200);
    });
  });

  describe("POST /api/cotizaciones", () => {
    const sampleQuotePayload = {
      source: "cotizador-interactivo-panelios",
      owner: "owner",
      ubicacion: {
        comuna: "Las Condes",
        address: "Camino El Alba 9450",
        lat: -33.4117,
        lng: -70.5669,
        utility: "Enel",
      },
      consumo: {
        billMode: "clp",
        billClp: 100000,
        kwhMonth: 406,
      },
      sistema: "Híbrido",
      techo: "teja-asfaltica",
      estetica: 8,
      calculo: {
        panels: 1,
        panelWatts: 445,
        panelType: "Full Black 445W",
        kwp: 0.445,
        estKwhMonth: 56,
        inverterLabel: "Inversor Híbrido 3 kW",
        batteryCount: 1,
        batteryKwh: 6,
        totalCostClp: 1,
        monthlyBenefitClp: 1,
        annualSavingsClp: 12,
        surplusClpMonth: 0,
        paybackYears: 1,
      },
      contacto: {
        nombre: "Sofía Rojas",
        telefono: "+56987654321",
        email: "sofia@ejemplo.cl",
      },
    };

    it("genera folio PNL-, fuerza estado Nuevo, recalcula con precios/tarifas en vivo y guarda monto completo aunque showPricesToClient sea false (RF-17, RF-28, CL-7)", async () => {
      const liveConfig = createDefaultPlatformConfig();
      liveConfig.pricing.hybridOffGridPricePerKwp = 1000000;
      liveConfig.pricing.batteryPriceClp = 1500000;
      liveConfig.tariffs.Enel.injectRate = 150;
      liveConfig.switches.showPricesToClient = false;
      await writePlatformConfig(liveConfig);

      const request = new Request("http://localhost/api/cotizaciones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...sampleQuotePayload,
          id: "SW-SPOOFED",
          status: "Cerrado",
        }),
      });

      const response = await cotizacionesRoute.POST(request);
      expect(response.status).toBe(200);
      expect(response.headers.get("cache-control")).toContain("no-store");

      const data = await response.json();
      expect(data.ok).toBe(true);
      expect(data.quote.id).toMatch(/^PNL-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/);
      expect(data.quote.id).not.toMatch(/^SW-/);
      expect(data.quote.status).toBe("Nuevo");
      expect(data.quote.notes).toBe("");
      expect(data.quote.notifyTargets).toMatchObject({
        email: "gmromanivan@gmail.com",
        whatsapp: "+569 65919089",
      });

      // Recalculado en vivo en servidor: billClp=100000 / 246.51 = 405.66 kWh; 585W (76.05 kWh/panel) -> 6 paneles = 3.51 kWp
      // Base: 6 * 1_000_000 = 6_000_000; 1 batería (ceil(3.51/6)=1) = 1_500_000 => 7_500_000
      expect(data.quote.calculo.panels).toBe(6);
      expect(data.quote.calculo.panelWatts).toBe(585);
      expect(data.quote.calculo.kwp).toBeCloseTo(3.51, 3);
      expect(data.quote.calculo.batteryCount).toBe(1);
      expect(data.quote.calculo.totalCostClp).toBe(7500000);
      expect(data.quote.calculo.monthlyBenefitClp).toBeGreaterThan(100000);

      const persisted = await readRawQuotes();
      expect(persisted).toHaveLength(1);
      expect((persisted[0] as Record<string, unknown>).id).toBe(data.quote.id);
      expect((persisted[0] as Record<string, unknown>).status).toBe("Nuevo");
    });

    it("recalcula en servidor el plan de financiamiento enviado ignorando montos manipulados desde el cliente", async () => {
      const liveConfig = createDefaultPlatformConfig();
      liveConfig.pricing.hybridOffGridPricePerKwp = 1000000;
      liveConfig.pricing.batteryPriceClp = 1500000;
      await writePlatformConfig(liveConfig);

      const request = new Request("http://localhost/api/cotizaciones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...sampleQuotePayload,
          financiamiento: {
            paymentMode: "cuotas",
            bankId: "itau",
            installments: 36,
            downPaymentPct: 20,
            monthlyInstallmentClp: 100, // manipulado -> debe ser ignorado
            netMonthlyPayableClp: 0, // manipulado -> debe ser ignorado
          },
        }),
      });

      const response = await cotizacionesRoute.POST(request);
      expect(response.status).toBe(200);
      const data = await response.json();
      // Total recalculado = 7.500.000; pie 20% = 1.500.000; financiado = 6.000.000; 36 cuotas = 166.667; neto = 166.667 - 100.000 = 66.667
      expect(data.quote.financiamiento).toMatchObject({
        paymentMode: "cuotas",
        bankId: "itau",
        bankName: "Banco Itaú",
        installments: 36,
        downPaymentPct: 20,
        downPaymentClp: 1500000,
        financedAmountClp: 6000000,
        monthlyInstallmentClp: 166667,
        netMonthlyPayableClp: 66667,
      });
    });

    it("rechaza con 503 cuando cotizadorActive está desactivado y no persiste cotización (RF-29, CL-6)", async () => {
      const pausedConfig = createDefaultPlatformConfig();
      pausedConfig.switches.cotizadorActive = false;
      await writePlatformConfig(pausedConfig);

      const request = new Request("http://localhost/api/cotizaciones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sampleQuotePayload),
      });

      const response = await cotizacionesRoute.POST(request);
      expect(response.status).toBe(503);

      const data = await response.json();
      expect(data.ok).toBe(false);
      expect(data.error).toMatch(/disponible|paus/i);
      expect(await readRawQuotes()).toHaveLength(0);
    });

    it("rechaza con 503 cuando maintenanceMode está activo incluso si cotizadorActive es true (RF-29, CL-6)", async () => {
      const maintConfig = createDefaultPlatformConfig();
      maintConfig.switches.cotizadorActive = true;
      maintConfig.switches.maintenanceMode = true;
      await writePlatformConfig(maintConfig);

      const request = new Request("http://localhost/api/cotizaciones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sampleQuotePayload),
      });

      const response = await cotizacionesRoute.POST(request);
      expect(response.status).toBe(503);

      const data = await response.json();
      expect(data.ok).toBe(false);
      expect(await readRawQuotes()).toHaveLength(0);
    });

    it("responde HTTP 400 con ok: false cuando el cuerpo JSON es inválido", async () => {
      const request = new Request("http://localhost/api/cotizaciones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{invalid-json",
      });

      const response = await cotizacionesRoute.POST(request);
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.ok).toBe(false);
      expect(typeof data.error).toBe("string");
      expect(data.error.length).toBeGreaterThan(0);
    });
  });
});
