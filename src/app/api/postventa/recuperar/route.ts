import { NextResponse } from "next/server";
import {
  isQuoteEligibleForPostventa,
  normalizeQuotesList,
} from "@/lib/admin-quotes-logic";
import { POSTVENTA_HERO } from "@/lib/postventa-data";
import { readRawQuotes } from "@/lib/server/admin-storage";
import { sendSaleIdRecoveryEmail } from "@/lib/server/notifications";
import {
  checkPostventaRateLimit,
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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Cuerpo de solicitud inválido." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  if (!isRecord(body) || typeof body.email !== "string") {
    return NextResponse.json(
      { ok: false, error: "Ingresa un correo electrónico válido." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const email = body.email.trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json(
      { ok: false, error: "Ingresa un correo electrónico válido." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  // Rate limit por IP y por correo para evitar spam a correos de terceros
  const ipLimit = checkPostventaRateLimit({
    bucket: "recovery",
    key: `ip:${ip}`,
    maxRequests: 5,
    windowMs: 15 * 60 * 1000,
  });
  const emailLimit = checkPostventaRateLimit({
    bucket: "recovery",
    key: `email:${email}`,
    maxRequests: 3,
    windowMs: 15 * 60 * 1000,
  });

  if (!ipLimit.allowed || !emailLimit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Ya enviamos solicitudes recientes de recuperación. Espera unos minutos antes de intentarlo nuevamente.",
      },
      { status: 429, headers: NO_STORE_HEADERS },
    );
  }

  const rawQuotes = await readRawQuotes();
  const quotes = normalizeQuotesList(rawQuotes);
  const matchingClosed = quotes.filter(
    (q) =>
      isQuoteEligibleForPostventa(q) &&
      q.email.trim().toLowerCase() === email,
  );

  if (matchingClosed.length > 0) {
    // No exponemos errores de entrega al visitante para evitar enumeración
    void sendSaleIdRecoveryEmail(email, matchingClosed).catch(() => undefined);
  }

  // Respuesta SIEMPRE neutra e idéntica exista o no el correo (anti-enumeración)
  return NextResponse.json(
    {
      ok: true,
      message: POSTVENTA_HERO.recoveryNeutralMessage,
    },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}
