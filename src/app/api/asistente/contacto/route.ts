import { NextResponse } from "next/server";
import { checkAssistantContactRateLimit } from "@/lib/assistant-logic";
import { sendAssistantContactLeadEmail } from "@/lib/server/notifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "local-client";
}

function isValidContactValue(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.length < 6 || trimmed.length > 120) return false;
  const looksLikeEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
  if (looksLikeEmail) return true;
  const digits = trimmed.replace(/\D/g, "");
  return digits.length >= 8 && digits.length <= 15 && /^[+\d\s().-]+$/.test(trimmed);
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Formato de solicitud inválido." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json(
      { ok: false, error: "Cuerpo de solicitud inválido." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const record = body as Record<string, unknown>;

  // Honeypot silencioso contra bots
  if (typeof record.website === "string" && record.website.trim().length > 0) {
    return NextResponse.json(
      { ok: true, message: "Recibimos tus datos. Te contactaremos pronto." },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  }

  const ip = getClientIp(request);
  if (!checkAssistantContactRateLimit(ip)) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Ya recibimos varias solicitudes desde tu conexión. También puedes escribirnos directo por WhatsApp.",
      },
      { status: 429, headers: NO_STORE_HEADERS },
    );
  }

  const name =
    typeof record.name === "string" ? record.name.trim().slice(0, 80) : "";
  const contact =
    typeof record.contact === "string"
      ? record.contact.trim().slice(0, 120)
      : "";
  const note =
    typeof record.note === "string" ? record.note.trim().slice(0, 300) : "";
  const routeOrigin =
    typeof record.routeOrigin === "string" &&
    record.routeOrigin.trim().startsWith("/")
      ? record.routeOrigin.trim().slice(0, 120)
      : "/";
  const conversationSnippet =
    typeof record.conversationSnippet === "string"
      ? record.conversationSnippet.trim().slice(0, 320)
      : "";

  if (name.length < 2) {
    return NextResponse.json(
      { ok: false, error: "Ingresa tu nombre para poder contactarte." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  if (!isValidContactValue(contact)) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Ingresa un teléfono válido (ej. +56 9 1234 5678) o un correo electrónico válido.",
      },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  await sendAssistantContactLeadEmail({
    name,
    contact,
    note,
    routeOrigin,
    conversationSnippet,
  });

  return NextResponse.json(
    {
      ok: true,
      message:
        "¡Listo! Recibimos tus datos y un especialista de Panelios te contactará a la brevedad.",
    },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}
