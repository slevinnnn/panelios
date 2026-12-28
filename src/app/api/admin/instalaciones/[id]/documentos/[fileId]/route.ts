import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  normalizeQuoteActivityLog,
  normalizeQuoteRecord,
  normalizeTimelineSeenBy,
} from "@/lib/admin-quotes-logic";
import {
  INSTALLATION_DOCUMENT_KEYS,
  type InstallationDocumentFile,
  type InstallationDocumentKey,
} from "@/lib/admin-types";
import {
  INSTALLATION_DOCUMENT_MAP,
  normalizeInstallationDocuments,
} from "@/lib/installation-documents-logic";
import { requireAdminSession } from "@/lib/server/admin-auth";
import {
  appendAuditEntry,
  readRawQuotes,
  updateRawQuotes,
} from "@/lib/server/admin-storage";
import {
  deleteInstallationDocumentBinary,
  downloadInstallationDocumentBinary,
} from "@/lib/server/installation-documents-storage";
import { broadcastCrmEvent } from "@/lib/server/supabase-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "private, no-store" } as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function findFileInDocuments(
  rawDocs: unknown,
  fileId: string,
): { docKey: InstallationDocumentKey; file: InstallationDocumentFile } | null {
  const docs = normalizeInstallationDocuments(rawDocs);
  for (const key of INSTALLATION_DOCUMENT_KEYS) {
    const match = docs[key].files.find((f) => f.id === fileId);
    if (match) {
      return { docKey: key, file: match };
    }
  }
  return null;
}

/**
 * GET /api/admin/instalaciones/[id]/documentos/[fileId]
 * Sirve de forma autenticada el archivo privado (PDF o imagen) al trabajador del CRM.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string; fileId: string }> },
) {
  const auth = await requireAdminSession("Admin");
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.error },
      { status: auth.status, headers: NO_STORE_HEADERS },
    );
  }

  const { id, fileId } = await context.params;
  const targetId = typeof id === "string" ? id.trim() : "";
  const targetFileId = typeof fileId === "string" ? fileId.trim() : "";
  if (!targetId || !targetFileId) {
    return NextResponse.json(
      { ok: false, error: "Parámetros inválidos." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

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

  const found = findFileInDocuments(
    existingRaw.installationDocuments,
    targetFileId,
  );
  if (!found) {
    return NextResponse.json(
      { ok: false, error: "Archivo no encontrado." },
      { status: 404, headers: NO_STORE_HEADERS },
    );
  }

  const buffer = await downloadInstallationDocumentBinary(
    found.file.storagePath,
  );
  if (!buffer) {
    return NextResponse.json(
      { ok: false, error: "No se pudo recuperar el archivo desde el almacenamiento." },
      { status: 404, headers: NO_STORE_HEADERS },
    );
  }

  const url = new URL(request.url);
  const forceDownload = url.searchParams.get("download") === "1";
  const safeAsciiName = found.file.fileName.replace(/["\\\r\n]/g, "_");
  const disposition = forceDownload
    ? `attachment; filename="${safeAsciiName}"`
    : `inline; filename="${safeAsciiName}"`;

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": found.file.mimeType || "application/octet-stream",
      "Content-Disposition": disposition,
      "Content-Length": String(buffer.byteLength),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

/**
 * DELETE /api/admin/instalaciones/[id]/documentos/[fileId]
 * Elimina un archivo específico de la carpeta del cliente y actualiza el estado.
 */
export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; fileId: string }> },
) {
  const auth = await requireAdminSession("Admin");
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.error },
      { status: auth.status, headers: NO_STORE_HEADERS },
    );
  }

  const { id, fileId } = await context.params;
  const targetId = typeof id === "string" ? id.trim() : "";
  const targetFileId = typeof fileId === "string" ? fileId.trim() : "";
  if (!targetId || !targetFileId) {
    return NextResponse.json(
      { ok: false, error: "Parámetros inválidos." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const nowIso = new Date().toISOString();
  let removedInfo: {
    docKey: InstallationDocumentKey;
    file: InstallationDocumentFile;
  } | null = null;
  let updatedRecord: Record<string, unknown> | null = null;

  await updateRawQuotes((current) => {
    const index = current.findIndex(
      (item) => isRecord(item) && String(item.id ?? "").trim() === targetId,
    );
    if (index === -1) return current;

    const existing = current[index] as Record<string, unknown>;
    const normalizedExisting = normalizeQuoteRecord(existing);
    const docs = normalizeInstallationDocuments(existing.installationDocuments);
    const found = findFileInDocuments(docs, targetFileId);
    if (!found) return current;

    removedInfo = found;
    const slot = docs[found.docKey];
    const remainingFiles = slot.files.filter((f) => f.id !== targetFileId);
    const nextStatus =
      slot.status === "needs_resubmission"
        ? ("needs_resubmission" as const)
        : remainingFiles.length > 0
          ? ("uploaded" as const)
          : ("pending" as const);

    const docDef = INSTALLATION_DOCUMENT_MAP[found.docKey];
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
        summary: `Eliminó archivo de ${docDef.shortLabel}`,
        detail: found.file.fileName,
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
        [found.docKey]: {
          ...slot,
          status: nextStatus,
          files: remainingFiles,
          updatedAt: nowIso,
          updatedByName: auth.user.name,
        },
      },
      activityLog: nextActivityLog,
      timelineSeenBy: normalizeTimelineSeenBy(existing.timelineSeenBy),
    };

    updatedRecord = next;
    const copy = [...current];
    copy[index] = next;
    return copy;
  });

  if (!removedInfo || !updatedRecord) {
    return NextResponse.json(
      { ok: false, error: "Archivo o instalación no encontrada." },
      { status: 404, headers: NO_STORE_HEADERS },
    );
  }

  const removed = removedInfo as {
    docKey: InstallationDocumentKey;
    file: InstallationDocumentFile;
  };
  await deleteInstallationDocumentBinary(removed.file.storagePath);

  const normalized = normalizeQuoteRecord(updatedRecord);
  const docDef = INSTALLATION_DOCUMENT_MAP[removed.docKey];

  await appendAuditEntry(
    { id: auth.user.id, name: auth.user.name, role: auth.user.role },
    `Eliminó archivo "${removed.file.fileName}" de "${docDef.shortLabel}" en ${normalized.id}`,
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
