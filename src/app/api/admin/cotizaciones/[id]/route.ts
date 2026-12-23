import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  normalizeLegacyStatus,
  normalizeQuoteActivityLog,
  normalizeQuoteNoteEntries,
  normalizeQuoteRecord,
  normalizeSystemType,
  normalizeTimelineSeenBy,
} from "@/lib/admin-quotes-logic";
import {
  LEAD_STATUSES,
  type LeadStatus,
  type QuoteActivityEntry,
  type QuoteNoteEntry,
} from "@/lib/admin-types";
import { formatDateCL } from "@/lib/postventa-logic";
import { requireAdminSession } from "@/lib/server/admin-auth";
import { appendAuditEntry, updateRawQuotes } from "@/lib/server/admin-storage";
import { broadcastCrmEvent } from "@/lib/server/supabase-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;
const MAX_NOTE_LENGTH = 2000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isOfficialLeadStatus(value: unknown): value is LeadStatus {
  return (
    typeof value === "string" &&
    (LEAD_STATUSES as readonly string[]).includes(value)
  );
}

function makeShortId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

function extractExistingMeta(existing: Record<string, unknown>) {
  const contacto = isRecord(existing.contacto) ? existing.contacto : {};
  const ubicacion = isRecord(existing.ubicacion) ? existing.ubicacion : {};
  return {
    createdAt: typeof existing.createdAt === "string" ? existing.createdAt : "",
    nombre: String(contacto.nombre ?? existing.nombre ?? "").trim(),
    sistema: normalizeSystemType(existing.sistema ?? existing.tipoSistema),
    comuna: String(ubicacion.comuna ?? existing.comuna ?? "").trim(),
    telefono: String(contacto.telefono ?? existing.telefono ?? "").trim(),
  };
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminSession("Admin");
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.error },
      { status: auth.status, headers: NO_STORE_HEADERS }
    );
  }

  const { id } = await context.params;
  const targetId = typeof id === "string" ? id.trim() : "";
  if (!targetId) {
    return NextResponse.json(
      { ok: false, error: "Identificador de cotización inválido." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Cuerpo de solicitud JSON inválido." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  if (!isRecord(body)) {
    return NextResponse.json(
      { ok: false, error: "Cuerpo de solicitud inválido." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const hasStatus = body.status !== undefined;
  const hasNotes = body.notes !== undefined;
  const hasInstalledAt = body.installedAt !== undefined;
  const hasAddNote = body.addNote !== undefined;
  const hasDeleteNoteId = body.deleteNoteId !== undefined;
  const hasLogWhatsapp = body.logWhatsappContact === true;
  const hasMarkTimelineSeen = body.markTimelineSeen === true;

  if (
    !hasStatus &&
    !hasNotes &&
    !hasInstalledAt &&
    !hasAddNote &&
    !hasDeleteNoteId &&
    !hasLogWhatsapp &&
    !hasMarkTimelineSeen
  ) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Debes indicar al menos un cambio de estado, nota, fecha de instalación o evento de seguimiento.",
      },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  if (hasDeleteNoteId && auth.user.role !== "Super Admin") {
    return NextResponse.json(
      {
        ok: false,
        error: "Solo el Super Admin puede eliminar notas de la bitácora.",
      },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  if (hasStatus && !isOfficialLeadStatus(body.status)) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Estado comercial inválido. Usa: Nuevo, Contactado, Visita técnica, Cerrado o Descartado.",
      },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  if (hasNotes && typeof body.notes !== "string") {
    return NextResponse.json(
      { ok: false, error: "Las notas internas deben ser texto." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  let trimmedAddNote = "";
  if (hasAddNote) {
    if (typeof body.addNote !== "string") {
      return NextResponse.json(
        { ok: false, error: "La nota interna debe ser texto." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    trimmedAddNote = body.addNote.trim();
    if (trimmedAddNote.length === 0) {
      return NextResponse.json(
        { ok: false, error: "Escribe un comentario antes de agregar la nota." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    if (trimmedAddNote.length > MAX_NOTE_LENGTH) {
      return NextResponse.json(
        {
          ok: false,
          error: `La nota no puede superar los ${MAX_NOTE_LENGTH} caracteres.`,
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
  }

  let targetDeleteNoteId = "";
  if (hasDeleteNoteId) {
    if (typeof body.deleteNoteId !== "string" || !body.deleteNoteId.trim()) {
      return NextResponse.json(
        { ok: false, error: "Identificador de nota inválido." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    targetDeleteNoteId = body.deleteNoteId.trim();
  }

  let normalizedInstalledAt: string | null | undefined;
  if (hasInstalledAt) {
    if (body.installedAt === null || body.installedAt === "") {
      normalizedInstalledAt = null;
    } else if (typeof body.installedAt === "string") {
      const trimmed = body.installedAt.trim();
      const parsedTs = Date.parse(trimmed);
      if (!Number.isFinite(parsedTs)) {
        return NextResponse.json(
          { ok: false, error: "Fecha de instalación inválida." },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      normalizedInstalledAt = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
        ? `${trimmed}T12:00:00.000Z`
        : new Date(parsedTs).toISOString();
    } else {
      return NextResponse.json(
        { ok: false, error: "Fecha de instalación inválida." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
  }

  let updatedRecord: Record<string, unknown> | null = null;
  let previousStatus: LeadStatus | null = null;
  let noteNotFound = false;
  let deletedNotePreview = "";
  const nowIso = new Date().toISOString();
  const actor = {
    id: auth.user.id,
    name: auth.user.name,
    role: auth.user.role,
  };

  await updateRawQuotes((current) => {
    const index = current.findIndex(
      (item) => isRecord(item) && String(item.id ?? "").trim() === targetId
    );
    if (index === -1) return current;

    const existing = current[index] as Record<string, unknown>;
    const meta = extractExistingMeta(existing);
    previousStatus = normalizeLegacyStatus(existing.status);
    const existingInstalledAt =
      typeof existing.installedAt === "string" &&
      existing.installedAt.trim().length > 0
        ? existing.installedAt.trim()
        : null;

    const existingLegacyNotes =
      typeof existing.notes === "string"
        ? existing.notes
        : typeof existing.notas === "string"
          ? existing.notas
          : "";

    let noteEntries: QuoteNoteEntry[] = normalizeQuoteNoteEntries(
      existing.noteEntries,
      existingLegacyNotes,
      meta.createdAt
    );
    const activityLog: QuoteActivityEntry[] = [
      ...normalizeQuoteActivityLog(existing.activityLog, meta),
    ];

    const nextStatus = hasStatus ? (body.status as LeadStatus) : previousStatus;
    const autoInstalledAt =
      !hasInstalledAt && nextStatus === "Cerrado" && !existingInstalledAt
        ? nowIso
        : existingInstalledAt;
    const finalInstalledAt = hasInstalledAt
      ? normalizedInstalledAt ?? null
      : autoInstalledAt;

    if (hasStatus && nextStatus !== previousStatus) {
      activityLog.unshift({
        id: makeShortId("act"),
        type: "status_changed",
        summary: "Cambió el estado comercial",
        detail: `${previousStatus} → ${nextStatus}`,
        noteId: null,
        createdAt: nowIso,
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
      });
    }

    if (hasInstalledAt && finalInstalledAt !== existingInstalledAt) {
      activityLog.unshift({
        id: makeShortId("act"),
        type: "installed_at_changed",
        summary: finalInstalledAt
          ? "Actualizó la fecha de instalación"
          : "Eliminó la fecha de instalación",
        detail: finalInstalledAt ? formatDateCL(finalInstalledAt) : null,
        noteId: null,
        createdAt: nowIso,
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
      });
    } else if (!hasInstalledAt && autoInstalledAt && !existingInstalledAt) {
      activityLog.unshift({
        id: makeShortId("act"),
        type: "installed_at_changed",
        summary: "Fijó fecha de instalación al cerrar venta",
        detail: formatDateCL(autoInstalledAt),
        noteId: null,
        createdAt: nowIso,
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
      });
    }

    if (hasAddNote) {
      const createdNote: QuoteNoteEntry = {
        id: makeShortId("note"),
        text: trimmedAddNote,
        createdAt: nowIso,
        authorId: actor.id,
        authorName: actor.name,
        authorRole: actor.role,
      };
      noteEntries = [createdNote, ...noteEntries];
      activityLog.unshift({
        id: makeShortId("act"),
        type: "note_added",
        summary: "Agregó una nota interna",
        detail:
          trimmedAddNote.length > 140
            ? `${trimmedAddNote.slice(0, 140)}…`
            : trimmedAddNote,
        noteId: createdNote.id,
        createdAt: nowIso,
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
      });
    }

    if (hasDeleteNoteId) {
      const noteToRemove = noteEntries.find((n) => n.id === targetDeleteNoteId);
      if (!noteToRemove) {
        noteNotFound = true;
        return current;
      }
      deletedNotePreview =
        noteToRemove.text.length > 100
          ? `${noteToRemove.text.slice(0, 100)}…`
          : noteToRemove.text;
      noteEntries = noteEntries.filter((n) => n.id !== targetDeleteNoteId);
      activityLog.unshift({
        id: makeShortId("act"),
        type: "note_deleted",
        summary: "Eliminó una nota interna",
        detail: `Nota de ${noteToRemove.authorName}: "${deletedNotePreview}"`,
        noteId: targetDeleteNoteId,
        createdAt: nowIso,
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
      });
    }

    if (hasLogWhatsapp) {
      activityLog.unshift({
        id: makeShortId("act"),
        type: "whatsapp_contact",
        summary: "Abrió WhatsApp para contactar al cliente",
        detail: meta.telefono || null,
        noteId: null,
        createdAt: nowIso,
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
      });
    }

    // Compatibilidad con clientes/tests heredados que envían `{ notes: string }`
    let nextPlainNotes =
      noteEntries[0]?.text ?? (hasNotes ? (body.notes as string) : existingLegacyNotes);
    if (hasNotes && !hasAddNote && !hasDeleteNoteId) {
      const incomingNotes = body.notes as string;
      nextPlainNotes = incomingNotes;
      const trimmedLegacy = incomingNotes.trim();
      if (trimmedLegacy.length > 0 && trimmedLegacy !== existingLegacyNotes.trim()) {
        const createdNote: QuoteNoteEntry = {
          id: makeShortId("note"),
          text: trimmedLegacy,
          createdAt: nowIso,
          authorId: actor.id,
          authorName: actor.name,
          authorRole: actor.role,
        };
        noteEntries = [createdNote, ...noteEntries];
        activityLog.unshift({
          id: makeShortId("act"),
          type: "note_added",
          summary: "Actualizó notas internas",
          detail:
            trimmedLegacy.length > 140
              ? `${trimmedLegacy.slice(0, 140)}…`
              : trimmedLegacy,
          noteId: createdNote.id,
          createdAt: nowIso,
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.role,
        });
      }
    }

    const existingSeenBy = normalizeTimelineSeenBy(existing.timelineSeenBy);
    const nextSeenBy: Record<string, string> = hasMarkTimelineSeen
      ? { ...existingSeenBy, [actor.id]: nowIso }
      : existingSeenBy;

    const next: Record<string, unknown> = {
      ...existing,
      ...(hasStatus ? { status: body.status } : {}),
      notes: nextPlainNotes,
      noteEntries,
      activityLog,
      timelineSeenBy: nextSeenBy,
      installedAt: finalInstalledAt,
    };

    updatedRecord = next;
    const copy = [...current];
    copy[index] = next;
    return copy;
  });

  if (noteNotFound) {
    return NextResponse.json(
      { ok: false, error: "Nota interna no encontrada." },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }

  if (!updatedRecord) {
    return NextResponse.json(
      { ok: false, error: "Cotización no encontrada." },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }

  const normalized = normalizeQuoteRecord(updatedRecord);

  if (hasDeleteNoteId) {
    await appendAuditEntry(
      actor,
      `Eliminó una nota interna en la cotización ${normalized.id}`
    );
  } else if (hasAddNote) {
    await appendAuditEntry(
      actor,
      `Agregó una nota interna en la cotización ${normalized.id}`
    );
  } else if (hasLogWhatsapp) {
    await appendAuditEntry(
      actor,
      `Inició contacto por WhatsApp con el cliente de ${normalized.id}`
    );
  } else if (hasStatus && hasNotes) {
    await appendAuditEntry(
      actor,
      `Actualizó cotización ${normalized.id}: estado "${previousStatus}" → "${normalized.status}" y guardó notas internas`
    );
  } else if (hasStatus) {
    await appendAuditEntry(
      actor,
      `Cambió el estado de ${normalized.id} de "${previousStatus}" a "${normalized.status}"`
    );
  } else if (hasInstalledAt) {
    await appendAuditEntry(
      actor,
      `Actualizó la fecha de instalación de ${normalized.id}`
    );
  } else if (hasNotes) {
    await appendAuditEntry(
      actor,
      `Actualizó las notas internas de la cotización ${normalized.id}`
    );
  }

  const isReadReceiptOnly =
    hasMarkTimelineSeen &&
    !hasStatus &&
    !hasNotes &&
    !hasInstalledAt &&
    !hasAddNote &&
    !hasDeleteNoteId &&
    !hasLogWhatsapp;

  if (!isReadReceiptOnly) {
    void broadcastCrmEvent({
      type: "quote_updated",
      resourceId: normalized.id,
      at: nowIso,
    });
  }

  return NextResponse.json(
    { ok: true, quote: normalized },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}
