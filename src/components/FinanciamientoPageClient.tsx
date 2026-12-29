"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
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
import { usePlatformConfig } from "@/components/PanelWattsContext";
import { RevealText } from "@/components/RevealText";
import { ScrollReveal } from "@/components/ScrollReveal";
import { buildCotizadorRuntimePricing } from "@/lib/admin-config-logic";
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
  MONTHLY_BILL_MAX_CLP,
  MONTHLY_BILL_MIN_CLP,
  MONTHLY_BILL_STEP_CLP,
  PROJECT_AMOUNT_MAX_CLP,
  PROJECT_AMOUNT_MIN_CLP,
  PROJECT_AMOUNT_STEP_CLP,
  TRANSFER_DISCOUNT_PCT,
  buildCotizadorPlanHref,
  buildDynamicFinancingPresets,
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

const COTIZADOR_DRAFT_STORAGE_KEY = "panelios:cotizador-draft-v1";

interface CotizadorOriginSnapshot {
  readonly system: "On-Grid" | "Híbrido" | "Off-Grid";
  readonly systemPresetId: FinancingSystemPresetId;
  readonly projectAmountClp: number;
  readonly monthlyBillClp: number;
}

export function FinanciamientoPageClient() {
  const router = useRouter();
  const baseId = useId();
  const prefersReducedMotion = useReducedMotion();
  const platformConfig = usePlatformConfig();

  const systemPresets = useMemo(
    () =>
      buildDynamicFinancingPresets(
        buildCotizadorRuntimePricing(platformConfig),
      ),
    [platformConfig],
  );

  const [heroImgError, setHeroImgError] = useState(false);
  const [aboutImgError, setAboutImgError] = useState(false);

  const [paymentMode, setPaymentMode] = useState<FinancingPaymentMode>(
    DEFAULT_FINANCING_STATE.paymentMode,
  );
  const [systemPresetId, setSystemPresetId] =
    useState<FinancingSystemPresetId>("on-grid");
  const [bankId, setBankId] = useState<FinancingBankId>(
    DEFAULT_FINANCING_STATE.bankId,
  );
  const [installments, setInstallments] = useState<number>(
    DEFAULT_FINANCING_STATE.installments,
  );
  const [projectAmountClp, setProjectAmountClp] = useState<number>(
    () => systemPresets[0].projectAmountClp,
  );
  const [downPaymentPct, setDownPaymentPct] = useState<number>(
    DEFAULT_FINANCING_STATE.downPaymentPct,
  );
  const [monthlyBillClp, setMonthlyBillClp] = useState<number>(
    DEFAULT_FINANCING_STATE.monthlyBillClp,
  );
  const [openFaqId, setOpenFaqId] = useState<string | null>(
    FINANCIAMIENTO_FAQS[0].id,
  );
  const [prefilledSystemLabel, setPrefilledSystemLabel] = useState<
    string | null
  >(null);
  const [cameFromCotizador, setCameFromCotizador] = useState(false);
  const [changeAlertItems, setChangeAlertItems] = useState<string[] | null>(
    null,
  );
  const cotizadorOriginRef = useRef<CotizadorOriginSnapshot | null>(null);
  const hasManualAmountEditRef = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const parsed = parseFinanciamientoSimulatorFromSearch(window.location.search);
    if (!parsed) return;
    hasManualAmountEditRef.current = true;
    setPaymentMode(parsed.paymentMode);
    setSystemPresetId(parsed.systemPresetId);
    setBankId(parsed.bankId);
    setInstallments(parsed.installments);
    setDownPaymentPct(parsed.downPaymentPct);
    setProjectAmountClp(parsed.projectAmountClp);
    setMonthlyBillClp(parsed.monthlyBillClp);
    setPrefilledSystemLabel(parsed.system);

    if (parsed.fromCotizador) {
      setCameFromCotizador(true);
      cotizadorOriginRef.current = {
        system: parsed.system,
        systemPresetId: parsed.systemPresetId,
        projectAmountClp: parsed.projectAmountClp,
        monthlyBillClp: parsed.monthlyBillClp,
      };
    }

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
  }, [prefersReducedMotion]);

  useEffect(() => {
    if (!changeAlertItems) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setChangeAlertItems(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [changeAlertItems]);

  useEffect(() => {
    if (hasManualAmountEditRef.current) return;
    const active = systemPresets.find((item) => item.id === systemPresetId);
    if (active) {
      setProjectAmountClp(active.projectAmountClp);
    }
  }, [systemPresets, systemPresetId]);

  const simulation = useMemo(
    () =>
      computeFinancingSimulation({
        paymentMode,
        bankId,
        installments,
        projectAmountClp,
        downPaymentPct,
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

  const cotizadorHref = useMemo(
    () =>
      buildCotizadorPlanHref({
        systemPresetId,
        simulation,
        restoreDraft: cameFromCotizador,
      }),
    [systemPresetId, simulation, cameFromCotizador],
  );

  const handleApplyPlanFromCotizador = () => {
    const origin = cotizadorOriginRef.current;
    if (!cameFromCotizador || !origin) {
      router.push(cotizadorHref);
      return;
    }

    const activePreset =
      systemPresets.find((item) => item.id === systemPresetId) ??
      systemPresets[0];
    const currentSystem = activePreset.label;
    const changes: string[] = [];

    if (currentSystem !== origin.system) {
      changes.push(`Tipo de sistema: ${origin.system} → ${currentSystem}`);
    }
    if (simulation.monthlyBillClp !== origin.monthlyBillClp) {
      changes.push(
        `Cuenta de luz mensual: ${formatClp(origin.monthlyBillClp)} → ${formatClp(simulation.monthlyBillClp)}`,
      );
    }
    if (simulation.projectAmountClp !== origin.projectAmountClp) {
      changes.push(
        `Valor estimado del proyecto: ${formatClp(origin.projectAmountClp)} → ${formatClp(simulation.projectAmountClp)} (el cotizador recalculará el precio oficial según tus paneles y sistema)`,
      );
    }

    if (changes.length > 0) {
      setChangeAlertItems(changes);
      return;
    }

    router.push(
      buildCotizadorPlanHref({
        systemPresetId,
        simulation,
        restoreDraft: true,
      }),
    );
  };

  const handleConfirmChangesToCotizador = (keepOriginalQuote: boolean) => {
    const origin = cotizadorOriginRef.current;
    setChangeAlertItems(null);
    router.push(
      buildCotizadorPlanHref({
        systemPresetId:
          keepOriginalQuote && origin ? origin.systemPresetId : systemPresetId,
        simulation,
        restoreDraft: true,
        keepOriginalQuote,
      }),
    );
  };

  const handleFreshCotizadorStart = () => {
    if (typeof window !== "undefined") {
      try {
        window.sessionStorage.removeItem(COTIZADOR_DRAFT_STORAGE_KEY);
      } catch {
        // Silencioso
      }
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

  const handleSelectPreset = (presetId: FinancingSystemPresetId) => {
    const preset = systemPresets.find((item) => item.id === presetId);
    if (!preset) return;
    hasManualAmountEditRef.current = false;
    setPrefilledSystemLabel(null);
    setSystemPresetId(preset.id);
    setProjectAmountClp(preset.projectAmountClp);
    setMonthlyBillClp(preset.monthlyBillClp);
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
                Ajusta el valor del proyecto, tu cuenta de luz actual y el pie
                inicial para ver cuánto cubren tus paneles cada mes.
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
            {/* Columna izquierda: controles */}
            <div className="sw-fin-controls-card">
              <div className="sw-fin-field-group">
                <div className="sw-fin-field-label-row">
                  <span className="sw-fin-field-label">
                    Tipo de sistema referencial
                  </span>
                </div>
                <div
                  className="sw-fin-pill-row"
                  role="group"
                  aria-label="Tipo de sistema referencial"
                >
                  {systemPresets.map((preset) => {
                    const isActive = systemPresetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        aria-pressed={isActive}
                        className={`sw-fin-choice-btn${isActive ? " is-active" : ""}`}
                        onClick={() => handleSelectPreset(preset.id)}
                      >
                        <span className="sw-fin-choice-title">
                          {preset.label}
                        </span>
                        <span className="sw-fin-choice-sub">
                          {formatClp(preset.projectAmountClp)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {paymentMode === "cuotas" ? (
                <>
                  <div className="sw-fin-field-group">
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
                            onClick={() => handleSelectBank(bankOption.id)}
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

                  <div className="sw-fin-field-group">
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
                      {simulation.bank.installmentOptions.map((option) => {
                        const isActive = simulation.installments === option;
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
                            <span className="sw-fin-choice-sub">cuotas</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : (
                <div className="sw-fin-transfer-callout">
                  <strong>Transferencia 75 % / 25 % con 10 % de descuento:</strong>{" "}
                  pagas el 75 % ({formatClp(simulation.transferFirstMilestoneClp)})
                  al iniciar la instalación y el 25 % restante (
                  {formatClp(simulation.transferSecondMilestoneClp)}) al
                  finalizarla, ahorrando{" "}
                  <strong>{formatClp(simulation.transferDiscountClp)}</strong>{" "}
                  de forma inmediata.
                </div>
              )}

              <div className="sw-fin-field-group">
                <div className="sw-fin-field-label-row">
                  <label
                    htmlFor={`${baseId}-project-amount`}
                    className="sw-fin-field-label"
                  >
                    Valor estimado del proyecto
                  </label>
                  <span className="sw-fin-field-value">
                    {formatClp(simulation.projectAmountClp)} CLP
                  </span>
                </div>
                <input
                  id={`${baseId}-project-amount`}
                  type="range"
                  className="sw-fin-range"
                  min={PROJECT_AMOUNT_MIN_CLP}
                  max={PROJECT_AMOUNT_MAX_CLP}
                  step={PROJECT_AMOUNT_STEP_CLP}
                  value={projectAmountClp}
                  onChange={(e) => {
                    hasManualAmountEditRef.current = true;
                    setProjectAmountClp(Number(e.target.value));
                  }}
                />
                <div className="sw-fin-range-bounds">
                  <span>{formatClp(PROJECT_AMOUNT_MIN_CLP)}</span>
                  <span>{formatClp(PROJECT_AMOUNT_MAX_CLP)}</span>
                </div>
              </div>

              <div className="sw-fin-field-group">
                <div className="sw-fin-field-label-row">
                  <label
                    htmlFor={`${baseId}-monthly-bill`}
                    className="sw-fin-field-label"
                  >
                    Tu cuenta de luz mensual actual
                  </label>
                  <span className="sw-fin-field-value">
                    {formatClp(simulation.monthlyBillClp)} / mes
                  </span>
                </div>
                <input
                  id={`${baseId}-monthly-bill`}
                  type="range"
                  className="sw-fin-range"
                  min={MONTHLY_BILL_MIN_CLP}
                  max={MONTHLY_BILL_MAX_CLP}
                  step={MONTHLY_BILL_STEP_CLP}
                  value={monthlyBillClp}
                  onChange={(e) => setMonthlyBillClp(Number(e.target.value))}
                />
                <div className="sw-fin-range-bounds">
                  <span>{formatClp(MONTHLY_BILL_MIN_CLP)}</span>
                  <span>{formatClp(MONTHLY_BILL_MAX_CLP)}</span>
                </div>
              </div>

              {paymentMode === "cuotas" && (
                <div className="sw-fin-field-group">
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
                      {simulation.downPaymentPct} % (
                      {formatClp(simulation.downPaymentClp)})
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
                    onChange={(e) => setDownPaymentPct(Number(e.target.value))}
                  />
                  <div className="sw-fin-range-bounds">
                    <span>0 % (sin pie)</span>
                    <span>50 % (pago mixto)</span>
                  </div>
                  <p className="sw-fin-field-hint">
                    Útil para bajar tu cuota mensual o ajustar el saldo al cupo
                    disponible de tu tarjeta de crédito.
                  </p>
                </div>
              )}
            </div>

            {/* Columna derecha: resumen con Valor neto a pagar en grande */}
            <aside
              className="sw-fin-result-card"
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
                  <>
                    <p className="sw-fin-result-label">
                      Valor neto a pagar al mes (cuota menos tu ahorro en luz)
                    </p>
                    <div className="sw-fin-result-amount-row">
                      <p
                        className="sw-fin-result-amount"
                        data-testid="financing-net-payable"
                      >
                        {formatClp(simulation.netMonthlyPayableClp)}
                      </p>
                      <span className="sw-fin-result-unit">/ mes</span>
                    </div>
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
                  <>
                    <p className="sw-fin-result-label">
                      Total final con {TRANSFER_DISCOUNT_PCT} % de descuento
                    </p>
                    <div className="sw-fin-result-amount-row">
                      <p
                        className="sw-fin-result-amount"
                        data-testid="financing-transfer-total"
                      >
                        {formatClp(simulation.transferFinalTotalClp)}
                      </p>
                      <span className="sw-fin-result-unit">CLP</span>
                    </div>
                    <span className="sw-fin-coverage-callout">
                      Ahorras {formatClp(simulation.transferDiscountClp)} directo
                      ({TRANSFER_DISCOUNT_PCT} % dcto.)
                    </span>
                  </>
                )}
              </div>

              {/* Desglose limpio (sin Pie inicial ni Interés total en cuotas) */}
              {paymentMode === "cuotas" ? (
                <div className="sw-fin-breakdown">
                  <div className="sw-fin-breakdown-item">
                    <span className="sw-fin-breakdown-key">
                      Cuota mensual a pagar
                    </span>
                    <span
                      className="sw-fin-breakdown-val"
                      data-testid="financing-monthly-installment"
                    >
                      {formatClp(simulation.monthlyInstallmentClp)} / mes
                    </span>
                  </div>
                  <div className="sw-fin-breakdown-item">
                    <span className="sw-fin-breakdown-key">
                      Ahorro estimado en luz
                    </span>
                    <span className="sw-fin-breakdown-val sw-fin-breakdown-val--accent">
                      {formatClp(simulation.estimatedMonthlySavingsClp)} / mes
                    </span>
                  </div>
                </div>
              ) : (
                <div className="sw-fin-breakdown">
                  <div className="sw-fin-breakdown-item">
                    <span className="sw-fin-breakdown-key">
                      75 % al iniciar
                    </span>
                    <span className="sw-fin-breakdown-val">
                      {formatClp(simulation.transferFirstMilestoneClp)}
                    </span>
                  </div>
                  <div className="sw-fin-breakdown-item">
                    <span className="sw-fin-breakdown-key">
                      25 % al finalizar
                    </span>
                    <span className="sw-fin-breakdown-val">
                      {formatClp(simulation.transferSecondMilestoneClp)}
                    </span>
                  </div>
                  <div className="sw-fin-breakdown-item">
                    <span className="sw-fin-breakdown-key">
                      Ahorro solar anual
                    </span>
                    <span className="sw-fin-breakdown-val">
                      {formatClp(simulation.annualSavingsClp)} / año
                    </span>
                  </div>
                  <div className="sw-fin-breakdown-item">
                    <span className="sw-fin-breakdown-key">
                      Retorno estimado
                    </span>
                    <span className="sw-fin-breakdown-val sw-fin-breakdown-val--accent">
                      ~{simulation.transferPaybackYears} años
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
                    {paymentMode === "cuotas"
                      ? `${simulation.savingsCoveragePct} %`
                      : `~${simulation.transferPaybackYears} años`}
                  </span>
                </div>

                {paymentMode === "cuotas" ? (
                  <>
                    <div className="sw-fin-bar-row">
                      <div className="sw-fin-bar-meta">
                        <span>Cuota mensual ({simulation.installments} cuotas)</span>
                        <strong>
                          {formatClp(simulation.monthlyInstallmentClp)} / mes
                        </strong>
                      </div>
                      <div className="sw-fin-bar-track" aria-hidden="true">
                        <span
                          className="sw-fin-bar-fill sw-fin-bar-fill--quota"
                          style={{ transform: `scaleX(${quotaBarScale})` }}
                        />
                      </div>
                    </div>

                    <div className="sw-fin-bar-row">
                      <div className="sw-fin-bar-meta">
                        <span>Ahorro mensual en tu cuenta de luz</span>
                        <strong>
                          {formatClp(simulation.estimatedMonthlySavingsClp)} /
                          mes
                        </strong>
                      </div>
                      <div className="sw-fin-bar-track" aria-hidden="true">
                        <span
                          className="sw-fin-bar-fill sw-fin-bar-fill--savings"
                          style={{ transform: `scaleX(${savingsBarScale})` }}
                        />
                      </div>
                    </div>

                    <p
                      className="sw-fin-selfpay-summary"
                      data-testid="financing-selfpay-summary"
                    >
                      {simulation.isSelfFinancing ? (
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
                    Con el <strong>{TRANSFER_DISCOUNT_PCT} % de descuento</strong>{" "}
                    (75 % al iniciar y 25 % al finalizar) y un ahorro estimado de{" "}
                    <strong>
                      {formatClp(simulation.annualSavingsClp)} al año
                    </strong>{" "}
                    en tu cuenta de luz, tu sistema se recupera en aprox.{" "}
                    <strong>{simulation.transferPaybackYears} años</strong>.
                  </p>
                )}
              </div>

              <div className="sw-fin-result-actions">
                {cameFromCotizador ? (
                  <>
                    <button
                      type="button"
                      className="sw-fin-btn-primary sw-fin-result-cta"
                      data-testid="financing-cotizador-cta"
                      onClick={handleApplyPlanFromCotizador}
                    >
                      <span>Cotizar con este plan</span>
                      <ArrowRight
                        size={17}
                        strokeWidth={2.2}
                        aria-hidden="true"
                      />
                    </button>
                    <Link
                      href="/cotizador?restaurar=1"
                      className="sw-fin-btn-secondary sw-fin-result-back-cta"
                      data-testid="financing-back-to-cotizador"
                    >
                      <ArrowLeft
                        size={16}
                        strokeWidth={2.2}
                        aria-hidden="true"
                      />
                      <span>Volver al cotizador</span>
                    </Link>
                  </>
                ) : (
                  <Link
                    href={cotizadorHref}
                    className="sw-fin-btn-primary sw-fin-result-cta"
                    data-testid="financing-cotizador-cta"
                    onClick={handleFreshCotizadorStart}
                  >
                    <span>Cotizar con este plan</span>
                    <ArrowRight
                      size={17}
                      strokeWidth={2.2}
                      aria-hidden="true"
                    />
                  </Link>
                )}
              </div>
            </aside>
          </ScrollReveal>

          {changeAlertItems ? (
            <div
              className="sw-fin-modal-backdrop"
              role="presentation"
              onClick={(event) => {
                if (event.target === event.currentTarget) {
                  setChangeAlertItems(null);
                }
              }}
            >
              <div
                className="sw-fin-modal-dialog"
                role="dialog"
                aria-modal="true"
                aria-labelledby={`${baseId}-changes-title`}
                data-testid="financing-changes-modal"
              >
                <div className="sw-fin-modal-head">
                  <span className="sw-fin-modal-icon" aria-hidden="true">
                    <AlertCircle size={20} strokeWidth={2.2} />
                  </span>
                  <h3
                    id={`${baseId}-changes-title`}
                    className="sw-fin-modal-title"
                  >
                    Detectamos cambios respecto a tu cotización
                  </h3>
                </div>
                <p className="sw-fin-modal-body">
                  Mientras simulabas, modificaste los siguientes parámetros
                  desde que llegaste del cotizador:
                </p>
                <ul className="sw-fin-modal-list">
                  {changeAlertItems.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                <div className="sw-fin-modal-actions">
                  <button
                    type="button"
                    className="sw-fin-btn-primary sw-fin-modal-btn"
                    data-testid="financing-confirm-apply-changes"
                    onClick={() => handleConfirmChangesToCotizador(false)}
                  >
                    <span>Aplicar cambios y volver al cotizador</span>
                    <ArrowRight size={16} strokeWidth={2.2} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="sw-fin-modal-btn-outline"
                    data-testid="financing-confirm-keep-original"
                    onClick={() => handleConfirmChangesToCotizador(true)}
                  >
                    Mantener mi cotización original (solo guardar el plan)
                  </button>
                  <button
                    type="button"
                    className="sw-fin-modal-btn-ghost"
                    onClick={() => setChangeAlertItems(null)}
                  >
                    Seguir editando en el simulador
                  </button>
                </div>
              </div>
            </div>
          ) : null}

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
