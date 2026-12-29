"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlertCircle, CheckCircle2, Save, Sparkles, X } from "lucide-react";
import { getMissingFinalProposalFields } from "@/lib/admin-quotes-logic";
import {
  INSTALLATION_STAGES,
  OFFICIAL_ROOF_LABELS,
  OFFICIAL_SYSTEM_TYPES,
  OFFICIAL_UTILITIES,
  PAYMENT_METHOD_OPTIONS,
  type InstallationStage,
  type NormalizedQuote,
  type PaymentMethodOption,
} from "@/lib/admin-types";
import {
  DEFAULT_PANEL_WATTS,
  resolveValidPanelWatts,
  type SystemType,
} from "@/lib/cotizador-logic";
import { mapFinancingPlanToPaymentMethod } from "@/lib/financiamiento-logic";
import { formatPostventaClp, toDateInputValue } from "@/lib/postventa-logic";

export interface FinalProposalFormPayload {
  nombre: string;
  telefono: string;
  email: string;
  ownerRelation: string;
  comuna: string;
  direccion: string;
  utility: string;
  techo: string;
  sistema: SystemType;
  panels: number | null;
  panelWatts: number | null;
  panelType: string;
  kwp: number | null;
  estKwhMonth: number | null;
  inverterLabel: string;
  batteryCount: number;
  batteryKwh: number;
  finalCostClp: number | null;
  monthlyBenefitClp: number | null;
  annualSavingsClp: number | null;
  stage: InstallationStage;
  paymentMethod: PaymentMethodOption;
  validityDays: number | null;
  installedAt: string | null;
  scopeNotes: string;
}

export interface FinalProposalSaveResult {
  ok: boolean;
  quote?: NormalizedQuote;
  error?: string;
}

export interface AdminFinalProposalModalProps {
  mode: "edit" | "create" | null;
  quote: NormalizedQuote | null;
  defaultPanelWatts?: number;
  onClose: () => void;
  onSaveDraft: (
    quoteId: string,
    payload: FinalProposalFormPayload,
  ) => Promise<FinalProposalSaveResult>;
  onGenerateFinal: (
    quoteId: string,
    payload: FinalProposalFormPayload,
  ) => Promise<FinalProposalSaveResult>;
  onCreateManual: (
    payload: FinalProposalFormPayload,
  ) => Promise<FinalProposalSaveResult>;
}

interface FormState {
  nombre: string;
  telefono: string;
  email: string;
  ownerRelation: string;
  comuna: string;
  direccion: string;
  utility: string;
  techo: string;
  sistema: SystemType;
  panels: string;
  panelWatts: string;
  panelType: string;
  kwp: string;
  estKwhMonth: string;
  inverterLabel: string;
  batteryCount: string;
  batteryKwh: string;
  finalCostClp: string;
  monthlyBenefitClp: string;
  annualSavingsClp: string;
  stage: InstallationStage;
  paymentMethod: PaymentMethodOption;
  validityDays: string;
  installedAt: string;
  scopeNotes: string;
}

function buildInitialFormState(
  mode: "edit" | "create",
  quote: NormalizedQuote | null,
  defaultPanelWatts = DEFAULT_PANEL_WATTS,
): FormState {
  const safeDefaultWatts = resolveValidPanelWatts(
    defaultPanelWatts,
    DEFAULT_PANEL_WATTS,
  );
  if (mode === "edit" && quote) {
    const proposal = quote.finalProposal;
    return {
      nombre: quote.nombre || "",
      telefono: quote.telefono || "",
      email: quote.email || "",
      ownerRelation: quote.ownerRelation || "Propietario",
      comuna: quote.comuna || "",
      direccion: quote.direccion || "",
      utility: quote.utility || "Enel",
      techo:
        quote.techo && quote.techo !== "Otro / sin especificar"
          ? quote.techo
          : OFFICIAL_ROOF_LABELS[0],
      sistema: quote.sistema || "On-Grid",
      panels: quote.panels ? String(quote.panels) : "",
      panelWatts: quote.panelWatts
        ? String(quote.panelWatts)
        : String(safeDefaultWatts),
      panelType: quote.panelType || "Monocristalino",
      kwp: quote.kwp ? String(quote.kwp) : "",
      estKwhMonth: quote.estKwhMonth ? String(quote.estKwhMonth) : "",
      inverterLabel: quote.inverterLabel || `Inversor ${quote.sistema}`,
      batteryCount:
        quote.batteryCount !== null && quote.batteryCount !== undefined
          ? String(quote.batteryCount)
          : "0",
      batteryKwh:
        quote.batteryKwh !== null && quote.batteryKwh !== undefined
          ? String(quote.batteryKwh)
          : "0",
      finalCostClp:
        proposal?.finalCostClp !== null && proposal?.finalCostClp !== undefined
          ? String(proposal.finalCostClp)
          : quote.totalCostClp
            ? String(quote.totalCostClp)
            : "",
      monthlyBenefitClp: quote.monthlyBenefitClp
        ? String(quote.monthlyBenefitClp)
        : "",
      annualSavingsClp: quote.annualSavingsClp
        ? String(quote.annualSavingsClp)
        : "",
      stage: proposal?.stage ?? "Por instalar",
      paymentMethod:
        proposal?.paymentMethod && proposal.paymentMethod !== "Por definir"
          ? proposal.paymentMethod
          : mapFinancingPlanToPaymentMethod(quote.financingPlan),
      validityDays: String(proposal?.validityDays ?? 15),
      installedAt: toDateInputValue(quote.installedAt),
      scopeNotes: proposal?.scopeNotes ?? "",
    };
  }

  return {
    nombre: "",
    telefono: "",
    email: "",
    ownerRelation: "Propietario",
    comuna: "",
    direccion: "",
    utility: "Enel",
    techo: OFFICIAL_ROOF_LABELS[0],
    sistema: "Híbrido",
    panels: "8",
    panelWatts: String(safeDefaultWatts),
    panelType: "Monocristalino",
    kwp: String(Math.round(((8 * safeDefaultWatts) / 1000) * 100) / 100),
    estKwhMonth: "640",
    inverterLabel: "Inversor Híbrido 5 kW",
    batteryCount: "1",
    batteryKwh: "5",
    finalCostClp: "",
    monthlyBenefitClp: "",
    annualSavingsClp: "",
    stage: "Por instalar",
    paymentMethod: "Por definir",
    validityDays: "15",
    installedAt: "",
    scopeNotes: "",
  };
}

function parseIntOrNull(raw: string): number | null {
  const cleaned = raw.trim().replace(/\./g, "").replace(",", ".");
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) && num > 0 ? Math.round(num) : null;
}

function parseDecimalOrNull(raw: string): number | null {
  const cleaned = raw.trim().replace(",", ".");
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function parseNonNegDecimal(raw: string): number {
  const cleaned = raw.trim().replace(",", ".");
  if (!cleaned) return 0;
  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 0 ? num : 0;
}

function buildPayloadFromForm(form: FormState): FinalProposalFormPayload {
  const parsedValidity = parseIntOrNull(form.validityDays);
  return {
    nombre: form.nombre.trim(),
    telefono: form.telefono.trim(),
    email: form.email.trim(),
    ownerRelation: form.ownerRelation.trim() || "Propietario",
    comuna: form.comuna.trim(),
    direccion: form.direccion.trim(),
    utility: form.utility,
    techo: form.techo,
    sistema: form.sistema,
    panels: parseIntOrNull(form.panels),
    panelWatts: parseIntOrNull(form.panelWatts),
    panelType: form.panelType.trim(),
    kwp: parseDecimalOrNull(form.kwp),
    estKwhMonth: parseIntOrNull(form.estKwhMonth),
    inverterLabel: form.inverterLabel.trim(),
    batteryCount: Math.round(parseNonNegDecimal(form.batteryCount)),
    batteryKwh: parseNonNegDecimal(form.batteryKwh),
    finalCostClp: parseIntOrNull(form.finalCostClp),
    monthlyBenefitClp: parseIntOrNull(form.monthlyBenefitClp),
    annualSavingsClp: parseIntOrNull(form.annualSavingsClp),
    stage: form.stage,
    paymentMethod: form.paymentMethod,
    validityDays: parsedValidity
      ? Math.min(90, Math.max(1, parsedValidity))
      : null,
    installedAt: form.installedAt.trim() || null,
    scopeNotes: form.scopeNotes.trim(),
  };
}

export function AdminFinalProposalModal({
  mode,
  quote,
  defaultPanelWatts = DEFAULT_PANEL_WATTS,
  onClose,
  onSaveDraft,
  onGenerateFinal,
  onCreateManual,
}: AdminFinalProposalModalProps) {
  const [form, setForm] = useState<FormState>(() =>
    buildInitialFormState(mode ?? "create", quote, defaultPanelWatts),
  );
  const [savingAction, setSavingAction] = useState<"draft" | "generate" | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);

  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  const isOpen = mode !== null && (mode === "create" || quote !== null);
  const modalKey = `${mode ?? "closed"}:${quote?.id ?? "new"}:${defaultPanelWatts}`;

  useEffect(() => {
    if (!mode) return;
    setForm(buildInitialFormState(mode, quote, defaultPanelWatts));
    setSavingAction(null);
    setError(null);
    // Sync when opening a new quote or switching mode
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modalKey]);

  useEffect(() => {
    if (!isOpen) return;
    closeBtnRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown, true);
    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [isOpen, onClose]);

  const payload = useMemo(() => buildPayloadFromForm(form), [form]);
  const missingFields = useMemo(
    () => getMissingFinalProposalFields(payload),
    [payload],
  );
  const canGenerateFinal = missingFields.length === 0;
  const isBusy = savingAction !== null;

  if (!isOpen || typeof document === "undefined") {
    return null;
  }

  function updateField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "panels" || key === "panelWatts") {
        const p = parseIntOrNull(next.panels);
        const w =
          parseIntOrNull(next.panelWatts) ??
          resolveValidPanelWatts(defaultPanelWatts, DEFAULT_PANEL_WATTS);
        if (p) {
          next.kwp = String(Math.round(((p * w) / 1000) * 100) / 100);
        }
      }
      if (key === "monthlyBenefitClp") {
        const m = parseIntOrNull(next.monthlyBenefitClp);
        if (m) {
          next.annualSavingsClp = String(Math.round(m * 12));
        }
      }
      return next;
    });
    if (error) setError(null);
  }

  const parsedFinalCost = payload.finalCostClp;
  const transferPreviewClp = parsedFinalCost
    ? Math.round(parsedFinalCost * 0.9)
    : null;

  async function handleSaveDraftClick() {
    if (isBusy || mode !== "edit" || !quote) return;

    if (!form.nombre.trim()) {
      setError("Ingresa al menos el nombre del cliente para guardar el avance.");
      return;
    }

    setSavingAction("draft");
    setError(null);

    const result = await onSaveDraft(quote.id, payload);
    setSavingAction(null);

    if (result.ok) {
      onClose();
    } else {
      setError(result.error ?? "No fue posible guardar el avance.");
    }
  }

  async function handleSubmitGenerate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isBusy) return;

    if (!canGenerateFinal) {
      setError(
        `Completa los campos obligatorios antes de generar la cotización final: ${missingFields.join(", ")}.`,
      );
      return;
    }

    setSavingAction("generate");
    setError(null);

    const result =
      mode === "edit" && quote
        ? await onGenerateFinal(quote.id, payload)
        : await onCreateManual(payload);

    setSavingAction(null);

    if (result.ok) {
      onClose();
    } else {
      setError(
        result.error ?? "No fue posible generar la cotización final.",
      );
    }
  }

  return createPortal(
    <div
      className="pnl-proposal-modal-root"
      data-final-proposal-modal={mode === "edit" ? quote?.id : "new"}
    >
      <div
        className="pnl-timeline-modal-backdrop"
        aria-hidden="true"
        onClick={onClose}
      />

      <div
        className="pnl-proposal-modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pnl-proposal-modal-title"
      >
        <header className="pnl-timeline-modal-header">
          <div className="pnl-timeline-modal-heading">
            <span className="pnl-drawer-folio tabular-num">
              {mode === "edit" && quote
                ? quote.id
                : "N° de venta automático (PNL-...)"}
            </span>
            <h2
              id="pnl-proposal-modal-title"
              className="pnl-timeline-modal-title"
            >
              {mode === "edit"
                ? "Editar cotización final"
                : "Nuevo documento de instalación (manual)"}
            </h2>
            <p className="pnl-timeline-modal-subtitle">
              {mode === "edit"
                ? "Ajusta los valores definitivos tras la revisión técnica. Puedes guardar un avance o generar la cotización final (pasa a Cerrado e Instalaciones)."
                : "Registra un proyecto de boca a boca con un nuevo N° de venta único y envíalo a Instalaciones."}
            </p>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            className="pnl-drawer-close-btn"
            aria-label="Cerrar formulario de cotización final"
            onClick={onClose}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <form
          className="pnl-proposal-form"
          onSubmit={handleSubmitGenerate}
          noValidate
        >
          <div className="pnl-proposal-modal-body">
            {error && (
              <div
                className="pnl-admin-feedback is-error"
                role="alert"
                aria-live="assertive"
              >
                <span>{error}</span>
              </div>
            )}

            {mode === "create" && (
              <div className="pnl-proposal-manual-banner">
                <Sparkles size={16} aria-hidden="true" />
                <span>
                  Al presionar <strong>Generar cotización final</strong> se
                  creará automáticamente un{" "}
                  <strong>N° de venta único (PNL-...)</strong> en{" "}
                  <strong>Instalaciones</strong>, desde donde podrás exportar el
                  informe PDF oficial.
                </span>
              </div>
            )}

            {/* 1. Datos del cliente */}
            <fieldset className="pnl-proposal-fieldset">
              <legend className="pnl-proposal-legend">Datos del cliente</legend>
              <div className="pnl-proposal-grid">
                <div className="pnl-filter-field">
                  <label htmlFor="pnl-fp-nombre" className="pnl-filter-label">
                    Nombre completo *
                  </label>
                  <input
                    id="pnl-fp-nombre"
                    type="text"
                    className="pnl-proposal-input"
                    required
                    value={form.nombre}
                    onChange={(e) => updateField("nombre", e.target.value)}
                    placeholder="Ej. Carolina Vega"
                  />
                </div>

                <div className="pnl-filter-field">
                  <label htmlFor="pnl-fp-telefono" className="pnl-filter-label">
                    Teléfono / WhatsApp *
                  </label>
                  <input
                    id="pnl-fp-telefono"
                    type="tel"
                    className="pnl-proposal-input tabular-num"
                    value={form.telefono}
                    onChange={(e) => updateField("telefono", e.target.value)}
                    placeholder="+56 9 8765 4321"
                  />
                </div>

                <div className="pnl-filter-field">
                  <label htmlFor="pnl-fp-email" className="pnl-filter-label">
                    Correo electrónico *
                  </label>
                  <input
                    id="pnl-fp-email"
                    type="email"
                    className="pnl-proposal-input"
                    value={form.email}
                    onChange={(e) => updateField("email", e.target.value)}
                    placeholder="cliente@correo.cl"
                  />
                </div>

                <div className="pnl-filter-field">
                  <label htmlFor="pnl-fp-comuna" className="pnl-filter-label">
                    Comuna *
                  </label>
                  <input
                    id="pnl-fp-comuna"
                    type="text"
                    className="pnl-proposal-input"
                    value={form.comuna}
                    onChange={(e) => updateField("comuna", e.target.value)}
                    placeholder="Ej. Las Condes"
                  />
                </div>

                <div className="pnl-filter-field pnl-proposal-span-2">
                  <label
                    htmlFor="pnl-fp-direccion"
                    className="pnl-filter-label"
                  >
                    Dirección de la vivienda *
                  </label>
                  <input
                    id="pnl-fp-direccion"
                    type="text"
                    className="pnl-proposal-input"
                    value={form.direccion}
                    onChange={(e) => updateField("direccion", e.target.value)}
                    placeholder="Calle, número y referencia"
                  />
                </div>

                <div className="pnl-filter-field">
                  <label htmlFor="pnl-fp-utility" className="pnl-filter-label">
                    Distribuidora eléctrica *
                  </label>
                  <select
                    id="pnl-fp-utility"
                    className="pnl-filter-select"
                    value={form.utility}
                    onChange={(e) => updateField("utility", e.target.value)}
                  >
                    {OFFICIAL_UTILITIES.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                    <option value="Sin especificar">Sin especificar</option>
                  </select>
                </div>

                <div className="pnl-filter-field">
                  <label htmlFor="pnl-fp-techo" className="pnl-filter-label">
                    Tipo de techo *
                  </label>
                  <select
                    id="pnl-fp-techo"
                    className="pnl-filter-select"
                    value={form.techo}
                    onChange={(e) => updateField("techo", e.target.value)}
                  >
                    {OFFICIAL_ROOF_LABELS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </fieldset>

            {/* 2. Especificación técnica definitiva */}
            <fieldset className="pnl-proposal-fieldset">
              <legend className="pnl-proposal-legend">
                Especificación técnica definitiva
              </legend>
              <div className="pnl-proposal-grid">
                <div className="pnl-filter-field">
                  <label htmlFor="pnl-fp-sistema" className="pnl-filter-label">
                    Solución solar *
                  </label>
                  <select
                    id="pnl-fp-sistema"
                    className="pnl-filter-select"
                    value={form.sistema}
                    onChange={(e) =>
                      updateField("sistema", e.target.value as SystemType)
                    }
                  >
                    {OFFICIAL_SYSTEM_TYPES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="pnl-filter-field">
                  <label htmlFor="pnl-fp-panels" className="pnl-filter-label">
                    Cantidad de paneles *
                  </label>
                  <input
                    id="pnl-fp-panels"
                    type="number"
                    min={1}
                    max={100}
                    className="pnl-proposal-input tabular-num"
                    value={form.panels}
                    onChange={(e) => updateField("panels", e.target.value)}
                  />
                </div>

                <div className="pnl-filter-field">
                  <label htmlFor="pnl-fp-watts" className="pnl-filter-label">
                    Potencia por panel (W) *
                  </label>
                  <input
                    id="pnl-fp-watts"
                    type="number"
                    min={100}
                    max={1000}
                    className="pnl-proposal-input tabular-num"
                    value={form.panelWatts}
                    onChange={(e) => updateField("panelWatts", e.target.value)}
                  />
                </div>

                <div className="pnl-filter-field">
                  <label
                    htmlFor="pnl-fp-panelType"
                    className="pnl-filter-label"
                  >
                    Modelo / tipo de panel *
                  </label>
                  <input
                    id="pnl-fp-panelType"
                    type="text"
                    className="pnl-proposal-input"
                    value={form.panelType}
                    onChange={(e) => updateField("panelType", e.target.value)}
                  />
                </div>

                <div className="pnl-filter-field">
                  <label htmlFor="pnl-fp-kwp" className="pnl-filter-label">
                    Potencia total (kWp) *
                  </label>
                  <input
                    id="pnl-fp-kwp"
                    type="text"
                    inputMode="decimal"
                    className="pnl-proposal-input tabular-num"
                    value={form.kwp}
                    onChange={(e) => updateField("kwp", e.target.value)}
                  />
                </div>

                <div className="pnl-filter-field">
                  <label htmlFor="pnl-fp-kwh" className="pnl-filter-label">
                    Generación estimada (kWh/mes) *
                  </label>
                  <input
                    id="pnl-fp-kwh"
                    type="number"
                    min={0}
                    className="pnl-proposal-input tabular-num"
                    value={form.estKwhMonth}
                    onChange={(e) => updateField("estKwhMonth", e.target.value)}
                  />
                </div>

                <div className="pnl-filter-field pnl-proposal-span-2">
                  <label htmlFor="pnl-fp-inverter" className="pnl-filter-label">
                    Inversor definitivo *
                  </label>
                  <input
                    id="pnl-fp-inverter"
                    type="text"
                    className="pnl-proposal-input"
                    value={form.inverterLabel}
                    onChange={(e) =>
                      updateField("inverterLabel", e.target.value)
                    }
                    placeholder="Ej. Inversor Huawei SUN2000 Híbrido 5 kW"
                  />
                </div>

                <div className="pnl-filter-field">
                  <label
                    htmlFor="pnl-fp-battCount"
                    className="pnl-filter-label"
                  >
                    Cantidad de baterías
                    {form.sistema !== "On-Grid" ? " *" : ""}
                  </label>
                  <input
                    id="pnl-fp-battCount"
                    type="number"
                    min={0}
                    max={20}
                    className="pnl-proposal-input tabular-num"
                    value={form.batteryCount}
                    onChange={(e) =>
                      updateField("batteryCount", e.target.value)
                    }
                  />
                </div>

                <div className="pnl-filter-field">
                  <label htmlFor="pnl-fp-battKwh" className="pnl-filter-label">
                    Capacidad total baterías (kWh)
                    {form.sistema !== "On-Grid" ? " *" : ""}
                  </label>
                  <input
                    id="pnl-fp-battKwh"
                    type="text"
                    inputMode="decimal"
                    className="pnl-proposal-input tabular-num"
                    value={form.batteryKwh}
                    onChange={(e) => updateField("batteryKwh", e.target.value)}
                  />
                </div>
              </div>
            </fieldset>

            {/* 3. Valor final y condiciones comerciales */}
            <fieldset className="pnl-proposal-fieldset is-highlight">
              <legend className="pnl-proposal-legend">
                Valor final y etapa de obra
              </legend>

              <div className="pnl-proposal-grid">
                <div className="pnl-filter-field pnl-proposal-span-2">
                  <label
                    htmlFor="pnl-fp-finalCost"
                    className="pnl-filter-label"
                  >
                    Valor final (CLP) *
                  </label>
                  <input
                    id="pnl-fp-finalCost"
                    type="number"
                    min={1}
                    required
                    className="pnl-proposal-input pnl-proposal-final-cost-input tabular-num"
                    value={form.finalCostClp}
                    onChange={(e) =>
                      updateField("finalCostClp", e.target.value)
                    }
                    placeholder="Ej. 6850000"
                  />
                  {parsedFinalCost && transferPreviewClp && (
                    <span className="pnl-proposal-cost-hint tabular-num">
                      Valor final:{" "}
                      <strong>
                        {formatPostventaClp(parsedFinalCost)} CLP
                      </strong>{" "}
                      · Con transferencia (10 % dcto.):{" "}
                      <strong>
                        {formatPostventaClp(transferPreviewClp)} CLP
                      </strong>
                    </span>
                  )}
                </div>

                <div className="pnl-filter-field">
                  <label htmlFor="pnl-fp-monthly" className="pnl-filter-label">
                    Ahorro mensual estimado (CLP) *
                  </label>
                  <input
                    id="pnl-fp-monthly"
                    type="number"
                    min={0}
                    className="pnl-proposal-input tabular-num"
                    value={form.monthlyBenefitClp}
                    onChange={(e) =>
                      updateField("monthlyBenefitClp", e.target.value)
                    }
                  />
                </div>

                <div className="pnl-filter-field">
                  <label htmlFor="pnl-fp-annual" className="pnl-filter-label">
                    Ahorro anual estimado (CLP) *
                  </label>
                  <input
                    id="pnl-fp-annual"
                    type="number"
                    min={0}
                    className="pnl-proposal-input tabular-num"
                    value={form.annualSavingsClp}
                    onChange={(e) =>
                      updateField("annualSavingsClp", e.target.value)
                    }
                  />
                </div>

                <div className="pnl-filter-field">
                  <label htmlFor="pnl-fp-stage" className="pnl-filter-label">
                    Etapa de obra *
                  </label>
                  <select
                    id="pnl-fp-stage"
                    className="pnl-filter-select"
                    value={form.stage}
                    onChange={(e) =>
                      updateField("stage", e.target.value as InstallationStage)
                    }
                  >
                    {INSTALLATION_STAGES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="pnl-filter-field">
                  <label
                    htmlFor="pnl-fp-installedAt"
                    className="pnl-filter-label"
                  >
                    Fecha de instalación (opcional)
                  </label>
                  <input
                    id="pnl-fp-installedAt"
                    type="date"
                    className="pnl-filter-select"
                    value={form.installedAt}
                    onChange={(e) => updateField("installedAt", e.target.value)}
                  />
                </div>

                <div className="pnl-filter-field pnl-proposal-span-2">
                  <label htmlFor="pnl-fp-payment" className="pnl-filter-label">
                    Forma de pago acordada *
                  </label>
                  <select
                    id="pnl-fp-payment"
                    className="pnl-filter-select"
                    value={form.paymentMethod}
                    onChange={(e) =>
                      updateField(
                        "paymentMethod",
                        e.target.value as PaymentMethodOption,
                      )
                    }
                  >
                    {PAYMENT_METHOD_OPTIONS.map((pm) => (
                      <option key={pm} value={pm}>
                        {pm}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="pnl-filter-field">
                  <label htmlFor="pnl-fp-validity" className="pnl-filter-label">
                    Vigencia del informe (días) *
                  </label>
                  <input
                    id="pnl-fp-validity"
                    type="number"
                    min={1}
                    max={90}
                    className="pnl-proposal-input tabular-num"
                    value={form.validityDays}
                    onChange={(e) =>
                      updateField("validityDays", e.target.value)
                    }
                  />
                </div>

                <div className="pnl-filter-field pnl-proposal-span-2">
                  <label htmlFor="pnl-fp-notes" className="pnl-filter-label">
                    Observaciones y alcance para el informe del cliente
                    (opcional)
                  </label>
                  <textarea
                    id="pnl-fp-notes"
                    rows={3}
                    className="pnl-drawer-textarea"
                    value={form.scopeNotes}
                    onChange={(e) => updateField("scopeNotes", e.target.value)}
                    placeholder="Ej. Incluye canalización embutida desde patio lateral, tablero de cargas críticas y puesta en marcha con app..."
                  />
                </div>
              </div>
            </fieldset>
          </div>

          {missingFields.length > 0 && (
            <div
              className="pnl-proposal-missing-bar"
              role="status"
              aria-live="polite"
              data-missing-fields-count={missingFields.length}
            >
              <AlertCircle size={16} aria-hidden="true" />
              <div className="pnl-proposal-missing-text">
                <strong>
                  Para habilitar «Generar cotización final» falta completar:
                </strong>{" "}
                <span>{missingFields.join(" · ")}</span>
              </div>
            </div>
          )}

          <footer className="pnl-proposal-modal-footer">
            <button
              type="button"
              className="pnl-admin-secondary-btn"
              disabled={isBusy}
              onClick={onClose}
            >
              Cancelar
            </button>

            <div className="pnl-proposal-footer-right">
              {mode === "edit" && quote && (
                <button
                  type="button"
                  className="pnl-admin-secondary-btn"
                  disabled={isBusy}
                  aria-busy={savingAction === "draft"}
                  onClick={() => void handleSaveDraftClick()}
                >
                  <Save size={16} aria-hidden="true" />
                  <span>
                    {savingAction === "draft" ? "Guardando..." : "Guardar"}
                  </span>
                </button>
              )}

              <button
                type="submit"
                className="pnl-admin-primary-btn"
                disabled={!canGenerateFinal || isBusy}
                aria-busy={savingAction === "generate"}
                title={
                  !canGenerateFinal
                    ? `Completa: ${missingFields.join(", ")}`
                    : "Aprobar propuesta final y pasar a Instalaciones"
                }
              >
                <CheckCircle2 size={16} aria-hidden="true" />
                <span>
                  {savingAction === "generate"
                    ? "Generando..."
                    : "Generar cotización final"}
                </span>
              </button>
            </div>
          </footer>
        </form>
      </div>
    </div>,
    document.body,
  );
}
