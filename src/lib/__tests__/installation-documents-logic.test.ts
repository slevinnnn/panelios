import { describe, expect, it } from "vitest";
import {
  INSTALLATION_DOCUMENT_DEFINITIONS,
  MAX_DOCUMENT_FILE_SIZE_BYTES,
  buildDocumentResubmissionWhatsappMessage,
  buildDocumentResubmissionWhatsappUrl,
  createEmptyInstallationDocuments,
  formatDocumentFileSize,
  normalizeInstallationDocuments,
  summarizeInstallationDocuments,
  validateDocumentUploadMeta,
} from "@/lib/installation-documents-logic";

describe("installation-documents-logic", () => {
  it("expone los 5 documentos obligatorios de instalación en orden y calcula el resumen", () => {
    expect(INSTALLATION_DOCUMENT_DEFINITIONS).toHaveLength(5);
    expect(INSTALLATION_DOCUMENT_DEFINITIONS.map((d) => d.key)).toEqual([
      "cedula_identidad",
      "boleta_electrica",
      "dominio_propiedad",
      "poder_mandato",
      "contrato_netbilling",
    ]);

    const empty = createEmptyInstallationDocuments();
    expect(summarizeInstallationDocuments(empty)).toEqual({
      total: 5,
      uploadedCount: 0,
      needsResubmissionCount: 0,
      pendingCount: 5,
      completionPct: 0,
    });

    const normalized = normalizeInstallationDocuments({
      cedula_identidad: {
        key: "cedula_identidad",
        status: "uploaded",
        files: [
          {
            id: "f1",
            fileName: "cedula-frente.jpg",
            storagePath: "PNL-1/cedula_identidad/f1.jpg",
            mimeType: "image/jpeg",
            sizeBytes: 340_000,
            uploadedAt: "2026-12-28T01:00:00.000Z",
            uploadedByName: "Daniel",
          },
          {
            id: "f2",
            fileName: "cedula-reverso.jpg",
            storagePath: "PNL-1/cedula_identidad/f2.jpg",
            mimeType: "image/jpeg",
            sizeBytes: 310_000,
            uploadedAt: "2026-12-28T01:01:00.000Z",
            uploadedByName: "Daniel",
          },
        ],
      },
      boleta_electrica: {
        key: "boleta_electrica",
        status: "needs_resubmission",
        rejectionReason: "Boleta de hace 6 meses, se necesita la última",
        files: [],
      },
    });

    expect(normalized.cedula_identidad.files).toHaveLength(2);
    expect(normalized.boleta_electrica.status).toBe("needs_resubmission");
    expect(normalized.boleta_electrica.rejectionReason).toBe(
      "Boleta de hace 6 meses, se necesita la última",
    );

    expect(summarizeInstallationDocuments(normalized)).toEqual({
      total: 5,
      uploadedCount: 1,
      needsResubmissionCount: 1,
      pendingCount: 3,
      completionPct: 20,
    });
  });

  it("valida formatos permitidos, tope de 10 MB y límite de 2 archivos por documento", () => {
    expect(
      validateDocumentUploadMeta({
        fileName: "Contrato Netbilling.pdf",
        mimeType: "application/pdf",
        sizeBytes: 1_500_000,
        existingFileCount: 0,
      }),
    ).toEqual({
      ok: true,
      mimeType: "application/pdf",
      extension: "pdf",
      safeFileName: "Contrato Netbilling.pdf",
    });

    expect(
      validateDocumentUploadMeta({
        fileName: "script.exe",
        mimeType: "application/octet-stream",
        sizeBytes: 1000,
        existingFileCount: 0,
      }).ok,
    ).toBe(false);

    expect(
      validateDocumentUploadMeta({
        fileName: "foto.jpg",
        mimeType: "image/jpeg",
        sizeBytes: MAX_DOCUMENT_FILE_SIZE_BYTES + 1,
        existingFileCount: 0,
      }).ok,
    ).toBe(false);

    expect(
      validateDocumentUploadMeta({
        fileName: "tercera-cara.jpg",
        mimeType: "image/jpeg",
        sizeBytes: 500_000,
        existingFileCount: 2,
      }).ok,
    ).toBe(false);
  });

  it("construye el mensaje de reenvío natural para WhatsApp usando el motivo del trabajador", () => {
    const msg = buildDocumentResubmissionWhatsappMessage({
      clientName: "Camila Rojas",
      workerName: "Daniel Barra",
      docLabel: "Cédula vigente de identidad (ambas caras)",
      reason: "falta la foto del reverso",
    });

    expect(msg).toContain("Hola Camila");
    expect(msg).toContain("Daniel Barra de Panelios");
    expect(msg).toContain("Cédula vigente de identidad (ambas caras)");
    expect(msg).toContain("motivo: falta la foto del reverso");
    expect(msg.toLowerCase()).not.toContain("porque");
    expect(msg.toLowerCase()).not.toContain("admin");

    const url = buildDocumentResubmissionWhatsappUrl("+56 9 8765 4321", msg);
    expect(url).toMatch(/^https:\/\/wa\.me\/56987654321\?text=/);
    expect(formatDocumentFileSize(2_621_440)).toBe("2,5 MB");

    const genericMsg = buildDocumentResubmissionWhatsappMessage({
      clientName: "diego ayala",
      workerName: "Super Admin Panelios",
      docLabel: "Última boleta eléctrica de la propiedad",
      reason: "no se ve el número de cliente",
    });
    expect(genericMsg).toContain("Hola Diego, te escribimos desde el equipo de Panelios.");
    expect(genericMsg.toLowerCase()).not.toContain("admin");
    expect(genericMsg).not.toContain("Panelios de Panelios");
  });
});
