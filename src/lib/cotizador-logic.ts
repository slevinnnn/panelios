export type OwnerType = "owner" | "third" | "tenant";

export type RoofType =
  | "teja-chilena"
  | "teja-asfaltica"
  | "zinc"
  | "pizarreno"
  | "teja-cemento"
  | "losa-cemento";

export type SystemType = "On-Grid" | "Híbrido" | "Off-Grid";

export type UtilityKey =
  | "Enel"
  | "CGE"
  | "EEPA"
  | "Luz Andes"
  | "Sin conexión";

export type BillMode = "clp" | "kwh";

export interface ComunaOption {
  readonly name: string;
  readonly lat: number;
  readonly lng: number;
}

export interface RoofOption {
  readonly id: RoofType;
  readonly title: string;
  readonly swatch: string;
  readonly imageSrc: string;
  readonly desc: string;
}

export interface UtilityTariff {
  readonly name: string;
  readonly buyRate: number;
  readonly injectRate: number;
}

export interface CotizadorState {
  step: number;
  owner: OwnerType | null;
  comuna: string;
  address: string;
  lat: number;
  lng: number;
  pinConfirmed: boolean;
  utility: UtilityKey | null;
  billMode: BillMode;
  billClp: number;
  kwhMonth: number;
  system: SystemType | null;
  autonomyHours: number;
  roof: RoofType | null;
  aesthetics: number;
}

export type QuoteInput = Pick<
  CotizadorState,
  "billClp" | "aesthetics" | "system" | "roof" | "comuna" | "utility"
>;

export interface CotizadorRuntimePricing {
  readonly onGridPricePerKwp?: number;
  readonly hybridOffGridPricePerKwp?: number;
  readonly batteryPriceClp?: number;
  readonly clpPerWatt?: number;
  readonly kwhPerKwpMonth?: number;
  readonly panelWatts?: number;
  readonly tariffs?: Readonly<Partial<Record<UtilityKey, UtilityTariff>>>;
}

export interface QuoteResult {
  wattsNeeded: number;
  kwpNeeded: number;
  kwhNeededMonth: number;
  kwhPerKwpMonth: number;
  panels: number;
  panelWatts: number;
  pricePerKwp: number;
  pricePerPanel: number;
  batteryPriceClp: number;
  installedWatts: number;
  kwp: number;
  estKwhMonth: number;
  totalCostClp: number;
  baseSystemCostClp: number;
  batteriesCostClp: number;
  isFullBlack: boolean;
  panelType: string;
  inverterLabel: string;
  batteryCount: number;
  batteryKwh: number;
  batteryModules: number;
  blackRoofApplied: boolean;
  tariff: UtilityTariff;
  canInject: boolean;
  surplusKwp: number;
  surplusKwhMonth: number;
  surplusClpMonth: number;
  billCoveredClp: number;
  monthlyBenefitClp: number;
  annualSavingsClp: number;
  paybackYears: number;
}

export interface CotizacionContact {
  nombre: string;
  telefono: string;
  email: string;
}

export interface CotizacionFinancingInput {
  paymentMode: "cuotas" | "transferencia";
  bankId: "santander" | "itau" | "otros-bancos" | null;
  installments: number | null;
  downPaymentPct: number;
}

export interface CotizacionPayload {
  source: "cotizador-interactivo-panelios";
  owner: OwnerType | null;
  ubicacion: {
    comuna: string;
    address: string;
    lat: number;
    lng: number;
    utility: UtilityKey;
  };
  consumo: {
    billMode: BillMode;
    billClp: number;
    kwhMonth: number;
  };
  sistema: SystemType;
  techo: RoofType | null;
  estetica: number;
  calculo: {
    panels: number;
    panelWatts: number;
    panelType: string;
    kwp: number;
    estKwhMonth: number;
    inverterLabel: string;
    batteryCount: number;
    batteryKwh: number;
    totalCostClp: number;
    monthlyBenefitClp: number;
    annualSavingsClp: number;
    surplusClpMonth: number;
    paybackYears: number;
  };
  financiamiento?: CotizacionFinancingInput;
  contacto: CotizacionContact;
}

export const TOTAL_STEPS = 7;
export const MAX_PANELS = 20;
export const PANEL_WATTS_MIN = 300;
export const PANEL_WATTS_MAX = 1000;
export const DEFAULT_PANEL_WATTS = 585;
export const STANDARD_PANEL_WATTS = DEFAULT_PANEL_WATTS;
export const STANDARD_PANEL_LABEL = `Monocristalino Tier 1 ${STANDARD_PANEL_WATTS}W+`;

export function formatPanelWattsPlus(watts: number): string {
  const safe = resolveValidPanelWatts(watts, DEFAULT_PANEL_WATTS);
  return `${safe}W+`;
}

export function buildStandardPanelLabel(watts: number): string {
  return `Monocristalino Tier 1 ${formatPanelWattsPlus(watts)}`;
}

export function resolveValidPanelWatts(
  candidate: unknown,
  fallback = DEFAULT_PANEL_WATTS
): number {
  if (
    typeof candidate === "number" &&
    Number.isFinite(candidate) &&
    Number.isInteger(candidate) &&
    candidate >= PANEL_WATTS_MIN &&
    candidate <= PANEL_WATTS_MAX
  ) {
    return candidate;
  }
  return fallback;
}

export const DEFAULT_ON_GRID_PRICE_PER_KWP = 850000;
export const DEFAULT_HYBRID_OFF_GRID_PRICE_PER_KWP = 920000;
export const DEFAULT_BATTERY_PRICE_CLP = 1300000;
export const DEFAULT_CLP_PER_WATT = 17.6;
export const DEFAULT_KWH_PER_KWP_MONTH = 130;
export const KWH_PER_KWP_MIN = 50;
export const KWH_PER_KWP_MAX = 300;

export function resolveValidKwhPerKwpMonth(
  candidate: unknown,
  fallback = DEFAULT_KWH_PER_KWP_MONTH
): number {
  if (
    typeof candidate === "number" &&
    Number.isFinite(candidate) &&
    candidate >= KWH_PER_KWP_MIN &&
    candidate <= KWH_PER_KWP_MAX
  ) {
    return candidate;
  }
  return fallback;
}

export const INITIAL_COTIZADOR_STATE: CotizadorState = {
  step: 1,
  owner: null,
  comuna: "La Florida",
  address: "",
  lat: -33.5227,
  lng: -70.5983,
  pinConfirmed: false,
  utility: "Enel",
  billMode: "clp",
  billClp: 0,
  kwhMonth: 0,
  system: null,
  autonomyHours: 8,
  roof: null,
  aesthetics: 5,
};

export const ROOF_NAMES: Readonly<Record<RoofType, string>> = {
  "teja-chilena": "Teja chilena",
  "teja-asfaltica": "Teja asfáltica",
  zinc: "Zinc metálico",
  pizarreno: "Pizarreño",
  "teja-cemento": "Teja de cemento",
  "losa-cemento": "Losa de cemento",
};

export const ROOF_OPTIONS: readonly RoofOption[] = [
  {
    id: "teja-chilena",
    title: "Teja chilena",
    swatch: "#b4532a",
    imageSrc: "/assets/cotizador/techos/teja-chilena.webp",
    desc: "Arcilla curva tradicional",
  },
  {
    id: "teja-asfaltica",
    title: "Teja asfáltica",
    swatch: "#374151",
    imageSrc: "/assets/cotizador/techos/teja-asfaltica.webp",
    desc: "Compatible con acabado negro",
  },
  {
    id: "zinc",
    title: "Zinc",
    swatch: "#94a3b8",
    imageSrc: "/assets/cotizador/techos/zinc.webp",
    desc: "Plancha metálica acanalada",
  },
  {
    id: "pizarreno",
    title: "Pizarreño",
    swatch: "#64748b",
    imageSrc: "/assets/cotizador/techos/pizarreno.webp",
    desc: "Fibrocemento ondulado",
  },
  {
    id: "teja-cemento",
    title: "Teja de cemento",
    swatch: "#c65d3b",
    imageSrc: "/assets/cotizador/techos/teja-cemento.webp",
    desc: "Teja de hormigón ondulado",
  },
  {
    id: "losa-cemento",
    title: "Losa de cemento",
    swatch: "#cbd5e1",
    imageSrc: "/assets/cotizador/techos/losa-cemento.webp",
    desc: "Techo plano con soportes",
  },
];

// Roofs compatible with dark/black tile or dark architectural finish when aesthetics > 5
export const BLACK_ROOF_COMPATIBLE: ReadonlySet<RoofType> = new Set<RoofType>([
  "teja-asfaltica",
  "teja-cemento",
  "zinc",
]);

// Tarifas reguladas vigentes Nov 2026 (Gran Santiago):
// Compra BT1 ($/kWh c/IVA) e Inyección Net Billing BT ($/kWh neto exento de IVA)
export const UTILITY_TARIFFS: Readonly<Record<UtilityKey, UtilityTariff>> = {
  Enel: { name: "Enel Distribución", buyRate: 246.51, injectRate: 110.46 },
  CGE: { name: "CGE", buyRate: 248.38, injectRate: 107.24 },
  EEPA: { name: "EEPA", buyRate: 273.44, injectRate: 100.05 },
  "Luz Andes": { name: "Luz Andes", buyRate: 240.62, injectRate: 110.46 },
  "Sin conexión": {
    name: "Sin conexión eléctrica",
    buyRate: 246.51,
    injectRate: 0,
  },
};

// Solo estas 4 comunas del Gran Santiago tienen más de una distribuidora eléctrica:
export const MULTI_UTILITY_COMUNAS: Readonly<
  Record<string, readonly UtilityKey[]>
> = {
  "Puente Alto": ["CGE", "EEPA"],
  Maipú: ["Enel", "CGE"],
  "Lo Barnechea": ["Enel", "Luz Andes"],
  "La Granja": ["Enel", "CGE"],
};

// Comunas 100% CGE dentro de las 37 del Gran Santiago (el resto de las 33 únicas son 100% Enel)
export const CGE_ONLY_COMUNAS: ReadonlySet<string> = new Set<string>([
  "El Bosque",
  "La Pintana",
  "Padre Hurtado",
  "Pirque",
  "San Bernardo",
  "San José de Maipo",
]);

// 37 Comunas del Gran Santiago (32 Provincia de Santiago + Puente Alto, San Bernardo, Padre Hurtado, Pirque, San José de Maipo)
export const COMUNAS_SANTIAGO: readonly ComunaOption[] = [
  { name: "Cerrillos", lat: -33.4969, lng: -70.7131 },
  { name: "Cerro Navia", lat: -33.4239, lng: -70.7428 },
  { name: "Conchalí", lat: -33.3845, lng: -70.6742 },
  { name: "El Bosque", lat: -33.5625, lng: -70.6758 },
  { name: "Estación Central", lat: -33.4586, lng: -70.6994 },
  { name: "Huechuraba", lat: -33.3683, lng: -70.6353 },
  { name: "Independencia", lat: -33.4161, lng: -70.6636 },
  { name: "La Cisterna", lat: -33.5333, lng: -70.6625 },
  { name: "La Florida", lat: -33.5227, lng: -70.5983 },
  { name: "La Granja", lat: -33.5389, lng: -70.6253 },
  { name: "La Pintana", lat: -33.5833, lng: -70.6333 },
  { name: "La Reina", lat: -33.4444, lng: -70.5389 },
  { name: "Las Condes", lat: -33.4117, lng: -70.5669 },
  { name: "Lo Barnechea", lat: -33.3522, lng: -70.5178 },
  { name: "Lo Espejo", lat: -33.5225, lng: -70.6869 },
  { name: "Lo Prado", lat: -33.4453, lng: -70.7256 },
  { name: "Macul", lat: -33.4886, lng: -70.6000 },
  { name: "Maipú", lat: -33.5106, lng: -70.7573 },
  { name: "Ñuñoa", lat: -33.4569, lng: -70.6036 },
  { name: "Padre Hurtado", lat: -33.5719, lng: -70.8181 },
  { name: "Pedro Aguirre Cerda", lat: -33.4892, lng: -70.6761 },
  { name: "Peñalolén", lat: -33.4864, lng: -70.5419 },
  { name: "Pirque", lat: -33.6333, lng: -70.5736 },
  { name: "Providencia", lat: -33.4288, lng: -70.6111 },
  { name: "Pudahuel", lat: -33.4417, lng: -70.7706 },
  { name: "Puente Alto", lat: -33.6117, lng: -70.5758 },
  { name: "Quilicura", lat: -33.3642, lng: -70.7289 },
  { name: "Quinta Normal", lat: -33.4286, lng: -70.6994 },
  { name: "Recoleta", lat: -33.4061, lng: -70.6425 },
  { name: "Renca", lat: -33.4033, lng: -70.7278 },
  { name: "San Bernardo", lat: -33.5922, lng: -70.7000 },
  { name: "San Joaquín", lat: -33.4958, lng: -70.6283 },
  { name: "San José de Maipo", lat: -33.6406, lng: -70.3536 },
  { name: "San Miguel", lat: -33.4964, lng: -70.6514 },
  { name: "San Ramón", lat: -33.5417, lng: -70.6428 },
  { name: "Santiago", lat: -33.4489, lng: -70.6693 },
  { name: "Vitacura", lat: -33.3908, lng: -70.5778 },
];

export function getDefaultUtilityForComuna(
  comunaName: string
): UtilityKey | null {
  if (MULTI_UTILITY_COMUNAS[comunaName]) return null;
  return CGE_ONLY_COMUNAS.has(comunaName) ? "CGE" : "Enel";
}

export function getActiveTariff(
  comuna: string,
  utility: UtilityKey | null,
  tariffs?: Readonly<Partial<Record<UtilityKey, UtilityTariff>>>
): UtilityTariff {
  const key = utility ?? getDefaultUtilityForComuna(comuna) ?? "Enel";
  if (tariffs) {
    const custom = tariffs[key];
    if (custom) return custom;
    if (key === "Sin conexión" && tariffs.Enel) {
      return {
        name: "Sin conexión eléctrica",
        buyRate: tariffs.Enel.buyRate,
        injectRate: 0,
      };
    }
  }
  return UTILITY_TARIFFS[key] ?? UTILITY_TARIFFS["Enel"];
}

export function normalizeStr(str: string): string {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function filterComunas(query: string): readonly ComunaOption[] {
  const qNorm = normalizeStr(query.trim());
  return qNorm
    ? COMUNAS_SANTIAGO.filter((c) => normalizeStr(c.name).includes(qNorm))
    : COMUNAS_SANTIAGO;
}

function resolvePositiveRuntimeNumber(
  candidate: number | undefined,
  fallback: number
): number {
  return typeof candidate === "number" &&
    Number.isFinite(candidate) &&
    candidate > 0
    ? candidate
    : fallback;
}

// Fórmula oficial de dimensionamiento, precios y ahorro Net Billing de Panelios:
// 1) Consumo mensual (kWh/mes) = boleta CLP / tarifa compra BT1 de la distribuidora
// 2) Paneles = ceil(consumo_kWh_mes / (kwhPerKwpMonth * (panelWatts / 1000)))  [130 kWh/kWp·mes por defecto]
// 3) Precio total según solución (tarifas configurables por panel desde Super Admin):
//    - On-Grid: paneles * onGridPricePerPanel
//    - Híbrido / Off-Grid: paneles * hybridOffGridPricePerPanel + baterías * batteryPriceClp (1 batería cada 6 kWp)
export function computeQuote(
  input: QuoteInput,
  runtimePricing?: CotizadorRuntimePricing
): QuoteResult {
  const onGridPricePerPanel = resolvePositiveRuntimeNumber(
    runtimePricing?.onGridPricePerKwp,
    DEFAULT_ON_GRID_PRICE_PER_KWP
  );
  const hybridOffGridPricePerPanel = resolvePositiveRuntimeNumber(
    runtimePricing?.hybridOffGridPricePerKwp,
    DEFAULT_HYBRID_OFF_GRID_PRICE_PER_KWP
  );
  const batteryPriceClp = resolvePositiveRuntimeNumber(
    runtimePricing?.batteryPriceClp,
    DEFAULT_BATTERY_PRICE_CLP
  );
  const kwhPerKwpMonth = resolveValidKwhPerKwpMonth(
    runtimePricing?.kwhPerKwpMonth,
    DEFAULT_KWH_PER_KWP_MONTH
  );

  // Tarifa eléctrica activa de la distribuidora (compra BT1 e inyección Net Billing)
  const tariff = getActiveTariff(
    input.comuna,
    input.utility,
    runtimePricing?.tariffs
  );
  const safeBuyRate = resolvePositiveRuntimeNumber(
    tariff.buyRate,
    UTILITY_TARIFFS.Enel.buyRate
  );

  const isFullBlack = false;
  const panelWatts = resolveValidPanelWatts(
    runtimePricing?.panelWatts,
    STANDARD_PANEL_WATTS
  );
  const panelKwp = panelWatts / 1000;
  const kwhPerPanelMonth = kwhPerKwpMonth * panelKwp;

  const kwhNeededMonth = input.billClp > 0 ? input.billClp / safeBuyRate : 0;
  const kwpNeeded = kwhNeededMonth / kwhPerKwpMonth;
  const wattsNeeded = kwpNeeded * 1000;

  const panels =
    input.billClp <= 0
      ? 0
      : Math.max(
          1,
          Math.min(MAX_PANELS, Math.ceil(kwhNeededMonth / kwhPerPanelMonth))
        );
  const installedWatts = panels * panelWatts;
  const kwp = installedWatts / 1000;
  const estKwhMonth = Math.round(kwp * kwhPerKwpMonth);
  const panelType = buildStandardPanelLabel(panelWatts);

  // Inverter sizing
  let invKw = 3;
  if (kwp > 3.2 && kwp <= 5.2) invKw = 5;
  else if (kwp > 5.2 && kwp <= 8.2) invKw = 8;
  else if (kwp > 8.2) invKw = 10;

  const sys: SystemType = input.system ?? "On-Grid";
  const inverterLabel = `Inversor ${sys} ${invKw} kW`;

  // Battery count (1 batería cada 6 kWp instalados) & pricing by panel
  const pricePerPanel =
    sys === "On-Grid" ? onGridPricePerPanel : hybridOffGridPricePerPanel;
  const batteryCount =
    sys === "Híbrido" || sys === "Off-Grid"
      ? kwp > 0
        ? Math.max(1, Math.ceil(kwp / 6))
        : 1
      : 0;
  const batteryModules = Math.min(3, batteryCount);
  const batteryKwh = batteryCount * 6; // 6 kWp coverage per battery unit

  const baseSystemCostClp = panels > 0 ? Math.round(panels * pricePerPanel) : 0;
  const batteriesCostClp = batteryCount * batteryPriceClp;
  const totalCostClp = panels > 0 ? baseSystemCostClp + batteriesCostClp : 0;

  // Monthly savings & positive balance (saldo a favor) using comuna/utility Net Billing injection rate
  const canInject = sys !== "Off-Grid" && input.utility !== "Sin conexión";
  const surplusKwp = kwp > 0 ? Math.max(0, kwp - kwpNeeded) : 0;
  const rawSurplusKwhMonth =
    kwp > 0 ? Math.max(0, kwp * kwhPerKwpMonth - kwhNeededMonth) : 0;
  const surplusKwhMonth = canInject ? Math.round(rawSurplusKwhMonth) : 0;
  const surplusClpMonth = canInject
    ? Math.round(rawSurplusKwhMonth * tariff.injectRate)
    : 0;
  const billCoveredClp = kwp > 0 ? input.billClp : 0;
  const monthlyBenefitClp = billCoveredClp + surplusClpMonth;
  const annualSavingsClp = monthlyBenefitClp * 12;
  const paybackYears =
    annualSavingsClp > 0 && totalCostClp > 0
      ? totalCostClp / annualSavingsClp
      : 0;

  const blackRoofApplied = false;

  return {
    wattsNeeded,
    kwpNeeded,
    kwhNeededMonth,
    kwhPerKwpMonth,
    panels,
    panelWatts,
    pricePerKwp: pricePerPanel,
    pricePerPanel,
    batteryPriceClp,
    installedWatts,
    kwp,
    estKwhMonth,
    totalCostClp,
    baseSystemCostClp,
    batteriesCostClp,
    isFullBlack,
    panelType,
    inverterLabel,
    batteryCount,
    batteryKwh,
    batteryModules,
    blackRoofApplied,
    tariff,
    canInject,
    surplusKwp,
    surplusKwhMonth,
    surplusClpMonth,
    billCoveredClp,
    monthlyBenefitClp,
    annualSavingsClp,
    paybackYears,
  };
}

export function formatPayback(years: number): string {
  if (!years || !Number.isFinite(years) || years <= 0) return "—";
  const totalMonths = Math.round(years * 12);
  const y = Math.floor(totalMonths / 12);
  const m = totalMonths % 12;
  if (y === 0) return `${m} ${m === 1 ? "mes" : "meses"}`;
  if (m === 0) return `${y} ${y === 1 ? "año" : "años"}`;
  return `${y} ${y === 1 ? "año" : "años"} y ${m} ${m === 1 ? "mes" : "meses"}`;
}

export function canProceedStep(state: CotizadorState): boolean {
  if (state.step === 1)
    return state.owner === "owner" || state.owner === "third";
  if (state.step === 2) {
    const isMulti = Boolean(MULTI_UTILITY_COMUNAS[state.comuna]);
    return (!isMulti || Boolean(state.utility)) && state.pinConfirmed;
  }
  if (state.step === 3) return Boolean(state.roof);
  if (state.step === 4) return state.billClp > 0;
  if (state.step === 5) return Boolean(state.system);
  if (state.step === 6) return state.aesthetics >= 1;
  return false;
}

export function convertBillOnSliderInput(
  mode: BillMode,
  value: number,
  buyRate: number
): { billClp: number; kwhMonth: number } {
  const safeBuyRate = resolvePositiveRuntimeNumber(
    buyRate,
    UTILITY_TARIFFS.Enel.buyRate
  );
  if (mode === "clp") {
    return {
      billClp: value,
      kwhMonth: Math.round(value / safeBuyRate),
    };
  }
  return {
    kwhMonth: value,
    billClp: Math.round(value * safeBuyRate),
  };
}

export function resolveUtilityOnDisableNoGrid(comuna: string): UtilityKey {
  return (
    getDefaultUtilityForComuna(comuna) ??
    MULTI_UTILITY_COMUNAS[comuna]?.[0] ??
    "Enel"
  );
}

export function buildCotizacionPayload(
  state: CotizadorState,
  quote: QuoteResult,
  contact: CotizacionContact,
  financing?: CotizacionFinancingInput | null
): CotizacionPayload {
  return {
    source: "cotizador-interactivo-panelios",
    owner: state.owner,
    ubicacion: {
      comuna: state.comuna,
      address: state.address,
      lat: state.lat,
      lng: state.lng,
      utility:
        state.utility ?? getDefaultUtilityForComuna(state.comuna) ?? "Enel",
    },
    consumo: {
      billMode: state.billMode,
      billClp: state.billClp,
      kwhMonth: state.kwhMonth,
    },
    sistema: state.system ?? "On-Grid",
    techo: state.roof,
    estetica: state.aesthetics,
    calculo: {
      panels: quote.panels,
      panelWatts: quote.panelWatts,
      panelType: quote.panelType,
      kwp: quote.kwp,
      estKwhMonth: quote.estKwhMonth,
      inverterLabel: quote.inverterLabel,
      batteryCount: quote.batteryCount,
      batteryKwh: quote.batteryKwh,
      totalCostClp: quote.totalCostClp,
      monthlyBenefitClp: quote.monthlyBenefitClp,
      annualSavingsClp: quote.annualSavingsClp,
      surplusClpMonth: quote.surplusClpMonth,
      paybackYears: quote.paybackYears,
    },
    ...(financing ? { financiamiento: financing } : {}),
    contacto: {
      nombre: contact.nombre,
      telefono: contact.telefono,
      email: contact.email,
    },
  };
}
