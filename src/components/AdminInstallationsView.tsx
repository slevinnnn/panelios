"use client";

import React, { useMemo, useState } from "react";
import {
  FileDown,
  FilePenLine,
  FolderCheck,
  Plus,
  ScrollText,
  Search,
} from "lucide-react";
import {
  formatClpOrDash,
  formatKwpOrDash,
  formatShortDate,
  getSolutionModifierClass,
} from "@/components/AdminLeadDrawer";
import {
  countUnreadTimelineItemsForUser,
  isFinalInstallationRecord,
  sortQuotesNewestFirst,
} from "@/lib/admin-quotes-logic";
import { summarizeInstallationDocuments } from "@/lib/installation-documents-logic";
import {
  INSTALLATION_STAGES,
  type InstallationStage,
  type NormalizedQuote,
} from "@/lib/admin-types";

export interface AdminInstallationsViewProps {
  quotes: readonly NormalizedQuote[];
  currentUserId?: string;
  pendingStageIds?: ReadonlySet<string>;
  exportingPdfId?: string | null;
  onOpenCreateManual: () => void;
  onOpenEditProposal: (quote: NormalizedQuote) => void;
  onUpdateStage: (
    quoteId: string,
    nextStage: InstallationStage,
  ) => Promise<void>;
  onExportPdf: (quoteId: string) => Promise<void>;
  onOpenTimeline: (quoteId: string) => void;
  onOpenDocuments?: (quoteId: string) => void;
}

function getStageModifierClass(stage: InstallationStage): string {
  switch (stage) {
    case "Por instalar":
      return "is-visita";
    case "En instalación":
      return "is-contactado";
    case "Instalada":
      return "is-cerrado";
  }
}

export function AdminInstallationsView({
  quotes,
  currentUserId,
  pendingStageIds,
  exportingPdfId = null,
  onOpenCreateManual,
  onOpenEditProposal,
  onUpdateStage,
  onExportPdf,
  onOpenTimeline,
  onOpenDocuments,
}: AdminInstallationsViewProps) {
  const [query, setQuery] = useState("");
  const [stageFilter, setStageFilter] = useState<InstallationStage | "Todas">(
    "Todas",
  );

  const installationDocs = useMemo(
    () => sortQuotesNewestFirst(quotes.filter(isFinalInstallationRecord)),
    [quotes],
  );

  const filteredDocs = useMemo(() => {
    const cleanQuery = query.trim().toLowerCase();
    return installationDocs.filter((item) => {
      const stage = item.finalProposal?.stage ?? "Por instalar";
      if (stageFilter !== "Todas" && stage !== stageFilter) return false;
      if (!cleanQuery) return true;
      const haystack = [
        item.id,
        item.nombre,
        item.comuna,
        item.direccion,
        item.sistema,
        item.telefono,
        item.email,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(cleanQuery);
    });
  }, [installationDocs, query, stageFilter]);

  const metrics = useMemo(() => {
    let inProgress = 0;
    let installed = 0;
    let totalFinalValue = 0;
    for (const doc of installationDocs) {
      const stage = doc.finalProposal?.stage ?? "Por instalar";
      if (stage === "Instalada") {
        installed += 1;
      } else {
        inProgress += 1;
      }
      totalFinalValue += doc.finalProposal?.finalCostClp ?? doc.totalCostClp ?? 0;
    }
    return {
      total: installationDocs.length,
      inProgress,
      installed,
      totalFinalValue,
    };
  }, [installationDocs]);

  return (
    <div className="pnl-leads-stack" data-admin-view="installations">
      {/* KPIs de Instalaciones */}
      <section className="pnl-kpi-grid" aria-label="Resumen de instalaciones">
        <article className="pnl-kpi-card">
          <span className="pnl-kpi-label">Documentos finales</span>
          <strong className="pnl-kpi-value tabular-num">{metrics.total}</strong>
          <span className="pnl-kpi-sub">Cotizaciones finales emitidas</span>
        </article>

        <article className="pnl-kpi-card">
          <span className="pnl-kpi-label">En proceso</span>
          <strong className="pnl-kpi-value tabular-num">
            {metrics.inProgress}
          </strong>
          <span className="pnl-kpi-sub">Por instalar o en instalación</span>
        </article>

        <article className="pnl-kpi-card">
          <span className="pnl-kpi-label">Instaladas</span>
          <strong className="pnl-kpi-value tabular-num">
            {metrics.installed}
          </strong>
          <span className="pnl-kpi-sub">Activas en portal /postventa</span>
        </article>

        <article className="pnl-kpi-card">
          <span className="pnl-kpi-label">Valor final acumulado</span>
          <strong className="pnl-kpi-value tabular-num">
            {formatClpOrDash(metrics.totalFinalValue)}
          </strong>
          <span className="pnl-kpi-sub">Total en propuestas definitivas</span>
        </article>
      </section>

      {/* Barra de búsqueda, filtro de etapa y creación manual */}
      <section
        className="pnl-filters-card"
        aria-label="Filtros y acciones de instalaciones"
      >
        <div className="pnl-installations-toolbar">
          <div className="pnl-filter-field pnl-filter-field-search">
            <label
              htmlFor="pnl-installations-search"
              className="pnl-filter-label"
            >
              Buscar instalaciones
            </label>
            <div className="pnl-search-input-wrap">
              <Search
                size={16}
                className="pnl-search-icon"
                aria-hidden="true"
              />
              <input
                id="pnl-installations-search"
                type="search"
                className="pnl-filter-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="N° de venta, cliente, comuna o solución..."
              />
            </div>
          </div>

          <div className="pnl-filter-field">
            <label
              htmlFor="pnl-installations-stage"
              className="pnl-filter-label"
            >
              Etapa de obra
            </label>
            <select
              id="pnl-installations-stage"
              className="pnl-filter-select"
              value={stageFilter}
              onChange={(e) =>
                setStageFilter(e.target.value as InstallationStage | "Todas")
              }
            >
              <option value="Todas">Todas las etapas</option>
              {INSTALLATION_STAGES.map((stage) => (
                <option key={stage} value={stage}>
                  {stage}
                </option>
              ))}
            </select>
          </div>

          <div className="pnl-installations-toolbar-cta">
            <button
              type="button"
              className="pnl-admin-primary-btn"
              onClick={onOpenCreateManual}
            >
              <Plus size={16} aria-hidden="true" />
              <span>Nuevo documento</span>
            </button>
          </div>
        </div>

        <div className="pnl-filters-footer">
          <p className="pnl-filters-count tabular-num" aria-live="polite">
            Mostrando {filteredDocs.length} de {installationDocs.length}{" "}
            {installationDocs.length === 1 ? "documento" : "documentos"}
          </p>
        </div>
      </section>

      {/* Tabla de instalaciones y propuestas finales */}
      <section className="pnl-table-card" aria-label="Listado de instalaciones">
        {installationDocs.length === 0 ? (
          <div className="pnl-table-empty">
            <h2 className="pnl-table-empty-title">
              Aún no hay cotizaciones finales registradas
            </h2>
            <p className="pnl-table-empty-text">
              Puedes editar la cotización final desde la{" "}
              <strong>Bitácora</strong> de cualquier cliente o crear un documento
              manual para clientes de boca a boca y exportar su PDF con sello de
              agua Panelios.
            </p>
            <button
              type="button"
              className="pnl-admin-primary-btn"
              onClick={onOpenCreateManual}
            >
              <Plus size={16} aria-hidden="true" />
              <span>Crear nuevo documento</span>
            </button>
          </div>
        ) : filteredDocs.length === 0 ? (
          <div className="pnl-table-empty">
            <h2 className="pnl-table-empty-title">
              No hay documentos que coincidan con el filtro actual
            </h2>
            <p className="pnl-table-empty-text">
              Ajusta el texto de búsqueda o selecciona todas las etapas.
            </p>
          </div>
        ) : (
          <div className="pnl-table-scroll">
            <table
              className="pnl-leads-table pnl-installations-table"
              aria-label="Tabla de instalaciones y cotizaciones finales"
            >
              <thead>
                <tr>
                  <th scope="col">N° Venta / Fecha</th>
                  <th scope="col">Cliente</th>
                  <th scope="col">Comuna / Solución</th>
                  <th scope="col">Sistema definitivo</th>
                  <th scope="col">Valor final</th>
                  <th scope="col">Etapa</th>
                  <th scope="col">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filteredDocs.map((doc) => {
                  const proposal = doc.finalProposal!;
                  const isUpdatingStage = pendingStageIds?.has(doc.id) ?? false;
                  const isExporting = exportingPdfId === doc.id;
                  const unreadCount = countUnreadTimelineItemsForUser(
                    doc,
                    currentUserId,
                  );
                  const docSummary = summarizeInstallationDocuments(
                    doc.installationDocuments,
                  );

                  return (
                    <tr key={doc.id} data-installation-id={doc.id}>
                      <td>
                        <div className="pnl-cell-stack tabular-num">
                          <span className="pnl-cell-primary">{doc.id}</span>
                          <span className="pnl-cell-sub">
                            {formatShortDate(proposal.updatedAt)}
                          </span>
                        </div>
                      </td>

                      <td>
                        <div className="pnl-cell-stack">
                          <span className="pnl-cell-primary">
                            {doc.nombre || "Sin nombre"}
                          </span>
                          <span className="pnl-cell-sub">
                            {proposal.origin === "manual"
                              ? "Manual (boca a boca)"
                              : "Cotizador web"}
                          </span>
                        </div>
                      </td>

                      <td>
                        <div className="pnl-cell-stack">
                          <span className="pnl-cell-primary">
                            {doc.comuna || "Sin comuna"}
                          </span>
                          <span
                            className={`pnl-solution-badge ${getSolutionModifierClass(
                              doc.sistema,
                            )}`}
                            style={{ width: "fit-content", marginTop: 2 }}
                          >
                            {doc.sistema}
                          </span>
                        </div>
                      </td>

                      <td>
                        <div className="pnl-cell-stack pnl-cell-install tabular-num">
                          <span className="pnl-cell-primary">
                            {doc.panels ? `${doc.panels} paneles` : "—"}
                            {doc.kwp ? ` · ${formatKwpOrDash(doc.kwp)}` : ""}
                          </span>
                          <span className="pnl-cell-sub">
                            {doc.batteryCount && doc.batteryCount > 0
                              ? `${doc.batteryCount} ${
                                  doc.batteryCount === 1
                                    ? "batería"
                                    : "baterías"
                                }${doc.batteryKwh ? ` (${doc.batteryKwh} kWh)` : ""}`
                              : "Sin baterías"}
                          </span>
                        </div>
                      </td>

                      <td>
                        <span className="pnl-cell-amount tabular-num">
                          {formatClpOrDash(
                            proposal.finalCostClp ?? doc.totalCostClp,
                          )}
                        </span>
                      </td>

                      <td>
                        <select
                          className={`pnl-status-select ${getStageModifierClass(
                            proposal.stage,
                          )}`}
                          aria-label={`Etapa de instalación de ${doc.nombre || doc.id}`}
                          value={proposal.stage}
                          disabled={isUpdatingStage}
                          aria-busy={isUpdatingStage}
                          onChange={(event) => {
                            void onUpdateStage(
                              doc.id,
                              event.target.value as InstallationStage,
                            );
                          }}
                        >
                          {INSTALLATION_STAGES.map((stageOpt) => (
                            <option key={stageOpt} value={stageOpt}>
                              {stageOpt}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="pnl-table-actions-cell pnl-install-actions-cell">
                        <div className="pnl-table-actions">
                          <button
                            type="button"
                            className="pnl-table-detail-btn pnl-table-icon-btn"
                            aria-label="Editar cotización final"
                            data-tooltip="Editar"
                            onClick={() => onOpenEditProposal(doc)}
                          >
                            <FilePenLine size={17} aria-hidden="true" />
                          </button>

                          <button
                            type="button"
                            className="pnl-table-pdf-btn pnl-table-icon-btn"
                            aria-label="Exportar PDF con sello de agua"
                            data-tooltip="Exportar PDF"
                            disabled={isExporting}
                            aria-busy={isExporting}
                            onClick={() => void onExportPdf(doc.id)}
                          >
                            <FileDown size={17} aria-hidden="true" />
                          </button>

                          {onOpenDocuments && (
                            <button
                              type="button"
                              className={`pnl-table-docs-btn pnl-table-icon-btn${
                                docSummary.needsResubmissionCount > 0
                                  ? " is-resubmit"
                                  : docSummary.uploadedCount ===
                                      docSummary.total
                                    ? " is-complete"
                                    : ""
                              }`}
                              aria-label={
                                docSummary.needsResubmissionCount > 0
                                  ? `Documentos (${docSummary.uploadedCount}/${docSummary.total}, ${docSummary.needsResubmissionCount} por reenviar)`
                                  : `Documentos (${docSummary.uploadedCount}/${docSummary.total})`
                              }
                              data-tooltip={
                                docSummary.needsResubmissionCount > 0
                                  ? `Documentos (${docSummary.needsResubmissionCount} por reenviar)`
                                  : `Documentos (${docSummary.uploadedCount}/${docSummary.total})`
                              }
                              onClick={() => onOpenDocuments(doc.id)}
                            >
                              <FolderCheck size={17} aria-hidden="true" />
                              <span
                                className={`pnl-table-doc-badge tabular-num${
                                  docSummary.needsResubmissionCount > 0
                                    ? " is-resubmit"
                                    : docSummary.uploadedCount ===
                                        docSummary.total
                                      ? " is-complete"
                                      : ""
                                }`}
                              >
                                {docSummary.uploadedCount}/{docSummary.total}
                              </span>
                            </button>
                          )}

                          <button
                            type="button"
                            className="pnl-table-timeline-btn pnl-table-icon-btn"
                            aria-label={
                              unreadCount > 0
                                ? `Bitácora (${unreadCount} sin leer)`
                                : "Bitácora"
                            }
                            data-tooltip="Bitácora"
                            onClick={() => onOpenTimeline(doc.id)}
                          >
                            <ScrollText size={17} aria-hidden="true" />
                            {unreadCount > 0 && (
                              <span className="pnl-table-note-badge tabular-num">
                                {unreadCount}
                              </span>
                            )}
                          </button>
                        </div>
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
