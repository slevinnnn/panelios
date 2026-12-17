import { NextResponse } from "next/server";
import { readPlatformConfig } from "@/lib/server/admin-storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

export async function GET() {
  const config = await readPlatformConfig();

  return NextResponse.json(
    {
      pricing: config.pricing,
      tariffs: config.tariffs,
      switches: config.switches,
      ...(config.updatedAt ? { updatedAt: config.updatedAt } : {}),
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}
