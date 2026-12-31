"use client";

import React, { useEffect, useId, useMemo, useState } from "react";
import { CreditCard, Landmark, X } from "lucide-react";
import type { SystemType } from "@/lib/cotizador-logic";
import {
  DOWN_PAYMENT_MAX_PCT,
  DOWN_PAYMENT_MIN_PCT,
  DOWN_PAYMENT_STEP_PCT,
  FINANCING_BANK_OPTIONS,
  TRANSFER_DISCOUNT_PCT,
  clampInstallmentsForBank,
  computeFinancingSimulation,
  formatClp,
  getFinancingBankById,
  type FinancingBankId,
  type FinancingPaymentMode,
  type ParsedCotizadorFinancingPlan,
} from "@/lib/financiamiento-logic";

export interface CotizadorFinancingModalProps {
  readonly open: boolean;
  readonly systemLabel: SystemType;
  readonly projectAmountClp: number;
  readonly monthlyBillClp: number;
  readonly initialPlan: ParsedCotizadorFinancingPlan | null;
  readonly onClose: () => void;
  readonly onApply: (plan: ParsedCotizadorFinancingPlan) => void;
}

export function CotizadorFinancingModal({
  open,
  systemLabel,
  projectAmountClp,
  monthlyBillClp,
  initialPlan,
  onClose,
  onApply,
}: CotizadorFinancingModalProps) {
  const baseId = useId();
  const [paymentMode, setPaymentMode] = useState<FinancingPaymentMode>("cuotas");
  const [bankId, setBankId] = useState<FinancingBankId>("santander");
  const [installments, setInstallments] = useState<number>(48);
  const [downPaymentPct, setDownPaymentPct] = useState<number>(0);

  // Sincroniza estado interno cada vez que se abre el modal
  useEffect(() => {
    if (!open) return;
    if (initialPlan) {
      const nextMode = initialPlan.paymentMode;
      const nextBank: FinancingBankId = initialPlan.bankId ?? "santander";
      const nextInst = clampInstallmentsForBank(
        nextBank,
        initialPlan.installments ?? (nextBank === "otros-bancos" ? 24 : 48),
      );
      setPaymentMode(nextMode);
      setBankId(nextBank);
      setInstallments(nextInst);
      setDownPaymentPct(nextMode === "cuotas" ? initialPlan.downPaymentPct : 0);
    } else {
      setPaymentMode("cuotas");
      setBankId("santander");
      setInstallments(48);
      setDownPaymentPct(0);
    }
  }, [open, initialPlan]);

  // Cierre con Escape y bloqueo de scroll del documento mientras el modal está abierto
  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  const simulation = useMemo(
    () =>
      computeFinancingSimulation({
        paymentMode,
        bankId,
        installments,
        projectAmountClp,
        downPaymentPct: paymentMode === "cuotas" ? downPaymentPct : 0,
        monthlyBillClp,
      }),
    [
      paymentMode,
      bankId,
      installments,
      projectAmountClp,
      downPaymentPct,
      monthlyBillClp,
    ],
  );

  if (!open) return null;

  const handleSelectBank = (nextBankId: FinancingBankId) => {
    const prevBank = getFinancingBankById(bankId);
    const nextBank = getFinancingBankById(nextBankId);
    setPaymentMode("cuotas");
    setBankId(nextBankId);
    setInstallments((prev) =>
      nextBank.maxInstallments > prevBank.maxInstallments
        ? nextBank.maxInstallments
        : clampInstallmentsForBank(nextBankId, prev),
    );
  };

  const handleApply = () => {
    if (paymentMode === "transferencia") {
      onApply({
        system: systemLabel,
        billClp: monthlyBillClp,
        restoreDraft: false,
        keepOriginalQuote: false,
        paymentMode: "transferencia",
        bankId: null,
        bankName: null,
        installments: null,
        downPaymentPct: 0,
        summaryLabel:
          "Preferencia de pago: Transferencia 75/25 · 10 % de descuento",
      });
      return;
    }

    const pieSuffix =
      simulation.downPaymentPct > 0
        ? ` · pie ${simulation.downPaymentPct} %`
        : "";
    onApply({
      system: systemLabel,
      billClp: monthlyBillClp,
      restoreDraft: false,
      keepOriginalQuote: false,
      paymentMode: "cuotas",
      bankId: simulation.bank.id,
      bankName: simulation.bank.name,
      installments: simulation.installments,
      downPaymentPct: simulation.downPaymentPct,
      summaryLabel: `Preferencia de pago: ${simulation.bank.name} · ${simulation.installments} cuotas sin interés${pieSuffix}`,
    });
  };

  return (
    <div
      className="fin-modal-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="fin-modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${baseId}-title`}
        data-testid="cotizador-financing-modal"
      >
        <div className="fin-modal-header">
          <h3 id={`${baseId}-title`} className="fin-modal-title">
            Simula cómo pagar tu casa solar
          </h3>
          <button
            type="button"
            className="fin-modal-close"
            aria-label="Cerrar simulador de financiamiento"
            onClick={onClose}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div
          className="fin-modal-tabs"
          role="tablist"
          aria-label="Modalidad de pago"
        >
          <button
            type="button"
            role="tab"
            aria-selected={paymentMode === "cuotas"}
            className={`fin-modal-tab${paymentMode === "cuotas" ? " active" : ""}`}
            onClick={() => setPaymentMode("cuotas")}
          >
            <CreditCard size={14} aria-hidden="true" />
            <span>Cuotas sin interés</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={paymentMode === "transferencia"}
            className={`fin-modal-tab${paymentMode === "transferencia" ? " active" : ""}`}
            onClick={() => setPaymentMode("transferencia")}
          >
            <Landmark size={14} aria-hidden="true" />
            <span>Transferencia (-{TRANSFER_DISCOUNT_PCT} %)</span>
          </button>
        </div>

        {paymentMode === "cuotas" ? (
          <div className="fin-modal-controls">
            <div className="fin-modal-field">
              <span className="fin-modal-label">Tarjeta de crédito</span>
              <div
                className="fin-modal-choice-row cols-3"
                role="group"
                aria-label="Banco de la tarjeta"
              >
                {FINANCING_BANK_OPTIONS.map((opt) => {
                  const isActive = bankId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={isActive}
                      className={`fin-modal-choice${isActive ? " selected" : ""}`}
                      onClick={() => handleSelectBank(opt.id)}
                    >
                      <span className="fin-modal-choice-title">
                        {opt.shortName}
                      </span>
                      <span className="fin-modal-choice-sub">
                        Hasta {opt.maxInstallments} cuotas
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="fin-modal-field">
              <div className="fin-modal-label-row">
                <span className="fin-modal-label">Cuotas sin interés</span>
                <span className="fin-modal-value">
                  {simulation.installments} cuotas · 0 % interés
                </span>
              </div>
              <div
                className="fin-modal-choice-row cols-4"
                role="group"
                aria-label="Cantidad de cuotas"
              >
                {simulation.bank.installmentOptions.map((option) => {
                  const isActive = simulation.installments === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={isActive}
                      className={`fin-modal-choice center${isActive ? " selected" : ""}`}
                      onClick={() => setInstallments(option)}
                    >
                      <span className="fin-modal-choice-title">{option}</span>
                      <span className="fin-modal-choice-sub">cuotas</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="fin-modal-field">
              <div className="fin-modal-label-row">
                <label
                  htmlFor={`${baseId}-down-payment`}
                  className="fin-modal-label"
                >
                  Pie inicial (opcional)
                </label>
                <span
                  className="fin-modal-value"
                  data-testid="cotizador-modal-down-payment"
                >
                  {simulation.downPaymentPct} % (
                  {formatClp(simulation.downPaymentClp)})
                </span>
              </div>
              <input
                id={`${baseId}-down-payment`}
                type="range"
                min={DOWN_PAYMENT_MIN_PCT}
                max={DOWN_PAYMENT_MAX_PCT}
                step={DOWN_PAYMENT_STEP_PCT}
                value={downPaymentPct}
                onChange={(event) => setDownPaymentPct(Number(event.target.value))}
              />
              <div className="fin-modal-range-bounds">
                <span>0 % (sin pie)</span>
                <span>50 % (pago mixto)</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="fin-modal-transfer-info">
            Pagas el <strong>75 %</strong> (
            {formatClp(simulation.transferFirstMilestoneClp)}) al iniciar la
            instalación y el <strong>25 %</strong> restante (
            {formatClp(simulation.transferSecondMilestoneClp)}) al finalizarla,
            con un{" "}
            <strong>{TRANSFER_DISCOUNT_PCT} % de descuento directo</strong>.
          </div>
        )}

        {/* Resultado en vivo dentro del modal */}
        <div className="fin-modal-result" aria-live="polite">
          {paymentMode === "cuotas" ? (
            <>
              <div className="fin-modal-metrics-grid">
                <div className="fin-modal-metric-col">
                  <div className="fin-modal-result-label">Cuota mensual</div>
                  <div className="fin-modal-result-row">
                    <span
                      className="fin-modal-metric-num"
                      data-testid="cotizador-modal-installment"
                    >
                      {formatClp(simulation.monthlyInstallmentClp)}
                    </span>
                    <span className="fin-modal-result-unit">/ mes</span>
                  </div>
                </div>
                <div className="fin-modal-metric-col">
                  <div className="fin-modal-result-label">Pago neto</div>
                  <div className="fin-modal-result-row">
                    <span
                      className="fin-modal-metric-num fin-modal-metric-num--aqua"
                      data-testid="cotizador-modal-net-payable"
                    >
                      {formatClp(simulation.netMonthlyPayableClp)}
                    </span>
                    <span className="fin-modal-result-unit">/ mes</span>
                  </div>
                </div>
              </div>
              <div
                className="fin-modal-result-pill"
                data-testid="cotizador-modal-coverage"
              >
                {simulation.isSelfFinancing
                  ? simulation.monthlyPositiveBalanceClp > 0
                    ? `+${formatClp(simulation.monthlyPositiveBalanceClp)} a favor / mes · 100 % cubierto por tus paneles`
                    : "100 % cubierto por tus paneles"
                  : `${simulation.savingsCoveragePct} % cubierto por tus paneles`}
              </div>
              <p
                className="fin-modal-result-note"
                data-testid="cotizador-modal-net-note"
              >
                Pago neto = cuota mensual (
                {formatClp(simulation.monthlyInstallmentClp)}) menos ahorro
                estimado de tus paneles (
                {formatClp(simulation.estimatedMonthlySavingsClp)} / mes).
              </p>
            </>
          ) : (
            <>
              <div className="fin-modal-result-label">
                Total final con {TRANSFER_DISCOUNT_PCT} % de descuento
              </div>
              <div className="fin-modal-result-row">
                <span
                  className="fin-modal-result-big"
                  data-testid="cotizador-modal-transfer-total"
                >
                  {formatClp(simulation.transferFinalTotalClp)}
                </span>
                <span className="fin-modal-result-unit">CLP</span>
              </div>
              <div className="fin-modal-result-pill">
                Ahorras {formatClp(simulation.transferDiscountClp)} directo ·
                retorno aprox. ~{simulation.transferPaybackYears} años
              </div>
            </>
          )}
        </div>

        <div className="fin-modal-footer">
          <button
            type="button"
            className="fin-modal-cancel-btn"
            data-testid="cotizador-modal-back"
            onClick={onClose}
          >
            Volver al cotizador
          </button>
          <div className="fin-modal-apply-wrap">
            <div
              id={`${baseId}-apply-tooltip`}
              className="fin-modal-apply-tooltip"
              role="tooltip"
              data-testid="cotizador-modal-apply-tooltip"
            >
              Esta información es solo referencial: llegará en el correo de tu
              cotización y al equipo de Panelios. La forma de pago definitiva se
              define en una etapa posterior.
            </div>
            <button
              type="button"
              className="fin-modal-apply-btn"
              data-testid="cotizador-modal-apply"
              aria-describedby={`${baseId}-apply-tooltip ${baseId}-touch-note`}
              onClick={handleApply}
            >
              Guardar preferencias
            </button>
          </div>
        </div>
        <p
          id={`${baseId}-touch-note`}
          className="fin-modal-touch-note"
          data-testid="cotizador-modal-touch-note"
        >
          Solo referencial: se incluirá en tu correo y en la ficha para
          Panelios. La forma de pago definitiva se define más adelante.
        </p>
      </div>
    </div>
  );
}
