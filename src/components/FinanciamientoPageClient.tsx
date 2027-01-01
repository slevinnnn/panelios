"use client";

import type { CSSProperties, KeyboardEvent } from "react";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  CreditCard,
  Landmark,
  PiggyBank,
  Plus,
  SlidersHorizontal,
  Wallet,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useAssistant } from "@/components/AssistantContext";
import { usePlatformConfig } from "@/components/PanelWattsContext";
import { RevealText } from "@/components/RevealText";
import { ScrollReveal } from "@/components/ScrollReveal";
import { buildCotizadorRuntimePricing } from "@/lib/admin-config-logic";
import {
  UTILITY_TARIFFS,
  convertBillOnSliderInput,
  type BillMode,
} from "@/lib/cotizador-logic";
import {
  FINANCIAMIENTO_FAQS,
  FINANCIAMIENTO_HERO,
  FINANCIAMIENTO_LEGAL_NOTE,
  FINANCIAMIENTO_PLAN_CARDS,
  FINANCIAMIENTO_SELF_PAY,
  type FinancingHeroMetric,
  type PaymentPlanCardId,
  type PaymentPlanIconId,
} from "@/lib/financiamiento-data";
import {
  DEFAULT_FINANCING_STATE,
  DOWN_PAYMENT_MAX_PCT,
  DOWN_PAYMENT_MIN_PCT,
  DOWN_PAYMENT_STEP_PCT,
  FINANCING_BANK_OPTIONS,
  MONTHLY_BILL_MANUAL_MAX_CLP,
  MONTHLY_BILL_SLIDER_MAX_CLP,
  MONTHLY_BILL_STEP_CLP,
  MONTHLY_KWH_MANUAL_MAX,
  MONTHLY_KWH_SLIDER_MAX,
  MONTHLY_KWH_STEP,
  TRANSFER_DISCOUNT_PCT,
  buildCotizadorPlanHref,
  buildFinancingSystemQuotesForBill,
  clampInstallmentsForBank,
  computeFinancingSimulation,
  formatClp,
  getFinancingBankById,
  parseFinanciamientoSimulatorFromSearch,
  type FinancingBankId,
  type FinancingPaymentMode,
  type FinancingSystemPresetId,
} from "@/lib/financiamiento-logic";
import {
  EDITORIAL_ROUTE_DELAYS_MS,
  SECTION_CASCADE_DELAYS_MS,
} from "@/lib/reveal-logic";
import "./financiamiento.css";

function HeroMetricCountUp({
  metric,
}: {
  readonly metric: FinancingHeroMetric;
}) {
  const prefersReducedMotion = useReducedMotion();
  const [displayText, setDisplayText] = useState(metric.value);
  const hasAnimatedRef = useRef(false);

  useEffect(() => {
    setDisplayText(metric.value);
  }, [metric.value]);

  useEffect(() => {
    if (
      prefersReducedMotion ||
      hasAnimatedRef.current ||
      typeof window === "undefined" ||
      typeof window.requestAnimationFrame !== "function"
    ) {
      return;
    }

    hasAnimatedRef.current = true;
    const durationMs = 900;
    const startTime = performance.now();
    let frameId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(metric.countTarget * eased);
      setDisplayText(`${current}${metric.countSuffix}`);

      if (progress < 1) {
        frameId = window.requestAnimationFrame(tick);
      } else {
        setDisplayText(metric.value);
      }
    };

    frameId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(frameId);
    };
  }, [metric.countSuffix, metric.countTarget, metric.value, prefersReducedMotion]);

  return <span className="sw-fin-hero-metric-value">{displayText}</span>;
}

function formatGroupedInteger(value: number): string {
  const safe = Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
  return safe.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

function FinancingOdometerAmount({
  formattedValue,
  prefersReducedMotion,
  testId,
  className = "sw-fin-result-amount",
}: {
  readonly formattedValue: string;
  readonly prefersReducedMotion: boolean;
  readonly testId?: string;
  readonly className?: string;
}) {
  const [settled, setSettled] = useState(prefersReducedMotion);

  useEffect(() => {
    if (prefersReducedMotion) {
      setSettled(true);
      return undefined;
    }
    setSettled(false);
    let raf1 = 0;
    let raf2 = 0;
    raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setSettled(true);
      });
    });
    return () => {
      if (raf1) window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
    };
  }, [prefersReducedMotion]);

  if (prefersReducedMotion) {
    return (
      <p className={className} data-testid={testId}>
        {formattedValue}
      </p>
    );
  }

  const chars = Array.from(formattedValue);
  return (
    <p
      className={`${className} sw-fin-odo-root`}
      data-testid={testId}
      aria-label={formattedValue}
    >
      {chars.map((char, index) => {
        const isDigit = char >= "0" && char <= "9";
        // Key estable desde la derecha para que los dígitos roten suave al cambiar de magnitud
        const keyFromRight = chars.length - index;
        if (!isDigit) {
          return (
            <span
              key={`sep-${keyFromRight}-${char}`}
              className="sw-fin-odo-static"
            >
              {char}
            </span>
          );
        }
        const digitVal = settled ? Number(char) : 0;
        return (
          <span
            key={`dig-${keyFromRight}`}
            className="sw-fin-odo-slot"
            style={{ "--odo-digit": digitVal } as CSSProperties}
          >
            {char}
          </span>
        );
      })}
    </p>
  );
}

type FinancingWizardStage = "bill" | "solution" | "expanded";

const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

export function FinanciamientoPageClient() {
  const baseId = useId();
  const prefersReducedMotion = Boolean(useReducedMotion());
  const platformConfig = usePlatformConfig();

  const runtimePricing = useMemo(
    () => buildCotizadorRuntimePricing(platformConfig),
    [platformConfig],
  );
  const effectiveBuyRate =
    runtimePricing.tariffs?.Enel?.buyRate ??
    UTILITY_TARIFFS.Enel.buyRate;

  const [heroImgError, setHeroImgError] = useState(false);
  const [aboutImgError, setAboutImgError] = useState(false);

  const [paymentMode, setPaymentMode] = useState<FinancingPaymentMode>(
    DEFAULT_FINANCING_STATE.paymentMode,
  );
  const [billMode, setBillMode] = useState<BillMode>("clp");
  const [monthlyBillClp, setMonthlyBillClp] = useState<number>(0);
  const [kwhMonth, setKwhMonth] = useState<number>(0);
  const [systemPresetId, setSystemPresetId] =
    useState<FinancingSystemPresetId | null>(null);
  const [bankId, setBankId] = useState<FinancingBankId>(
    DEFAULT_FINANCING_STATE.bankId,
  );
  const [installments, setInstallments] = useState<number>(
    DEFAULT_FINANCING_STATE.installments,
  );
  const [downPaymentPct, setDownPaymentPct] = useState<number>(
    DEFAULT_FINANCING_STATE.downPaymentPct,
  );
  const [openFaqId, setOpenFaqId] = useState<string | null>(
    FINANCIAMIENTO_FAQS[0].id,
  );
  const [prefilledSystemLabel, setPrefilledSystemLabel] = useState<
    string | null
  >(null);
  const [prefilledProjectAmountClp, setPrefilledProjectAmountClp] = useState<
    number | null
  >(null);
  const [wizardStage, setWizardStage] = useState<FinancingWizardStage>("bill");
  const controlsInnerRef = useRef<HTMLDivElement | null>(null);
  const [controlsHeight, setControlsHeight] = useState<number | undefined>(
    undefined,
  );
  const [isUnlocking, setIsUnlocking] = useState(false);
  const wasReadyRef = useRef(false);

  useIsomorphicLayoutEffect(() => {
    const inner = controlsInnerRef.current;
    if (!inner) return;

    const updateHeight = () => {
      const nextHeight = Math.round(inner.offsetHeight);
      if (nextHeight > 0) {
        setControlsHeight(nextHeight);
      }
    };

    updateHeight();

    if (typeof ResizeObserver === "undefined") {
      return undefined;
    }

    const observer = new ResizeObserver(updateHeight);
    observer.observe(inner);
    return () => observer.disconnect();
  }, [wizardStage, paymentMode, billMode]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const parsed = parseFinanciamientoSimulatorFromSearch(window.location.search);
    if (!parsed) return;
    setPaymentMode(parsed.paymentMode);
    setSystemPresetId(parsed.systemPresetId);
    setBankId(parsed.bankId);
    setInstallments(parsed.installments);
    setDownPaymentPct(parsed.downPaymentPct);
    setPrefilledProjectAmountClp(parsed.projectAmountClp);
    setMonthlyBillClp(parsed.monthlyBillClp);
    setKwhMonth(Math.round(parsed.monthlyBillClp / effectiveBuyRate));
    setPrefilledSystemLabel(parsed.system);
    setWizardStage("expanded");
    wasReadyRef.current = true;

    const scrollTimer = window.setTimeout(() => {
      const simulatorEl = document.getElementById("simulador-financiamiento");
      if (simulatorEl && typeof simulatorEl.scrollIntoView === "function") {
        simulatorEl.scrollIntoView({
          behavior: prefersReducedMotion ? "auto" : "smooth",
          block: "start",
        });
      }
    }, 120);

    return () => window.clearTimeout(scrollTimer);
  }, [effectiveBuyRate, prefersReducedMotion]);

  const systemQuotes = useMemo(
    () => buildFinancingSystemQuotesForBill(monthlyBillClp, runtimePricing),
    [monthlyBillClp, runtimePricing],
  );

  const selectedQuote = useMemo(
    () => systemQuotes.find((item) => item.id === systemPresetId) ?? null,
    [systemQuotes, systemPresetId],
  );

  const hasBill = monthlyBillClp > 0;
  const hasSystem = systemPresetId !== null;
  const isSimulationReady = hasBill && hasSystem;

  // Pulso suave Aqua Splash justo al desbloquear desde "—" hacia el primer resultado real
  useEffect(() => {
    if (isSimulationReady && !wasReadyRef.current && !prefersReducedMotion) {
      setIsUnlocking(true);
      const timer = window.setTimeout(() => setIsUnlocking(false), 950);
      wasReadyRef.current = true;
      return () => window.clearTimeout(timer);
    }
    wasReadyRef.current = isSimulationReady;
    return undefined;
  }, [isSimulationReady, prefersReducedMotion]);

  const activeProjectAmountClp =
    prefilledProjectAmountClp ?? selectedQuote?.projectAmountClp ?? 0;

  const simulation = useMemo(
    () =>
      computeFinancingSimulation({
        paymentMode,
        bankId,
        installments,
        projectAmountClp:
          activeProjectAmountClp > 0
            ? activeProjectAmountClp
            : DEFAULT_FINANCING_STATE.projectAmountClp,
        downPaymentPct,
        monthlyBillClp: hasBill
          ? monthlyBillClp
          : DEFAULT_FINANCING_STATE.monthlyBillClp,
      }),
    [
      paymentMode,
      bankId,
      installments,
      activeProjectAmountClp,
      downPaymentPct,
      hasBill,
      monthlyBillClp,
    ],
  );

  const { setLiveContext: setAssistantLiveContext } = useAssistant();

  useEffect(() => {
    if (!isSimulationReady || !selectedQuote) return;
    setAssistantLiveContext({
      source: "financiamiento",
      system: selectedQuote.label,
      monthlyBillClp: Math.round(simulation.monthlyBillClp),
      panels: selectedQuote.panels,
      panelWatts: selectedQuote.panelWatts,
      projectAmountClp: simulation.projectAmountClp,
      annualSavingsClp: simulation.annualSavingsClp,
      paybackYears: simulation.transferPaybackYears,
      paymentMode: simulation.paymentMode,
      bankName: simulation.bank.name,
      bankId: simulation.bank.id,
      installments: simulation.installments,
      downPaymentPct: simulation.downPaymentPct,
      downPaymentClp: simulation.downPaymentClp,
      monthlyInstallmentClp: simulation.monthlyInstallmentClp,
      netMonthlyPayableClp: simulation.netMonthlyPayableClp,
      savingsCoveragePct: simulation.savingsCoveragePct,
      monthlyPositiveBalanceClp: simulation.monthlyPositiveBalanceClp,
      transferFinalTotalClp: simulation.transferFinalTotalClp,
      transferDiscountClp: simulation.transferDiscountClp,
    });
  }, [isSimulationReady, selectedQuote, simulation, setAssistantLiveContext]);

  const cotizadorHref = useMemo(
    () =>
      buildCotizadorPlanHref({
        systemPresetId: systemPresetId ?? "on-grid",
        simulation,
      }),
    [systemPresetId, simulation],
  );

  const handleBillSliderChange = (rawValue: number) => {
    const converted = convertBillOnSliderInput(
      billMode,
      rawValue,
      effectiveBuyRate,
    );
    setPrefilledProjectAmountClp(null);
    setPrefilledSystemLabel(null);
    setMonthlyBillClp(
      Math.min(MONTHLY_BILL_MANUAL_MAX_CLP, Math.max(0, converted.billClp)),
    );
    setKwhMonth(Math.min(MONTHLY_KWH_MANUAL_MAX, Math.max(0, converted.kwhMonth)));
  };

  const handleManualBillInputChange = (rawText: string) => {
    const digitsOnly = rawText.replace(/\D/g, "");
    setPrefilledProjectAmountClp(null);
    setPrefilledSystemLabel(null);

    if (!digitsOnly) {
      setMonthlyBillClp(0);
      setKwhMonth(0);
      return;
    }

    const numeric = Number.parseInt(digitsOnly, 10);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setMonthlyBillClp(0);
      setKwhMonth(0);
      return;
    }

    if (billMode === "clp") {
      const clampedClp = Math.min(MONTHLY_BILL_MANUAL_MAX_CLP, numeric);
      setMonthlyBillClp(clampedClp);
      setKwhMonth(Math.round(clampedClp / effectiveBuyRate));
    } else {
      const clampedKwh = Math.min(MONTHLY_KWH_MANUAL_MAX, numeric);
      const converted = convertBillOnSliderInput(
        "kwh",
        clampedKwh,
        effectiveBuyRate,
      );
      setKwhMonth(clampedKwh);
      setMonthlyBillClp(
        Math.min(MONTHLY_BILL_MANUAL_MAX_CLP, converted.billClp),
      );
    }
  };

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

  const handleAdvanceFromBill = () => {
    if (monthlyBillClp <= 0) return;
    setWizardStage("solution");
  };

  const handleBillKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" && wizardStage === "bill") {
      event.preventDefault();
      handleAdvanceFromBill();
    }
  };

  const handleSelectSystem = (presetId: FinancingSystemPresetId) => {
    setPrefilledProjectAmountClp(null);
    setPrefilledSystemLabel(null);
    setSystemPresetId(presetId);
    setWizardStage("expanded");
  };

  const handlePlanCardAction = (cardId: PaymentPlanCardId) => {
    if (cardId === "transferencia") {
      setPaymentMode("transferencia");
    } else if (cardId === "santander-itau") {
      setPaymentMode("cuotas");
      setBankId("santander");
      setInstallments(48);
    } else {
      setPaymentMode("cuotas");
      setBankId("otros-bancos");
      setInstallments(24);
      setDownPaymentPct((prev) => (prev === 0 ? 20 : prev));
    }

    const simulatorEl = document.getElementById("simulador-financiamiento");
    if (simulatorEl && typeof simulatorEl.scrollIntoView === "function") {
      simulatorEl.scrollIntoView({
        behavior: prefersReducedMotion ? "auto" : "smooth",
        block: "start",
      });
    }
  };

  const comparisonMax = Math.max(
    1,
    simulation.monthlyInstallmentClp,
    simulation.estimatedMonthlySavingsClp,
  );
  const quotaBarScale = Math.max(
    0.04,
    Math.min(1, simulation.monthlyInstallmentClp / comparisonMax),
  );
  const savingsBarScale = Math.max(
    0.04,
    Math.min(1, simulation.estimatedMonthlySavingsClp / comparisonMax),
  );

  const coverageBadgeText = simulation.isSelfFinancing
    ? simulation.monthlyPositiveBalanceClp > 0
      ? `+${formatClp(simulation.monthlyPositiveBalanceClp)} a favor / mes · 100 % cubierto por tus paneles`
      : "100 % cubierto por tus paneles"
    : `${simulation.savingsCoveragePct} % cubierto por tus paneles`;

  return (
    <div className="sw-fin-page" data-financiamiento-page="true">
      {/* ── Sección 1: Hero split estilo Openbrief (/about) ──────────────── */}
      <section
        className="sw-fin-hero"
        data-financiamiento-section="hero"
        aria-labelledby={`${baseId}-hero-title`}
      >
        <div className="sw-fin-hero-row">
          {/* Mitad izquierda: información + 3 cifras en la base */}
          <div className="sw-fin-hero-card">
            <nav
              className="sw-fin-breadcrumb"
              aria-label="Ruta de navegación"
            >
              <Link href="/">{FINANCIAMIENTO_HERO.breadcrumbHome}</Link>
              <span aria-hidden="true">/</span>
              <span className="sw-fin-breadcrumb-current">
                {FINANCIAMIENTO_HERO.breadcrumbCurrent}
              </span>
            </nav>

            <div className="sw-fin-hero-center">
              <RevealText
                as="h1"
                id={`${baseId}-hero-title`}
                className="sw-fin-hero-title"
                immediate
                baseDelayMs={EDITORIAL_ROUTE_DELAYS_MS.heading}
                text={FINANCIAMIENTO_HERO.headline}
              />

              <ScrollReveal
                as="p"
                className="sw-fin-hero-subtitle"
                variant="text"
                immediate
                delayMs={EDITORIAL_ROUTE_DELAYS_MS.subtitle}
              >
                {FINANCIAMIENTO_HERO.subtitle}
              </ScrollReveal>
            </div>

            <ScrollReveal
              as="div"
              className="sw-fin-hero-metrics"
              variant="card"
              immediate
              delayMs={EDITORIAL_ROUTE_DELAYS_MS.cards}
              aria-label="Resumen de condiciones de financiamiento"
            >
              {FINANCIAMIENTO_HERO.metrics.map((metric) => (
                <div key={metric.id} className="sw-fin-hero-metric-col">
                  <HeroMetricCountUp metric={metric} />
                  <span className="sw-fin-hero-metric-label">
                    {metric.label}
                  </span>
                </div>
              ))}
            </ScrollReveal>
          </div>

          {/* Mitad derecha: imagen arquitectónica redondeada */}
          <div
            className="sw-fin-hero-media"
            data-image-fallback={heroImgError ? "true" : "false"}
          >
            {!heroImgError ? (
              <div className="sw-fin-hero-img-wrap">
                <img
                  src={FINANCIAMIENTO_HERO.imageSrc}
                  alt={FINANCIAMIENTO_HERO.imageAlt}
                  className="sw-fin-hero-img"
                  loading="eager"
                  decoding="async"
                  onError={() => setHeroImgError(true)}
                />
              </div>
            ) : (
              <div className="sw-fin-hero-fallback" aria-hidden="true" />
            )}
            <div className="sw-fin-hero-media-scrim" aria-hidden="true" />
            <div className="sw-fin-hero-pill">
              <span className="sw-fin-hero-pill-dot" aria-hidden="true" />
              <span>{FINANCIAMIENTO_HERO.imageBadge}</span>
            </div>
          </div>
        </div>
      </section>

      {/* ── Sección 2: 3 Tarjetas de pago (arriba del simulador) ──────────── */}
      <section
        id="medios-de-pago"
        className="sw-fin-plans-section"
        data-financiamiento-section="plans"
        aria-labelledby={`${baseId}-plans-title`}
      >
        <div className="sw-fin-container sw-fin-container--wide">
          <div className="sw-fin-about-topbar">
            <p className="sw-fin-side-label">Medios de pago</p>
          </div>

          <div className="sw-fin-plans-body">
            <div>
              <RevealText
                as="h2"
                id={`${baseId}-plans-title`}
                className="sw-fin-section-title"
                baseDelayMs={SECTION_CASCADE_DELAYS_MS.headingSolo}
                text="3 formas de pagar tu solución solar"
              />
              <ScrollReveal
                as="p"
                className="sw-fin-section-lead"
                variant="text"
                delayMs={SECTION_CASCADE_DELAYS_MS.subtitle}
              >
                Compara el descuento directo por transferencia o divide tu
                proyecto en cuotas sin interés en pesos chilenos.
              </ScrollReveal>
            </div>

            <div className="sw-fin-plans-grid">
              {FINANCIAMIENTO_PLAN_CARDS.map((card, index) => {
                const renderPlanIcon = (iconId: PaymentPlanIconId) => {
                  if (iconId === "savings") {
                    return <PiggyBank size={20} strokeWidth={2} aria-hidden="true" />;
                  }
                  if (iconId === "flexible") {
                    return (
                      <SlidersHorizontal size={20} strokeWidth={2} aria-hidden="true" />
                    );
                  }
                  return <Wallet size={20} strokeWidth={2} aria-hidden="true" />;
                };

                return (
                  <ScrollReveal
                    key={card.id}
                    as="article"
                    className={`sw-fin-plan-card${card.featured ? " sw-fin-plan-card--featured" : ""}`}
                    variant="card"
                    delayMs={SECTION_CASCADE_DELAYS_MS.cards}
                    staggerIndex={index}
                  >
                    <div className="sw-fin-plan-header">
                      <div className="sw-fin-plan-top-row">
                        <span className="sw-fin-plan-tag">{card.tag}</span>
                        <span
                          className="sw-fin-plan-icon-badge"
                          data-plan-icon={card.iconId}
                          aria-hidden="true"
                        >
                          {renderPlanIcon(card.iconId)}
                        </span>
                      </div>
                      <h3 className="sw-fin-plan-headline">{card.headline}</h3>
                      {card.subheadline ? (
                        <p className="sw-fin-plan-sub">{card.subheadline}</p>
                      ) : null}
                    </div>

                    <ul className="sw-fin-plan-list">
                      {card.highlights.map((item) => (
                        <li key={item}>
                          <Check
                            size={16}
                            strokeWidth={2.2}
                            className="sw-fin-plan-check"
                            aria-hidden="true"
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>

                    <button
                      type="button"
                      className="sw-fin-plan-action"
                      onClick={() => handlePlanCardAction(card.id)}
                    >
                      <span>{card.actionLabel}</span>
                      <ArrowRight size={15} aria-hidden="true" />
                    </button>
                  </ScrollReveal>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ── Sección 3: Autopago solar (estilo /nosotros: imagen + texto) ──── */}
      <section
        id="autopago-solar"
        className="sw-fin-selfpay-section"
        data-financiamiento-section="self-pay"
        aria-labelledby={`${baseId}-selfpay-title`}
      >
        <div className="sw-fin-container">
          <div className="sw-fin-about-topbar">
            <p className="sw-fin-side-label">
              {FINANCIAMIENTO_SELF_PAY.sideLabel}
            </p>
          </div>

          <div className="sw-fin-about-split">
            <ScrollReveal
              as="div"
              className="sw-fin-about-media"
              variant="card"
              delayMs={SECTION_CASCADE_DELAYS_MS.cards}
            >
              {!aboutImgError ? (
                <img
                  src={FINANCIAMIENTO_SELF_PAY.imageSrc}
                  alt={FINANCIAMIENTO_SELF_PAY.imageAlt}
                  className="sw-fin-about-img"
                  loading="lazy"
                  decoding="async"
                  onError={() => setAboutImgError(true)}
                />
              ) : (
                <div className="sw-fin-hero-fallback" aria-hidden="true" />
              )}
            </ScrollReveal>

            <div className="sw-fin-about-copy">
              <RevealText
                as="h2"
                id={`${baseId}-selfpay-title`}
                className="sw-fin-section-title"
                baseDelayMs={SECTION_CASCADE_DELAYS_MS.headingSolo}
                segments={[
                  { text: "Tus paneles " },
                  { text: "generan", className: "sw-fin-accent-word" },
                  { text: " el ahorro que ayuda a pagar tus cuotas." },
                ]}
              />
              <ScrollReveal
                as="p"
                className="sw-fin-about-prose"
                variant="text"
                delayMs={SECTION_CASCADE_DELAYS_MS.subtitle}
              >
                {FINANCIAMIENTO_SELF_PAY.body}
              </ScrollReveal>
              <ScrollReveal
                as="p"
                className="sw-fin-about-prose"
                variant="text"
                delayMs={SECTION_CASCADE_DELAYS_MS.subtitle}
              >
                {FINANCIAMIENTO_SELF_PAY.secondaryBody}
              </ScrollReveal>
              <ScrollReveal
                as="div"
                className="sw-fin-about-cta-wrap"
                variant="cta"
                delayMs={SECTION_CASCADE_DELAYS_MS.cards}
              >
                <a
                  href="#simulador-financiamiento"
                  className="sw-fin-btn-primary"
                >
                  <span>Simular mi ahorro</span>
                  <ArrowRight size={16} strokeWidth={2.2} aria-hidden="true" />
                </a>
              </ScrollReveal>
            </div>
          </div>
        </div>
      </section>

      {/* ── Sección 4: Simulador interactivo (debajo de Autopago solar) ───── */}
      <section
        id="simulador-financiamiento"
        className="sw-fin-simulator-section"
        data-financiamiento-section="simulator"
        aria-labelledby={`${baseId}-sim-title`}
      >
        <div className="sw-fin-container">
          <div className="sw-fin-section-head">
            <div>
              <RevealText
                as="h2"
                id={`${baseId}-sim-title`}
                className="sw-fin-section-title"
                baseDelayMs={SECTION_CASCADE_DELAYS_MS.headingSolo}
                text="Simula tu pago neto con el ahorro de tus paneles"
              />
              <ScrollReveal
                as="p"
                className="sw-fin-section-lead"
                variant="text"
                delayMs={SECTION_CASCADE_DELAYS_MS.subtitle}
              >
                Ingresa tu gasto mensual de electricidad y elige una solución
                solar para calcular el valor de tu proyecto y cuánto cubren tus
                paneles cada mes.
              </ScrollReveal>
              {prefilledSystemLabel ? (
                <div
                  className="sw-fin-prefill-pill"
                  data-testid="financing-prefill-badge"
                >
                  Valores cargados desde tu cotización · Sistema{" "}
                  {prefilledSystemLabel}
                </div>
              ) : null}
            </div>

            <div
              className="sw-fin-mode-tabs"
              role="tablist"
              aria-label="Modalidad de pago a simular"
            >
              <button
                type="button"
                role="tab"
                aria-selected={paymentMode === "cuotas"}
                className={`sw-fin-mode-tab${paymentMode === "cuotas" ? " is-active" : ""}`}
                onClick={() => setPaymentMode("cuotas")}
              >
                Cuotas sin interés (Tarjeta)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={paymentMode === "transferencia"}
                className={`sw-fin-mode-tab${paymentMode === "transferencia" ? " is-active" : ""}`}
                onClick={() => setPaymentMode("transferencia")}
              >
                Transferencia 75/25 (-{TRANSFER_DISCOUNT_PCT} %)
              </button>
            </div>
          </div>

          <ScrollReveal
            as="div"
            className="sw-fin-sim-grid"
            variant="card"
            delayMs={SECTION_CASCADE_DELAYS_MS.cards}
          >
            {/* Columna izquierda: 2 pasos compactos y expansión suave con animación pop */}
            <div
              className="sw-fin-controls-card"
              data-wizard-stage={wizardStage}
              style={
                controlsHeight !== undefined
                  ? { height: `${controlsHeight}px` }
                  : undefined
              }
            >
              <div ref={controlsInnerRef} className="sw-fin-controls-inner">
                {wizardStage !== "expanded" ? (
                  <div
                    className="sw-fin-wizard-progress"
                    data-testid="financing-wizard-progress"
                  >
                    <div className="sw-fin-wizard-progress-meta">
                      <span>
                        {wizardStage === "bill"
                          ? "Paso 1 de 2"
                          : "Paso 2 de 2"}
                      </span>
                      <span>{wizardStage === "bill" ? "50 %" : "100 %"}</span>
                    </div>
                    <div
                      className="sw-fin-wizard-progress-track"
                      role="progressbar"
                      aria-label="Progreso de preguntas del simulador"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={wizardStage === "bill" ? 50 : 100}
                    >
                      <div
                        className="sw-fin-wizard-progress-fill"
                        style={{
                          width: wizardStage === "bill" ? "50%" : "100%",
                        }}
                      />
                    </div>
                  </div>
                ) : null}

                {wizardStage === "bill" ? (
                  <form
                    key="stage-bill"
                    className="sw-fin-step-form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleAdvanceFromBill();
                    }}
                  >
                    <div className="sw-fin-field-group">
                      <div className="sw-fin-field-label-row">
                        <div className="sw-fin-step-heading">
                          <span
                            className={`sw-fin-step-badge${hasBill ? " is-done" : ""}`}
                            aria-hidden="true"
                            data-testid="financing-step-1-badge"
                          >
                            {hasBill ? (
                              <Check size={14} strokeWidth={2.6} />
                            ) : (
                              "1"
                            )}
                          </span>
                          <label
                            htmlFor={`${baseId}-bill-manual`}
                            className="sw-fin-field-label"
                          >
                            ¿Cuál es tu gasto mensual de electricidad?
                          </label>
                        </div>
                      </div>

                      <div className="sw-fin-bill-card">
                        <div
                          className="sw-fin-bill-mode-pills"
                          role="group"
                          aria-label="Unidad para ingresar tu consumo eléctrico"
                        >
                          <button
                            type="button"
                            aria-pressed={billMode === "clp"}
                            className={`sw-fin-bill-mode-pill${billMode === "clp" ? " is-active" : ""}`}
                            onClick={() => setBillMode("clp")}
                          >
                            Cuenta en $ pesos
                          </button>
                          <button
                            type="button"
                            aria-pressed={billMode === "kwh"}
                            className={`sw-fin-bill-mode-pill${billMode === "kwh" ? " is-active" : ""}`}
                            onClick={() => setBillMode("kwh")}
                          >
                            Consumo en kWh
                          </button>
                        </div>

                        <div className="sw-fin-bill-input-row">
                          <div className="sw-fin-bill-input-box">
                            {billMode === "clp" ? (
                              <span
                                className="sw-fin-bill-prefix"
                                aria-hidden="true"
                              >
                                $
                              </span>
                            ) : null}
                            <input
                              id={`${baseId}-bill-manual`}
                              type="text"
                              inputMode="numeric"
                              autoComplete="off"
                              className="sw-fin-bill-input"
                              data-testid="financing-bill-manual-input"
                              placeholder="0"
                              aria-label={
                                billMode === "clp"
                                  ? "Gasto mensual de electricidad en pesos chilenos"
                                  : "Consumo mensual de electricidad en kWh"
                              }
                              value={
                                billMode === "clp"
                                  ? monthlyBillClp > 0
                                    ? formatGroupedInteger(monthlyBillClp)
                                    : ""
                                  : kwhMonth > 0
                                    ? formatGroupedInteger(kwhMonth)
                                    : ""
                              }
                              onChange={(e) =>
                                handleManualBillInputChange(e.target.value)
                              }
                              onKeyDown={handleBillKeyDown}
                            />
                            <span className="sw-fin-bill-unit">
                              {billMode === "clp" ? "/ mes" : "kWh / mes"}
                            </span>
                          </div>

                          <span
                            className="sw-fin-bill-equiv"
                            data-testid="financing-bill-equiv"
                          >
                            {hasBill
                              ? billMode === "clp"
                                ? `≈ ${formatGroupedInteger(kwhMonth)} kWh / mes`
                                : `≈ ${formatClp(monthlyBillClp)} / mes`
                              : "Escribe un monto o mueve el deslizador"}
                          </span>
                        </div>

                        <input
                          id={`${baseId}-monthly-bill`}
                          type="range"
                          className="sw-fin-range"
                          data-testid="financing-bill-slider"
                          aria-label={
                            billMode === "clp"
                              ? "Deslizador de gasto mensual de electricidad en CLP"
                              : "Deslizador de consumo mensual de electricidad en kWh"
                          }
                          min={0}
                          max={
                            billMode === "clp"
                              ? MONTHLY_BILL_SLIDER_MAX_CLP
                              : MONTHLY_KWH_SLIDER_MAX
                          }
                          step={
                            billMode === "clp"
                              ? MONTHLY_BILL_STEP_CLP
                              : MONTHLY_KWH_STEP
                          }
                          value={
                            billMode === "clp"
                              ? Math.min(
                                  monthlyBillClp,
                                  MONTHLY_BILL_SLIDER_MAX_CLP,
                                )
                              : Math.min(kwhMonth, MONTHLY_KWH_SLIDER_MAX)
                          }
                          onChange={(e) =>
                            handleBillSliderChange(Number(e.target.value))
                          }
                          onKeyDown={handleBillKeyDown}
                        />

                        <div className="sw-fin-range-bounds">
                          <span>{billMode === "clp" ? "$0" : "0 kWh"}</span>
                          <span>
                            {billMode === "clp"
                              ? `${formatClp(MONTHLY_BILL_SLIDER_MAX_CLP)} / mes`
                              : `${formatGroupedInteger(MONTHLY_KWH_SLIDER_MAX)} kWh / mes`}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="sw-fin-step-footer">
                      <button
                        type="submit"
                        disabled={!hasBill}
                        aria-disabled={!hasBill}
                        className="sw-fin-step-next-btn"
                        data-testid="financing-step-1-next"
                      >
                        <span>Siguiente</span>
                        <ArrowRight
                          size={16}
                          strokeWidth={2.2}
                          aria-hidden="true"
                        />
                      </button>
                      {hasBill ? (
                        <span className="sw-fin-step-enter-hint">
                          o presiona Enter
                        </span>
                      ) : null}
                    </div>
                  </form>
                ) : wizardStage === "solution" ? (
                  <div key="stage-solution" className="sw-fin-field-group">
                    <div
                      className="sw-fin-field-label-row sw-fin-pop-item"
                      style={{ "--pop-index": 0 } as CSSProperties}
                    >
                      <div className="sw-fin-step-heading">
                        <span
                          className={`sw-fin-step-badge${hasSystem ? " is-done" : ""}`}
                          aria-hidden="true"
                          data-testid="financing-step-2-badge"
                        >
                          {hasSystem ? (
                            <Check size={14} strokeWidth={2.6} />
                          ) : (
                            "2"
                          )}
                        </span>
                        <span className="sw-fin-field-label">
                          ¿Qué solución solar prefieres?
                        </span>
                      </div>
                    </div>
                    <div
                      className="sw-fin-pill-row"
                      role="group"
                      aria-label="¿Qué solución solar prefieres?"
                    >
                      {systemQuotes.map((quote, index) => {
                        const isActive = systemPresetId === quote.id;
                        return (
                          <button
                            key={quote.id}
                            type="button"
                            aria-pressed={isActive}
                            data-testid={`financing-solution-${quote.id}`}
                            className={`sw-fin-choice-btn sw-fin-pop-item${isActive ? " is-active" : ""}`}
                            style={{ "--pop-index": index + 1 } as CSSProperties}
                            onClick={() => handleSelectSystem(quote.id)}
                          >
                            <span className="sw-fin-choice-title">
                              {quote.label}
                            </span>
                            <span
                              className="sw-fin-choice-sub"
                              data-testid={`financing-solution-price-${quote.id}`}
                            >
                              {formatClp(quote.projectAmountClp)}
                            </span>
                            <span className="sw-fin-choice-panels">
                              {quote.panels} paneles
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div key="stage-expanded" className="sw-fin-step-form">
                    {/* Paso 1: Gasto mensual editable */}
                    <div
                      className="sw-fin-field-group sw-fin-pop-item"
                      style={{ "--pop-index": 0 } as CSSProperties}
                    >
                      <div className="sw-fin-field-label-row">
                        <div className="sw-fin-step-heading">
                          <span
                            className={`sw-fin-step-badge${hasBill ? " is-done" : ""}`}
                            aria-hidden="true"
                            data-testid="financing-step-1-badge"
                          >
                            {hasBill ? (
                              <Check size={14} strokeWidth={2.6} />
                            ) : (
                              "1"
                            )}
                          </span>
                          <label
                            htmlFor={`${baseId}-bill-manual`}
                            className="sw-fin-field-label"
                          >
                            ¿Cuál es tu gasto mensual de electricidad?
                          </label>
                        </div>
                      </div>

                      <div className="sw-fin-bill-card">
                        <div
                          className="sw-fin-bill-mode-pills"
                          role="group"
                          aria-label="Unidad para ingresar tu consumo eléctrico"
                        >
                          <button
                            type="button"
                            aria-pressed={billMode === "clp"}
                            className={`sw-fin-bill-mode-pill${billMode === "clp" ? " is-active" : ""}`}
                            onClick={() => setBillMode("clp")}
                          >
                            Cuenta en $ pesos
                          </button>
                          <button
                            type="button"
                            aria-pressed={billMode === "kwh"}
                            className={`sw-fin-bill-mode-pill${billMode === "kwh" ? " is-active" : ""}`}
                            onClick={() => setBillMode("kwh")}
                          >
                            Consumo en kWh
                          </button>
                        </div>

                        <div className="sw-fin-bill-input-row">
                          <div className="sw-fin-bill-input-box">
                            {billMode === "clp" ? (
                              <span
                                className="sw-fin-bill-prefix"
                                aria-hidden="true"
                              >
                                $
                              </span>
                            ) : null}
                            <input
                              id={`${baseId}-bill-manual`}
                              type="text"
                              inputMode="numeric"
                              autoComplete="off"
                              className="sw-fin-bill-input"
                              data-testid="financing-bill-manual-input"
                              placeholder="0"
                              aria-label={
                                billMode === "clp"
                                  ? "Gasto mensual de electricidad en pesos chilenos"
                                  : "Consumo mensual de electricidad en kWh"
                              }
                              value={
                                billMode === "clp"
                                  ? monthlyBillClp > 0
                                    ? formatGroupedInteger(monthlyBillClp)
                                    : ""
                                  : kwhMonth > 0
                                    ? formatGroupedInteger(kwhMonth)
                                    : ""
                              }
                              onChange={(e) =>
                                handleManualBillInputChange(e.target.value)
                              }
                            />
                            <span className="sw-fin-bill-unit">
                              {billMode === "clp" ? "/ mes" : "kWh / mes"}
                            </span>
                          </div>

                          <span
                            className="sw-fin-bill-equiv"
                            data-testid="financing-bill-equiv"
                          >
                            {hasBill
                              ? billMode === "clp"
                                ? `≈ ${formatGroupedInteger(kwhMonth)} kWh / mes`
                                : `≈ ${formatClp(monthlyBillClp)} / mes`
                              : "Escribe un monto o mueve el deslizador"}
                          </span>
                        </div>

                        <input
                          id={`${baseId}-monthly-bill`}
                          type="range"
                          className="sw-fin-range"
                          data-testid="financing-bill-slider"
                          aria-label={
                            billMode === "clp"
                              ? "Deslizador de gasto mensual de electricidad en CLP"
                              : "Deslizador de consumo mensual de electricidad en kWh"
                          }
                          min={0}
                          max={
                            billMode === "clp"
                              ? MONTHLY_BILL_SLIDER_MAX_CLP
                              : MONTHLY_KWH_SLIDER_MAX
                          }
                          step={
                            billMode === "clp"
                              ? MONTHLY_BILL_STEP_CLP
                              : MONTHLY_KWH_STEP
                          }
                          value={
                            billMode === "clp"
                              ? Math.min(
                                  monthlyBillClp,
                                  MONTHLY_BILL_SLIDER_MAX_CLP,
                                )
                              : Math.min(kwhMonth, MONTHLY_KWH_SLIDER_MAX)
                          }
                          onChange={(e) =>
                            handleBillSliderChange(Number(e.target.value))
                          }
                        />

                        <div className="sw-fin-range-bounds">
                          <span>{billMode === "clp" ? "$0" : "0 kWh"}</span>
                          <span>
                            {billMode === "clp"
                              ? `${formatClp(MONTHLY_BILL_SLIDER_MAX_CLP)} / mes`
                              : `${formatGroupedInteger(MONTHLY_KWH_SLIDER_MAX)} kWh / mes`}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Paso 2: Solución preferida con precio dinámico */}
                    <div
                      className="sw-fin-field-group sw-fin-pop-item"
                      style={{ "--pop-index": 1 } as CSSProperties}
                    >
                      <div className="sw-fin-field-label-row">
                        <div className="sw-fin-step-heading">
                          <span
                            className={`sw-fin-step-badge${hasSystem ? " is-done" : ""}`}
                            aria-hidden="true"
                            data-testid="financing-step-2-badge"
                          >
                            {hasSystem ? (
                              <Check size={14} strokeWidth={2.6} />
                            ) : (
                              "2"
                            )}
                          </span>
                          <span className="sw-fin-field-label">
                            ¿Qué solución solar prefieres?
                          </span>
                        </div>
                      </div>
                      <div
                        className="sw-fin-pill-row"
                        role="group"
                        aria-label="¿Qué solución solar prefieres?"
                      >
                        {systemQuotes.map((quote) => {
                          const isActive = systemPresetId === quote.id;
                          return (
                            <button
                              key={quote.id}
                              type="button"
                              aria-pressed={isActive}
                              data-testid={`financing-solution-${quote.id}`}
                              className={`sw-fin-choice-btn${isActive ? " is-active" : ""}`}
                              onClick={() => handleSelectSystem(quote.id)}
                            >
                              <span className="sw-fin-choice-title">
                                {quote.label}
                              </span>
                              <span
                                className="sw-fin-choice-sub"
                                data-testid={`financing-solution-price-${quote.id}`}
                              >
                                {hasBill
                                  ? formatClp(quote.projectAmountClp)
                                  : "Ingresa tu gasto"}
                              </span>
                              <span className="sw-fin-choice-panels">
                                {hasBill
                                  ? `${quote.panels} paneles`
                                  : "Precio estimado"}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {paymentMode === "cuotas" ? (
                      <>
                        <div
                          className="sw-fin-field-group sw-fin-pop-item"
                          style={{ "--pop-index": 2 } as CSSProperties}
                        >
                          <div className="sw-fin-field-label-row">
                            <span className="sw-fin-field-label">
                              Tarjeta de crédito
                            </span>
                          </div>
                          <div
                            className="sw-fin-pill-row"
                            role="group"
                            aria-label="Banco de la tarjeta de crédito"
                          >
                            {FINANCING_BANK_OPTIONS.map((bankOption) => {
                              const isActive = bankId === bankOption.id;
                              return (
                                <button
                                  key={bankOption.id}
                                  type="button"
                                  aria-pressed={isActive}
                                  className={`sw-fin-choice-btn${isActive ? " is-active" : ""}`}
                                  onClick={() =>
                                    handleSelectBank(bankOption.id)
                                  }
                                >
                                  <span className="sw-fin-choice-title">
                                    {bankOption.shortName}
                                  </span>
                                  <span className="sw-fin-choice-sub">
                                    Hasta {bankOption.maxInstallments} cuotas
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div
                          className="sw-fin-field-group sw-fin-pop-item"
                          style={{ "--pop-index": 3 } as CSSProperties}
                        >
                          <div className="sw-fin-field-label-row">
                            <span className="sw-fin-field-label">
                              Número de cuotas sin interés
                            </span>
                            <span className="sw-fin-field-value">
                              {simulation.installments} cuotas · 0 % interés
                            </span>
                          </div>
                          <div
                            className="sw-fin-pill-row sw-fin-pill-row--installments"
                            role="group"
                            aria-label="Número de cuotas sin interés"
                          >
                            {simulation.bank.installmentOptions.map(
                              (option) => {
                                const isActive =
                                  simulation.installments === option;
                                return (
                                  <button
                                    key={option}
                                    type="button"
                                    aria-pressed={isActive}
                                    className={`sw-fin-choice-btn sw-fin-choice-btn--center${isActive ? " is-active" : ""}`}
                                    onClick={() => setInstallments(option)}
                                  >
                                    <span className="sw-fin-choice-title">
                                      {option}
                                    </span>
                                    <span className="sw-fin-choice-sub">
                                      cuotas
                                    </span>
                                  </button>
                                );
                              },
                            )}
                          </div>
                        </div>

                        <div
                          className="sw-fin-field-group sw-fin-pop-item"
                          style={{ "--pop-index": 4 } as CSSProperties}
                        >
                          <div className="sw-fin-field-label-row">
                            <label
                              htmlFor={`${baseId}-down-payment`}
                              className="sw-fin-field-label"
                            >
                              Pie inicial (opcional)
                            </label>
                            <span
                              className="sw-fin-field-value"
                              data-testid="financing-down-payment-readout"
                            >
                              {isSimulationReady
                                ? `${simulation.downPaymentPct} % (${formatClp(simulation.downPaymentClp)})`
                                : `${downPaymentPct} % (—)`}
                            </span>
                          </div>
                          <input
                            id={`${baseId}-down-payment`}
                            type="range"
                            className="sw-fin-range"
                            min={DOWN_PAYMENT_MIN_PCT}
                            max={DOWN_PAYMENT_MAX_PCT}
                            step={DOWN_PAYMENT_STEP_PCT}
                            value={downPaymentPct}
                            onChange={(e) =>
                              setDownPaymentPct(Number(e.target.value))
                            }
                          />
                          <div className="sw-fin-range-bounds">
                            <span>0 % (sin pie)</span>
                            <span>50 % (pago mixto)</span>
                          </div>
                        </div>
                      </>
                    ) : (
                      <div
                        className="sw-fin-transfer-callout sw-fin-pop-item"
                        style={{ "--pop-index": 2 } as CSSProperties}
                      >
                        <strong>
                          Transferencia 75 % / 25 % con 10 % de descuento:
                        </strong>{" "}
                        {isSimulationReady ? (
                          <>
                            pagas el 75 % (
                            {formatClp(simulation.transferFirstMilestoneClp)})
                            al iniciar la instalación y el 25 % restante (
                            {formatClp(simulation.transferSecondMilestoneClp)})
                            al finalizarla, ahorrando{" "}
                            <strong>
                              {formatClp(simulation.transferDiscountClp)}
                            </strong>{" "}
                            de forma inmediata.
                          </>
                        ) : (
                          <>
                            ingresa tu gasto mensual y elige tu solución solar
                            para ver tus hitos 75 % / 25 % y tu ahorro directo
                            del {TRANSFER_DISCOUNT_PCT} %.
                          </>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Columna derecha: resumen con Valor neto a pagar y odómetro */}
            <aside
              className={`sw-fin-result-card${isUnlocking ? " is-unlocking" : ""}`}
              aria-live="polite"
              aria-label="Resultado de tu simulación financiera"
            >
              <div className="sw-fin-result-top">
                <span className="sw-fin-result-badge">
                  {paymentMode === "cuotas" ? (
                    <>
                      <CreditCard size={14} aria-hidden="true" />
                      <span>
                        {simulation.bank.name} · {simulation.installments}{" "}
                        cuotas sin interés
                      </span>
                    </>
                  ) : (
                    <>
                      <Landmark size={14} aria-hidden="true" />
                      <span>
                        Transferencia 75/25 · {TRANSFER_DISCOUNT_PCT} % dcto.
                      </span>
                    </>
                  )}
                </span>

                {paymentMode === "cuotas" ? (
                  /* 1er tercio: Cuota mensual (izq.) + Valor del proyecto (der.) */
                  <div className="sw-fin-primary-metrics">
                    <div className="sw-fin-primary-metric-col">
                      <p className="sw-fin-metric-label">Cuota mensual</p>
                      <div
                        className="sw-fin-metric-value-row"
                        data-testid="financing-monthly-installment"
                      >
                        {isSimulationReady ? (
                          <>
                            <FinancingOdometerAmount
                              formattedValue={formatClp(
                                simulation.monthlyInstallmentClp,
                              )}
                              prefersReducedMotion={prefersReducedMotion}
                              className="sw-fin-metric-amount"
                            />
                            <span className="sw-fin-result-unit sw-fin-result-unit--sm">
                              {" "}
                              / mes
                            </span>
                          </>
                        ) : (
                          <span className="sw-fin-metric-amount sw-fin-result-amount--pending">
                            —
                          </span>
                        )}
                      </div>
                      {isSimulationReady ? (
                        <p className="sw-fin-metric-meta">
                          {simulation.installments} cuotas · 0 % interés
                        </p>
                      ) : null}
                    </div>

                    <div className="sw-fin-primary-metric-col">
                      <p className="sw-fin-metric-label">Valor del proyecto</p>
                      <div
                        className="sw-fin-metric-value-row"
                        data-testid="financing-project-amount"
                      >
                        {isSimulationReady ? (
                          <>
                            <FinancingOdometerAmount
                              formattedValue={formatClp(
                                simulation.projectAmountClp,
                              )}
                              prefersReducedMotion={prefersReducedMotion}
                              className="sw-fin-metric-amount"
                            />
                            <span className="sw-fin-result-unit sw-fin-result-unit--sm">
                              {" "}
                              CLP
                            </span>
                          </>
                        ) : (
                          <span className="sw-fin-metric-amount sw-fin-result-amount--pending">
                            —
                          </span>
                        )}
                      </div>
                      {isSimulationReady ? (
                        <p className="sw-fin-metric-meta">
                          {prefilledProjectAmountClp !== null &&
                          prefilledSystemLabel
                            ? `Sistema ${prefilledSystemLabel}`
                            : selectedQuote
                              ? `${selectedQuote.label} · ${selectedQuote.panels} paneles`
                              : ""}
                        </p>
                      ) : null}
                    </div>
                  </div>
                ) : (
                  <>
                    <p className="sw-fin-result-label">
                      Total final con {TRANSFER_DISCOUNT_PCT} % de descuento
                    </p>
                    <div className="sw-fin-result-amount-row">
                      {isSimulationReady ? (
                        <FinancingOdometerAmount
                          formattedValue={formatClp(
                            simulation.transferFinalTotalClp,
                          )}
                          prefersReducedMotion={prefersReducedMotion}
                          testId="financing-transfer-total"
                        />
                      ) : (
                        <p
                          className="sw-fin-result-amount sw-fin-result-amount--pending"
                          data-testid="financing-transfer-total"
                        >
                          —
                        </p>
                      )}
                      <span className="sw-fin-result-unit">CLP</span>
                    </div>

                    {isSimulationReady ? (
                      <span className="sw-fin-coverage-callout">
                        Ahorras {formatClp(simulation.transferDiscountClp)}{" "}
                        directo ({TRANSFER_DISCOUNT_PCT} % dcto.)
                      </span>
                    ) : (
                      <div
                        className="sw-fin-pending-checklist"
                        data-testid="financing-pending-checklist"
                      >
                        <span
                          className={`sw-fin-pending-pill${hasBill ? " is-done" : ""}`}
                        >
                          {hasBill ? (
                            <Check size={13} strokeWidth={2.6} aria-hidden="true" />
                          ) : (
                            <span
                              className="sw-fin-pending-dot"
                              aria-hidden="true"
                            />
                          )}
                          <span>Ingresa tu gasto mensual</span>
                        </span>
                        <span
                          className={`sw-fin-pending-pill${hasSystem ? " is-done" : ""}`}
                        >
                          {hasSystem ? (
                            <Check size={13} strokeWidth={2.6} aria-hidden="true" />
                          ) : (
                            <span
                              className="sw-fin-pending-dot"
                              aria-hidden="true"
                            />
                          )}
                          <span>Elige una solución solar</span>
                        </span>
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* 2do tercio: Valor neto a pagar en Aqua Splash (Cuotas) o desglose 75/25 (Transferencia) */}
              {paymentMode === "cuotas" ? (
                <div
                  className="sw-fin-net-section"
                  data-testid="financing-net-section"
                >
                  <p className="sw-fin-metric-label">
                    Valor neto a pagar al mes (cuota mensual menos tu ahorro en luz)
                  </p>
                  <div className="sw-fin-metric-value-row">
                    {isSimulationReady ? (
                      <FinancingOdometerAmount
                        formattedValue={formatClp(
                          simulation.netMonthlyPayableClp,
                        )}
                        prefersReducedMotion={prefersReducedMotion}
                        testId="financing-net-payable"
                        className="sw-fin-metric-amount sw-fin-metric-amount--aqua"
                      />
                    ) : (
                      <p
                        className="sw-fin-metric-amount sw-fin-result-amount--pending"
                        data-testid="financing-net-payable"
                      >
                        —
                      </p>
                    )}
                    <span className="sw-fin-result-unit sw-fin-result-unit--sm">
                      / mes
                    </span>
                  </div>

                  {isSimulationReady ? (
                    <>
                      <span
                        className="sw-fin-coverage-callout"
                        data-testid="financing-coverage-badge"
                      >
                        {coverageBadgeText}
                      </span>
                      <p className="sw-fin-result-formula">
                        Cuota {formatClp(simulation.monthlyInstallmentClp)} −
                        ahorro solar{" "}
                        {formatClp(simulation.estimatedMonthlySavingsClp)}
                      </p>
                    </>
                  ) : (
                    <div
                      className="sw-fin-pending-checklist"
                      data-testid="financing-pending-checklist"
                    >
                      <span
                        className={`sw-fin-pending-pill${hasBill ? " is-done" : ""}`}
                      >
                        {hasBill ? (
                          <Check size={13} strokeWidth={2.6} aria-hidden="true" />
                        ) : (
                          <span
                            className="sw-fin-pending-dot"
                            aria-hidden="true"
                          />
                        )}
                        <span>Ingresa tu gasto mensual</span>
                      </span>
                      <span
                        className={`sw-fin-pending-pill${hasSystem ? " is-done" : ""}`}
                      >
                        {hasSystem ? (
                          <Check size={13} strokeWidth={2.6} aria-hidden="true" />
                        ) : (
                          <span
                            className="sw-fin-pending-dot"
                            aria-hidden="true"
                          />
                        )}
                        <span>Elige una solución solar</span>
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="sw-fin-breakdown">
                  <div className="sw-fin-breakdown-item sw-fin-breakdown-item--full">
                    <div className="sw-fin-breakdown-head-row">
                      <span className="sw-fin-breakdown-key">
                        Valor estimado del proyecto
                      </span>
                      {isSimulationReady ? (
                        <span className="sw-fin-breakdown-meta">
                          {prefilledProjectAmountClp !== null &&
                          prefilledSystemLabel
                            ? `Sistema ${prefilledSystemLabel}`
                            : selectedQuote
                              ? `${selectedQuote.label} · ${selectedQuote.panels} paneles`
                              : ""}
                        </span>
                      ) : null}
                    </div>
                    <span
                      className="sw-fin-breakdown-val"
                      data-testid="financing-project-amount"
                    >
                      {isSimulationReady
                        ? `${formatClp(simulation.projectAmountClp)} CLP`
                        : "—"}
                    </span>
                  </div>
                  <div className="sw-fin-breakdown-item">
                    <span className="sw-fin-breakdown-key">
                      75 % al iniciar
                    </span>
                    <span className="sw-fin-breakdown-val">
                      {isSimulationReady
                        ? formatClp(simulation.transferFirstMilestoneClp)
                        : "—"}
                    </span>
                  </div>
                  <div className="sw-fin-breakdown-item">
                    <span className="sw-fin-breakdown-key">
                      25 % al finalizar
                    </span>
                    <span className="sw-fin-breakdown-val">
                      {isSimulationReady
                        ? formatClp(simulation.transferSecondMilestoneClp)
                        : "—"}
                    </span>
                  </div>
                  <div className="sw-fin-breakdown-item">
                    <span className="sw-fin-breakdown-key">
                      Ahorro solar anual
                    </span>
                    <span className="sw-fin-breakdown-val">
                      {isSimulationReady
                        ? `${formatClp(simulation.annualSavingsClp)} / año`
                        : "—"}
                    </span>
                  </div>
                  <div className="sw-fin-breakdown-item">
                    <span className="sw-fin-breakdown-key">
                      Retorno estimado
                    </span>
                    <span className="sw-fin-breakdown-val sw-fin-breakdown-val--accent">
                      {isSimulationReady
                        ? `~${simulation.transferPaybackYears} años`
                        : "—"}
                    </span>
                  </div>
                </div>
              )}

              {/* Comparador visual de ahorro y % cubierto */}
              <div className="sw-fin-selfpay-box">
                <div className="sw-fin-selfpay-head">
                  <h3 className="sw-fin-selfpay-title">
                    {paymentMode === "cuotas"
                      ? "Cubierto por el ahorro de tus paneles"
                      : "Tus paneles se financian a sí mismos"}
                  </h3>
                  <span
                    className="sw-fin-selfpay-pct"
                    data-testid="financing-coverage-pct"
                  >
                    {!isSimulationReady
                      ? "—"
                      : paymentMode === "cuotas"
                        ? `${simulation.savingsCoveragePct} %`
                        : `~${simulation.transferPaybackYears} años`}
                  </span>
                </div>

                {paymentMode === "cuotas" ? (
                  <>
                    <div className="sw-fin-bar-row">
                      <div className="sw-fin-bar-meta">
                        <span>
                          Cuota mensual ({simulation.installments} cuotas)
                        </span>
                        <strong>
                          {isSimulationReady
                            ? `${formatClp(simulation.monthlyInstallmentClp)} / mes`
                            : "—"}
                        </strong>
                      </div>
                      <div className="sw-fin-bar-track" aria-hidden="true">
                        <span
                          className="sw-fin-bar-fill sw-fin-bar-fill--quota"
                          style={{
                            transform: `scaleX(${isSimulationReady ? quotaBarScale : 0})`,
                          }}
                        />
                      </div>
                    </div>

                    <div className="sw-fin-bar-row">
                      <div className="sw-fin-bar-meta">
                        <span>Ahorro mensual en tu cuenta de luz</span>
                        <strong>
                          {isSimulationReady
                            ? `${formatClp(simulation.estimatedMonthlySavingsClp)} / mes`
                            : "—"}
                        </strong>
                      </div>
                      <div className="sw-fin-bar-track" aria-hidden="true">
                        <span
                          className="sw-fin-bar-fill sw-fin-bar-fill--savings"
                          style={{
                            transform: `scaleX(${isSimulationReady ? savingsBarScale : 0})`,
                          }}
                        />
                      </div>
                    </div>

                    <p
                      className="sw-fin-selfpay-summary"
                      data-testid="financing-selfpay-summary"
                    >
                      {!isSimulationReady ? (
                        <>
                          Completa tu gasto mensual de luz y la solución solar
                          que prefieres para descubrir cuánto cubren tus paneles
                          cada mes.
                        </>
                      ) : simulation.isSelfFinancing ? (
                        <>
                          Con el ahorro de tu boleta eléctrica cubres el{" "}
                          <strong>100 % de tu cuota mensual</strong>: tus
                          paneles se financian solos mes a mes y luego te
                          entregan energía limpia por más de 25 años.
                        </>
                      ) : (
                        <>
                          El ahorro de tus paneles cubre el{" "}
                          <strong>
                            {simulation.savingsCoveragePct} % de la cuota
                          </strong>
                          , dejando tu pago neto real en solo{" "}
                          <strong>
                            {formatClp(simulation.netMonthlyPayableClp)} / mes
                          </strong>
                          .
                        </>
                      )}
                    </p>
                  </>
                ) : (
                  <p className="sw-fin-selfpay-summary">
                    {!isSimulationReady ? (
                      <>
                        Completa los pasos 1 y 2 para ver tu ahorro con{" "}
                        <strong>
                          {TRANSFER_DISCOUNT_PCT} % de descuento
                        </strong>{" "}
                        y el retorno estimado de tu inversión.
                      </>
                    ) : (
                      <>
                        Con el{" "}
                        <strong>
                          {TRANSFER_DISCOUNT_PCT} % de descuento
                        </strong>{" "}
                        (75 % al iniciar y 25 % al finalizar) y un ahorro
                        estimado de{" "}
                        <strong>
                          {formatClp(simulation.annualSavingsClp)} al año
                        </strong>{" "}
                        en tu cuenta de luz, tu sistema se recupera en aprox.{" "}
                        <strong>{simulation.transferPaybackYears} años</strong>
                        .
                      </>
                    )}
                  </p>
                )}
              </div>

              <div className="sw-fin-result-actions">
                {isSimulationReady ? (
                  <Link
                    href={cotizadorHref}
                    className="sw-fin-btn-primary sw-fin-result-cta"
                    data-testid="financing-cotizador-cta"
                  >
                    <span>Cotizar con este plan</span>
                    <ArrowRight
                      size={17}
                      strokeWidth={2.2}
                      aria-hidden="true"
                    />
                  </Link>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled
                      aria-disabled="true"
                      className="sw-fin-cta-disabled"
                      data-testid="financing-cotizador-cta-disabled"
                    >
                      <span>Cotizar con este plan</span>
                      <ArrowRight
                        size={17}
                        strokeWidth={2.2}
                        aria-hidden="true"
                      />
                    </button>
                    <p className="sw-fin-cta-pending-hint">
                      Completa tu gasto mensual y elige una solución para
                      continuar.
                    </p>
                  </>
                )}
              </div>
            </aside>
          </ScrollReveal>

          <p className="sw-fin-legal-note">{FINANCIAMIENTO_LEGAL_NOTE}</p>
        </div>
      </section>

      {/* ── Sección 5: Preguntas frecuentes (conservada igual) ────────────── */}
      <section
        id="preguntas-financiamiento"
        className="sw-fin-faq-section"
        data-financiamiento-section="faq"
        aria-labelledby={`${baseId}-faq-title`}
      >
        <div className="sw-fin-container">
          <div className="sw-fin-faq-layout">
            <div>
              <RevealText
                as="h2"
                id={`${baseId}-faq-title`}
                className="sw-fin-section-title"
                baseDelayMs={SECTION_CASCADE_DELAYS_MS.headingSolo}
                text="Preguntas frecuentes sobre financiamiento"
              />
              <ScrollReveal
                as="p"
                className="sw-fin-section-lead"
                variant="text"
                delayMs={SECTION_CASCADE_DELAYS_MS.subtitle}
              >
                Todo lo que necesitas saber sobre cuotas sin interés, pie
                inicial, descuento por transferencia y autopago solar.
              </ScrollReveal>
            </div>

            <ScrollReveal
              as="div"
              className="sw-fin-faq-list"
              variant="card"
              delayMs={SECTION_CASCADE_DELAYS_MS.cards}
            >
              {FINANCIAMIENTO_FAQS.map((item) => {
                const isOpen = openFaqId === item.id;
                const buttonId = `${baseId}-faq-btn-${item.id}`;
                const panelId = `${baseId}-faq-panel-${item.id}`;

                return (
                  <div
                    key={item.id}
                    className={`sw-fin-faq-item${isOpen ? " is-open" : ""}`}
                  >
                    <h3 className="sw-fin-faq-heading">
                      <button
                        id={buttonId}
                        type="button"
                        className="sw-fin-faq-trigger"
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() =>
                          setOpenFaqId((current) =>
                            current === item.id ? null : item.id,
                          )
                        }
                      >
                        <span>{item.question}</span>
                        <span className="sw-fin-faq-plus" aria-hidden="true">
                          <Plus size={16} strokeWidth={2} />
                        </span>
                      </button>
                    </h3>

                    <div
                      id={panelId}
                      role="region"
                      aria-labelledby={buttonId}
                      aria-hidden={!isOpen}
                    >
                      <AnimatePresence initial={false}>
                        {isOpen ? (
                          <motion.div
                            key={`fin-faq-${item.id}`}
                            className="sw-fin-faq-panel-motion"
                            initial={
                              prefersReducedMotion
                                ? { opacity: 1, height: "auto" }
                                : { opacity: 0, height: 0 }
                            }
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={
                              prefersReducedMotion
                                ? { duration: 0 }
                                : {
                                    height: {
                                      duration: 0.34,
                                      ease: [0.22, 1, 0.36, 1],
                                    },
                                    opacity: {
                                      duration: 0.24,
                                      ease: [0.22, 1, 0.36, 1],
                                    },
                                  }
                            }
                          >
                            <p className="sw-fin-faq-answer">{item.answer}</p>
                          </motion.div>
                        ) : null}
                      </AnimatePresence>
                    </div>
                  </div>
                );
              })}
            </ScrollReveal>
          </div>
        </div>
      </section>
    </div>
  );
}
