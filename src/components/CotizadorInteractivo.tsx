"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Script from "next/script";
import "@/app/cotizador/cotizador.css";
import { MaintenanceScreen } from "@/components/MaintenanceScreen";
import { PaneliosLogo } from "@/components/PaneliosLogo";
import { useOptionalPlatformConfig } from "@/components/PanelWattsContext";
import {
  DEFAULT_PLATFORM_CONFIG,
  buildCotizadorRuntimePricing,
  resolvePublicSiteAccess,
} from "@/lib/admin-config-logic";
import type { PlatformConfig } from "@/lib/admin-types";
import {
  buildFinanciamientoSimulatorHref,
  computeFinancingSimulation,
  formatClp,
  parseCotizadorPlanFromSearch,
  type ParsedCotizadorFinancingPlan,
} from "@/lib/financiamiento-logic";
import {
  buildCotizacionPayload,
  canProceedStep,
  computeQuote,
  convertBillOnSliderInput,
  filterComunas,
  formatPayback,
  getActiveTariff,
  getDefaultUtilityForComuna,
  INITIAL_COTIZADOR_STATE,
  MULTI_UTILITY_COMUNAS,
  ROOF_NAMES,
  ROOF_OPTIONS,
  resolveUtilityOnDisableNoGrid,
  TOTAL_STEPS,
  UTILITY_TARIFFS,
  type ComunaOption,
  type CotizadorState,
  type OwnerType,
  type RoofType,
  type SystemType,
  type UtilityKey,
} from "@/lib/cotizador-logic";
import {
  createHouseAnimState,
  renderHouseOn,
  resizeCanvas,
  syncEquipmentDifferential,
  syncPanelsDifferential,
  triggerRoofInstall,
  type CanvasSize,
  type HouseAnimState,
} from "@/lib/cotizador-canvas";

interface LeafletLatLng {
  lat: number;
  lng: number;
}

interface LeafletClickEvent {
  latlng: LeafletLatLng;
}

interface LeafletTileLayerInstance {
  addTo(map: LeafletMapInstance): LeafletTileLayerInstance;
}

interface LeafletMarkerInstance {
  addTo(map: LeafletMapInstance): LeafletMarkerInstance;
  setLatLng(latlng: [number, number] | LeafletLatLng): LeafletMarkerInstance;
  getLatLng(): LeafletLatLng;
  on(event: "dragend", handler: () => void): LeafletMarkerInstance;
}

interface LeafletMapInstance {
  setView(center: [number, number], zoom: number): LeafletMapInstance;
  flyTo(
    center: [number, number],
    zoom: number,
    options?: { duration?: number }
  ): LeafletMapInstance;
  invalidateSize(): void;
  on(
    event: "click",
    handler: (e: LeafletClickEvent) => void
  ): LeafletMapInstance;
  remove(): void;
}

interface LeafletGlobal {
  map(
    elementId: string,
    options?: { zoomControl?: boolean }
  ): LeafletMapInstance;
  tileLayer(
    urlTemplate: string,
    options?: { attribution?: string; maxZoom?: number }
  ): LeafletTileLayerInstance;
  divIcon(options: {
    className: string;
    html: string;
    iconSize: [number, number];
    iconAnchor: [number, number];
  }): unknown;
  marker(
    latlng: [number, number],
    options?: { draggable?: boolean; icon?: unknown }
  ): LeafletMarkerInstance;
}

declare global {
  interface Window {
    L?: LeafletGlobal;
  }
}

const AESTHETICS_SCALE = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
export const COTIZADOR_DRAFT_STORAGE_KEY = "panelios:cotizador-draft-v1";
const COTIZADOR_DRAFT_TTL_MS = 2 * 60 * 60 * 1000;

interface CotizadorDraftSnapshot {
  state: CotizadorState;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  selectedFinancingPlan: ParsedCotizadorFinancingPlan | null;
  pendingReturn: boolean;
  savedAt: number;
}

function readCotizadorDraft(): CotizadorDraftSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(COTIZADOR_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CotizadorDraftSnapshot>;
    if (
      !parsed ||
      typeof parsed !== "object" ||
      !parsed.state ||
      typeof parsed.savedAt !== "number"
    ) {
      return null;
    }
    if (Date.now() - parsed.savedAt > COTIZADOR_DRAFT_TTL_MS) {
      window.sessionStorage.removeItem(COTIZADOR_DRAFT_STORAGE_KEY);
      return null;
    }
    return {
      state: parsed.state,
      contactName: typeof parsed.contactName === "string" ? parsed.contactName : "",
      contactPhone:
        typeof parsed.contactPhone === "string" ? parsed.contactPhone : "",
      contactEmail:
        typeof parsed.contactEmail === "string" ? parsed.contactEmail : "",
      selectedFinancingPlan: parsed.selectedFinancingPlan ?? null,
      pendingReturn: Boolean(parsed.pendingReturn),
      savedAt: parsed.savedAt,
    };
  } catch {
    return null;
  }
}

function writeCotizadorDraft(snapshot: CotizadorDraftSnapshot): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      COTIZADOR_DRAFT_STORAGE_KEY,
      JSON.stringify(snapshot),
    );
  } catch {
    // Silencioso si sessionStorage no está disponible
  }
}

function clearCotizadorDraft(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(COTIZADOR_DRAFT_STORAGE_KEY);
  } catch {
    // Silencioso
  }
}

export interface CotizadorInteractivoProps {
  initialConfig?: PlatformConfig;
}

export function CotizadorInteractivo({
  initialConfig,
}: CotizadorInteractivoProps = {}) {
  const router = useRouter();
  const contextConfig = useOptionalPlatformConfig();
  const platformConfig = useMemo(() => {
    if (!contextConfig) return initialConfig ?? DEFAULT_PLATFORM_CONFIG;
    if (!initialConfig) return contextConfig;
    const initTs = initialConfig.updatedAt
      ? Date.parse(initialConfig.updatedAt)
      : 0;
    const ctxTs = contextConfig.updatedAt
      ? Date.parse(contextConfig.updatedAt)
      : 0;
    return ctxTs > initTs ? contextConfig : initialConfig;
  }, [contextConfig, initialConfig]);
  const siteAccess = resolvePublicSiteAccess("/cotizador", platformConfig);
  const showPricesToClient = platformConfig.switches.showPricesToClient;
  const runtimePricing = useMemo(
    () => buildCotizadorRuntimePricing(platformConfig),
    [platformConfig]
  );
  const runtimePricingRef = useRef(runtimePricing);
  runtimePricingRef.current = runtimePricing;

  const [state, setState] = useState<CotizadorState>(INITIAL_COTIZADOR_STATE);
  const stateRef = useRef<CotizadorState>(INITIAL_COTIZADOR_STATE);
  const [selectedFinancingPlan, setSelectedFinancingPlan] =
    useState<ParsedCotizadorFinancingPlan | null>(null);

  const [stageStatus, setStageStatus] = useState<string>("Casa base lista");
  const [comunaInputText, setComunaInputText] = useState<string>(
    INITIAL_COTIZADOR_STATE.comuna
  );
  const [comunaQuery, setComunaQuery] = useState<string>("");
  const [comunaDropdownOpen, setComunaDropdownOpen] = useState<boolean>(false);
  const [coordsPrecision, setCoordsPrecision] = useState<4 | 5>(4);
  const [addrStatus, setAddrStatus] = useState<{ text: string; color: string }>(
    { text: "", color: "#059669" }
  );

  const [contactName, setContactName] = useState<string>("");
  const [contactPhone, setContactPhone] = useState<string>("");
  const [contactEmail, setContactEmail] = useState<string>("");
  const [submitted, setSubmitted] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string>("");
  const [assignedSaleId, setAssignedSaleId] = useState<string | null>(null);
  const [copiedSaleId, setCopiedSaleId] = useState<boolean>(false);
  const hasSubmittedRef = useRef<boolean>(false);

  // DOM & animation refs
  const desktopCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mobileCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const comunaComboRef = useRef<HTMLDivElement | null>(null);
  const comunaInputRef = useRef<HTMLInputElement | null>(null);

  const animRef = useRef<HouseAnimState>(createHouseAnimState());
  const desktopSizeRef = useRef<CanvasSize>({ w: 500, h: 500 });
  const mobileSizeRef = useRef<CanvasSize>({ w: 320, h: 240 });
  const rafIdRef = useRef<number | null>(null);

  // Leaflet refs
  const roofMapRef = useRef<LeafletMapInstance | null>(null);
  const roofMarkerRef = useRef<LeafletMarkerInstance | null>(null);

  // Timers & slider drag refs
  const comunaDebounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const billDropTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mapInitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const step7SyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isDraggingSliderRef = useRef<boolean>(false);

  const updateState = useCallback(
    (updater: (prev: CotizadorState) => CotizadorState) => {
      setState((prev) => {
        const next = updater(prev);
        stateRef.current = next;
        return next;
      });
    },
    []
  );

  const resizeCanvases = useCallback(() => {
    const ds = resizeCanvas(desktopCanvasRef.current);
    if (ds) desktopSizeRef.current = ds;
    const ms = resizeCanvas(mobileCanvasRef.current);
    if (ms) mobileSizeRef.current = ms;
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const restoreFlag = params.get("restaurar") === "1";
    const parsed = parseCotizadorPlanFromSearch(window.location.search);
    const savedDraft = readCotizadorDraft();

    // Caso 1: Volviendo desde /financiamiento (botón "Volver al cotizador", "Cotizar con este plan" con restaurar=1, o botón Atrás del navegador)
    const shouldRestoreDraft =
      Boolean(savedDraft) &&
      (restoreFlag || (!parsed && Boolean(savedDraft?.pendingReturn)));

    if (shouldRestoreDraft && savedDraft) {
      let restoredState: CotizadorState = {
        ...INITIAL_COTIZADOR_STATE,
        ...savedDraft.state,
        step: TOTAL_STEPS,
      };

      if (parsed && !parsed.keepOriginalQuote) {
        if (parsed.system) {
          restoredState = {
            ...restoredState,
            system: parsed.system,
          };
        }
        if (parsed.billClp && parsed.billClp > 0) {
          const buyRate = getActiveTariff(
            restoredState.comuna,
            restoredState.utility,
            runtimePricingRef.current.tariffs,
          ).buyRate;
          restoredState = {
            ...restoredState,
            billMode: "clp",
            billClp: parsed.billClp,
            kwhMonth: Math.round(parsed.billClp / buyRate),
          };
        }
      }

      stateRef.current = restoredState;
      setState(restoredState);
      setComunaInputText(restoredState.comuna);
      setContactName(savedDraft.contactName);
      setContactPhone(savedDraft.contactPhone);
      setContactEmail(savedDraft.contactEmail);
      setSelectedFinancingPlan(parsed ?? savedDraft.selectedFinancingPlan);
      setStageStatus("Tu casa Panelios configurada");

      // Consumir pendingReturn para que una futura visita fresca al cotizador parta desde el Paso 1
      writeCotizadorDraft({
        ...savedDraft,
        state: restoredState,
        selectedFinancingPlan: parsed ?? savedDraft.selectedFinancingPlan,
        pendingReturn: false,
        savedAt: Date.now(),
      });

      const syncTimer = window.setTimeout(() => {
        resizeCanvases();
        const qRestored = computeQuote(restoredState, runtimePricingRef.current);
        const nowSec = performance.now() / 1000;
        syncPanelsDifferential(animRef.current, qRestored.panels, nowSec);
        syncEquipmentDifferential(
          animRef.current,
          Boolean(restoredState.system),
          qRestored.batteryModules,
          nowSec,
        );
      }, 60);

      return () => window.clearTimeout(syncTimer);
    }

    // Caso 2: Llegando desde /financiamiento "desde 0" (sin restaurar borrador):
    // parte en Paso 1 pero precarga boleta mensual (Paso 4) y solución (Paso 5) para que confirme o modifique.
    if (parsed) {
      clearCotizadorDraft();
      setSelectedFinancingPlan(parsed);
      updateState((prev) => {
        const buyRate = getActiveTariff(
          prev.comuna,
          prev.utility,
          runtimePricingRef.current.tariffs,
        ).buyRate;
        const nextBillClp =
          parsed.billClp && parsed.billClp > 0 ? parsed.billClp : prev.billClp;
        return {
          ...prev,
          system: prev.system ?? parsed.system,
          billClp: nextBillClp,
          kwhMonth:
            nextBillClp > 0 ? Math.round(nextBillClp / buyRate) : prev.kwhMonth,
        };
      });
    }
  }, [resizeCanvases, updateState]);

  const quote = useMemo(
    () => computeQuote(state, runtimePricing),
    [state, runtimePricing]
  );
  const financingPreview = useMemo(() => {
    if (!showPricesToClient || quote.totalCostClp <= 0 || state.billClp <= 0) {
      return null;
    }
    const mode = selectedFinancingPlan?.paymentMode ?? "cuotas";
    const bankId = selectedFinancingPlan?.bankId ?? "santander";
    const installments =
      selectedFinancingPlan?.installments ??
      (bankId === "otros-bancos" ? 24 : 48);
    const downPaymentPct =
      mode === "cuotas" ? (selectedFinancingPlan?.downPaymentPct ?? 0) : 0;

    return computeFinancingSimulation({
      paymentMode: mode,
      bankId,
      installments,
      projectAmountClp: quote.totalCostClp,
      downPaymentPct,
      monthlyBillClp: state.billClp,
    });
  }, [
    showPricesToClient,
    quote.totalCostClp,
    state.billClp,
    selectedFinancingPlan,
  ]);

  const financingSimulatorHref = useMemo(() => {
    if (!financingPreview) return "/financiamiento#simulador-financiamiento";
    return buildFinanciamientoSimulatorHref({
      system: state.system ?? "On-Grid",
      projectAmountClp: quote.totalCostClp,
      monthlyBillClp: state.billClp,
      paymentMode: financingPreview.paymentMode,
      bankId: financingPreview.bank.id,
      installments: financingPreview.installments,
      downPaymentPct: financingPreview.downPaymentPct,
      fromCotizador: true,
    });
  }, [financingPreview, state.system, quote.totalCostClp, state.billClp]);

  const handleOpenFinancingSimulator = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
        return;
      }
      e.preventDefault();
      writeCotizadorDraft({
        state: { ...stateRef.current, step: TOTAL_STEPS },
        contactName,
        contactPhone,
        contactEmail,
        selectedFinancingPlan,
        pendingReturn: true,
        savedAt: Date.now(),
      });
      router.push(financingSimulatorHref);
    },
    [
      contactEmail,
      contactName,
      contactPhone,
      financingSimulatorHref,
      router,
      selectedFinancingPlan,
    ],
  );
  const filteredComunas = useMemo(
    () => filterComunas(comunaQuery),
    [comunaQuery]
  );

  const isNoGrid = state.utility === "Sin conexión";
  const multiUtilityOptions = MULTI_UTILITY_COMUNAS[state.comuna];
  const hasMultiUtility = Boolean(
    multiUtilityOptions && multiUtilityOptions.length > 1
  );
  const pct = Math.round((state.step / TOTAL_STEPS) * 100);
  const canProceed = canProceedStep(state);

  const initMap = useCallback(() => {
    if (roofMapRef.current) return;
    const L = typeof window !== "undefined" ? window.L : undefined;
    if (!L) return;

    const cur = stateRef.current;
    const map = L.map("roofMap", { zoomControl: true }).setView(
      [cur.lat, cur.lng],
      17
    );
    L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      {
        attribution: "Esri World Imagery",
        maxZoom: 19,
      }
    ).addTo(map);

    const pinIcon = L.divIcon({
      className: "panelios-pin",
      html: '<div style="width:20px;height:20px;border-radius:50%;background:#f59e0b;border:3px solid #ffffff;box-shadow:0 4px 12px rgba(0,0,0,0.45);"></div>',
      iconSize: [20, 20],
      iconAnchor: [10, 10],
    });

    const marker = L.marker([cur.lat, cur.lng], {
      draggable: true,
      icon: pinIcon,
    }).addTo(map);

    const updateCoords = (latlng: LeafletLatLng) => {
      setCoordsPrecision(4);
      updateState((prev) => ({ ...prev, lat: latlng.lat, lng: latlng.lng }));
    };

    marker.on("dragend", () => updateCoords(marker.getLatLng()));
    map.on("click", (e: LeafletClickEvent) => {
      marker.setLatLng(e.latlng);
      updateCoords(e.latlng);
    });

    roofMapRef.current = map;
    roofMarkerRef.current = marker;
  }, [updateState]);

  const handleLeafletLoad = useCallback(() => {
    if (stateRef.current.step === 2) {
      initMap();
      roofMapRef.current?.invalidateSize();
    }
  }, [initMap]);

  const schedulePanelDropAfterRelease = useCallback(
    (snapshot: CotizadorState) => {
      if (billDropTimerRef.current) {
        clearTimeout(billDropTimerRef.current);
      }
      const q = computeQuote(snapshot, runtimePricingRef.current);
      setStageStatus(
        q.panels > 0
          ? `Calculando ${q.panels} paneles...`
          : "Ajusta tu gasto mensual para ver paneles"
      );
      billDropTimerRef.current = setTimeout(() => {
        const qNow = computeQuote(stateRef.current, runtimePricingRef.current);
        syncPanelsDifferential(
          animRef.current,
          qNow.panels,
          performance.now() / 1000
        );
        setStageStatus(
          qNow.panels > 0
            ? `${qNow.panels} paneles (${qNow.panelWatts}W+) en tu techo`
            : "Sin paneles asignados"
        );
      }, 500);
    },
    []
  );

  // Canvas animation loop, resize listener, document outside-click & full cleanup on unmount
  useEffect(() => {
    if (siteAccess !== "allow") {
      return;
    }

    resizeCanvases();

    const animate = (now: number) => {
      const sec = now / 1000;
      const cur = stateRef.current;
      const q = computeQuote(cur, runtimePricingRef.current);
      const renderConfig = {
        roof: cur.roof,
        isFullBlack: q.isFullBlack,
        blackRoofApplied: q.blackRoofApplied,
      };
      renderHouseOn(
        desktopCanvasRef.current,
        desktopSizeRef.current,
        sec,
        renderConfig,
        animRef.current
      );
      if (cur.step === TOTAL_STEPS) {
        renderHouseOn(
          mobileCanvasRef.current,
          mobileSizeRef.current,
          sec,
          renderConfig,
          animRef.current
        );
      }
      rafIdRef.current = window.requestAnimationFrame(animate);
    };

    rafIdRef.current = window.requestAnimationFrame(animate);

    const handleResize = () => {
      resizeCanvases();
    };

    const handleDocumentClick = (e: MouseEvent) => {
      if (
        comunaComboRef.current &&
        e.target instanceof Node &&
        !comunaComboRef.current.contains(e.target)
      ) {
        setComunaDropdownOpen(false);
      }
    };

    const handleGlobalPointerUp = () => {
      if (isDraggingSliderRef.current) {
        isDraggingSliderRef.current = false;
        schedulePanelDropAfterRelease(stateRef.current);
      }
    };

    window.addEventListener("resize", handleResize);
    document.addEventListener("click", handleDocumentClick);
    window.addEventListener("pointerup", handleGlobalPointerUp);
    window.addEventListener("mouseup", handleGlobalPointerUp);
    window.addEventListener("touchend", handleGlobalPointerUp);

    return () => {
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      if (comunaDebounceTimerRef.current) {
        clearTimeout(comunaDebounceTimerRef.current);
        comunaDebounceTimerRef.current = null;
      }
      if (billDropTimerRef.current) {
        clearTimeout(billDropTimerRef.current);
        billDropTimerRef.current = null;
      }
      if (mapInitTimerRef.current) {
        clearTimeout(mapInitTimerRef.current);
        mapInitTimerRef.current = null;
      }
      if (step7SyncTimerRef.current) {
        clearTimeout(step7SyncTimerRef.current);
        step7SyncTimerRef.current = null;
      }
      window.removeEventListener("resize", handleResize);
      document.removeEventListener("click", handleDocumentClick);
      window.removeEventListener("pointerup", handleGlobalPointerUp);
      window.removeEventListener("mouseup", handleGlobalPointerUp);
      window.removeEventListener("touchend", handleGlobalPointerUp);
      if (roofMapRef.current) {
        roofMapRef.current.remove();
        roofMapRef.current = null;
        roofMarkerRef.current = null;
      }
    };
  }, [resizeCanvases, schedulePanelDropAfterRelease, siteAccess]);

  const goToStep = useCallback(
    (n: number) => {
      const nextStep = Math.max(1, Math.min(TOTAL_STEPS, n));
      const nextState: CotizadorState = {
        ...stateRef.current,
        step: nextStep,
      };
      stateRef.current = nextState;
      setState(nextState);

      if (nextStep === 2) {
        if (mapInitTimerRef.current) clearTimeout(mapInitTimerRef.current);
        mapInitTimerRef.current = setTimeout(() => {
          initMap();
          roofMapRef.current?.invalidateSize();
        }, 80);
      }

      if (nextStep === 4) {
        const q4 = computeQuote(nextState, runtimePricingRef.current);
        setStageStatus(
          q4.panels > 0
            ? `${q4.panels} paneles en tu techo`
            : "Mueve la barra de gasto mensual para instalar paneles"
        );
      }

      if (nextStep === 7) {
        setStageStatus("Tu casa Panelios configurada");
        if (step7SyncTimerRef.current) clearTimeout(step7SyncTimerRef.current);
        step7SyncTimerRef.current = setTimeout(() => {
          resizeCanvases();
          const cur = stateRef.current;
          const q7 = computeQuote(cur, runtimePricingRef.current);
          const nowSec = performance.now() / 1000;
          syncPanelsDifferential(animRef.current, q7.panels, nowSec);
          syncEquipmentDifferential(
            animRef.current,
            Boolean(cur.system),
            q7.batteryModules,
            nowSec
          );
        }, 60);
      }
    },
    [initMap, resizeCanvases]
  );

  // Step 1 handler
  const handleSelectOwner = (owner: OwnerType) => {
    updateState((prev) => ({ ...prev, owner }));
    setStageStatus(
      owner === "tenant"
        ? "Requiere autorización del dueño"
        : "Propiedad verificada"
    );
  };

  // Step 2 handlers
  const handleComunaInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setComunaInputText(val);
    if (comunaDebounceTimerRef.current) {
      clearTimeout(comunaDebounceTimerRef.current);
    }
    comunaDebounceTimerRef.current = setTimeout(() => {
      setComunaQuery(val);
      setComunaDropdownOpen(true);
    }, 300);
  };

  const handleComunaInputFocus = () => {
    setComunaQuery("");
    setComunaDropdownOpen(true);
  };

  const handleComunaToggle = () => {
    if (comunaDropdownOpen) {
      setComunaDropdownOpen(false);
    } else {
      setComunaQuery("");
      setComunaDropdownOpen(true);
      comunaInputRef.current?.focus();
    }
  };

  const handleSelectComuna = (c: ComunaOption) => {
    setComunaInputText(c.name);
    setComunaDropdownOpen(false);
    setCoordsPrecision(4);

    updateState((prev) => {
      const multi = MULTI_UTILITY_COMUNAS[c.name];
      let nextUtility: UtilityKey | null = prev.utility;
      if (multi && multi.length > 1) {
        if (
          prev.utility !== "Sin conexión" &&
          (!prev.utility || !multi.includes(prev.utility))
        ) {
          nextUtility = null;
        }
      } else if (prev.utility !== "Sin conexión") {
        nextUtility = getDefaultUtilityForComuna(c.name);
      }

      return {
        ...prev,
        comuna: c.name,
        lat: c.lat,
        lng: c.lng,
        pinConfirmed: false,
        utility: nextUtility,
      };
    });

    if (roofMapRef.current && roofMarkerRef.current) {
      roofMapRef.current.flyTo([c.lat, c.lng], 16, { duration: 0.9 });
      roofMarkerRef.current.setLatLng([c.lat, c.lng]);
    }
  };

  const handleSelectUtilityChip = (uKey: UtilityKey) => {
    updateState((prev) => ({
      ...prev,
      utility: uKey,
    }));
  };

  const geocodeAddress = async () => {
    const raw = stateRef.current.address.trim();
    updateState((prev) => ({ ...prev, address: raw }));
    if (!raw) {
      setAddrStatus({
        color: "#64748b",
        text: "Escribe una dirección (ej. calle y número) para buscarla en el mapa.",
      });
      return;
    }

    const comunaQueryPart =
      stateRef.current.comuna !== "Otra comuna"
        ? `${stateRef.current.comuna}, `
        : "";
    const query = `${raw}, ${comunaQueryPart}Chile`;

    setAddrStatus({
      color: "#64748b",
      text: "Buscando dirección en el mapa satelital...",
    });

    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=cl&q=${encodeURIComponent(
        query
      )}`;
      const resp = await fetch(url, { headers: { Accept: "application/json" } });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data: unknown = await resp.json();
      if (
        Array.isArray(data) &&
        data.length > 0 &&
        typeof data[0] === "object" &&
        data[0] !== null &&
        "lat" in data[0] &&
        "lon" in data[0]
      ) {
        const first = data[0] as { lat: string; lon: string };
        const lat = parseFloat(first.lat);
        const lng = parseFloat(first.lon);
        setCoordsPrecision(5);
        updateState((prev) => ({ ...prev, lat, lng, pinConfirmed: false }));
        if (roofMapRef.current && roofMarkerRef.current) {
          roofMapRef.current.flyTo([lat, lng], 18, { duration: 1.1 });
          roofMarkerRef.current.setLatLng([lat, lng]);
        }
        setAddrStatus({
          color: "#059669",
          text: "✓ Dirección ubicada. Ajusta el pin exactamente sobre tu techo.",
        });
      } else {
        setAddrStatus({
          color: "#d97706",
          text: "No encontramos esa dirección exacta; prueba agregando la calle o mueve el pin manualmente.",
        });
      }
    } catch {
      setAddrStatus({
        color: "#d97706",
        text: "No se pudo consultar el buscador automático; puedes mover el pin directo en el mapa.",
      });
    }
  };

  // Step 3 handler
  const handleSelectRoof = (roofId: RoofType) => {
    const nextState: CotizadorState = {
      ...stateRef.current,
      roof: roofId,
    };
    stateRef.current = nextState;
    setState(nextState);

    const nowSec = performance.now() / 1000;
    triggerRoofInstall(animRef.current, nowSec);
    if (animRef.current.displayedPanelCount > 0) {
      syncPanelsDifferential(
        animRef.current,
        computeQuote(nextState, runtimePricingRef.current).panels,
        nowSec
      );
    }
    setStageStatus(`Instalando techo de ${ROOF_NAMES[roofId].toLowerCase()}`);
  };

  // Step 4 & 5 handlers
  const handleSelectSystem = useCallback((sys: SystemType) => {
    const nextState: CotizadorState = {
      ...stateRef.current,
      system: sys,
    };
    stateRef.current = nextState;
    setState(nextState);

    const qNext = computeQuote(nextState, runtimePricingRef.current);
    syncEquipmentDifferential(
      animRef.current,
      true,
      qNext.batteryModules,
      performance.now() / 1000
    );
    setStageStatus(
      sys === "On-Grid"
        ? "Inversor On-Grid añadido al muro"
        : `Inversor ${sys} + batería instalados`
    );
  }, []);

  const handleToggleNoGrid = () => {
    const cur = stateRef.current;
    const turningOn = cur.utility !== "Sin conexión";
    if (turningOn) {
      const nextState: CotizadorState = {
        ...cur,
        utility: "Sin conexión",
        system: "Off-Grid",
      };
      stateRef.current = nextState;
      setState(nextState);

      const qNext = computeQuote(nextState, runtimePricingRef.current);
      syncEquipmentDifferential(
        animRef.current,
        true,
        qNext.batteryModules,
        performance.now() / 1000
      );
      setStageStatus("Inversor Off-Grid + batería instalados");
    } else {
      const nextUtility = resolveUtilityOnDisableNoGrid(cur.comuna);
      updateState((prev) => ({
        ...prev,
        utility: nextUtility,
      }));
    }
  };

  const handleSwitchBillMode = (mode: "clp" | "kwh") => {
    updateState((prev) => ({ ...prev, billMode: mode }));
  };

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (billDropTimerRef.current) {
      clearTimeout(billDropTimerRef.current);
      billDropTimerRef.current = null;
    }
    const val = Number(e.target.value);
    const cur = stateRef.current;
    const buyRate = getActiveTariff(
      cur.comuna,
      cur.utility,
      runtimePricingRef.current.tariffs
    ).buyRate;
    const converted = convertBillOnSliderInput(cur.billMode, val, buyRate);
    const nextState: CotizadorState = {
      ...cur,
      billClp: converted.billClp,
      kwhMonth: converted.kwhMonth,
    };
    stateRef.current = nextState;
    setState(nextState);

    if (!isDraggingSliderRef.current) {
      schedulePanelDropAfterRelease(nextState);
    }
  };

  const handleSliderPointerDown = () => {
    isDraggingSliderRef.current = true;
  };

  const handleSliderPointerUp = () => {
    if (isDraggingSliderRef.current) {
      isDraggingSliderRef.current = false;
      schedulePanelDropAfterRelease(stateRef.current);
    }
  };

  // Step 6 handler — registra solo la preferencia estética (sin cambiar paneles ni animar la casa 2.5D)
  const handleSelectAesthetics = (aes: number) => {
    const nextState: CotizadorState = {
      ...stateRef.current,
      aesthetics: aes,
    };
    stateRef.current = nextState;
    setState(nextState);
  };

  // Step 7 submit handler (immediate UI confirmation + silent non-blocking idempotent API call, reverting on HTTP 503)
  const handleFinalSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitError("");
    setSubmitted(true);

    if (!hasSubmittedRef.current) {
      hasSubmittedRef.current = true;
      const cur = stateRef.current;
      const qNow = computeQuote(cur, runtimePricingRef.current);
      const financingInput = selectedFinancingPlan
        ? {
            paymentMode: selectedFinancingPlan.paymentMode,
            bankId: selectedFinancingPlan.bankId,
            installments: selectedFinancingPlan.installments,
            downPaymentPct: selectedFinancingPlan.downPaymentPct,
          }
        : null;
      const payload = buildCotizacionPayload(
        cur,
        qNow,
        {
          nombre: contactName,
          telefono: contactPhone,
          email: contactEmail,
        },
        financingInput,
      );
      clearCotizadorDraft();

      if (typeof fetch === "function") {
        void fetch("/api/cotizaciones", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        })
          .then(async (resp) => {
            if (resp && resp.ok) {
              try {
                const body = (await resp.json()) as {
                  quote?: { id?: string };
                };
                if (typeof body?.quote?.id === "string" && body.quote.id.trim()) {
                  setAssignedSaleId(body.quote.id.trim());
                }
              } catch {
                // ignore parse fallback
              }
              return;
            }
            if (resp && resp.status === 503) {
              let errorMessage =
                "El cotizador no se encuentra disponible temporalmente.";
              try {
                const body = (await resp.json()) as { error?: string };
                if (typeof body?.error === "string" && body.error.trim()) {
                  errorMessage = body.error.trim();
                }
              } catch {
                // fallback to default message
              }
              hasSubmittedRef.current = false;
              setSubmitted(false);
              setSubmitError(errorMessage);
            }
          })
          .catch(() => {});
      }
    }
  };

  // Computed display strings (1:1 literal from HTML source)
  const billDisplayText =
    state.billClp <= 0
      ? state.billMode === "clp"
        ? "$0 / mes"
        : "0 kWh / mes"
      : state.billMode === "clp"
        ? `$${state.billClp.toLocaleString("es-CL")} / mes`
        : `${state.kwhMonth} kWh / mes`;

  const billEquivText =
    state.billClp <= 0
      ? "Mueve la barra para calcular tus paneles"
      : state.billMode === "clp"
        ? `≈ ${Math.round(quote.kwhNeededMonth)} kWh/mes · ${quote.panels} paneles (${quote.panelWatts}W+)`
        : `≈ $${state.billClp.toLocaleString("es-CL")}/mes · ${quote.panels} paneles (${quote.panelWatts}W+)`;

  const mobileMiniSummaryText =
    quote.panels > 0
      ? `${quote.panels} paneles · ${state.system || "Solar"}`
      : `Paso ${state.step}/${TOTAL_STEPS}`;

  const ttPanelDescText =
    quote.panels > 0
      ? `${quote.panelType} · ${quote.panels} unid. · ${quote.kwp.toFixed(2)} kWp totales`
      : `${quote.panelType} · ${quote.panelWatts}W+ por panel`;

  const ttInvDescText = state.system
    ? `${quote.inverterLabel}. Convierte la energía solar para el consumo de tu casa.`
    : "Convierte la energía solar en electricidad utilizable para tu hogar.";

  const ttBatDescText =
    quote.batteryCount > 0
      ? `${quote.batteryCount} ${quote.batteryCount === 1 ? "batería" : "baterías"} de respaldo · ${quote.batteryCount * 6} kWp para energía continua ante cortes.`
      : "Almacenamiento en muro para respaldo ante cortes en sistemas Híbrido y Off-Grid.";

  const techItems = useMemo(() => {
    const items = [
      `${quote.panels} paneles solares (${quote.panelWatts}W+)`,
      quote.inverterLabel,
    ];
    if (quote.batteryCount > 0) {
      items.push(
        `${quote.batteryCount} ${quote.batteryCount === 1 ? "batería" : "baterías"} (${quote.batteryCount * 6} kWp)`
      );
    }
    return items;
  }, [quote.panels, quote.panelWatts, quote.inverterLabel, quote.batteryCount]);

  if (siteAccess === "maintenance") {
    return <MaintenanceScreen variant="maintenance" />;
  }

  if (siteAccess === "cotizador-paused") {
    return <MaintenanceScreen variant="cotizador-paused" />;
  }

  return (
    <div className="panelios-cotizador-root">
      <link
        rel="stylesheet"
        href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
      />
      <Script
        src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"
        strategy="afterInteractive"
        onLoad={handleLeafletLoad}
      />

      <div className="app-shell">
        {/* LEFT 50% (DESKTOP): LIVE ANIMATED HOUSE BUILDER */}
        <aside
          className="house-pane"
          aria-label="Vista previa interactiva de tu casa Panelios"
        >
          <div className="pane-header">
            <Link
              href="/"
              className="brand-lockup"
              aria-label="Panelios — Volver al inicio"
            >
              <PaneliosLogo width={34} height={21} className="brand-mark" />
              <span className="brand-name">PANELIOS</span>
            </Link>

            <div className="stage-header-right">
              <div className="live-badge">
                <span className="live-dot" />
                <span id="stageStatus">{stageStatus}</span>
              </div>
              <button
                className="info-trigger stage-info-trigger"
                type="button"
                aria-label="Información de los elementos de la animación"
              >
                i
                <div
                  className="info-tooltip"
                  id="stageLegendTooltip"
                  role="tooltip"
                >
                  <div className="tt-title">Elementos de tu casa solar</div>
                  <div className="tt-row">
                    <div className="tt-thumb" aria-hidden="true">
                      <svg viewBox="0 0 48 48">
                        <polygon
                          id="ttPanelPoly"
                          points="16,9 32,16 30,39 14,32"
                          fill={quote.isFullBlack ? "#0b101b" : "#12325c"}
                          stroke={quote.isFullBlack ? "#273043" : "#e2e8f0"}
                          strokeWidth="1.6"
                          strokeLinejoin="round"
                        />
                        <line
                          id="ttPanelLine"
                          x1="24"
                          y1="12.5"
                          x2="22"
                          y2="35.5"
                          stroke={
                            quote.isFullBlack
                              ? "rgba(148,163,184,0.25)"
                              : "rgba(226,232,240,0.55)"
                          }
                          strokeWidth="1"
                        />
                      </svg>
                    </div>
                    <div>
                      <span className="tt-item-name">Paneles solares</span>
                      <span className="tt-item-desc" id="ttPanelDesc">
                        {ttPanelDescText}
                      </span>
                    </div>
                  </div>
                  <div className="tt-row">
                    <div className="tt-thumb" aria-hidden="true">
                      <svg viewBox="0 0 48 48">
                        <polygon
                          points="15,15 24,10 34,15 25,20"
                          fill="#334155"
                          stroke="rgba(15,23,42,0.35)"
                          strokeWidth="0.9"
                          strokeLinejoin="round"
                        />
                        <polygon
                          points="15,15 25,20 25,38 15,33"
                          fill="#1e293b"
                          stroke="rgba(15,23,42,0.35)"
                          strokeWidth="0.9"
                          strokeLinejoin="round"
                        />
                        <polygon
                          points="25,20 34,15 34,33 25,38"
                          fill="#0f172a"
                          stroke="rgba(15,23,42,0.35)"
                          strokeWidth="0.9"
                          strokeLinejoin="round"
                        />
                        <circle cx="29.5" cy="24.5" r="2.4" fill="#10b981" />
                      </svg>
                    </div>
                    <div>
                      <span className="tt-item-name">Inversor</span>
                      <span className="tt-item-desc" id="ttInvDesc">
                        {ttInvDescText}
                      </span>
                    </div>
                  </div>
                  <div className="tt-row">
                    <div className="tt-thumb" aria-hidden="true">
                      <svg viewBox="0 0 48 48">
                        <polygon
                          points="16,11 24,7 32,11 24,15"
                          fill="#ffffff"
                          stroke="rgba(15,23,42,0.24)"
                          strokeWidth="0.9"
                          strokeLinejoin="round"
                        />
                        <polygon
                          points="16,11 24,15 24,40 16,36"
                          fill="#e2e8f0"
                          stroke="rgba(15,23,42,0.24)"
                          strokeWidth="0.9"
                          strokeLinejoin="round"
                        />
                        <polygon
                          points="24,15 32,11 32,36 24,40"
                          fill="#cbd5e1"
                          stroke="rgba(15,23,42,0.24)"
                          strokeWidth="0.9"
                          strokeLinejoin="round"
                        />
                        <line
                          x1="28"
                          y1="18"
                          x2="28"
                          y2="33"
                          stroke="#10b981"
                          strokeWidth="2.8"
                          strokeLinecap="round"
                        />
                      </svg>
                    </div>
                    <div>
                      <span className="tt-item-name">Baterías</span>
                      <span className="tt-item-desc" id="ttBatDesc">
                        {ttBatDescText}
                      </span>
                    </div>
                  </div>
                </div>
              </button>
            </div>
          </div>

          <div className="canvas-wrap">
            <canvas
              id="houseCanvas"
              ref={desktopCanvasRef}
              aria-label="Construcción en vivo de tu casa con paneles solares"
            />
          </div>

          <div className="live-specs-bar">
            <div className="mini-spec">
              <span className="mini-spec-lbl">Sistema</span>
              <span id="specSys" className="mini-spec-val">
                {state.system || "Por definir"}
              </span>
            </div>
            <div className="mini-spec">
              <span className="mini-spec-lbl">Techo</span>
              <span id="specRoof" className="mini-spec-val">
                {state.roof ? ROOF_NAMES[state.roof] : "Base"}
              </span>
            </div>
            <div className="mini-spec">
              <span className="mini-spec-lbl">Paneles</span>
              <span id="specPanels" className="mini-spec-val">
                {quote.panels > 0
                  ? `${quote.panels} (${quote.panelWatts}W+)`
                  : "—"}
              </span>
            </div>
            <div className="mini-spec">
              <span className="mini-spec-lbl">Generación</span>
              <span id="specGen" className="mini-spec-val">
                {quote.panels > 0 ? `${quote.estKwhMonth} kWh/m` : "—"}
              </span>
            </div>
          </div>
        </aside>

        {/* RIGHT 50% (DESKTOP) / FULL WIDTH (MOBILE): STEP-BY-STEP QUESTIONNAIRE */}
        <main className="form-pane">
          <div className="mobile-brand-bar">
            <Link
              href="/"
              className="brand-lockup"
              aria-label="Panelios — Volver al inicio"
            >
              <PaneliosLogo width={34} height={21} className="brand-mark" />
              <span className="brand-name">PANELIOS</span>
            </Link>
            <span
              id="mobileMiniSummary"
              style={{ fontSize: "12px", color: "#64748b", fontWeight: 500 }}
            >
              {mobileMiniSummaryText}
            </span>
          </div>

          <div className="progress-header">
            <div className="progress-meta">
              <span id="stepCounter">
                {state.step === TOTAL_STEPS
                  ? "Resumen final"
                  : `Paso ${state.step} de ${TOTAL_STEPS}`}
              </span>
              <span id="stepPct">{`${pct}%`}</span>
            </div>
            <div className="progress-track">
              <div
                id="progressFill"
                className="progress-fill"
                style={{ width: `${pct}%` }}
              />
            </div>
            {selectedFinancingPlan ? (
              <div
                className="financing-plan-pill"
                data-testid="cotizador-financing-plan"
              >
                {selectedFinancingPlan.summaryLabel}
              </div>
            ) : null}
          </div>

          <div className="step-body">
            {/* STEP 1: Propiedad (Dueño / Tercero / Arrendatario) */}
            <section
              className={`step-screen${state.step === 1 ? " active" : ""}`}
              data-step="1"
            >
              <h1 className="q-title">
                ¿Cuál es tu relación con la propiedad?
              </h1>
              <p className="q-sub">
                Para instalar paneles solares necesitamos confirmar quién
                autoriza la intervención en el techo.
              </p>

              <div className="options-grid">
                <button
                  className={`opt-card${state.owner === "owner" ? " selected" : ""}`}
                  type="button"
                  data-owner="owner"
                  onClick={() => handleSelectOwner("owner")}
                >
                  <span className="opt-title">Soy dueño/a de la propiedad</span>
                  <span className="opt-desc">
                    Puedo autorizar la instalación y evaluación técnica.
                  </span>
                </button>
                <button
                  className={`opt-card${state.owner === "third" ? " selected" : ""}`}
                  type="button"
                  data-owner="third"
                  onClick={() => handleSelectOwner("third")}
                >
                  <span className="opt-title">
                    Estoy cotizando para un tercero
                  </span>
                  <span className="opt-desc">
                    Cotizo para un familiar, cliente o empresa propietaria.
                  </span>
                </button>
                <button
                  className={`opt-card${state.owner === "tenant" ? " selected" : ""}`}
                  type="button"
                  data-owner="tenant"
                  onClick={() => handleSelectOwner("tenant")}
                >
                  <span className="opt-title">Soy arrendatario/a</span>
                  <span className="opt-desc">
                    Arriendo la casa donde me gustaría instalar paneles.
                  </span>
                </button>
              </div>

              <div
                id="tenantNotice"
                className={`notice-box block${state.owner === "tenant" ? " visible" : ""}`}
              >
                <strong>
                  Por el momento no contamos con instalación directa para
                  arrendatarios
                </strong>
                , ya que el proyecto requiere autorización y firma del
                propietario del inmueble. Si el dueño está interesado, puedes
                seleccionar <em>&quot;Estoy cotizando para un tercero&quot;</em>{" "}
                para preparar la propuesta y compartírsela.
              </div>
            </section>

            {/* STEP 2: Ubicación (Comuna, Dirección + Pin satelital en techo) */}
            <section
              className={`step-screen${state.step === 2 ? " active" : ""}`}
              data-step="2"
            >
              <h2 className="q-title">¿Dónde está ubicada tu casa?</h2>
              <p className="q-sub">
                Indica tu comuna, dirección y mueve el pin sobre el techo de tu
                casa en la vista satelital.
              </p>

              <div className="field-row">
                <div>
                  <label className="field-label" htmlFor="comunaInput">
                    Comuna (Gran Santiago)
                  </label>
                  <div
                    id="comunaCombo"
                    ref={comunaComboRef}
                    className="comuna-combo"
                  >
                    <div className="comuna-input-wrap">
                      <input
                        id="comunaInput"
                        ref={comunaInputRef}
                        className="text-input"
                        type="text"
                        value={comunaInputText}
                        placeholder="Escribe o selecciona..."
                        autoComplete="off"
                        onChange={handleComunaInputChange}
                        onFocus={handleComunaInputFocus}
                      />
                      <button
                        id="comunaToggleBtn"
                        className="comuna-caret"
                        type="button"
                        aria-label="Mostrar comunas"
                        onClick={handleComunaToggle}
                      >
                        <svg
                          width="14"
                          height="14"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <polyline points="6 9 12 15 18 9" />
                        </svg>
                      </button>
                    </div>
                    <div
                      id="comunaDropdown"
                      className={`comuna-dropdown${comunaDropdownOpen ? " open" : ""}`}
                      role="listbox"
                      aria-label="37 comunas del Gran Santiago"
                    >
                      {filteredComunas.length === 0 ? (
                        <div className="comuna-empty">
                          No se encontraron comunas
                        </div>
                      ) : (
                        filteredComunas.map((c) => (
                          <button
                            key={c.name}
                            type="button"
                            className={`comuna-option${c.name === state.comuna ? " active" : ""}`}
                            onClick={() => handleSelectComuna(c)}
                          >
                            {c.name}
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </div>
                <div>
                  <label className="field-label" htmlFor="addressInput">
                    Dirección escrita
                  </label>
                  <div className="addr-search-row">
                    <input
                      id="addressInput"
                      className="text-input"
                      type="text"
                      value={state.address}
                      placeholder="Ej. Av. Vicuña Mackenna 8420"
                      onChange={(e) => {
                        const val = e.target.value;
                        updateState((prev) => ({ ...prev, address: val }));
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void geocodeAddress();
                        }
                      }}
                    />
                    <button
                      id="searchAddrBtn"
                      className="addr-search-btn"
                      type="button"
                      onClick={() => void geocodeAddress()}
                    >
                      Buscar
                    </button>
                  </div>
                </div>
              </div>
              <div
                id="addrStatus"
                className="addr-status"
                style={{ color: addrStatus.color }}
              >
                {addrStatus.text}
              </div>

              <div
                id="comunaUtilityWrap"
                className={`comuna-utility-wrap${hasMultiUtility ? " visible" : ""}`}
              >
                <label
                  className="field-label"
                  id="comunaUtilityPrompt"
                  style={{ marginBottom: "2px" }}
                >
                  {hasMultiUtility
                    ? `${state.comuna} tiene más de una distribuidora eléctrica. Elige cuál aparece en tu boleta:`
                    : "Tu comuna cuenta con más de una distribuidora eléctrica. ¿Cuál aparece en tu boleta?"}
                </label>
                <div id="comunaUtilityRow" className="comuna-utility-row">
                  {multiUtilityOptions?.map((uKey) => (
                    <button
                      key={uKey}
                      type="button"
                      className={`utility-chip-btn${state.utility === uKey ? " selected" : ""}`}
                      onClick={() => handleSelectUtilityChip(uKey)}
                    >
                      {runtimePricing.tariffs?.[uKey]?.name ??
                        UTILITY_TARIFFS[uKey].name}
                    </button>
                  ))}
                </div>
              </div>

              <div
                id="roofMap"
                aria-label="Mapa satelital para ubicar el pin sobre tu techo"
              />
              <div className="map-coords">
                <span>Haz clic o arrastra el pin sobre tu techo</span>
                <span id="coordsText">
                  {`${state.lat.toFixed(coordsPrecision)}, ${state.lng.toFixed(coordsPrecision)}`}
                </span>
              </div>

              <label
                htmlFor="confirmPinCheckbox"
                className={`pin-confirm-box${state.pinConfirmed ? " confirmed" : ""}`}
              >
                <input
                  id="confirmPinCheckbox"
                  type="checkbox"
                  checked={state.pinConfirmed}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    updateState((prev) => ({ ...prev, pinConfirmed: checked }));
                  }}
                />
                <span>
                  Confirmo que el pin está ubicado sobre mi casa
                </span>
              </label>
            </section>

            {/* STEP 3: Material del techo */}
            <section
              className={`step-screen${state.step === 3 ? " active" : ""}`}
              data-step="3"
            >
              <h2 className="q-title">
                ¿De qué material es el techo de tu casa?
              </h2>
              <p className="q-sub">
                Selecciona el material para instalarlo en tu casa antes de
                calcular los paneles solares.
              </p>

              <div className="options-grid cols-2">
                {ROOF_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    className={`opt-card opt-card--roof${state.roof === opt.id ? " selected" : ""}`}
                    type="button"
                    data-roof={opt.id}
                    onClick={() => handleSelectRoof(opt.id)}
                  >
                    <span className="roof-card-copy">
                      <span className="opt-title">{opt.title}</span>
                      <span className="opt-desc">{opt.desc}</span>
                    </span>
                    <span className="roof-card-thumb" aria-hidden="true">
                      <img
                        src={opt.imageSrc}
                        alt=""
                        className="roof-card-thumb-img"
                        width={84}
                        height={63}
                        loading="lazy"
                        decoding="async"
                      />
                    </span>
                  </button>
                ))}
              </div>

              <div
                id="pizarrenoNotice"
                className={`notice-box warn${state.roof === "pizarreno" ? " visible" : ""}`}
              >
                <strong>Nota técnica:</strong> Los techos de pizarreño requieren
                evaluación estructural en visita técnica para definir el anclaje
                antisísmico más seguro.
              </div>
            </section>

            {/* STEP 4: Cuenta mensual / kWh */}
            <section
              className={`step-screen${state.step === 4 ? " active" : ""}`}
              data-step="4"
            >
              <h2 className="q-title">
                ¿Cuál es tu gasto mensual de electricidad?
              </h2>
              <p className="q-sub">
                Calculamos la potencia exacta que necesitas y tu ahorro según la
                tarifa vigente de tu comuna.
              </p>

              <div className="slider-card" style={{ marginTop: 0 }}>
                <div className="mode-pills">
                  <button
                    id="modeClpBtn"
                    className={`mode-pill${state.billMode === "clp" ? " active" : ""}`}
                    type="button"
                    onClick={() => handleSwitchBillMode("clp")}
                  >
                    Cuenta en CLP
                  </button>
                  <button
                    id="modeKwhBtn"
                    className={`mode-pill${state.billMode === "kwh" ? " active" : ""}`}
                    type="button"
                    onClick={() => handleSwitchBillMode("kwh")}
                  >
                    Consumo en kWh
                  </button>
                </div>

                <div className="slider-top">
                  <span id="billDisplay" className="slider-big">
                    {billDisplayText}
                  </span>
                  <span id="billEquiv" className="slider-sub">
                    {billEquivText}
                  </span>
                </div>
                <input
                  id="billSlider"
                  type="range"
                  min={0}
                  max={state.billMode === "clp" ? 350000 : 1600}
                  step={state.billMode === "clp" ? 5000 : 25}
                  value={state.billMode === "clp" ? state.billClp : state.kwhMonth}
                  onChange={handleSliderChange}
                  onPointerDown={handleSliderPointerDown}
                  onMouseDown={handleSliderPointerDown}
                  onTouchStart={handleSliderPointerDown}
                  onPointerUp={handleSliderPointerUp}
                  onMouseUp={handleSliderPointerUp}
                  onTouchEnd={handleSliderPointerUp}
                />
              </div>

              <button
                id="noGridToggleBtn"
                className={`offgrid-toggle-btn${isNoGrid ? " active" : ""}`}
                type="button"
                onClick={handleToggleNoGrid}
              >
                <span>Donde vivo no llega conexión eléctrica (Off-Grid)</span>
                <span id="noGridToggleTag" style={{ fontSize: "0.76rem" }}>
                  {isNoGrid ? "Sí · Off-Grid" : "No"}
                </span>
              </button>

              <div
                id="offgridAutoNotice"
                className={`notice-box info${isNoGrid ? " visible" : ""}`}
              >
                Como no llega red eléctrica a tu ubicación, preseleccionamos un
                sistema <strong>Off-Grid 100% autónomo</strong> con baterías.
              </div>
            </section>

            {/* STEP 5: Tipo de sistema */}
            <section
              className={`step-screen${state.step === 5 ? " active" : ""}`}
              data-step="5"
            >
              <h2 className="q-title">¿Qué tipo de sistema solar buscas?</h2>
              <p className="q-sub">
                Al elegir Híbrido u Off-Grid sumaremos la batería inteligente y
                el inversor central en el muro de tu casa.
              </p>

              <div className="options-grid">
                <button
                  id="sysOnGrid"
                  className={`opt-card${state.system === "On-Grid" ? " selected" : ""}`}
                  type="button"
                  data-system="On-Grid"
                  disabled={isNoGrid}
                  onClick={() => {
                    if (!isNoGrid) handleSelectSystem("On-Grid");
                  }}
                >
                  <span className="opt-title">
                    On-Grid <span className="opt-tag">Máximo ahorro</span>
                  </span>
                  <span className="opt-desc">
                    Conectado a la red eléctrica para reducir tu cuenta mensual.
                    Sin baterías.
                  </span>
                </button>
                <button
                  id="sysHybrid"
                  className={`opt-card${state.system === "Híbrido" ? " selected" : ""}`}
                  type="button"
                  data-system="Híbrido"
                  onClick={() => handleSelectSystem("Híbrido")}
                >
                  <span className="opt-title">
                    Híbrido <span className="opt-tag">Oasis de luz</span>
                  </span>
                  <span className="opt-desc">
                    Ahorro diario + batería de muro con respaldo automático ante
                    cortes y sismos.
                  </span>
                </button>
                <button
                  id="sysOffGrid"
                  className={`opt-card${state.system === "Off-Grid" ? " selected" : ""}`}
                  type="button"
                  data-system="Off-Grid"
                  onClick={() => handleSelectSystem("Off-Grid")}
                >
                  <span className="opt-title">
                    Off-Grid <span className="opt-tag">Autonomía total</span>
                  </span>
                  <span className="opt-desc">
                    Independencia eléctrica total con inversor central y banco
                    de baterías.
                  </span>
                </button>
              </div>
            </section>

            {/* STEP 6: Estética (1 al 10) */}
            <section
              className={`step-screen${state.step === 6 ? " active" : ""}`}
              data-step="6"
            >
              <h2 className="q-title">
                Del 1 al 10, ¿cuánto te importa que se vea el panel solar?
              </h2>
              <p className="q-sub">
                Tu respuesta ayuda a nuestro equipo técnico a diseñar la
                disposición y canalización más discreta para tu techo.
              </p>

              <div className="slider-card">
                <div className="slider-top">
                  <span id="aesDisplay" className="slider-big">
                    {`${state.aesthetics} / 10`}
                  </span>
                </div>

                <div className="scale-row" id="scaleRow">
                  {AESTHETICS_SCALE.map((n) => (
                    <button
                      key={n}
                      className={`scale-btn${state.aesthetics === n ? " selected" : ""}`}
                      type="button"
                      data-aes={n}
                      onClick={() => handleSelectAesthetics(n)}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                <div className="scale-legend">
                  <span>1 · Priorizo solo rendimiento</span>
                  <span>10 · Máxima integración estética</span>
                </div>
              </div>
            </section>

            {/* STEP 7: Resumen final de cotización + Casa construida en móvil */}
            <section
              className={`step-screen${state.step === 7 ? " active" : ""}`}
              data-step="7"
            >
              <h2 className="q-title">Tu casa Panelios está lista</h2>
              <p className="q-sub">
                Esta es la configuración técnica estimada según tu consumo,
                techo y preferencia estética.
              </p>

              {/* Mobile-only final reveal of the constructed 2.5D house */}
              <div className="mobile-final-house">
                <canvas id="mobileHouseCanvas" ref={mobileCanvasRef} />
              </div>

              <div className="cost-banner">
                {showPricesToClient ? (
                  <>
                    <div>
                      <div className="cost-lbl">Estimación de instalación</div>
                      <div id="sumTotalCost" className="cost-val">
                        {`$${quote.totalCostClp.toLocaleString("es-CL")} CLP`}
                      </div>
                    </div>
                    <div id="sumCostDetail" className="cost-detail">
                      {`Sistema ${state.system || "On-Grid"}`}
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <div className="cost-lbl">Evaluación comercial</div>
                      <div id="sumPriceHiddenNotice" className="cost-hidden-msg">
                        El valor final se entregará tras revisión del
                        especialista
                      </div>
                    </div>
                    <div id="sumCostDetail" className="cost-detail">
                      {`Sistema ${state.system || "On-Grid"}`}
                    </div>
                  </>
                )}
              </div>

              {financingPreview ? (
                <div
                  className="financing-highlight-card"
                  data-testid="cotizador-financing-banner"
                >
                  <div className="financing-highlight-copy">
                    <div className="financing-highlight-eyebrow">
                      {selectedFinancingPlan
                        ? financingPreview.paymentMode === "transferencia"
                          ? "Plan elegido · Transferencia 75/25 (10 % dcto.)"
                          : `Plan elegido · ${financingPreview.bank.name} · ${financingPreview.installments} cuotas sin interés${financingPreview.downPaymentPct > 0 ? ` · pie ${financingPreview.downPaymentPct} %` : ""}`
                        : "Financiamiento Panelios · 48 cuotas sin interés"}
                    </div>
                    <div
                      className="financing-highlight-val"
                      data-testid="cotizador-financing-net"
                    >
                      {financingPreview.paymentMode === "transferencia"
                        ? `Total final ${formatClp(financingPreview.transferFinalTotalClp)} CLP`
                        : financingPreview.isSelfFinancing
                          ? "Desde $0 / mes"
                          : `Bajaría a solo ${formatClp(financingPreview.netMonthlyPayableClp)} / mes`}
                    </div>
                    <div className="financing-highlight-sub">
                      {financingPreview.paymentMode === "transferencia"
                        ? `Ahorras ${formatClp(financingPreview.transferDiscountClp)} · 75 % al iniciar (${formatClp(financingPreview.transferFirstMilestoneClp)}) y 25 % al finalizar.`
                        : financingPreview.isSelfFinancing
                          ? financingPreview.monthlyPositiveBalanceClp > 0
                            ? `Tus paneles cubren el 100 % de la cuota (+${formatClp(financingPreview.monthlyPositiveBalanceClp)}/mes a favor).`
                            : "Tus paneles cubren el 100 % de la cuota mensual."
                          : `Cuota ${formatClp(financingPreview.monthlyInstallmentClp)} menos tu ahorro solar (${financingPreview.savingsCoveragePct} % cubierto)${financingPreview.downPaymentPct > 0 ? ` · pie ${formatClp(financingPreview.downPaymentClp)}` : ""}.`}
                    </div>
                  </div>
                  <a
                    href={financingSimulatorHref}
                    className="financing-highlight-cta"
                    data-testid="cotizador-financing-cta"
                    onClick={handleOpenFinancingSimulator}
                  >
                    {selectedFinancingPlan ? "Cambiar plan →" : "Descubre cómo →"}
                  </a>
                </div>
              ) : null}

              <div className="summary-grid">
                <div className="sum-card">
                  <div className="sum-lbl">Tecnología</div>
                  <div id="sumTechList" className="tech-list">
                    {techItems.map((item) => (
                      <div key={item} className="sum-val">
                        {item}
                      </div>
                    ))}
                  </div>
                </div>
                <div className="sum-card">
                  <div className="sum-lbl">Ahorro mensual</div>
                  <button
                    className="info-trigger"
                    type="button"
                    aria-label="Detalle del cálculo de ahorro mensual"
                  >
                    i
                    <div
                      className="info-tooltip"
                      id="savingsCalcTooltip"
                      role="tooltip"
                    >
                      {!quote.canInject ? (
                        <>
                          <div className="tt-title">
                            Cálculo del ahorro mensual
                          </div>
                          <div className="tt-calc-line">
                            <span>Consumo mensual actual</span>
                            <span>
                              {`$${quote.billCoveredClp.toLocaleString("es-CL")}`}
                            </span>
                          </div>
                          <div className="tt-calc-line">
                            <span>Generación solar cubierta</span>
                            <span>
                              {`$${quote.billCoveredClp.toLocaleString("es-CL")}`}
                            </span>
                          </div>
                          <div className="tt-calc-line total">
                            <span>Ahorro mensual</span>
                            <span>
                              {`$${quote.monthlyBenefitClp.toLocaleString("es-CL")}`}
                            </span>
                          </div>
                          <div
                            style={{
                              marginTop: "6px",
                              color: "#cbd5e1",
                              fontSize: "0.71rem",
                            }}
                          >
                            Sistema Off-Grid autónomo (sin inyección a la red).
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="tt-title">
                            Cálculo del ahorro mensual
                          </div>
                          <div className="tt-calc-line">
                            <span>
                              {`Consumo actual (${quote.kwpNeeded.toFixed(2)} kWp)`}
                            </span>
                            <span>
                              {`$${quote.billCoveredClp.toLocaleString("es-CL")}`}
                            </span>
                          </div>
                          <div className="tt-calc-line">
                            <span>
                              {`Generación paneles (${quote.kwp.toFixed(2)} kWp)`}
                            </span>
                            <span>
                              {`$${quote.monthlyBenefitClp.toLocaleString("es-CL")}`}
                            </span>
                          </div>
                          <div className="tt-calc-line total">
                            <span>Saldo a favor mensual</span>
                            <span>
                              {`+$${quote.surplusClpMonth.toLocaleString("es-CL")}`}
                            </span>
                          </div>
                          <div
                            style={{
                              marginTop: "6px",
                              color: "#cbd5e1",
                              fontSize: "0.71rem",
                            }}
                          >
                            {`Excedente de ${quote.surplusKwp.toFixed(2)} kWp (${quote.surplusKwhMonth} kWh/mes) valorizado a $${quote.tariff.injectRate.toLocaleString("es-CL")}/kWh (${quote.tariff.name}).`}
                          </div>
                        </>
                      )}
                    </div>
                  </button>
                  <div id="sumMonthlySave" className="sum-val">
                    {`$${quote.monthlyBenefitClp.toLocaleString("es-CL")} / mes`}
                  </div>
                  <div id="sumSurplusWrap">
                    {quote.canInject && quote.surplusClpMonth > 0 ? (
                      <span className="sum-surplus-pill">
                        {`+$${quote.surplusClpMonth.toLocaleString("es-CL")} / mes a favor`}
                      </span>
                    ) : null}
                  </div>
                </div>
                <div className="sum-card">
                  <div className="sum-lbl">Ahorro anual</div>
                  <div
                    id="sumAnnualSave"
                    className="sum-val"
                    style={{ fontSize: "1.22rem", marginTop: "4px" }}
                  >
                    {`$${quote.annualSavingsClp.toLocaleString("es-CL")} / año`}
                  </div>
                </div>
                {showPricesToClient ? (
                  <div className="sum-card">
                    <div className="sum-lbl">Retorno de inversión</div>
                    <div
                      id="sumPaybackBig"
                      className="sum-val"
                      style={{ fontSize: "1.22rem", marginTop: "4px" }}
                    >
                      {quote.paybackYears > 0
                        ? formatPayback(quote.paybackYears)
                        : "—"}
                    </div>
                  </div>
                ) : (
                  <div className="sum-card">
                    <div className="sum-lbl">Potencia instalada</div>
                    <div
                      id="sumInstalledKwp"
                      className="sum-val"
                      style={{ fontSize: "1.22rem", marginTop: "4px" }}
                    >
                      {`${quote.kwp.toFixed(2)} kWp`}
                    </div>
                    <div className="sum-sub">
                      {`${quote.estKwhMonth} kWh / mes estimados`}
                    </div>
                  </div>
                )}
              </div>

              <form id="finalForm" onSubmit={handleFinalSubmit}>
                <div className="contact-grid">
                  <div>
                    <label className="field-label" htmlFor="cName">
                      Tu nombre
                    </label>
                    <input
                      id="cName"
                      className="text-input"
                      type="text"
                      placeholder="Ej. Francisca Soto"
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label className="field-label" htmlFor="cPhone">
                      WhatsApp / Teléfono
                    </label>
                    <input
                      id="cPhone"
                      className="text-input"
                      type="tel"
                      placeholder="+56 9 1234 5678"
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <div>
                  <label className="field-label" htmlFor="cEmail">
                    Correo para recibir tu cotización formal
                  </label>
                  <input
                    id="cEmail"
                    className="text-input"
                    type="email"
                    placeholder="nombre@correo.com"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    required
                  />
                </div>
                <button
                  id="submitQuoteBtn"
                  className="btn-next"
                  type="submit"
                  style={{
                    width: "100%",
                    justifyContent: "center",
                    marginTop: "14px",
                  }}
                >
                  {submitted
                    ? "✓ Solicitud enviada"
                    : "Recibir cotización formal de Panelios"}
                </button>
              </form>

              <div
                id="sentBanner"
                className={`sent-banner${submitted ? " visible" : ""}`}
              >
                ✓ ¡Cotización enviada! Un ingeniero de Panelios revisará la
                ubicación satelital de tu techo y te enviará la propuesta
                formal.
                {assignedSaleId ? (
                  <div
                    data-testid="cotizador-sale-id-box"
                    style={{
                      marginTop: "10px",
                      paddingTop: "10px",
                      borderTop: "1px solid rgba(4, 38, 43, 0.14)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "10px",
                      flexWrap: "wrap",
                    }}
                  >
                    <span>
                      Tu N° de venta único:{" "}
                      <strong data-testid="cotizador-sale-id">
                        {assignedSaleId}
                      </strong>{" "}
                      (enviamos copia de tu cotización a tu correo; guárdalo
                      para acceder a Postventa una vez instalada tu casa solar).
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          typeof navigator !== "undefined" &&
                          navigator.clipboard
                        ) {
                          void navigator.clipboard.writeText(assignedSaleId);
                        }
                        setCopiedSaleId(true);
                      }}
                      style={{
                        border: "1px solid #2a7d81",
                        background: "#ffffff",
                        color: "#04262b",
                        borderRadius: "999px",
                        padding: "5px 12px",
                        fontSize: "0.78rem",
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      {copiedSaleId ? "Copiado ✓" : "Copiar código"}
                    </button>
                  </div>
                ) : null}
              </div>

              {submitError ? (
                <div
                  id="submitErrorBanner"
                  role="alert"
                  className="notice-box block visible"
                >
                  {submitError}
                </div>
              ) : null}
            </section>
          </div>

          <div className="step-footer">
            <button
              id="backBtn"
              className="btn-back"
              type="button"
              disabled={state.step === 1}
              onClick={() => goToStep(state.step - 1)}
            >
              ← Anterior
            </button>
            <button
              id="nextBtn"
              className="btn-next"
              type="button"
              disabled={!canProceed}
              style={{
                display: state.step === TOTAL_STEPS ? "none" : "inline-flex",
              }}
              onClick={() => {
                if (canProceed) goToStep(state.step + 1);
              }}
            >
              Siguiente →
            </button>
          </div>
        </main>
      </div>
    </div>
  );
}
