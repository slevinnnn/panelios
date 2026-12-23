import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  captureInitialSnapshotFromQuote,
  getMissingFinalProposalFields,
  normalizeFinalProposal,
  normalizeInitialSnapshot,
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
import type {
  FinalProposalSpec,
  FinalProposalStatus,
  LeadStatus,
} from "@/lib/admin-types";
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

function toPositiveDecimal(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return value;
  }
  if (typeof value === "string" && value.trim()) {
    const cleaned = Number(value.trim().replace(",", "."));
    if (Number.isFinite(cleaned) && cleaned > 0) return cleaned;
  }
  return null;
}

function toNonNegativeDecimal(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
    return value;
  }
  if (typeof value === "string" && value.trim()) {
    const cleaned = Number(value.trim().replace(",", "."));
    if (Number.isFinite(cleaned) && cleaned >= 0) return cleaned;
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

  const rawAction =
    body.action === "draft" || body.action === "generate"
      ? body.action
      : null;

  const isStageOnlyUpdate =
    rawAction === null &&
    body.stage !== undefined &&
    Object.keys(body).every((k) => k === "stage" || k === "installedAt");

  const effectiveAction: "stage" | "draft" | "generate" = isStageOnlyUpdate
    ? "stage"
    : (rawAction ?? "generate");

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
  let missingFieldsOut: string[] = [];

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

    // Congela la foto original de la cotización web la PRIMERA vez que se edita/genera
    const preservedInitialSnapshot =
      normalizeInitialSnapshot(existing.initialSnapshot) ??
      (prevProposal?.origin === "manual"
        ? null
        : captureInitialSnapshotFromQuote(existingNormalized));

    const nextStage =
      body.stage !== undefined
        ? normalizeInstallationStage(body.stage)
        : (prevProposal?.stage ?? "Por instalar");

    const nextFinalCostClp =
      body.finalCostClp !== undefined
        ? toPositiveNumber(body.finalCostClp)
        : (prevProposal?.finalCostClp ?? existingNormalized.totalCostClp);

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
      typeof body.nombre === "string"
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
        ? toPositiveNumber(body.panelWatts)
        : (existingNormalized.panelWatts ?? 585);
    const nextPanelType =
      typeof body.panelType === "string"
        ? body.panelType.trim()
        : (existingNormalized.panelType ?? "Monocristalino");
    const nextKwp =
      body.kwp !== undefined
        ? toPositiveDecimal(body.kwp)
        : (existingNormalized.kwp ??
          (nextPanels && nextPanelWatts
            ? Math.round(((nextPanels * nextPanelWatts) / 1000) * 100) / 100
            : null));
    const nextEstKwhMonth =
      body.estKwhMonth !== undefined
        ? toPositiveNumber(body.estKwhMonth)
        : existingNormalized.estKwhMonth;
    const nextInverterLabel =
      typeof body.inverterLabel === "string"
        ? body.inverterLabel.trim()
        : (existingNormalized.inverterLabel ?? "");
    const nextBatteryCount =
      body.batteryCount !== undefined
        ? (toNonNegativeNumber(body.batteryCount) ?? 0)
        : existingNormalized.batteryCount;
    const nextBatteryKwh =
      body.batteryKwh !== undefined
        ? (toNonNegativeDecimal(body.batteryKwh) ?? 0)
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

    if (effectiveAction === "generate") {
      const missing = getMissingFinalProposalFields({
        nombre: nextNombre,
        telefono: nextTelefono,
        email: nextEmail,
        comuna: nextComuna,
        direccion: nextDireccion,
        utility: nextUtility,
        techo: nextTecho,
        sistema: nextSistema,
        panels: nextPanels,
        panelWatts: nextPanelWatts,
        panelType: nextPanelType,
        kwp: nextKwp,
        estKwhMonth: nextEstKwhMonth,
        inverterLabel: nextInverterLabel,
        batteryCount: nextBatteryCount,
        batteryKwh: nextBatteryKwh,
        finalCostClp: nextFinalCostClp,
        monthlyBenefitClp: nextMonthlyBenefitClp,
        annualSavingsClp: nextAnnualSavingsClp,
        validityDays: nextValidityDays,
        paymentMethod: nextPaymentMethod,
      });

      if (missing.length > 0) {
        missingFieldsOut = missing;
        validationError = `Faltan campos obligatorios para generar la cotización final: ${missing.join(", ")}.`;
        return current;
      }
    }

    const nextProposalStatus: FinalProposalStatus =
      effectiveAction === "generate" ||
      effectiveAction === "stage" ||
      prevProposal?.status === "final"
        ? "final"
        : "draft";

    const prevStatus = normalizeLegacyStatus(existing.status);
    // Al generar la cotización final (o marcar Instalada), pasa automáticamente a Cerrado
    const nextStatus: LeadStatus =
      effectiveAction === "generate" || nextStage === "Instalada"
        ? "Cerrado"
        : prevStatus;

    const nextInstalledAt = hasInstalledAt
      ? (parsedInstalledAt as string | null)
      : nextStage === "Instalada" && !existingNormalized.installedAt
        ? nowIso
        : existingNormalized.installedAt ?? null;

    const finalProposal: FinalProposalSpec = {
      status: nextProposalStatus,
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

    const summaryText =
      effectiveAction === "stage"
        ? `Actualizó etapa de instalación a "${nextStage}"`
        : effectiveAction === "draft"
          ? prevProposal?.status === "final"
            ? "Actualizó datos de la cotización final"
            : "Guardó borrador de cotización final"
          : prevProposal?.status === "final"
            ? "Actualizó cotización final del proyecto"
            : "Generó cotización final (venta cerrada)";

    const detailParts: string[] = [];
    if (nextProposalStatus === "final") {
      detailParts.push(nextStage);
    } else {
      detailParts.push("Borrador");
    }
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
        inverterLabel: nextInverterLabel || null,
        batteryCount: nextBatteryCount,
        batteryKwh: nextBatteryKwh,
        totalCostClp:
          finalProposal.finalCostClp ?? existingNormalized.totalCostClp,
        monthlyBenefitClp: nextMonthlyBenefitClp,
        annualSavingsClp: nextAnnualSavingsClp,
      },
      finalProposal,
      ...(preservedInitialSnapshot
        ? { initialSnapshot: preservedInitialSnapshot }
        : {}),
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
      { ok: false, error: validationError, missingFields: missingFieldsOut },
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
    effectiveAction === "generate"
      ? `Generó cotización final de ${normalized.id} (estado Cerrado · ${normalized.finalProposal?.stage ?? "Por instalar"})`
      : effectiveAction === "stage"
        ? `Cambió etapa de instalación de ${normalized.id} a "${normalized.finalProposal?.stage}"`
        : `Guardó avances en cotización final de ${normalized.id}`,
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
