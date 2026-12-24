"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent as ReactFocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { ArrowRight, CloudRain, Minus, Plus, Sun } from "lucide-react";
import { usePanelWatts } from "@/components/PanelWattsContext";
import { RevealText } from "@/components/RevealText";
import { ScrollReveal } from "@/components/ScrollReveal";
import { TecnologiasCanvas25D } from "@/components/TecnologiasCanvas25D";
import { formatPanelWattsPlus } from "@/lib/cotizador-logic";
import {
  CapacitySegmentMeter,
  HeroFloatingSlider,
} from "@/components/TecnologiasControls";
import { WinterRainOverlay } from "@/components/WinterRainOverlay";
import {
  TECNOLOGIAS_ACCORDION_CONFIG,
  computeAccordionSlots,
  getAccordionSlotCssVars,
  resolveAccordionExpandedIndex,
  type AccordionFocusState,
} from "@/lib/gpu-accordion-logic";
import { SECTION_CASCADE_DELAYS_MS } from "@/lib/reveal-logic";
import {
  REDUCED_MOTION_MEDIA_QUERY,
  matchesReducedMotionPreference,
} from "@/lib/reveal-runtime";
import {
  ANCHOR_HOTSPOTS,
  ANCHOR_STRESS_PRESETS,
  BATTERY_APPLIANCES,
  BATTERY_DEFAULT_APPLIANCE_IDS,
  BATTERY_HOUSE_MODES,
  INVERTER_MOMENTS,
  PANEL_APPLIANCES,
  PANEL_DEFAULT_APPLIANCE_IDS,
  TECH_CATALOG,
  TECH_TAB_KEYS,
  type AnchorHotspotId,
  type InverterMoment,
  type SeasonKey,
  type TechTabKey,
} from "@/lib/tecnologias-data";
import {
  ANCHOR_DEFAULT_HOTSPOT,
  ANCHOR_DEFAULT_STRESS,
  ANCHOR_MAX_STRESS,
  ANCHOR_MIN_STRESS,
  APPLIANCE_MAX_QTY,
  BATTERY_DEFAULT_MODULES,
  BATTERY_MAX_MODULES,
  BATTERY_MIN_MODULES,
  INVERTER_DEFAULT_MOMENT,
  PANEL_DEFAULT_COUNT,
  PANEL_MAX_COUNT,
  PANEL_MIN_COUNT,
  RESERVE_DEFAULT_PCT,
  RESERVE_MAX_PCT,
  RESERVE_MIN_PCT,
  clampBatteryModules,
  clampPanelCount,
  clampReservePct,
  clampStructuralStress,
  computeBatterySimulation,
  computeInverterSimulation,
  computePanelsSimulation,
  computeSeismicSimulation,
  computeSolarCurvePoints,
  createApplianceQuantitiesFromIds,
  setApplianceQuantity,
  type ApplianceQuantities,
  type SolarCurvePoint,
} from "@/lib/tecnologias-logic";
import "./tecnologias.css";

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

const TECNOLOGIAS_REST_SLOTS = computeAccordionSlots(
  TECNOLOGIAS_ACCORDION_CONFIG,
  null,
);

const INITIAL_TECH_FOCUS_STATE: AccordionFocusState = {
  hoveredIndex: null,
  keyboardFocusedIndex: null,
  lastSource: null,
};

function formatIntCL(value: number): string {
  const rounded = Math.round(value);
  const sign = rounded < 0 ? "-" : "";
  const digits = String(Math.abs(rounded));
  return sign + digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

function formatDecimalCL(value: number, maxDecimals = 2): string {
  const factor = Math.pow(10, maxDecimals);
  const rounded = Math.round(value * factor) / factor;
  const [intPart, decPart] = String(rounded).split(".");
  const formattedInt = formatIntCL(Number(intPart));
  if (!decPart) {
    return formattedInt;
  }
  return `${formattedInt},${decPart}`;
}

function ApplianceGlyph({ iconId }: { readonly iconId: string }) {
  switch (iconId) {
    case "smartphone":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <rect x="7" y="2.5" width="10" height="19" rx="2.2" />
          <line x1="11" y1="18" x2="13" y2="18" />
        </svg>
      );
    case "wifi":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M4.5 9.5a11 11 0 0 1 15 0" />
          <path d="M8 13a6.5 6.5 0 0 1 8 0" />
          <circle cx="12" cy="17.5" r="1.2" fill="currentColor" stroke="none" />
        </svg>
      );
    case "laptop":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <rect x="4" y="5" width="16" height="11" rx="1.8" />
          <line x1="2" y1="19" x2="22" y2="19" />
        </svg>
      );
    case "fridge":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <rect x="6" y="3" width="12" height="18" rx="2" />
          <line x1="6" y1="10" x2="18" y2="10" />
          <line x1="9" y1="6.5" x2="9" y2="8" />
          <line x1="9" y1="13" x2="9" y2="16" />
        </svg>
      );
    case "tv":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <rect x="3" y="5" width="18" height="12" rx="2" />
          <line x1="8" y1="20" x2="16" y2="20" />
          <line x1="12" y1="17" x2="12" y2="20" />
        </svg>
      );
    case "microwave":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <rect x="3" y="6" width="18" height="12" rx="2" />
          <rect x="6" y="9" width="8.5" height="6" rx="1" />
          <circle cx="17.5" cy="10.5" r="0.9" fill="currentColor" stroke="none" />
          <circle cx="17.5" cy="13.5" r="0.9" fill="currentColor" stroke="none" />
        </svg>
      );
    case "washer":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <rect x="4.5" y="3" width="15" height="18" rx="2" />
          <line x1="4.5" y1="7.5" x2="19.5" y2="7.5" />
          <circle cx="12" cy="14" r="4" />
        </svg>
      );
    case "ac":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <rect x="3" y="5" width="18" height="7" rx="1.8" />
          <path d="M7 15.5c0 1.4-1 2.2-1 3.5" />
          <path d="M12 15.5c0 1.4-1 2.2-1 3.5" />
          <path d="M17 15.5c0 1.4-1 2.2-1 3.5" />
        </svg>
      );
    case "lamp":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M9 17h6" />
          <path d="M10 20h4" />
          <path d="M8.5 14a5.5 5.5 0 1 1 7 0c-.8.7-1.2 1.6-1.3 3H9.8c-.1-1.4-.5-2.3-1.3-3Z" />
        </svg>
      );
    case "monitor":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <rect x="3" y="4" width="18" height="12" rx="1.8" />
          <line x1="9" y1="20" x2="15" y2="20" />
          <line x1="12" y1="16" x2="12" y2="20" />
        </svg>
      );
    case "hairdryer":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M4 9a4 4 0 0 1 4-4h5l4 2v6l-4 2H8a4 4 0 0 1-4-4V9Z" />
          <path d="M9 15l-1 6h3l1-6" />
          <path d="M19 8.5c1 .5 1.5 1 1.5 1.5s-.5 1-1.5 1.5" />
          <path d="M19 12.5c1 .5 1.5 1 1.5 1.5" />
        </svg>
      );
    case "dryer":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <rect x="4" y="3" width="16" height="18" rx="2" />
          <line x1="4" y1="7.5" x2="20" y2="7.5" />
          <circle cx="12" cy="14" r="4.2" />
          <path d="M10.4 15.2c.6-1 1.2-1.8 1.6-2.8.6.9 1.2 1.7 1.6 2.8" />
        </svg>
      );
    case "ev-charger":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <rect x="4" y="4" width="11" height="16" rx="2" />
          <path d="M15 9h2a2 2 0 0 1 2 2v5a2 2 0 0 0 2 2" />
          <path d="M10.5 8.5 8 12.5h2.5L9.5 16l3-4.2H10l.5-3.3Z" />
        </svg>
      );
    case "drill":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M4 7h9a3 3 0 0 1 3 3v1a2 2 0 0 1-2 2H9l-1 6H5l1-6H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Z" />
          <line x1="16" y1="9.5" x2="21.5" y2="9.5" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <circle cx="12" cy="12" r="7" />
        </svg>
      );
  }
}

interface ApplianceQtyCardProps {
  readonly id: string;
  readonly label: string;
  readonly watts: number;
  readonly iconId: string;
  readonly qty: number;
  readonly onChangeQty: (nextQty: number) => void;
}

function ApplianceQtyCard({
  id,
  label,
  watts,
  iconId,
  qty,
  onChangeQty,
}: ApplianceQtyCardProps) {
  const isOn = qty > 0;
  const totalWatts = isOn ? watts * qty : watts;

  return (
    <div
      className={`sw-tech-appliance-card${isOn ? " is-active" : ""}`}
      data-appliance-id={id}
      data-appliance-qty={String(qty)}
    >
      <button
        type="button"
        className="sw-tech-appliance-main"
        aria-pressed={isOn}
        onClick={() => onChangeQty(isOn ? 0 : 1)}
      >
        <div className="sw-tech-appliance-top-row">
          <span className="sw-tech-appliance-icon">
            <ApplianceGlyph iconId={iconId} />
          </span>
          {isOn ? (
            <span
              className="sw-tech-appliance-qty-pill tabular-num"
              data-testid={`appliance-qty-${id}`}
            >
              ×{qty}
            </span>
          ) : null}
        </div>
        <span className="sw-tech-appliance-name">{label}</span>{" "}
        <span className="sw-tech-appliance-watts tabular-num">
          {formatIntCL(totalWatts)} W
        </span>
      </button>

      {isOn ? (
        <div
          className="sw-tech-appliance-stepper"
          role="group"
          aria-label={`Cantidad de ${label}`}
        >
          <button
            type="button"
            className="sw-tech-qty-btn"
            aria-label={`Reducir cantidad de ${label}`}
            onClick={() => onChangeQty(qty - 1)}
          >
            <Minus size={13} strokeWidth={2.4} aria-hidden="true" />
          </button>
          <span className="sw-tech-qty-readout tabular-num">
            {qty} / {APPLIANCE_MAX_QTY}
          </span>
          <button
            type="button"
            className="sw-tech-qty-btn"
            aria-label={`Aumentar cantidad de ${label}`}
            disabled={qty >= APPLIANCE_MAX_QTY}
            onClick={() => onChangeQty(qty + 1)}
          >
            <Plus size={13} strokeWidth={2.4} aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </div>
  );
}

interface SolarCurveChartProps {
  readonly points: readonly SolarCurvePoint[];
  readonly season: SeasonKey;
  readonly panelCount: number;
  readonly panelWatts: number;
}

function SolarCurveChart({
  points,
  season,
  panelCount,
  panelWatts,
}: SolarCurveChartProps) {
  const width = 360;
  const height = 122;
  const padLeft = 40;
  const padRight = 14;
  const padTop = 10;
  const padBottom = 22;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const peakSummer = Math.max(
    panelWatts,
    ...points.map((point) => point.summerWatts),
  );
  const peakWinter = Math.max(
    1,
    ...points.map((point) => point.winterWatts),
  );

  const toX = (index: number) =>
    padLeft + (index / Math.max(1, points.length - 1)) * plotW;
  const toY = (watts: number) =>
    padTop + plotH - (watts / peakSummer) * plotH;

  const summerLine = points
    .map(
      (pt, idx) =>
        `${idx === 0 ? "M" : "L"}${toX(idx).toFixed(1)},${toY(pt.summerWatts).toFixed(1)}`,
    )
    .join(" ");

  const winterLine = points
    .map(
      (pt, idx) =>
        `${idx === 0 ? "M" : "L"}${toX(idx).toFixed(1)},${toY(pt.winterWatts).toFixed(1)}`,
    )
    .join(" ");

  const baselineY = (padTop + plotH).toFixed(1);
  const activeLine = season === "verano" ? summerLine : winterLine;
  const activeArea = `${activeLine} L${toX(points.length - 1).toFixed(1)},${baselineY} L${toX(0).toFixed(1)},${baselineY} Z`;

  const xLabels = [0, 3, 6, 9, 12];

  return (
    <div className="sw-tech-curve-inline">
      <h3 className="sw-tech-curve-inline-title">Curva solar</h3>

      <svg
        data-testid="solar-curve-svg"
        className="sw-tech-curve-svg"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Curva solar horaria de 07:00 a 19:00 para ${panelCount} paneles: pico de ${formatIntCL(peakSummer)} W en Verano y ${formatIntCL(peakWinter)} W en Invierno`}
      >
        <defs>
          <linearGradient
            id="sw-solar-grad-summer"
            x1="0"
            y1="0"
            x2="0"
            y2="1"
          >
            <stop offset="0%" stopColor="#eab308" stopOpacity="0.42" />
            <stop offset="45%" stopColor="#fde047" stopOpacity="0.16" />
            <stop offset="80%" stopColor="#fef08a" stopOpacity="0.04" />
            <stop offset="100%" stopColor="#fef9c3" stopOpacity="0" />
          </linearGradient>
          <linearGradient
            id="sw-solar-grad-winter"
            x1="0"
            y1="0"
            x2="0"
            y2="1"
          >
            <stop offset="0%" stopColor="#facc15" stopOpacity="0.34" />
            <stop offset="48%" stopColor="#fde047" stopOpacity="0.12" />
            <stop offset="82%" stopColor="#fef08a" stopOpacity="0.03" />
            <stop offset="100%" stopColor="#fef9c3" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Líneas guía horizontales */}
        {[0, 0.5, 1].map((ratio) => {
          const y = padTop + plotH * (1 - ratio);
          const wattsLabel = Math.round(peakSummer * ratio);
          return (
            <g key={ratio}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                className="sw-tech-curve-grid"
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                className="sw-tech-curve-axis-label"
              >
                {formatIntCL(wattsLabel)}
              </text>
            </g>
          );
        })}

        {/* Área destacada de la estación activa con degradado vertical solar */}
        <path
          d={activeArea}
          fill={
            season === "verano"
              ? "url(#sw-solar-grad-summer)"
              : "url(#sw-solar-grad-winter)"
          }
          className={
            season === "verano"
              ? "sw-tech-curve-area--summer"
              : "sw-tech-curve-area--winter"
          }
        />

        {/* Trazado Verano */}
        <path
          d={summerLine}
          fill="none"
          className={`sw-tech-curve-line--summer${season === "verano" ? " is-active" : ""}`}
        />

        {/* Trazado Invierno */}
        <path
          d={winterLine}
          fill="none"
          className={`sw-tech-curve-line--winter${season === "invierno" ? " is-active" : ""}`}
        />

        {/* Etiquetas horarias */}
        {xLabels.map((idx) => {
          const pt = points[idx];
          if (!pt) return null;
          return (
            <text
              key={pt.label}
              x={toX(idx)}
              y={height - 8}
              textAnchor="middle"
              className="sw-tech-curve-axis-label"
            >
              {pt.label}
            </text>
          );
        })}
      </svg>
    </div>
  );
}

export function TecnologiasLab() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const tabRefs = useRef<Partial<Record<TechTabKey, HTMLButtonElement | null>>>(
    {},
  );
  const drawerTriggerRef = useRef<HTMLButtonElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeDrawerBtnRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const lastInputWasKeyboardRef = useRef(false);

  // Estado del acordeón 100 % GPU (Spec 016)
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [accordionFocusState, setAccordionFocusState] =
    useState<AccordionFocusState>(INITIAL_TECH_FOCUS_STATE);

  // Estado persistente de las 4 pestañas durante toda la visita (RF-8, CL-7)
  const [activeTab, setActiveTab] = useState<TechTabKey>("paneles");

  // Pestaña 01 — Paneles 585W+ (cantidades 0..5 por electrodoméstico)
  const [panelsCount, setPanelsCount] = useState<number>(PANEL_DEFAULT_COUNT);
  const [panelsSeason, setPanelsSeason] = useState<SeasonKey>("verano");
  const [panelsAppliances, setPanelsAppliances] = useState<ApplianceQuantities>(
    () => createApplianceQuantitiesFromIds(PANEL_DEFAULT_APPLIANCE_IDS),
  );

  // Pestaña 02 — Inversor Huawei SUN2000 Híbrido L1
  const [inverterMoment, setInverterMoment] = useState<InverterMoment>(
    INVERTER_DEFAULT_MOMENT,
  );
  const [inverterReservePct, setInverterReservePct] =
    useState<number>(RESERVE_DEFAULT_PCT);
  const [inverterBlackout, setInverterBlackout] = useState<boolean>(false);

  // Pestaña 03 — Batería Huawei LUNA2000-5-E0 (cantidades 0..5 por artefacto)
  const [batteryModules, setBatteryModules] = useState<number>(
    BATTERY_DEFAULT_MODULES,
  );
  const [batteryAppliances, setBatteryAppliances] =
    useState<ApplianceQuantities>(() =>
      createApplianceQuantitiesFromIds(BATTERY_DEFAULT_APPLIANCE_IDS),
    );

  // Pestaña 04 — Anclaje Antisísmico Panelios 9.0+
  const [anchorStressPct, setAnchorStressPct] = useState<number>(
    ANCHOR_DEFAULT_STRESS,
  );
  const [anchorHotspotId, setAnchorHotspotId] = useState<AnchorHotspotId>(
    ANCHOR_DEFAULT_HOTSPOT,
  );

  // Cajón lateral de especificaciones técnicas y fallbacks de imágenes
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [failedImages, setFailedImages] = useState<
    Partial<Record<string, boolean>>
  >({});

  const markImageFailed = useCallback((key: string) => {
    setFailedImages((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  }, []);

  const panelWatts = usePanelWatts();
  const panelWattsLabel = formatPanelWattsPlus(panelWatts);

  // Resultados deterministas memorizados
  const panelsSim = useMemo(
    () =>
      computePanelsSimulation(
        panelsCount,
        panelsSeason,
        panelsAppliances,
        panelWatts,
      ),
    [panelsCount, panelsSeason, panelsAppliances, panelWatts],
  );

  const solarCurvePoints = useMemo(
    () => computeSolarCurvePoints(panelsCount, panelWatts),
    [panelsCount, panelWatts],
  );

  const inverterSim = useMemo(
    () =>
      computeInverterSimulation(
        inverterMoment,
        inverterReservePct,
        inverterBlackout,
        panelWatts,
      ),
    [inverterMoment, inverterReservePct, inverterBlackout, panelWatts],
  );

  const batterySim = useMemo(
    () => computeBatterySimulation(batteryModules, batteryAppliances),
    [batteryModules, batteryAppliances],
  );

  const anchorSim = useMemo(
    () => computeSeismicSimulation(anchorStressPct, anchorHotspotId),
    [anchorStressPct, anchorHotspotId],
  );

  const activeProduct = useMemo(() => {
    const base = TECH_CATALOG[activeTab];
    if (activeTab !== "paneles") return base;
    return {
      ...base,
      modelName: `Paneles Monocristalinos ${panelWattsLabel}`,
      bentoMetrics: [
        { ...base.bentoMetrics[0], value: panelWattsLabel },
        base.bentoMetrics[1],
        base.bentoMetrics[2],
        base.bentoMetrics[3],
      ] as typeof base.bentoMetrics,
      specSheet: base.specSheet.map((row) => {
        if (row.label === "Modelo") {
          return { ...row, value: `Paneles Monocristalinos ${panelWattsLabel}` };
        }
        if (row.label === "Potencia máxima nominal (Pmax)") {
          return { ...row, value: `${panelWattsLabel} (condiciones STC)` };
        }
        return row;
      }),
    };
  }, [activeTab, panelWattsLabel]);

  const activeTabIndex = TECH_TAB_KEYS.indexOf(activeTab);
  const pointerOrKeyboardExpanded = resolveAccordionExpandedIndex(
    accordionFocusState,
    TECNOLOGIAS_ACCORDION_CONFIG.count,
  );
  // Mantiene expandida la tecnología seleccionada cuando el mouse sale del acordeón
  const expandedIndex =
    pointerOrKeyboardExpanded !== null
      ? pointerOrKeyboardExpanded
      : activeTabIndex >= 0
        ? activeTabIndex
        : 0;
  const accordionSlots = prefersReducedMotion
    ? TECNOLOGIAS_REST_SLOTS
    : computeAccordionSlots(TECNOLOGIAS_ACCORDION_CONFIG, expandedIndex);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    setPrefersReducedMotion(matchesReducedMotionPreference());
    const reducedMotionMql =
      typeof window.matchMedia === "function"
        ? window.matchMedia(REDUCED_MOTION_MEDIA_QUERY)
        : null;
    const handleReducedMotionChange = (event: MediaQueryListEvent) => {
      setPrefersReducedMotion(Boolean(event.matches));
    };
    if (reducedMotionMql) {
      if (typeof reducedMotionMql.addEventListener === "function") {
        reducedMotionMql.addEventListener("change", handleReducedMotionChange);
      } else if (typeof reducedMotionMql.addListener === "function") {
        reducedMotionMql.addListener(handleReducedMotionChange);
      }
    }

    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === "Tab" ||
        event.key === "ArrowLeft" ||
        event.key === "ArrowRight" ||
        event.key === "ArrowUp" ||
        event.key === "ArrowDown" ||
        event.key === "Home" ||
        event.key === "End"
      ) {
        lastInputWasKeyboardRef.current = true;
      }
    };

    const handleGlobalPointerDown = () => {
      lastInputWasKeyboardRef.current = false;
    };

    window.addEventListener("keydown", handleGlobalKeyDown, true);
    window.addEventListener("pointerdown", handleGlobalPointerDown, true);
    window.addEventListener("mousedown", handleGlobalPointerDown, true);

    return () => {
      window.removeEventListener("keydown", handleGlobalKeyDown, true);
      window.removeEventListener("pointerdown", handleGlobalPointerDown, true);
      window.removeEventListener("mousedown", handleGlobalPointerDown, true);
      if (reducedMotionMql) {
        if (typeof reducedMotionMql.removeEventListener === "function") {
          reducedMotionMql.removeEventListener(
            "change",
            handleReducedMotionChange,
          );
        } else if (typeof reducedMotionMql.removeListener === "function") {
          reducedMotionMql.removeListener(handleReducedMotionChange);
        }
      }
    };
  }, []);

  const isElementFocusVisible = (element: HTMLElement): boolean => {
    if (lastInputWasKeyboardRef.current) {
      return true;
    }
    try {
      return element.matches(":focus-visible");
    } catch {
      return false;
    }
  };

  const handleTabPointerEnter = (
    event: ReactPointerEvent<HTMLButtonElement>,
    index: number,
  ) => {
    if (event.pointerType === "touch") {
      return;
    }
    setAccordionFocusState((prev) => {
      if (prev.hoveredIndex === index && prev.lastSource === "pointer") {
        return prev;
      }
      return {
        ...prev,
        hoveredIndex: index,
        lastSource: "pointer",
      };
    });
  };

  const handleTablistPointerLeave = (
    event: ReactPointerEvent<HTMLDivElement>,
  ) => {
    if (event.pointerType === "touch") {
      return;
    }
    if (
      event.relatedTarget instanceof Node &&
      event.currentTarget.contains(event.relatedTarget)
    ) {
      return;
    }
    setAccordionFocusState((prev) => {
      if (prev.hoveredIndex === null) {
        return prev;
      }
      return {
        ...prev,
        hoveredIndex: null,
        lastSource: prev.keyboardFocusedIndex !== null ? "keyboard" : null,
      };
    });
  };

  const handleTabFocus = (
    event: ReactFocusEvent<HTMLButtonElement>,
    index: number,
  ) => {
    if (isElementFocusVisible(event.currentTarget)) {
      setAccordionFocusState((prev) => {
        if (
          prev.keyboardFocusedIndex === index &&
          prev.lastSource === "keyboard"
        ) {
          return prev;
        }
        return {
          ...prev,
          keyboardFocusedIndex: index,
          lastSource: "keyboard",
        };
      });
      return;
    }

    setAccordionFocusState((prev) => {
      if (prev.keyboardFocusedIndex === null) {
        return prev;
      }
      return {
        ...prev,
        keyboardFocusedIndex: null,
        lastSource: prev.hoveredIndex !== null ? "pointer" : null,
      };
    });
  };

  const handleTabBlur = (index: number) => {
    setAccordionFocusState((prev) => {
      if (prev.keyboardFocusedIndex !== index) {
        return prev;
      }
      return {
        ...prev,
        keyboardFocusedIndex: null,
        lastSource: prev.hoveredIndex !== null ? "pointer" : null,
      };
    });
  };

  // Navegación por teclado en pestañas (ArrowLeft/ArrowRight/Home/End)
  const handleTabKeyDown = (
    event: ReactKeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % TECH_TAB_KEYS.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + TECH_TAB_KEYS.length) % TECH_TAB_KEYS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = TECH_TAB_KEYS.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      lastInputWasKeyboardRef.current = true;
      const nextKey = TECH_TAB_KEYS[nextIndex];
      setActiveTab(nextKey);
      tabRefs.current[nextKey]?.focus();
    }
  };

  // Apertura y cierre accesible del Drawer modal (RF-25, RNF-4, CL-6)
  const openDrawer = () => {
    previousFocusRef.current =
      (document.activeElement as HTMLElement | null) ??
      drawerTriggerRef.current;
    setDrawerOpen(true);
  };

  const closeDrawer = useCallback(() => {
    setDrawerOpen(false);
    const target = drawerTriggerRef.current ?? previousFocusRef.current;
    if (target && typeof target.focus === "function") {
      target.focus();
    }
  }, []);

  useEffect(() => {
    if (!drawerOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeDrawerBtnRef.current?.focus();

    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeDrawer();
      }
    };

    document.addEventListener("keydown", handleGlobalKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleGlobalKeyDown);
    };
  }, [drawerOpen, closeDrawer]);

  const handleDrawerKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Tab") {
      return;
    }

    const dialogEl = dialogRef.current;
    if (!dialogEl) return;

    const focusables = Array.from(
      dialogEl.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
    );
    if (focusables.length === 0) {
      event.preventDefault();
      return;
    }

    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const current = document.activeElement as HTMLElement | null;

    if (event.shiftKey) {
      if (!current || current === first || !dialogEl.contains(current)) {
        event.preventDefault();
        last.focus();
      }
    } else if (!current || current === last || !dialogEl.contains(current)) {
      event.preventDefault();
      first.focus();
    }
  };

  const productImgErrorKey = `product-card-${activeProduct.id}`;
  const panelsPreviewErrorKey = "preview-panels-single";
  const batteryPreviewErrorKey = "preview-battery-single";

  const activeBatteryModeSpec = BATTERY_HOUSE_MODES.find(
    (mode) => mode.id === batterySim.activeMode,
  );

  return (
    <section
      id="simulador-tecnologias"
      ref={sectionRef}
      className="sw-tech-lab"
      aria-label="Laboratorio interactivo de tecnologías"
    >
      {/* Lluvia invernal liviana sobre viewport completo debajo de Navbar (100) y Drawer (120) */}
      <WinterRainOverlay
        activeTab={activeTab}
        season={panelsSeason}
        observeTargetRef={sectionRef}
      />

      <div className="sw-tech-lab-inner">
        <div className="sw-tech-lab-header">
          <RevealText
            as="h2"
            className="sw-tech-lab-heading"
            baseDelayMs={SECTION_CASCADE_DELAYS_MS.headingSolo}
            text="Simulador interactivo del ecosistema solar"
          />
          <ScrollReveal
            as="p"
            className="sw-tech-lab-lead"
            variant="text"
            delayMs={SECTION_CASCADE_DELAYS_MS.body}
          >
            Prueba con los artefactos y hábitos reales de tu hogar para
            descubrir cuántos paneles, qué capacidad de respaldo y qué nivel de
            protección necesitas de cada parte del ecosistema solar.
          </ScrollReveal>
        </div>

        {/* Acordeón visual interactivo 100 % GPU de las 4 tecnologías */}
        <ScrollReveal
          variant="card"
          delayMs={SECTION_CASCADE_DELAYS_MS.media}
          staggerIndex={0}
        >
          <div
            className="sw-tech-tablist"
            role="tablist"
            aria-label="Tecnologías Panelios"
            data-gpu-accordion="tecnologias"
            data-expanded-index={
              expandedIndex === null ? "none" : String(expandedIndex)
            }
            onPointerLeave={handleTablistPointerLeave}
          >
            {TECH_TAB_KEYS.map((tabKey, index) => {
              const spec = TECH_CATALOG[tabKey];
              const isSelected = activeTab === tabKey;
              const isCardExpanded = expandedIndex === index;
              const isKeyboardFocused =
                accordionFocusState.keyboardFocusedIndex === index;
              const slot = accordionSlots[index];
              const restSlot = TECNOLOGIAS_REST_SLOTS[index];
              const slotCssVars = getAccordionSlotCssVars(slot);
              const accordionImageErrorKey = `accordion-${tabKey}`;
              const hasAccordionImageFailed = Boolean(
                failedImages[accordionImageErrorKey],
              );

              const tabStyle = {
                ...slotCssVars,
                "--gpu-rest-slot-clip": restSlot.slotClipPath,
                "--gpu-rest-accent-clip": restSlot.innerAccentClipPath,
                "--gpu-rest-focus-inner-clip": restSlot.focusInnerClipPath,
                "--gpu-rest-left-x": restSlot.leftExpr,
                "--gpu-rest-media-x": restSlot.mediaShiftExpr,
                "--gpu-rest-neg-right-x": restSlot.negRightExpr,
              } as CSSProperties;

              return (
                <button
                  key={tabKey}
                  ref={(el) => {
                    tabRefs.current[tabKey] = el;
                  }}
                  id={`tech-tab-${tabKey}`}
                  type="button"
                  role="tab"
                  aria-label={spec.tabLabel}
                  aria-selected={isSelected}
                  aria-controls={`tech-tabpanel-${tabKey}`}
                  tabIndex={isSelected ? 0 : -1}
                  style={tabStyle}
                  data-slot-index={String(index)}
                  data-expanded={isCardExpanded ? "true" : "false"}
                  data-keyboard-focused={
                    isKeyboardFocused ? "true" : undefined
                  }
                  data-tech-accordion-card={tabKey}
                  data-image-fallback={
                    hasAccordionImageFailed ? "true" : "false"
                  }
                  className={`sw-tech-tab sw-tech-accordion-card${
                    isSelected ? " is-active" : ""
                  }${isCardExpanded ? " is-expanded" : ""}${
                    isKeyboardFocused ? " is-keyboard-focused" : ""
                  }`}
                  onPointerEnter={(event) => handleTabPointerEnter(event, index)}
                  onPointerDown={() => {
                    lastInputWasKeyboardRef.current = false;
                  }}
                  onMouseDown={() => {
                    lastInputWasKeyboardRef.current = false;
                  }}
                  onFocus={(event) => handleTabFocus(event, index)}
                  onBlur={() => handleTabBlur(index)}
                  onClick={() => setActiveTab(tabKey)}
                  onKeyDown={(event) => handleTabKeyDown(event, index)}
                >
                  <span
                    className="sw-tech-accordion-accent-ring"
                    aria-hidden="true"
                  />
                  <span className="sw-tech-accordion-surface">
                    <span
                      className="sw-tech-accordion-media"
                      aria-hidden="true"
                    >
                      {!hasAccordionImageFailed ? (
                        <img
                          src={spec.imageSrc}
                          alt=""
                          aria-hidden="true"
                          className="sw-tech-accordion-img"
                          loading="lazy"
                          decoding="async"
                          onError={() =>
                            markImageFailed(accordionImageErrorKey)
                          }
                        />
                      ) : (
                        <span
                          className="sw-tech-accordion-fallback"
                          aria-hidden="true"
                        />
                      )}
                    </span>
                    <span
                      className="sw-tech-accordion-scrim"
                      aria-hidden="true"
                    />
                    <span
                      className="sw-tech-accordion-indicator-anchor"
                      aria-hidden="true"
                    >
                      <span className="sw-tech-accordion-indicator" />
                    </span>
                    <span className="sw-tech-accordion-content-anchor">
                      <span className="sw-tech-accordion-content">
                        <span
                          className="sw-tech-accordion-active-accent"
                          aria-hidden="true"
                        />
                        <span className="sw-tech-accordion-title">
                          {spec.shortLabel}
                        </span>
                        <span className="sw-tech-accordion-desc-wrap">
                          <span className="sw-tech-accordion-desc">
                            {spec.hoverDescription}
                          </span>
                        </span>
                      </span>
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </ScrollReveal>

        {/* Panel activo: 65 % simulador (izq.) + 35 % ficha de producto (der.) */}
        <div
          id={`tech-tabpanel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`tech-tab-${activeTab}`}
          className="sw-tech-grid"
        >
          {/* Columna izquierda (65 %) — Simulador 2.5D dedicado */}
          <ScrollReveal
            as="div"
            className="sw-tech-sim-col"
            variant="card"
            delayMs={SECTION_CASCADE_DELAYS_MS.media}
            staggerIndex={1}
          >
            {activeTab === "paneles" && (
              <div className="sw-tech-sim-stack">
                {/* Selector de estación + imagen única representativa sobre el selector numérico (RF-10) */}
                <div className="sw-tech-controls-row">
                  <div className="sw-tech-selector-card">
                    <div
                      className="sw-tech-single-preview"
                      data-testid="panels-single-preview"
                      data-image-fallback={
                        failedImages[panelsPreviewErrorKey] ? "true" : "false"
                      }
                    >
                      {!failedImages[panelsPreviewErrorKey] ? (
                        <img
                          src={TECH_CATALOG.paneles.imageSrc}
                          alt={TECH_CATALOG.paneles.imageAlt}
                          className="sw-tech-single-preview-img"
                          loading="lazy"
                          decoding="async"
                          onError={() => markImageFailed(panelsPreviewErrorKey)}
                        />
                      ) : (
                        <div
                          className="sw-tech-img-fallback"
                          aria-hidden="true"
                        >
                          <span>Panel Monocristalino {panelWattsLabel}</span>
                        </div>
                      )}
                    </div>

                    <div className="sw-tech-stepper-block">
                      <div className="sw-tech-control-label-row">
                        <label
                          htmlFor="panels-count-slider"
                          className="sw-tech-control-label"
                        >
                          Cantidad de paneles {panelWattsLabel}
                        </label>
                        <span className="sw-tech-control-value tabular-num">
                          {panelsSim.panelCount} / {PANEL_MAX_COUNT}
                        </span>
                      </div>

                      <div className="sw-tech-stepper-controls">
                        <button
                          type="button"
                          className="sw-tech-stepper-btn"
                          aria-label="Reducir cantidad de paneles"
                          disabled={!panelsSim.canDecrement}
                          onClick={() =>
                            setPanelsCount((prev) => clampPanelCount(prev - 1))
                          }
                        >
                          −
                        </button>
                        <HeroFloatingSlider
                          id="panels-count-slider"
                          min={PANEL_MIN_COUNT}
                          max={PANEL_MAX_COUNT}
                          step={1}
                          value={panelsSim.panelCount}
                          ariaLabel="Cantidad de paneles solares"
                          bubbleText={`${panelsSim.panelCount} ${panelsSim.panelCount === 1 ? "panel" : "paneles"}`}
                          tickCount={PANEL_MAX_COUNT}
                          onChange={(val) =>
                            setPanelsCount(clampPanelCount(val))
                          }
                        />
                        <button
                          type="button"
                          className="sw-tech-stepper-btn"
                          aria-label="Aumentar cantidad de paneles"
                          disabled={!panelsSim.canIncrement}
                          onClick={() =>
                            setPanelsCount((prev) => clampPanelCount(prev + 1))
                          }
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="sw-tech-season-card">
                    <div
                      className="sw-tech-segmented"
                      role="group"
                      aria-label="Selector de estación del año"
                    >
                      <button
                        type="button"
                        className={`sw-tech-seg-btn${panelsSeason === "verano" ? " is-active" : ""}`}
                        aria-pressed={panelsSeason === "verano"}
                        onClick={() => setPanelsSeason("verano")}
                      >
                        <Sun size={16} strokeWidth={2} aria-hidden="true" />
                        <span>Verano</span>
                      </button>
                      <button
                        type="button"
                        className={`sw-tech-seg-btn${panelsSeason === "invierno" ? " is-active" : ""}`}
                        aria-pressed={panelsSeason === "invierno"}
                        onClick={() => setPanelsSeason("invierno")}
                      >
                        <CloudRain size={16} strokeWidth={2} aria-hidden="true" />
                        <span>Invierno</span>
                      </button>
                    </div>

                    <SolarCurveChart
                      points={solarCurvePoints}
                      season={panelsSeason}
                      panelCount={panelsSim.panelCount}
                      panelWatts={panelWatts}
                    />

                    <div className="sw-tech-kpi-strip">
                      <div className="sw-tech-kpi-pill">
                        <span className="sw-tech-kpi-label">
                          Potencia instalada
                        </span>
                        <strong className="sw-tech-kpi-value tabular-num">
                          {formatIntCL(panelsSim.installedWatts)} W
                        </strong>
                      </div>
                      <div className="sw-tech-kpi-pill">
                        <span className="sw-tech-kpi-label">
                          Generación diaria
                        </span>
                        <strong className="sw-tech-kpi-value tabular-num">
                          {formatDecimalCL(panelsSim.dailyKwh, 2)} kWh/día
                        </strong>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Consumo del hogar vs. energía solar + sobrecarga + electrodomésticos */}
                <div className="sw-tech-budget-card">
                  <div className="sw-tech-budget-header">
                    <div>
                      <h3 className="sw-tech-subcard-title">
                        Artefactos de tu hogar vs. energía solar
                      </h3>
                      <p className="sw-tech-subcard-note">
                        Enciende los artefactos que usas a la vez y comprueba si
                        tus paneles alcanzan a cubrirlos en{" "}
                        {panelsSeason === "verano" ? "Verano" : "Invierno"}.
                      </p>
                    </div>
                    <div className="sw-tech-budget-numbers">
                      <div className="sw-tech-budget-metric">
                        <span>Demanda activa</span>
                        <strong
                          data-testid="panels-load-readout"
                          className={`tabular-num${panelsSim.isOverloaded ? " is-danger" : ""}`}
                        >
                          {formatIntCL(panelsSim.activeLoadWatts)} W
                        </strong>
                      </div>
                      <div className="sw-tech-budget-metric sw-tech-budget-metric--right">
                        <span>Disponible ahora</span>
                        <strong
                          data-testid="panels-available-readout"
                          className="tabular-num"
                        >
                          {formatIntCL(panelsSim.availableWatts)} W
                        </strong>
                      </div>
                    </div>
                  </div>

                  <CapacitySegmentMeter
                    usagePct={panelsSim.usagePct}
                    isOverloaded={panelsSim.isOverloaded}
                    activeLoadWatts={panelsSim.activeLoadWatts}
                  />

                  {panelsSim.isOverloaded ? (
                    <div className="sw-tech-overload-alert" role="alert">
                      <div className="sw-tech-overload-copy">
                        <strong>
                          Sobrecarga de {formatIntCL(panelsSim.deficitWatts)} W
                        </strong>
                        {!panelsSim.exceedsMaxCapacity ? (
                          <p>
                            Tu consumo supera la potencia disponible actual. Se
                            requieren al menos {panelsSim.requiredPanels}{" "}
                            paneles en{" "}
                            {panelsSeason === "verano" ? "Verano" : "Invierno"}.
                          </p>
                        ) : (
                          <p>
                            Esta demanda excede la capacidad máxima del
                            simulador residencial (18 paneles). Diseñamos
                            sistemas a medida para consumos mayores.
                          </p>
                        )}
                      </div>

                      <div className="sw-tech-overload-actions">
                        {!panelsSim.exceedsMaxCapacity &&
                        panelsSim.recommendedAddCount > 0 ? (
                          <button
                            type="button"
                            className="sw-tech-overload-btn"
                            onClick={() =>
                              setPanelsCount(panelsSim.targetPanels)
                            }
                          >
                            + Agregar {panelsSim.recommendedAddCount}{" "}
                            {panelsSim.recommendedAddCount === 1
                              ? "panel recomendado"
                              : "paneles recomendados"}
                          </button>
                        ) : (
                          <Link
                            href="/cotizador"
                            className="sw-tech-overload-link"
                          >
                            Cotizar proyecto a medida
                          </Link>
                        )}

                        {panelsSeason === "invierno" ? (
                          <Link
                            href="/soluciones/hibrido#oasis-de-luz"
                            className="sw-tech-overload-secondary-link"
                          >
                            <span>
                              Averigua cómo abastecer tu hogar en invierno
                            </span>
                            <ArrowRight
                              size={15}
                              strokeWidth={2.2}
                              aria-hidden="true"
                            />
                          </Link>
                        ) : null}
                      </div>
                    </div>
                  ) : (
                    <p className="sw-tech-budget-status tabular-num">
                      {panelsSim.activeLoadWatts === 0
                        ? "Sin artefactos encendidos · 100 % de potencia libre disponible."
                        : `Margen disponible: ${formatIntCL(panelsSim.surplusWatts)} W (${panelsSim.usagePct} % en uso).`}
                    </p>
                  )}

                  <div
                    className="sw-tech-appliances-grid"
                    role="group"
                    aria-label="Electrodomésticos simulados en paneles"
                  >
                    {PANEL_APPLIANCES.map((item) => (
                      <ApplianceQtyCard
                        key={item.id}
                        id={item.id}
                        label={item.label}
                        watts={item.watts}
                        iconId={item.iconId}
                        qty={panelsAppliances[item.id] ?? 0}
                        onChangeQty={(nextQty) =>
                          setPanelsAppliances((prev) =>
                            setApplianceQuantity(prev, item.id, nextQty),
                          )
                        }
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === "inversor" && (
              <div className="sw-tech-sim-stack">
                {/* 3 momentos + botón Simular corte de luz */}
                <div className="sw-tech-inverter-toolbar">
                  <div
                    className="sw-tech-moment-group"
                    role="group"
                    aria-label="Momento del día"
                  >
                    {INVERTER_MOMENTS.map((momentItem) => {
                      const isActive = inverterMoment === momentItem.id;
                      return (
                        <button
                          key={momentItem.id}
                          type="button"
                          className={`sw-tech-moment-btn${isActive ? " is-active" : ""}`}
                          aria-pressed={isActive}
                          onClick={() => setInverterMoment(momentItem.id)}
                        >
                          {momentItem.label}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    className={`sw-tech-blackout-btn${inverterBlackout ? " is-active" : ""}`}
                    aria-pressed={inverterBlackout}
                    onClick={() => setInverterBlackout((prev) => !prev)}
                  >
                    {inverterBlackout
                      ? "Restaurar red eléctrica"
                      : "Simular corte de luz"}
                  </button>
                </div>

                {/* Banner de estado dinámico en lenguaje claro */}
                <div
                  className={`sw-tech-status-banner${inverterSim.blackout ? " is-blackout" : ""}`}
                  role="status"
                  aria-live="polite"
                >
                  <div className="sw-tech-status-banner-main">
                    <div className="sw-tech-status-title-row">
                      <strong>{inverterSim.bannerTitle}</strong>
                      {inverterSim.transferTimeLabel ? (
                        <span className="sw-tech-ups-badge tabular-num">
                          UPS {inverterSim.transferTimeLabel}
                        </span>
                      ) : null}
                    </div>
                    <p>{inverterSim.bannerMessage}</p>
                  </div>
                  <div className="sw-tech-soc-chip">
                    <span>Carga batería (SoC)</span>
                    <strong
                      data-testid="inverter-soc-readout"
                      className="tabular-num"
                    >
                      {inverterSim.socPct} %
                    </strong>
                  </div>
                </div>

                {/* Escena 2.5D de 5 nodos */}
                <TecnologiasCanvas25D tab="inversor" simulation={inverterSim} />

                {/* Control de Reserva intocable 10%–80% + medidor visual de umbral */}
                <div className="sw-tech-reserve-card">
                  <div className="sw-tech-control-label-row">
                    <label
                      htmlFor="inverter-reserve-slider"
                      className="sw-tech-control-label"
                    >
                      Reserva intocable para emergencias
                    </label>
                    <span className="sw-tech-control-value tabular-num">
                      {inverterSim.reservePct} %
                    </span>
                  </div>

                  <HeroFloatingSlider
                    id="inverter-reserve-slider"
                    min={RESERVE_MIN_PCT}
                    max={RESERVE_MAX_PCT}
                    step={1}
                    value={inverterSim.reservePct}
                    ariaLabel="Reserva intocable de batería"
                    bubbleText={`${inverterSim.reservePct} %`}
                    tickCount={8}
                    onChange={(val) =>
                      setInverterReservePct(clampReservePct(val))
                    }
                  />

                  <div className="sw-tech-reserve-gauge-wrap">
                    <div className="sw-tech-reserve-gauge">
                      <div
                        className="sw-tech-reserve-fill"
                        style={{ width: `${inverterSim.socPct}%` }}
                      />
                      <div
                        className="sw-tech-reserve-threshold"
                        style={{ left: `${inverterSim.reservePct}%` }}
                        aria-hidden="true"
                      >
                        <span className="tabular-num">
                          Reserva {inverterSim.reservePct} %
                        </span>
                      </div>
                    </div>
                    <div className="sw-tech-reserve-scale tabular-num">
                      <span>10 % mín.</span>
                      <span>
                        {inverterSim.batteryProtected
                          ? "Batería protegida en umbral de reserva"
                          : inverterSim.gridDisconnected
                            ? "Red Eléctrica desconectada · Respaldo desde LUNA2000"
                            : "Gestión híbrida activa"}
                      </span>
                      <span>80 % máx.</span>
                    </div>
                  </div>

                  {/* Resumen de flujos activos */}
                  <ul
                    className="sw-tech-flow-pills"
                    aria-label="Flujos de energía activos"
                  >
                    <li
                      className={
                        inverterSim.flows.panelsToInverter ? "is-active" : ""
                      }
                    >
                      Paneles → Inversor
                    </li>
                    <li
                      className={
                        inverterSim.flows.inverterToHome ? "is-active" : ""
                      }
                    >
                      Inversor → Hogar
                    </li>
                    <li
                      className={
                        inverterSim.flows.inverterToBattery ? "is-active" : ""
                      }
                    >
                      Inversor → Batería
                    </li>
                    <li
                      className={
                        inverterSim.flows.batteryToInverter ? "is-active" : ""
                      }
                    >
                      Batería → Inversor
                    </li>
                    <li
                      className={
                        inverterSim.gridDisconnected
                          ? "is-disconnected"
                          : inverterSim.flows.gridToInverter
                            ? "is-active"
                            : ""
                      }
                    >
                      {inverterSim.gridDisconnected
                        ? "Red Eléctrica desconectada"
                        : "Red Eléctrica → Inversor"}
                    </li>
                  </ul>
                </div>
              </div>
            )}

            {activeTab === "bateria" && (
              <div className="sw-tech-sim-stack">
                {/* Imagen única de Huawei LUNA2000 sobre selector 1..4 + cronómetro */}
                <div className="sw-tech-controls-row">
                  <div className="sw-tech-selector-card">
                    <div
                      className="sw-tech-single-preview"
                      data-testid="battery-single-preview"
                      data-image-fallback={
                        failedImages[batteryPreviewErrorKey] ? "true" : "false"
                      }
                    >
                      {!failedImages[batteryPreviewErrorKey] ? (
                        <img
                          src={TECH_CATALOG.bateria.imageSrc}
                          alt={TECH_CATALOG.bateria.imageAlt}
                          className="sw-tech-single-preview-img"
                          loading="lazy"
                          decoding="async"
                          onError={() =>
                            markImageFailed(batteryPreviewErrorKey)
                          }
                        />
                      ) : (
                        <div
                          className="sw-tech-img-fallback"
                          aria-hidden="true"
                        >
                          <span>Huawei LUNA2000-5-E0</span>
                        </div>
                      )}
                    </div>

                    <div className="sw-tech-stepper-block">
                      <div className="sw-tech-control-label-row">
                        <label
                          htmlFor="battery-modules-slider"
                          className="sw-tech-control-label"
                        >
                          Módulos Huawei LUNA2000 (5,0 kWh c/u)
                        </label>
                        <span className="sw-tech-control-value tabular-num">
                          {batterySim.modules} / {BATTERY_MAX_MODULES}
                        </span>
                      </div>

                      <div className="sw-tech-stepper-controls">
                        <button
                          type="button"
                          className="sw-tech-stepper-btn"
                          aria-label="Reducir módulos de batería"
                          disabled={!batterySim.canDecrement}
                          onClick={() =>
                            setBatteryModules((prev) =>
                              clampBatteryModules(prev - 1),
                            )
                          }
                        >
                          −
                        </button>
                        <HeroFloatingSlider
                          id="battery-modules-slider"
                          min={BATTERY_MIN_MODULES}
                          max={BATTERY_MAX_MODULES}
                          step={1}
                          value={batterySim.modules}
                          ariaLabel="Cantidad de módulos de batería Huawei LUNA2000"
                          bubbleText={`${batterySim.modules} ${batterySim.modules === 1 ? "módulo" : "módulos"}`}
                          tickCount={BATTERY_MAX_MODULES}
                          onChange={(val) =>
                            setBatteryModules(clampBatteryModules(val))
                          }
                        />
                        <button
                          type="button"
                          className="sw-tech-stepper-btn"
                          aria-label="Aumentar módulos de batería"
                          disabled={!batterySim.canIncrement}
                          onClick={() =>
                            setBatteryModules((prev) =>
                              clampBatteryModules(prev + 1),
                            )
                          }
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Cronómetro de autonomía + energía nominal/útil */}
                  <div className="sw-tech-chrono-card">
                    <div className="sw-tech-chrono-top">
                      <span className="sw-tech-control-label">
                        Autonomía continua estimada
                      </span>
                      <span
                        data-testid="battery-mode-badge"
                        className="sw-tech-mode-pill"
                      >
                        {activeBatteryModeSpec
                          ? activeBatteryModeSpec.label
                          : "Consumo personalizado"}
                      </span>
                    </div>

                    <div
                      data-testid="battery-autonomy-readout"
                      className="sw-tech-chrono-value tabular-num"
                    >
                      {batterySim.autonomyLabel}
                    </div>
                    <div
                      data-testid="battery-substatus"
                      className="sw-tech-chrono-sub tabular-num"
                    >
                      {batterySim.subStatusLabel}
                    </div>

                    <SolarCurveChart
                      points={solarCurvePoints}
                      season={panelsSeason}
                      panelCount={panelsSim.panelCount}
                      panelWatts={panelWatts}
                    />

                    <div className="sw-tech-kpi-strip">
                      <div className="sw-tech-kpi-pill">
                        <span className="sw-tech-kpi-label">
                          Energía útil (90 % DoD)
                        </span>
                        <strong className="sw-tech-kpi-value tabular-num">
                          {formatDecimalCL(batterySim.usableKwh, 1)} /{" "}
                          {formatDecimalCL(batterySim.nominalKwh, 1)} kWh
                        </strong>
                      </div>
                      <div className="sw-tech-kpi-pill">
                        <span className="sw-tech-kpi-label">
                          Consumo activo
                        </span>
                        <strong
                          data-testid="battery-load-readout"
                          className="sw-tech-kpi-value tabular-num"
                        >
                          {formatIntCL(batterySim.activeLoadWatts)} W
                        </strong>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 4 Modos de Casa + 12 artefactos propios */}
                <div className="sw-tech-budget-card">
                  <h3 className="sw-tech-subcard-title">
                    Modos de casa predefinidos
                  </h3>
                  <div
                    className="sw-tech-modes-grid"
                    role="group"
                    aria-label="Modos de casa predefinidos"
                  >
                    {BATTERY_HOUSE_MODES.map((mode) => {
                      const isActive = batterySim.activeMode === mode.id;
                      return (
                        <button
                          key={mode.id}
                          type="button"
                          className={`sw-tech-mode-btn${isActive ? " is-active" : ""}`}
                          aria-pressed={isActive}
                          onClick={() =>
                            setBatteryAppliances(
                              createApplianceQuantitiesFromIds(
                                mode.applianceIds,
                              ),
                            )
                          }
                        >
                          <span className="sw-tech-mode-name">
                            {mode.label}
                          </span>{" "}
                          <strong className="sw-tech-mode-watts tabular-num">
                            {formatIntCL(mode.watts)} W
                          </strong>{" "}
                          <span className="sw-tech-mode-desc">
                            {mode.description}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <h3 className="sw-tech-subcard-title sw-tech-subcard-title--spaced">
                    Personalizar artefactos de respaldo
                  </h3>
                  <div
                    className="sw-tech-appliances-grid"
                    role="group"
                    aria-label="Artefactos de respaldo en batería"
                  >
                    {BATTERY_APPLIANCES.map((item) => (
                      <ApplianceQtyCard
                        key={item.id}
                        id={item.id}
                        label={item.label}
                        watts={item.watts}
                        iconId={item.iconId}
                        qty={batteryAppliances[item.id] ?? 0}
                        onChangeQty={(nextQty) =>
                          setBatteryAppliances((prev) =>
                            setApplianceQuantity(prev, item.id, nextQty),
                          )
                        }
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === "anclaje" && (
              <div className="sw-tech-sim-stack">
                {/* Escena 2.5D del Anclaje Antisísmico Panelios 9.0+ */}
                <TecnologiasCanvas25D tab="anclaje" simulation={anchorSim} />

                {/* Tarjeta completa de exigencia estructural (inmediatamente después de la animación) */}
                <div className="sw-tech-stress-card">
                  <div className="sw-tech-control-label-row">
                    <label
                      htmlFor="anchor-stress-slider"
                      className="sw-tech-control-label"
                    >
                      Exigencia estructural (viento y sismo)
                    </label>
                    <span
                      data-testid="anchor-status-badge"
                      className="sw-tech-stress-badge tabular-num"
                    >
                      {anchorSim.stressPct} % · {anchorSim.statusLabel}
                    </span>
                  </div>

                  <HeroFloatingSlider
                    id="anchor-stress-slider"
                    min={ANCHOR_MIN_STRESS}
                    max={ANCHOR_MAX_STRESS}
                    step={1}
                    value={anchorSim.stressPct}
                    ariaLabel="Nivel de exigencia estructural"
                    bubbleText={`${anchorSim.stressPct} %`}
                    tickCount={5}
                    onChange={(val) =>
                      setAnchorStressPct(clampStructuralStress(val))
                    }
                  />

                  <div
                    className="sw-tech-presets-grid"
                    role="group"
                    aria-label="Escenarios predefinidos de exigencia estructural"
                  >
                    {ANCHOR_STRESS_PRESETS.map((preset) => {
                      const isActive = anchorSim.activePresetId === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          className={`sw-tech-preset-btn${isActive ? " is-active" : ""}`}
                          aria-pressed={isActive}
                          onClick={() => setAnchorStressPct(preset.stressPct)}
                        >
                          <span className="sw-tech-preset-pct tabular-num">
                            {preset.badge}
                          </span>{" "}
                          <span className="sw-tech-preset-label">
                            {preset.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div
                    className="sw-tech-integrity-strip"
                    data-testid="anchor-integrity-strip"
                  >
                    <div className="sw-tech-integrity-item">
                      <span>Desplazamiento</span>
                      <strong className="tabular-num">
                        {anchorSim.integrity.displacement}
                      </strong>
                    </div>
                    <div className="sw-tech-integrity-item">
                      <span>Estanqueidad</span>
                      <strong className="tabular-num">
                        {anchorSim.integrity.waterproofing}
                      </strong>
                    </div>
                    <div className="sw-tech-integrity-item">
                      <span>Factor de seguridad</span>
                      <strong className="tabular-num">
                        {anchorSim.integrity.safetyFactor}
                      </strong>
                    </div>
                  </div>
                </div>

                {/* 3 Hotspots interactivos clicables y accesibles por teclado */}
                <div className="sw-tech-hotspots-section">
                  <div
                    className="sw-tech-hotspots-bar"
                    role="group"
                    aria-label="Puntos de inspección del anclaje"
                  >
                    {ANCHOR_HOTSPOTS.map((spot) => {
                      const isSelected = anchorHotspotId === spot.id;
                      return (
                        <button
                          key={spot.id}
                          type="button"
                          className={`sw-tech-hotspot-btn${isSelected ? " is-active" : ""}`}
                          aria-pressed={isSelected}
                          onClick={() => setAnchorHotspotId(spot.id)}
                        >
                          <span className="sw-tech-hotspot-num tabular-num">
                            {spot.id}
                          </span>{" "}
                          <span className="sw-tech-hotspot-title">
                            {spot.title}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div
                    className="sw-tech-hotspot-card"
                    data-testid="anchor-hotspot-card"
                  >
                    <div className="sw-tech-hotspot-card-head">
                      <span className="sw-tech-hotspot-badge tabular-num">
                        Punto {anchorSim.activeHotspot.id}
                      </span>
                      <span className="sw-tech-hotspot-material">
                        {anchorSim.activeHotspot.material}
                      </span>
                    </div>
                    <h3>{anchorSim.activeHotspot.title}</h3>
                    <p>{anchorSim.activeHotspot.description}</p>
                  </div>
                </div>
              </div>
            )}
          </ScrollReveal>

          {/* Columna derecha (35 %) — Producto activo + Bento 2×2 + botón ficha técnica */}
          <ScrollReveal
            as="aside"
            className="sw-tech-product-col"
            variant="card"
            delayMs={SECTION_CASCADE_DELAYS_MS.media}
            staggerIndex={2}
          >
            <div className="sw-tech-product-card">
              <div
                className="sw-tech-product-media"
                data-testid="tech-product-card-media"
                data-image-fallback={
                  failedImages[productImgErrorKey] ? "true" : "false"
                }
              >
                {!failedImages[productImgErrorKey] ? (
                  <img
                    data-testid="tech-product-card-img"
                    src={activeProduct.imageSrc}
                    alt={activeProduct.imageAlt}
                    className="sw-tech-product-img"
                    loading="lazy"
                    decoding="async"
                    onError={() => markImageFailed(productImgErrorKey)}
                  />
                ) : (
                  <div className="sw-tech-img-fallback" aria-hidden="true">
                    <span>{activeProduct.modelName}</span>
                  </div>
                )}
              </div>

              <div className="sw-tech-product-body">
                {activeProduct.categoryLabel ? (
                  <span className="sw-tech-product-category">
                    {activeProduct.categoryLabel}
                  </span>
                ) : null}
                <h3 className="sw-tech-product-title">
                  {activeProduct.modelName}
                </h3>
                <p className="sw-tech-product-summary">
                  {activeProduct.summary}
                </p>

                <div className="sw-tech-bento-grid">
                  {activeProduct.bentoMetrics.map((metric) => (
                    <div key={metric.id} className="sw-tech-bento-item">
                      <strong className="sw-tech-bento-value tabular-num">
                        {metric.value}
                      </strong>
                      <span className="sw-tech-bento-label">
                        {metric.label}
                      </span>
                      <span className="sw-tech-bento-note">{metric.note}</span>
                    </div>
                  ))}
                </div>

                <button
                  ref={drawerTriggerRef}
                  type="button"
                  className="sw-tech-specs-trigger"
                  onClick={openDrawer}
                >
                  <span>Ver especificaciones técnicas</span>
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    focusable="false"
                  >
                    <line x1="5" y1="12" x2="19" y2="12" />
                    <polyline points="12 5 19 12 12 19" />
                  </svg>
                </button>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </div>

      {/* Cajón lateral modal accesible montado en document.body vía portal (z-index: 250, sobre Navbar 100) */}
      {drawerOpen && typeof document !== "undefined"
        ? createPortal(
            <div className="sw-tech-drawer-root">
              <div
                data-testid="tech-drawer-backdrop"
                className="sw-tech-drawer-backdrop"
                aria-hidden="true"
                onClick={closeDrawer}
              />
              <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="tech-drawer-title"
                className="sw-tech-drawer-panel"
                onKeyDown={handleDrawerKeyDown}
              >
                <div className="sw-tech-drawer-header">
                  <div>
                    {activeProduct.categoryLabel ? (
                      <span className="sw-tech-drawer-category">
                        {activeProduct.categoryLabel}
                      </span>
                    ) : null}
                    <h2 id="tech-drawer-title" className="sw-tech-drawer-title">
                      {activeProduct.modelName}
                    </h2>
                  </div>
                  <button
                    ref={closeDrawerBtnRef}
                    type="button"
                    className="sw-tech-drawer-close"
                    aria-label="Cerrar especificaciones técnicas"
                    onClick={closeDrawer}
                  >
                    ×
                  </button>
                </div>

                <div className="sw-tech-drawer-body">
                  <p className="sw-tech-drawer-summary">
                    {activeProduct.summary}
                  </p>

                  <table className="sw-tech-spec-table">
                    <tbody>
                      {activeProduct.specSheet.map((row) => (
                        <tr key={row.label}>
                          <th scope="row">{row.label}</th>
                          <td className="tabular-num">{row.value}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="sw-tech-drawer-footer">
                  <Link
                    href="/cotizador"
                    className="sw-tech-drawer-cta"
                    onClick={closeDrawer}
                  >
                    Cotizar con esta tecnología
                  </Link>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </section>
  );
}
