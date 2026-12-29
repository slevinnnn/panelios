import { describe, expect, it } from "vitest";
import {
  DEFAULT_FINANCING_STATE,
  FINANCING_BANK_OPTIONS,
  TRANSFER_DISCOUNT_RATE,
  buildCotizadorPlanHref,
  buildDynamicFinancingPresets,
  clampInstallmentsForBank,
  computeFinancingSimulation,
  formatClp,
  parseCotizadorPlanFromSearch,
} from "@/lib/financiamiento-logic";

describe("financiamiento-logic", () => {
  it("expone Santander e Itaú hasta 48 cuotas sin interés y Otros bancos hasta 24 cuotas sin interés", () => {
    const santander = FINANCING_BANK_OPTIONS.find((b) => b.id === "santander");
    const itau = FINANCING_BANK_OPTIONS.find((b) => b.id === "itau");
    const otros = FINANCING_BANK_OPTIONS.find((b) => b.id === "otros-bancos");

    expect(santander?.maxInstallments).toBe(48);
    expect(santander?.installmentOptions).toEqual([12, 24, 36, 48]);
    expect(itau?.maxInstallments).toBe(48);
    expect(itau?.installmentOptions).toEqual([12, 24, 36, 48]);
    expect(otros?.maxInstallments).toBe(24);
    expect(otros?.installmentOptions).toEqual([6, 12, 18, 24]);
  });

  it("ajusta las cuotas al cambiar de Santander/Itaú (48 o 36) hacia Otros bancos (máximo 24)", () => {
    expect(clampInstallmentsForBank("otros-bancos", 48)).toBe(24);
    expect(clampInstallmentsForBank("otros-bancos", 36)).toBe(24);
    expect(clampInstallmentsForBank("otros-bancos", 18)).toBe(18);
    expect(clampInstallmentsForBank("santander", 48)).toBe(48);
    expect(clampInstallmentsForBank("itau", 36)).toBe(36);
  });

  it("calcula cuota mensual 0% interés, pie inicial y cobertura por ahorro mensual (autopago solar)", () => {
    const result = computeFinancingSimulation({
      ...DEFAULT_FINANCING_STATE,
      bankId: "santander",
      installments: 48,
      projectAmountClp: 5_200_000,
      downPaymentPct: 0,
      monthlyBillClp: 110_000,
    });

    expect(result.downPaymentClp).toBe(0);
    expect(result.financedAmountClp).toBe(5_200_000);
    expect(result.monthlyInstallmentClp).toBe(Math.round(5_200_000 / 48));
    expect(result.interestRatePct).toBe(0);
    expect(result.totalInterestClp).toBe(0);
    expect(result.isSelfFinancing).toBe(true);
    expect(result.savingsCoveragePct).toBe(100);
    expect(result.netMonthlyDifferenceClp).toBeLessThanOrEqual(0);
    expect(result.netMonthlyPayableClp).toBe(0);
    expect(result.monthlyPositiveBalanceClp).toBe(
      110_000 - Math.round(5_200_000 / 48),
    );
  });

  it("aplica correctamente el slider de pie inicial reduciendo el saldo financiado y la cuota mensual", () => {
    const result = computeFinancingSimulation({
      paymentMode: "cuotas",
      bankId: "itau",
      installments: 48,
      projectAmountClp: 8_000_000,
      downPaymentPct: 25,
      monthlyBillClp: 120_000,
    });

    expect(result.downPaymentClp).toBe(2_000_000);
    expect(result.financedAmountClp).toBe(6_000_000);
    expect(result.monthlyInstallmentClp).toBe(125_000);
    expect(result.savingsCoveragePct).toBe(96);
    expect(result.netMonthlyDifferenceClp).toBe(5_000);
    expect(result.netMonthlyPayableClp).toBe(5_000);
    expect(result.monthlyPositiveBalanceClp).toBe(0);
    expect(result.isSelfFinancing).toBe(false);
  });

  it("calcula el 10 % de descuento exacto y hitos 75/25 para pago por transferencia", () => {
    const result = computeFinancingSimulation({
      paymentMode: "transferencia",
      bankId: "santander",
      installments: 48,
      projectAmountClp: 6_000_000,
      downPaymentPct: 20,
      monthlyBillClp: 125_000,
    });

    expect(result.transferDiscountRate).toBe(TRANSFER_DISCOUNT_RATE);
    expect(result.transferDiscountClp).toBe(600_000);
    expect(result.transferFinalTotalClp).toBe(5_400_000);
    expect(result.transferFirstMilestoneClp).toBe(4_050_000);
    expect(result.transferSecondMilestoneClp).toBe(1_350_000);
    expect(result.annualSavingsClp).toBe(1_500_000);
    expect(result.transferPaybackYears).toBe(3.6);
  });

  it("formatea montos CLP de forma determinista con punto de miles", () => {
    expect(formatClp(0)).toBe("$0");
    expect(formatClp(108333)).toBe("$108.333");
    expect(formatClp(5200000)).toBe("$5.200.000");
    expect(formatClp(-45000)).toBe("-$45.000");
  });

  it("construye y parsea de vuelta la URL de traspaso del plan hacia /cotizador", () => {
    const cuotasSim = computeFinancingSimulation({
      paymentMode: "cuotas",
      bankId: "itau",
      installments: 48,
      projectAmountClp: 6_900_000,
      downPaymentPct: 15,
      monthlyBillClp: 135_000,
    });

    const cuotasHref = buildCotizadorPlanHref({
      systemPresetId: "hibrido",
      simulation: cuotasSim,
    });
    expect(cuotasHref).toBe(
      "/cotizador?sistema=H%C3%ADbrido&pago=cuotas&banco=itau&cuotas=48&pie=15",
    );

    const parsedCuotas = parseCotizadorPlanFromSearch(cuotasHref.split("?")[1]);
    expect(parsedCuotas).toEqual({
      system: "Híbrido",
      paymentMode: "cuotas",
      bankId: "itau",
      bankName: "Banco Itaú",
      installments: 48,
      downPaymentPct: 15,
      summaryLabel:
        "Plan seleccionado: Banco Itaú · 48 cuotas sin interés · pie 15 %",
    });

    const transferSim = computeFinancingSimulation({
      ...DEFAULT_FINANCING_STATE,
      paymentMode: "transferencia",
    });
    const transferHref = buildCotizadorPlanHref({
      systemPresetId: "on-grid",
      simulation: transferSim,
    });
    const parsedTransfer = parseCotizadorPlanFromSearch(
      transferHref.split("?")[1],
    );
    expect(parsedTransfer).toEqual({
      system: "On-Grid",
      paymentMode: "transferencia",
      bankId: null,
      bankName: null,
      installments: null,
      downPaymentPct: 0,
      summaryLabel:
        "Plan seleccionado: Transferencia 75/25 · 10 % de descuento",
    });

    expect(parseCotizadorPlanFromSearch("")).toBeNull();
    expect(parseCotizadorPlanFromSearch("?foo=bar")).toBeNull();
  });

  it("buildDynamicFinancingPresets recalcula los 3 montos referenciales según precios y potencia configurados en Super Admin", () => {
    const customPresets = buildDynamicFinancingPresets({
      onGridPricePerKwp: 950000,
      hybridOffGridPricePerKwp: 1010000,
      batteryPriceClp: 1500000,
      kwhPerKwpMonth: 130,
      panelWatts: 625,
    });

    expect(customPresets).toHaveLength(3);
    const onGrid = customPresets.find((p) => p.id === "on-grid")!;
    const hybrid = customPresets.find((p) => p.id === "hibrido")!;
    const offGrid = customPresets.find((p) => p.id === "off-grid")!;

    // On-Grid ($110.000 Enel -> 446.2 kWh / 81.25 = 6 paneles * 950.000 = $5.700.000)
    expect(onGrid.projectAmountClp).toBe(5_700_000);
    // Híbrido ($135.000 Enel -> 547.6 kWh / 81.25 = 7 paneles * 1.010.000 + 1.500.000 = $8.570.000 -> paso $100k = $8.600.000)
    expect(hybrid.projectAmountClp).toBe(8_600_000);
    // Off-Grid ($160.000 Enel -> 649.1 kWh / 81.25 = 8 paneles * 1.010.000 + 1.500.000 = $9.580.000 -> paso $100k = $9.600.000)
    expect(offGrid.projectAmountClp).toBe(9_600_000);
  });
});
