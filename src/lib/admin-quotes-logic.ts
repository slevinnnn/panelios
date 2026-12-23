import { normalizeStr, type SystemType } from "@/lib/cotizador-logic";
import {
  INSTALLATION_STAGES,
  OFFICIAL_ROOF_LABELS,
  OFFICIAL_SYSTEM_TYPES,
  OFFICIAL_UTILITIES,
  OTHER_ROOF_LABEL,
  PAYMENT_METHOD_OPTIONS,
  QUOTE_ACTIVITY_TYPES,
  UNSPECIFIED_UTILITY_LABEL,
  type AdminRole,
  type AestheticsBreakdown,
  type CategoryCountItem,
  type ComunaCountItem,
  type DashboardStats,
  type FinalProposalSpec,
  type InstallationStage,
  type LeadStatus,
  type MonthOption,
  type NormalizedQuote,
  type NormalizedRoofLabel,
  type NormalizedUtilityLabel,
  type PaymentMethodOption,
  type PeriodFilter,
  type QuoteActivityEntry,
  type QuoteActivityType,
  type QuoteCoordinates,
  type QuoteFilters,
  type QuoteNoteEntry,
} from "@/lib/admin-types";

export const ADMIN_TIMEZONE = "America/Santiago" as const;

export const INITIAL_PERIOD_FILTER: PeriodFilter = {
  year: "all",
  month: "all",
};

export const SPANISH_MONTH_OPTIONS: readonly MonthOption[] = [
  { value: 1, label: "Enero" },
  { value: 2, label: "Febrero" },
  { value: 3, label: "Marzo" },
  { value: 4, label: "Abril" },
  { value: 5, label: "Mayo" },
  { value: 6, label: "Junio" },
  { value: 7, label: "Julio" },
  { value: 8, label: "Agosto" },
  { value: 9, label: "Septiembre" },
  { value: 10, label: "Octubre" },
  { value: 11, label: "Noviembre" },
  { value: 12, label: "Diciembre" },
] as const;

export type ExportPeriodParseResult =
  | { ok: true; period: PeriodFilter }
  | { ok: false; error: string };

const CHILE_YEAR_MONTH_FORMATTER = new Intl.DateTimeFormat("en-US", {
  timeZone: ADMIN_TIMEZONE,
  year: "numeric",
  month: "numeric",
});

const YEAR_FOUR_DIGITS_RE = /^\d{4}$/;
const MONTH_DIGITS_RE = /^\d{1,2}$/;

export const CSV_HEADERS = [
  "Folio",
  "Fecha",
  "Nombre",
  "Teléfono",
  "Correo",
  "Comuna",
  "Dirección",
  "Distribuidora",
  "Techo",
  "Solución",
  "Paneles",
  "Tipo de panel",
  "kWp",
  "Baterías",
  "Estimación CLP",
  "Ahorro mensual CLP",
  "Estado",
  "Notas internas",
] as const;

const STATUS_MAP: Readonly<Record<string, LeadStatus>> = {
  // 5 estados oficiales
  nuevo: "Nuevo",
  contactado: "Contactado",
  "visita tecnica": "Visita técnica",
  cerrado: "Cerrado",
  descartado: "Descartado",
  // 7 estados heredados
  "aun sin contactar": "Nuevo",
  "contacto realizado": "Contactado",
  "comienzo de instalacion": "Visita técnica",
  "instalacion finalizada": "Cerrado",
  "pago completado": "Cerrado",
  "pago en progreso (cuotas)": "Cerrado",
  cancelado: "Descartado",
};

const ROOF_MAP: Readonly<Record<string, NormalizedRoofLabel>> = {
  "teja-chilena": "Teja chilena",
  "teja chilena": "Teja chilena",
  "teja-asfaltica": "Teja asfáltica",
  "teja asfaltica": "Teja asfáltica",
  zinc: "Zinc metálico",
  "zinc-metalico": "Zinc metálico",
  "zinc metalico": "Zinc metálico",
  "teja-cemento": "Teja de cemento",
  "teja de cemento": "Teja de cemento",
  "teja cemento": "Teja de cemento",
  "losa-cemento": "Losa de cemento",
  "losa de cemento": "Losa de cemento",
  "losa cemento": "Losa de cemento",
  pizarreno: "Pizarreño",
};

const UTILITY_MAP: Readonly<Record<string, NormalizedUtilityLabel>> = {
  enel: "Enel",
  "enel distribucion": "Enel",
  cge: "CGE",
  eepa: "EEPA",
  "luz andes": "Luz Andes",
  "luz-andes": "Luz Andes",
  "sin conexion": "Sin conexión",
  "sin-conexion": "Sin conexión",
  "sin conexion electrica": "Sin conexión",
};

const SYSTEM_MAP: Readonly<Record<string, SystemType>> = {
  "on-grid": "On-Grid",
  ongrid: "On-Grid",
  "on grid": "On-Grid",
  hibrido: "Híbrido",
  "off-grid": "Off-Grid",
  offgrid: "Off-Grid",
  "off grid": "Off-Grid",
};

const OWNER_RELATION_MAP: Readonly<Record<string, string>> = {
  owner: "Propietario",
  third: "Autorizado",
  tenant: "Arrendatario",
};

const FORMULA_INJECTION_PREFIX_RE = /^[=+\-@\t\r]/;
const CSV_NEEDS_QUOTES_RE = /[",\n\r]/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toTrimmedString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function toTrimmedStringOrNull(value: unknown): string | null {
  const s = toTrimmedString(value);
  return s.length > 0 ? s : null;
}

function toPositiveNumberOrNull(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return null;
  }
  return value;
}

function toNonNegativeNumberOrNull(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    return null;
  }
  return value;
}

function parseCoordinatePair(
  lat: unknown,
  lng: unknown
): QuoteCoordinates | null {
  if (typeof lat !== "number" || typeof lng !== "number") return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  if (lat === 0 && lng === 0) return null;
  return { lat, lng };
}

function roundPct(count: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((count / total) * 1000) / 10;
}

export function normalizeLegacyStatus(raw: unknown): LeadStatus {
  const cleaned = toTrimmedString(raw);
  if (!cleaned) return "Nuevo";
  const key = normalizeStr(cleaned);
  return STATUS_MAP[key] ?? "Nuevo";
}

export function normalizeRoofLabel(raw: unknown): NormalizedRoofLabel {
  const cleaned = toTrimmedString(raw);
  if (!cleaned) return OTHER_ROOF_LABEL;
  const key = normalizeStr(cleaned);
  return ROOF_MAP[key] ?? OTHER_ROOF_LABEL;
}

export function normalizeUtilityLabel(raw: unknown): NormalizedUtilityLabel {
  const cleaned = toTrimmedString(raw);
  if (!cleaned) return UNSPECIFIED_UTILITY_LABEL;
  const key = normalizeStr(cleaned);
  return UTILITY_MAP[key] ?? UNSPECIFIED_UTILITY_LABEL;
}

export function normalizeSystemType(raw: unknown): SystemType {
  const cleaned = toTrimmedString(raw);
  if (!cleaned) return "On-Grid";
  const key = normalizeStr(cleaned);
  return SYSTEM_MAP[key] ?? "On-Grid";
}

export function extractValidCoordinates(raw: unknown): QuoteCoordinates | null {
  if (!isRecord(raw)) return null;

  const ubicacion = isRecord(raw.ubicacion) ? raw.ubicacion : null;
  if (ubicacion) {
    const direct = parseCoordinatePair(ubicacion.lat, ubicacion.lng);
    if (direct) return direct;

    const roofPin = isRecord(ubicacion.roofPin) ? ubicacion.roofPin : null;
    if (roofPin) {
      const fromPin = parseCoordinatePair(roofPin.lat, roofPin.lng);
      if (fromPin) return fromPin;
    }
  }

  return parseCoordinatePair(raw.lat, raw.lng);
}

export function buildGoogleMapsSatelliteUrl(
  coordinates: QuoteCoordinates | null
): string | null {
  if (!coordinates) return null;
  const valid = parseCoordinatePair(coordinates.lat, coordinates.lng);
  if (!valid) return null;
  return `https://www.google.com/maps?q=${valid.lat},${valid.lng}&t=k`;
}

const VALID_ACTIVITY_TYPES: ReadonlySet<string> = new Set<QuoteActivityType>(
  QUOTE_ACTIVITY_TYPES
);

function normalizeActorRole(value: unknown): AdminRole | "Sistema" {
  if (value === "Super Admin" || value === "Admin" || value === "Sistema") {
    return value;
  }
  return "Sistema";
}

function sortByCreatedAtDesc<T extends { createdAt: string }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => {
    const timeA = Date.parse(a.createdAt);
    const timeB = Date.parse(b.createdAt);
    const safeA = Number.isFinite(timeA) ? timeA : Number.NEGATIVE_INFINITY;
    const safeB = Number.isFinite(timeB) ? timeB : Number.NEGATIVE_INFINITY;
    return safeB - safeA;
  });
}

export function normalizeQuoteNoteEntries(
  rawNoteEntries: unknown,
  fallbackNotes: string,
  fallbackCreatedAt: string
): QuoteNoteEntry[] {
  if (Array.isArray(rawNoteEntries)) {
    const parsed: QuoteNoteEntry[] = [];
    for (let i = 0; i < rawNoteEntries.length; i += 1) {
      const item = rawNoteEntries[i];
      if (!isRecord(item)) continue;
      const text = toTrimmedString(item.text);
      if (!text) continue;
      parsed.push({
        id: toTrimmedString(item.id) || `note-${i + 1}`,
        text,
        createdAt: toTrimmedString(item.createdAt) || fallbackCreatedAt,
        authorId: toTrimmedStringOrNull(item.authorId),
        authorName: toTrimmedString(item.authorName) || "Equipo Panelios",
        authorRole: normalizeActorRole(item.authorRole),
      });
    }
    return sortByCreatedAtDesc(parsed);
  }

  const trimmedFallback = fallbackNotes.trim();
  if (trimmedFallback.length > 0) {
    return [
      {
        id: "legacy-note",
        text: trimmedFallback,
        createdAt: fallbackCreatedAt,
        authorId: null,
        authorName: "Equipo Panelios",
        authorRole: "Sistema",
      },
    ];
  }

  return [];
}

export function normalizeQuoteActivityLog(
  rawActivityLog: unknown,
  meta: {
    readonly createdAt: string;
    readonly nombre: string;
    readonly sistema: SystemType;
    readonly comuna: string;
  }
): QuoteActivityEntry[] {
  const parsed: QuoteActivityEntry[] = [];
  if (Array.isArray(rawActivityLog)) {
    for (let i = 0; i < rawActivityLog.length; i += 1) {
      const item = rawActivityLog[i];
      if (!isRecord(item)) continue;
      const rawType = toTrimmedString(item.type);
      if (!VALID_ACTIVITY_TYPES.has(rawType)) continue;
      const summary = toTrimmedString(item.summary);
      if (!summary) continue;
      parsed.push({
        id: toTrimmedString(item.id) || `activity-${i + 1}`,
        type: rawType as QuoteActivityType,
        summary,
        detail: toTrimmedStringOrNull(item.detail),
        noteId: toTrimmedStringOrNull(item.noteId),
        createdAt: toTrimmedString(item.createdAt) || meta.createdAt,
        actorId: toTrimmedStringOrNull(item.actorId),
        actorName: toTrimmedString(item.actorName) || "Sistema",
        actorRole: normalizeActorRole(item.actorRole),
      });
    }
  }

  const hasCreated = parsed.some((entry) => entry.type === "created");
  if (!hasCreated && meta.createdAt) {
    const locationPart = meta.comuna ? ` en ${meta.comuna}` : "";
    parsed.push({
      id: "activity-created",
      type: "created",
      summary: "Cotización recibida desde el sitio web",
      detail: `Sistema ${meta.sistema}${locationPart}`,
      noteId: null,
      createdAt: meta.createdAt,
      actorId: null,
      actorName: meta.nombre || "Cliente",
      actorRole: "Sistema",
    });
  }

  return sortByCreatedAtDesc(parsed);
}

function isGenericAdminAccountName(name: string): boolean {
  const cleaned = name.trim();
  if (!cleaned) return true;
  return /\b(admin|super\s*admin|panelios|sistema|equipo)\b/i.test(cleaned);
}

export function buildLeadWhatsappUrl(
  quote: NormalizedQuote,
  agentName?: string | null
): string | null {
  const rawDigits = (quote.telefono || "").replace(/\D/g, "");
  if (rawDigits.length < 8) return null;

  let normalizedPhone = rawDigits;
  if (rawDigits.length === 9 && rawDigits.startsWith("9")) {
    normalizedPhone = `56${rawDigits}`;
  } else if (rawDigits.length === 8) {
    normalizedPhone = `569${rawDigits}`;
  }

  const rawFirstName = (quote.nombre || "").trim().split(/\s+/)[0] || "";
  const firstName = rawFirstName
    ? `${rawFirstName.charAt(0).toLocaleUpperCase("es-CL")}${rawFirstName.slice(1)}`
    : "";
  const greeting =
    firstName && firstName.toLowerCase() !== "hola"
      ? `Hola ${firstName}, ¿cómo estás?`
      : "Hola, ¿cómo estás?";

  const cleanAgent = (agentName || "").trim();
  const senderSentence =
    cleanAgent && !isGenericAdminAccountName(cleanAgent)
      ? `Te escribe ${cleanAgent}, especialista en proyectos residenciales de Panelios.`
      : "Te escribimos desde el equipo de proyectos residenciales de Panelios.";

  const panelsPart =
    quote.panels && quote.panels > 0
      ? ` con ${quote.panels} ${
          quote.panels === 1 ? "panel solar" : "paneles solares"
        }`
      : "";
  const comunaPart = quote.comuna ? ` en ${quote.comuna}` : "";

  const message = `${greeting} ${senderSentence} Revisé tu cotización para un sistema ${quote.sistema}${panelsPart}${comunaPart}, ¿tienes unos minutos para conversar sobre tu proyecto?`;

  return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`;
}

export type QuoteTimelineFilter = "all" | "notes" | "changes";

export type UnifiedQuoteTimelineItem =
  | { readonly kind: "note"; readonly entry: QuoteNoteEntry }
  | { readonly kind: "activity"; readonly entry: QuoteActivityEntry };

export function buildUnifiedQuoteTimeline(
  quote: NormalizedQuote,
  filter: QuoteTimelineFilter = "all"
): UnifiedQuoteTimelineItem[] {
  const notes = quote.noteEntries ?? [];
  const activities = quote.activityLog ?? [];

  if (filter === "notes") {
    return sortByCreatedAtDesc(notes).map((entry) => ({
      kind: "note" as const,
      entry,
    }));
  }

  if (filter === "changes") {
    return sortByCreatedAtDesc(activities).map((entry) => ({
      kind: "activity" as const,
      entry,
    }));
  }

  const merged: UnifiedQuoteTimelineItem[] = [
    ...notes.map((entry) => ({ kind: "note" as const, entry })),
    ...activities
      .filter((act) => act.type !== "note_added")
      .map((entry) => ({ kind: "activity" as const, entry })),
  ];

  return merged.sort((a, b) => {
    const timeA = Date.parse(a.entry.createdAt);
    const timeB = Date.parse(b.entry.createdAt);
    const safeA = Number.isFinite(timeA) ? timeA : Number.NEGATIVE_INFINITY;
    const safeB = Number.isFinite(timeB) ? timeB : Number.NEGATIVE_INFINITY;
    return safeB - safeA;
  });
}

const VALID_INSTALLATION_STAGES: ReadonlySet<string> = new Set<InstallationStage>(
  INSTALLATION_STAGES
);

const VALID_PAYMENT_METHODS: ReadonlySet<string> = new Set<PaymentMethodOption>(
  PAYMENT_METHOD_OPTIONS
);

export function normalizeInstallationStage(raw: unknown): InstallationStage {
  const cleaned = toTrimmedString(raw);
  if (VALID_INSTALLATION_STAGES.has(cleaned)) {
    return cleaned as InstallationStage;
  }
  return "Propuesta final";
}

export function normalizePaymentMethod(raw: unknown): PaymentMethodOption {
  const cleaned = toTrimmedString(raw);
  if (VALID_PAYMENT_METHODS.has(cleaned)) {
    return cleaned as PaymentMethodOption;
  }
  return "Por definir";
}

export function normalizeFinalProposal(
  raw: unknown,
  fallbackCreatedAt: string
): FinalProposalSpec | null {
  if (!isRecord(raw)) return null;
  const stage = normalizeInstallationStage(raw.stage);
  const finalCostClp = toPositiveNumberOrNull(raw.finalCostClp);
  const paymentMethod = normalizePaymentMethod(raw.paymentMethod);
  const rawValidity =
    typeof raw.validityDays === "number" &&
    Number.isFinite(raw.validityDays) &&
    raw.validityDays >= 1
      ? Math.min(90, Math.round(raw.validityDays))
      : 15;
  const scopeNotes = typeof raw.scopeNotes === "string" ? raw.scopeNotes.trim() : "";
  const origin: "cotizador" | "manual" =
    raw.origin === "manual" ? "manual" : "cotizador";
  const createdAt = toTrimmedString(raw.createdAt) || fallbackCreatedAt;
  const updatedAt = toTrimmedString(raw.updatedAt) || createdAt;
  const updatedByName = toTrimmedString(raw.updatedByName) || "Equipo Panelios";

  return {
    stage,
    finalCostClp,
    paymentMethod,
    validityDays: rawValidity,
    scopeNotes,
    origin,
    createdAt,
    updatedAt,
    updatedByName,
  };
}

export function normalizeTimelineSeenBy(raw: unknown): Record<string, string> {
  if (!isRecord(raw)) return {};
  const result: Record<string, string> = {};
  for (const [accountId, ts] of Object.entries(raw)) {
    const cleanId = accountId.trim();
    const cleanTs = typeof ts === "string" ? ts.trim() : "";
    if (cleanId && cleanTs && Number.isFinite(Date.parse(cleanTs))) {
      result[cleanId] = cleanTs;
    }
  }
  return result;
}

export function isTimelineItemUnreadForUser(
  item: UnifiedQuoteTimelineItem,
  viewerAccountId?: string | null,
  lastSeenAtIso?: string | null
): boolean {
  // La llegada inicial del lead ya se contabiliza en el badge "Nuevo" del menú lateral
  if (item.kind === "activity" && item.entry.type === "created") {
    return false;
  }

  const cleanViewerId = (viewerAccountId || "").trim();
  const itemActorId =
    item.kind === "note" ? item.entry.authorId : item.entry.actorId;
  // Los propios cambios del trabajador nunca le generan "sin leer" a sí mismo
  if (cleanViewerId && itemActorId && itemActorId === cleanViewerId) {
    return false;
  }

  const itemTs = Date.parse(item.entry.createdAt);
  if (!Number.isFinite(itemTs)) {
    return !lastSeenAtIso;
  }

  if (!lastSeenAtIso) {
    return true;
  }

  const seenTs = Date.parse(lastSeenAtIso);
  if (!Number.isFinite(seenTs)) {
    return true;
  }

  return itemTs > seenTs;
}

export function countUnreadTimelineItemsForUser(
  quote: NormalizedQuote,
  viewerAccountId?: string | null
): number {
  const cleanViewerId = (viewerAccountId || "").trim();
  const lastSeenAt = cleanViewerId
    ? (quote.timelineSeenBy?.[cleanViewerId] ?? null)
    : null;
  const items = buildUnifiedQuoteTimeline(quote, "all");
  return items.filter((item) =>
    isTimelineItemUnreadForUser(item, cleanViewerId || null, lastSeenAt)
  ).length;
}

/**
 * Cuenta todas las gestiones del equipo en una cotización (notas + cambios de estado,
 * fecha, WhatsApp y mantenciones), excluyendo la llegada inicial automática del lead.
 */
export function countQuoteTeamActivities(quote: NormalizedQuote): number {
  const items = buildUnifiedQuoteTimeline(quote, "all");
  return items.filter(
    (item) => !(item.kind === "activity" && item.entry.type === "created")
  ).length;
}

export function normalizeQuoteRecord(raw: unknown): NormalizedQuote {
  const rec = isRecord(raw) ? raw : {};
  const ubicacion = isRecord(rec.ubicacion) ? rec.ubicacion : {};
  const consumo = isRecord(rec.consumo) ? rec.consumo : {};
  const calculo = isRecord(rec.calculo) ? rec.calculo : {};
  const contacto = isRecord(rec.contacto) ? rec.contacto : {};

  const id = toTrimmedString(rec.id) || "SIN-FOLIO";
  const createdAt = toTrimmedString(rec.createdAt);
  const installedAt = toTrimmedStringOrNull(rec.installedAt);
  const status = normalizeLegacyStatus(rec.status);
  const notes =
    typeof rec.notes === "string"
      ? rec.notes
      : typeof rec.notas === "string"
        ? rec.notas
        : "";
  const source = toTrimmedStringOrNull(rec.source);

  const nombre = toTrimmedString(contacto.nombre ?? rec.nombre);
  const telefono = toTrimmedString(contacto.telefono ?? rec.telefono);
  const email = toTrimmedString(contacto.email ?? rec.email);

  const rawOwner = toTrimmedString(rec.owner ?? rec.relacionPropiedad);
  const ownerRelation = rawOwner
    ? (OWNER_RELATION_MAP[normalizeStr(rawOwner)] ?? rawOwner)
    : null;

  const comuna = toTrimmedString(ubicacion.comuna ?? rec.comuna);
  const direccion = toTrimmedString(
    ubicacion.address ?? ubicacion.direccion ?? rec.direccion ?? rec.address
  );
  const utility = normalizeUtilityLabel(
    ubicacion.utility ?? rec.empresaElectrica ?? rec.utility
  );
  const coordinates = extractValidCoordinates(rec);

  const sistema = normalizeSystemType(rec.sistema ?? rec.tipoSistema);
  const rawTechoValue = rec.techo ?? rec.materialTecho ?? rec.tipoTecho;
  const rawTecho = toTrimmedStringOrNull(rawTechoValue);
  const techo = normalizeRoofLabel(rawTechoValue);

  const estetica = toPositiveNumberOrNull(
    rec.estetica ?? rec.importanciaEstetica
  );

  const billClp = toPositiveNumberOrNull(
    consumo.billClp ?? consumo.boletaMensualClp ?? rec.gastoMensualClp
  );
  const kwhMonth = toPositiveNumberOrNull(
    consumo.kwhMonth ?? consumo.consumoMensualKwh
  );

  const panels = toPositiveNumberOrNull(calculo.panels ?? calculo.panelCount);
  const panelWatts = toPositiveNumberOrNull(calculo.panelWatts);
  const panelType = toTrimmedStringOrNull(calculo.panelType);
  const kwp = toPositiveNumberOrNull(calculo.kwp ?? calculo.totalKwp);
  const estKwhMonth = toPositiveNumberOrNull(calculo.estKwhMonth);
  const inverterLabel = toTrimmedStringOrNull(calculo.inverterLabel);
  const batteryCount = toNonNegativeNumberOrNull(calculo.batteryCount);
  const batteryKwh = toNonNegativeNumberOrNull(calculo.batteryKwh);
  const totalCostClp = toPositiveNumberOrNull(
    calculo.totalCostClp ?? calculo.totalEstimadoClp
  );
  const monthlyBenefitClp = toPositiveNumberOrNull(calculo.monthlyBenefitClp);
  const annualSavingsClp = toPositiveNumberOrNull(calculo.annualSavingsClp);
  const surplusClpMonth = toNonNegativeNumberOrNull(calculo.surplusClpMonth);
  const paybackYears = toPositiveNumberOrNull(calculo.paybackYears);

  const noteEntries = normalizeQuoteNoteEntries(
    rec.noteEntries,
    notes,
    createdAt
  );
  const activityLog = normalizeQuoteActivityLog(rec.activityLog, {
    createdAt,
    nombre,
    sistema,
    comuna,
  });
  const effectiveNotes = Array.isArray(rec.noteEntries)
    ? (noteEntries[0]?.text ?? "")
    : notes;

  const timelineSeenBy = normalizeTimelineSeenBy(rec.timelineSeenBy);
  const finalProposal = normalizeFinalProposal(rec.finalProposal, createdAt);
  const effectiveTotalCostClp =
    finalProposal?.finalCostClp ?? totalCostClp;

  return {
    id,
    createdAt,
    installedAt,
    status,
    notes: effectiveNotes,
    noteEntries,
    activityLog,
    timelineSeenBy,
    finalProposal,
    source,
    nombre,
    telefono,
    email,
    ownerRelation,
    comuna,
    direccion,
    utility,
    coordinates,
    sistema,
    techo,
    rawTecho,
    estetica,
    billClp,
    kwhMonth,
    panels,
    panelWatts,
    panelType,
    kwp,
    estKwhMonth,
    inverterLabel,
    batteryCount,
    batteryKwh,
    totalCostClp: effectiveTotalCostClp,
    monthlyBenefitClp,
    annualSavingsClp,
    surplusClpMonth,
    paybackYears,
  };
}

export function sortQuotesNewestFirst(
  quotes: readonly NormalizedQuote[]
): NormalizedQuote[] {
  return [...quotes].sort((a, b) => {
    const timeA = Date.parse(a.createdAt);
    const timeB = Date.parse(b.createdAt);
    const safeA = Number.isFinite(timeA) ? timeA : Number.NEGATIVE_INFINITY;
    const safeB = Number.isFinite(timeB) ? timeB : Number.NEGATIVE_INFINITY;
    return safeB - safeA;
  });
}

export function normalizeQuotesList(
  rawList: readonly unknown[]
): NormalizedQuote[] {
  if (!Array.isArray(rawList)) return [];
  return sortQuotesNewestFirst(rawList.map((item) => normalizeQuoteRecord(item)));
}

export function getChileYearMonthFromDate(date: Date): {
  year: number;
  month: number;
} {
  const parts = CHILE_YEAR_MONTH_FORMATTER.formatToParts(date);
  let year = 0;
  let month = 0;
  for (const part of parts) {
    if (part.type === "year") year = Number(part.value);
    else if (part.type === "month") month = Number(part.value);
  }
  return { year, month };
}

export function getChileYearMonth(
  isoString: string
): { year: number; month: number } | null {
  if (!isoString || !isoString.trim()) return null;
  const ts = Date.parse(isoString);
  if (!Number.isFinite(ts)) return null;
  return getChileYearMonthFromDate(new Date(ts));
}

export function getCurrentChileYear(now: Date = new Date()): number {
  return getChileYearMonthFromDate(now).year;
}

export function getAvailableYears(
  quotes: readonly NormalizedQuote[],
  now: Date = new Date()
): number[] {
  const years = new Set<number>([getCurrentChileYear(now)]);
  for (const quote of quotes) {
    const ym = getChileYearMonth(quote.createdAt);
    if (ym) {
      years.add(ym.year);
    }
  }
  return [...years].sort((a, b) => b - a);
}

export function resolvePeriodSelection(
  current: PeriodFilter,
  change: { year?: number | "all"; month?: number | "all" },
  now: Date = new Date()
): PeriodFilter {
  if (change.year === "all") {
    return { year: "all", month: "all" };
  }

  const nextYear = change.year !== undefined ? change.year : current.year;
  const nextMonth = change.month !== undefined ? change.month : current.month;

  if (nextMonth !== "all" && nextYear === "all") {
    return { year: getCurrentChileYear(now), month: nextMonth };
  }

  return { year: nextYear, month: nextMonth };
}

export function isPeriodFilterActive(period: PeriodFilter): boolean {
  return period.year !== "all" || period.month !== "all";
}

export function formatPeriodLabel(period: PeriodFilter): string {
  if (period.year === "all") return "Histórico completo";
  if (period.month === "all") return `Año ${period.year}`;
  const monthOption = SPANISH_MONTH_OPTIONS.find(
    (item) => item.value === period.month
  );
  return monthOption
    ? `${monthOption.label} ${period.year}`
    : `Año ${period.year}`;
}

export function filterQuotesByPeriod(
  quotes: readonly NormalizedQuote[],
  period: PeriodFilter
): NormalizedQuote[] {
  if (!isPeriodFilterActive(period)) {
    return [...quotes];
  }

  return quotes.filter((quote) => {
    const ym = getChileYearMonth(quote.createdAt);
    if (!ym) return false;
    if (period.year !== "all" && ym.year !== period.year) return false;
    if (period.month !== "all" && ym.month !== period.month) return false;
    return true;
  });
}

export function parseExportPeriodParams(
  rawYear: string | null | undefined,
  rawMonth: string | null | undefined
): ExportPeriodParseResult {
  const y = (rawYear ?? "").trim();
  const m = (rawMonth ?? "").trim();

  if (!y && !m) {
    return { ok: true, period: { year: "all", month: "all" } };
  }

  if (!y && m) {
    return {
      ok: false,
      error: "Para filtrar por mes debes especificar también un año válido.",
    };
  }

  if (!YEAR_FOUR_DIGITS_RE.test(y)) {
    return {
      ok: false,
      error:
        "El parámetro year debe ser un año válido de 4 dígitos (2000–2100).",
    };
  }

  const yearNum = Number(y);
  if (yearNum < 2000 || yearNum > 2100) {
    return {
      ok: false,
      error:
        "El parámetro year debe ser un año válido de 4 dígitos (2000–2100).",
    };
  }

  if (!m) {
    return { ok: true, period: { year: yearNum, month: "all" } };
  }

  if (!MONTH_DIGITS_RE.test(m)) {
    return {
      ok: false,
      error: "El parámetro month debe ser un número entero entre 1 y 12.",
    };
  }

  const monthNum = Number(m);
  if (monthNum < 1 || monthNum > 12) {
    return {
      ok: false,
      error: "El parámetro month debe ser un número entero entre 1 y 12.",
    };
  }

  return { ok: true, period: { year: yearNum, month: monthNum } };
}

export function formatQuotesCsvFilename(
  period: PeriodFilter,
  now: Date = new Date()
): string {
  const pad = (n: number) => String(n).padStart(2, "0");

  if (period.year !== "all" && period.month !== "all") {
    return `panelios-cotizaciones-${period.year}-${pad(period.month)}.csv`;
  }

  if (period.year !== "all") {
    return `panelios-cotizaciones-${period.year}.csv`;
  }

  return `panelios-cotizaciones-${now.getUTCFullYear()}-${pad(now.getUTCMonth() + 1)}-${pad(now.getUTCDate())}.csv`;
}

export function formatCsvExportAuditAction(
  count: number,
  period: PeriodFilter
): string {
  const base = `Exportó ${count} ${count === 1 ? "cotización" : "cotizaciones"} en CSV`;
  if (!isPeriodFilterActive(period)) {
    return base;
  }
  return `${base} (${formatPeriodLabel(period)})`;
}

export function hasActiveQuoteFilters(filters: QuoteFilters): boolean {
  const queryActive = Boolean(filters.query && filters.query.trim().length > 0);
  const systemActive = Boolean(filters.sistema && filters.sistema !== "Todas");
  const roofActive = Boolean(filters.techo && filters.techo !== "Todos");
  const statusActive = Boolean(filters.status && filters.status !== "Todos");
  const yearActive = filters.year !== undefined && filters.year !== "all";
  const monthActive = filters.month !== undefined && filters.month !== "all";
  return (
    queryActive ||
    systemActive ||
    roofActive ||
    statusActive ||
    yearActive ||
    monthActive
  );
}

export function filterQuotes(
  quotes: readonly NormalizedQuote[],
  filters: QuoteFilters
): NormalizedQuote[] {
  const period: PeriodFilter = {
    year: filters.year ?? "all",
    month: filters.month ?? "all",
  };
  const scopedQuotes = isPeriodFilterActive(period)
    ? filterQuotesByPeriod(quotes, period)
    : quotes;

  const rawQuery = (filters.query ?? "").trim();
  const normalizedQuery = rawQuery ? normalizeStr(rawQuery) : "";
  const compactPhoneQuery = rawQuery.replace(/[\s()-]/g, "");
  const isPhoneLikeQuery =
    compactPhoneQuery.length > 0 && /^[+\d]+$/.test(compactPhoneQuery);

  return scopedQuotes.filter((quote) => {
    if (
      filters.sistema &&
      filters.sistema !== "Todas" &&
      quote.sistema !== filters.sistema
    ) {
      return false;
    }

    if (
      filters.techo &&
      filters.techo !== "Todos" &&
      quote.techo !== filters.techo
    ) {
      return false;
    }

    if (
      filters.status &&
      filters.status !== "Todos" &&
      quote.status !== filters.status
    ) {
      return false;
    }

    if (normalizedQuery) {
      const searchableFields = [
        quote.id,
        quote.nombre,
        quote.telefono,
        quote.email,
        quote.comuna,
        quote.direccion,
      ];

      const matchesText = searchableFields.some((field) =>
        normalizeStr(field).includes(normalizedQuery)
      );

      if (matchesText) return true;

      if (isPhoneLikeQuery) {
        const compactQuotePhone = quote.telefono.replace(/[\s()-]/g, "");
        if (compactQuotePhone.includes(compactPhoneQuery)) {
          return true;
        }
      }

      return false;
    }

    return true;
  });
}

export function classifyAestheticsPreference(
  quote: Pick<NormalizedQuote, "panelType" | "estetica">
): "full-black" | "standard" | null {
  if (quote.panelType && quote.panelType.trim().length > 0) {
    const norm = normalizeStr(quote.panelType);
    if (norm.includes("full black") || norm.includes("445")) {
      return "full-black";
    }
    return "standard";
  }

  if (
    quote.estetica !== null &&
    Number.isFinite(quote.estetica) &&
    quote.estetica > 0
  ) {
    return quote.estetica > 5 ? "full-black" : "standard";
  }

  return null;
}

export function computeDashboardStats(
  quotes: readonly NormalizedQuote[]
): DashboardStats {
  const totalQuotes = quotes.length;
  let newCount = 0;
  let pipelineClp = 0;
  let pipelineQuoteCount = 0;
  let kwpSum = 0;
  let kwpCount = 0;
  let panelsSum = 0;
  let panelsCount = 0;
  let visitsOrClosedCount = 0;

  const systemCounts = new Map<SystemType, number>(
    OFFICIAL_SYSTEM_TYPES.map((s) => [s, 0])
  );
  const roofCounts = new Map<NormalizedRoofLabel, number>([
    ...OFFICIAL_ROOF_LABELS.map((r) => [r, 0] as const),
    [OTHER_ROOF_LABEL, 0],
  ]);
  const utilityCounts = new Map<NormalizedUtilityLabel, number>([
    ...OFFICIAL_UTILITIES.map((u) => [u, 0] as const),
    [UNSPECIFIED_UTILITY_LABEL, 0],
  ]);
  const comunaCounts = new Map<string, number>();

  let fullBlackCount = 0;
  let standardCount = 0;
  let omittedCount = 0;

  for (const quote of quotes) {
    if (quote.status === "Nuevo") newCount++;
    if (quote.status === "Visita técnica" || quote.status === "Cerrado") {
      visitsOrClosedCount++;
    }

    if (
      quote.status !== "Descartado" &&
      quote.totalCostClp !== null &&
      Number.isFinite(quote.totalCostClp) &&
      quote.totalCostClp > 0
    ) {
      pipelineClp += quote.totalCostClp;
      pipelineQuoteCount++;
    }

    if (quote.kwp !== null && Number.isFinite(quote.kwp) && quote.kwp > 0) {
      kwpSum += quote.kwp;
      kwpCount++;
    }

    if (
      quote.panels !== null &&
      Number.isFinite(quote.panels) &&
      quote.panels > 0
    ) {
      panelsSum += quote.panels;
      panelsCount++;
    }

    systemCounts.set(quote.sistema, (systemCounts.get(quote.sistema) ?? 0) + 1);
    roofCounts.set(quote.techo, (roofCounts.get(quote.techo) ?? 0) + 1);
    utilityCounts.set(
      quote.utility,
      (utilityCounts.get(quote.utility) ?? 0) + 1
    );

    const comuna = quote.comuna.trim();
    if (comuna.length > 0) {
      comunaCounts.set(comuna, (comunaCounts.get(comuna) ?? 0) + 1);
    }

    const pref = classifyAestheticsPreference(quote);
    if (pref === "full-black") fullBlackCount++;
    else if (pref === "standard") standardCount++;
    else omittedCount++;
  }

  const avgTicketClp =
    pipelineQuoteCount > 0 ? Math.round(pipelineClp / pipelineQuoteCount) : 0;
  const avgKwp = kwpCount > 0 ? Number((kwpSum / kwpCount).toFixed(2)) : 0;
  const avgPanels =
    panelsCount > 0 ? Number((panelsSum / panelsCount).toFixed(1)) : 0;
  const visitsOrClosedPct = roundPct(visitsOrClosedCount, totalQuotes);

  const bySystem: CategoryCountItem<SystemType>[] = OFFICIAL_SYSTEM_TYPES.map(
    (label) => {
      const count = systemCounts.get(label) ?? 0;
      return { label, count, percentage: roundPct(count, totalQuotes) };
    }
  );

  const byRoof: CategoryCountItem<NormalizedRoofLabel>[] =
    OFFICIAL_ROOF_LABELS.map((label) => {
      const count = roofCounts.get(label) ?? 0;
      return { label, count, percentage: roundPct(count, totalQuotes) };
    });
  const otherRoofCount = roofCounts.get(OTHER_ROOF_LABEL) ?? 0;
  if (otherRoofCount > 0) {
    byRoof.push({
      label: OTHER_ROOF_LABEL,
      count: otherRoofCount,
      percentage: roundPct(otherRoofCount, totalQuotes),
    });
  }

  const topComunas: ComunaCountItem[] = [...comunaCounts.entries()]
    .map(([name, count]) => ({
      name,
      count,
      percentage: roundPct(count, totalQuotes),
    }))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.name.localeCompare(b.name, "es-CL");
    })
    .slice(0, 6);

  const classifiedTotal = fullBlackCount + standardCount;
  const aestheticsBreakdown: AestheticsBreakdown = {
    fullBlackCount,
    standardCount,
    classifiedTotal,
    omittedCount,
    fullBlackPct: roundPct(fullBlackCount, classifiedTotal),
    standardPct: roundPct(standardCount, classifiedTotal),
  };

  const byUtility: CategoryCountItem<NormalizedUtilityLabel>[] =
    OFFICIAL_UTILITIES.map((label) => {
      const count = utilityCounts.get(label) ?? 0;
      return { label, count, percentage: roundPct(count, totalQuotes) };
    });
  const unspecifiedUtilityCount =
    utilityCounts.get(UNSPECIFIED_UTILITY_LABEL) ?? 0;
  if (unspecifiedUtilityCount > 0) {
    byUtility.push({
      label: UNSPECIFIED_UTILITY_LABEL,
      count: unspecifiedUtilityCount,
      percentage: roundPct(unspecifiedUtilityCount, totalQuotes),
    });
  }

  return {
    totalQuotes,
    newCount,
    pipelineClp,
    pipelineQuoteCount,
    avgTicketClp,
    avgKwp,
    avgPanels,
    visitsOrClosedCount,
    visitsOrClosedPct,
    bySystem,
    byRoof,
    topComunas,
    aestheticsBreakdown,
    byUtility,
  };
}

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  let str = String(value);
  if (FORMULA_INJECTION_PREFIX_RE.test(str)) {
    str = `'${str}`;
  }
  if (CSV_NEEDS_QUOTES_RE.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildQuotesCsv(
  quotes: readonly NormalizedQuote[]
): string | null {
  if (quotes.length === 0) return null;

  const headerRow = CSV_HEADERS.map((h) => escapeCsvCell(h)).join(",");
  const dataRows = quotes.map((q) => {
    const cells: Array<string | number | null> = [
      q.id,
      q.createdAt,
      q.nombre,
      q.telefono,
      q.email,
      q.comuna,
      q.direccion,
      q.utility,
      q.techo,
      q.sistema,
      q.panels,
      q.panelType,
      q.kwp,
      q.batteryCount,
      q.totalCostClp,
      q.monthlyBenefitClp,
      q.status,
      q.notes,
    ];
    return cells.map((cell) => escapeCsvCell(cell)).join(",");
  });

  return `\uFEFF${[headerRow, ...dataRows].join("\r\n")}`;
}
