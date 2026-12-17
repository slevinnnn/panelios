import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/server/admin-auth";
import { readAuditEntries } from "@/lib/server/admin-storage";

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

  const entries = await readAuditEntries();
  return NextResponse.json(
    {
      total: entries.length,
      entries,
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}
