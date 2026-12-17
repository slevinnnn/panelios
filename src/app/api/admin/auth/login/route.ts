import { NextResponse } from "next/server";
import {
  authenticateWithCredentials,
  buildSessionCookieOptions,
} from "@/lib/server/admin-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Cuerpo de solicitud JSON inválido." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return NextResponse.json(
      { ok: false, error: "Cuerpo de solicitud inválido." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const payload = body as Record<string, unknown>;
  const result = await authenticateWithCredentials({
    email: payload.email,
    password: payload.password,
  });

  if (!result.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: result.error,
        ...(result.errors ? { errors: result.errors } : {}),
      },
      { status: result.status, headers: NO_STORE_HEADERS }
    );
  }

  const response = NextResponse.json(
    {
      ok: true,
      user: result.user,
      expiresAt: result.expiresAt,
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );

  const cookieOpts = buildSessionCookieOptions();
  response.cookies.set(cookieOpts.name, result.token, {
    httpOnly: cookieOpts.httpOnly,
    sameSite: cookieOpts.sameSite,
    secure: cookieOpts.secure,
    path: cookieOpts.path,
    maxAge: cookieOpts.maxAge,
  });

  return response;
}
