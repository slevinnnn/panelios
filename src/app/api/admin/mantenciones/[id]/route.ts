import { NextResponse } from "next/server";
import {
  isValidMaintenanceStatus,
  isValidMaintenanceType,
  normalizeMaintenancesList,
  type MaintenanceRecord,
  type MaintenanceStatus,
} from "@/lib/postventa-logic";
import { requireAdminSession } from "@/lib/server/admin-auth";
import {
  appendAuditEntry,
  updateRawMaintenances,
} from "@/lib/server/admin-storage";
import { broadcastCrmEvent } from "@/lib/server/supabase-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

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
      { ok: false, error: "Identificador de mantención inválido." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Cuerpo de solicitud JSON inválido." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  if (!isRecord(body)) {
    return NextResponse.json(
      { ok: false, error: "Solicitud inválida." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const hasStatus = body.status !== undefined;
  const hasType = body.type !== undefined;
  const hasCompletedAt = body.completedAt !== undefined;
  const hasAdminNotes = body.adminNotes !== undefined;

  if (!hasStatus && !hasType && !hasCompletedAt && !hasAdminNotes) {
    return NextResponse.json(
      { ok: false, error: "Debes indicar al menos un campo a actualizar." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  if (hasStatus && !isValidMaintenanceStatus(body.status)) {
    return NextResponse.json(
      { ok: false, error: "Estado de mantención inválido." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  if (hasType && !isValidMaintenanceType(body.type)) {
    return NextResponse.json(
      { ok: false, error: "Tipo de mantención inválido." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  let normalizedCompletedAt: string | null | undefined;
  if (hasCompletedAt) {
    if (body.completedAt === null || body.completedAt === "") {
      normalizedCompletedAt = null;
    } else if (typeof body.completedAt === "string") {
      const trimmed = body.completedAt.trim();
      const ts = Date.parse(trimmed);
      if (!Number.isFinite(ts)) {
        return NextResponse.json(
          { ok: false, error: "Fecha de realización inválida." },
          { status: 400, headers: NO_STORE_HEADERS },
        );
      }
      normalizedCompletedAt = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
        ? `${trimmed}T12:00:00.000Z`
        : new Date(ts).toISOString();
    } else {
      return NextResponse.json(
        { ok: false, error: "Fecha de realización inválida." },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }
  }

  let updatedRecord: MaintenanceRecord | null = null;
  let previousStatus: MaintenanceStatus | null = null;
  const nowIso = new Date().toISOString();

  await updateRawMaintenances((current) => {
    const list = normalizeMaintenancesList(current);
    const index = list.findIndex((item) => item.id === targetId);
    if (index === -1) return list;

    const existing = list[index];
    previousStatus = existing.status;
    const nextStatus = hasStatus
      ? (body.status as MaintenanceStatus)
      : existing.status;
    const autoCompletedAt =
      !hasCompletedAt && nextStatus === "Realizada" && !existing.completedAt
        ? nowIso
        : existing.completedAt;

    const next: MaintenanceRecord = {
      ...existing,
      status: nextStatus,
      type: hasType ? (body.type as MaintenanceRecord["type"]) : existing.type,
      adminNotes:
        hasAdminNotes && typeof body.adminNotes === "string"
          ? body.adminNotes.trim().slice(0, 600)
          : existing.adminNotes,
      completedAt: hasCompletedAt ? normalizedCompletedAt ?? null : autoCompletedAt,
    };

    updatedRecord = next;
    const copy = [...list];
    copy[index] = next;
    return copy;
  });

  if (!updatedRecord) {
    return NextResponse.json(
      { ok: false, error: "Mantención no encontrada." },
      { status: 404, headers: NO_STORE_HEADERS },
    );
  }

  const finalRecord = updatedRecord as MaintenanceRecord;
  await appendAuditEntry(
    { id: auth.user.id, name: auth.user.name, role: auth.user.role },
    hasStatus
      ? `Actualizó mantención ${finalRecord.id} (${finalRecord.saleId}): "${previousStatus}" → "${finalRecord.status}"`
      : `Actualizó detalles de mantención ${finalRecord.id} (${finalRecord.saleId})`,
  );

  void broadcastCrmEvent({
    type: "maintenance_updated",
    resourceId: finalRecord.id,
    at: nowIso,
  });

  return NextResponse.json(
    { ok: true, maintenance: finalRecord },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}
