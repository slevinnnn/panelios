import { NextResponse } from "next/server";
import { getCurrentAdminSession } from "@/lib/server/admin-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

export async function GET() {
  const user = await getCurrentAdminSession();
  if (!user) {
    return NextResponse.json(
      { authenticated: false, user: null },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  return NextResponse.json(
    { authenticated: true, user },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}
