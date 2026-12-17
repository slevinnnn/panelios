import { NextResponse } from "next/server";
import {
  buildQuotesCsv,
  filterQuotes,
  formatCsvExportAuditAction,
  formatQuotesCsvFilename,
  normalizeQuotesList,
  parseExportPeriodParams,
} from "@/lib/admin-quotes-logic";
import type { QuoteFilters } from "@/lib/admin-types";
import { requireAdminSession } from "@/lib/server/admin-auth";
import { appendAuditEntry, readRawQuotes } from "@/lib/server/admin-storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;
const EMPTY_EXPORT_MESSAGE =
  "No hay cotizaciones para exportar con los filtros actuales";

export async function GET(request: Request) {
  const auth = await requireAdminSession("Admin");
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.error },
      { status: auth.status, headers: NO_STORE_HEADERS }
    );
  }

  const url = new URL(request.url);
  const sp = url.searchParams;

  const parsedPeriod = parseExportPeriodParams(
    sp.get("year"),
    sp.get("month")
  );
  if (!parsedPeriod.ok) {
    return NextResponse.json(
      { ok: false, error: parsedPeriod.error },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const filters: QuoteFilters = {
    query: sp.get("q") ?? sp.get("query") ?? "",
    sistema: (sp.get("system") ?? sp.get("sistema") ?? "") as QuoteFilters["sistema"],
    techo: (sp.get("roof") ?? sp.get("techo") ?? "") as QuoteFilters["techo"],
    status: (sp.get("status") ?? "") as QuoteFilters["status"],
    year: parsedPeriod.period.year,
    month: parsedPeriod.period.month,
  };

  const rawQuotes = await readRawQuotes();
  const normalized = normalizeQuotesList(rawQuotes);
  const filtered = filterQuotes(normalized, filters);
  const csv = buildQuotesCsv(filtered);

  if (!csv) {
    return NextResponse.json(
      { ok: false, error: EMPTY_EXPORT_MESSAGE },
      { status: 409, headers: NO_STORE_HEADERS }
    );
  }

  const now = new Date();
  await appendAuditEntry(
    { id: auth.user.id, name: auth.user.name, role: auth.user.role },
    formatCsvExportAuditAction(filtered.length, parsedPeriod.period),
    now
  );

  const filename = formatQuotesCsvFilename(parsedPeriod.period, now);
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
