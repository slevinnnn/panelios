import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  normalizeFinalProposal,
  normalizeInstallationStage,
  normalizeLegacyStatus,
  normalizePaymentMethod,
  normalizeQuoteActivityLog,
  normalizeQuoteRecord,
  normalizeRoofLabel,
  normalizeSystemType,
  normalizeTimelineSeenBy,
  normalizeUtilityLabel,
} from "@/lib/admin-quotes-logic";
import type { FinalProposalSpec, LeadStatus } from "@/lib/admin-types";
import { formatPostventaClp } from "@/lib/postventa-logic";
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

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminSession("Admin");
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.error },
      { status: auth.status, headers: NO_STORE_HEADERS },
    );
  }

  const { id } = await context.params;
  const targetId = typeof id === "string" ? id.trim() : "";
  if (!targetId) {
    return NextResponse.json(
      { ok: false, error: "Identificador de venta inválido." },
      { status: 400, headers: NO_STORE_HEADERS },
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

  const isStageOnlyUpdate =
    body.stage !== undefined &&
    Object.keys(body).every((k) => k === "stage" || k === "installedAt");

  let parsedInstalledAt: string | null | "invalid" = null;
  const hasInstalledAt = body.installedAt !== undefined;
  if (hasInstalledAt) {
    parsedInstalledAt = parseOptionalDateIso(body.installedAt);
    if (parsedInstalledAt === "invalid") {
      return NextResponse.json(
        { ok: false, error: "Fecha de instalación inválida." },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }
  }

  const nowIso = new Date().toISOString();
  let updatedRecord: Record<string, unknown> | null = null;
  let validationError: string | null = null;

  await updateRawQuotes((current) => {
    const index = current.findIndex(
      (item) => isRecord(item) && String(item.id ?? "").trim() === targetId,
    );
    if (index === -1) return current;

    const existing = current[index] as Record<string, unknown>;
    const existingNormalized = normalizeQuoteRecord(existing);
    const prevProposal = normalizeFinalProposal(
      existing.finalProposal,
      existingNormalized.createdAt,
    );

    const nextStage =
      body.stage !== undefined
        ? normalizeInstallationStage(body.stage)
        : (prevProposal?.stage ?? "Propuesta final");

    const nextFinalCostClp =
      body.finalCostClp !== undefined
        ? toPositiveNumber(body.finalCostClp)
        : (prevProposal?.finalCostClp ?? existingNormalized.totalCostClp);

    if (!isStageOnlyUpdate && !nextFinalCostClp) {
      validationError = "Debes ingresar un Valor final válido mayor a $0.";
      return current;
    }

    const nextPaymentMethod =
      body.paymentMethod !== undefined
        ? normalizePaymentMethod(body.paymentMethod)
        : (prevProposal?.paymentMethod ?? "Por definir");

    const nextValidityDays =
      body.validityDays !== undefined
        ? Math.min(90, Math.round(toPositiveNumber(body.validityDays) ?? 15))
        : (prevProposal?.validityDays ?? 15);

    const nextScopeNotes =
      body.scopeNotes !== undefined && typeof body.scopeNotes === "string"
        ? body.scopeNotes.trim().slice(0, 2000)
        : (prevProposal?.scopeNotes ?? "");

    const existingContacto = isRecord(existing.contacto) ? existing.contacto : {};
    const existingUbicacion = isRecord(existing.ubicacion)
      ? existing.ubicacion
      : {};
    const existingCalculo = isRecord(existing.calculo) ? existing.calculo : {};

    const nextNombre =
      typeof body.nombre === "string" && body.nombre.trim()
        ? body.nombre.trim()
        : existingNormalized.nombre;
    const nextTelefono =
      typeof body.telefono === "string"
        ? body.telefono.trim()
        : existingNormalized.telefono;
    const nextEmail =
      typeof body.email === "string"
        ? body.email.trim()
        : existingNormalized.email;
    const nextComuna =
      typeof body.comuna === "string"
        ? body.comuna.trim()
        : existingNormalized.comuna;
    const nextDireccion =
      typeof body.direccion === "string"
        ? body.direccion.trim()
        : existingNormalized.direccion;
    const nextUtility =
      body.utility !== undefined
        ? normalizeUtilityLabel(body.utility)
        : existingNormalized.utility;
    const nextSistema =
      body.sistema !== undefined
        ? normalizeSystemType(body.sistema)
        : existingNormalized.sistema;
    const nextTecho =
      body.techo !== undefined
        ? normalizeRoofLabel(body.techo)
        : existingNormalized.techo;

    const nextPanels =
      body.panels !== undefined
        ? toPositiveNumber(body.panels)
        : existingNormalized.panels;
    const nextPanelWatts =
      body.panelWatts !== undefined
        ? (toPositiveNumber(body.panelWatts) ?? 585)
        : (existingNormalized.panelWatts ?? 585);
    const nextPanelType =
      typeof body.panelType === "string" && body.panelType.trim()
        ? body.panelType.trim()
        : (existingNormalized.panelType ?? "Monocristalino");
    const nextKwp =
      body.kwp !== undefined
        ? toPositiveNumber(body.kwp)
        : (existingNormalized.kwp ??
          (nextPanels
            ? Math.round(((nextPanels * nextPanelWatts) / 1000) * 100) / 100
            : null));
    const nextEstKwhMonth =
      body.estKwhMonth !== undefined
        ? toPositiveNumber(body.estKwhMonth)
        : existingNormalized.estKwhMonth;
    const nextInverterLabel =
      typeof body.inverterLabel === "string" && body.inverterLabel.trim()
        ? body.inverterLabel.trim()
        : existingNormalized.inverterLabel;
    const nextBatteryCount =
      body.batteryCount !== undefined
        ? (toNonNegativeNumber(body.batteryCount) ?? 0)
        : existingNormalized.batteryCount;
    const nextBatteryKwh =
      body.batteryKwh !== undefined
        ? (toNonNegativeNumber(body.batteryKwh) ?? 0)
        : existingNormalized.batteryKwh;
    const nextMonthlyBenefitClp =
      body.monthlyBenefitClp !== undefined
        ? toPositiveNumber(body.monthlyBenefitClp)
        : existingNormalized.monthlyBenefitClp;
    const nextAnnualSavingsClp =
      body.annualSavingsClp !== undefined
        ? toPositiveNumber(body.annualSavingsClp)
        : (existingNormalized.annualSavingsClp ??
          (nextMonthlyBenefitClp ? nextMonthlyBenefitClp * 12 : null));

    const prevStatus = normalizeLegacyStatus(existing.status);
    const nextStatus: LeadStatus =
      nextStage === "Instalada" ? "Cerrado" : prevStatus;
    const nextInstalledAt = hasInstalledAt
      ? (parsedInstalledAt as string | null)
      : nextStage === "Instalada" && !existingNormalized.installedAt
        ? nowIso
        : existingNormalized.installedAt ?? null;

    const finalProposal: FinalProposalSpec = {
      stage: nextStage,
      finalCostClp: nextFinalCostClp ? Math.round(nextFinalCostClp) : null,
      paymentMethod: nextPaymentMethod,
      validityDays: nextValidityDays,
      scopeNotes: nextScopeNotes,
      origin: prevProposal?.origin ?? "cotizador",
      createdAt: prevProposal?.createdAt ?? nowIso,
      updatedAt: nowIso,
      updatedByName: auth.user.name,
    };

    const existingActivityLog = normalizeQuoteActivityLog(existing.activityLog, {
      createdAt: existingNormalized.createdAt,
      nombre: nextNombre,
      sistema: nextSistema,
      comuna: nextComuna,
    });

    const summaryText = prevProposal
      ? isStageOnlyUpdate
        ? `Actualizó etapa de instalación a "${nextStage}"`
        : "Actualizó cotización final del proyecto"
      : "Creó cotización final del proyecto";
    const detailParts: string[] = [nextStage];
    if (finalProposal.finalCostClp) {
      detailParts.push(
        `Valor final ${formatPostventaClp(finalProposal.finalCostClp)} CLP`,
      );
    }

    const nextActivityLog = [
      {
        id: `act-${crypto.randomUUID().slice(0, 8)}`,
        type: "final_proposal_updated",
        summary: summaryText,
        detail: detailParts.join(" · "),
        noteId: null,
        createdAt: nowIso,
        actorId: auth.user.id,
        actorName: auth.user.name,
        actorRole: auth.user.role,
      },
      ...existingActivityLog,
    ];

    const next: Record<string, unknown> = {
      ...existing,
      status: nextStatus,
      installedAt: nextInstalledAt,
      sistema: nextSistema,
      techo: nextTecho,
      contacto: {
        ...existingContacto,
        nombre: nextNombre,
        telefono: nextTelefono,
        email: nextEmail,
      },
      ubicacion: {
        ...existingUbicacion,
        comuna: nextComuna,
        address: nextDireccion,
        utility: nextUtility,
      },
      calculo: {
        ...existingCalculo,
        panels: nextPanels,
        panelWatts: nextPanelWatts,
        panelType: nextPanelType,
        kwp: nextKwp,
        estKwhMonth: nextEstKwhMonth,
        inverterLabel: nextInverterLabel,
        batteryCount: nextBatteryCount,
        batteryKwh: nextBatteryKwh,
        totalCostClp: finalProposal.finalCostClp ?? existingNormalized.totalCostClp,
        monthlyBenefitClp: nextMonthlyBenefitClp,
        annualSavingsClp: nextAnnualSavingsClp,
      },
      finalProposal,
      activityLog: nextActivityLog,
      timelineSeenBy: normalizeTimelineSeenBy(existing.timelineSeenBy),
    };

    updatedRecord = next;
    const copy = [...current];
    copy[index] = next;
    return copy;
  });

  if (validationError) {
    return NextResponse.json(
      { ok: false, error: validationError },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  if (!updatedRecord) {
    return NextResponse.json(
      { ok: false, error: "Cotización no encontrada." },
      { status: 404, headers: NO_STORE_HEADERS },
    );
  }

  const normalized = normalizeQuoteRecord(updatedRecord);

  await appendAuditEntry(
    { id: auth.user.id, name: auth.user.name, role: auth.user.role },
    `Guardó cotización final de ${normalized.id} (${normalized.finalProposal?.stage ?? "Propuesta final"})`,
  );

  void broadcastCrmEvent({
    type: "quote_updated",
    resourceId: normalized.id,
    at: nowIso,
  });

  return NextResponse.json(
    { ok: true, quote: normalized },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}
