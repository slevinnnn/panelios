"use client";

import { useId, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckCircle2,
  LogOut,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import { POSTVENTA_SERVICE_COMPARISON } from "@/lib/postventa-data";
import {
  MAINTENANCE_TYPES,
  TECHNICAL_VISIT_PRICE_NOTE,
  computeServicePriceClp,
  formatDateCL,
  formatPostventaClp,
  type MaintenanceType,
  type PublicPostventaPortalRecord,
} from "@/lib/postventa-logic";
import "./postventa.css";

export interface PostventaPortalPanelProps {
  readonly initialPortal: PublicPostventaPortalRecord;
}

export function PostventaPortalPanel({
  initialPortal,
}: PostventaPortalPanelProps) {
  const baseId = useId();
  const router = useRouter();

  const [portal, setPortal] =
    useState<PublicPostventaPortalRecord>(initialPortal);
  // Primero pregunta qué servicio requiere, y luego muestra el precio exacto
  const [selectedService, setSelectedService] =
    useState<MaintenanceType | null>(null);
  const [preferredDate, setPreferredDate] = useState("");
  const [requestNotes, setRequestNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [requestSuccess, setRequestSuccess] = useState<string | null>(null);

  const selectedPriceClp = selectedService
    ? computeServicePriceClp(selectedService, portal.panels)
    : null;

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await fetch("/api/postventa/session", { method: "DELETE" });
    } finally {
      router.push("/postventa");
      router.refresh();
    }
  };

  const handleSubmitRequest = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedService) {
      setRequestError("Selecciona primero el servicio que necesitas.");
      return;
    }

    setIsSubmitting(true);
    setRequestError(null);
    setRequestSuccess(null);

    try {
      const response = await fetch("/api/postventa/mantenciones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          saleId: portal.saleId,
          type: selectedService,
          preferredDate: preferredDate || undefined,
          notes: requestNotes.trim() || undefined,
        }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        maintenance?: { id: string };
        portal?: PublicPostventaPortalRecord;
      };

      if (response.status === 401) {
        router.push("/postventa");
        return;
      }

      if (!response.ok || !data.ok) {
        setRequestError(
          data.error ?? "No pudimos registrar tu solicitud. Intenta nuevamente.",
        );
        return;
      }

      if (data.portal) {
        setPortal(data.portal);
      }
      setPreferredDate("");
      setRequestNotes("");
      setRequestSuccess(
        `Solicitud ${data.maintenance?.id ?? ""} registrada (${selectedService}). Nuestro equipo técnico te contactará para confirmar horario.`,
      );
    } catch {
      setRequestError(
        "Error de red al enviar tu solicitud. Intenta nuevamente.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const batteryDisplayValue =
    portal.batteryCount > 0
      ? `${portal.batteryCount} ${portal.batteryCount === 1 ? "batería" : "baterías"}`
      : "0 baterías";
  const batteryDisplayDetail =
    portal.batteryCount > 0
      ? `${portal.batteryKwh} kWh de almacenamiento`
      : "Sistema sin banco de baterías";

  return (
    <div className="sw-pv-panel-shell" data-testid="postventa-client-portal">
      <div className="sw-pv-container">
        <div className="sw-pv-portal-stack">
          {/* Cabecera + 6 fichas técnicas detalladas de la instalación */}
          <section
            className="sw-pv-client-banner"
            aria-label="Resumen de tu instalación solar"
          >
            <div className="sw-pv-client-top">
              <div className="sw-pv-client-meta">
                <div className="sw-pv-client-badges">
                  <span
                    className="sw-pv-sale-pill"
                    data-testid="postventa-sale-id"
                  >
                    N° de venta: {portal.saleId}
                  </span>
                  <span className="sw-pv-health-pill">
                    <ShieldCheck size={14} aria-hidden="true" />
                    <span>{portal.health.label}</span>
                  </span>
                </div>

                <h1 className="sw-pv-client-name">{portal.clientName}</h1>
                <p className="sw-pv-client-sub">
                  {portal.comuna} · Instalación finalizada el{" "}
                  <strong data-testid="postventa-installed-date">
                    {formatDateCL(portal.installedAt)}
                  </strong>{" "}
                  · Sistema {portal.sistema}
                </p>
              </div>

              <button
                type="button"
                className="sw-pv-btn-ghost"
                onClick={handleLogout}
                disabled={isLoggingOut}
              >
                <LogOut size={15} aria-hidden="true" />
                <span>{isLoggingOut ? "Saliendo..." : "Cerrar consulta"}</span>
              </button>
            </div>

            <div className="sw-pv-specs-grid">
              <div className="sw-pv-spec-tile">
                <span className="sw-pv-spec-label">Paneles instalados</span>
                <span className="sw-pv-spec-value">
                  {portal.panels} {portal.panels === 1 ? "panel" : "paneles"}
                </span>
                <span className="sw-pv-spec-detail">
                  {portal.kwp
                    ? `${portal.kwp.toFixed(2).replace(".", ",")} kWp totales`
                    : "Planta fotovoltaica residencial"}
                </span>
              </div>

              <div className="sw-pv-spec-tile">
                <span className="sw-pv-spec-label">
                  Tipo y potencia de panel
                </span>
                <span className="sw-pv-spec-value">
                  {portal.panelWatts ? `${portal.panelWatts} W` : "Tier-1"}
                </span>
                <span className="sw-pv-spec-detail">
                  {portal.panelType ?? "Monocristalino Tier-1"}
                </span>
              </div>

              <div className="sw-pv-spec-tile">
                <span className="sw-pv-spec-label">Capacidad del inversor</span>
                <span className="sw-pv-spec-value">
                  {portal.inverterLabel ?? `Inversor ${portal.sistema}`}
                </span>
                <span className="sw-pv-spec-detail">
                  Arquitectura {portal.sistema}
                </span>
              </div>

              <div className="sw-pv-spec-tile">
                <span className="sw-pv-spec-label">Baterías y capacidad</span>
                <span className="sw-pv-spec-value">{batteryDisplayValue}</span>
                <span className="sw-pv-spec-detail">{batteryDisplayDetail}</span>
              </div>

              <div className="sw-pv-spec-tile">
                <span className="sw-pv-spec-label">
                  Generación estimada y techo
                </span>
                <span className="sw-pv-spec-value">
                  {portal.estKwhMonth
                    ? `${portal.estKwhMonth} kWh / mes`
                    : portal.techo}
                </span>
                <span className="sw-pv-spec-detail">Techo: {portal.techo}</span>
              </div>

              <div className="sw-pv-spec-tile">
                <span className="sw-pv-spec-label">
                  Instalación y red eléctrica
                </span>
                <span className="sw-pv-spec-value">
                  {formatDateCL(portal.installedAt)}
                </span>
                <span className="sw-pv-spec-detail">
                  Distribuidora: {portal.utility}
                </span>
              </div>
            </div>
          </section>

          {/* Historial de mantenciones + Tarjeta progresiva de solicitud */}
          <div className="sw-pv-portal-lower">
            <section
              className="sw-pv-history-card"
              aria-label="Historial de mantenciones"
            >
              <h2 className="sw-pv-card-heading">
                Última mantención e historial
              </h2>

              <div
                className="sw-pv-last-box"
                data-testid="postventa-last-maintenance"
              >
                <span className="sw-pv-last-kicker">
                  Última mantención o revisión realizada
                </span>
                {portal.lastMaintenance ? (
                  <>
                    <span className="sw-pv-last-date">
                      {formatDateCL(portal.lastMaintenance.completedAt)}
                    </span>
                    <span className="sw-pv-last-type">
                      Servicio: {portal.lastMaintenance.type}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="sw-pv-last-date">
                      Aún sin mantenciones registradas
                    </span>
                    <span className="sw-pv-last-type">
                      {portal.health.detail}
                    </span>
                  </>
                )}
              </div>

              {portal.activeRequests.length > 0 ? (
                <div>
                  <p className="sw-pv-label" style={{ margin: "0 0 10px" }}>
                    Solicitudes en curso
                  </p>
                  <ul className="sw-pv-history-list">
                    {portal.activeRequests.map((req) => (
                      <li key={req.id} className="sw-pv-history-item">
                        <div className="sw-pv-history-item-main">
                          <span className="sw-pv-history-item-title">
                            {req.type}
                          </span>
                          <span className="sw-pv-history-item-meta">
                            Folio {req.id} ·{" "}
                            {formatPostventaClp(req.estimatedPriceClp)}
                            {req.preferredDate
                              ? ` · Fecha preferida: ${formatDateCL(req.preferredDate)}`
                              : ""}
                          </span>
                        </div>
                        <span className="sw-pv-status-tag">{req.status}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {portal.completedHistory.length > 1 ? (
                <div>
                  <p className="sw-pv-label" style={{ margin: "0 0 10px" }}>
                    Historial anterior
                  </p>
                  <ul className="sw-pv-history-list">
                    {portal.completedHistory.slice(1).map((item) => (
                      <li key={item.id} className="sw-pv-history-item">
                        <div className="sw-pv-history-item-main">
                          <span className="sw-pv-history-item-title">
                            {item.type}
                          </span>
                          <span className="sw-pv-history-item-meta">
                            Realizada el {formatDateCL(item.completedAt)}
                          </span>
                        </div>
                        <span className="sw-pv-status-tag">Realizada</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </section>

            {/* Tarjeta de solicitud: primero elige servicio, luego se muestra el precio */}
            <section
              className="sw-pv-request-card"
              aria-label="Solicitar mantención o visita técnica"
            >
              <h2 className="sw-pv-card-heading">Solicitar un servicio</h2>

              <form className="sw-pv-req-form" onSubmit={handleSubmitRequest}>
                <div className="sw-pv-field">
                  <span className="sw-pv-field-dark-label">
                    1. ¿Qué servicio necesitas agendar?
                  </span>
                  <div
                    className="sw-pv-type-grid"
                    role="group"
                    aria-label="Selecciona el servicio requerido"
                  >
                    {MAINTENANCE_TYPES.map((typeOption) => {
                      const isActive = selectedService === typeOption;
                      const isVisit =
                        typeOption === "Visita de Revisión Técnica";
                      return (
                        <button
                          key={typeOption}
                          type="button"
                          aria-pressed={isActive}
                          className={`sw-pv-type-btn${isActive ? " is-active" : ""}`}
                          onClick={() => {
                            setSelectedService(typeOption);
                            setRequestError(null);
                            setRequestSuccess(null);
                          }}
                        >
                          <span>{typeOption}</span>
                          <span className="sw-pv-type-btn-sub">
                            {isVisit
                              ? "Diagnóstico ante dudas o alertas"
                              : "Limpieza, conexionado y mediciones (3–4 h)"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* El precio aparece recién después de seleccionar el servicio */}
                {selectedService && selectedPriceClp !== null ? (
                  <div
                    className="sw-pv-price-reveal"
                    data-testid="postventa-service-price-box"
                  >
                    <div>
                      <div className="sw-pv-price-reveal-label">
                        {selectedService === "Visita de Revisión Técnica"
                          ? "Visita de Revisión Técnica"
                          : `Mantención Preventiva (${portal.panels} paneles · tramo ${portal.maintenanceTierLabel})`}
                      </div>
                      <div className="sw-pv-price-reveal-note">
                        {selectedService === "Visita de Revisión Técnica"
                          ? TECHNICAL_VISIT_PRICE_NOTE
                          : "Incluye revisión de conexionado, mediciones de potencia y limpieza · 3 a 4 horas."}
                      </div>
                    </div>
                    <span
                      className="sw-pv-price-amount"
                      data-testid="postventa-selected-price"
                    >
                      {formatPostventaClp(selectedPriceClp)}
                    </span>
                  </div>
                ) : (
                  <p
                    className="sw-pv-price-reveal-note"
                    data-testid="postventa-select-service-prompt"
                    style={{ margin: 0 }}
                  >
                    Selecciona una de las dos opciones arriba para ver el valor
                    exacto correspondiente a tu sistema.
                  </p>
                )}

                <div className="sw-pv-field">
                  <label
                    htmlFor={`${baseId}-pref-date`}
                    className="sw-pv-field-dark-label"
                  >
                    2. Fecha tentativa preferida (opcional)
                  </label>
                  <input
                    id={`${baseId}-pref-date`}
                    type="date"
                    className="sw-pv-dark-input"
                    value={preferredDate}
                    onChange={(e) => setPreferredDate(e.target.value)}
                  />
                </div>

                <div className="sw-pv-field">
                  <label
                    htmlFor={`${baseId}-req-notes`}
                    className="sw-pv-field-dark-label"
                  >
                    3. Comentarios adicionales (opcional)
                  </label>
                  <textarea
                    id={`${baseId}-req-notes`}
                    className="sw-pv-dark-textarea"
                    placeholder="Indícanos tu horario preferido o describe brevemente lo que necesitas revisar..."
                    value={requestNotes}
                    onChange={(e) => setRequestNotes(e.target.value)}
                  />
                </div>

                {requestError ? (
                  <div
                    role="alert"
                    className="sw-pv-feedback sw-pv-feedback--error"
                  >
                    {requestError}
                  </div>
                ) : null}

                {requestSuccess ? (
                  <div
                    role="status"
                    className="sw-pv-feedback sw-pv-feedback--success"
                    data-testid="postventa-request-success"
                  >
                    <CheckCircle2
                      size={16}
                      style={{
                        display: "inline",
                        verticalAlign: "text-bottom",
                        marginRight: 6,
                      }}
                      aria-hidden="true"
                    />
                    {requestSuccess}
                  </div>
                ) : null}

                <button
                  type="submit"
                  className="sw-pv-btn-primary"
                  disabled={isSubmitting || !selectedService}
                >
                  <Wrench size={16} aria-hidden="true" />
                  <span>
                    {isSubmitting
                      ? "Enviando solicitud..."
                      : "Confirmar solicitud de servicio"}
                  </span>
                </button>
              </form>
            </section>
          </div>

          {/* Sección inferior: Qué se hace en cada servicio (Mantención vs Visita técnica) */}
          <section
            className="sw-pv-compare-section"
            aria-label="Qué incluye cada servicio de postventa"
          >
            <div>
              <h2 className="sw-pv-card-heading">
                Qué se realiza en cada servicio
              </h2>
              <p
                className="sw-pv-compare-summary"
                style={{ marginTop: 6 }}
              >
                Revisa el alcance exacto de nuestra mantención preventiva y de
                la visita de revisión técnica antes de agendar.
              </p>
            </div>

            <div className="sw-pv-compare-grid">
              {POSTVENTA_SERVICE_COMPARISON.map((svc) => (
                <article key={svc.id} className="sw-pv-compare-card">
                  <span className="sw-pv-compare-badge">{svc.duration}</span>
                  <h3>{svc.title}</h3>
                  <p className="sw-pv-compare-summary">{svc.summary}</p>
                  <ul className="sw-pv-compare-list">
                    {svc.points.map((point) => (
                      <li key={point}>
                        <Check
                          size={15}
                          strokeWidth={2.2}
                          color="#2a7d81"
                          style={{ flexShrink: 0, marginTop: 3 }}
                          aria-hidden="true"
                        />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="sw-pv-compare-price">{svc.priceNote}</p>
                </article>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
