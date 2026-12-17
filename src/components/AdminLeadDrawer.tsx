"use client";

import React, { useEffect, useRef, useState } from "react";
import { ExternalLink, MapPin, Save, X } from "lucide-react";
import { buildGoogleMapsSatelliteUrl } from "@/lib/admin-quotes-logic";
import {
  LEAD_STATUSES,
  type LeadStatus,
  type NormalizedQuote,
} from "@/lib/admin-types";
import type { SystemType } from "@/lib/cotizador-logic";

export interface QuoteActionResult {
  ok: boolean;
  error?: string;
}

export interface AdminLeadDrawerProps {
  quote: NormalizedQuote | null;
  isUpdatingStatus: boolean;
  onClose: () => void;
  onUpdateStatus: (
    quoteId: string,
    nextStatus: LeadStatus,
    options?: { silentBanner?: boolean },
  ) => Promise<QuoteActionResult>;
  onSaveNotes: (quoteId: string, notes: string) => Promise<QuoteActionResult>;
}

export function formatClpOrDash(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";
  const rounded = Math.round(value);
  const abs = Math.abs(rounded);
  const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return rounded < 0 ? `-$${formatted}` : `$${formatted}`;
}

export function formatKwpOrDash(value: number | null): string {
  if (value === null || !Number.isFinite(value) || value <= 0) return "—";
  return `${value.toFixed(2).replace(".", ",")} kWp`;
}

export function formatShortDate(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return "—";
  const d = new Date(ts);
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  return `${day}-${month}-${year}`;
}

export function formatDateTimeLocal(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return "—";
  const d = new Date(ts);
  try {
    return new Intl.DateTimeFormat("es-CL", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(d);
  } catch {
    return formatShortDate(iso);
  }
}

export function getSolutionModifierClass(sistema: SystemType): string {
  if (sistema === "Híbrido") return "is-hibrido";
  if (sistema === "Off-Grid") return "is-off-grid";
  return "is-on-grid";
}

export function getStatusModifierClass(status: LeadStatus): string {
  switch (status) {
    case "Nuevo":
      return "is-nuevo";
    case "Contactado":
      return "is-contactado";
    case "Visita técnica":
      return "is-visita";
    case "Cerrado":
      return "is-cerrado";
    case "Descartado":
      return "is-descartado";
  }
}

function formatBatteriesDetail(quote: NormalizedQuote): string {
  if (quote.batteryCount === null) return "—";
  if (quote.batteryCount === 0) return "Sin baterías";
  const label = quote.batteryCount === 1 ? "batería" : "baterías";
  if (quote.batteryKwh !== null && quote.batteryKwh > 0) {
    return `${quote.batteryCount} ${label} (${quote.batteryKwh} kWh)`;
  }
  return `${quote.batteryCount} ${label}`;
}

function formatPanelsDetail(quote: NormalizedQuote): string {
  if (quote.panels === null && !quote.panelType) return "—";
  const countText =
    quote.panels !== null
      ? `${quote.panels} ${quote.panels === 1 ? "panel" : "paneles"}`
      : null;
  if (countText && quote.panelType) {
    return `${countText} · ${quote.panelType}`;
  }
  return countText ?? quote.panelType ?? "—";
}

interface DrawerFeedback {
  tone: "success" | "error";
  message: string;
}

export function AdminLeadDrawer({
  quote,
  isUpdatingStatus,
  onClose,
  onUpdateStatus,
  onSaveNotes,
}: AdminLeadDrawerProps) {
  const [draftNotes, setDraftNotes] = useState<string>(quote?.notes ?? "");
  const [isSavingNotes, setIsSavingNotes] = useState(false);
  const [drawerFeedback, setDrawerFeedback] = useState<DrawerFeedback | null>(
    null,
  );

  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const quoteId = quote?.id ?? null;

  useEffect(() => {
    if (!quote) return;
    setDraftNotes(quote.notes);
    setDrawerFeedback(null);
    setIsSavingNotes(false);
    // Sync draft only when opening a different quote so unsaved text is never lost on error
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quoteId]);

  useEffect(() => {
    if (!quoteId) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    closeButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (
        previousFocusRef.current &&
        document.contains(previousFocusRef.current)
      ) {
        previousFocusRef.current.focus();
      }
    };
  }, [quoteId, onClose]);

  if (!quote) {
    return null;
  }

  const mapsUrl = buildGoogleMapsSatelliteUrl(quote.coordinates);
  const currentQuoteId = quote.id;

  async function handleStatusChange(
    event: React.ChangeEvent<HTMLSelectElement>,
  ) {
    const nextStatus = event.target.value as LeadStatus;
    setDrawerFeedback(null);
    const result = await onUpdateStatus(currentQuoteId, nextStatus, {
      silentBanner: true,
    });
    if (result.ok) {
      setDrawerFeedback({
        tone: "success",
        message: `Estado actualizado a "${nextStatus}".`,
      });
    } else if (result.error) {
      setDrawerFeedback({
        tone: "error",
        message: result.error,
      });
    }
  }

  async function handleSaveNotesClick() {
    if (isSavingNotes) return;
    setIsSavingNotes(true);
    setDrawerFeedback(null);

    const result = await onSaveNotes(currentQuoteId, draftNotes);
    setIsSavingNotes(false);

    if (result.ok) {
      setDrawerFeedback({
        tone: "success",
        message: "Nota interna guardada.",
      });
    } else {
      setDrawerFeedback({
        tone: "error",
        message:
          result.error ??
          "No fue posible guardar la nota interna. Tu texto fue conservado.",
      });
    }
  }

  return (
    <div className="pnl-drawer-root">
      <div
        className="pnl-drawer-backdrop"
        aria-hidden="true"
        onClick={onClose}
      />

      <aside
        className="pnl-drawer-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pnl-drawer-title"
        data-lead-drawer={quote.id}
      >
        <div className="pnl-drawer-header">
          <div className="pnl-drawer-header-meta">
            <span className="pnl-drawer-folio tabular-num">{quote.id}</span>
            <h2 id="pnl-drawer-title" className="pnl-drawer-title">
              {quote.nombre || "Cliente sin nombre"}
            </h2>
            <p className="pnl-drawer-date tabular-num">
              {formatDateTimeLocal(quote.createdAt)}
            </p>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            className="pnl-drawer-close-btn"
            aria-label="Cerrar detalle de cotización"
            onClick={onClose}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="pnl-drawer-body">
          {drawerFeedback && (
            <div
              className={`pnl-admin-feedback ${
                drawerFeedback.tone === "error" ? "is-error" : "is-info"
              }`}
              role={drawerFeedback.tone === "error" ? "alert" : "status"}
              aria-live={
                drawerFeedback.tone === "error" ? "assertive" : "polite"
              }
            >
              <span>{drawerFeedback.message}</span>
            </div>
          )}

          {/* Estado comercial editable y solución */}
          <section
            className="pnl-drawer-section"
            aria-label="Estado y solución de la cotización"
          >
            <div className="pnl-drawer-status-bar">
              <div className="pnl-drawer-status-field">
                <label
                  htmlFor="pnl-drawer-status"
                  className="pnl-filter-label"
                >
                  Estado comercial
                </label>
                <select
                  id="pnl-drawer-status"
                  className={`pnl-status-select ${getStatusModifierClass(quote.status)}`}
                  value={quote.status}
                  disabled={isUpdatingStatus}
                  aria-busy={isUpdatingStatus}
                  onChange={handleStatusChange}
                >
                  {LEAD_STATUSES.map((statusOption) => (
                    <option key={statusOption} value={statusOption}>
                      {statusOption}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pnl-drawer-solution-wrap">
                <span className="pnl-filter-label">Solución</span>
                <span
                  className={`pnl-solution-badge ${getSolutionModifierClass(quote.sistema)}`}
                >
                  {quote.sistema}
                </span>
              </div>
            </div>
          </section>

          {/* Datos de contacto */}
          <section className="pnl-drawer-section">
            <h3 className="pnl-drawer-section-title">Datos del cliente</h3>
            <dl className="pnl-drawer-dl">
              <div className="pnl-drawer-dl-row">
                <dt>Teléfono</dt>
                <dd className="tabular-num">{quote.telefono || "—"}</dd>
              </div>
              <div className="pnl-drawer-dl-row">
                <dt>Correo electrónico</dt>
                <dd>{quote.email || "—"}</dd>
              </div>
              <div className="pnl-drawer-dl-row">
                <dt>Relación con la propiedad</dt>
                <dd>{quote.ownerRelation || "—"}</dd>
              </div>
            </dl>
          </section>

          {/* Ubicación y enlace satelital */}
          <section className="pnl-drawer-section">
            <h3 className="pnl-drawer-section-title">
              Ubicación y suministro eléctrico
            </h3>
            <dl className="pnl-drawer-dl">
              <div className="pnl-drawer-dl-row">
                <dt>Comuna</dt>
                <dd>{quote.comuna || "—"}</dd>
              </div>
              <div className="pnl-drawer-dl-row">
                <dt>Distribuidora</dt>
                <dd>{quote.utility}</dd>
              </div>
              <div className="pnl-drawer-dl-row">
                <dt>Dirección</dt>
                <dd>{quote.direccion || "—"}</dd>
              </div>
            </dl>

            {mapsUrl ? (
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="pnl-drawer-maps-link"
              >
                <MapPin size={16} aria-hidden="true" />
                <span>Ver techo en Google Maps</span>
                <ExternalLink size={15} aria-hidden="true" />
              </a>
            ) : (
              <p className="pnl-drawer-maps-unavailable">
                <MapPin size={16} aria-hidden="true" />
                <span>
                  Ubicación satelital no disponible (sin coordenadas válidas).
                </span>
              </p>
            )}
          </section>

          {/* Especificación técnica */}
          <section className="pnl-drawer-section">
            <h3 className="pnl-drawer-section-title">Detalle técnico</h3>
            <dl className="pnl-drawer-dl">
              <div className="pnl-drawer-dl-row">
                <dt>Tipo de techo</dt>
                <dd>{quote.techo}</dd>
              </div>
              <div className="pnl-drawer-dl-row">
                <dt>Paneles</dt>
                <dd className="tabular-num">{formatPanelsDetail(quote)}</dd>
              </div>
              <div className="pnl-drawer-dl-row">
                <dt>Potencia instalada</dt>
                <dd className="tabular-num">{formatKwpOrDash(quote.kwp)}</dd>
              </div>
              <div className="pnl-drawer-dl-row">
                <dt>Inversor</dt>
                <dd>{quote.inverterLabel || "—"}</dd>
              </div>
              <div className="pnl-drawer-dl-row">
                <dt>Baterías</dt>
                <dd className="tabular-num">{formatBatteriesDetail(quote)}</dd>
              </div>
              <div className="pnl-drawer-dl-row">
                <dt>Prioridad estética</dt>
                <dd className="tabular-num">
                  {quote.estetica !== null ? `${quote.estetica} / 10` : "—"}
                </dd>
              </div>
            </dl>
          </section>

          {/* Estimación financiera */}
          <section className="pnl-drawer-section">
            <h3 className="pnl-drawer-section-title">Estimación financiera</h3>
            <dl className="pnl-drawer-dl">
              <div className="pnl-drawer-dl-row">
                <dt>Cuenta mensual actual</dt>
                <dd className="tabular-num">
                  {formatClpOrDash(quote.billClp)}
                  {quote.kwhMonth !== null
                    ? ` (${Math.round(quote.kwhMonth)} kWh/mes)`
                    : ""}
                </dd>
              </div>
              <div className="pnl-drawer-dl-row">
                <dt>Ahorro mensual estimado</dt>
                <dd className="tabular-num">
                  {formatClpOrDash(quote.monthlyBenefitClp)}
                </dd>
              </div>
              <div className="pnl-drawer-dl-row">
                <dt>Ahorro anual estimado</dt>
                <dd className="tabular-num">
                  {formatClpOrDash(quote.annualSavingsClp)}
                </dd>
              </div>
              <div className="pnl-drawer-dl-row">
                <dt>Retorno estimado</dt>
                <dd className="tabular-num">
                  {quote.paybackYears !== null
                    ? `${quote.paybackYears.toFixed(1).replace(".", ",")} años`
                    : "—"}
                </dd>
              </div>
              <div className="pnl-drawer-dl-row is-highlight">
                <dt>Estimación de instalación</dt>
                <dd className="tabular-num">
                  {formatClpOrDash(quote.totalCostClp)}
                </dd>
              </div>
            </dl>
          </section>

          {/* Notas internas únicas del equipo */}
          <section className="pnl-drawer-section">
            <label htmlFor="pnl-drawer-notes" className="pnl-drawer-notes-label">
              Notas internas del equipo
            </label>
            <textarea
              id="pnl-drawer-notes"
              className="pnl-drawer-textarea"
              rows={4}
              value={draftNotes}
              onChange={(event) => setDraftNotes(event.target.value)}
              placeholder="Anota llamadas realizadas, observaciones del techo o próximos pasos comerciales..."
            />
            <div className="pnl-drawer-notes-actions">
              <button
                type="button"
                className="pnl-admin-primary-btn"
                disabled={isSavingNotes}
                aria-busy={isSavingNotes}
                onClick={handleSaveNotesClick}
              >
                <Save size={16} aria-hidden="true" />
                <span>{isSavingNotes ? "Guardando..." : "Guardar nota"}</span>
              </button>
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
}
