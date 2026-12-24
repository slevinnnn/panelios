"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  TrendingUp,
  Zap,
} from "lucide-react";
import {
  computeDashboardStats,
  isFinalInstallationRecord,
  projectInitialQuoteForStats,
} from "@/lib/admin-quotes-logic";
import type { NormalizedQuote } from "@/lib/admin-types";
import {
  DEFAULT_PANEL_WATTS,
  formatPanelWattsPlus,
  type SystemType,
} from "@/lib/cotizador-logic";

export type DashboardDatasetMode = "quotes" | "installations";

export interface AdminDashboardViewProps {
  quotes: readonly NormalizedQuote[];
  periodLabel?: string | null;
  totalHistoricalCount?: number;
  panelWatts?: number;
}

const SOLUTION_COLORS: Readonly<Record<SystemType, string>> = {
  "On-Grid": "#2a7d81",
  Híbrido: "#85ced1",
  "Off-Grid": "#0c1317",
};

const DONUT_RADIUS = 64;
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS;

function formatClp(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  const abs = Math.abs(safe);
  const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return safe < 0 ? `-$${formatted}` : `$${formatted}`;
}

function formatDecimalEs(value: number, maxDecimals: number): string {
  if (!Number.isFinite(value) || value === 0) return "0";
  if (Number.isInteger(value)) return String(value);
  return value.toFixed(maxDecimals).replace(/\.?0+$/, "").replace(".", ",");
}

function formatKwp(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "0 kWp";
  return `${value.toFixed(2).replace(".", ",")} kWp`;
}

function formatPct(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "0%";
  if (Number.isInteger(value)) return `${value}%`;
  return `${value.toFixed(1).replace(".", ",")}%`;
}

export function AdminDashboardView({
  quotes,
  periodLabel = null,
  panelWatts = DEFAULT_PANEL_WATTS,
}: AdminDashboardViewProps) {
  const [datasetMode, setDatasetMode] = useState<DashboardDatasetMode>("quotes");

  const initialQuotesDataset = useMemo(
    () =>
      quotes
        .filter((item) => item.finalProposal?.origin !== "manual")
        .map(projectInitialQuoteForStats),
    [quotes],
  );

  const installationsDataset = useMemo(
    () => quotes.filter(isFinalInstallationRecord),
    [quotes],
  );

  const activeDataset =
    datasetMode === "quotes" ? initialQuotesDataset : installationsDataset;

  const stats = useMemo(
    () => computeDashboardStats(activeDataset),
    [activeDataset],
  );

  const installationBreakdown = useMemo(() => {
    let porInstalar = 0;
    let enInstalacion = 0;
    let instaladas = 0;
    for (const item of installationsDataset) {
      const stage = item.finalProposal?.stage ?? "Por instalar";
      if (stage === "Instalada") {
        instaladas += 1;
      } else if (stage === "En instalación") {
        enInstalacion += 1;
      } else {
        porInstalar += 1;
      }
    }
    const total = installationsDataset.length;
    const instaladasPct = total > 0 ? (instaladas / total) * 100 : 0;
    return { porInstalar, enInstalacion, instaladas, instaladasPct };
  }, [installationsDataset]);

  const isInstallationsMode = datasetMode === "installations";
  const nounPlural = isInstallationsMode ? "instalaciones" : "cotizaciones";
  const isEmptyPeriod = stats.totalQuotes === 0 && Boolean(periodLabel);

  const donutSegments = useMemo(() => {
    if (stats.totalQuotes <= 0) return [];
    let offset = 0;
    return stats.bySystem
      .filter((item) => item.count > 0)
      .map((item) => {
        const fraction = item.count / stats.totalQuotes;
        const length = fraction * DONUT_CIRCUMFERENCE;
        const segment = {
          label: item.label,
          count: item.count,
          percentage: item.percentage,
          color: SOLUTION_COLORS[item.label],
          dashArray: `${length} ${Math.max(0, DONUT_CIRCUMFERENCE - length)}`,
          dashOffset: -offset,
        };
        offset += length;
        return segment;
      });
  }, [stats]);

  const maxComunaCount = useMemo(
    () =>
      stats.topComunas.reduce((max, item) => Math.max(max, item.count), 0),
    [stats.topComunas],
  );

  return (
    <div
      className="pnl-dashboard-stack"
      data-admin-view="dashboard"
      data-dashboard-mode={datasetMode}
    >
      {/* Selector Cotizaciones vs Instalaciones */}
      <section
        className="pnl-dashboard-mode-bar"
        aria-label="Seleccionar base de estadísticas"
      >
        <div className="pnl-dashboard-mode-copy">
          <span className="pnl-dashboard-mode-title">
            {isInstallationsMode
              ? "Estadísticas de instalaciones aprobadas"
              : "Estadísticas de cotizaciones iniciales"}
          </span>
          <span className="pnl-dashboard-mode-sub">
            {isInstallationsMode
              ? "Basado en propuestas finales aprobadas y proyectos manuales en etapa de obra."
              : "Basado en solicitudes originales recibidas desde el cotizador web."}
          </span>
        </div>

        <div
          className="pnl-dashboard-mode-switch"
          role="tablist"
          aria-label="Cambiar vista entre cotizaciones e instalaciones"
        >
          <button
            type="button"
            role="tab"
            aria-selected={!isInstallationsMode}
            className={`pnl-dashboard-mode-btn${
              !isInstallationsMode ? " is-active" : ""
            }`}
            onClick={() => setDatasetMode("quotes")}
          >
            <FileSpreadsheet size={15} aria-hidden="true" />
            <span>Cotizaciones</span>
            <span className="pnl-dashboard-mode-count tabular-num">
              {initialQuotesDataset.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={isInstallationsMode}
            className={`pnl-dashboard-mode-btn${
              isInstallationsMode ? " is-active" : ""
            }`}
            onClick={() => setDatasetMode("installations")}
          >
            <ClipboardCheck size={15} aria-hidden="true" />
            <span>Instalaciones</span>
            <span className="pnl-dashboard-mode-count tabular-num">
              {installationsDataset.length}
            </span>
          </button>
        </div>
      </section>

      {/* 4 KPIs con alineación tabular (RF-15) */}
      <section
        className="pnl-kpi-grid"
        aria-label="Indicadores clave de rendimiento"
      >
        <article className="pnl-kpi-card">
          <div className="pnl-kpi-top">
            <h2 className="pnl-kpi-label">
              {isInstallationsMode
                ? "Instalaciones totales"
                : "Cotizaciones totales"}
            </h2>
            <span className="pnl-kpi-icon" aria-hidden="true">
              {isInstallationsMode ? (
                <ClipboardCheck size={18} />
              ) : (
                <FileSpreadsheet size={18} />
              )}
            </span>
          </div>
          <p className="pnl-kpi-value tabular-num">{stats.totalQuotes}</p>
          <p className="pnl-kpi-sub tabular-num">
            {isInstallationsMode
              ? `${installationBreakdown.porInstalar} por instalar · ${installationBreakdown.enInstalacion} en instalación`
              : `${stats.newCount} en estado Nuevo`}
          </p>
        </article>

        <article className="pnl-kpi-card">
          <div className="pnl-kpi-top">
            <h2 className="pnl-kpi-label">
              {isInstallationsMode ? "Facturación final" : "Pipeline estimado"}
            </h2>
            <span className="pnl-kpi-icon" aria-hidden="true">
              <TrendingUp size={18} />
            </span>
          </div>
          <p className="pnl-kpi-value tabular-num">
            {formatClp(stats.pipelineClp)}
          </p>
          <p className="pnl-kpi-sub tabular-num">
            Ticket promedio: {formatClp(stats.avgTicketClp)}
          </p>
        </article>

        <article className="pnl-kpi-card">
          <div className="pnl-kpi-top">
            <h2 className="pnl-kpi-label">Potencia promedio</h2>
            <span className="pnl-kpi-icon" aria-hidden="true">
              <Zap size={18} />
            </span>
          </div>
          <p className="pnl-kpi-value tabular-num">{formatKwp(stats.avgKwp)}</p>
          <p className="pnl-kpi-sub tabular-num">
            {formatDecimalEs(stats.avgPanels, 1)} paneles por instalación
          </p>
        </article>

        <article className="pnl-kpi-card">
          <div className="pnl-kpi-top">
            <h2 className="pnl-kpi-label">
              {isInstallationsMode ? "Obras instaladas" : "Visitas / Cerrados"}
            </h2>
            <span className="pnl-kpi-icon" aria-hidden="true">
              <CheckCircle2 size={18} />
            </span>
          </div>
          <p className="pnl-kpi-value tabular-num">
            {isInstallationsMode
              ? formatPct(installationBreakdown.instaladasPct)
              : formatPct(stats.visitsOrClosedPct)}
          </p>
          <p className="pnl-kpi-sub tabular-num">
            {isInstallationsMode
              ? `${installationBreakdown.instaladas} de ${stats.totalQuotes} instalaciones`
              : `${stats.visitsOrClosedCount} de ${stats.totalQuotes} cotizaciones`}
          </p>
        </article>
      </section>

      {/* 4 bloques analíticos en paleta Platino & Aqua Volt (RF-16) */}
      <section
        className="pnl-charts-grid"
        aria-label={`Gráficos y distribución de ${nounPlural}`}
      >
        {/* Bloque 1: Dona SVG Distribución por solución */}
        <article className="pnl-chart-card">
          <div className="pnl-chart-head">
            <h2 className="pnl-chart-title">Distribución por solución</h2>
            <p className="pnl-chart-desc">
              {isInstallationsMode
                ? "Reparto de instalaciones aprobadas entre sistemas On-Grid, Híbrido y Off-Grid."
                : "Reparto de solicitudes reales entre sistemas On-Grid, Híbrido y Off-Grid."}
            </p>
          </div>

          {stats.totalQuotes === 0 ? (
            <div className="pnl-chart-empty">
              {isEmptyPeriod
                ? `Sin ${nounPlural} registradas en ${periodLabel}.`
                : `Aún no hay ${nounPlural} registradas para mostrar la distribución por solución.`}
            </div>
          ) : (
            <div className="pnl-donut-layout">
              <div className="pnl-donut-wrap">
                <svg
                  className="pnl-donut-svg"
                  viewBox="0 0 180 180"
                  role="img"
                  aria-label={`Distribución por solución sobre ${stats.totalQuotes} ${nounPlural}`}
                  data-chart="solution-donut"
                >
                  <circle
                    cx="90"
                    cy="90"
                    r={DONUT_RADIUS}
                    fill="none"
                    stroke="#edf1f4"
                    strokeWidth="22"
                  />
                  {donutSegments.map((seg) => (
                    <circle
                      key={seg.label}
                      data-solution={seg.label}
                      cx="90"
                      cy="90"
                      r={DONUT_RADIUS}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth="22"
                      strokeDasharray={seg.dashArray}
                      strokeDashoffset={seg.dashOffset}
                      transform="rotate(-90 90 90)"
                    />
                  ))}
                </svg>
                <div className="pnl-donut-center">
                  <span className="pnl-donut-total tabular-num">
                    {stats.totalQuotes}
                  </span>
                  <span className="pnl-donut-caption">Total</span>
                </div>
              </div>

              <ul className="pnl-donut-legend">
                {stats.bySystem.map((item) => (
                  <li key={item.label} className="pnl-donut-legend-item">
                    <span className="pnl-donut-legend-left">
                      <span
                        className="pnl-donut-dot"
                        style={{ backgroundColor: SOLUTION_COLORS[item.label] }}
                        aria-hidden="true"
                      />
                      <span>{item.label}</span>
                    </span>
                    <span className="pnl-donut-legend-val tabular-num">
                      {item.count} ({formatPct(item.percentage)})
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </article>

        {/* Bloque 2: Porcentaje por tipo de techo */}
        <article className="pnl-chart-card" data-chart="roof-bars">
          <div className="pnl-chart-head">
            <h2 className="pnl-chart-title">Porcentaje por tipo de techo</h2>
            <p className="pnl-chart-desc">
              Cobertura de los 6 tipos residenciales oficiales y registros
              heredados.
            </p>
          </div>

          {stats.totalQuotes === 0 ? (
            <div className="pnl-chart-empty">
              {isEmptyPeriod
                ? `Sin ${nounPlural} registradas en ${periodLabel}.`
                : `Sin ${nounPlural} registradas para calcular el reparto por tipo de techo.`}
            </div>
          ) : (
            <div className="pnl-bars-list">
              {stats.byRoof.map((item) => (
                <div key={item.label} className="pnl-bar-row">
                  <div className="pnl-bar-meta">
                    <span className="pnl-bar-label">{item.label}</span>
                    <span className="pnl-bar-value tabular-num">
                      {item.count} · {formatPct(item.percentage)}
                    </span>
                  </div>
                  <div className="pnl-bar-track" aria-hidden="true">
                    <div
                      className="pnl-bar-fill is-roof"
                      style={{
                        width: `${Math.min(100, Math.max(0, item.percentage))}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>

        {/* Bloque 3: Top comunas con mayor demanda */}
        <article className="pnl-chart-card" data-chart="top-comunas">
          <div className="pnl-chart-head">
            <h2 className="pnl-chart-title">Top comunas con mayor demanda</h2>
            <p className="pnl-chart-desc">
              Hasta las 6 comunas con más {nounPlural} reales ordenadas por
              volumen.
            </p>
          </div>

          {stats.topComunas.length === 0 ? (
            <div className="pnl-chart-empty">
              {isEmptyPeriod
                ? `Sin ${nounPlural} registradas en ${periodLabel}.`
                : `Aún no hay comunas con ${nounPlural} registradas.`}
            </div>
          ) : (
            <div className="pnl-bars-list">
              {stats.topComunas.map((item) => {
                const relativeWidth =
                  maxComunaCount > 0 ? (item.count / maxComunaCount) * 100 : 0;
                return (
                  <div key={item.name} className="pnl-bar-row">
                    <div className="pnl-bar-meta">
                      <span className="pnl-bar-label">{item.name}</span>
                      <span className="pnl-bar-value tabular-num">
                        {item.count} · {formatPct(item.percentage)}
                      </span>
                    </div>
                    <div className="pnl-bar-track" aria-hidden="true">
                      <div
                        className="pnl-bar-fill is-comuna"
                        style={{
                          width: `${Math.min(100, Math.max(0, relativeWidth))}%`,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </article>

        {/* Bloque 4: Estética y distribuidoras eléctricas */}
        <article className="pnl-chart-card" data-chart="aesthetics-utilities">
          <div className="pnl-chart-head">
            <h2 className="pnl-chart-title">
              Estética y distribuidoras eléctricas
            </h2>
            <p className="pnl-chart-desc">
              Preferencia efectiva de panel y distribución por empresa
              eléctrica.
            </p>
          </div>

          <div className="pnl-split-subsection">
            <h3 className="pnl-subsection-title">
              Preferencia estética de panel
            </h3>

            {stats.aestheticsBreakdown.classifiedTotal === 0 ? (
              <div className="pnl-chart-empty">
                {isEmptyPeriod
                  ? `Sin ${nounPlural} registradas en ${periodLabel}.`
                  : "Sin registros clasificados por tipo de panel o prioridad estética."}
              </div>
            ) : (
              <div className="pnl-bars-list">
                <div className="pnl-bar-row">
                  <div className="pnl-bar-meta">
                    <span className="pnl-bar-label">
                      Alta prioridad estética (6–10)
                    </span>
                    <span className="pnl-bar-value tabular-num">
                      {stats.aestheticsBreakdown.fullBlackCount} ·{" "}
                      {formatPct(stats.aestheticsBreakdown.fullBlackPct)}
                    </span>
                  </div>
                  <div className="pnl-bar-track" aria-hidden="true">
                    <div
                      className="pnl-bar-fill is-aesthetic-primary"
                      style={{
                        width: `${Math.min(100, Math.max(0, stats.aestheticsBreakdown.fullBlackPct))}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="pnl-bar-row">
                  <div className="pnl-bar-meta">
                    <span className="pnl-bar-label">
                      Prioridad rendimiento (1–5 ·{" "}
                      {formatPanelWattsPlus(panelWatts)})
                    </span>
                    <span className="pnl-bar-value tabular-num">
                      {stats.aestheticsBreakdown.standardCount} ·{" "}
                      {formatPct(stats.aestheticsBreakdown.standardPct)}
                    </span>
                  </div>
                  <div className="pnl-bar-track" aria-hidden="true">
                    <div
                      className="pnl-bar-fill is-aesthetic-aqua"
                      style={{
                        width: `${Math.min(100, Math.max(0, stats.aestheticsBreakdown.standardPct))}%`,
                      }}
                    />
                  </div>
                </div>

                {stats.aestheticsBreakdown.omittedCount > 0 && (
                  <p className="pnl-subsection-note tabular-num">
                    {stats.aestheticsBreakdown.omittedCount}{" "}
                    {stats.aestheticsBreakdown.omittedCount === 1
                      ? "registro histórico sin dato de panel ni estética omitido de este reparto."
                      : "registros históricos sin dato de panel ni estética omitidos de este reparto."}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="pnl-split-divider" aria-hidden="true" />

          <div className="pnl-split-subsection">
            <h3 className="pnl-subsection-title">Distribuidoras eléctricas</h3>

            {stats.totalQuotes === 0 ? (
              <div className="pnl-chart-empty">
                {isEmptyPeriod
                  ? `Sin ${nounPlural} registradas en ${periodLabel}.`
                  : "Sin distribuidoras eléctricas registradas todavía."}
              </div>
            ) : (
              <div className="pnl-bars-list">
                {stats.byUtility.map((item) => (
                  <div key={item.label} className="pnl-bar-row">
                    <div className="pnl-bar-meta">
                      <span className="pnl-bar-label">{item.label}</span>
                      <span className="pnl-bar-value tabular-num">
                        {item.count} · {formatPct(item.percentage)}
                      </span>
                    </div>
                    <div className="pnl-bar-track" aria-hidden="true">
                      <div
                        className="pnl-bar-fill is-utility"
                        style={{
                          width: `${Math.min(100, Math.max(0, item.percentage))}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </article>
      </section>
    </div>
  );
}
