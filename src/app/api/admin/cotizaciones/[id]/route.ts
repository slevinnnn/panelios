import { NextResponse } from "next/server";
import {
  normalizeLegacyStatus,
  normalizeQuoteRecord,
} from "@/lib/admin-quotes-logic";
import { LEAD_STATUSES, type LeadStatus } from "@/lib/admin-types";
import { requireAdminSession } from "@/lib/server/admin-auth";
import { appendAuditEntry, updateRawQuotes } from "@/lib/server/admin-storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isOfficialLeadStatus(value: unknown): value is LeadStatus {
  return (
    typeof value === "string" &&
    (LEAD_STATUSES as readonly string[]).includes(value)
  );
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

  if (!hasStatus && !hasNotes) {
    return NextResponse.json(
      { ok: false, error: "Debes indicar al menos un cambio de estado o nota." },
      { status: 400, headers: NO_STORE_HEADERS }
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

  let updatedRecord: Record<string, unknown> | null = null;
  let previousStatus: LeadStatus | null = null;

  await updateRawQuotes((current) => {
    const index = current.findIndex(
      (item) => isRecord(item) && String(item.id ?? "").trim() === targetId
    );
    if (index === -1) return current;

    const existing = current[index] as Record<string, unknown>;
    previousStatus = normalizeLegacyStatus(existing.status);

    const next: Record<string, unknown> = {
      ...existing,
      ...(hasStatus ? { status: body.status } : {}),
      ...(hasNotes ? { notes: body.notes } : {}),
    };

    updatedRecord = next;
    const copy = [...current];
    copy[index] = next;
    return copy;
  });

  if (!updatedRecord) {
    return NextResponse.json(
      { ok: false, error: "Cotización no encontrada." },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }

  const normalized = normalizeQuoteRecord(updatedRecord);
  const actor = {
    id: auth.user.id,
    name: auth.user.name,
    role: auth.user.role,
  };

  if (hasStatus && hasNotes) {
    await appendAuditEntry(
      actor,
      `Actualizó cotización ${normalized.id}: estado "${previousStatus}" → "${normalized.status}" y guardó notas internas`
    );
  } else if (hasStatus) {
    await appendAuditEntry(
      actor,
      `Cambió el estado de ${normalized.id} de "${previousStatus}" a "${normalized.status}"`
    );
  } else if (hasNotes) {
    await appendAuditEntry(
      actor,
      `Actualizó las notas internas de la cotización ${normalized.id}`
    );
  }

  return NextResponse.json(
    { ok: true, quote: normalized },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}
