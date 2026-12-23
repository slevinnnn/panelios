import { NextResponse } from "next/server";
import {
  normalizeQuoteActivityLog,
  normalizeQuotesList,
  normalizeSystemType,
} from "@/lib/admin-quotes-logic";
import {
  MAINTENANCE_STATUSES,
  MAINTENANCE_TYPES,
  computeServicePriceClp,
  generateUniqueMaintenanceId,
  isValidMaintenanceStatus,
  normalizeMaintenanceTypeInput,
  normalizeMaintenancesList,
  normalizeSaleId,
  type MaintenanceRecord,
  type MaintenanceStatus,
} from "@/lib/postventa-logic";
import { requireAdminSession } from "@/lib/server/admin-auth";
import {
  appendAuditEntry,
  readRawMaintenances,
  readRawQuotes,
  updateRawMaintenances,
  updateRawQuotes,
} from "@/lib/server/admin-storage";
import { broadcastCrmEvent } from "@/lib/server/supabase-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function GET() {
  const auth = await requireAdminSession("Admin");
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.error },
      { status: auth.status, headers: NO_STORE_HEADERS },
    );
  }

  const raw = await readRawMaintenances();
  const maintenances = normalizeMaintenancesList(raw);

  return NextResponse.json(
    {
      ok: true,
      statuses: [...MAINTENANCE_STATUSES],
      types: [...MAINTENANCE_TYPES],
      total: maintenances.length,
      maintenances,
    },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}

export async function POST(request: Request) {
  const auth = await requireAdminSession("Admin");
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.error },
      { status: auth.status, headers: NO_STORE_HEADERS },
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

  const normalizedSaleId = normalizeSaleId(body.saleId);
  if (!normalizedSaleId) {
    return NextResponse.json(
      { ok: false, error: "Debes indicar un número de venta válido." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const normalizedType = normalizeMaintenanceTypeInput(body.type);
  if (!normalizedType) {
    return NextResponse.json(
      { ok: false, error: "Tipo de mantención inválido." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const status: MaintenanceStatus = isValidMaintenanceStatus(body.status)
    ? body.status
    : "Realizada";

  const rawQuotes = await readRawQuotes();
  const quotes = normalizeQuotesList(rawQuotes);
  const matchedQuote = quotes.find(
    (quote) => normalizeSaleId(quote.id) === normalizedSaleId,
  );

  if (!matchedQuote) {
    return NextResponse.json(
      { ok: false, error: "Número de venta no encontrado." },
      { status: 404, headers: NO_STORE_HEADERS },
    );
  }

  const panels =
    matchedQuote.panels && matchedQuote.panels > 0 ? matchedQuote.panels : 1;
  const estimatedPriceClp = computeServicePriceClp(normalizedType, panels);
  const now = new Date();

  let completedAt: string | null = null;
  if (typeof body.completedAt === "string" && body.completedAt.trim()) {
    const trimmed = body.completedAt.trim();
    const parsedTs = Date.parse(trimmed);
    if (!Number.isFinite(parsedTs)) {
      return NextResponse.json(
        { ok: false, error: "Fecha de realización inválida." },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }
    completedAt = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
      ? `${trimmed}T12:00:00.000Z`
      : new Date(parsedTs).toISOString();
  } else if (status === "Realizada") {
    completedAt = now.toISOString();
  }

  const adminNotes =
    typeof body.adminNotes === "string" ? body.adminNotes.trim().slice(0, 600) : "";

  let createdRecord: MaintenanceRecord | null = null;
  await updateRawMaintenances((current) => {
    const normalizedCurrent = normalizeMaintenancesList(current);
    const id = generateUniqueMaintenanceId(
      normalizedCurrent.map((item) => item.id),
      now,
    );

    const next: MaintenanceRecord = {
      id,
      saleId: matchedQuote.id,
      clientName: matchedQuote.nombre || "Cliente Panelios",
      comuna: matchedQuote.comuna || "Santiago",
      sistema: matchedQuote.sistema,
      panels,
      type: normalizedType,
      status,
      estimatedPriceClp,
      preferredDate: null,
      clientNotes: "",
      adminNotes,
      createdAt: now.toISOString(),
      completedAt,
    };

    createdRecord = next;
    return [next, ...normalizedCurrent];
  });

  if (createdRecord) {
    const savedMaintenance = createdRecord as MaintenanceRecord;
    await appendAuditEntry(
      { id: auth.user.id, name: auth.user.name, role: auth.user.role },
      `Registró mantención ${savedMaintenance.id} (${status}) para venta ${matchedQuote.id}`,
    );
    await updateRawQuotes((current) =>
      current.map((item) => {
        if (
          !isRecord(item) ||
          normalizeSaleId(item.id) !== normalizedSaleId
        ) {
          return item;
        }
        const existingLog = normalizeQuoteActivityLog(item.activityLog, {
          createdAt: typeof item.createdAt === "string" ? item.createdAt : "",
          nombre: matchedQuote.nombre,
          sistema: normalizeSystemType(item.sistema ?? item.tipoSistema),
          comuna: matchedQuote.comuna,
        });
        return {
          ...item,
          activityLog: [
            {
              id: `act-${savedMaintenance.id.toLowerCase()}`,
              type: "maintenance_logged",
              summary: `Registró ${normalizedType} (${status})`,
              detail: `Folio ${savedMaintenance.id}`,
              noteId: null,
              createdAt: now.toISOString(),
              actorId: auth.user.id,
              actorName: auth.user.name,
              actorRole: auth.user.role,
            },
            ...existingLog,
          ],
        };
      }),
    );
    void Promise.allSettled([
      broadcastCrmEvent({
        type: "maintenance_created",
        resourceId: savedMaintenance.id,
        at: now.toISOString(),
      }),
      broadcastCrmEvent({
        type: "quote_updated",
        resourceId: matchedQuote.id,
        at: now.toISOString(),
      }),
    ]);
  }

  return NextResponse.json(
    { ok: true, maintenance: createdRecord },
    { status: 201, headers: NO_STORE_HEADERS },
  );
}
