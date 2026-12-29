import {
  computeQuote,
  type CotizadorRuntimePricing,
  type SystemType,
} from "@/lib/cotizador-logic";

export type FinancingBankId = "santander" | "itau" | "otros-bancos";
export type FinancingPaymentMode = "cuotas" | "transferencia";
export type FinancingSystemPresetId = "on-grid" | "hibrido" | "off-grid";

export const TRANSFER_DISCOUNT_RATE = 0.1;
export const TRANSFER_DISCOUNT_PCT = 10;

export const PROJECT_AMOUNT_MIN_CLP = 2_500_000;
export const PROJECT_AMOUNT_MAX_CLP = 25_000_000;
export const PROJECT_AMOUNT_STEP_CLP = 100_000;

export const DOWN_PAYMENT_MIN_PCT = 0;
export const DOWN_PAYMENT_MAX_PCT = 50;
export const DOWN_PAYMENT_STEP_PCT = 5;

export const MONTHLY_BILL_MIN_CLP = 40_000;
export const MONTHLY_BILL_MAX_CLP = 350_000;
export const MONTHLY_BILL_STEP_CLP = 5_000;

export interface FinancingBankOption {
  readonly id: FinancingBankId;
  readonly name: string;
  readonly shortName: string;
  readonly badge: string;
  readonly maxInstallments: 48 | 24;
  readonly installmentOptions: readonly number[];
}

export interface FinancingSystemPreset {
  readonly id: FinancingSystemPresetId;
  readonly label: SystemType;
  readonly summary: string;
  readonly projectAmountClp: number;
  readonly monthlyBillClp: number;
}

export interface FinancingSimulationInput {
  readonly paymentMode: FinancingPaymentMode;
  readonly bankId: FinancingBankId;
  readonly installments: number;
  readonly projectAmountClp: number;
  readonly downPaymentPct: number;
  readonly monthlyBillClp: number;
}

export interface FinancingSimulationResult {
  readonly paymentMode: FinancingPaymentMode;
  readonly bank: FinancingBankOption;
  readonly installments: number;
  readonly projectAmountClp: number;
  readonly downPaymentPct: number;
  readonly downPaymentClp: number;
  readonly financedAmountClp: number;
  readonly monthlyInstallmentClp: number;
  readonly interestRatePct: 0;
  readonly totalInterestClp: 0;
  readonly monthlyBillClp: number;
  readonly estimatedMonthlySavingsClp: number;
  readonly savingsCoveragePct: number;
  readonly netMonthlyDifferenceClp: number;
  readonly netMonthlyPayableClp: number;
  readonly monthlyPositiveBalanceClp: number;
  readonly isSelfFinancing: boolean;
  readonly transferDiscountRate: number;
  readonly transferDiscountClp: number;
  readonly transferFinalTotalClp: number;
  readonly transferFirstMilestoneClp: number;
  readonly transferSecondMilestoneClp: number;
  readonly annualSavingsClp: number;
  readonly transferPaybackYears: number;
}

export interface ParsedCotizadorFinancingPlan {
  readonly system: SystemType | null;
  readonly paymentMode: FinancingPaymentMode;
  readonly bankId: FinancingBankId | null;
  readonly bankName: string | null;
  readonly installments: number | null;
  readonly downPaymentPct: number;
  readonly summaryLabel: string;
}

export const FINANCING_BANK_OPTIONS: readonly FinancingBankOption[] = [
  {
    id: "santander",
    name: "Banco Santander",
    shortName: "Santander",
    badge: "Hasta 48 cuotas sin interés",
    maxInstallments: 48,
    installmentOptions: [12, 24, 36, 48],
  },
  {
    id: "itau",
    name: "Banco Itaú",
    shortName: "Itaú",
    badge: "Hasta 48 cuotas sin interés",
    maxInstallments: 48,
    installmentOptions: [12, 24, 36, 48],
  },
  {
    id: "otros-bancos",
    name: "Otros bancos",
    shortName: "Otros bancos",
    badge: "Hasta 24 cuotas sin interés",
    maxInstallments: 24,
    installmentOptions: [6, 12, 18, 24],
  },
] as const;

export const FINANCING_SYSTEM_PRESETS: readonly FinancingSystemPreset[] = [
  {
    id: "on-grid",
    label: "On-Grid",
    summary: "Conectado a la red con Net Billing para máximo ahorro mensual.",
    projectAmountClp: 5_200_000,
    monthlyBillClp: 110_000,
  },
  {
    id: "hibrido",
    label: "Híbrido",
    summary: "Ahorro diario más respaldo automático con batería ante cortes.",
    projectAmountClp: 6_900_000,
    monthlyBillClp: 135_000,
  },
  {
    id: "off-grid",
    label: "Off-Grid",
    summary: "Independencia total con banco de baterías en zonas sin red.",
    projectAmountClp: 7_600_000,
    monthlyBillClp: 150_000,
  },
] as const;

/**
 * Calcula los montos de referencia de los 3 presets de financiamiento usando
 * exactamente los precios y tarifas vigentes configurados en el Super Admin.
 */
export function buildDynamicFinancingPresets(
  runtimePricing?: CotizadorRuntimePricing,
): readonly FinancingSystemPreset[] {
  if (!runtimePricing) return FINANCING_SYSTEM_PRESETS;

  return FINANCING_SYSTEM_PRESETS.map((preset) => {
    const quote = computeQuote(
      {
        billClp: preset.monthlyBillClp,
        aesthetics: 5,
        system: preset.label,
        roof: "teja-chilena",
        comuna: "La Florida",
        utility: preset.label === "Off-Grid" ? "Sin conexión" : "Enel",
      },
      runtimePricing,
    );

    const roundedProjectClp =
      quote.totalCostClp > 0
        ? clampNumber(
            Math.round(quote.totalCostClp / PROJECT_AMOUNT_STEP_CLP) *
              PROJECT_AMOUNT_STEP_CLP,
            PROJECT_AMOUNT_MIN_CLP,
            PROJECT_AMOUNT_MAX_CLP,
          )
        : preset.projectAmountClp;

    return {
      ...preset,
      projectAmountClp: roundedProjectClp,
    };
  });
}

export const DEFAULT_FINANCING_STATE: FinancingSimulationInput = {
  paymentMode: "cuotas",
  bankId: "santander",
  installments: 48,
  projectAmountClp: FINANCING_SYSTEM_PRESETS[0].projectAmountClp,
  downPaymentPct: 0,
  monthlyBillClp: FINANCING_SYSTEM_PRESETS[0].monthlyBillClp,
};

function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function getFinancingBankById(
  bankId: FinancingBankId,
): FinancingBankOption {
  return (
    FINANCING_BANK_OPTIONS.find((item) => item.id === bankId) ??
    FINANCING_BANK_OPTIONS[0]
  );
}

export function clampInstallmentsForBank(
  bankId: FinancingBankId,
  requestedInstallments: number,
): number {
  const bank = getFinancingBankById(bankId);
  const options = bank.installmentOptions;

  if (options.includes(requestedInstallments)) {
    return requestedInstallments;
  }

  if (!Number.isFinite(requestedInstallments)) {
    return bank.maxInstallments;
  }

  if (requestedInstallments >= bank.maxInstallments) {
    return bank.maxInstallments;
  }

  if (requestedInstallments <= options[0]) {
    return options[0];
  }

  return options.reduce((closest, candidate) =>
    Math.abs(candidate - requestedInstallments) <
    Math.abs(closest - requestedInstallments)
      ? candidate
      : closest,
  );
}

/**
 * Formateo determinista en CLP (sin depender del locale del runtime SSR/browser)
 * para prevenir discrepancias de hidratación en Next.js.
 */
export function formatClp(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const sign = safe < 0 ? "-" : "";
  const absFormatted = Math.abs(safe)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${sign}$${absFormatted}`;
}

export function computeFinancingSimulation(
  input: FinancingSimulationInput,
): FinancingSimulationResult {
  const bank = getFinancingBankById(input.bankId);
  const installments = clampInstallmentsForBank(bank.id, input.installments);
  const projectAmountClp = Math.round(
    clampNumber(
      input.projectAmountClp,
      PROJECT_AMOUNT_MIN_CLP,
      PROJECT_AMOUNT_MAX_CLP,
    ),
  );
  const downPaymentPct = Math.round(
    clampNumber(
      input.downPaymentPct,
      DOWN_PAYMENT_MIN_PCT,
      DOWN_PAYMENT_MAX_PCT,
    ),
  );
  const monthlyBillClp = Math.round(
    clampNumber(
      input.monthlyBillClp,
      MONTHLY_BILL_MIN_CLP,
      MONTHLY_BILL_MAX_CLP,
    ),
  );

  const downPaymentClp = Math.round(projectAmountClp * (downPaymentPct / 100));
  const financedAmountClp = Math.max(0, projectAmountClp - downPaymentClp);
  const monthlyInstallmentClp =
    installments > 0 ? Math.round(financedAmountClp / installments) : 0;

  const estimatedMonthlySavingsClp = monthlyBillClp;
  const savingsCoveragePct =
    monthlyInstallmentClp > 0
      ? Math.min(
          100,
          Math.round((estimatedMonthlySavingsClp / monthlyInstallmentClp) * 100),
        )
      : 100;
  const netMonthlyDifferenceClp =
    monthlyInstallmentClp - estimatedMonthlySavingsClp;
  const netMonthlyPayableClp = Math.max(0, netMonthlyDifferenceClp);
  const monthlyPositiveBalanceClp = Math.max(0, -netMonthlyDifferenceClp);
  const isSelfFinancing = netMonthlyDifferenceClp <= 0;

  const transferDiscountClp = Math.round(
    projectAmountClp * TRANSFER_DISCOUNT_RATE,
  );
  const transferFinalTotalClp = Math.max(
    0,
    projectAmountClp - transferDiscountClp,
  );
  const transferFirstMilestoneClp = Math.round(transferFinalTotalClp * 0.75);
  const transferSecondMilestoneClp =
    transferFinalTotalClp - transferFirstMilestoneClp;

  const annualSavingsClp = estimatedMonthlySavingsClp * 12;
  const transferPaybackYears =
    annualSavingsClp > 0
      ? Number((transferFinalTotalClp / annualSavingsClp).toFixed(1))
      : 0;

  return {
    paymentMode: input.paymentMode,
    bank,
    installments,
    projectAmountClp,
    downPaymentPct,
    downPaymentClp,
    financedAmountClp,
    monthlyInstallmentClp,
    interestRatePct: 0,
    totalInterestClp: 0,
    monthlyBillClp,
    estimatedMonthlySavingsClp,
    savingsCoveragePct,
    netMonthlyDifferenceClp,
    netMonthlyPayableClp,
    monthlyPositiveBalanceClp,
    isSelfFinancing,
    transferDiscountRate: TRANSFER_DISCOUNT_RATE,
    transferDiscountClp,
    transferFinalTotalClp,
    transferFirstMilestoneClp,
    transferSecondMilestoneClp,
    annualSavingsClp,
    transferPaybackYears,
  };
}

export function buildCotizadorPlanHref(params: {
  readonly systemPresetId: FinancingSystemPresetId;
  readonly simulation: FinancingSimulationResult;
}): string {
  const preset =
    FINANCING_SYSTEM_PRESETS.find((item) => item.id === params.systemPresetId) ??
    FINANCING_SYSTEM_PRESETS[0];
  const query = new URLSearchParams();
  query.set("sistema", preset.label);
  query.set("pago", params.simulation.paymentMode);

  if (params.simulation.paymentMode === "cuotas") {
    query.set("banco", params.simulation.bank.id);
    query.set("cuotas", String(params.simulation.installments));
    if (params.simulation.downPaymentPct > 0) {
      query.set("pie", String(params.simulation.downPaymentPct));
    }
  } else {
    query.set("descuento", String(TRANSFER_DISCOUNT_PCT));
  }

  return `/cotizador?${query.toString()}`;
}

const VALID_SYSTEM_TYPES: ReadonlySet<string> = new Set<SystemType>([
  "On-Grid",
  "Híbrido",
  "Off-Grid",
]);

const VALID_BANK_IDS: ReadonlySet<string> = new Set<FinancingBankId>([
  "santander",
  "itau",
  "otros-bancos",
]);

export function parseCotizadorPlanFromSearch(
  search: string,
): ParsedCotizadorFinancingPlan | null {
  if (!search || search === "?") return null;

  const params = new URLSearchParams(
    search.startsWith("?") ? search.slice(1) : search,
  );
  const rawPayment = params.get("pago");
  const rawSystem = params.get("sistema");
  const system: SystemType | null =
    rawSystem && VALID_SYSTEM_TYPES.has(rawSystem)
      ? (rawSystem as SystemType)
      : null;

  if (rawPayment === "transferencia") {
    return {
      system,
      paymentMode: "transferencia",
      bankId: null,
      bankName: null,
      installments: null,
      downPaymentPct: 0,
      summaryLabel:
        "Plan seleccionado: Transferencia 75/25 · 10 % de descuento",
    };
  }

  if (rawPayment === "cuotas") {
    const rawBank = params.get("banco");
    const bankId: FinancingBankId =
      rawBank && VALID_BANK_IDS.has(rawBank)
        ? (rawBank as FinancingBankId)
        : "santander";
    const bank = getFinancingBankById(bankId);
    const rawCuotas = Number(params.get("cuotas"));
    const installments = clampInstallmentsForBank(
      bankId,
      Number.isFinite(rawCuotas) && rawCuotas > 0
        ? rawCuotas
        : bank.maxInstallments,
    );
    const rawPie = Number(params.get("pie"));
    const downPaymentPct =
      Number.isFinite(rawPie) && rawPie > 0
        ? Math.round(
            clampNumber(rawPie, DOWN_PAYMENT_MIN_PCT, DOWN_PAYMENT_MAX_PCT),
          )
        : 0;
    const pieSuffix = downPaymentPct > 0 ? ` · pie ${downPaymentPct} %` : "";

    return {
      system,
      paymentMode: "cuotas",
      bankId,
      bankName: bank.name,
      installments,
      downPaymentPct,
      summaryLabel: `Plan seleccionado: ${bank.name} · ${installments} cuotas sin interés${pieSuffix}`,
    };
  }

  return null;
}
