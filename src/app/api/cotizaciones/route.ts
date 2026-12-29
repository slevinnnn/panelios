import { NextResponse } from "next/server";
import { buildCotizadorRuntimePricing } from "@/lib/admin-config-logic";
import {
  normalizeQuoteRecord,
  normalizeQuotesList,
  normalizeSystemType,
} from "@/lib/admin-quotes-logic";
import {
  LEAD_STATUSES,
  OFFICIAL_UTILITIES,
  type LeadStatus,
  type PlatformConfig,
} from "@/lib/admin-types";
import {
  computeQuote,
  type RoofType,
  type UtilityKey,
} from "@/lib/cotizador-logic";
import { buildServerQuoteFinancingPlan } from "@/lib/financiamiento-logic";
import { generateUniqueSaleId } from "@/lib/postventa-logic";
import { requireAdminSession } from "@/lib/server/admin-auth";
import {
  readPlatformConfig,
  readRawQuotes,
  updateRawQuotes,
} from "@/lib/server/admin-storage";
import {
  DEFAULT_COMPANY_QUOTE_EMAILS,
  sendAdminQuoteNotifications,
  sendClientQuoteCopyEmail,
} from "@/lib/server/notifications";
import { broadcastCrmEvent } from "@/lib/server/supabase-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

const VALID_ROOF_TYPES: ReadonlySet<string> = new Set<RoofType>([
  "teja-chilena",
  "teja-asfaltica",
  "zinc",
  "pizarreno",
  "teja-cemento",
  "losa-cemento",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function recalculateQuoteForLiveConfig(
  body: Record<string, unknown>,
  config: PlatformConfig
): Record<string, unknown> | null {
  const consumo = isRecord(body.consumo) ? body.consumo : null;
  const rawBillClp = consumo?.billClp;
  if (
    typeof rawBillClp !== "number" ||
    !Number.isFinite(rawBillClp) ||
    rawBillClp <= 0
  ) {
    return null;
  }

  const ubicacion = isRecord(body.ubicacion) ? body.ubicacion : {};
  const comuna = typeof ubicacion.comuna === "string" ? ubicacion.comuna : "";
  const rawUtility = ubicacion.utility;
  const utility: UtilityKey | null =
    typeof rawUtility === "string" &&
    (OFFICIAL_UTILITIES as readonly string[]).includes(rawUtility)
      ? (rawUtility as UtilityKey)
      : null;

  const rawRoof = body.techo;
  const roof: RoofType | null =
    typeof rawRoof === "string" && VALID_ROOF_TYPES.has(rawRoof)
      ? (rawRoof as RoofType)
      : null;

  const aesthetics =
    typeof body.estetica === "number" && Number.isFinite(body.estetica)
      ? body.estetica
      : 5;

  const system = normalizeSystemType(body.sistema ?? body.tipoSistema);
  const runtimePricing = buildCotizadorRuntimePricing(config);
  const quote = computeQuote(
    {
      billClp: rawBillClp,
      aesthetics,
      system,
      roof,
      comuna,
      utility,
    },
    runtimePricing
  );

  return {
    panels: quote.panels,
    panelWatts: quote.panelWatts,
    panelType: quote.panelType,
    kwp: quote.kwp,
    estKwhMonth: quote.estKwhMonth,
    inverterLabel: quote.inverterLabel,
    batteryCount: quote.batteryCount,
    batteryKwh: quote.batteryKwh,
    totalCostClp: quote.totalCostClp,
    monthlyBenefitClp: quote.monthlyBenefitClp,
    annualSavingsClp: quote.annualSavingsClp,
    surplusClpMonth: quote.surplusClpMonth,
    paybackYears: quote.paybackYears,
  };
}

export async function GET() {
  const auth = await requireAdminSession("Admin");
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.error },
      { status: auth.status, headers: NO_STORE_HEADERS }
    );
  }

  const rawQuotes = await readRawQuotes();
  const quotes = normalizeQuotesList(rawQuotes);

  return NextResponse.json(
    {
      statuses: [...LEAD_STATUSES],
      total: quotes.length,
      quotes,
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}

export async function POST(request: Request) {
  const config = await readPlatformConfig();
  if (config.switches.maintenanceMode || !config.switches.cotizadorActive) {
    return NextResponse.json(
      {
        ok: false,
        error: "El cotizador no se encuentra disponible temporalmente.",
      },
      { status: 503, headers: NO_STORE_HEADERS }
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

  try {
    const recalculated = recalculateQuoteForLiveConfig(body, config);
    const consumoBody = isRecord(body.consumo) ? body.consumo : null;
    const rawBillClp =
      typeof consumoBody?.billClp === "number" &&
      Number.isFinite(consumoBody.billClp)
        ? consumoBody.billClp
        : 0;
    const effectiveTotalCost =
      recalculated && typeof recalculated.totalCostClp === "number"
        ? recalculated.totalCostClp
        : isRecord(body.calculo) && typeof body.calculo.totalCostClp === "number"
          ? body.calculo.totalCostClp
          : 0;
    const verifiedFinancing = buildServerQuoteFinancingPlan(
      body.financiamiento,
      {
        projectAmountClp: effectiveTotalCost,
        monthlyBillClp: rawBillClp,
      }
    );
    const now = new Date();
    let savedRecord: Record<string, unknown> | null = null;

    await updateRawQuotes((current) => {
      const existingIds = current
        .map((item) => (isRecord(item) ? String(item.id ?? "") : ""))
        .filter(Boolean);
      const uniqueSaleId = generateUniqueSaleId(existingIds);

      const contacto = isRecord(body.contacto) ? body.contacto : {};
      const ubicacion = isRecord(body.ubicacion) ? body.ubicacion : {};
      const clientName = String(contacto.nombre ?? body.nombre ?? "").trim();
      const comunaLabel = String(ubicacion.comuna ?? body.comuna ?? "").trim();
      const systemLabel = normalizeSystemType(body.sistema ?? body.tipoSistema);

      const sanitizedBody = { ...body };
      delete sanitizedBody.financiamiento;

      const record: Record<string, unknown> = {
        ...sanitizedBody,
        ...(recalculated ? { calculo: recalculated } : {}),
        ...(verifiedFinancing ? { financiamiento: verifiedFinancing } : {}),
        id: uniqueSaleId,
        createdAt: now.toISOString(),
        installedAt: null,
        status: "Nuevo" as LeadStatus,
        notes: "",
        noteEntries: [],
        activityLog: [
          {
            id: "activity-created",
            type: "created",
            summary: "Cotización recibida desde el sitio web",
            detail: comunaLabel
              ? `Sistema ${systemLabel} en ${comunaLabel}`
              : `Sistema ${systemLabel}`,
            noteId: null,
            createdAt: now.toISOString(),
            actorId: null,
            actorName: clientName || "Cliente",
            actorRole: "Sistema",
          },
        ],
        notifyTargets: {
          email: "gmromanivan@gmail.com",
          emails: [...DEFAULT_COMPANY_QUOTE_EMAILS],
          whatsapp: "+569 65919089",
        },
      };
      savedRecord = record;
      return [record, ...current];
    });

    if (savedRecord) {
      const normalizedQuote = normalizeQuoteRecord(savedRecord);
      const notifyByEmail = config.switches.notifyQuotesByEmail !== false;
      const notifyByWhatsapp = config.switches.notifyQuotesByWhatsapp !== false;

      // Envío no bloqueante: copia técnica al cliente + notificación a empresa (correo + WSP) + evento en vivo al CRM
      void Promise.allSettled([
        sendClientQuoteCopyEmail(normalizedQuote, {
          showPricesToClient: config.switches.showPricesToClient,
        }),
        sendAdminQuoteNotifications(normalizedQuote, {
          notifyByEmail,
          notifyByWhatsapp,
        }),
        broadcastCrmEvent({
          type: "quote_created",
          resourceId: normalizedQuote.id,
          at: normalizedQuote.createdAt || now.toISOString(),
        }),
      ]);
    }

    return NextResponse.json(
      { ok: true, quote: savedRecord },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Error interno",
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
