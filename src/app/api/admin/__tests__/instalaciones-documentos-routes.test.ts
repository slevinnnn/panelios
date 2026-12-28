import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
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

import {
  PATCH as patchDocument,
  POST as uploadDocument,
} from "@/app/api/admin/instalaciones/[id]/documentos/route";
import {
  DELETE as deleteDocumentFile,
  GET as getDocumentFile,
} from "@/app/api/admin/instalaciones/[id]/documentos/[fileId]/route";

describe("API Documentos del cliente en Instalaciones (subida, descarga, reenvío, eliminación)", () => {
  let tmpDir: string;
  const originalDataDir = process.env.PANELIOS_DATA_DIR;

  async function loginAsAdmin() {
    const auth = await authenticateWithCredentials({
      email: DEFAULT_DEV_ADMIN_EMAIL,
      password: DEFAULT_DEV_ADMIN_PASSWORD,
    });
    expect(auth.ok).toBe(true);
    if (auth.ok) {
      cookieJar.set(ADMIN_SESSION_COOKIE_NAME, auth.token);
    }
  }

  beforeEach(async () => {
    cookieJar.clear();
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "panelios-docs-"));
    process.env.PANELIOS_DATA_DIR = tmpDir;

    await writeRawQuotes([
      {
        id: "PNL-2026-8801",
        createdAt: "2026-12-26T10:00:00.000Z",
        status: "Cerrado",
        notes: "",
        sistema: "Híbrido",
        techo: "teja-chilena",
        ubicacion: {
          comuna: "Providencia",
          address: "Av. Pocuro 1234",
          utility: "Enel",
        },
        contacto: {
          nombre: "Andrés Muñoz",
          telefono: "+56 9 9123 4567",
          email: "andres@example.com",
        },
        finalProposal: {
          status: "final",
          stage: "En instalación",
          finalCostClp: 6800000,
          paymentMethod: "Transferencia bancaria (10 % dcto · 75 % / 25 %)",
          validityDays: 15,
          scopeNotes: "",
          origin: "cotizador",
          createdAt: "2026-12-26T12:00:00.000Z",
          updatedAt: "2026-12-26T12:00:00.000Z",
          updatedByName: "Admin",
        },
      },
    ]);
  });

  afterEach(async () => {
    process.env.PANELIOS_DATA_DIR = originalDataDir;
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => undefined);
  });

  it("rechaza peticiones sin sesión activa con 401", async () => {
    const fd = new FormData();
    fd.append("docKey", "cedula_identidad");
    fd.append(
      "file",
      new File([new Uint8Array([1, 2, 3])], "cedula.jpg", {
        type: "image/jpeg",
      }),
    );

    const res = await uploadDocument(
      new Request("http://localhost/api/admin/instalaciones/PNL-2026-8801/documentos", {
        method: "POST",
        body: fd,
      }),
      { params: Promise.resolve({ id: "PNL-2026-8801" }) },
    );
    expect(res.status).toBe(401);
  });

  it("permite subir hasta 2 archivos (frente y reverso), descargarlos de forma privada, marcar 'No cumple' con motivo y eliminar archivos", async () => {
    await loginAsAdmin();

    // 1. Subir cara frontal de la cédula
    const fd1 = new FormData();
    fd1.append("docKey", "cedula_identidad");
    fd1.append(
      "file",
      new File([new Uint8Array([10, 20, 30, 40])], "cedula-frente.jpg", {
        type: "image/jpeg",
      }),
    );

    const upload1Res = await uploadDocument(
      new Request("http://localhost/api/admin/instalaciones/PNL-2026-8801/documentos", {
        method: "POST",
        body: fd1,
      }),
      { params: Promise.resolve({ id: "PNL-2026-8801" }) },
    );
    expect(upload1Res.status).toBe(201);
    const upload1Body = (await upload1Res.json()) as {
      ok: boolean;
      quote: NormalizedQuote;
      file: { id: string; fileName: string };
    };
    expect(upload1Body.ok).toBe(true);
    expect(upload1Body.quote.installationDocuments?.cedula_identidad.status).toBe(
      "uploaded",
    );
    expect(upload1Body.quote.installationDocuments?.cedula_identidad.files).toHaveLength(
      1,
    );
    expect(
      upload1Body.quote.activityLog?.some((a) => a.type === "documents_updated"),
    ).toBe(true);

    // 2. Subir cara trasera (2do archivo permitido)
    const fd2 = new FormData();
    fd2.append("docKey", "cedula_identidad");
    fd2.append(
      "file",
      new File([new Uint8Array([50, 60, 70])], "cedula-reverso.jpg", {
        type: "image/jpeg",
      }),
    );
    const upload2Res = await uploadDocument(
      new Request("http://localhost/api/admin/instalaciones/PNL-2026-8801/documentos", {
        method: "POST",
        body: fd2,
      }),
      { params: Promise.resolve({ id: "PNL-2026-8801" }) },
    );
    expect(upload2Res.status).toBe(201);

    // 3. Intentar subir 3er archivo -> 400
    const fd3 = new FormData();
    fd3.append("docKey", "cedula_identidad");
    fd3.append(
      "file",
      new File([new Uint8Array([1, 2])], "extra.jpg", { type: "image/jpeg" }),
    );
    const upload3Res = await uploadDocument(
      new Request("http://localhost/api/admin/instalaciones/PNL-2026-8801/documentos", {
        method: "POST",
        body: fd3,
      }),
      { params: Promise.resolve({ id: "PNL-2026-8801" }) },
    );
    expect(upload3Res.status).toBe(400);

    // 4. Descargar archivo subido
    const dlRes = await getDocumentFile(
      new Request(
        `http://localhost/api/admin/instalaciones/PNL-2026-8801/documentos/${upload1Body.file.id}`,
      ),
      {
        params: Promise.resolve({
          id: "PNL-2026-8801",
          fileId: upload1Body.file.id,
        }),
      },
    );
    expect(dlRes.status).toBe(200);
    expect(dlRes.headers.get("Content-Type")).toBe("image/jpeg");
    const dlBytes = new Uint8Array(await dlRes.arrayBuffer());
    expect(Array.from(dlBytes)).toEqual([10, 20, 30, 40]);

    // 5. Marcar como "No cumple · Reenviar" con motivo
    const patchRes = await patchDocument(
      new Request("http://localhost/api/admin/instalaciones/PNL-2026-8801/documentos", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "mark_resubmit",
          docKey: "cedula_identidad",
          reason: "Reverso salió borroso",
        }),
      }),
      { params: Promise.resolve({ id: "PNL-2026-8801" }) },
    );
    expect(patchRes.status).toBe(200);
    const patchBody = (await patchRes.json()) as {
      ok: boolean;
      quote: NormalizedQuote;
    };
    expect(patchBody.quote.installationDocuments?.cedula_identidad.status).toBe(
      "needs_resubmission",
    );
    expect(
      patchBody.quote.installationDocuments?.cedula_identidad.rejectionReason,
    ).toBe("Reverso salió borroso");

    // 6. Volver a marcar conforme
    const validRes = await patchDocument(
      new Request("http://localhost/api/admin/instalaciones/PNL-2026-8801/documentos", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "mark_valid",
          docKey: "cedula_identidad",
        }),
      }),
      { params: Promise.resolve({ id: "PNL-2026-8801" }) },
    );
    expect(validRes.status).toBe(200);
    const validBody = (await validRes.json()) as {
      ok: boolean;
      quote: NormalizedQuote;
    };
    expect(validBody.quote.installationDocuments?.cedula_identidad.status).toBe(
      "uploaded",
    );

    // 7. Eliminar ambos archivos -> vuelve a pending
    const del1 = await deleteDocumentFile(
      new Request(
        `http://localhost/api/admin/instalaciones/PNL-2026-8801/documentos/${upload1Body.file.id}`,
        { method: "DELETE" },
      ),
      {
        params: Promise.resolve({
          id: "PNL-2026-8801",
          fileId: upload1Body.file.id,
        }),
      },
    );
    expect(del1.status).toBe(200);
    const del1Body = (await del1.json()) as { quote: NormalizedQuote };
    const remainingId =
      del1Body.quote.installationDocuments!.cedula_identidad.files[0].id;

    const del2 = await deleteDocumentFile(
      new Request(
        `http://localhost/api/admin/instalaciones/PNL-2026-8801/documentos/${remainingId}`,
        { method: "DELETE" },
      ),
      {
        params: Promise.resolve({
          id: "PNL-2026-8801",
          fileId: remainingId,
        }),
      },
    );
    expect(del2.status).toBe(200);
    const del2Body = (await del2.json()) as { quote: NormalizedQuote };
    expect(del2Body.quote.installationDocuments?.cedula_identidad.status).toBe(
      "pending",
    );
    expect(del2Body.quote.installationDocuments?.cedula_identidad.files).toHaveLength(
      0,
    );
  });
});
