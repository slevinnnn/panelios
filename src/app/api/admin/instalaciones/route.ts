import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  normalizeInstallationStage,
  normalizePaymentMethod,
  normalizeQuoteRecord,
  normalizeRoofLabel,
  normalizeSystemType,
  normalizeUtilityLabel,
} from "@/lib/admin-quotes-logic";
import type { FinalProposalSpec, LeadStatus } from "@/lib/admin-types";
import { formatPostventaClp, generateUniqueSaleId } from "@/lib/postventa-logic";
import { requireAdminSession } from "@/lib/server/admin-auth";
import { appendAuditEntry, updateRawQuotes } from "@/lib/server/admin-storage";
import { broadcastCrmEvent } from "@/lib/server/supabase-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toPositiveNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return value;
  }
  if (typeof value === "string" && value.trim()) {
    const cleaned = Number(value.replace(/\./g, "").replace(",", "."));
    if (Number.isFinite(cleaned) && cleaned > 0) return cleaned;
  }
  return null;
}

function toNonNegativeNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
    return value;
  }
  if (typeof value === "string" && value.trim()) {
    const cleaned = Number(value.replace(/\./g, "").replace(",", "."));
    if (Number.isFinite(cleaned) && cleaned >= 0) return cleaned;
  }
  return null;
}

function parseOptionalDateIso(raw: unknown): string | null | "invalid" {
  if (raw === undefined || raw === null || raw === "") return null;
  if (typeof raw !== "string") return "invalid";
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const ts = Date.parse(trimmed);
  if (!Number.isFinite(ts)) return "invalid";
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? `${trimmed}T12:00:00.000Z`
    : new Date(ts).toISOString();
}

export async function POST(request: Request) {
  const auth = await requireAdminSession("Admin");
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.error },
      { status: auth.status, headers: NO_STORE_HEADERS },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Cuerpo de solicitud JSON inválido." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  if (!isRecord(body)) {
    return NextResponse.json(
      { ok: false, error: "Cuerpo de solicitud inválido." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const nombre = typeof body.nombre === "string" ? body.nombre.trim() : "";
  if (!nombre) {
    return NextResponse.json(
      { ok: false, error: "Debes ingresar el nombre del cliente." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const finalCostClp = toPositiveNumber(body.finalCostClp);
  if (!finalCostClp) {
    return NextResponse.json(
      { ok: false, error: "Debes ingresar un Valor final válido mayor a $0." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const parsedInstalledAt = parseOptionalDateIso(body.installedAt);
  if (parsedInstalledAt === "invalid") {
    return NextResponse.json(
      { ok: false, error: "Fecha de instalación inválida." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const nowIso = new Date().toISOString();
  const stage = normalizeInstallationStage(body.stage);
  const paymentMethod = normalizePaymentMethod(body.paymentMethod);
  const rawValidity = toPositiveNumber(body.validityDays);
  const validityDays = rawValidity ? Math.min(90, Math.round(rawValidity)) : 15;
  const scopeNotes =
    typeof body.scopeNotes === "string" ? body.scopeNotes.trim().slice(0, 2000) : "";

  const telefono = typeof body.telefono === "string" ? body.telefono.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const ownerRelation =
    typeof body.ownerRelation === "string" && body.ownerRelation.trim()
      ? body.ownerRelation.trim()
      : "Propietario";
  const comuna = typeof body.comuna === "string" ? body.comuna.trim() : "";
  const direccion =
    typeof body.direccion === "string" ? body.direccion.trim() : "";
  const utility = normalizeUtilityLabel(body.utility);
  const sistema = normalizeSystemType(body.sistema);
  const techo = normalizeRoofLabel(body.techo);

  const panels = toPositiveNumber(body.panels);
  const panelWatts = toPositiveNumber(body.panelWatts) ?? 585;
  const panelType =
    typeof body.panelType === "string" && body.panelType.trim()
      ? body.panelType.trim()
      : "Monocristalino";
  const kwp =
    toPositiveNumber(body.kwp) ??
    (panels ? Math.round(((panels * panelWatts) / 1000) * 100) / 100 : null);
  const estKwhMonth = toPositiveNumber(body.estKwhMonth);
  const inverterLabel =
    typeof body.inverterLabel === "string" && body.inverterLabel.trim()
      ? body.inverterLabel.trim()
      : `Inversor ${sistema}`;
  const batteryCount = toNonNegativeNumber(body.batteryCount) ?? 0;
  const batteryKwh = toNonNegativeNumber(body.batteryKwh) ?? 0;
  const monthlyBenefitClp = toPositiveNumber(body.monthlyBenefitClp);
  const annualSavingsClp =
    toPositiveNumber(body.annualSavingsClp) ??
    (monthlyBenefitClp ? monthlyBenefitClp * 12 : null);

  const leadStatus: LeadStatus =
    stage === "Instalada" ? "Cerrado" : "Visita técnica";
  const effectiveInstalledAt =
    parsedInstalledAt ?? (stage === "Instalada" ? nowIso : null);

  const finalProposal: FinalProposalSpec = {
    stage,
    finalCostClp: Math.round(finalCostClp),
    paymentMethod,
    validityDays,
    scopeNotes,
    origin: "manual",
    createdAt: nowIso,
    updatedAt: nowIso,
    updatedByName: auth.user.name,
  };

  let savedRecord: Record<string, unknown> | null = null;
  await updateRawQuotes((current) => {
    const existingIds = current
      .map((item) => (isRecord(item) ? String(item.id ?? "") : ""))
      .filter(Boolean);
    const uniqueSaleId = generateUniqueSaleId(existingIds);

    const record: Record<string, unknown> = {
      id: uniqueSaleId,
      createdAt: nowIso,
      installedAt: effectiveInstalledAt,
      status: leadStatus,
      source: "manual-instalacion",
      notes: "",
      noteEntries: [],
      timelineSeenBy: { [auth.user.id]: nowIso },
      owner: ownerRelation,
      sistema,
      techo,
      ubicacion: {
        comuna,
        address: direccion,
        utility,
      },
      contacto: {
        nombre,
        telefono,
        email,
      },
      calculo: {
        panels,
        panelWatts,
        panelType,
        kwp,
        estKwhMonth,
        inverterLabel,
        batteryCount,
        batteryKwh,
        totalCostClp: Math.round(finalCostClp),
        monthlyBenefitClp,
        annualSavingsClp,
      },
      finalProposal,
      activityLog: [
        {
          id: `act-${crypto.randomUUID().slice(0, 8)}`,
          type: "final_proposal_updated",
          summary: "Creó documento de cotización final manualmente",
          detail: `${stage} · Valor final ${formatPostventaClp(finalCostClp)} CLP`,
          noteId: null,
          createdAt: nowIso,
          actorId: auth.user.id,
          actorName: auth.user.name,
          actorRole: auth.user.role,
        },
      ],
    };

    savedRecord = record;
    return [record, ...current];
  });

  const normalized = normalizeQuoteRecord(savedRecord);

  await appendAuditEntry(
    { id: auth.user.id, name: auth.user.name, role: auth.user.role },
    `Creó documento manual de instalación ${normalized.id} para ${normalized.nombre} (Valor final ${formatPostventaClp(finalCostClp)})`,
  );

  void broadcastCrmEvent({
    type: "quote_created",
    resourceId: normalized.id,
    at: nowIso,
  });

  return NextResponse.json(
    { ok: true, quote: normalized },
    { status: 201, headers: NO_STORE_HEADERS },
  );
}
