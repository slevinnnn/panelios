"use client";

import React, { useMemo, useState } from "react";
import { Plus, RotateCcw, Search, Wrench } from "lucide-react";
import type { QuoteActionResult } from "@/components/AdminLeadDrawer";
import type { NormalizedQuote } from "@/lib/admin-types";
import {
  MAINTENANCE_STATUSES,
  MAINTENANCE_TYPES,
  computeServicePriceClp,
  computeMaintenanceStats,
  filterMaintenances,
  formatDateCL,
  formatPostventaClp,
  type MaintenanceFilters,
  type MaintenanceRecord,
  type MaintenanceStatus,
  type MaintenanceType,
} from "@/lib/postventa-logic";

export interface RegisterMaintenanceInput {
  readonly saleId: string;
  readonly type: MaintenanceType;
  readonly status: MaintenanceStatus;
  readonly completedAt?: string;
  readonly adminNotes?: string;
}

export interface AdminMaintenancesViewProps {
  maintenances: readonly MaintenanceRecord[];
  closedQuotes: readonly NormalizedQuote[];
  pendingMaintenanceIds?: ReadonlySet<string>;
  onUpdateMaintenanceStatus: (
    maintenanceId: string,
    nextStatus: MaintenanceStatus,
  ) => Promise<QuoteActionResult>;
  onCreateMaintenance: (
    input: RegisterMaintenanceInput,
  ) => Promise<QuoteActionResult>;
}

const INITIAL_FILTERS: MaintenanceFilters = {
  query: "",
  status: "Todos",
  type: "Todos",
};

function getMaintenanceStatusClass(status: MaintenanceStatus): string {
  switch (status) {
    case "Solicitada":
      return "is-nuevo";
    case "Agendada":
      return "is-visita";
    case "Realizada":
      return "is-cerrado";
    case "Cancelada":
      return "is-descartado";
  }
}

export function AdminMaintenancesView({
  maintenances,
  closedQuotes,
  pendingMaintenanceIds,
  onUpdateMaintenanceStatus,
  onCreateMaintenance,
}: AdminMaintenancesViewProps) {
  const [filters, setFilters] = useState<MaintenanceFilters>(INITIAL_FILTERS);
  const [showRegisterForm, setShowRegisterForm] = useState(false);
  const [selectedSaleId, setSelectedSaleId] = useState<string>(
    closedQuotes[0]?.id ?? "",
  );
  const [selectedType, setSelectedType] = useState<MaintenanceType>(
    MAINTENANCE_TYPES[0],
  );
  const [selectedStatus, setSelectedStatus] =
    useState<MaintenanceStatus>("Realizada");
  const [completedDate, setCompletedDate] = useState<string>("");
  const [adminNotes, setAdminNotes] = useState<string>("");
  const [isCreating, setIsCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const stats = useMemo(
    () => computeMaintenanceStats(maintenances),
    [maintenances],
  );

  const filtered = useMemo(
    () => filterMaintenances(maintenances, filters),
    [maintenances, filters],
  );

  const hasFilters = Boolean(
    (filters.query && filters.query.trim()) ||
      (filters.status && filters.status !== "Todos") ||
      (filters.type && filters.type !== "Todos"),
  );

  const selectedClosedQuote = useMemo(
    () => closedQuotes.find((q) => q.id === selectedSaleId) ?? closedQuotes[0] ?? null,
    [closedQuotes, selectedSaleId],
  );

  async function handleCreateSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saleId = selectedClosedQuote?.id ?? selectedSaleId;
    if (!saleId) {
      setFormError("Selecciona un cliente en estado Cerrado.");
      return;
    }

    setIsCreating(true);
    setFormError(null);
    const result = await onCreateMaintenance({
      saleId,
      type: selectedType,
      status: selectedStatus,
      completedAt: completedDate || undefined,
      adminNotes: adminNotes.trim() || undefined,
    });
    setIsCreating(false);

    if (!result.ok) {
      setFormError(result.error ?? "No pudimos registrar la mantención.");
      return;
    }

    setCompletedDate("");
    setAdminNotes("");
    setShowRegisterForm(false);
  }

  return (
    <div className="pnl-leads-view" data-admin-view="maintenances">
      {/* KPIs de mantenciones */}
      <section
        className="pnl-kpi-grid"
        aria-label="Resumen de mantenciones"
        style={{ marginBottom: 18 }}
      >
        <article className="pnl-kpi-card">
          <span className="pnl-kpi-label">Solicitudes totales</span>
          <strong className="pnl-kpi-value tabular-num">{stats.total}</strong>
          <span className="pnl-kpi-sub">Historial completo de postventa</span>
        </article>
        <article className="pnl-kpi-card">
          <span className="pnl-kpi-label">Pendientes por agendar</span>
          <strong className="pnl-kpi-value tabular-num">
            {stats.pendingCount}
          </strong>
          <span className="pnl-kpi-sub">En estado Solicitada</span>
        </article>
        <article className="pnl-kpi-card">
          <span className="pnl-kpi-label">Mantenciones realizadas</span>
          <strong className="pnl-kpi-value tabular-num">
            {stats.completedCount}
          </strong>
          <span className="pnl-kpi-sub">
            {stats.scheduledCount} agendadas actualmente
          </span>
        </article>
        <article className="pnl-kpi-card">
          <span className="pnl-kpi-label">Facturación estimada</span>
          <strong className="pnl-kpi-value tabular-num">
            {formatPostventaClp(stats.estimatedRevenueClp)}
          </strong>
          <span className="pnl-kpi-sub">
            Preventiva ($100k – $170k) y visita ($15k)
          </span>
        </article>
      </section>

      {/* Barra de filtros + botón registrar mantención */}
      <section className="pnl-filters-card" aria-label="Filtros de mantenciones">
        <div className="pnl-filters-row">
          <div className="pnl-filter-search-wrap">
            <Search size={16} aria-hidden="true" className="pnl-filter-search-icon" />
            <input
              type="search"
              className="pnl-filter-search-input"
              placeholder="Buscar por folio, N° de venta, cliente o comuna..."
              value={filters.query ?? ""}
              onChange={(event) =>
                setFilters((prev) => ({ ...prev, query: event.target.value }))
              }
            />
          </div>

          <select
            aria-label="Filtrar por estado de mantención"
            className="pnl-filter-select"
            value={filters.status ?? "Todos"}
            onChange={(event) =>
              setFilters((prev) => ({
                ...prev,
                status: event.target.value as MaintenanceStatus | "Todos",
              }))
            }
          >
            <option value="Todos">Todos los estados</option>
            {MAINTENANCE_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrar por tipo de mantención"
            className="pnl-filter-select"
            value={filters.type ?? "Todos"}
            onChange={(event) =>
              setFilters((prev) => ({
                ...prev,
                type: event.target.value as MaintenanceType | "Todos",
              }))
            }
          >
            <option value="Todos">Todos los tipos</option>
            {MAINTENANCE_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>

          {closedQuotes.length > 0 && (
            <button
              type="button"
              className="pnl-admin-primary-btn"
              onClick={() => {
                setShowRegisterForm((prev) => !prev);
                setFormError(null);
                if (!selectedSaleId && closedQuotes[0]) {
                  setSelectedSaleId(closedQuotes[0].id);
                }
              }}
            >
              <Plus size={16} aria-hidden="true" />
              <span>Registrar mantención</span>
            </button>
          )}
        </div>

        <div className="pnl-filters-meta">
          <p className="pnl-filters-count tabular-num" aria-live="polite">
            Mostrando {filtered.length} de {maintenances.length}{" "}
            {maintenances.length === 1 ? "mantención" : "mantenciones"}
          </p>
          {hasFilters && (
            <button
              type="button"
              className="pnl-admin-secondary-btn pnl-clear-filters-btn"
              onClick={() => setFilters(INITIAL_FILTERS)}
            >
              <RotateCcw size={15} aria-hidden="true" />
              <span>Limpiar filtros</span>
            </button>
          )}
        </div>
      </section>

      {/* Formulario colapsable para registro manual */}
      {showRegisterForm && closedQuotes.length > 0 && (
        <section
          className="pnl-filters-card"
          aria-label="Registrar mantención manual"
          style={{ marginTop: 14 }}
        >
          <form
            onSubmit={handleCreateSubmit}
            style={{ display: "flex", flexDirection: "column", gap: 14 }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Wrench size={16} aria-hidden="true" />
              <strong style={{ fontSize: "0.95rem" }}>
                Registrar mantención para cliente cerrado
              </strong>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                gap: 12,
              }}
            >
              <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: "0.84rem" }}>
                <span>Cliente (N° de venta)</span>
                <select
                  className="pnl-filter-select"
                  value={selectedClosedQuote?.id ?? ""}
                  onChange={(e) => setSelectedSaleId(e.target.value)}
                >
                  {closedQuotes.map((q) => (
                    <option key={q.id} value={q.id}>
                      {q.id} — {q.nombre || "Sin nombre"} ({q.panels ?? 1} paneles ·{" "}
                      {formatPostventaClp(
                        computeServicePriceClp(selectedType, q.panels),
                      )}
                      )
                    </option>
                  ))}
                </select>
              </label>

              <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: "0.84rem" }}>
                <span>Tipo de mantención</span>
                <select
                  className="pnl-filter-select"
                  value={selectedType}
                  onChange={(e) => setSelectedType(e.target.value as MaintenanceType)}
                >
                  {MAINTENANCE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>

              <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: "0.84rem" }}>
                <span>Estado</span>
                <select
                  className="pnl-filter-select"
                  value={selectedStatus}
                  onChange={(e) =>
                    setSelectedStatus(e.target.value as MaintenanceStatus)
                  }
                >
                  {MAINTENANCE_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>

              <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: "0.84rem" }}>
                <span>Fecha realizada (opcional)</span>
                <input
                  type="date"
                  className="pnl-filter-select"
                  value={completedDate}
                  onChange={(e) => setCompletedDate(e.target.value)}
                />
              </label>
            </div>

            <input
              type="text"
              className="pnl-filter-search-input"
              style={{ paddingLeft: 14 }}
              placeholder="Observaciones técnicas (opcional)..."
              value={adminNotes}
              onChange={(e) => setAdminNotes(e.target.value)}
            />

            {formError ? (
              <p role="alert" style={{ margin: 0, color: "#991b1b", fontSize: "0.85rem" }}>
                {formError}
              </p>
            ) : null}

            <div style={{ display: "flex", gap: 10 }}>
              <button
                type="submit"
                className="pnl-admin-primary-btn"
                disabled={isCreating}
              >
                {isCreating ? "Guardando..." : "Guardar mantención"}
              </button>
              <button
                type="button"
                className="pnl-admin-secondary-btn"
                onClick={() => setShowRegisterForm(false)}
              >
                Cancelar
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Tabla de mantenciones */}
      <section className="pnl-table-card" aria-label="Solicitudes de mantención">
        {filtered.length === 0 ? (
          <div className="pnl-table-empty">
            <h2 className="pnl-table-empty-title">
              {maintenances.length === 0
                ? "Aún no hay solicitudes de mantención"
                : "Sin mantenciones que coincidan con los filtros"}
            </h2>
            <p className="pnl-table-empty-text">
              {maintenances.length === 0
                ? "Cuando un cliente con instalación cerrada solicite una mantención desde /postventa aparecerá aquí automáticamente."
                : "Ajusta los filtros para ver el historial completo."}
            </p>
          </div>
        ) : (
          <div className="pnl-table-scroll">
            <table className="pnl-leads-table">
              <thead>
                <tr>
                  <th>Folio / Venta</th>
                  <th>Cliente</th>
                  <th>Sistema</th>
                  <th>Tipo de mantención</th>
                  <th>Valor est.</th>
                  <th>Fechas</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => {
                  const isUpdating = pendingMaintenanceIds?.has(item.id) ?? false;
                  return (
                    <tr key={item.id}>
                      <td>
                        <div className="pnl-cell-stack tabular-num">
                          <span className="pnl-cell-primary">{item.id}</span>
                          <span className="pnl-cell-sub">{item.saleId}</span>
                        </div>
                      </td>
                      <td>
                        <div className="pnl-cell-stack">
                          <span className="pnl-cell-primary">
                            {item.clientName || "Sin nombre"}
                          </span>
                          <span className="pnl-cell-sub">{item.comuna || "—"}</span>
                        </div>
                      </td>
                      <td>
                        <div className="pnl-cell-stack tabular-num">
                          <span className="pnl-cell-primary">{item.sistema}</span>
                          <span className="pnl-cell-sub">
                            {item.panels} {item.panels === 1 ? "panel" : "paneles"}
                          </span>
                        </div>
                      </td>
                      <td>
                        <div className="pnl-cell-stack">
                          <span className="pnl-cell-primary">{item.type}</span>
                          {item.clientNotes ? (
                            <span className="pnl-cell-sub">
                              “{item.clientNotes}”
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="tabular-num">
                        <span className="pnl-cell-primary">
                          {formatPostventaClp(item.estimatedPriceClp)}
                        </span>
                      </td>
                      <td>
                        <div className="pnl-cell-stack tabular-num">
                          <span className="pnl-cell-primary">
                            Solicitada: {formatDateCL(item.createdAt)}
                          </span>
                          {item.completedAt ? (
                            <span className="pnl-cell-sub">
                              Realizada: {formatDateCL(item.completedAt)}
                            </span>
                          ) : item.preferredDate ? (
                            <span className="pnl-cell-sub">
                              Pref.: {formatDateCL(item.preferredDate)}
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td>
                        <select
                          aria-label={`Estado de mantención ${item.id}`}
                          className={`pnl-status-select ${getMaintenanceStatusClass(item.status)}`}
                          value={item.status}
                          disabled={isUpdating}
                          onChange={(event) => {
                            void onUpdateMaintenanceStatus(
                              item.id,
                              event.target.value as MaintenanceStatus,
                            );
                          }}
                        >
                          {MAINTENANCE_STATUSES.map((status) => (
                            <option key={status} value={status}>
                              {status}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
