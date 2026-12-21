import type { NormalizedQuote } from "@/lib/admin-types";
import type { SystemType } from "@/lib/cotizador-logic";

export const MAINTENANCE_TYPES = [
  "Mantención Preventiva Completa",
  "Visita de Revisión Técnica",
] as const;
export type MaintenanceType = (typeof MAINTENANCE_TYPES)[number];

export const MAINTENANCE_STATUSES = [
  "Solicitada",
  "Agendada",
  "Realizada",
  "Cancelada",
] as const;
export type MaintenanceStatus = (typeof MAINTENANCE_STATUSES)[number];

export const TECHNICAL_VISIT_PRICE_CLP = 15_000;
export const TECHNICAL_VISIT_PRICE_NOTE =
  "Valor destinado únicamente a cubrir traslado técnico.";

export interface MaintenancePriceTier {
  readonly id: "tier-1" | "tier-2" | "tier-3";
  readonly minPanels: number;
  readonly maxPanels: number | null;
  readonly label: string;
  readonly priceClp: number;
}

export const MAINTENANCE_PRICE_TIERS: readonly [
  MaintenancePriceTier,
  MaintenancePriceTier,
  MaintenancePriceTier,
] = [
  {
    id: "tier-1",
    minPanels: 1,
    maxPanels: 8,
    label: "1–8 paneles",
    priceClp: 100_000,
  },
  {
    id: "tier-2",
    minPanels: 9,
    maxPanels: 14,
    label: "9–14 paneles",
    priceClp: 135_000,
  },
  {
    id: "tier-3",
    minPanels: 15,
    maxPanels: null,
    label: "15–20 paneles",
    priceClp: 170_000,
  },
] as const;

export const MAINTENANCE_MIN_PRICE_CLP = MAINTENANCE_PRICE_TIERS[0].priceClp;
export const MAINTENANCE_RECOMMENDED_INTERVAL_DAYS = 365;

export interface MaintenanceRecord {
  readonly id: string;
  readonly saleId: string;
  readonly clientName: string;
  readonly comuna: string;
  readonly sistema: SystemType;
  readonly panels: number;
  readonly type: MaintenanceType;
  readonly status: MaintenanceStatus;
  readonly estimatedPriceClp: number;
  readonly preferredDate: string | null;
  readonly clientNotes: string;
  readonly adminNotes: string;
  readonly createdAt: string;
  readonly completedAt: string | null;
}

export interface MaintenanceFilters {
  readonly query?: string;
  readonly status?: MaintenanceStatus | "Todos" | "";
  readonly type?: MaintenanceType | "Todos" | "";
}

export interface MaintenanceDashboardStats {
  readonly total: number;
  readonly pendingCount: number;
  readonly scheduledCount: number;
  readonly completedCount: number;
  readonly estimatedRevenueClp: number;
}

export interface MaintenanceHealthInfo {
  readonly status: "al-dia" | "recomendada";
  readonly label: string;
  readonly detail: string;
}

export interface PublicMaintenanceSummary {
  readonly id: string;
  readonly type: MaintenanceType;
  readonly status: MaintenanceStatus;
  readonly estimatedPriceClp: number;
  readonly preferredDate: string | null;
  readonly createdAt: string;
  readonly completedAt: string | null;
}

/**
 * Vista privada del panel /postventa/mi-sistema (protegida por cookie HttpOnly).
 * Nunca expone teléfono, correo, dirección exacta ni notas internas del admin.
 */
export interface PublicPostventaPortalRecord {
  readonly saleId: string;
  readonly clientName: string;
  readonly comuna: string;
  readonly utility: string;
  readonly techo: string;
  readonly installedAt: string | null;
  readonly sistema: SystemType;
  readonly panels: number;
  readonly panelWatts: number | null;
  readonly panelType: string | null;
  readonly kwp: number | null;
  readonly estKwhMonth: number | null;
  readonly inverterLabel: string | null;
  readonly batteryCount: number;
  readonly batteryKwh: number;
  readonly maintenancePriceClp: number;
  readonly maintenanceTierLabel: string;
  readonly technicalVisitPriceClp: number;
  readonly health: MaintenanceHealthInfo;
  readonly lastMaintenance: {
    readonly id: string;
    readonly type: MaintenanceType;
    readonly completedAt: string;
  } | null;
  readonly activeRequests: readonly PublicMaintenanceSummary[];
  readonly completedHistory: readonly PublicMaintenanceSummary[];
}

// Alfabeto sin caracteres ambiguos (sin 0, O, 1, I) · 6 caracteres (>1.000 millones de combinaciones)
const SALE_CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const SALE_CODE_LENGTH = 6;

export function normalizeSaleId(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.trim().toUpperCase();
}

export function normalizeMaintenanceTypeInput(
  raw: unknown,
): MaintenanceType | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if ((MAINTENANCE_TYPES as readonly string[]).includes(trimmed)) {
    return trimmed as MaintenanceType;
  }
  // Compatibilidad con registros antiguos
  if (trimmed === "Mantención Correctiva / Revisión técnica") {
    return "Visita de Revisión Técnica";
  }
  return null;
}

export function isValidMaintenanceType(
  value: unknown,
): value is MaintenanceType {
  return normalizeMaintenanceTypeInput(value) !== null;
}

export function isValidMaintenanceStatus(
  value: unknown,
): value is MaintenanceStatus {
  return (
    typeof value === "string" &&
    (MAINTENANCE_STATUSES as readonly string[]).includes(value)
  );
}

/**
 * Valida la segunda credencial sin cuenta: correo registrado o últimos 4 dígitos del teléfono.
 */
export function verifyPostventaSecondaryCredential(
  quote: Pick<NormalizedQuote, "email" | "telefono">,
  rawVerification: unknown,
): boolean {
  if (typeof rawVerification !== "string") return false;
  const trimmed = rawVerification.trim();
  if (!trimmed) return false;

  const quoteEmail = (quote.email ?? "").trim().toLowerCase();
  if (trimmed.includes("@")) {
    return Boolean(quoteEmail && trimmed.toLowerCase() === quoteEmail);
  }

  const inputDigits = trimmed.replace(/\D/g, "");
  const phoneDigits = (quote.telefono ?? "").replace(/\D/g, "");
  if (inputDigits.length < 4 || phoneDigits.length < 4) {
    return false;
  }

  if (inputDigits.length === 4) {
    return phoneDigits.endsWith(inputDigits);
  }

  return phoneDigits === inputDigits || phoneDigits.endsWith(inputDigits.slice(-4));
}

/**
 * Genera un número de venta único formato `PNL-XXXXXX` verificando colisiones contra existentes.
 */
export function generateUniqueSaleId(
  existingIds: Iterable<string>,
  randomBytesFn?: (size: number) => Uint8Array,
): string {
  const normalizedExisting = new Set<string>();
  for (const id of existingIds) {
    const norm = normalizeSaleId(id);
    if (norm) normalizedExisting.add(norm);
  }

  const getBytes =
    randomBytesFn ??
    ((size: number) => {
      const buf = new Uint8Array(size);
      if (
        typeof globalThis.crypto !== "undefined" &&
        typeof globalThis.crypto.getRandomValues === "function"
      ) {
        globalThis.crypto.getRandomValues(buf);
      } else {
        for (let i = 0; i < size; i++) {
          buf[i] = Math.floor(Math.random() * 256);
        }
      }
      return buf;
    });

  for (let attempt = 0; attempt < 64; attempt++) {
    const bytes = getBytes(SALE_CODE_LENGTH);
    let suffix = "";
    for (let i = 0; i < SALE_CODE_LENGTH; i++) {
      suffix += SALE_CODE_ALPHABET[bytes[i] % SALE_CODE_ALPHABET.length];
    }
    const candidate = `PNL-${suffix}`;
    if (!normalizedExisting.has(candidate)) {
      return candidate;
    }
  }

  return `PNL-${Date.now().toString(36).toUpperCase()}`;
}

export function generateUniqueMaintenanceId(
  existingIds: Iterable<string>,
  now: Date = new Date(),
): string {
  const existing = new Set<string>();
  for (const id of existingIds) {
    const trimmed = typeof id === "string" ? id.trim().toUpperCase() : "";
    if (trimmed) existing.add(trimmed);
  }

  const base = now.getTime().toString(36).toUpperCase();
  for (let attempt = 0; attempt < 32; attempt++) {
    const rand = Math.floor(Math.random() * 46656)
      .toString(36)
      .toUpperCase()
      .padStart(3, "0");
    const candidate = `MNT-${base.slice(-4)}${rand}`;
    if (!existing.has(candidate)) {
      return candidate;
    }
  }
  return `MNT-${Date.now()}`;
}

export function resolveMaintenancePriceTier(
  panels: number | null | undefined,
): MaintenancePriceTier {
  const safePanels =
    typeof panels === "number" && Number.isFinite(panels) && panels > 0
      ? Math.round(panels)
      : 1;

  if (safePanels <= 8) return MAINTENANCE_PRICE_TIERS[0];
  if (safePanels <= 14) return MAINTENANCE_PRICE_TIERS[1];
  return MAINTENANCE_PRICE_TIERS[2];
}

export function computeMaintenancePriceClp(
  panels: number | null | undefined,
): number {
  return resolveMaintenancePriceTier(panels).priceClp;
}

export function computeServicePriceClp(
  type: MaintenanceType,
  panels: number | null | undefined,
): number {
  if (type === "Visita de Revisión Técnica") {
    return TECHNICAL_VISIT_PRICE_CLP;
  }
  return computeMaintenancePriceClp(panels);
}

export function formatPostventaClp(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const formatted = Math.abs(safe)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return safe < 0 ? `-$${formatted}` : `$${formatted}`;
}

export function formatDateCL(isoOrDate: string | null | undefined): string {
  if (!isoOrDate || typeof isoOrDate !== "string") return "Por confirmar";
  const trimmed = isoOrDate.trim();
  if (!trimmed) return "Por confirmar";

  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (dateOnlyMatch) {
    return `${dateOnlyMatch[3]}-${dateOnlyMatch[2]}-${dateOnlyMatch[1]}`;
  }

  const ts = Date.parse(trimmed);
  if (!Number.isFinite(ts)) return "Por confirmar";
  const d = new Date(ts);
  const day = String(d.getUTCDate()).padStart(2, "0");
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  const year = d.getUTCFullYear();
  return `${day}-${month}-${year}`;
}

export function toDateInputValue(isoOrDate: string | null | undefined): string {
  if (!isoOrDate || typeof isoOrDate !== "string") return "";
  const trimmed = isoOrDate.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const ts = Date.parse(trimmed);
  if (!Number.isFinite(ts)) return "";
  const d = new Date(ts);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function computeMaintenanceHealth(
  installedAt: string | null | undefined,
  lastCompletedAt: string | null | undefined,
  now: Date = new Date(),
): MaintenanceHealthInfo {
  const reference = lastCompletedAt || installedAt;
  if (!reference) {
    return {
      status: "al-dia",
      label: "Sistema activo en Postventa",
      detail:
        "Recomendamos realizar una mantención preventiva cada 12 meses para preservar el rendimiento.",
    };
  }

  const refTs = Date.parse(reference);
  if (!Number.isFinite(refTs)) {
    return {
      status: "al-dia",
      label: "Sistema al día",
      detail:
        "Recomendamos realizar una mantención preventiva cada 12 meses para preservar el rendimiento.",
    };
  }

  const daysElapsed = Math.floor((now.getTime() - refTs) / 86_400_000);
  if (daysElapsed >= MAINTENANCE_RECOMMENDED_INTERVAL_DAYS) {
    return {
      status: "recomendada",
      label: "Mantención preventiva recomendada",
      detail:
        "Ya transcurrieron más de 12 meses desde tu último hito registrado. Agendar una mantención ayuda a mantener tu generación al máximo.",
    };
  }

  return {
    status: "al-dia",
    label: "Sistema al día",
    detail:
      "Tu instalación está dentro del período óptimo de operación. Puedes agendar una mantención o revisión en cualquier momento.",
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function normalizeMaintenanceRecord(
  raw: unknown,
): MaintenanceRecord | null {
  if (!isRecord(raw)) return null;
  const id = typeof raw.id === "string" ? raw.id.trim() : "";
  const saleId = normalizeSaleId(raw.saleId);
  if (!id || !saleId) return null;

  const panels =
    typeof raw.panels === "number" && Number.isFinite(raw.panels) && raw.panels > 0
      ? Math.round(raw.panels)
      : 1;
  const type: MaintenanceType =
    normalizeMaintenanceTypeInput(raw.type) ?? MAINTENANCE_TYPES[0];
  const status: MaintenanceStatus = isValidMaintenanceStatus(raw.status)
    ? raw.status
    : "Solicitada";
  const expectedMin =
    type === "Visita de Revisión Técnica"
      ? TECHNICAL_VISIT_PRICE_CLP
      : MAINTENANCE_MIN_PRICE_CLP;
  const estimatedPriceClp =
    typeof raw.estimatedPriceClp === "number" &&
    Number.isFinite(raw.estimatedPriceClp) &&
    raw.estimatedPriceClp >= expectedMin
      ? Math.round(raw.estimatedPriceClp)
      : computeServicePriceClp(type, panels);

  const rawSistema = raw.sistema;
  const sistema: SystemType =
    rawSistema === "Híbrido" || rawSistema === "Off-Grid" || rawSistema === "On-Grid"
      ? rawSistema
      : "On-Grid";

  return {
    id,
    saleId,
    clientName:
      typeof raw.clientName === "string" ? raw.clientName.trim() : "",
    comuna: typeof raw.comuna === "string" ? raw.comuna.trim() : "",
    sistema,
    panels,
    type,
    status,
    estimatedPriceClp,
    preferredDate:
      typeof raw.preferredDate === "string" && raw.preferredDate.trim().length > 0
        ? raw.preferredDate.trim()
        : null,
    clientNotes:
      typeof raw.clientNotes === "string" ? raw.clientNotes.trim() : "",
    adminNotes:
      typeof raw.adminNotes === "string" ? raw.adminNotes.trim() : "",
    createdAt:
      typeof raw.createdAt === "string" && raw.createdAt.trim().length > 0
        ? raw.createdAt.trim()
        : new Date(0).toISOString(),
    completedAt:
      typeof raw.completedAt === "string" && raw.completedAt.trim().length > 0
        ? raw.completedAt.trim()
        : null,
  };
}

export function normalizeMaintenancesList(
  rawList: readonly unknown[],
): MaintenanceRecord[] {
  if (!Array.isArray(rawList)) return [];
  const list: MaintenanceRecord[] = [];
  for (const item of rawList) {
    const normalized = normalizeMaintenanceRecord(item);
    if (normalized) list.push(normalized);
  }
  return list.sort((a, b) => {
    const timeA = Date.parse(a.createdAt);
    const timeB = Date.parse(b.createdAt);
    return (Number.isFinite(timeB) ? timeB : 0) - (Number.isFinite(timeA) ? timeA : 0);
  });
}

export function filterMaintenances(
  records: readonly MaintenanceRecord[],
  filters: MaintenanceFilters,
): MaintenanceRecord[] {
  const query = (filters.query ?? "").trim().toLowerCase();
  const status = filters.status && filters.status !== "Todos" ? filters.status : null;
  const type = filters.type && filters.type !== "Todos" ? filters.type : null;

  return records.filter((item) => {
    if (status && item.status !== status) return false;
    if (type && item.type !== type) return false;
    if (query) {
      const haystack =
        `${item.id} ${item.saleId} ${item.clientName} ${item.comuna} ${item.type}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

export function computeMaintenanceStats(
  records: readonly MaintenanceRecord[],
): MaintenanceDashboardStats {
  let pendingCount = 0;
  let scheduledCount = 0;
  let completedCount = 0;
  let estimatedRevenueClp = 0;

  for (const item of records) {
    if (item.status === "Solicitada") pendingCount += 1;
    if (item.status === "Agendada") scheduledCount += 1;
    if (item.status === "Realizada") completedCount += 1;
    if (item.status !== "Cancelada") {
      estimatedRevenueClp += item.estimatedPriceClp;
    }
  }

  return {
    total: records.length,
    pendingCount,
    scheduledCount,
    completedCount,
    estimatedRevenueClp,
  };
}

export function buildPublicPostventaPortalRecord(
  quote: NormalizedQuote,
  allMaintenances: readonly MaintenanceRecord[],
  now: Date = new Date(),
): PublicPostventaPortalRecord {
  const normalizedSaleId = normalizeSaleId(quote.id);
  const forClient = allMaintenances.filter(
    (item) => normalizeSaleId(item.saleId) === normalizedSaleId,
  );

  const completedHistory: PublicMaintenanceSummary[] = forClient
    .filter((item) => item.status === "Realizada")
    .sort((a, b) => {
      const timeA = Date.parse(a.completedAt ?? a.createdAt);
      const timeB = Date.parse(b.completedAt ?? b.createdAt);
      return (Number.isFinite(timeB) ? timeB : 0) - (Number.isFinite(timeA) ? timeA : 0);
    })
    .map((item) => ({
      id: item.id,
      type: item.type,
      status: item.status,
      estimatedPriceClp: item.estimatedPriceClp,
      preferredDate: item.preferredDate,
      createdAt: item.createdAt,
      completedAt: item.completedAt ?? item.createdAt,
    }));

  const activeRequests: PublicMaintenanceSummary[] = forClient
    .filter(
      (item) => item.status === "Solicitada" || item.status === "Agendada",
    )
    .map((item) => ({
      id: item.id,
      type: item.type,
      status: item.status,
      estimatedPriceClp: item.estimatedPriceClp,
      preferredDate: item.preferredDate,
      createdAt: item.createdAt,
      completedAt: null,
    }));

  const latest = completedHistory[0] ?? null;
  const panels = quote.panels && quote.panels > 0 ? quote.panels : 1;
  const tier = resolveMaintenancePriceTier(panels);
  const installedAt = quote.installedAt ?? quote.createdAt ?? null;
  const health = computeMaintenanceHealth(
    installedAt,
    latest?.completedAt ?? null,
    now,
  );

  return {
    saleId: quote.id,
    clientName: quote.nombre || "Cliente Panelios",
    comuna: quote.comuna || "Santiago",
    utility: quote.utility || "Sin especificar",
    techo: quote.techo || "Otro / sin especificar",
    installedAt,
    sistema: quote.sistema,
    panels,
    panelWatts: quote.panelWatts,
    panelType: quote.panelType,
    kwp: quote.kwp,
    estKwhMonth: quote.estKwhMonth,
    inverterLabel: quote.inverterLabel,
    batteryCount: quote.batteryCount ?? 0,
    batteryKwh: quote.batteryKwh ?? 0,
    maintenancePriceClp: tier.priceClp,
    maintenanceTierLabel: tier.label,
    technicalVisitPriceClp: TECHNICAL_VISIT_PRICE_CLP,
    health,
    lastMaintenance: latest
      ? {
          id: latest.id,
          type: latest.type,
          completedAt: latest.completedAt ?? latest.createdAt,
        }
      : null,
    activeRequests,
    completedHistory,
  };
}
