"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  BarChart3,
  Bell,
  ClipboardCheck,
  Download,
  FileText,
  LogOut,
  Menu,
  SlidersHorizontal,
  Users,
  Wrench,
  X,
} from "lucide-react";
import {
  AdminAccountsView,
  type AccountActionResult,
  type CreateAdminAccountInput,
} from "@/components/AdminAccountsView";
import { AdminDashboardView } from "@/components/AdminDashboardView";
import {
  AdminFinalProposalModal,
  type FinalProposalFormPayload,
  type FinalProposalSaveResult,
} from "@/components/AdminFinalProposalModal";
import { AdminInstallationDocsModal } from "@/components/AdminInstallationDocsModal";
import { AdminInstallationsView } from "@/components/AdminInstallationsView";
import {
  formatDateTimeLocal,
  type QuoteActionResult,
} from "@/components/AdminLeadDrawer";
import { AdminLeadTimelineModal } from "@/components/AdminLeadTimeline";
import { AdminLeadsView } from "@/components/AdminLeadsView";
import {
  AdminMaintenancesView,
  type RegisterMaintenanceInput,
} from "@/components/AdminMaintenancesView";
import { AdminPeriodFilterBar } from "@/components/AdminPeriodFilterBar";
import {
  AdminPlatformView,
  type BackupDownloadResult,
  type SwitchToggleResult,
} from "@/components/AdminPlatformView";
import {
  AdminPricingView,
  type PricingSaveResult,
} from "@/components/AdminPricingView";
import { PaneliosLogo } from "@/components/PaneliosLogo";
import { getInitialsFromName } from "@/lib/admin-auth-logic";
import {
  INITIAL_PERIOD_FILTER,
  filterQuotes,
  filterQuotesByPeriod,
  formatPeriodLabel,
  getAvailableYears,
  isFinalInstallationRecord,
  isPeriodFilterActive,
  isQuoteEligibleForPostventa,
  resolvePeriodSelection,
} from "@/lib/admin-quotes-logic";
import type {
  AdminAccountStatus,
  AuditEntry,
  EditableUtilityTariffs,
  InstallationStage,
  LeadStatus,
  NormalizedQuote,
  PeriodFilter,
  PlatformConfig,
  PlatformSwitches,
  PricingConfig,
  PublicAdminAccount,
  QuoteFilters,
} from "@/lib/admin-types";
import type {
  MaintenanceRecord,
  MaintenanceStatus,
} from "@/lib/postventa-logic";
import { subscribeToCrmRealtime } from "@/lib/supabase-browser";
import type {
  CrmRealtimeConnectionState,
  CrmRealtimeEvent,
} from "@/lib/supabase-realtime-contract";
import "./admin-panel.css";

export type AdminViewId =
  | "dashboard"
  | "leads"
  | "installations"
  | "maintenances"
  | "admins"
  | "pricing"
  | "platform";

export interface AdminPanelAppProps {
  user: PublicAdminAccount;
  initialQuotes: NormalizedQuote[];
  initialMaintenances?: MaintenanceRecord[];
  initialConfig: PlatformConfig;
  initialAccounts?: PublicAdminAccount[];
  initialAudit?: AuditEntry[];
}

interface ViewMeta {
  title: string;
  subtitle: string;
}

const VIEW_META: Readonly<Record<AdminViewId, ViewMeta>> = {
  dashboard: {
    title: "Resumen y estadísticas",
    subtitle:
      "Indicadores comerciales, demanda por comuna y distribución de soluciones reales.",
  },
  leads: {
    title: "Base de cotizaciones",
    subtitle:
      "Seguimiento comercial, filtros en vivo, detalle técnico y notas internas.",
  },
  installations: {
    title: "Instalaciones",
    subtitle:
      "Cotizaciones finales aprobadas, proyectos manuales boca a boca y exportación a PDF oficial con sello de agua.",
  },
  maintenances: {
    title: "Mantenciones y postventa",
    subtitle:
      "Solicitudes de mantención recibidas desde /postventa, agendamiento y registro de visitas realizadas.",
  },
  admins: {
    title: "Administradores y roles",
    subtitle:
      "Gestión de cuentas internas y control de acceso para Admin y Super Admin.",
  },
  pricing: {
    title: "Precios y tarifas",
    subtitle:
      "Parámetros comerciales y tarifas eléctricas vigentes aplicadas al cotizador.",
  },
  platform: {
    title: "Auditoría y plataforma",
    subtitle:
      "Interruptores globales en vivo, respaldo de datos e historial de actividad.",
  },
};

const EMPTY_CSV_MESSAGE =
  "No hay cotizaciones para exportar con los filtros actuales";

const INITIAL_QUOTE_FILTERS: QuoteFilters = {
  query: "",
  sistema: "Todas",
  techo: "Todos",
  status: "Todos",
};

interface FeedbackBanner {
  tone: "info" | "error";
  message: string;
}

interface LiveNoticeBanner {
  kind: "quote" | "maintenance";
  message: string;
  targetView: AdminViewId;
}

const FALLBACK_POLL_INTERVAL_MS = 30_000;

function buildExportUrl(
  activeView: AdminViewId,
  filters: QuoteFilters,
  period: PeriodFilter,
): string {
  const params = new URLSearchParams();

  if (period.year !== "all") {
    params.set("year", String(period.year));
    if (period.month !== "all") {
      params.set("month", String(period.month));
    }
  }

  if (activeView === "leads") {
    if (filters.query && filters.query.trim()) {
      params.set("q", filters.query.trim());
    }
    if (filters.sistema && filters.sistema !== "Todas") {
      params.set("system", filters.sistema);
    }
    if (filters.techo && filters.techo !== "Todos") {
      params.set("roof", filters.techo);
    }
    if (filters.status && filters.status !== "Todos") {
      params.set("status", filters.status);
    }
  }

  const qs = params.toString();
  return qs
    ? `/api/admin/cotizaciones/export?${qs}`
    : "/api/admin/cotizaciones/export";
}

function extractDownloadFilename(
  contentDisposition: string | null,
  fallback: string,
): string {
  if (!contentDisposition) return fallback;
  const match = /filename="?([^";]+)"?/i.exec(contentDisposition);
  return match?.[1]?.trim() || fallback;
}

export function AdminPanelApp({
  user,
  initialQuotes,
  initialMaintenances = [],
  initialConfig,
  initialAccounts = [],
  initialAudit = [],
}: AdminPanelAppProps) {
  const router = useRouter();
  const isSuperAdmin = user.role === "Super Admin";

  const [activeView, setActiveView] = useState<AdminViewId>("dashboard");
  const [quotes, setQuotes] = useState<NormalizedQuote[]>(initialQuotes);
  const [maintenances, setMaintenances] =
    useState<MaintenanceRecord[]>(initialMaintenances);
  const [pendingMaintenanceIds, setPendingMaintenanceIds] = useState<
    Set<string>
  >(() => new Set());
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>(
    INITIAL_PERIOD_FILTER,
  );
  const [quoteFilters, setQuoteFilters] =
    useState<QuoteFilters>(INITIAL_QUOTE_FILTERS);
  const [pendingStatusIds, setPendingStatusIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [pendingStageIds, setPendingStageIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [exportingPdfId, setExportingPdfId] = useState<string | null>(null);
  const [proposalModalMode, setProposalModalMode] = useState<
    "edit" | "create" | null
  >(null);
  const [proposalTargetQuoteId, setProposalTargetQuoteId] = useState<
    string | null
  >(null);
  const [installTimelineQuoteId, setInstallTimelineQuoteId] = useState<
    string | null
  >(null);
  const [installTimelineSeenAtOnOpen, setInstallTimelineSeenAtOnOpen] =
    useState<string | null>(null);
  const [installDocsQuoteId, setInstallDocsQuoteId] = useState<string | null>(
    null,
  );
  const [config, setConfig] = useState<PlatformConfig>(initialConfig);
  const [accounts, setAccounts] = useState<PublicAdminAccount[]>(
    isSuperAdmin ? initialAccounts : [],
  );
  const [audit, setAudit] = useState<AuditEntry[]>(
    isSuperAdmin ? initialAudit : [],
  );
  const [pendingAccountIds, setPendingAccountIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [pendingSwitchKeys, setPendingSwitchKeys] = useState<
    Set<keyof PlatformSwitches>
  >(() => new Set());
  const [isDownloadingBackup, setIsDownloadingBackup] = useState(false);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isExportingCsv, setIsExportingCsv] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null);
  const [realtimeState, setRealtimeState] =
    useState<CrmRealtimeConnectionState>("fallback");
  const [liveNotice, setLiveNotice] = useState<LiveNoticeBanner | null>(null);
  const [unreadQuotesCount, setUnreadQuotesCount] = useState(0);
  const [unreadMaintenancesCount, setUnreadMaintenancesCount] = useState(0);

  const activeViewRef = useRef<AdminViewId>(activeView);
  const knownQuoteIdsRef = useRef<Set<string>>(
    new Set(initialQuotes.map((item) => item.id)),
  );
  const knownMaintenanceIdsRef = useRef<Set<string>>(
    new Set(initialMaintenances.map((item) => item.id)),
  );

  useEffect(() => {
    activeViewRef.current = activeView;
  }, [activeView]);

  useEffect(() => {
    knownQuoteIdsRef.current = new Set(quotes.map((item) => item.id));
  }, [quotes]);

  useEffect(() => {
    knownMaintenanceIdsRef.current = new Set(
      maintenances.map((item) => item.id),
    );
  }, [maintenances]);

  const availableYears = useMemo(() => getAvailableYears(quotes), [quotes]);
  const closedQuotes = useMemo(
    () => quotes.filter(isQuoteEligibleForPostventa),
    [quotes],
  );
  const pendingMaintenancesCount = useMemo(
    () => maintenances.filter((item) => item.status === "Solicitada").length,
    [maintenances],
  );
  const periodQuotes = useMemo(
    () => filterQuotesByPeriod(quotes, periodFilter),
    [quotes, periodFilter],
  );
  const newQuotesCount = useMemo(
    () => periodQuotes.filter((item) => item.status === "Nuevo").length,
    [periodQuotes],
  );
  const activeInstallationsCount = useMemo(
    () =>
      quotes.filter(
        (item) =>
          isFinalInstallationRecord(item) &&
          item.finalProposal?.stage !== "Instalada",
      ).length,
    [quotes],
  );
  const proposalTargetQuote = useMemo(
    () =>
      proposalTargetQuoteId
        ? (quotes.find((item) => item.id === proposalTargetQuoteId) ?? null)
        : null,
    [quotes, proposalTargetQuoteId],
  );
  const installTimelineQuote = useMemo(
    () =>
      installTimelineQuoteId
        ? (quotes.find((item) => item.id === installTimelineQuoteId) ?? null)
        : null,
    [quotes, installTimelineQuoteId],
  );
  const installDocsQuote = useMemo(
    () =>
      installDocsQuoteId
        ? (quotes.find((item) => item.id === installDocsQuoteId) ?? null)
        : null,
    [quotes, installDocsQuoteId],
  );
  const isPeriodActive = isPeriodFilterActive(periodFilter);
  const periodLabel = isPeriodActive ? formatPeriodLabel(periodFilter) : null;

  function handleYearChange(nextYear: number | "all") {
    setPeriodFilter((prev) => resolvePeriodSelection(prev, { year: nextYear }));
  }

  function handleMonthChange(nextMonth: number | "all") {
    setPeriodFilter((prev) =>
      resolvePeriodSelection(prev, { month: nextMonth }),
    );
  }

  function handleResetPeriod() {
    setPeriodFilter(INITIAL_PERIOD_FILTER);
  }

  function handleResetAllFilters() {
    setQuoteFilters(INITIAL_QUOTE_FILTERS);
    setPeriodFilter(INITIAL_PERIOD_FILTER);
  }

  async function handleSaveInstalledAt(
    quoteId: string,
    installedAt: string | null,
  ): Promise<QuoteActionResult> {
    try {
      const response = await fetch(
        `/api/admin/cotizaciones/${encodeURIComponent(quoteId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ installedAt }),
        },
      );
      if (response.status === 401) {
        router.push("/ingresar");
        router.refresh();
        return { ok: false, error: "Tu sesión expiró." };
      }
      const payload = (await response.json()) as {
        ok?: boolean;
        quote?: NormalizedQuote;
        error?: string;
      };
      if (!response.ok || !payload.ok || !payload.quote) {
        return {
          ok: false,
          error: payload.error ?? "No se pudo guardar la fecha de instalación.",
        };
      }
      setQuotes((prev) =>
        prev.map((item) => (item.id === quoteId ? payload.quote! : item)),
      );
      void refreshAudit();
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: "Error de conexión al guardar la fecha de instalación.",
      };
    }
  }

  async function handleUpdateMaintenanceStatus(
    maintenanceId: string,
    nextStatus: MaintenanceStatus,
  ): Promise<QuoteActionResult> {
    setPendingMaintenanceIds((prev) => new Set(prev).add(maintenanceId));
    try {
      const response = await fetch(
        `/api/admin/mantenciones/${encodeURIComponent(maintenanceId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: nextStatus }),
        },
      );
      if (response.status === 401) {
        router.push("/ingresar");
        router.refresh();
        return { ok: false, error: "Tu sesión expiró." };
      }
      const payload = (await response.json()) as {
        ok?: boolean;
        maintenance?: MaintenanceRecord;
        error?: string;
      };
      if (!response.ok || !payload.ok || !payload.maintenance) {
        setFeedback({
          tone: "error",
          message:
            payload.error ?? "No se pudo actualizar el estado de la mantención.",
        });
        return { ok: false, error: payload.error };
      }
      setMaintenances((prev) =>
        prev.map((item) =>
          item.id === maintenanceId ? payload.maintenance! : item,
        ),
      );
      setFeedback({
        tone: "info",
        message: `Mantención ${maintenanceId} actualizada a "${nextStatus}".`,
      });
      void refreshAudit();
      return { ok: true };
    } catch {
      const error = "Error de conexión al actualizar la mantención.";
      setFeedback({ tone: "error", message: error });
      return { ok: false, error };
    } finally {
      setPendingMaintenanceIds((prev) => {
        const next = new Set(prev);
        next.delete(maintenanceId);
        return next;
      });
    }
  }

  async function handleCreateMaintenance(
    input: RegisterMaintenanceInput,
  ): Promise<QuoteActionResult> {
    try {
      const response = await fetch("/api/admin/mantenciones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      if (response.status === 401) {
        router.push("/ingresar");
        router.refresh();
        return { ok: false, error: "Tu sesión expiró." };
      }
      const payload = (await response.json()) as {
        ok?: boolean;
        maintenance?: MaintenanceRecord;
        error?: string;
      };
      if (!response.ok || !payload.ok || !payload.maintenance) {
        return {
          ok: false,
          error: payload.error ?? "No se pudo registrar la mantención.",
        };
      }
      setMaintenances((prev) => [payload.maintenance!, ...prev]);
      setFeedback({
        tone: "info",
        message: `Mantención ${payload.maintenance.id} registrada para ${payload.maintenance.saleId}.`,
      });
      void refreshAudit();
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: "Error de conexión al registrar la mantención.",
      };
    }
  }

  function notifyPlatformConfigUpdated(
    nextSwitches: PlatformSwitches,
    panelWatts?: number,
    fullConfig?: PlatformConfig,
  ) {
    if (typeof window === "undefined") return;
    window.dispatchEvent(
      new CustomEvent("panelios:platform-config-updated", {
        detail: {
          maintenanceMode: nextSwitches.maintenanceMode,
          cotizadorActive: nextSwitches.cotizadorActive,
          showPricesToClient: nextSwitches.showPricesToClient,
          ...(panelWatts !== undefined ? { panelWatts } : {}),
          ...(fullConfig ? { config: fullConfig } : {}),
        },
      }),
    );
    try {
      window.localStorage.setItem(
        "panelios:platform-config-sync",
        String(Date.now()),
      );
    } catch {
      // Ignorar si storage está bloqueado
    }
  }

  async function refreshAudit() {
    if (!isSuperAdmin) return;
    try {
      const response = await fetch("/api/admin/audit", { method: "GET" });
      if (!response) return;
      if (response.status === 401) {
        router.push("/ingresar");
        router.refresh();
        return;
      }
      if (!response.ok) return;
      const payload = (await response.json()) as { entries?: AuditEntry[] };
      if (Array.isArray(payload?.entries)) {
        setAudit(payload.entries);
      }
    } catch {
      // No interrumpir una operación ya confirmada si falla el refresco de auditoría
    }
  }

  const refreshQuotesFromServer = useCallback(
    async (options?: { announceNew?: boolean }) => {
      try {
        const response = await fetch("/api/cotizaciones", {
          method: "GET",
          cache: "no-store",
        });
        if (!response) return;
        if (response.status === 401) {
          router.push("/ingresar");
          router.refresh();
          return;
        }
        if (!response.ok) return;
        const payload = (await response.json()) as {
          quotes?: NormalizedQuote[];
        };
        if (!Array.isArray(payload?.quotes)) return;

        const nextQuotes = payload.quotes;
        const newItems = nextQuotes.filter(
          (item) => !knownQuoteIdsRef.current.has(item.id),
        );
        knownQuoteIdsRef.current = new Set(nextQuotes.map((item) => item.id));
        setQuotes(nextQuotes);

        if (options?.announceNew && newItems.length > 0) {
          const latest = newItems[0];
          setLiveNotice({
            kind: "quote",
            targetView: "leads",
            message:
              newItems.length === 1
                ? `Nueva cotización recibida (${latest.id}) — ${
                    latest.nombre || "Cliente Panelios"
                  }`
                : `${newItems.length} nuevas cotizaciones recibidas`,
          });
          if (activeViewRef.current !== "leads") {
            setUnreadQuotesCount((prev) => prev + newItems.length);
          }
        }
      } catch {
        // Silencioso para no interrumpir el trabajo del operador ante microcortes de red
      }
    },
    [router],
  );

  const refreshMaintenancesFromServer = useCallback(
    async (options?: { announceNew?: boolean }) => {
      try {
        const response = await fetch("/api/admin/mantenciones", {
          method: "GET",
          cache: "no-store",
        });
        if (!response) return;
        if (response.status === 401) {
          router.push("/ingresar");
          router.refresh();
          return;
        }
        if (!response.ok) return;
        const payload = (await response.json()) as {
          maintenances?: MaintenanceRecord[];
        };
        if (!Array.isArray(payload?.maintenances)) return;

        const nextMaintenances = payload.maintenances;
        const newItems = nextMaintenances.filter(
          (item) => !knownMaintenanceIdsRef.current.has(item.id),
        );
        knownMaintenanceIdsRef.current = new Set(
          nextMaintenances.map((item) => item.id),
        );
        setMaintenances(nextMaintenances);

        if (options?.announceNew && newItems.length > 0) {
          const latest = newItems[0];
          setLiveNotice({
            kind: "maintenance",
            targetView: "maintenances",
            message:
              newItems.length === 1
                ? `Nueva solicitud de ${latest.type.toLowerCase()} (${latest.saleId}) — ${
                    latest.clientName
                  }`
                : `${newItems.length} nuevas solicitudes de postventa recibidas`,
          });
          if (activeViewRef.current !== "maintenances") {
            setUnreadMaintenancesCount((prev) => prev + newItems.length);
          }
        }
      } catch {
        // Silencioso ante microcortes de red
      }
    },
    [router],
  );

  // Suscripción en vivo vía WebSockets (Supabase Realtime Broadcast sin PII)
  useEffect(() => {
    const unsubscribe = subscribeToCrmRealtime({
      onStateChange: setRealtimeState,
      onEvent: (event: CrmRealtimeEvent) => {
        if (event.type === "quote_created") {
          void refreshQuotesFromServer({ announceNew: true });
        } else if (event.type === "quote_updated") {
          void refreshQuotesFromServer({ announceNew: false });
        } else if (event.type === "maintenance_created") {
          void refreshMaintenancesFromServer({ announceNew: true });
        } else if (event.type === "maintenance_updated") {
          void refreshMaintenancesFromServer({ announceNew: false });
        }
      },
    });

    return () => {
      unsubscribe();
    };
  }, [refreshQuotesFromServer, refreshMaintenancesFromServer]);

  // Respaldo automático cada 30 s solo cuando el canal WebSocket no está disponible
  useEffect(() => {
    if (realtimeState !== "fallback") return;

    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      void refreshQuotesFromServer({ announceNew: true });
      void refreshMaintenancesFromServer({ announceNew: true });
    }, FALLBACK_POLL_INTERVAL_MS);

    return () => {
      window.clearInterval(timer);
    };
  }, [realtimeState, refreshQuotesFromServer, refreshMaintenancesFromServer]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileMenuOpen]);

  function handleSelectView(view: AdminViewId) {
    if (
      !isSuperAdmin &&
      (view === "admins" || view === "pricing" || view === "platform")
    ) {
      return;
    }
    setActiveView(view);
    setMobileMenuOpen(false);
    setFeedback(null);
    if (view === "leads") {
      setUnreadQuotesCount(0);
    }
    if (view === "maintenances") {
      setUnreadMaintenancesCount(0);
    }
  }

  async function handleLogout() {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    setFeedback(null);

    try {
      const response = await fetch("/api/admin/auth/logout", {
        method: "POST",
      });

      if (!response.ok && response.status !== 401) {
        setFeedback({
          tone: "error",
          message:
            "No fue posible cerrar sesión en el servidor. Inténtalo nuevamente.",
        });
        setIsLoggingOut(false);
        return;
      }

      router.push("/ingresar");
      router.refresh();
    } catch {
      setFeedback({
        tone: "error",
        message:
          "No fue posible conectar con el servidor para cerrar sesión. Inténtalo nuevamente.",
      });
      setIsLoggingOut(false);
    }
  }

  async function handleExportCsv() {
    if (isExportingCsv) return;

    const visibleQuotes =
      activeView === "leads"
        ? filterQuotes(periodQuotes, quoteFilters)
        : periodQuotes;

    if (visibleQuotes.length === 0) {
      setFeedback({
        tone: "info",
        message: EMPTY_CSV_MESSAGE,
      });
      return;
    }

    setIsExportingCsv(true);
    setFeedback(null);

    try {
      const response = await fetch(
        buildExportUrl(activeView, quoteFilters, periodFilter),
        {
          method: "GET",
        },
      );

      if (response.status === 401) {
        router.push("/ingresar");
        router.refresh();
        return;
      }

      if (!response.ok) {
        let errorMessage =
          "No fue posible exportar las cotizaciones. Inténtalo nuevamente.";
        try {
          const payload = (await response.json()) as { error?: string };
          if (payload?.error) errorMessage = payload.error;
        } catch {
          // Mantener mensaje por defecto
        }
        setFeedback({
          tone: response.status === 409 ? "info" : "error",
          message: errorMessage,
        });
        return;
      }

      const blob = await response.blob();
      const filename = extractDownloadFilename(
        response.headers.get("Content-Disposition"),
        "panelios-cotizaciones.csv",
      );

      if (
        typeof window !== "undefined" &&
        typeof window.URL?.createObjectURL === "function"
      ) {
        const objectUrl = window.URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = objectUrl;
        anchor.download = filename;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        window.URL.revokeObjectURL(objectUrl);
      }

      setFeedback({
        tone: "info",
        message: `Se exportaron ${visibleQuotes.length} ${
          visibleQuotes.length === 1 ? "cotización" : "cotizaciones"
        } en CSV.`,
      });
      void refreshAudit();
    } catch {
      setFeedback({
        tone: "error",
        message:
          "Error de conexión al exportar el archivo CSV. Inténtalo nuevamente.",
      });
    } finally {
      setIsExportingCsv(false);
    }
  }

  async function handleUpdateQuoteStatus(
    quoteId: string,
    nextStatus: LeadStatus,
    options?: { silentBanner?: boolean },
  ): Promise<QuoteActionResult> {
    const existing = quotes.find((q) => q.id === quoteId);
    if (!existing) {
      return { ok: false, error: "Cotización no encontrada." };
    }

    const previousStatus = existing.status;
    if (previousStatus === nextStatus) {
      return { ok: true };
    }

    // Actualización optimista para feedback inmediato en tabla, drawer y dashboard
    setQuotes((prev) =>
      prev.map((q) => (q.id === quoteId ? { ...q, status: nextStatus } : q)),
    );
    setPendingStatusIds((prev) => {
      const next = new Set(prev);
      next.add(quoteId);
      return next;
    });
    if (!options?.silentBanner) {
      setFeedback(null);
    }

    try {
      const response = await fetch(
        `/api/admin/cotizaciones/${encodeURIComponent(quoteId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: nextStatus }),
        },
      );

      if (response.status === 401) {
        setQuotes((prev) =>
          prev.map((q) =>
            q.id === quoteId ? { ...q, status: previousStatus } : q,
          ),
        );
        router.push("/ingresar");
        router.refresh();
        return { ok: false, error: "Tu sesión ha expirado." };
      }

      if (!response.ok) {
        let errorMessage =
          "No fue posible actualizar el estado comercial. Se revirtió al último valor confirmado.";
        try {
          const payload = (await response.json()) as { error?: string };
          if (payload?.error) errorMessage = payload.error;
        } catch {
          // Mantener mensaje por defecto
        }

        setQuotes((prev) =>
          prev.map((q) =>
            q.id === quoteId ? { ...q, status: previousStatus } : q,
          ),
        );
        if (!options?.silentBanner) {
          setFeedback({ tone: "error", message: errorMessage });
        }
        return { ok: false, error: errorMessage };
      }

      let syncedQuote: NormalizedQuote | null = null;
      try {
        const payload = (await response.json()) as { quote?: NormalizedQuote };
        if (payload?.quote) syncedQuote = payload.quote;
      } catch {
        // Mantener valor optimista si no viene cuerpo JSON
      }

      if (syncedQuote) {
        const confirmed = syncedQuote;
        setQuotes((prev) =>
          prev.map((q) => (q.id === quoteId ? confirmed : q)),
        );
      }

      if (!options?.silentBanner) {
        setFeedback({
          tone: "info",
          message: `Estado de ${quoteId} actualizado a "${nextStatus}".`,
        });
      }
      void refreshAudit();
      return { ok: true };
    } catch {
      const errorMessage =
        "Error de conexión al guardar el estado comercial. Se revirtió al último valor confirmado.";
      setQuotes((prev) =>
        prev.map((q) =>
          q.id === quoteId ? { ...q, status: previousStatus } : q,
        ),
      );
      if (!options?.silentBanner) {
        setFeedback({ tone: "error", message: errorMessage });
      }
      return { ok: false, error: errorMessage };
    } finally {
      setPendingStatusIds((prev) => {
        const next = new Set(prev);
        next.delete(quoteId);
        return next;
      });
    }
  }

  async function handleSaveQuoteNotes(
    quoteId: string,
    notes: string,
  ): Promise<QuoteActionResult> {
    try {
      const response = await fetch(
        `/api/admin/cotizaciones/${encodeURIComponent(quoteId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ notes }),
        },
      );

      if (response.status === 401) {
        router.push("/ingresar");
        router.refresh();
        return { ok: false, error: "Tu sesión ha expirado." };
      }

      if (!response.ok) {
        let errorMessage =
          "No fue posible guardar la nota interna. Tu texto fue conservado.";
        try {
          const payload = (await response.json()) as { error?: string };
          if (payload?.error) errorMessage = payload.error;
        } catch {
          // Mantener mensaje por defecto
        }
        return { ok: false, error: errorMessage };
      }

      let syncedQuote: NormalizedQuote | null = null;
      try {
        const payload = (await response.json()) as { quote?: NormalizedQuote };
        if (payload?.quote) syncedQuote = payload.quote;
      } catch {
        // Respaldo con texto local guardado
      }

      setQuotes((prev) =>
        prev.map((q) =>
          q.id === quoteId ? (syncedQuote ?? { ...q, notes }) : q,
        ),
      );
      void refreshAudit();
      return { ok: true };
    } catch {
      return {
        ok: false,
        error:
          "Error de conexión al guardar la nota interna. Tu texto fue conservado.",
      };
    }
  }

  async function handleAddQuoteNote(
    quoteId: string,
    noteText: string,
  ): Promise<QuoteActionResult> {
    try {
      const response = await fetch(
        `/api/admin/cotizaciones/${encodeURIComponent(quoteId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ addNote: noteText }),
        },
      );

      if (response.status === 401) {
        router.push("/ingresar");
        router.refresh();
        return { ok: false, error: "Tu sesión ha expirado." };
      }

      const payload = (await response.json().catch(() => null)) as {
        ok?: boolean;
        quote?: NormalizedQuote;
        error?: string;
      } | null;

      if (!response.ok || !payload?.ok || !payload.quote) {
        return {
          ok: false,
          error:
            payload?.error ??
            "No fue posible guardar la nota interna. Tu texto fue conservado.",
        };
      }

      const confirmed = payload.quote;
      setQuotes((prev) =>
        prev.map((q) => (q.id === quoteId ? confirmed : q)),
      );
      void refreshAudit();
      return { ok: true };
    } catch {
      return {
        ok: false,
        error:
          "Error de conexión al guardar la nota interna. Tu texto fue conservado.",
      };
    }
  }

  async function handleDeleteQuoteNote(
    quoteId: string,
    noteId: string,
  ): Promise<QuoteActionResult> {
    try {
      const response = await fetch(
        `/api/admin/cotizaciones/${encodeURIComponent(quoteId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ deleteNoteId: noteId }),
        },
      );

      if (response.status === 401) {
        router.push("/ingresar");
        router.refresh();
        return { ok: false, error: "Tu sesión ha expirado." };
      }

      const payload = (await response.json().catch(() => null)) as {
        ok?: boolean;
        quote?: NormalizedQuote;
        error?: string;
      } | null;

      if (!response.ok || !payload?.ok || !payload.quote) {
        return {
          ok: false,
          error: payload?.error ?? "No fue posible eliminar la nota interna.",
        };
      }

      const confirmed = payload.quote;
      setQuotes((prev) =>
        prev.map((q) => (q.id === quoteId ? confirmed : q)),
      );
      void refreshAudit();
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: "Error de conexión al eliminar la nota interna.",
      };
    }
  }

  async function handleLogWhatsappContact(
    quoteId: string,
  ): Promise<QuoteActionResult> {
    try {
      const response = await fetch(
        `/api/admin/cotizaciones/${encodeURIComponent(quoteId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ logWhatsappContact: true }),
        },
      );

      if (response.status === 401) {
        router.push("/ingresar");
        router.refresh();
        return { ok: false, error: "Tu sesión ha expirado." };
      }

      const payload = (await response.json().catch(() => null)) as {
        ok?: boolean;
        quote?: NormalizedQuote;
        error?: string;
      } | null;

      if (!response.ok || !payload?.ok || !payload.quote) {
        return {
          ok: false,
          error:
            payload?.error ??
            "No fue posible registrar el contacto por WhatsApp.",
        };
      }

      const confirmed = payload.quote;
      setQuotes((prev) =>
        prev.map((q) => (q.id === quoteId ? confirmed : q)),
      );
      void refreshAudit();
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: "Error de conexión al registrar el contacto por WhatsApp.",
      };
    }
  }

  async function handleMarkTimelineSeen(quoteId: string): Promise<void> {
    const nowIso = new Date().toISOString();
    // Actualización optimista inmediata para apagar el badge del usuario actual
    setQuotes((prev) =>
      prev.map((q) =>
        q.id === quoteId
          ? {
              ...q,
              timelineSeenBy: {
                ...(q.timelineSeenBy ?? {}),
                [user.id]: nowIso,
              },
            }
          : q,
      ),
    );

    try {
      const response = await fetch(
        `/api/admin/cotizaciones/${encodeURIComponent(quoteId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ markTimelineSeen: true }),
        },
      );
      if (!response) return;
      if (response.status === 401) {
        router.push("/ingresar");
        router.refresh();
        return;
      }
      if (!response.ok) return;
      const payload = (await response.json().catch(() => null)) as {
        ok?: boolean;
        quote?: NormalizedQuote;
      } | null;
      if (payload?.ok && payload.quote) {
        const confirmed = payload.quote;
        setQuotes((prev) =>
          prev.map((q) => (q.id === quoteId ? confirmed : q)),
        );
      }
    } catch {
      // Silencioso: no interrumpir la lectura de la bitácora ante un microcorte
    }
  }

  function handleOpenEditProposalModal(quote: NormalizedQuote) {
    setProposalTargetQuoteId(quote.id);
    setProposalModalMode("edit");
  }

  function handleOpenCreateManualModal() {
    setProposalTargetQuoteId(null);
    setProposalModalMode("create");
  }

  function handleCloseProposalModal() {
    setProposalModalMode(null);
    setProposalTargetQuoteId(null);
  }

  async function submitFinalProposalAction(
    quoteId: string,
    payload: FinalProposalFormPayload,
    action: "draft" | "generate",
  ): Promise<FinalProposalSaveResult> {
    try {
      const response = await fetch(
        `/api/admin/instalaciones/${encodeURIComponent(quoteId)}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...payload, action }),
        },
      );

      if (response.status === 401) {
        router.push("/ingresar");
        router.refresh();
        return { ok: false, error: "Tu sesión ha expirado." };
      }

      const body = (await response.json().catch(() => null)) as {
        ok?: boolean;
        quote?: NormalizedQuote;
        error?: string;
      } | null;

      if (!response.ok || !body?.ok || !body.quote) {
        return {
          ok: false,
          error:
            body?.error ??
            (action === "draft"
              ? "No fue posible guardar el avance. Inténtalo nuevamente."
              : "No fue posible generar la cotización final. Inténtalo nuevamente."),
        };
      }

      const saved = body.quote;
      setQuotes((prev) => prev.map((q) => (q.id === quoteId ? saved : q)));
      setFeedback({
        tone: "info",
        message:
          action === "generate"
            ? `Cotización final ${saved.id} generada, marcada como Cerrado y disponible en Instalaciones.`
            : saved.finalProposal?.status === "final"
              ? `Cambios guardados en la cotización final ${saved.id}.`
              : `Borrador de cotización final guardado para ${saved.id}.`,
      });
      void refreshAudit();
      return { ok: true, quote: saved };
    } catch {
      return {
        ok: false,
        error:
          action === "draft"
            ? "Error de conexión al guardar el avance."
            : "Error de conexión al generar la cotización final.",
      };
    }
  }

  async function handleSaveProposalDraft(
    quoteId: string,
    payload: FinalProposalFormPayload,
  ): Promise<FinalProposalSaveResult> {
    return submitFinalProposalAction(quoteId, payload, "draft");
  }

  async function handleGenerateFinalProposal(
    quoteId: string,
    payload: FinalProposalFormPayload,
  ): Promise<FinalProposalSaveResult> {
    return submitFinalProposalAction(quoteId, payload, "generate");
  }

  async function handleCreateManualInstallation(
    payload: FinalProposalFormPayload,
  ): Promise<FinalProposalSaveResult> {
    try {
      const response = await fetch("/api/admin/instalaciones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (response.status === 401) {
        router.push("/ingresar");
        router.refresh();
        return { ok: false, error: "Tu sesión ha expirado." };
      }

      const body = (await response.json().catch(() => null)) as {
        ok?: boolean;
        quote?: NormalizedQuote;
        error?: string;
      } | null;

      if (!response.ok || !body?.ok || !body.quote) {
        return {
          ok: false,
          error:
            body?.error ??
            "No fue posible crear el documento de instalación.",
        };
      }

      const created = body.quote;
      knownQuoteIdsRef.current.add(created.id);
      setQuotes((prev) => [created, ...prev]);
      setFeedback({
        tone: "info",
        message: `Documento creado con N° de venta ${created.id}. Ya puedes exportar su PDF con sello de agua.`,
      });
      void refreshAudit();
      return { ok: true, quote: created };
    } catch {
      return {
        ok: false,
        error: "Error de conexión al crear el documento de instalación.",
      };
    }
  }

  async function handleUpdateInstallationStage(
    quoteId: string,
    nextStage: InstallationStage,
  ): Promise<void> {
    const existing = quotes.find((q) => q.id === quoteId);
    if (!existing?.finalProposal || existing.finalProposal.stage === nextStage) {
      return;
    }

    const previousStage = existing.finalProposal.stage;
    setQuotes((prev) =>
      prev.map((q) =>
        q.id === quoteId && q.finalProposal
          ? {
              ...q,
              status: nextStage === "Instalada" ? "Cerrado" : q.status,
              finalProposal: { ...q.finalProposal, stage: nextStage },
            }
          : q,
      ),
    );
    setPendingStageIds((prev) => new Set(prev).add(quoteId));

    try {
      const response = await fetch(
        `/api/admin/instalaciones/${encodeURIComponent(quoteId)}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ stage: nextStage }),
        },
      );
      if (response.status === 401) {
        router.push("/ingresar");
        router.refresh();
        return;
      }
      const body = (await response.json().catch(() => null)) as {
        ok?: boolean;
        quote?: NormalizedQuote;
        error?: string;
      } | null;
      if (!response.ok || !body?.ok || !body.quote) {
        setQuotes((prev) =>
          prev.map((q) =>
            q.id === quoteId && q.finalProposal
              ? {
                  ...q,
                  status: existing.status,
                  finalProposal: { ...q.finalProposal, stage: previousStage },
                }
              : q,
          ),
        );
        setFeedback({
          tone: "error",
          message:
            body?.error ?? "No se pudo actualizar la etapa de instalación.",
        });
        return;
      }

      const confirmed = body.quote;
      setQuotes((prev) => prev.map((q) => (q.id === quoteId ? confirmed : q)));
      setFeedback({
        tone: "info",
        message:
          nextStage === "Instalada"
            ? `Proyecto ${quoteId} marcado como Instalada (venta cerrada y habilitada en /postventa).`
            : `Etapa de ${quoteId} actualizada a "${nextStage}".`,
      });
      void refreshAudit();
    } catch {
      setQuotes((prev) =>
        prev.map((q) =>
          q.id === quoteId && q.finalProposal
            ? {
                ...q,
                status: existing.status,
                finalProposal: { ...q.finalProposal, stage: previousStage },
              }
            : q,
        ),
      );
      setFeedback({
        tone: "error",
        message: "Error de conexión al actualizar la etapa de instalación.",
      });
    } finally {
      setPendingStageIds((prev) => {
        const next = new Set(prev);
        next.delete(quoteId);
        return next;
      });
    }
  }

  async function handleExportInstallationPdf(quoteId: string): Promise<void> {
    if (exportingPdfId) return;
    setExportingPdfId(quoteId);
    setFeedback(null);

    try {
      const response = await fetch(
        `/api/admin/instalaciones/${encodeURIComponent(quoteId)}/pdf`,
        { method: "GET" },
      );

      if (response.status === 401) {
        router.push("/ingresar");
        router.refresh();
        return;
      }

      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        setFeedback({
          tone: "error",
          message:
            body?.error ??
            "No fue posible generar el PDF de propuesta final.",
        });
        return;
      }

      const blob = await response.blob();
      const filename = extractDownloadFilename(
        response.headers.get("Content-Disposition"),
        `Panelios-Propuesta-Final-${quoteId}.pdf`,
      );

      if (
        typeof window !== "undefined" &&
        typeof window.URL?.createObjectURL === "function"
      ) {
        const objectUrl = window.URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = objectUrl;
        anchor.download = filename;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        window.URL.revokeObjectURL(objectUrl);
      }

      setFeedback({
        tone: "info",
        message: `PDF oficial ${filename} descargado con sello de agua Panelios.`,
      });
      void refreshAudit();
    } catch {
      setFeedback({
        tone: "error",
        message: "Error de conexión al exportar el PDF.",
      });
    } finally {
      setExportingPdfId(null);
    }
  }

  function handleOpenInstallTimeline(quoteId: string) {
    const target = quotes.find((q) => q.id === quoteId) ?? null;
    const prevSeenAt = target?.timelineSeenBy?.[user.id] ?? null;
    setInstallTimelineSeenAtOnOpen(prevSeenAt);
    setInstallTimelineQuoteId(quoteId);
    if (target) {
      void handleMarkTimelineSeen(quoteId);
    }
  }

  function handleOpenInstallDocuments(quoteId: string) {
    setInstallDocsQuoteId(quoteId);
  }

  function handleInstallDocumentsQuoteUpdated(updated: NormalizedQuote) {
    setQuotes((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item)),
    );
    void refreshAudit();
  }

  async function handleCreateAccount(
    input: CreateAdminAccountInput,
  ): Promise<AccountActionResult> {
    if (!isSuperAdmin) {
      return { ok: false, error: "Acceso denegado." };
    }

    try {
      const response = await fetch("/api/admin/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });

      if (response.status === 401) {
        router.push("/ingresar");
        router.refresh();
        return { ok: false, error: "Tu sesión ha expirado." };
      }

      let payload: {
        ok?: boolean;
        account?: PublicAdminAccount;
        error?: string;
        errors?: Record<string, string>;
      } | null = null;
      try {
        payload = (await response.json()) as {
          ok?: boolean;
          account?: PublicAdminAccount;
          error?: string;
          errors?: Record<string, string>;
        };
      } catch {
        payload = null;
      }

      if (!response.ok || !payload?.ok || !payload.account) {
        return {
          ok: false,
          error:
            payload?.error ??
            "No fue posible crear la cuenta administradora. Inténtalo nuevamente.",
          errors: payload?.errors,
        };
      }

      const created = payload.account;
      setAccounts((prev) => [...prev, created]);
      void refreshAudit();
      return { ok: true };
    } catch {
      return {
        ok: false,
        error:
          "Error de conexión al crear la cuenta administradora. Tus datos fueron conservados.",
      };
    }
  }

  async function handleUpdateAccountStatus(
    accountId: string,
    nextStatus: AdminAccountStatus,
  ): Promise<AccountActionResult> {
    if (!isSuperAdmin) {
      return { ok: false, error: "Acceso denegado." };
    }

    setPendingAccountIds((prev) => {
      const next = new Set(prev);
      next.add(accountId);
      return next;
    });

    try {
      const response = await fetch(
        `/api/admin/accounts/${encodeURIComponent(accountId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: nextStatus }),
        },
      );

      if (response.status === 401) {
        router.push("/ingresar");
        router.refresh();
        return { ok: false, error: "Tu sesión ha expirado." };
      }

      let payload: {
        ok?: boolean;
        account?: PublicAdminAccount;
        error?: string;
      } | null = null;
      try {
        payload = (await response.json()) as {
          ok?: boolean;
          account?: PublicAdminAccount;
          error?: string;
        };
      } catch {
        payload = null;
      }

      if (!response.ok || !payload?.ok) {
        return {
          ok: false,
          error:
            payload?.error ??
            "No fue posible actualizar el estado de la cuenta administradora.",
        };
      }

      const updatedAccount = payload.account;
      setAccounts((prev) =>
        prev.map((acc) =>
          acc.id === accountId
            ? (updatedAccount ?? { ...acc, status: nextStatus })
            : acc,
        ),
      );
      void refreshAudit();
      return { ok: true };
    } catch {
      return {
        ok: false,
        error:
          "Error de conexión al actualizar el estado de la cuenta. Inténtalo nuevamente.",
      };
    } finally {
      setPendingAccountIds((prev) => {
        const next = new Set(prev);
        next.delete(accountId);
        return next;
      });
    }
  }

  async function handleRevokeAccount(
    accountId: string,
  ): Promise<AccountActionResult> {
    if (!isSuperAdmin) {
      return { ok: false, error: "Acceso denegado." };
    }

    setPendingAccountIds((prev) => {
      const next = new Set(prev);
      next.add(accountId);
      return next;
    });

    try {
      const response = await fetch(
        `/api/admin/accounts/${encodeURIComponent(accountId)}`,
        {
          method: "DELETE",
        },
      );

      if (response.status === 401) {
        router.push("/ingresar");
        router.refresh();
        return { ok: false, error: "Tu sesión ha expirado." };
      }

      let payload: { ok?: boolean; error?: string } | null = null;
      try {
        payload = (await response.json()) as { ok?: boolean; error?: string };
      } catch {
        payload = null;
      }

      if (!response.ok || !payload?.ok) {
        return {
          ok: false,
          error:
            payload?.error ??
            "No fue posible revocar la cuenta administradora. Inténtalo nuevamente.",
        };
      }

      setAccounts((prev) => prev.filter((acc) => acc.id !== accountId));
      void refreshAudit();
      return { ok: true };
    } catch {
      return {
        ok: false,
        error:
          "Error de conexión al revocar la cuenta administradora. Inténtalo nuevamente.",
      };
    } finally {
      setPendingAccountIds((prev) => {
        const next = new Set(prev);
        next.delete(accountId);
        return next;
      });
    }
  }

  async function handleSavePricingAndTariffs(payload: {
    pricing: PricingConfig;
    tariffs: EditableUtilityTariffs;
  }): Promise<PricingSaveResult> {
    if (!isSuperAdmin) {
      return { ok: false, error: "Acceso denegado." };
    }

    try {
      const response = await fetch("/api/admin/platform-config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (response.status === 401) {
        router.push("/ingresar");
        router.refresh();
        return { ok: false, error: "Tu sesión ha expirado." };
      }

      let body: {
        ok?: boolean;
        config?: PlatformConfig;
        error?: string;
        errors?: Record<string, string>;
      } | null = null;
      try {
        body = (await response.json()) as {
          ok?: boolean;
          config?: PlatformConfig;
          error?: string;
          errors?: Record<string, string>;
        };
      } catch {
        body = null;
      }

      if (!response.ok || !body?.ok || !body.config) {
        return {
          ok: false,
          error:
            body?.error ??
            "No fue posible guardar los precios y tarifas. Tus cambios siguen en pantalla.",
          errors: body?.errors,
        };
      }

      setConfig(body.config);
      notifyPlatformConfigUpdated(
        body.config.switches,
        body.config.pricing.panelWatts,
        body.config,
      );
      void refreshAudit();
      return { ok: true, config: body.config };
    } catch {
      return {
        ok: false,
        error:
          "Error de conexión al guardar los precios y tarifas. Tus cambios siguen en pantalla.",
      };
    }
  }

  async function handleRestorePricingDefaults(): Promise<PricingSaveResult> {
    if (!isSuperAdmin) {
      return { ok: false, error: "Acceso denegado." };
    }

    try {
      const response = await fetch("/api/admin/platform-config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "restore-defaults" }),
      });

      if (response.status === 401) {
        router.push("/ingresar");
        router.refresh();
        return { ok: false, error: "Tu sesión ha expirado." };
      }

      let body: {
        ok?: boolean;
        config?: PlatformConfig;
        error?: string;
      } | null = null;
      try {
        body = (await response.json()) as {
          ok?: boolean;
          config?: PlatformConfig;
          error?: string;
        };
      } catch {
        body = null;
      }

      if (!response.ok || !body?.ok || !body.config) {
        return {
          ok: false,
          error:
            body?.error ??
            "No fue posible restaurar los valores por defecto. Inténtalo nuevamente.",
        };
      }

      setConfig(body.config);
      notifyPlatformConfigUpdated(
        body.config.switches,
        body.config.pricing.panelWatts,
        body.config,
      );
      void refreshAudit();
      return { ok: true, config: body.config };
    } catch {
      return {
        ok: false,
        error:
          "Error de conexión al restaurar los valores por defecto. Inténtalo nuevamente.",
      };
    }
  }

  async function handleTogglePlatformSwitch(
    key: keyof PlatformSwitches,
    nextValue: boolean,
  ): Promise<SwitchToggleResult> {
    if (!isSuperAdmin) {
      return { ok: false, error: "Acceso denegado." };
    }

    const previousValue = config.switches[key];

    // Actualización optimista con reversión garantizada ante fallo (CL-10)
    setConfig((prev) => ({
      ...prev,
      switches: {
        ...prev.switches,
        [key]: nextValue,
      },
    }));
    setPendingSwitchKeys((prev) => {
      const next = new Set(prev);
      next.add(key);
      return next;
    });

    try {
      const response = await fetch("/api/admin/platform-config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ switches: { [key]: nextValue } }),
      });

      if (response.status === 401) {
        setConfig((prev) => ({
          ...prev,
          switches: {
            ...prev.switches,
            [key]: previousValue,
          },
        }));
        router.push("/ingresar");
        router.refresh();
        return { ok: false, error: "Tu sesión ha expirado." };
      }

      let body: {
        ok?: boolean;
        config?: PlatformConfig;
        error?: string;
      } | null = null;
      try {
        body = (await response.json()) as {
          ok?: boolean;
          config?: PlatformConfig;
          error?: string;
        };
      } catch {
        body = null;
      }

      if (!response.ok || !body?.ok) {
        setConfig((prev) => ({
          ...prev,
          switches: {
            ...prev.switches,
            [key]: previousValue,
          },
        }));
        return {
          ok: false,
          error:
            body?.error ??
            "No fue posible actualizar el interruptor. Se revirtió al último estado confirmado.",
        };
      }

      const savedConfig: PlatformConfig = body.config ?? {
        ...config,
        switches: {
          ...config.switches,
          [key]: nextValue,
        },
      };

      setConfig(savedConfig);
      notifyPlatformConfigUpdated(savedConfig.switches);
      void refreshAudit();
      return { ok: true, config: savedConfig };
    } catch {
      setConfig((prev) => ({
        ...prev,
        switches: {
          ...prev.switches,
          [key]: previousValue,
        },
      }));
      return {
        ok: false,
        error:
          "Error de conexión al guardar el interruptor. Se revirtió al último estado confirmado.",
      };
    } finally {
      setPendingSwitchKeys((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    }
  }

  async function handleDownloadBackup(): Promise<BackupDownloadResult> {
    if (!isSuperAdmin || isDownloadingBackup) {
      return { ok: false, error: "Acceso denegado." };
    }

    setIsDownloadingBackup(true);

    try {
      const response = await fetch("/api/admin/backup", { method: "GET" });

      if (response.status === 401) {
        router.push("/ingresar");
        router.refresh();
        return { ok: false, error: "Tu sesión ha expirado." };
      }

      if (!response.ok) {
        let errorMessage =
          "No fue posible descargar el respaldo JSON. Inténtalo nuevamente.";
        try {
          const payload = (await response.json()) as { error?: string };
          if (payload?.error) errorMessage = payload.error;
        } catch {
          // Mantener mensaje por defecto
        }
        return { ok: false, error: errorMessage };
      }

      const blob = await response.blob();
      const filename = extractDownloadFilename(
        response.headers.get("Content-Disposition"),
        "panelios-respaldo.json",
      );

      if (
        typeof window !== "undefined" &&
        typeof window.URL?.createObjectURL === "function"
      ) {
        const objectUrl = window.URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = objectUrl;
        anchor.download = filename;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        window.URL.revokeObjectURL(objectUrl);
      }

      void refreshAudit();
      return { ok: true, filename };
    } catch {
      return {
        ok: false,
        error:
          "Error de conexión al descargar el respaldo JSON. Inténtalo nuevamente.",
      };
    } finally {
      setIsDownloadingBackup(false);
    }
  }

  const initials = getInitialsFromName(user.name);
  const currentMeta = VIEW_META[activeView];
  const isCommercialView = activeView === "dashboard" || activeView === "leads";

  return (
    <div
      className="pnl-admin-shell"
      data-admin-authenticated="true"
      data-admin-role={user.role}
    >
      {/* Barra superior móvil (<= 900 px) */}
      <div className="pnl-admin-mobile-bar">
        <span className="pnl-admin-mobile-brand">PANELIOS</span>
        <button
          type="button"
          className="pnl-admin-mobile-toggle"
          aria-label={
            mobileMenuOpen
              ? "Cerrar menú de navegación"
              : "Abrir menú de navegación"
          }
          aria-expanded={mobileMenuOpen}
          aria-controls="pnl-admin-sidebar"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
        >
          {mobileMenuOpen ? (
            <X size={20} aria-hidden="true" />
          ) : (
            <Menu size={20} aria-hidden="true" />
          )}
        </button>
      </div>

      {mobileMenuOpen && (
        <div
          className="pnl-admin-backdrop"
          aria-hidden="true"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar carbono (#0c1317) */}
      <aside
        id="pnl-admin-sidebar"
        className={`pnl-admin-sidebar${mobileMenuOpen ? " is-open" : ""}`}
        data-admin-sidebar="carbon"
      >
        <div className="pnl-admin-sidebar-top">
          <div className="pnl-admin-brand-row">
            <div className="pnl-admin-brand">
              <PaneliosLogo
                width={34}
                height={21}
                className="pnl-admin-brand-logo"
              />
              <span className="pnl-admin-brand-wordmark">PANELIOS</span>
            </div>
            <button
              type="button"
              className="pnl-admin-sidebar-close"
              aria-label="Cerrar menú lateral"
              onClick={() => setMobileMenuOpen(false)}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          <nav
            className="pnl-admin-nav"
            aria-label="Navegación del panel"
          >
            <div className="pnl-admin-nav-group">
              <p className="pnl-admin-nav-group-label">Operación comercial</p>

              <button
                type="button"
                className={`pnl-admin-nav-btn${
                  activeView === "dashboard" ? " is-active" : ""
                }`}
                aria-current={activeView === "dashboard" ? "page" : undefined}
                onClick={() => handleSelectView("dashboard")}
              >
                <span className="pnl-admin-nav-btn-main">
                  <BarChart3 size={18} aria-hidden="true" />
                  <span className="pnl-admin-nav-btn-label">
                    Resumen y estadísticas
                  </span>
                </span>
              </button>

              <button
                type="button"
                className={`pnl-admin-nav-btn${
                  activeView === "leads" ? " is-active" : ""
                }`}
                aria-current={activeView === "leads" ? "page" : undefined}
                onClick={() => handleSelectView("leads")}
              >
                <span className="pnl-admin-nav-btn-main">
                  <FileText size={18} aria-hidden="true" />
                  <span className="pnl-admin-nav-btn-label">
                    Base de cotizaciones
                  </span>
                </span>
                {(unreadQuotesCount > 0 || newQuotesCount > 0) && (
                  <span
                    className={`pnl-admin-nav-count tabular-num${
                      unreadQuotesCount > 0 ? " is-unread" : ""
                    }`}
                    title={
                      unreadQuotesCount > 0
                        ? `${unreadQuotesCount} nuevas cotizaciones sin revisar`
                        : `${newQuotesCount} ${
                            newQuotesCount === 1
                              ? "cotización nueva pendiente"
                              : "cotizaciones nuevas pendientes"
                          }`
                    }
                  >
                    {unreadQuotesCount > 0
                      ? `+${unreadQuotesCount}`
                      : newQuotesCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                className={`pnl-admin-nav-btn${
                  activeView === "installations" ? " is-active" : ""
                }`}
                aria-current={
                  activeView === "installations" ? "page" : undefined
                }
                onClick={() => handleSelectView("installations")}
              >
                <span className="pnl-admin-nav-btn-main">
                  <ClipboardCheck size={18} aria-hidden="true" />
                  <span className="pnl-admin-nav-btn-label">Instalaciones</span>
                </span>
                {activeInstallationsCount > 0 && (
                  <span
                    className="pnl-admin-nav-count tabular-num"
                    title={`${activeInstallationsCount} ${
                      activeInstallationsCount === 1
                        ? "instalación en curso"
                        : "instalaciones en curso"
                    }`}
                  >
                    {activeInstallationsCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                className={`pnl-admin-nav-btn${
                  activeView === "maintenances" ? " is-active" : ""
                }`}
                aria-current={activeView === "maintenances" ? "page" : undefined}
                onClick={() => handleSelectView("maintenances")}
              >
                <span className="pnl-admin-nav-btn-main">
                  <Wrench size={18} aria-hidden="true" />
                  <span className="pnl-admin-nav-btn-label">Mantenciones</span>
                </span>
                {(unreadMaintenancesCount > 0 ||
                  pendingMaintenancesCount > 0) && (
                  <span
                    className={`pnl-admin-nav-count tabular-num${
                      unreadMaintenancesCount > 0 ? " is-unread" : ""
                    }`}
                    title={
                      unreadMaintenancesCount > 0
                        ? `${unreadMaintenancesCount} nuevas solicitudes sin revisar`
                        : `${pendingMaintenancesCount} ${
                            pendingMaintenancesCount === 1
                              ? "solicitud nueva pendiente"
                              : "solicitudes nuevas pendientes"
                          }`
                    }
                  >
                    {unreadMaintenancesCount > 0
                      ? `+${unreadMaintenancesCount}`
                      : pendingMaintenancesCount}
                  </span>
                )}
              </button>
            </div>

            {isSuperAdmin && (
              <div className="pnl-admin-nav-group">
                <p className="pnl-admin-nav-group-label">
                  Control de plataforma
                </p>

                <button
                  type="button"
                  className={`pnl-admin-nav-btn${
                    activeView === "admins" ? " is-active" : ""
                  }`}
                  aria-current={activeView === "admins" ? "page" : undefined}
                  onClick={() => handleSelectView("admins")}
                >
                  <span className="pnl-admin-nav-btn-main">
                    <Users size={18} aria-hidden="true" />
                    <span className="pnl-admin-nav-btn-label">
                      Administradores y roles
                    </span>
                  </span>
                  <span className="pnl-admin-nav-count tabular-num">
                    {accounts.length}
                  </span>
                </button>

                <button
                  type="button"
                  className={`pnl-admin-nav-btn${
                    activeView === "pricing" ? " is-active" : ""
                  }`}
                  aria-current={activeView === "pricing" ? "page" : undefined}
                  onClick={() => handleSelectView("pricing")}
                >
                  <span className="pnl-admin-nav-btn-main">
                    <SlidersHorizontal size={18} aria-hidden="true" />
                    <span className="pnl-admin-nav-btn-label">
                      Precios y tarifas
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  className={`pnl-admin-nav-btn${
                    activeView === "platform" ? " is-active" : ""
                  }`}
                  aria-current={activeView === "platform" ? "page" : undefined}
                  onClick={() => handleSelectView("platform")}
                >
                  <span className="pnl-admin-nav-btn-main">
                    <Activity size={18} aria-hidden="true" />
                    <span className="pnl-admin-nav-btn-label">
                      Auditoría y plataforma
                    </span>
                  </span>
                </button>
              </div>
            )}
          </nav>
        </div>

        <div className="pnl-admin-sidebar-footer">
          <div className="pnl-admin-user-card">
            <span className="pnl-admin-avatar" aria-hidden="true">
              {initials}
            </span>
            <div className="pnl-admin-user-meta">
              <span className="pnl-admin-user-name">{user.name}</span>
              <span
                className={`pnl-admin-role-pill ${
                  isSuperAdmin ? "is-super" : "is-admin"
                }`}
              >
                {user.role}
              </span>
            </div>
          </div>

          <button
            type="button"
            className="pnl-admin-logout-btn"
            disabled={isLoggingOut}
            aria-busy={isLoggingOut}
            onClick={handleLogout}
          >
            <LogOut size={16} aria-hidden="true" />
            <span>{isLoggingOut ? "Cerrando sesión..." : "Cerrar sesión"}</span>
          </button>
        </div>
      </aside>

      {/* Área principal de trabajo */}
      <div className="pnl-admin-workspace">
        <header className="pnl-admin-header">
          <div className="pnl-admin-header-text">
            <h1 className="pnl-admin-title">{currentMeta.title}</h1>
            <p className="pnl-admin-subtitle">{currentMeta.subtitle}</p>
          </div>

          <div className="pnl-admin-header-actions">
            <span
              className={`pnl-admin-live-badge ${
                realtimeState === "connected"
                  ? "is-connected"
                  : realtimeState === "connecting"
                    ? "is-connecting"
                    : "is-fallback"
              }`}
              data-realtime-state={realtimeState}
              title={
                realtimeState === "connected"
                  ? "Conectado en vivo por WebSocket: las nuevas cotizaciones y mantenciones aparecen automáticamente"
                  : realtimeState === "connecting"
                    ? "Estableciendo conexión en tiempo real"
                    : "Sincronización automática activa cada 30 segundos"
              }
            >
              <span className="pnl-admin-live-dot" aria-hidden="true" />
              <span>
                {realtimeState === "connected"
                  ? "En vivo"
                  : realtimeState === "connecting"
                    ? "Conectando..."
                    : "Sincronizado"}
              </span>
            </span>

            <span
              className={`pnl-admin-header-role-badge ${
                isSuperAdmin ? "is-super" : "is-admin"
              }`}
            >
              {user.role}
            </span>

            {isCommercialView && (
              <button
                type="button"
                className="pnl-admin-primary-btn"
                disabled={isExportingCsv}
                aria-busy={isExportingCsv}
                onClick={handleExportCsv}
              >
                <Download size={16} aria-hidden="true" />
                <span>{isExportingCsv ? "Exportando..." : "Exportar CSV"}</span>
              </button>
            )}
          </div>
        </header>

        <main className="pnl-admin-content">
          {liveNotice && (
            <div
              className="pnl-admin-live-notice"
              role="status"
              aria-live="polite"
            >
              <div className="pnl-admin-live-notice-main">
                <Bell size={16} aria-hidden="true" />
                <span>{liveNotice.message}</span>
              </div>
              <div className="pnl-admin-live-notice-actions">
                <button
                  type="button"
                  className="pnl-admin-live-notice-cta"
                  onClick={() => {
                    handleSelectView(liveNotice.targetView);
                    setLiveNotice(null);
                  }}
                >
                  Ver ahora
                </button>
                <button
                  type="button"
                  className="pnl-admin-feedback-close"
                  aria-label="Cerrar notificación en vivo"
                  onClick={() => setLiveNotice(null)}
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {feedback && (
            <div
              className={`pnl-admin-feedback ${
                feedback.tone === "error" ? "is-error" : "is-info"
              }`}
              role={feedback.tone === "error" ? "alert" : "status"}
              aria-live={feedback.tone === "error" ? "assertive" : "polite"}
            >
              <span>{feedback.message}</span>
              <button
                type="button"
                className="pnl-admin-feedback-close"
                aria-label="Cerrar aviso"
                onClick={() => setFeedback(null)}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          )}

          {isCommercialView && (
            <AdminPeriodFilterBar
              period={periodFilter}
              availableYears={availableYears}
              onYearChange={handleYearChange}
              onMonthChange={handleMonthChange}
              onReset={handleResetPeriod}
            />
          )}

          {activeView === "dashboard" && (
            <AdminDashboardView
              quotes={periodQuotes}
              periodLabel={periodLabel}
              totalHistoricalCount={quotes.length}
              panelWatts={config.pricing.panelWatts}
            />
          )}

          {activeView === "leads" && (
            <AdminLeadsView
              quotes={periodQuotes}
              currentUserId={user.id}
              currentUserRole={user.role}
              currentUserName={user.name}
              maintenances={maintenances}
              filters={quoteFilters}
              onFiltersChange={setQuoteFilters}
              onUpdateStatus={handleUpdateQuoteStatus}
              onSaveNotes={handleSaveQuoteNotes}
              onAddNote={handleAddQuoteNote}
              onDeleteNote={handleDeleteQuoteNote}
              onLogWhatsappContact={handleLogWhatsappContact}
              onMarkTimelineSeen={handleMarkTimelineSeen}
              onEditFinalProposal={handleOpenEditProposalModal}
              onSaveInstalledAt={handleSaveInstalledAt}
              onRegisterMaintenance={handleCreateMaintenance}
              pendingStatusIds={pendingStatusIds}
              totalHistoricalCount={quotes.length}
              periodLabel={periodLabel}
              isPeriodActive={isPeriodActive}
              onResetAllFilters={handleResetAllFilters}
            />
          )}

          {activeView === "installations" && (
            <AdminInstallationsView
              quotes={quotes}
              currentUserId={user.id}
              pendingStageIds={pendingStageIds}
              exportingPdfId={exportingPdfId}
              onOpenCreateManual={handleOpenCreateManualModal}
              onOpenEditProposal={handleOpenEditProposalModal}
              onUpdateStage={handleUpdateInstallationStage}
              onExportPdf={handleExportInstallationPdf}
              onOpenTimeline={handleOpenInstallTimeline}
              onOpenDocuments={handleOpenInstallDocuments}
            />
          )}

          {activeView === "maintenances" && (
            <AdminMaintenancesView
              maintenances={maintenances}
              closedQuotes={closedQuotes}
              pendingMaintenanceIds={pendingMaintenanceIds}
              onUpdateMaintenanceStatus={handleUpdateMaintenanceStatus}
              onCreateMaintenance={handleCreateMaintenance}
            />
          )}

          {isSuperAdmin && activeView === "admins" && (
            <AdminAccountsView
              currentUserId={user.id}
              accounts={accounts}
              pendingAccountIds={pendingAccountIds}
              onCreateAccount={handleCreateAccount}
              onUpdateAccountStatus={handleUpdateAccountStatus}
              onRevokeAccount={handleRevokeAccount}
            />
          )}

          {isSuperAdmin && activeView === "pricing" && (
            <AdminPricingView
              config={config}
              onSavePricingAndTariffs={handleSavePricingAndTariffs}
              onRestoreDefaults={handleRestorePricingDefaults}
            />
          )}

          {isSuperAdmin && activeView === "platform" && (
            <AdminPlatformView
              switches={config.switches}
              audit={audit}
              pendingSwitchKeys={pendingSwitchKeys}
              isDownloadingBackup={isDownloadingBackup}
              onToggleSwitch={handleTogglePlatformSwitch}
              onDownloadBackup={handleDownloadBackup}
            />
          )}
        </main>
      </div>

      <AdminFinalProposalModal
        mode={proposalModalMode}
        quote={proposalTargetQuote}
        defaultPanelWatts={config.pricing.panelWatts}
        onClose={handleCloseProposalModal}
        onSaveDraft={handleSaveProposalDraft}
        onGenerateFinal={handleGenerateFinalProposal}
        onCreateManual={handleCreateManualInstallation}
      />

      <AdminLeadTimelineModal
        quote={installTimelineQuote}
        currentUserId={user.id}
        currentUserRole={user.role}
        seenAtSnapshot={installTimelineSeenAtOnOpen}
        formatDateTime={formatDateTimeLocal}
        onClose={() => {
          setInstallTimelineQuoteId(null);
          setInstallTimelineSeenAtOnOpen(null);
        }}
        onAddNote={handleAddQuoteNote}
        onDeleteNote={handleDeleteQuoteNote}
        onEditFinalProposal={handleOpenEditProposalModal}
      />
      <AdminInstallationDocsModal
        quote={installDocsQuote}
        currentUserName={user.name}
        formatDateTime={formatDateTimeLocal}
        onClose={() => setInstallDocsQuoteId(null)}
        onQuoteUpdated={handleInstallDocumentsQuoteUpdated}
      />
    </div>
  );
}
