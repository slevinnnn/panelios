"use client";

import type { ChangeEvent } from "react";
import { Activity, CalendarClock, MoveHorizontal } from "lucide-react";

export interface HeroFloatingSliderProps {
  readonly id: string;
  readonly min: number;
  readonly max: number;
  readonly step?: number;
  readonly value: number;
  readonly ariaLabel: string;
  readonly bubbleText: string;
  readonly tickCount?: number;
  readonly showHint?: boolean;
  readonly onChange: (nextValue: number) => void;
}

/**
 * Slider táctil inspirado en HeroUI:
 * - Riel grueso con relleno degradado Aqua Splash
 * - Puntos discretos de paso (steps)
 * - Burbuja flotante oscura (#0b1526) sincronizada con la posición de la perilla
 * - Perilla táctil con doble anillo Aqua Splash y líneas de agarre
 * Mantiene <input type="range"> nativo accesible para teclado y lectores de pantalla.
 */
export function HeroFloatingSlider({
  id,
  min,
  max,
  step = 1,
  value,
  ariaLabel,
  bubbleText,
  tickCount = 0,
  showHint = true,
  onChange,
}: HeroFloatingSliderProps) {
  const span = Math.max(1, max - min);
  const ratio = Math.min(1, Math.max(0, (value - min) / span));
  const pct = ratio * 100;
  // Evita que la burbuja flotante se recorte en los extremos (0% y 100%)
  const clampedBubblePct = Math.min(92, Math.max(8, pct));

  const ticks =
    tickCount > 1
      ? Array.from({ length: tickCount }, (_, idx) => (idx / (tickCount - 1)) * 100)
      : [];

  const handleRangeChange = (event: ChangeEvent<HTMLInputElement>) => {
    onChange(Number(event.target.value));
  };

  return (
    <div className="sw-hero-slider" data-testid={`hero-slider-${id}`}>
      <div className="sw-hero-slider-stage">
        {/* Burbuja flotante oscura pegada sobre la perilla */}
        <div
          className="sw-hero-slider-bubble tabular-num"
          style={{ left: `${clampedBubblePct}%` }}
          aria-hidden="true"
        >
          <span>{bubbleText}</span>
        </div>

        {/* Riel visual + relleno + puntos de paso + perilla táctil */}
        <div className="sw-hero-slider-rail-wrap" aria-hidden="true">
          <div className="sw-hero-slider-track">
            <div
              className="sw-hero-slider-fill"
              style={{ width: `${pct}%` }}
            />
            {ticks.length > 0 ? (
              <div className="sw-hero-slider-ticks">
                {ticks.map((tickPct, idx) => (
                  <span
                    key={idx}
                    className={`sw-hero-slider-tick${tickPct <= pct + 0.5 ? " is-passed" : ""}`}
                    style={{ left: `${tickPct}%` }}
                  />
                ))}
              </div>
            ) : null}
          </div>

          <div
            className="sw-hero-slider-thumb"
            style={{ left: `${pct}%` }}
          >
            <span className="sw-hero-slider-grip" />
          </div>
        </div>

        {/* Input nativo transparente encima para interacción táctil, ratón y teclado */}
        <input
          id={id}
          type="range"
          className="sw-hero-slider-native"
          min={min}
          max={max}
          step={step}
          value={value}
          aria-label={ariaLabel}
          onChange={handleRangeChange}
        />
      </div>

      {showHint ? (
        <div className="sw-hero-slider-hint" aria-hidden="true">
          <MoveHorizontal size={13} strokeWidth={2.2} />
          <span>Desliza para ajustar</span>
        </div>
      ) : null}
    </div>
  );
}

export interface CapacitySegmentMeterProps {
  readonly usagePct: number;
  readonly isOverloaded: boolean;
  readonly activeLoadWatts: number;
}

const CAPACITY_SEGMENTS = 20;

/**
 * Medidor de solo lectura estilo telemetría LED (20 bloques rectangulares)
 * con degradado difuminado verde → amarillo → rojo según el porcentaje de uso.
 */
export function CapacitySegmentMeter({
  usagePct,
  isOverloaded,
  activeLoadWatts,
}: CapacitySegmentMeterProps) {
  const safePct = Math.min(100, Math.max(0, Math.round(usagePct)));
  const filledCount =
    activeLoadWatts <= 0
      ? 0
      : isOverloaded
        ? CAPACITY_SEGMENTS
        : Math.max(1, Math.round((safePct / 100) * CAPACITY_SEGMENTS));

  const statusTone = isOverloaded
    ? "overloaded"
    : activeLoadWatts <= 0
      ? "idle"
      : safePct >= 85
        ? "high"
        : safePct >= 55
          ? "warn"
          : "normal";

  return (
    <div
      className={`sw-meter-box sw-meter-box--${statusTone}`}
      data-testid="capacity-segment-meter"
      data-meter-tone={statusTone}
    >
      <div className="sw-meter-meta-row">
        <span className="sw-meter-live-tag">
          <Activity size={13} strokeWidth={2.2} aria-hidden="true" />
          <span>Medidor en vivo · solo lectura</span>
        </span>
        <span className="sw-meter-pct-badge tabular-num">
          {isOverloaded ? "Sobrecarga (> 100 %)" : `${safePct} % en uso`}
        </span>
      </div>

      <div
        className="sw-meter-segments"
        role="progressbar"
        aria-label="Uso de potencia solar disponible"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={safePct}
      >
        {Array.from({ length: CAPACITY_SEGMENTS }, (_, idx) => {
          const isFilled = idx < filledCount;
          const gradPosPct = (idx / (CAPACITY_SEGMENTS - 1)) * 100;
          const zone =
            idx < Math.floor(CAPACITY_SEGMENTS * 0.45)
              ? "green"
              : idx < Math.floor(CAPACITY_SEGMENTS * 0.78)
                ? "yellow"
                : "red";

          return (
            <span
              key={idx}
              className={`sw-meter-seg ${
                isFilled ? "sw-meter-seg--filled" : "sw-meter-seg--empty"
              }${isFilled && isOverloaded ? " is-overloaded" : ""}`}
              data-seg-zone={isFilled ? zone : "empty"}
              style={
                isFilled
                  ? { backgroundPosition: `${gradPosPct}% 50%` }
                  : undefined
              }
              aria-hidden="true"
            />
          );
        })}
      </div>

      <div className="sw-meter-scale tabular-num" aria-hidden="true">
        <span>0 %</span>
        <span>50 %</span>
        <span>100 % máx.</span>
      </div>
    </div>
  );
}

export interface BackupDaysMeterProps {
  readonly timelinePct: number;
  readonly autonomyHours: number | null;
}

const BACKUP_DAY_SLOTS = [
  { day: 1, label: "Día 1", hoursLabel: "24 h", startHour: 0, endHour: 24 },
  { day: 2, label: "Día 2", hoursLabel: "48 h", startHour: 24, endHour: 48 },
  { day: 3, label: "Día 3", hoursLabel: "72 h", startHour: 48, endHour: 72 },
  { day: 4, label: "Día 4+", hoursLabel: "96 h", startHour: 72, endHour: 96 },
] as const;

/**
 * Medidor de respaldo continuo dividido en 4 celdas independientes de día (Día 1 .. Día 4+),
 * sin aspecto de slider arrastrable.
 */
export function BackupDaysMeter({
  timelinePct,
  autonomyHours,
}: BackupDaysMeterProps) {
  const safePct = Math.min(100, Math.max(0, Math.round(timelinePct)));
  const effectiveHours =
    autonomyHours !== null && Number.isFinite(autonomyHours) && autonomyHours > 0
      ? autonomyHours
      : 0;

  return (
    <div className="sw-days-meter" data-testid="backup-days-meter">
      <div className="sw-meter-meta-row">
        <span className="sw-tech-control-label">
          Horizonte de respaldo continuo (hasta 96 h)
        </span>
        <div className="sw-days-meter-right">
          <span className="sw-meter-live-tag">
            <CalendarClock size={13} strokeWidth={2.2} aria-hidden="true" />
            <span>Indicador por días</span>
          </span>
          <span className="sw-tech-control-value tabular-num">{safePct} %</span>
        </div>
      </div>

      <div
        className="sw-days-grid"
        role="progressbar"
        aria-label="Progreso en línea de tiempo de respaldo hasta 4 días"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={safePct}
      >
        {BACKUP_DAY_SLOTS.map((slot) => {
          const sliceFill = Math.min(
            100,
            Math.max(
              0,
              ((effectiveHours - slot.startHour) /
                (slot.endHour - slot.startHour)) *
                100,
            ),
          );
          const isComplete = sliceFill >= 99.5;
          const isPartial = sliceFill > 0 && !isComplete;

          return (
            <div
              key={slot.day}
              className={`sw-day-cell${isComplete ? " is-complete" : isPartial ? " is-partial" : ""}`}
            >
              <div className="sw-day-cell-head">
                <span className="sw-day-cell-title">{slot.label}</span>
                <span className="sw-day-cell-hours tabular-num">
                  ({slot.hoursLabel})
                </span>
              </div>
              <div className="sw-day-cell-bar" aria-hidden="true">
                <div
                  className="sw-day-cell-fill"
                  style={{ width: `${Math.round(sliceFill)}%` }}
                />
              </div>
              <span className="sw-day-cell-status tabular-num">
                {isComplete
                  ? "Cubierto"
                  : isPartial
                    ? `${Math.round(sliceFill)} % del día`
                    : "Sin alcance"}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
