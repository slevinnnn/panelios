import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  normalizeQuoteActivityLog,
  normalizeQuoteRecord,
  normalizeTimelineSeenBy,
} from "@/lib/admin-quotes-logic";
import type { InstallationDocumentFile } from "@/lib/admin-types";
import {
  INSTALLATION_DOCUMENT_MAP,
  isValidInstallationDocumentKey,
  normalizeInstallationDocuments,
  validateDocumentUploadMeta,
} from "@/lib/installation-documents-logic";
import { requireAdminSession } from "@/lib/server/admin-auth";
import {
  appendAuditEntry,
  readRawQuotes,
  updateRawQuotes,
} from "@/lib/server/admin-storage";
import {
  deleteInstallationDocumentBinary,
  uploadInstallationDocumentBinary,
} from "@/lib/server/installation-documents-storage";
import { sendDocumentResubmissionEmail } from "@/lib/server/notifications";
import { broadcastCrmEvent } from "@/lib/server/supabase-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

interface UploadedFileLike {
  readonly name?: string;
  readonly type?: string;
  readonly size: number;
  arrayBuffer(): Promise<ArrayBuffer>;
}

function isUploadedFileLike(value: unknown): value is UploadedFileLike {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { arrayBuffer?: unknown }).arrayBuffer === "function" &&
    typeof (value as { size?: unknown }).size === "number"
  );
}

/**
 * POST /api/admin/instalaciones/[id]/documentos
 * Sube un archivo PDF o imagen (máx. 10 MB, hasta 2 archivos por documento)
 * al bucket privado de Supabase Storage y actualiza la carpeta del cliente.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminSession("Admin");
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.error },
      { status: auth.status, headers: NO_STORE_HEADERS },
    );
  }

  const { id } = await context.params;
  const targetId = typeof id === "string" ? id.trim() : "";
  if (!targetId) {
    return NextResponse.json(
      { ok: false, error: "Identificador de venta inválido." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Formulario multipart inválido." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const rawDocKey = formData.get("docKey");
  if (!isValidInstallationDocumentKey(rawDocKey)) {
    return NextResponse.json(
      { ok: false, error: "Tipo de documento inválido." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const fileEntry = formData.get("file");
  if (!isUploadedFileLike(fileEntry)) {
    return NextResponse.json(
      { ok: false, error: "Debes adjuntar un archivo válido." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  // Verificar existencia de la instalación y cupo antes de subir el binario
  const rawQuotes = await readRawQuotes();
  const existingRaw = rawQuotes.find(
    (item) => isRecord(item) && String(item.id ?? "").trim() === targetId,
  );
  if (!existingRaw || !isRecord(existingRaw)) {
    return NextResponse.json(
      { ok: false, error: "Instalación no encontrada." },
      { status: 404, headers: NO_STORE_HEADERS },
    );
  }

  const existingDocs = normalizeInstallationDocuments(
    existingRaw.installationDocuments,
  );
  const validation = validateDocumentUploadMeta({
    fileName: fileEntry.name || "documento",
    mimeType: fileEntry.type || "",
    sizeBytes: fileEntry.size,
    existingFileCount: existingDocs[rawDocKey].files.length,
  });

  if (!validation.ok) {
    return NextResponse.json(
      { ok: false, error: validation.error },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const fileId = `doc-${crypto.randomUUID().slice(0, 12)}`;
  const safeSaleFolder = targetId.replace(/[^a-zA-Z0-9_-]/g, "_");
  const storagePath = `${safeSaleFolder}/${rawDocKey}/${fileId}.${validation.extension}`;
  const buffer = Buffer.from(await fileEntry.arrayBuffer());

  try {
    await uploadInstallationDocumentBinary({
      storagePath,
      buffer,
      mimeType: validation.mimeType,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "No fue posible almacenar el documento.",
      },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }

  const nowIso = new Date().toISOString();
  const docDef = INSTALLATION_DOCUMENT_MAP[rawDocKey];
  const uploadedFile: InstallationDocumentFile = {
    id: fileId,
    fileName: validation.safeFileName,
    storagePath,
    mimeType: validation.mimeType,
    sizeBytes: buffer.byteLength,
    uploadedAt: nowIso,
    uploadedByName: auth.user.name,
  };

  let updatedRecord: Record<string, unknown> | null = null;
  let quotaError: string | null = null;

  await updateRawQuotes((current) => {
    const index = current.findIndex(
      (item) => isRecord(item) && String(item.id ?? "").trim() === targetId,
    );
    if (index === -1) return current;

    const existing = current[index] as Record<string, unknown>;
    const normalizedExisting = normalizeQuoteRecord(existing);
    const docs = normalizeInstallationDocuments(existing.installationDocuments);
    const currentSlot = docs[rawDocKey];

    if (currentSlot.files.length >= 2) {
      quotaError =
        "Este documento ya tiene el máximo de 2 archivos. Elimina uno antes de subir otro.";
      return current;
    }

    const nextDocs = {
      ...docs,
      [rawDocKey]: {
        key: rawDocKey,
        status: "uploaded" as const,
        files: [...currentSlot.files, uploadedFile],
        rejectionReason: null,
        updatedAt: nowIso,
        updatedByName: auth.user.name,
      },
    };

    const existingActivityLog = normalizeQuoteActivityLog(existing.activityLog, {
      createdAt: normalizedExisting.createdAt,
      nombre: normalizedExisting.nombre,
      sistema: normalizedExisting.sistema,
      comuna: normalizedExisting.comuna,
    });

    const nextActivityLog = [
      {
        id: `act-${crypto.randomUUID().slice(0, 8)}`,
        type: "documents_updated",
        summary: `Subió documento: ${docDef.shortLabel}`,
        detail: uploadedFile.fileName,
        noteId: null,
        createdAt: nowIso,
        actorId: auth.user.id,
        actorName: auth.user.name,
        actorRole: auth.user.role,
      },
      ...existingActivityLog,
    ];

    const next: Record<string, unknown> = {
      ...existing,
      installationDocuments: nextDocs,
      activityLog: nextActivityLog,
      timelineSeenBy: normalizeTimelineSeenBy(existing.timelineSeenBy),
    };

    updatedRecord = next;
    const copy = [...current];
    copy[index] = next;
    return copy;
  });

  if (quotaError || !updatedRecord) {
    await deleteInstallationDocumentBinary(storagePath);
    return NextResponse.json(
      { ok: false, error: quotaError ?? "Instalación no encontrada." },
      { status: quotaError ? 400 : 404, headers: NO_STORE_HEADERS },
    );
  }

  const normalized = normalizeQuoteRecord(updatedRecord);

  await appendAuditEntry(
    { id: auth.user.id, name: auth.user.name, role: auth.user.role },
    `Subió documento "${docDef.shortLabel}" (${uploadedFile.fileName}) en ${normalized.id}`,
  );

  void broadcastCrmEvent({
    type: "quote_updated",
    resourceId: normalized.id,
    at: nowIso,
  });

  return NextResponse.json(
    { ok: true, quote: normalized, file: uploadedFile },
    { status: 201, headers: NO_STORE_HEADERS },
  );
}

/**
 * PATCH /api/admin/instalaciones/[id]/documentos
 * Acciones sobre un ítem documental:
 * - action: "mark_resubmit" (estado amarillo "No cumple · Reenviar" + motivo opcional)
 * - action: "mark_valid" (vuelve a "Subido" si tiene archivos o "Pendiente")
 * - action: "notify_email" (envía correo vía Resend al cliente con el motivo exacto)
 */
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminSession("Admin");
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.error },
      { status: auth.status, headers: NO_STORE_HEADERS },
    );
  }

  const { id } = await context.params;
  const targetId = typeof id === "string" ? id.trim() : "";
  if (!targetId) {
    return NextResponse.json(
      { ok: false, error: "Identificador de venta inválido." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Cuerpo JSON inválido." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  if (!isRecord(body)) {
    return NextResponse.json(
      { ok: false, error: "Solicitud inválida." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const docKey = body.docKey;
  if (!isValidInstallationDocumentKey(docKey)) {
    return NextResponse.json(
      { ok: false, error: "Tipo de documento inválido." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const action =
    body.action === "mark_resubmit" ||
    body.action === "mark_valid" ||
    body.action === "notify_email"
      ? body.action
      : null;

  if (!action) {
    return NextResponse.json(
      { ok: false, error: "Acción documental no reconocida." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const docDef = INSTALLATION_DOCUMENT_MAP[docKey];
  const nowIso = new Date().toISOString();

  if (action === "notify_email") {
    const rawQuotes = await readRawQuotes();
    const existingRaw = rawQuotes.find(
      (item) => isRecord(item) && String(item.id ?? "").trim() === targetId,
    );
    if (!existingRaw || !isRecord(existingRaw)) {
      return NextResponse.json(
        { ok: false, error: "Instalación no encontrada." },
        { status: 404, headers: NO_STORE_HEADERS },
      );
    }

    const quote = normalizeQuoteRecord(existingRaw);
    const docs = normalizeInstallationDocuments(
      existingRaw.installationDocuments,
    );
    const reasonText =
      typeof body.reason === "string" && body.reason.trim()
        ? body.reason.trim().slice(0, 400)
        : docs[docKey].rejectionReason ?? null;

    const delivery = await sendDocumentResubmissionEmail({
      quote,
      docLabel: docDef.label,
      reason: reasonText,
      workerName: auth.user.name,
    });

    if (!delivery.delivered) {
      return NextResponse.json(
        {
          ok: false,
          error:
            delivery.error ??
            "No fue posible enviar el correo de solicitud de reenvío.",
        },
        { status: delivery.skipped ? 400 : 502, headers: NO_STORE_HEADERS },
      );
    }

    let updatedRecord: Record<string, unknown> | null = null;
    await updateRawQuotes((current) => {
      const index = current.findIndex(
        (item) => isRecord(item) && String(item.id ?? "").trim() === targetId,
      );
      if (index === -1) return current;

      const existing = current[index] as Record<string, unknown>;
      const normalizedExisting = normalizeQuoteRecord(existing);
      const existingActivityLog = normalizeQuoteActivityLog(
        existing.activityLog,
        {
          createdAt: normalizedExisting.createdAt,
          nombre: normalizedExisting.nombre,
          sistema: normalizedExisting.sistema,
          comuna: normalizedExisting.comuna,
        },
      );

      const nextActivityLog = [
        {
          id: `act-${crypto.randomUUID().slice(0, 8)}`,
          type: "documents_updated",
          summary: `Envió correo solicitando reenvío: ${docDef.shortLabel}`,
          detail: reasonText || quote.email,
          noteId: null,
          createdAt: nowIso,
          actorId: auth.user.id,
          actorName: auth.user.name,
          actorRole: auth.user.role,
        },
        ...existingActivityLog,
      ];

      const next: Record<string, unknown> = {
        ...existing,
        activityLog: nextActivityLog,
        timelineSeenBy: normalizeTimelineSeenBy(existing.timelineSeenBy),
      };
      updatedRecord = next;
      const copy = [...current];
      copy[index] = next;
      return copy;
    });

    const normalized = updatedRecord
      ? normalizeQuoteRecord(updatedRecord)
      : quote;

    await appendAuditEntry(
      { id: auth.user.id, name: auth.user.name, role: auth.user.role },
      `Envió aviso por correo a ${quote.email} para reenvío de "${docDef.shortLabel}" en ${quote.id}`,
    );

    void broadcastCrmEvent({
      type: "quote_updated",
      resourceId: normalized.id,
      at: nowIso,
    });

    return NextResponse.json(
      { ok: true, quote: normalized, delivered: true },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  }

  // action === "mark_resubmit" | "mark_valid"
  const reason =
    typeof body.reason === "string" ? body.reason.trim().slice(0, 400) : "";

  let updatedRecord: Record<string, unknown> | null = null;

  await updateRawQuotes((current) => {
    const index = current.findIndex(
      (item) => isRecord(item) && String(item.id ?? "").trim() === targetId,
    );
    if (index === -1) return current;

    const existing = current[index] as Record<string, unknown>;
    const normalizedExisting = normalizeQuoteRecord(existing);
    const docs = normalizeInstallationDocuments(existing.installationDocuments);
    const slot = docs[docKey];

    const nextSlot =
      action === "mark_resubmit"
        ? {
            ...slot,
            status: "needs_resubmission" as const,
            rejectionReason: reason || null,
            updatedAt: nowIso,
            updatedByName: auth.user.name,
          }
        : {
            ...slot,
            status:
              slot.files.length > 0
                ? ("uploaded" as const)
                : ("pending" as const),
            rejectionReason: null,
            updatedAt: nowIso,
            updatedByName: auth.user.name,
          };

    const existingActivityLog = normalizeQuoteActivityLog(existing.activityLog, {
      createdAt: normalizedExisting.createdAt,
      nombre: normalizedExisting.nombre,
      sistema: normalizedExisting.sistema,
      comuna: normalizedExisting.comuna,
    });

    const summary =
      action === "mark_resubmit"
        ? `Marcó "${docDef.shortLabel}" como no cumple (reenviar)`
        : `Validó documento: ${docDef.shortLabel}`;

    const nextActivityLog = [
      {
        id: `act-${crypto.randomUUID().slice(0, 8)}`,
        type: "documents_updated",
        summary,
        detail:
          action === "mark_resubmit"
            ? reason || "Debe volver a ser enviado por el cliente"
            : null,
        noteId: null,
        createdAt: nowIso,
        actorId: auth.user.id,
        actorName: auth.user.name,
        actorRole: auth.user.role,
      },
      ...existingActivityLog,
    ];

    const next: Record<string, unknown> = {
      ...existing,
      installationDocuments: {
        ...docs,
        [docKey]: nextSlot,
      },
      activityLog: nextActivityLog,
      timelineSeenBy: normalizeTimelineSeenBy(existing.timelineSeenBy),
    };

    updatedRecord = next;
    const copy = [...current];
    copy[index] = next;
    return copy;
  });

  if (!updatedRecord) {
    return NextResponse.json(
      { ok: false, error: "Instalación no encontrada." },
      { status: 404, headers: NO_STORE_HEADERS },
    );
  }

  const normalized = normalizeQuoteRecord(updatedRecord);

  await appendAuditEntry(
    { id: auth.user.id, name: auth.user.name, role: auth.user.role },
    action === "mark_resubmit"
      ? `Marcó "${docDef.shortLabel}" como no cumple en ${normalized.id}${reason ? ` (${reason})` : ""}`
      : `Marcó "${docDef.shortLabel}" como conforme en ${normalized.id}`,
  );

  void broadcastCrmEvent({
    type: "quote_updated",
    resourceId: normalized.id,
    at: nowIso,
  });

  return NextResponse.json(
    { ok: true, quote: normalized },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}
