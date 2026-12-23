import { NextResponse } from "next/server";
import {
  isQuoteEligibleForPostventa,
  normalizeQuotesList,
} from "@/lib/admin-quotes-logic";
import {
  buildPublicPostventaPortalRecord,
  normalizeMaintenancesList,
  normalizeSaleId,
} from "@/lib/postventa-logic";
import {
  readRawMaintenances,
  readRawQuotes,
} from "@/lib/server/admin-storage";
import { getCurrentPostventaSaleId } from "@/lib/server/postventa-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

export async function GET() {
  const sessionSaleId = await getCurrentPostventaSaleId();
  if (!sessionSaleId) {
    return NextResponse.json(
      { ok: false, error: "Sesión de Postventa no iniciada o expirada." },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  const [rawQuotes, rawMaintenances] = await Promise.all([
    readRawQuotes(),
    readRawMaintenances(),
  ]);

  const quotes = normalizeQuotesList(rawQuotes);
  const matchedQuote = quotes.find(
    (quote) => normalizeSaleId(quote.id) === sessionSaleId,
  );

  if (!matchedQuote || !isQuoteEligibleForPostventa(matchedQuote)) {
    return NextResponse.json(
      { ok: false, error: "Instalación no disponible en Postventa." },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  const maintenances = normalizeMaintenancesList(rawMaintenances);
  const portal = buildPublicPostventaPortalRecord(matchedQuote, maintenances);

  return NextResponse.json(
    { ok: true, portal },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}
