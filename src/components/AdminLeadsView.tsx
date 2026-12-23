"use client";

import React, { useMemo, useState } from "react";
import { Eye, RotateCcw, ScrollText, Search } from "lucide-react";
import {
  AdminLeadDrawer,
  formatClpOrDash,
  formatDateTimeLocal,
  formatKwpOrDash,
  formatShortDate,
  getSolutionModifierClass,
  getStatusModifierClass,
  type QuoteActionResult,
} from "@/components/AdminLeadDrawer";
import { AdminLeadTimelineModal } from "@/components/AdminLeadTimeline";
import {
  countUnreadTimelineItemsForUser,
  filterQuotes,
  hasActiveQuoteFilters,
  sortQuotesNewestFirst,
} from "@/lib/admin-quotes-logic";
import {
  LEAD_STATUSES,
  OFFICIAL_ROOF_LABELS,
  OFFICIAL_SYSTEM_TYPES,
  OTHER_ROOF_LABEL,
  type AdminRole,
  type LeadStatus,
  type NormalizedQuote,
  type NormalizedRoofLabel,
  type QuoteFilters,
} from "@/lib/admin-types";
import type { SystemType } from "@/lib/cotizador-logic";
import type { MaintenanceRecord, MaintenanceType } from "@/lib/postventa-logic";

export interface AdminLeadsViewProps {
  quotes: readonly NormalizedQuote[];
  currentUserId?: string;
  currentUserRole?: AdminRole;
  currentUserName?: string;
  maintenances?: readonly MaintenanceRecord[];
  filters: QuoteFilters;
  onFiltersChange: (nextFilters: QuoteFilters) => void;
  onUpdateStatus: (
    quoteId: string,
    nextStatus: LeadStatus,
    options?: { silentBanner?: boolean },
  ) => Promise<QuoteActionResult>;
  onSaveNotes: (quoteId: string, notes: string) => Promise<QuoteActionResult>;
  onAddNote?: (quoteId: string, noteText: string) => Promise<QuoteActionResult>;
  onDeleteNote?: (
    quoteId: string,
    noteId: string,
  ) => Promise<QuoteActionResult>;
  onLogWhatsappContact?: (quoteId: string) => Promise<QuoteActionResult>;
  onMarkTimelineSeen?: (quoteId: string) => Promise<void>;
  onEditFinalProposal?: (quote: NormalizedQuote) => void;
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
  pendingStatusIds?: ReadonlySet<string>;
  totalHistoricalCount?: number;
  periodLabel?: string | null;
  isPeriodActive?: boolean;
  onResetAllFilters?: () => void;
}

export const EMPTY_QUOTE_FILTERS: QuoteFilters = {
  query: "",
  sistema: "Todas",
  techo: "Todos",
  status: "Todos",
};

function renderInstallationCell(quote: NormalizedQuote) {
  const mainParts: string[] = [];
  if (quote.panels !== null && quote.panels > 0) {
    mainParts.push(
      `${quote.panels} ${quote.panels === 1 ? "panel" : "paneles"}`,
    );
  }
  if (quote.kwp !== null && quote.kwp > 0) {
    mainParts.push(formatKwpOrDash(quote.kwp));
  }

  const hasBatteries = quote.batteryCount !== null && quote.batteryCount > 0;

  if (mainParts.length === 0 && !hasBatteries) {
    return <span className="pnl-cell-muted">—</span>;
  }

  return (
    <div className="pnl-cell-stack pnl-cell-install tabular-num">
      {mainParts.length > 0 && (
        <span className="pnl-cell-primary">{mainParts.join(" · ")}</span>
      )}
      {hasBatteries && quote.batteryCount !== null && (
        <span className="pnl-cell-sub">
          {quote.batteryCount}{" "}
          {quote.batteryCount === 1 ? "batería" : "baterías"}
        </span>
      )}
    </div>
  );
}

export function AdminLeadsView({
  quotes,
  currentUserId,
  currentUserRole = "Admin",
  currentUserName,
  maintenances = [],
  filters,
  onFiltersChange,
  onUpdateStatus,
  onSaveNotes,
  onAddNote,
  onDeleteNote,
  onLogWhatsappContact,
  onMarkTimelineSeen,
  onEditFinalProposal,
  onSaveInstalledAt,
  onRegisterMaintenance,
  pendingStatusIds,
  totalHistoricalCount,
  periodLabel = null,
  isPeriodActive = false,
  onResetAllFilters,
}: AdminLeadsViewProps) {
  const [selectedQuoteId, setSelectedQuoteId] = useState<string | null>(null);
  const [timelineQuoteId, setTimelineQuoteId] = useState<string | null>(null);
  const [timelineSeenAtOnOpen, setTimelineSeenAtOnOpen] = useState<
    string | null
  >(null);

  const orderedQuotes = useMemo(
    () => sortQuotesNewestFirst(quotes),
    [quotes],
  );

  const hasOtherRoofRecords = useMemo(
    () => orderedQuotes.some((quote) => quote.techo === OTHER_ROOF_LABEL),
    [orderedQuotes],
  );

  const filteredQuotes = useMemo(
    () => filterQuotes(orderedQuotes, filters),
    [orderedQuotes, filters],
  );

  const filtersActive = hasActiveQuoteFilters(filters) || isPeriodActive;

  const selectedQuote = useMemo(
    () =>
      selectedQuoteId
        ? (orderedQuotes.find((q) => q.id === selectedQuoteId) ?? null)
        : null,
    [orderedQuotes, selectedQuoteId],
  );

  const timelineQuote = useMemo(
    () =>
      timelineQuoteId
        ? (orderedQuotes.find((q) => q.id === timelineQuoteId) ?? null)
        : null,
    [orderedQuotes, timelineQuoteId],
  );

  function handleOpenTimeline(quoteId: string) {
    const target = orderedQuotes.find((q) => q.id === quoteId) ?? null;
    const prevSeenAt =
      target && currentUserId
        ? (target.timelineSeenBy?.[currentUserId] ?? null)
        : null;
    setTimelineSeenAtOnOpen(prevSeenAt);
    setTimelineQuoteId(quoteId);
    if (onMarkTimelineSeen && target) {
      const unreadNow = countUnreadTimelineItemsForUser(target, currentUserId);
      if (unreadNow > 0 || !prevSeenAt) {
        void onMarkTimelineSeen(quoteId);
      }
    }
  }

  function handleCloseTimeline() {
    setTimelineQuoteId(null);
    setTimelineSeenAtOnOpen(null);
  }

  async function handleAddNoteDelegated(
    quoteId: string,
    noteText: string,
  ): Promise<QuoteActionResult> {
    if (onAddNote) {
      return onAddNote(quoteId, noteText);
    }
    return onSaveNotes(quoteId, noteText);
  }

  function handleClearFilters() {
    if (onResetAllFilters) {
      onResetAllFilters();
      return;
    }
    onFiltersChange({ ...EMPTY_QUOTE_FILTERS });
  }

  function handleQueryChange(event: React.ChangeEvent<HTMLInputElement>) {
    onFiltersChange({
      ...filters,
      query: event.target.value,
    });
  }

  function handleSystemChange(event: React.ChangeEvent<HTMLSelectElement>) {
    onFiltersChange({
      ...filters,
      sistema: event.target.value as SystemType | "Todas",
    });
  }

  function handleRoofChange(event: React.ChangeEvent<HTMLSelectElement>) {
    onFiltersChange({
      ...filters,
      techo: event.target.value as NormalizedRoofLabel | "Todos",
    });
  }

  function handleStatusFilterChange(
    event: React.ChangeEvent<HTMLSelectElement>,
  ) {
    onFiltersChange({
      ...filters,
      status: event.target.value as LeadStatus | "Todos",
    });
  }

  return (
    <div className="pnl-leads-stack" data-admin-view="leads">
      {/* Barra de búsqueda y filtros combinados en vivo (RF-18) */}
      <section
        className="pnl-filters-card"
        aria-label="Filtros de cotizaciones"
      >
        <div className="pnl-filters-grid">
          <div className="pnl-filter-field pnl-filter-field-search">
            <label htmlFor="pnl-leads-search" className="pnl-filter-label">
              Buscar cotizaciones
            </label>
            <div className="pnl-search-input-wrap">
              <Search
                size={16}
                className="pnl-search-icon"
                aria-hidden="true"
              />
              <input
                id="pnl-leads-search"
                type="search"
                className="pnl-filter-input"
                value={filters.query ?? ""}
                onChange={handleQueryChange}
                placeholder="Folio, cliente, teléfono, correo, comuna o dirección..."
              />
            </div>
          </div>

          <div className="pnl-filter-field">
            <label htmlFor="pnl-leads-system" className="pnl-filter-label">
              Solución
            </label>
            <select
              id="pnl-leads-system"
              className="pnl-filter-select"
              value={filters.sistema || "Todas"}
              onChange={handleSystemChange}
            >
              <option value="Todas">Todas</option>
              {OFFICIAL_SYSTEM_TYPES.map((systemOption) => (
                <option key={systemOption} value={systemOption}>
                  {systemOption}
                </option>
              ))}
            </select>
          </div>

          <div className="pnl-filter-field">
            <label htmlFor="pnl-leads-roof" className="pnl-filter-label">
              Tipo de techo
            </label>
            <select
              id="pnl-leads-roof"
              className="pnl-filter-select"
              value={filters.techo || "Todos"}
              onChange={handleRoofChange}
            >
              <option value="Todos">Todos</option>
              {OFFICIAL_ROOF_LABELS.map((roofOption) => (
                <option key={roofOption} value={roofOption}>
                  {roofOption}
                </option>
              ))}
              {hasOtherRoofRecords && (
                <option value={OTHER_ROOF_LABEL}>{OTHER_ROOF_LABEL}</option>
              )}
            </select>
          </div>

          <div className="pnl-filter-field">
            <label htmlFor="pnl-leads-status" className="pnl-filter-label">
              Estado comercial
            </label>
            <select
              id="pnl-leads-status"
              className="pnl-filter-select"
              value={filters.status || "Todos"}
              onChange={handleStatusFilterChange}
            >
              <option value="Todos">Todos</option>
              {LEAD_STATUSES.map((statusOption) => (
                <option key={statusOption} value={statusOption}>
                  {statusOption}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="pnl-filters-footer">
          <p className="pnl-filters-count tabular-num" aria-live="polite">
            Mostrando {filteredQuotes.length} de {orderedQuotes.length}{" "}
            {orderedQuotes.length === 1 ? "cotización" : "cotizaciones"}
            {isPeriodActive && periodLabel ? ` en ${periodLabel}` : ""}
          </p>

          {filtersActive && (
            <button
              type="button"
              className="pnl-admin-secondary-btn pnl-clear-filters-btn"
              onClick={handleClearFilters}
            >
              <RotateCcw size={15} aria-hidden="true" />
              <span>Limpiar filtros</span>
            </button>
          )}
        </div>
      </section>

      {/* Tabla de cotizaciones o estado vacío (RF-19, CL-3) */}
      <section className="pnl-table-card" aria-label="Base de cotizaciones">
        {orderedQuotes.length === 0 && isPeriodActive && periodLabel ? (
          <div className="pnl-table-empty">
            <h2 className="pnl-table-empty-title">
              Sin cotizaciones registradas en {periodLabel}
            </h2>
            <p className="pnl-table-empty-text">
              {typeof totalHistoricalCount === "number" &&
              totalHistoricalCount > 0
                ? `Existen ${totalHistoricalCount} ${
                    totalHistoricalCount === 1 ? "cotización" : "cotizaciones"
                  } en el histórico completo. Restablece los filtros para volver a verlas.`
                : "Cambia el período seleccionado o restablece los filtros para volver al histórico completo."}
            </p>
            <button
              type="button"
              className="pnl-admin-secondary-btn"
              onClick={handleClearFilters}
            >
              <RotateCcw size={15} aria-hidden="true" />
              <span>Limpiar filtros</span>
            </button>
          </div>
        ) : orderedQuotes.length === 0 ? (
          <div className="pnl-table-empty">
            <h2 className="pnl-table-empty-title">
              Aún no hay cotizaciones registradas
            </h2>
            <p className="pnl-table-empty-text">
              Las solicitudes enviadas desde el cotizador de Panelios aparecerán
              aquí automáticamente en estado Nuevo.
            </p>
          </div>
        ) : filteredQuotes.length === 0 ? (
          <div className="pnl-table-empty">
            <h2 className="pnl-table-empty-title">
              No hay cotizaciones que coincidan con los filtros actuales
            </h2>
            <p className="pnl-table-empty-text">
              {isPeriodActive && periodLabel
                ? `No se encontraron coincidencias en ${periodLabel}. Ajusta el término de búsqueda o restablece los filtros para volver al histórico completo.`
                : "Ajusta el término de búsqueda o restablece los selectores para volver a ver el listado completo."}
            </p>
            <button
              type="button"
              className="pnl-admin-secondary-btn"
              onClick={handleClearFilters}
            >
              <RotateCcw size={15} aria-hidden="true" />
              <span>Limpiar filtros</span>
            </button>
          </div>
        ) : (
          <div className="pnl-table-scroll">
            <table
              className="pnl-leads-table"
              aria-label="Listado de cotizaciones"
            >
              <thead>
                <tr>
                  <th scope="col">Fecha</th>
                  <th scope="col">Cliente</th>
                  <th scope="col">Comuna / Distribuidora</th>
                  <th scope="col">Techo</th>
                  <th scope="col">Solución</th>
                  <th scope="col">Instalación</th>
                  <th scope="col">Estimación CLP</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filteredQuotes.map((quote) => {
                  const isUpdating = pendingStatusIds?.has(quote.id) ?? false;

                  return (
                    <tr key={quote.id} data-quote-id={quote.id}>
                      <td>
                        <div className="pnl-cell-stack tabular-num">
                          <span className="pnl-cell-primary">
                            {formatShortDate(quote.createdAt)}
                          </span>
                          <span className="pnl-cell-sub">{quote.id}</span>
                        </div>
                      </td>

                      <td>
                        <div className="pnl-cell-stack">
                          <span className="pnl-cell-primary">
                            {quote.nombre || "—"}
                          </span>
                          <span className="pnl-cell-sub">
                            {quote.email || "—"}
                          </span>
                        </div>
                      </td>

                      <td>
                        <div className="pnl-cell-stack">
                          <span className="pnl-cell-primary">
                            {quote.comuna || "—"}
                          </span>
                          <span className="pnl-cell-sub">{quote.utility}</span>
                        </div>
                      </td>

                      <td>
                        <span className="pnl-cell-primary">{quote.techo}</span>
                      </td>

                      <td>
                        <span
                          className={`pnl-solution-badge ${getSolutionModifierClass(quote.sistema)}`}
                        >
                          {quote.sistema}
                        </span>
                      </td>

                      <td>{renderInstallationCell(quote)}</td>

                      <td>
                        <span className="pnl-cell-amount tabular-num">
                          {formatClpOrDash(quote.totalCostClp)}
                        </span>
                      </td>

                      <td>
                        <select
                          className={`pnl-status-select ${getStatusModifierClass(quote.status)}`}
                          aria-label={`Estado de ${quote.nombre || quote.id}`}
                          value={quote.status}
                          disabled={isUpdating}
                          aria-busy={isUpdating}
                          onChange={(event) => {
                            void onUpdateStatus(
                              quote.id,
                              event.target.value as LeadStatus,
                            );
                          }}
                        >
                          {LEAD_STATUSES.map((statusOption) => (
                            <option key={statusOption} value={statusOption}>
                              {statusOption}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="pnl-table-actions-cell">
                        {(() => {
                          const unreadActivityCount =
                            countUnreadTimelineItemsForUser(
                              quote,
                              currentUserId,
                            );
                          return (
                            <div className="pnl-table-actions">
                              <button
                                type="button"
                                className="pnl-table-detail-btn pnl-table-icon-btn"
                                aria-label="Ficha"
                                data-tooltip="Ficha"
                                onClick={() => setSelectedQuoteId(quote.id)}
                              >
                                <Eye size={17} aria-hidden="true" />
                              </button>

                              <button
                                type="button"
                                className="pnl-table-timeline-btn pnl-table-icon-btn"
                                aria-label={
                                  unreadActivityCount > 0
                                    ? `Bitácora (${unreadActivityCount} sin leer)`
                                    : "Bitácora"
                                }
                                data-tooltip="Bitácora"
                                onClick={() => handleOpenTimeline(quote.id)}
                              >
                                <ScrollText size={17} aria-hidden="true" />
                                {unreadActivityCount > 0 && (
                                  <span className="pnl-table-note-badge tabular-num">
                                    {unreadActivityCount}
                                  </span>
                                )}
                              </button>
                            </div>
                          );
                        })()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <AdminLeadDrawer
        quote={selectedQuote}
        currentUserId={currentUserId}
        currentUserName={currentUserName}
        maintenances={maintenances}
        isUpdatingStatus={
          selectedQuote
            ? (pendingStatusIds?.has(selectedQuote.id) ?? false)
            : false
        }
        onClose={() => setSelectedQuoteId(null)}
        onUpdateStatus={onUpdateStatus}
        onOpenTimeline={handleOpenTimeline}
        onLogWhatsappContact={onLogWhatsappContact}
        onSaveInstalledAt={onSaveInstalledAt}
        onRegisterMaintenance={onRegisterMaintenance}
      />

      <AdminLeadTimelineModal
        quote={timelineQuote}
        currentUserId={currentUserId}
        currentUserRole={currentUserRole}
        seenAtSnapshot={timelineSeenAtOnOpen}
        formatDateTime={formatDateTimeLocal}
        onClose={handleCloseTimeline}
        onAddNote={handleAddNoteDelegated}
        onDeleteNote={onDeleteNote}
        onEditFinalProposal={onEditFinalProposal}
      />
    </div>
  );
}
