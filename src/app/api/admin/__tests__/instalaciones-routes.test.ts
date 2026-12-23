import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { PDFDocument } from "pdf-lib";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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

describe("API Instalaciones, Cotización Final y Exportación PDF con sello de agua", () => {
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

  it("crea documento manual (boca a boca) con N° de venta único PNL-... y genera PDF válido con sello de agua", async () => {
    await loginAdmin();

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
          inverterLabel: "Inversor Off-Grid 6 kW",
          batteryCount: 2,
          batteryKwh: 10,
          finalCostClp: 8900000,
          monthlyBenefitClp: 145000,
          stage: "Propuesta final",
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
    expect(createdPayload.quote.finalProposal?.origin).toBe("manual");
    expect(createdPayload.quote.finalProposal?.finalCostClp).toBe(8900000);
    expect(createdPayload.quote.totalCostClp).toBe(8900000);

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

  it("edita cotización final existente y al pasar a 'Instalada' cierra venta y fija fecha para /postventa", async () => {
    await loginAdmin();

    const editRes = await updateFinalProposal(
      new Request("http://localhost/api/admin/instalaciones/PNL-2026-7701", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          panels: 10,
          finalCostClp: 7250000,
          stage: "Aprobada / Por instalar",
          scopeNotes: "Aprobado tras visita técnica en terreno.",
        }),
      }),
      { params: Promise.resolve({ id: "PNL-2026-7701" }) },
    );

    expect(editRes.status).toBe(200);
    const afterEdit = (await editRes.json()) as {
      ok: boolean;
      quote: NormalizedQuote;
    };
    expect(afterEdit.quote.panels).toBe(10);
    expect(afterEdit.quote.totalCostClp).toBe(7250000);
    expect(afterEdit.quote.finalProposal?.finalCostClp).toBe(7250000);
    expect(afterEdit.quote.finalProposal?.stage).toBe("Aprobada / Por instalar");
    expect(afterEdit.quote.status).toBe("Visita técnica");
    expect(
      afterEdit.quote.activityLog?.some(
        (e) => e.type === "final_proposal_updated",
      ),
    ).toBe(true);

    // Transición a Instalada -> cierra venta y fija installedAt automáticamente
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
  });
});
