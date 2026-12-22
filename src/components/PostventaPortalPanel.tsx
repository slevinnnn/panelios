"use client";

import { useEffect, useId, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  LogOut,
  Plus,
  ShieldCheck,
  Wrench,
  X,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { PostventaServiceShowcase } from "@/components/PostventaServiceShowcase";
import {
  POSTVENTA_INCLUDED_SERVICES,
  POSTVENTA_TECHNICAL_VISIT_SERVICES,
} from "@/lib/postventa-data";
import {
  MAINTENANCE_TYPES,
  TECHNICAL_VISIT_PRICE_NOTE,
  computeServicePriceClp,
  formatDateCL,
  formatPostventaClp,
  type MaintenanceType,
  type PublicMaintenanceSummary,
  type PublicPostventaPortalRecord,
} from "@/lib/postventa-logic";
import "./postventa.css";

export interface PostventaPortalPanelProps {
  readonly initialPortal: PublicPostventaPortalRecord;
}

function getRecordTimestamp(item: PublicMaintenanceSummary): number {
  const iso = item.completedAt ?? item.createdAt;
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function PostventaPortalPanel({
  initialPortal,
}: PostventaPortalPanelProps) {
  const baseId = useId();
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();

  const [portal, setPortal] =
    useState<PublicPostventaPortalRecord>(initialPortal);

  // Modal de solicitud de servicio
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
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

  // Historial unificado (solicitudes activas + mantenciones/visitas realizadas)
  const unifiedHistory = useMemo(() => {
    const merged = [...portal.activeRequests, ...portal.completedHistory];
    const seen = new Set<string>();
    const deduped: PublicMaintenanceSummary[] = [];
    for (const item of merged) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      deduped.push(item);
    }
    return deduped.sort(
      (a, b) => getRecordTimestamp(b) - getRecordTimestamp(a),
    );
  }, [portal.activeRequests, portal.completedHistory]);

  // Cierre con Escape y bloqueo suave de scroll cuando el modal está abierto
  useEffect(() => {
    if (!isRequestModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsRequestModalOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isRequestModalOpen]);

  const handleOpenRequestModal = () => {
    setSelectedService(null);
    setPreferredDate("");
    setRequestNotes("");
    setRequestError(null);
    setIsRequestModalOpen(true);
  };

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
      setSelectedService(null);
      setIsRequestModalOpen(false);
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
          {/* 1. Cabecera + 6 fichas técnicas detalladas de la instalación */}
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
                  {portal.panelWatts
                    ? portal.panelWatts >= 585
                      ? `${portal.panelWatts}W+`
                      : `${portal.panelWatts} W`
                    : "585W+"}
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
                <span
                  className="sw-pv-spec-value"
                  data-testid="postventa-installed-date"
                >
                  {formatDateCL(portal.installedAt)}
                </span>
                <span className="sw-pv-spec-detail">
                  Distribuidora: {portal.utility}
                </span>
              </div>
            </div>
          </section>

          {/* 2. Panel unificado de Mantenciones y Visitas Técnicas + CTA Solicitar un servicio */}
          <section
            className="sw-pv-history-panel"
            aria-label="Historial de mantenciones y visitas técnicas"
          >
            <div className="sw-pv-history-panel-head">
              <div>
                <h2 className="sw-pv-card-heading">
                  Mantenciones y visitas técnicas
                </h2>
                <p className="sw-pv-history-panel-sub">
                  Detalle de fecha, tipo de servicio y costo de cada atención
                  registrada en tu sistema.
                </p>
              </div>

              <button
                type="button"
                className="sw-pv-btn-primary"
                data-testid="postventa-open-request-modal"
                onClick={handleOpenRequestModal}
              >
                <Plus size={16} aria-hidden="true" />
                <span>Solicitar un servicio</span>
              </button>
            </div>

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

            {unifiedHistory.length === 0 ? (
              <div
                className="sw-pv-history-empty"
                data-testid="postventa-history-empty"
              >
                <p className="sw-pv-history-empty-title">
                  Aún no hay mantenciones ni visitas técnicas registradas
                </p>
                <p className="sw-pv-history-empty-sub">
                  {portal.health.detail} Usa el botón «Solicitar un servicio»
                  cuando necesites agendar una mantención preventiva o una
                  visita de revisión técnica.
                </p>
              </div>
            ) : (
              <div className="sw-pv-history-table-wrap">
                <table
                  className="sw-pv-history-table"
                  data-testid="postventa-history-table"
                >
                  <thead>
                    <tr>
                      <th scope="col">Fecha</th>
                      <th scope="col">Tipo de servicio</th>
                      <th scope="col">Costo</th>
                      <th scope="col">Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {unifiedHistory.map((item) => {
                      const displayDate =
                        item.completedAt ??
                        item.preferredDate ??
                        item.createdAt;
                      const dateCaption = item.completedAt
                        ? "Realizada"
                        : item.preferredDate
                          ? "Fecha preferida"
                          : "Solicitada";

                      return (
                        <tr key={item.id}>
                          <td>
                            <div className="sw-pv-table-cell-stack">
                              <span className="sw-pv-table-primary">
                                {formatDateCL(displayDate)}
                              </span>
                              <span className="sw-pv-table-meta">
                                {dateCaption}
                              </span>
                            </div>
                          </td>
                          <td>
                            <div className="sw-pv-table-cell-stack">
                              <span className="sw-pv-table-primary">
                                {item.type}
                              </span>
                              <span className="sw-pv-table-meta">
                                Folio {item.id}
                              </span>
                            </div>
                          </td>
                          <td>
                            <span className="sw-pv-table-cost">
                              {formatPostventaClp(item.estimatedPriceClp)} CLP
                            </span>
                          </td>
                          <td>
                            <span
                              className={`sw-pv-status-tag${
                                item.status === "Realizada"
                                  ? " is-done"
                                  : " is-pending"
                              }`}
                            >
                              {item.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* 3. Sección reciclada de /postventa: Qué incluye nuestra mantención técnica */}
          <section
            className="sw-pv-service-explain-card"
            data-portal-service-section="mantencion"
            aria-labelledby={`${baseId}-portal-mant-title`}
          >
            <div className="sw-pv-topbar">
              <p className="sw-pv-side-label">Mantención técnica</p>
            </div>

            <div className="sw-pv-section-header">
              <div>
                <h2
                  id={`${baseId}-portal-mant-title`}
                  className="sw-pv-section-title"
                >
                  Qué incluye nuestra mantención técnica
                </h2>
                <p className="sw-pv-section-lead">
                  Tres etapas ejecutadas en terreno por técnicos certificados
                  para cuidar tu planta solar de principio a fin.
                </p>
              </div>

              <span className="sw-pv-duration-pill">
                <Clock size={16} aria-hidden="true" />
                <span>Duración estimada: 3 a 4 horas</span>
              </span>
            </div>

            <PostventaServiceShowcase
              items={POSTVENTA_INCLUDED_SERVICES}
              ariaLabel="Servicios incluidos en la mantención técnica"
              testId="portal-mantencion-showcase"
            />
          </section>

          {/* 4. Sección con misma estética: Qué incluye la visita de revisión técnica */}
          <section
            className="sw-pv-service-explain-card"
            data-portal-service-section="visita-tecnica"
            aria-labelledby={`${baseId}-portal-visita-title`}
          >
            <div className="sw-pv-topbar">
              <p className="sw-pv-side-label">Diagnóstico en domicilio</p>
            </div>

            <div className="sw-pv-section-header">
              <div>
                <h2
                  id={`${baseId}-portal-visita-title`}
                  className="sw-pv-section-title"
                >
                  Qué incluye la visita de revisión técnica
                </h2>
                <p className="sw-pv-section-lead">
                  Evaluación en terreno ante alertas del inversor, dudas de
                  funcionamiento o problemas puntuales (previo contacto con
                  Panelios).
                </p>
              </div>

              <span className="sw-pv-duration-pill">
                <ShieldCheck size={16} aria-hidden="true" />
                <span>$15.000 CLP · traslado técnico</span>
              </span>
            </div>

            <PostventaServiceShowcase
              items={POSTVENTA_TECHNICAL_VISIT_SERVICES}
              ariaLabel="Qué incluye la visita de revisión técnica"
              testId="portal-visita-showcase"
            />
          </section>
        </div>
      </div>

      {/* Modal centrado para solicitar un servicio (Mantención o Visita Técnica) */}
      <AnimatePresence>
        {isRequestModalOpen ? (
          <motion.div
            className="sw-pv-modal-backdrop"
            data-testid="postventa-request-modal-backdrop"
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.22 }}
            onClick={(event) => {
              if (event.target === event.currentTarget) {
                setIsRequestModalOpen(false);
              }
            }}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby={`${baseId}-modal-title`}
              className="sw-pv-modal-dialog"
              data-testid="postventa-request-modal"
              initial={
                prefersReducedMotion
                  ? { opacity: 1, scale: 1, y: 0 }
                  : { opacity: 0, scale: 0.96, y: 14 }
              }
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.97, y: 10 }
              }
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { duration: 0.26, ease: [0.22, 1, 0.36, 1] }
              }
            >
              <div className="sw-pv-modal-head">
                <div>
                  <h2
                    id={`${baseId}-modal-title`}
                    className="sw-pv-card-heading"
                  >
                    Solicitar un servicio
                  </h2>
                  <p className="sw-pv-modal-sub">
                    N° de venta {portal.saleId} · {portal.panels}{" "}
                    {portal.panels === 1 ? "panel" : "paneles"}
                  </p>
                </div>

                <button
                  type="button"
                  className="sw-pv-modal-close"
                  aria-label="Cerrar ventana de solicitud"
                  onClick={() => setIsRequestModalOpen(false)}
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>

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
                      {formatPostventaClp(selectedPriceClp)} CLP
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
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
