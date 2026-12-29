import type { SystemType } from "@/lib/cotizador-logic";

export const ADMIN_ROLES = ["Super Admin", "Admin"] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

export const ADMIN_ACCOUNT_STATUSES = ["Activo", "Suspendido"] as const;
export type AdminAccountStatus = (typeof ADMIN_ACCOUNT_STATUSES)[number];

export const LEAD_STATUSES = [
  "Nuevo",
  "Contactado",
  "Visita técnica",
  "Cerrado",
  "Descartado",
] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const OFFICIAL_SYSTEM_TYPES: readonly SystemType[] = [
  "On-Grid",
  "Híbrido",
  "Off-Grid",
] as const;

export const OFFICIAL_ROOF_LABELS = [
  "Teja chilena",
  "Teja asfáltica",
  "Zinc metálico",
  "Teja de cemento",
  "Losa de cemento",
  "Pizarreño",
] as const;
export type OfficialRoofLabel = (typeof OFFICIAL_ROOF_LABELS)[number];

export const OTHER_ROOF_LABEL = "Otro / sin especificar" as const;
export type NormalizedRoofLabel = OfficialRoofLabel | typeof OTHER_ROOF_LABEL;

export const OFFICIAL_UTILITIES = [
  "Enel",
  "CGE",
  "EEPA",
  "Luz Andes",
  "Sin conexión",
] as const;
export type OfficialUtility = (typeof OFFICIAL_UTILITIES)[number];

export const UNSPECIFIED_UTILITY_LABEL = "Sin especificar" as const;
export type NormalizedUtilityLabel =
  | OfficialUtility
  | typeof UNSPECIFIED_UTILITY_LABEL;

export const EDITABLE_UTILITY_KEYS = [
  "Enel",
  "CGE",
  "EEPA",
  "Luz Andes",
] as const;
export type EditableUtilityKey = (typeof EDITABLE_UTILITY_KEYS)[number];

export interface QuoteCoordinates {
  lat: number;
  lng: number;
}

export interface QuoteNoteEntry {
  id: string;
  text: string;
  createdAt: string;
  authorId: string | null;
  authorName: string;
  authorRole: AdminRole | "Sistema";
}

export const QUOTE_ACTIVITY_TYPES = [
  "created",
  "status_changed",
  "installed_at_changed",
  "note_added",
  "note_deleted",
  "whatsapp_contact",
  "maintenance_logged",
  "final_proposal_updated",
  "documents_updated",
] as const;
export type QuoteActivityType = (typeof QUOTE_ACTIVITY_TYPES)[number];

export const INSTALLATION_DOCUMENT_KEYS = [
  "cedula_identidad",
  "boleta_electrica",
  "dominio_propiedad",
  "poder_mandato",
  "contrato_netbilling",
] as const;
export type InstallationDocumentKey =
  (typeof INSTALLATION_DOCUMENT_KEYS)[number];

export type InstallationDocumentStatus =
  | "pending"
  | "uploaded"
  | "needs_resubmission";

export interface InstallationDocumentFile {
  id: string;
  fileName: string;
  storagePath: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
  uploadedByName: string;
}

export interface InstallationDocumentRecord {
  key: InstallationDocumentKey;
  status: InstallationDocumentStatus;
  files: InstallationDocumentFile[];
  rejectionReason?: string | null;
  updatedAt?: string | null;
  updatedByName?: string | null;
}

export type InstallationDocumentsMap = Record<
  InstallationDocumentKey,
  InstallationDocumentRecord
>;

export const INSTALLATION_STAGES = [
  "Por instalar",
  "En instalación",
  "Instalada",
] as const;
export type InstallationStage = (typeof INSTALLATION_STAGES)[number];

export const PAYMENT_METHOD_OPTIONS = [
  "Por definir",
  "Transferencia bancaria (10 % dcto · 75 % / 25 %)",
  "Tarjeta de crédito Itaú / Santander (hasta 48 cuotas sin interés)",
  "Tarjeta de crédito otros bancos (hasta 24 cuotas)",
] as const;
export type PaymentMethodOption = (typeof PAYMENT_METHOD_OPTIONS)[number];

export type FinalProposalStatus = "draft" | "final";

export interface FinalProposalSpec {
  status: FinalProposalStatus;
  stage: InstallationStage;
  finalCostClp: number | null;
  paymentMethod: PaymentMethodOption;
  validityDays: number;
  scopeNotes: string;
  origin: "cotizador" | "manual";
  createdAt: string;
  updatedAt: string;
  updatedByName: string;
}

export interface QuoteInitialSnapshot {
  nombre: string;
  telefono: string;
  email: string;
  comuna: string;
  direccion: string;
  utility: NormalizedUtilityLabel;
  techo: NormalizedRoofLabel;
  sistema: SystemType;
  panels: number | null;
  panelWatts: number | null;
  panelType: string | null;
  kwp: number | null;
  estKwhMonth: number | null;
  inverterLabel: string | null;
  batteryCount: number | null;
  batteryKwh: number | null;
  totalCostClp: number | null;
  monthlyBenefitClp: number | null;
  annualSavingsClp: number | null;
}

export interface QuoteComparisonRow {
  readonly id: string;
  readonly label: string;
  readonly initialValue: string;
  readonly finalValue: string;
}

export interface QuoteActivityEntry {
  id: string;
  type: QuoteActivityType;
  summary: string;
  detail?: string | null;
  noteId?: string | null;
  createdAt: string;
  actorId: string | null;
  actorName: string;
  actorRole: AdminRole | "Sistema";
}

export interface QuoteFinancingPlan {
  paymentMode: "cuotas" | "transferencia";
  bankId: "santander" | "itau" | "otros-bancos" | null;
  bankName: string | null;
  installments: number | null;
  downPaymentPct: number;
  downPaymentClp: number;
  financedAmountClp: number;
  monthlyInstallmentClp: number;
  netMonthlyPayableClp: number;
  monthlyPositiveBalanceClp: number;
  savingsCoveragePct: number;
  transferDiscountClp: number;
  transferFinalTotalClp: number;
  summaryLabel: string;
}

export interface NormalizedQuote {
  id: string;
  createdAt: string;
  installedAt?: string | null;
  status: LeadStatus;
  notes: string;
  noteEntries?: QuoteNoteEntry[];
  activityLog?: QuoteActivityEntry[];
  timelineSeenBy?: Record<string, string>;
  finalProposal?: FinalProposalSpec | null;
  initialSnapshot?: QuoteInitialSnapshot | null;
  installationDocuments?: InstallationDocumentsMap;
  financingPlan?: QuoteFinancingPlan | null;
  source: string | null;
  nombre: string;
  telefono: string;
  email: string;
  ownerRelation: string | null;
  comuna: string;
  direccion: string;
  utility: NormalizedUtilityLabel;
  coordinates: QuoteCoordinates | null;
  sistema: SystemType;
  techo: NormalizedRoofLabel;
  rawTecho: string | null;
  estetica: number | null;
  billClp: number | null;
  kwhMonth: number | null;
  panels: number | null;
  panelWatts: number | null;
  panelType: string | null;
  kwp: number | null;
  estKwhMonth: number | null;
  inverterLabel: string | null;
  batteryCount: number | null;
  batteryKwh: number | null;
  totalCostClp: number | null;
  monthlyBenefitClp: number | null;
  annualSavingsClp: number | null;
  surplusClpMonth: number | null;
  paybackYears: number | null;
}

export interface PeriodFilter {
  year: number | "all";
  month: number | "all";
}

export interface MonthOption {
  value: number;
  label: string;
}

export interface QuoteFilters {
  query?: string;
  sistema?: SystemType | "Todas" | "";
  techo?: NormalizedRoofLabel | "Todos" | "";
  status?: LeadStatus | "Todos" | "";
  year?: number | "all";
  month?: number | "all";
}

export interface CategoryCountItem<T extends string = string> {
  label: T;
  count: number;
  percentage: number;
}

export interface ComunaCountItem {
  name: string;
  count: number;
  percentage: number;
}

export interface AestheticsBreakdown {
  fullBlackCount: number;
  standardCount: number;
  classifiedTotal: number;
  omittedCount: number;
  fullBlackPct: number;
  standardPct: number;
}

export interface DashboardStats {
  totalQuotes: number;
  newCount: number;
  pipelineClp: number;
  pipelineQuoteCount: number;
  avgTicketClp: number;
  avgKwp: number;
  avgPanels: number;
  visitsOrClosedCount: number;
  visitsOrClosedPct: number;
  bySystem: CategoryCountItem<SystemType>[];
  byRoof: CategoryCountItem<NormalizedRoofLabel>[];
  topComunas: ComunaCountItem[];
  aestheticsBreakdown: AestheticsBreakdown;
  byUtility: CategoryCountItem<NormalizedUtilityLabel>[];
}

export interface PricingConfig {
  onGridPricePerKwp: number;
  hybridOffGridPricePerKwp: number;
  batteryPriceClp: number;
  clpPerWatt: number;
  kwhPerKwpMonth: number;
  panelWatts: number;
}

export interface EditableUtilityTariff {
  name: string;
  buyRate: number;
  injectRate: number;
}

export type EditableUtilityTariffs = Record<
  EditableUtilityKey,
  EditableUtilityTariff
>;

export interface PlatformSwitches {
  cotizadorActive: boolean;
  showPricesToClient: boolean;
  maintenanceMode: boolean;
  notifyQuotesByEmail?: boolean;
  notifyQuotesByWhatsapp?: boolean;
}

export interface PlatformConfig {
  pricing: PricingConfig;
  tariffs: EditableUtilityTariffs;
  switches: PlatformSwitches;
  updatedAt?: string;
}

export interface PublicAdminAccount {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  status: AdminAccountStatus;
  isOwner: boolean;
  createdAt: string;
  lastLoginAt?: string | null;
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  actorId: string | null;
  actorName: string;
  actorRole: AdminRole | "Sistema";
  action: string;
}

export interface AdminBackupPayload {
  exportedAt: string;
  config: PlatformConfig;
  accounts: PublicAdminAccount[];
  quotes: unknown[];
  audit: AuditEntry[];
}
