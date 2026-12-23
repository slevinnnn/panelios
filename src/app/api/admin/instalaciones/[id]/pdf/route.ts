import { NextResponse } from "next/server";
import { normalizeQuotesList } from "@/lib/admin-quotes-logic";
import { requireAdminSession } from "@/lib/server/admin-auth";
import { appendAuditEntry, readRawQuotes } from "@/lib/server/admin-storage";
import { generateFinalProposalPdf } from "@/lib/server/installation-pdf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

export async function GET(
  _request: Request,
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

  const rawQuotes = await readRawQuotes();
  const quotes = normalizeQuotesList(rawQuotes);
  const quote = quotes.find((item) => item.id === targetId);

  if (!quote) {
    return NextResponse.json(
      { ok: false, error: "Documento de instalación no encontrado." },
      { status: 404, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const pdfBytes = await generateFinalProposalPdf(quote);
    const safeFileId = quote.id.replace(/[^A-Za-z0-9_-]/g, "");
    const filename = `Panelios-Propuesta-Final-${safeFileId || "documento"}.pdf`;

    await appendAuditEntry(
      { id: auth.user.id, name: auth.user.name, role: auth.user.role },
      `Exportó PDF de propuesta final para ${quote.id}`,
    );

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? `No fue posible generar el PDF: ${err.message}`
            : "No fue posible generar el PDF.",
      },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
