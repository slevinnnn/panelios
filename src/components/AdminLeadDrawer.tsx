"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  CalendarCheck,
  ExternalLink,
  MapPin,
  MessageCircle,
  ScrollText,
  Wrench,
  X,
} from "lucide-react";
import {
  buildGoogleMapsSatelliteUrl,
  buildLeadWhatsappUrl,
  countUnreadTimelineItemsForUser,
} from "@/lib/admin-quotes-logic";
import {
  LEAD_STATUSES,
  type LeadStatus,
  type NormalizedQuote,
} from "@/lib/admin-types";
import type { SystemType } from "@/lib/cotizador-logic";
import {
  MAINTENANCE_TYPES,
  formatDateCL,
  formatPostventaClp,
  normalizeSaleId,
  toDateInputValue,
  type MaintenanceRecord,
  type MaintenanceType,
} from "@/lib/postventa-logic";

export interface QuoteActionResult {
  ok: boolean;
  error?: string;
}

export interface AdminLeadDrawerProps {
  quote: NormalizedQuote | null;
  currentUserId?: string;
  currentUserName?: string;
  isUpdatingStatus: boolean;
  maintenances?: readonly MaintenanceRecord[];
  onClose: () => void;
  onUpdateStatus: (
    quoteId: string,
    nextStatus: LeadStatus,
    options?: { silentBanner?: boolean },
  ) => Promise<QuoteActionResult>;
  onOpenTimeline?: (quoteId: string) => void;
  onLogWhatsappContact?: (quoteId: string) => Promise<QuoteActionResult>;
  onSaveInstalledAt?: (
    quoteId: string,
    installedAt: string | null,
  ) => Promise<QuoteActionResult>;
  onRegisterMaintenance?: (input: {
    saleId: string;
    type: MaintenanceType;
    status: "Realizada";
    completedAt?: string;
    adminNotes?: string;
  }) => Promise<QuoteActionResult>;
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
  currentUserId,
  currentUserName,
  isUpdatingStatus,
  maintenances = [],
  onClose,
  onUpdateStatus,
  onOpenTimeline,
  onLogWhatsappContact,
  onSaveInstalledAt,
  onRegisterMaintenance,
}: AdminLeadDrawerProps) {
  const [draftInstalledAt, setDraftInstalledAt] = useState<string>(
    toDateInputValue(quote?.installedAt),
  );
  const [isSavingInstalledAt, setIsSavingInstalledAt] = useState(false);
  const [quickMaintType, setQuickMaintType] = useState<MaintenanceType>(
    MAINTENANCE_TYPES[0],
  );
  const [quickMaintDate, setQuickMaintDate] = useState<string>("");
  const [isSavingMaint, setIsSavingMaint] = useState(false);
  const [drawerFeedback, setDrawerFeedback] = useState<DrawerFeedback | null>(
    null,
  );

  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const quoteId = quote?.id ?? null;

  useEffect(() => {
    if (!quote) return;
    setDraftInstalledAt(toDateInputValue(quote.installedAt));
    setQuickMaintDate("");
    setDrawerFeedback(null);
    setIsSavingInstalledAt(false);
    setIsSavingMaint(false);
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
  const whatsappUrl = buildLeadWhatsappUrl(quote, currentUserName);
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

  function handleWhatsappClick() {
    if (!onLogWhatsappContact) return;
    void onLogWhatsappContact(currentQuoteId);
  }

  const unreadTimelineCount = countUnreadTimelineItemsForUser(
    quote,
    currentUserId,
  );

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

            {onOpenTimeline && (
              <button
                type="button"
                className="pnl-drawer-open-timeline-btn"
                onClick={() => onOpenTimeline(currentQuoteId)}
              >
                <ScrollText size={16} aria-hidden="true" />
                <span>Abrir bitácora y cambios</span>
                {unreadTimelineCount > 0 && (
                  <span className="pnl-drawer-open-timeline-count tabular-num">
                    {unreadTimelineCount}{" "}
                    {unreadTimelineCount === 1 ? "nuevo" : "nuevos"}
                  </span>
                )}
              </button>
            )}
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

            {whatsappUrl ? (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="pnl-drawer-whatsapp-link"
                onClick={handleWhatsappClick}
              >
                <MessageCircle size={16} aria-hidden="true" />
                <span>Contactar por WhatsApp</span>
                <ExternalLink size={15} aria-hidden="true" />
              </a>
            ) : (
              <p className="pnl-drawer-maps-unavailable">
                <MessageCircle size={16} aria-hidden="true" />
                <span>WhatsApp no disponible (sin teléfono válido).</span>
              </p>
            )}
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
              {quote.financingPlan ? (
                <>
                  <div className="pnl-drawer-dl-row">
                    <dt>Plan de financiamiento</dt>
                    <dd>
                      {quote.financingPlan.paymentMode === "transferencia"
                        ? "Transferencia 75/25 (10 % dcto.)"
                        : `${quote.financingPlan.bankName ?? "Tarjeta de crédito"} · ${quote.financingPlan.installments ?? 48} cuotas sin interés`}
                    </dd>
                  </div>
                  {quote.financingPlan.paymentMode === "cuotas" ? (
                    <>
                      {quote.financingPlan.downPaymentPct > 0 ? (
                        <div className="pnl-drawer-dl-row">
                          <dt>Pie inicial elegido</dt>
                          <dd className="tabular-num">
                            {quote.financingPlan.downPaymentPct} % (
                            {formatClpOrDash(quote.financingPlan.downPaymentClp)})
                          </dd>
                        </div>
                      ) : null}
                      <div className="pnl-drawer-dl-row">
                        <dt>Cuota mensual est.</dt>
                        <dd className="tabular-num">
                          {formatClpOrDash(
                            quote.financingPlan.monthlyInstallmentClp,
                          )}{" "}
                          / mes
                        </dd>
                      </div>
                      <div className="pnl-drawer-dl-row">
                        <dt>Pago neto mensual</dt>
                        <dd className="tabular-num">
                          {quote.financingPlan.netMonthlyPayableClp <= 0
                            ? "$0 / mes (100 % cubierto)"
                            : `${formatClpOrDash(quote.financingPlan.netMonthlyPayableClp)} / mes (${quote.financingPlan.savingsCoveragePct} % cubierto)`}
                        </dd>
                      </div>
                    </>
                  ) : (
                    <div className="pnl-drawer-dl-row">
                      <dt>Total con 10 % dcto.</dt>
                      <dd className="tabular-num">
                        {formatClpOrDash(
                          quote.financingPlan.transferFinalTotalClp,
                        )}
                      </dd>
                    </div>
                  )}
                </>
              ) : null}
            </dl>
          </section>

          {/* Postventa y mantenciones del cliente */}
          <section className="pnl-drawer-section">
            <h3 className="pnl-drawer-section-title">
              Postventa e historial de mantenciones
            </h3>

            <dl className="pnl-drawer-dl">
              <div className="pnl-drawer-dl-row">
                <dt>Acceso portal /postventa</dt>
                <dd>
                  {quote.status === "Cerrado"
                    ? `Activo (${quote.id})`
                    : "Pendiente (se activa al pasar a Cerrado)"}
                </dd>
              </div>
              <div className="pnl-drawer-dl-row">
                <dt>Fecha término instalación</dt>
                <dd className="tabular-num">
                  {quote.installedAt ? formatDateCL(quote.installedAt) : "—"}
                </dd>
              </div>
            </dl>

            {onSaveInstalledAt && quote.status === "Cerrado" && (
              <div
                style={{
                  display: "flex",
                  gap: 8,
                  alignItems: "center",
                  flexWrap: "wrap",
                  marginTop: 10,
                }}
              >
                <input
                  type="date"
                  aria-label="Fecha de finalización de instalación"
                  className="pnl-filter-select"
                  value={draftInstalledAt}
                  onChange={(event) => setDraftInstalledAt(event.target.value)}
                />
                <button
                  type="button"
                  className="pnl-admin-secondary-btn"
                  disabled={isSavingInstalledAt}
                  onClick={async () => {
                    setIsSavingInstalledAt(true);
                    setDrawerFeedback(null);
                    const result = await onSaveInstalledAt(
                      currentQuoteId,
                      draftInstalledAt || null,
                    );
                    setIsSavingInstalledAt(false);
                    setDrawerFeedback(
                      result.ok
                        ? {
                            tone: "success",
                            message: "Fecha de instalación actualizada.",
                          }
                        : {
                            tone: "error",
                            message:
                              result.error ??
                              "No se pudo guardar la fecha de instalación.",
                          },
                    );
                  }}
                >
                  <CalendarCheck size={15} aria-hidden="true" />
                  <span>
                    {isSavingInstalledAt ? "Guardando..." : "Guardar fecha"}
                  </span>
                </button>
              </div>
            )}

            {(() => {
              const clientMaintenances = maintenances.filter(
                (item) => normalizeSaleId(item.saleId) === normalizeSaleId(quote.id),
              );
              const completed = clientMaintenances.filter(
                (item) => item.status === "Realizada",
              );

              return (
                <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 8 }}>
                  {clientMaintenances.length === 0 ? (
                    <p style={{ margin: 0, fontSize: "0.86rem", color: "#64748b" }}>
                      Sin mantenciones registradas todavía para este cliente.
                    </p>
                  ) : (
                    <>
                      {completed[0] ? (
                        <p style={{ margin: 0, fontSize: "0.88rem", fontWeight: 600, color: "#0b1526" }}>
                          Última mantención realizada:{" "}
                          {formatDateCL(completed[0].completedAt ?? completed[0].createdAt)} ·{" "}
                          {completed[0].type}
                        </p>
                      ) : null}
                      <ul
                        style={{
                          listStyle: "none",
                          margin: 0,
                          padding: 0,
                          display: "flex",
                          flexDirection: "column",
                          gap: 6,
                        }}
                      >
                        {clientMaintenances.map((m) => (
                          <li
                            key={m.id}
                            style={{
                              padding: "8px 10px",
                              borderRadius: 10,
                              background: "#f8fafc",
                              border: "1px solid #edf1f4",
                              fontSize: "0.82rem",
                              display: "flex",
                              justifyContent: "space-between",
                              gap: 8,
                            }}
                          >
                            <span>
                              <strong>{m.type}</strong> ·{" "}
                              {m.completedAt
                                ? `Realizada ${formatDateCL(m.completedAt)}`
                                : `Solicitada ${formatDateCL(m.createdAt)}`}
                            </span>
                            <span style={{ fontWeight: 600, color: "#216468" }}>
                              {m.status} ({formatPostventaClp(m.estimatedPriceClp)})
                            </span>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}

                  {onRegisterMaintenance && quote.status === "Cerrado" && (
                    <div
                      style={{
                        marginTop: 6,
                        padding: 12,
                        borderRadius: 12,
                        background: "#f8fafc",
                        border: "1px solid #edf1f4",
                        display: "flex",
                        flexDirection: "column",
                        gap: 8,
                      }}
                    >
                      <span style={{ fontSize: "0.82rem", fontWeight: 600 }}>
                        Registrar mantención realizada
                      </span>
                      <select
                        aria-label="Tipo de mantención realizada"
                        className="pnl-filter-select"
                        value={quickMaintType}
                        onChange={(e) =>
                          setQuickMaintType(e.target.value as MaintenanceType)
                        }
                      >
                        {MAINTENANCE_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        <input
                          type="date"
                          aria-label="Fecha en que se realizó la mantención"
                          className="pnl-filter-select"
                          value={quickMaintDate}
                          onChange={(e) => setQuickMaintDate(e.target.value)}
                        />
                        <button
                          type="button"
                          className="pnl-admin-secondary-btn"
                          disabled={isSavingMaint}
                          onClick={async () => {
                            setIsSavingMaint(true);
                            setDrawerFeedback(null);
                            const result = await onRegisterMaintenance({
                              saleId: currentQuoteId,
                              type: quickMaintType,
                              status: "Realizada",
                              completedAt: quickMaintDate || undefined,
                            });
                            setIsSavingMaint(false);
                            if (result.ok) {
                              setQuickMaintDate("");
                              setDrawerFeedback({
                                tone: "success",
                                message: "Mantención registrada en el historial del cliente.",
                              });
                            } else {
                              setDrawerFeedback({
                                tone: "error",
                                message:
                                  result.error ?? "No se pudo registrar la mantención.",
                              });
                            }
                          }}
                        >
                          <Wrench size={14} aria-hidden="true" />
                          <span>
                            {isSavingMaint ? "Registrando..." : "Registrar"}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}
          </section>

        </div>
      </aside>
    </div>
  );
}
