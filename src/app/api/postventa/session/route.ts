import { NextResponse } from "next/server";
import {
  isQuoteEligibleForPostventa,
  normalizeQuotesList,
} from "@/lib/admin-quotes-logic";
import {
  normalizeSaleId,
  verifyPostventaSecondaryCredential,
} from "@/lib/postventa-logic";
import { readRawQuotes } from "@/lib/server/admin-storage";
import {
  POSTVENTA_SESSION_COOKIE_NAME,
  POSTVENTA_SESSION_TTL_SECONDS,
  checkPostventaRateLimit,
  createPostventaSessionToken,
  extractClientIp,
} from "@/lib/server/postventa-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function POST(request: Request) {
  const ip = extractClientIp(request);
  const limit = checkPostventaRateLimit({
    bucket: "lookup",
    key: ip,
    maxRequests: 10,
    windowMs: 10 * 60 * 1000,
  });

  if (!limit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        code: "RATE_LIMITED",
        error: `Demasiados intentos en poco tiempo. Espera ${Math.ceil(limit.retryAfterSeconds / 60)} min e inténtalo nuevamente.`,
      },
      { status: 429, headers: NO_STORE_HEADERS },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Cuerpo de solicitud inválido." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  if (!isRecord(body)) {
    return NextResponse.json(
      { ok: false, error: "Solicitud inválida." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const normalizedCode = normalizeSaleId(body.code);
  const verification =
    typeof body.verification === "string" ? body.verification.trim() : "";

  if (!normalizedCode || !verification) {
    return NextResponse.json(
      {
        ok: false,
        code: "MISSING_FIELDS",
        error:
          "Ingresa tu número de venta y tu correo o los últimos 4 dígitos de tu teléfono.",
      },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const rawQuotes = await readRawQuotes();
  const quotes = normalizeQuotesList(rawQuotes);
  const matched = quotes.find(
    (quote) => normalizeSaleId(quote.id) === normalizedCode,
  );

  if (!matched) {
    return NextResponse.json(
      {
        ok: false,
        code: "INVALID_CREDENTIALS",
        error:
          "No pudimos validar esos datos. Verifica tu número de venta y tu correo o últimos 4 dígitos.",
      },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  if (!isQuoteEligibleForPostventa(matched)) {
    return NextResponse.json(
      {
        ok: false,
        code: "NOT_CLOSED",
        error:
          "Tu número de venta aún no está activo en Postventa. Se habilita automáticamente cuando tu instalación finaliza y pasa a estado Instalada.",
      },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  if (!verifyPostventaSecondaryCredential(matched, verification)) {
    return NextResponse.json(
      {
        ok: false,
        code: "INVALID_CREDENTIALS",
        error:
          "No pudimos validar esos datos. Verifica tu número de venta y tu correo o últimos 4 dígitos.",
      },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  const token = createPostventaSessionToken(matched.id);
  const response = NextResponse.json(
    { ok: true, saleId: matched.id, redirectTo: "/postventa/mi-sistema" },
    { status: 200, headers: NO_STORE_HEADERS },
  );

  response.cookies.set(POSTVENTA_SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: POSTVENTA_SESSION_TTL_SECONDS,
  });

  return response;
}

export async function DELETE() {
  const response = NextResponse.json(
    { ok: true },
    { status: 200, headers: NO_STORE_HEADERS },
  );

  response.cookies.set(POSTVENTA_SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });

  return response;
}
