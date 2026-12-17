import { NextResponse } from "next/server";
import { formatBackupFilename } from "@/lib/admin-auth-logic";
import type { AdminBackupPayload } from "@/lib/admin-types";
import { listPublicAccounts, requireAdminSession } from "@/lib/server/admin-auth";
import {
  appendAuditEntry,
  readAuditEntries,
  readPlatformConfig,
  readRawQuotes,
} from "@/lib/server/admin-storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

export async function GET() {
  const auth = await requireAdminSession("Super Admin");
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.error },
      { status: auth.status, headers: NO_STORE_HEADERS }
    );
  }

  const now = new Date();
  await appendAuditEntry(
    { id: auth.user.id, name: auth.user.name, role: auth.user.role },
    "Descargó respaldo JSON completo de la plataforma",
    now
  );

  const [config, accounts, quotes, audit] = await Promise.all([
    readPlatformConfig(),
    listPublicAccounts(),
    readRawQuotes(),
    readAuditEntries(),
  ]);

  const payload: AdminBackupPayload = {
    exportedAt: now.toISOString(),
    config,
    accounts,
    quotes,
    audit,
  };

  const filename = formatBackupFilename(now);
  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
