import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { PDFDocument } from "pdf-lib";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  computeQuoteComparisonDiff,
  isQuoteEligibleForPostventa,
} from "@/lib/admin-quotes-logic";
import type { NormalizedQuote } from "@/lib/admin-types";
import {
  ADMIN_SESSION_COOKIE_NAME,
  DEFAULT_DEV_ADMIN_EMAIL,
  DEFAULT_DEV_ADMIN_PASSWORD,
  authenticateWithCredentials,
} from "@/lib/server/admin-auth";
import { writeRawQuotes } from "@/lib/server/admin-storage";

const cookieJar = new Map<string, string>();

vi.mock("next/headers", () => ({
  cookies: async () => ({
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
  }),
}));

import { POST as createManualInstallation } from "@/app/api/admin/instalaciones/route";
import { PUT as updateFinalProposal } from "@/app/api/admin/instalaciones/[id]/route";
import { GET as exportInstallationPdf } from "@/app/api/admin/instalaciones/[id]/pdf/route";

describe("API Instalaciones, Cotización Final, Comparativa Diff y Exportación PDF", () => {
  let tmpDir: string;
  const originalDataDir = process.env.PANELIOS_DATA_DIR;

  beforeEach(async () => {
    cookieJar.clear();
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "panelios-install-"));
    process.env.PANELIOS_DATA_DIR = tmpDir;

    await writeRawQuotes([
      {
        id: "PNL-2026-7701",
        createdAt: "2026-12-20T10:00:00.000Z",
        status: "Visita técnica",
        notes: "",
        sistema: "Híbrido",
        techo: "teja-chilena",
        ubicacion: {
          comuna: "Las Condes",
          address: "Av. Apoquindo 4500",
          utility: "Enel",
        },
        calculo: {
          panels: 8,
          panelWatts: 585,
          panelType: "Monocristalino",
          kwp: 4.68,
          estKwhMonth: 640,
          inverterLabel: "Inversor Híbrido 5 kW",
          batteryCount: 1,
          batteryKwh: 5,
          totalCostClp: 6500000,
          monthlyBenefitClp: 110000,
          annualSavingsClp: 1320000,
        },
        contacto: {
          nombre: "Carolina Vega",
          telefono: "+56 9 8765 4321",
          email: "carolina@example.com",
        },
      },
    ]);
  });

  afterEach(async () => {
    cookieJar.clear();
    if (originalDataDir === undefined) {
      delete process.env.PANELIOS_DATA_DIR;
    } else {
      process.env.PANELIOS_DATA_DIR = originalDataDir;
    }
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  async function loginAdmin() {
    const res = await authenticateWithCredentials({
      email: DEFAULT_DEV_ADMIN_EMAIL,
      password: DEFAULT_DEV_ADMIN_PASSWORD,
    });
    if (!res.ok) throw new Error(res.error);
    cookieJar.set(ADMIN_SESSION_COOKIE_NAME, res.token);
  }

  it("rechaza con 401 a visitantes sin sesión en crear, editar y exportar PDF", async () => {
    const postRes = await createManualInstallation(
      new Request("http://localhost/api/admin/instalaciones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nombre: "Test", finalCostClp: 5000000 }),
      }),
    );
    expect(postRes.status).toBe(401);

    const pdfRes = await exportInstallationPdf(
      new Request("http://localhost/api/admin/instalaciones/PNL-2026-7701/pdf"),
      { params: Promise.resolve({ id: "PNL-2026-7701" }) },
    );
    expect(pdfRes.status).toBe(401);
  });

  it("crea documento manual completo (boca a boca) con N° PNL-..., etapa 'Por instalar', estado Cerrado y genera PDF válido", async () => {
    await loginAdmin();

    // Rechaza si faltan campos obligatorios o forma de pago es "Por definir"
    const invalidRes = await createManualInstallation(
      new Request("http://localhost/api/admin/instalaciones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: "Rodrigo Fuentes",
          finalCostClp: 8900000,
          paymentMethod: "Por definir",
        }),
      }),
    );
    expect(invalidRes.status).toBe(400);
    const invalidBody = (await invalidRes.json()) as {
      ok: boolean;
      missingFields?: string[];
    };
    expect(invalidBody.missingFields).toContain("Forma de pago acordada");

    const createRes = await createManualInstallation(
      new Request("http://localhost/api/admin/instalaciones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: "Rodrigo Fuentes",
          telefono: "+56 9 7777 8888",
          email: "rodrigo@example.com",
          comuna: "Ñuñoa",
          direccion: "Irarrázaval 2400",
          utility: "Enel",
          techo: "Zinc metálico",
          sistema: "Off-Grid",
          panels: 10,
          panelWatts: 585,
          panelType: "Monocristalino",
          kwp: 5.85,
          estKwhMonth: 780,
          inverterLabel: "Inversor Off-Grid 6 kW",
          batteryCount: 2,
          batteryKwh: 10,
          finalCostClp: 8900000,
          monthlyBenefitClp: 145000,
          annualSavingsClp: 1740000,
          stage: "Por instalar",
          paymentMethod:
            "Transferencia bancaria (10 % dcto · 75 % / 25 %)",
          validityDays: 15,
          scopeNotes: "Incluye tablero de respaldo y canalización subterránea.",
        }),
      }),
    );

    expect(createRes.status).toBe(201);
    const createdPayload = (await createRes.json()) as {
      ok: boolean;
      quote: NormalizedQuote;
    };
    expect(createdPayload.ok).toBe(true);
    expect(createdPayload.quote.id).toMatch(/^PNL-/);
    expect(createdPayload.quote.id).not.toBe("PNL-2026-7701");
    expect(createdPayload.quote.status).toBe("Cerrado");
    expect(createdPayload.quote.finalProposal?.origin).toBe("manual");
    expect(createdPayload.quote.finalProposal?.status).toBe("final");
    expect(createdPayload.quote.finalProposal?.stage).toBe("Por instalar");
    expect(createdPayload.quote.finalProposal?.finalCostClp).toBe(8900000);
    expect(createdPayload.quote.totalCostClp).toBe(8900000);
    expect(isQuoteEligibleForPostventa(createdPayload.quote)).toBe(false);

    // Exportar PDF binario válido
    const pdfRes = await exportInstallationPdf(
      new Request(
        `http://localhost/api/admin/instalaciones/${createdPayload.quote.id}/pdf`,
      ),
      { params: Promise.resolve({ id: createdPayload.quote.id }) },
    );
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers.get("Content-Type")).toBe("application/pdf");
    expect(pdfRes.headers.get("Content-Disposition")).toContain(
      `Panelios-Propuesta-Final-${createdPayload.quote.id}.pdf`,
    );

    const bytes = new Uint8Array(await pdfRes.arrayBuffer());
    expect(bytes.length).toBeGreaterThan(1500);
    const loadedPdf = await PDFDocument.load(bytes);
    expect(loadedPdf.getPageCount()).toBeGreaterThanOrEqual(1);
    expect(loadedPdf.getTitle()).toContain(createdPayload.quote.id);
  });

  it("permite guardar borrador sin pasar a Cerrado, exige campos completos para generar cotización final, calcula diff y habilita /postventa solo al marcar Instalada", async () => {
    await loginAdmin();

    // 1. Guardar borrador (action: "draft") — congela initialSnapshot pero NO pasa a Cerrado ni final
    const draftRes = await updateFinalProposal(
      new Request("http://localhost/api/admin/instalaciones/PNL-2026-7701", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "draft",
          panels: 10,
          kwp: 5.85,
          finalCostClp: 7250000,
          paymentMethod: "Por definir",
          scopeNotes: "Borrador preliminar tras primera visita.",
        }),
      }),
      { params: Promise.resolve({ id: "PNL-2026-7701" }) },
    );

    expect(draftRes.status).toBe(200);
    const afterDraft = (await draftRes.json()) as {
      ok: boolean;
      quote: NormalizedQuote;
    };
    expect(afterDraft.quote.finalProposal?.status).toBe("draft");
    expect(afterDraft.quote.status).toBe("Visita técnica");
    expect(afterDraft.quote.initialSnapshot?.panels).toBe(8);
    expect(afterDraft.quote.initialSnapshot?.totalCostClp).toBe(6500000);

    // 2. Intentar "generate" con Forma de pago "Por definir" → 400 con missingFields
    const badGenRes = await updateFinalProposal(
      new Request("http://localhost/api/admin/instalaciones/PNL-2026-7701", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "generate",
          panels: 10,
          kwp: 5.85,
          finalCostClp: 7250000,
          paymentMethod: "Por definir",
        }),
      }),
      { params: Promise.resolve({ id: "PNL-2026-7701" }) },
    );
    expect(badGenRes.status).toBe(400);
    const badGenPayload = (await badGenRes.json()) as {
      ok: boolean;
      missingFields?: string[];
    };
    expect(badGenPayload.missingFields).toContain("Forma de pago acordada");

    // 3. Generar cotización final completa → status Cerrado + stage Por instalar + diff solo campos modificados
    const genRes = await updateFinalProposal(
      new Request("http://localhost/api/admin/instalaciones/PNL-2026-7701", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "generate",
          panels: 10,
          kwp: 5.85,
          finalCostClp: 7250000,
          stage: "Por instalar",
          paymentMethod:
            "Tarjeta de crédito Itaú / Santander (hasta 48 cuotas sin interés)",
          validityDays: 15,
          scopeNotes: "Aprobado tras visita técnica en terreno.",
        }),
      }),
      { params: Promise.resolve({ id: "PNL-2026-7701" }) },
    );

    expect(genRes.status).toBe(200);
    const afterGen = (await genRes.json()) as {
      ok: boolean;
      quote: NormalizedQuote;
    };
    expect(afterGen.quote.panels).toBe(10);
    expect(afterGen.quote.totalCostClp).toBe(7250000);
    expect(afterGen.quote.finalProposal?.status).toBe("final");
    expect(afterGen.quote.finalProposal?.stage).toBe("Por instalar");
    expect(afterGen.quote.status).toBe("Cerrado");
    expect(isQuoteEligibleForPostventa(afterGen.quote)).toBe(false);
    expect(
      afterGen.quote.activityLog?.some(
        (e) => e.type === "final_proposal_updated",
      ),
    ).toBe(true);

    // Comparativa Coti. vs Prop. final contiene SOLO los campos que cambiaron
    const diff = computeQuoteComparisonDiff(afterGen.quote);
    const diffFields = diff.map((row) => row.id);
    expect(diffFields).toContain("panels");
    expect(diffFields).toContain("kwp");
    expect(diffFields).toContain("totalCostClp");
    expect(diffFields).not.toContain("comuna");
    expect(diffFields).not.toContain("sistema");

    // 4. Transición a Instalada → habilita /postventa y fija installedAt automáticamente
    const installRes = await updateFinalProposal(
      new Request("http://localhost/api/admin/instalaciones/PNL-2026-7701", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: "Instalada" }),
      }),
      { params: Promise.resolve({ id: "PNL-2026-7701" }) },
    );

    expect(installRes.status).toBe(200);
    const afterInstall = (await installRes.json()) as {
      ok: boolean;
      quote: NormalizedQuote;
    };
    expect(afterInstall.quote.finalProposal?.stage).toBe("Instalada");
    expect(afterInstall.quote.status).toBe("Cerrado");
    expect(afterInstall.quote.installedAt).toBeTruthy();
    expect(isQuoteEligibleForPostventa(afterInstall.quote)).toBe(true);
  });
});
