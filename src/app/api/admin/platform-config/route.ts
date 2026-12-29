import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import {
  createDefaultPlatformConfig,
  validatePricingAndTariffs,
} from "@/lib/admin-config-logic";
import type { PlatformConfig, PlatformSwitches } from "@/lib/admin-types";
import { requireAdminSession } from "@/lib/server/admin-auth";
import {
  appendAuditEntry,
  readPlatformConfig,
  writePlatformConfig,
} from "@/lib/server/admin-storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

function revalidatePublicPlatformRoutes() {
  try {
    revalidatePath("/", "layout");
    revalidatePath("/cotizador");
    revalidatePath("/financiamiento");
  } catch {
    // En entornos de test unitario fuera del runtime de Next.js puede no existir request store
  }
}

const SWITCH_LABELS: Readonly<Record<keyof PlatformSwitches, string>> = {
  cotizadorActive: "Cotizador público activo",
  showPricesToClient: "Mostrar precios estimados al cliente",
  maintenanceMode: "Modo mantención",
  notifyQuotesByEmail: "Notificar cotizaciones por correo",
  notifyQuotesByWhatsapp: "Notificar cotizaciones por WhatsApp",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseSwitchesPatch(
  raw: unknown
): { ok: true; patch: Partial<PlatformSwitches> } | { ok: false; error: string } {
  if (!isRecord(raw)) {
    return { ok: false, error: "Formato inválido para los interruptores." };
  }

  const patch: Partial<PlatformSwitches> = {};
  const allowedKeys: Array<keyof PlatformSwitches> = [
    "cotizadorActive",
    "showPricesToClient",
    "maintenanceMode",
    "notifyQuotesByEmail",
    "notifyQuotesByWhatsapp",
  ];

  for (const key of allowedKeys) {
    if (raw[key] !== undefined) {
      if (typeof raw[key] !== "boolean") {
        return {
          ok: false,
          error: `El interruptor "${SWITCH_LABELS[key]}" debe ser verdadero o falso.`,
        };
      }
      patch[key] = raw[key];
    }
  }

  if (Object.keys(patch).length === 0) {
    return {
      ok: false,
      error: "Debes indicar al menos un interruptor válido para actualizar.",
    };
  }

  return { ok: true, patch };
}

function describeSwitchChanges(
  previous: PlatformSwitches,
  next: PlatformSwitches
): string {
  const changes: string[] = [];
  for (const key of Object.keys(SWITCH_LABELS) as Array<
    keyof PlatformSwitches
  >) {
    if (previous[key] !== next[key]) {
      changes.push(
        `${next[key] ? "Activó" : "Desactivó"} "${SWITCH_LABELS[key]}"`
      );
    }
  }
  return changes.length > 0
    ? changes.join("; ")
    : "Actualizó los interruptores globales de plataforma";
}

export async function GET() {
  const auth = await requireAdminSession("Super Admin");
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.error },
      { status: auth.status, headers: NO_STORE_HEADERS }
    );
  }

  const config = await readPlatformConfig();
  return NextResponse.json(
    { config },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}

export async function PUT(request: Request) {
  const auth = await requireAdminSession("Super Admin");
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.error },
      { status: auth.status, headers: NO_STORE_HEADERS }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Cuerpo de solicitud JSON inválido." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  if (!isRecord(body)) {
    return NextResponse.json(
      { ok: false, error: "Payload de configuración inválido." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const now = new Date();
  const current = await readPlatformConfig();
  const actor = {
    id: auth.user.id,
    name: auth.user.name,
    role: auth.user.role,
  };

  if (body.action === "restore-defaults") {
    const defaults = createDefaultPlatformConfig();
    const nextConfig: PlatformConfig = {
      pricing: defaults.pricing,
      tariffs: defaults.tariffs,
      switches: current.switches,
      updatedAt: now.toISOString(),
    };
    const saved = await writePlatformConfig(nextConfig);
    revalidatePublicPlatformRoutes();
    await appendAuditEntry(
      actor,
      "Restauró precios comerciales y tarifas eléctricas a los valores por defecto",
      now
    );
    return NextResponse.json(
      { ok: true, config: saved },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  }

  const hasPricingOrTariffs =
    body.pricing !== undefined || body.tariffs !== undefined;
  const hasSwitches = body.switches !== undefined;

  if (!hasPricingOrTariffs && !hasSwitches) {
    return NextResponse.json(
      { ok: false, error: "Debes enviar precios/tarifas o interruptores válidos." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  let nextPricing = current.pricing;
  let nextTariffs = current.tariffs;
  let nextSwitches = current.switches;

  if (hasPricingOrTariffs) {
    const validation = validatePricingAndTariffs({
      pricing: body.pricing,
      tariffs: body.tariffs,
    });
    if (!validation.valid) {
      return NextResponse.json(
        { ok: false, error: validation.message, errors: validation.errors },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    nextPricing = validation.pricing;
    nextTariffs = validation.tariffs;
  }

  if (hasSwitches) {
    const parsedSwitches = parseSwitchesPatch(body.switches);
    if (!parsedSwitches.ok) {
      return NextResponse.json(
        { ok: false, error: parsedSwitches.error },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    nextSwitches = {
      ...current.switches,
      ...parsedSwitches.patch,
    };
  }

  const saved = await writePlatformConfig({
    pricing: nextPricing,
    tariffs: nextTariffs,
    switches: nextSwitches,
    updatedAt: now.toISOString(),
  });
  revalidatePublicPlatformRoutes();

  if (hasPricingOrTariffs && hasSwitches) {
    await appendAuditEntry(
      actor,
      `Actualizó precios/tarifas y ${describeSwitchChanges(current.switches, nextSwitches).toLowerCase()}`,
      now
    );
  } else if (hasPricingOrTariffs) {
    await appendAuditEntry(
      actor,
      "Actualizó precios comerciales y tarifas eléctricas del cotizador",
      now
    );
  } else {
    await appendAuditEntry(
      actor,
      describeSwitchChanges(current.switches, nextSwitches),
      now
    );
  }

  return NextResponse.json(
    { ok: true, config: saved },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}
