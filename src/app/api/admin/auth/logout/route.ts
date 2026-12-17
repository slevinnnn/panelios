import { NextResponse } from "next/server";
import {
  buildSessionCookieOptions,
  destroyCurrentSession,
} from "@/lib/server/admin-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

export async function POST() {
  await destroyCurrentSession();

  const response = NextResponse.json(
    { ok: true },
    { status: 200, headers: NO_STORE_HEADERS }
  );

  const cookieOpts = buildSessionCookieOptions();
  response.cookies.set(cookieOpts.name, "", {
    httpOnly: cookieOpts.httpOnly,
    sameSite: cookieOpts.sameSite,
    secure: cookieOpts.secure,
    path: cookieOpts.path,
    maxAge: 0,
  });

  return response;
}
