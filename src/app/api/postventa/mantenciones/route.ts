import { NextResponse } from "next/server";
import {
  isQuoteEligibleForPostventa,
  normalizeQuoteActivityLog,
  normalizeQuotesList,
  normalizeSystemType,
} from "@/lib/admin-quotes-logic";
import {
  MAINTENANCE_TYPES,
  buildPublicPostventaPortalRecord,
  computeServicePriceClp,
  generateUniqueMaintenanceId,
  normalizeMaintenanceTypeInput,
  normalizeMaintenancesList,
  normalizeSaleId,
  type MaintenanceRecord,
} from "@/lib/postventa-logic";
import {
  appendAuditEntry,
  readPlatformConfig,
  readRawQuotes,
  updateRawMaintenances,
  updateRawQuotes,
} from "@/lib/server/admin-storage";
import { sendAdminMaintenanceNotification } from "@/lib/server/notifications";
import { getCurrentPostventaSaleId } from "@/lib/server/postventa-auth";
import { broadcastCrmEvent } from "@/lib/server/supabase-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function POST(request: Request) {
  const sessionSaleId = await getCurrentPostventaSaleId();
  if (!sessionSaleId) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Tu sesión de Postventa expiró. Vuelve a ingresar con tu número de venta y verificación.",
      },
      { status: 401, headers: NO_STORE_HEADERS },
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

  const requestedSaleId = body.saleId
    ? normalizeSaleId(body.saleId)
    : sessionSaleId;
  if (requestedSaleId !== sessionSaleId) {
    return NextResponse.json(
      { ok: false, error: "No autorizado para solicitar servicios en otra venta." },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  const normalizedType = normalizeMaintenanceTypeInput(body.type);
  if (!normalizedType) {
    return NextResponse.json(
      {
        ok: false,
        error: `Tipo de servicio inválido. Usa: ${MAINTENANCE_TYPES.join(" o ")}.`,
      },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  let preferredDate: string | null = null;
  if (typeof body.preferredDate === "string" && body.preferredDate.trim()) {
    const trimmed = body.preferredDate.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      return NextResponse.json(
        { ok: false, error: "Fecha preferida inválida (usa AAAA-MM-DD)." },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }
    preferredDate = trimmed;
  }

  const clientNotes =
    typeof body.notes === "string" ? body.notes.trim().slice(0, 500) : "";

  const rawQuotes = await readRawQuotes();
  const quotes = normalizeQuotesList(rawQuotes);
  const matchedQuote = quotes.find(
    (quote) => normalizeSaleId(quote.id) === sessionSaleId,
  );

  if (!matchedQuote || !isQuoteEligibleForPostventa(matchedQuote)) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Solo los clientes con instalación finalizada pueden solicitar servicios de postventa.",
      },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  const panels =
    matchedQuote.panels && matchedQuote.panels > 0 ? matchedQuote.panels : 1;
  const estimatedPriceClp = computeServicePriceClp(normalizedType, panels);
  const now = new Date();
  let createdRecord: MaintenanceRecord | null = null;
  let updatedList: MaintenanceRecord[] = [];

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
      status: "Solicitada",
      estimatedPriceClp,
      preferredDate,
      clientNotes,
      adminNotes: "",
      createdAt: now.toISOString(),
      completedAt: null,
    };

    createdRecord = next;
    updatedList = [next, ...normalizedCurrent];
    return updatedList;
  });

  if (createdRecord) {
    const savedMaintenance = createdRecord as MaintenanceRecord;
    const config = await readPlatformConfig();
    const notifyByEmail = config.switches.notifyQuotesByEmail !== false;

    await appendAuditEntry(
      { name: matchedQuote.nombre || "Cliente Postventa", role: "Sistema" },
      `Nueva solicitud ${savedMaintenance.id} (${normalizedType}) para venta ${matchedQuote.id}`,
    );

    await updateRawQuotes((current) =>
      current.map((item) => {
        if (!isRecord(item) || normalizeSaleId(item.id) !== sessionSaleId) {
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
              summary: `Cliente solicitó ${normalizedType}`,
              detail: savedMaintenance.preferredDate
                ? `Folio ${savedMaintenance.id} · Fecha preferida ${savedMaintenance.preferredDate}`
                : `Folio ${savedMaintenance.id}`,
              noteId: null,
              createdAt: now.toISOString(),
              actorId: null,
              actorName: matchedQuote.nombre || "Cliente Postventa",
              actorRole: "Sistema",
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
      ...(notifyByEmail
        ? [sendAdminMaintenanceNotification(savedMaintenance, matchedQuote)]
        : []),
    ]);
  }

  const portal = buildPublicPostventaPortalRecord(matchedQuote, updatedList, now);

  return NextResponse.json(
    { ok: true, maintenance: createdRecord, portal },
    { status: 201, headers: NO_STORE_HEADERS },
  );
}
