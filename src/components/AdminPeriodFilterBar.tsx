"use client";

import React, { type ChangeEvent } from "react";
import { Calendar, RotateCcw } from "lucide-react";
import {
  SPANISH_MONTH_OPTIONS,
  formatPeriodLabel,
  isPeriodFilterActive,
} from "@/lib/admin-quotes-logic";
import type { PeriodFilter } from "@/lib/admin-types";

export interface AdminPeriodFilterBarProps {
  period: PeriodFilter;
  availableYears: readonly number[];
  onYearChange: (year: number | "all") => void;
  onMonthChange: (month: number | "all") => void;
  onReset: () => void;
}

export function AdminPeriodFilterBar({
  period,
  availableYears,
  onYearChange,
  onMonthChange,
  onReset,
}: AdminPeriodFilterBarProps) {
  const isActive = isPeriodFilterActive(period);
  const periodLabel = formatPeriodLabel(period);

  const handleYearChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const raw = event.target.value;
    if (raw === "all") {
      onYearChange("all");
      return;
    }
    const parsed = Number(raw);
    if (Number.isInteger(parsed)) {
      onYearChange(parsed);
    }
  };

  const handleMonthChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const raw = event.target.value;
    if (raw === "all") {
      onMonthChange("all");
      return;
    }
    const parsed = Number(raw);
    if (Number.isInteger(parsed)) {
      onMonthChange(parsed);
    }
  };

  return (
    <section className="pnl-period-bar" aria-label="Filtro por período">
      <div className="pnl-period-bar-info">
        <span className="pnl-period-bar-icon" aria-hidden="true">
          <Calendar size={17} />
        </span>
        <div className="pnl-period-bar-meta">
          <span className="pnl-period-bar-eyebrow">Período activo</span>
          <span
            className={`pnl-period-bar-badge tabular-num${isActive ? " is-active" : ""}`}
          >
            {periodLabel}
          </span>
        </div>
      </div>

      <div className="pnl-period-bar-controls">
        <div className="pnl-period-bar-field">
          <label htmlFor="pnl-period-year" className="pnl-period-bar-label">
            Año
          </label>
          <select
            id="pnl-period-year"
            className="pnl-period-bar-select tabular-num"
            value={period.year === "all" ? "all" : String(period.year)}
            onChange={handleYearChange}
          >
            <option value="all">Todos los años</option>
            {availableYears.map((year) => (
              <option key={year} value={String(year)}>
                {year}
              </option>
            ))}
          </select>
        </div>

        <div className="pnl-period-bar-field">
          <label htmlFor="pnl-period-month" className="pnl-period-bar-label">
            Mes
          </label>
          <select
            id="pnl-period-month"
            className="pnl-period-bar-select"
            value={period.month === "all" ? "all" : String(period.month)}
            onChange={handleMonthChange}
          >
            <option value="all">Todos los meses</option>
            {SPANISH_MONTH_OPTIONS.map((month) => (
              <option key={month.value} value={String(month.value)}>
                {month.label}
              </option>
            ))}
          </select>
        </div>

        {isActive && (
          <button
            type="button"
            className="pnl-admin-secondary-btn pnl-period-bar-reset"
            onClick={onReset}
          >
            <RotateCcw size={15} aria-hidden="true" />
            Ver todo el histórico
          </button>
        )}
      </div>
    </section>
  );
}
