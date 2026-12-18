"use client";

import { useEffect, useRef, useState } from "react";
import type { CSSProperties, FocusEvent, MouseEvent, PointerEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useReducedMotion } from "motion/react";
import { Navbar } from "@/components/Navbar";
import { HeroSection } from "@/components/HeroSection";
import { Footer } from "@/components/Footer";
import { HomePillarsSection } from "@/components/HomePillarsSection";
import { HomePostventaSection } from "@/components/HomePostventaSection";
import { usePageTransition } from "@/components/PageTransitionProvider";
import { RevealText } from "@/components/RevealText";
import { SantiagoCoverageMap } from "@/components/SantiagoCoverageMap";
import { ScrollReveal } from "@/components/ScrollReveal";
import { SeismicResilienceSection } from "@/components/SeismicResilienceSection";
import {
  GPU_ACCORDION_DESKTOP_MIN_PX,
  SOLUTIONS_ACCORDION_CONFIG,
  computeAccordionSlots,
  getAccordionSlotCssVars,
  resolveAccordionExpandedIndex,
  resolveVisibleAccordionSlotRect,
  type AccordionFocusState,
} from "@/lib/gpu-accordion-logic";
import {
  isValidViewportRect,
  type ResolvedMorphOrigin,
  type ViewportRect,
} from "@/lib/hero-morph-logic";
import {
  normalizePathname,
  shouldInterceptLinkClick,
} from "@/lib/page-transition-logic";
import { SECTION_CASCADE_DELAYS_MS } from "@/lib/reveal-logic";
import {
  REDUCED_MOTION_MEDIA_QUERY,
  matchesReducedMotionPreference,
} from "@/lib/reveal-runtime";
import {
  HOME_BENEFITS,
  HOME_COVERAGE,
  HOME_METRICS,
  HOME_PURPOSE,
  HOME_SOLUTIONS,
  type HomeBenefitCard,
  type HomeMetric,
  type HomeSolutionRow,
} from "@/lib/home-data";
import "./home.css";

function HomeMetricCountUp({ metric }: { readonly metric: HomeMetric }) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const [hasEntered, setHasEntered] = useState(false);
  const [displayText, setDisplayText] = useState(metric.value);

  useEffect(() => {
    setDisplayText(metric.value);
  }, [metric.value]);

  useEffect(() => {
    const node = ref.current;
    if (
      !node ||
      prefersReducedMotion ||
      typeof IntersectionObserver === "undefined"
    ) {
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setHasEntered(true);
          observer.disconnect();
        }
      },
      { threshold: 0.25 },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [prefersReducedMotion]);

  useEffect(() => {
    if (!hasEntered || prefersReducedMotion) {
      setDisplayText(metric.value);
      return;
    }

    let rafId = 0;
    const durationMs = 1150;
    const startTime = performance.now();
    const prefix = metric.countPrefix ?? "";

    setDisplayText(`${prefix}0`);

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(metric.countTo * eased);
      setDisplayText(progress >= 1 ? metric.value : `${prefix}${current}`);
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [hasEntered, prefersReducedMotion, metric]);

  return (
    <span ref={ref} className="home-metric-value tabular-num">
      {displayText}
    </span>
  );
}

function renderBenefitIcon(id: HomeBenefitCard["id"]) {
  switch (id) {
    case "rendimiento":
      return (
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2.5M12 19.5V22M4.93 4.93l1.77 1.77M17.3 17.3l1.77 1.77M2 12h2.5M19.5 12H22M4.93 19.07l1.77-1.77M17.3 6.7l1.77-1.77" />
        </svg>
      );
    case "estetica":
      return (
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M3 10.5L12 4l9 6.5" />
          <path d="M5.5 9.5V20h13V9.5" />
          <path d="M9.5 14h5v6h-5z" />
        </svg>
      );
    case "ahorro-clp":
      return (
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M13 2L4.5 13.5H12L11 22l8.5-11.5H12L13 2z" />
        </svg>
      );
  }
}

const SOLUTIONS_REST_SLOTS = computeAccordionSlots(
  SOLUTIONS_ACCORDION_CONFIG,
  null,
);

const INITIAL_SOLUTIONS_FOCUS_STATE: AccordionFocusState = {
  hoveredIndex: null,
  keyboardFocusedIndex: null,
  lastSource: null,
};

function toViewportRect(domRect: DOMRect): ViewportRect {
  return {
    top: domRect.top,
    left: domRect.left,
    width: domRect.width,
    height: domRect.height,
  };
}

export default function HomePage() {
  const pathname = usePathname() ?? "/";
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const pageTransition = usePageTransition();
  const activeMorphSolutionId = pageTransition?.activeMorphSolutionId ?? null;
  const isSolutionsMorphActive = activeMorphSolutionId !== null;
  const solutionsListRef = useRef<HTMLUListElement | null>(null);
  const lastInputWasKeyboardRef = useRef(false);
  const prevSolutionsMorphActiveRef = useRef(false);
  const [solutionsFocusState, setSolutionsFocusState] =
    useState<AccordionFocusState>(INITIAL_SOLUTIONS_FOCUS_STATE);
  const [failedSolutionPreviews, setFailedSolutionPreviews] = useState<
    Record<string, boolean>
  >({});
  const [coverageHeadingBefore, coverageHeadingAfter = ""] =
    HOME_COVERAGE.heading.split("37");

  const solutionsExpandedIndex = resolveAccordionExpandedIndex(
    solutionsFocusState,
    SOLUTIONS_ACCORDION_CONFIG.count,
  );
  const solutionSlots = prefersReducedMotion
    ? SOLUTIONS_REST_SLOTS
    : computeAccordionSlots(
        SOLUTIONS_ACCORDION_CONFIG,
        solutionsExpandedIndex,
      );

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    setPrefersReducedMotion(matchesReducedMotionPreference());
    const reducedMotionMql =
      typeof window.matchMedia === "function"
        ? window.matchMedia(REDUCED_MOTION_MEDIA_QUERY)
        : null;
    const handleReducedMotionChange = (event: MediaQueryListEvent) => {
      setPrefersReducedMotion(Boolean(event.matches));
    };
    if (reducedMotionMql) {
      if (typeof reducedMotionMql.addEventListener === "function") {
        reducedMotionMql.addEventListener("change", handleReducedMotionChange);
      } else if (typeof reducedMotionMql.addListener === "function") {
        reducedMotionMql.addListener(handleReducedMotionChange);
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === "Tab" ||
        event.key === "ArrowLeft" ||
        event.key === "ArrowRight" ||
        event.key === "ArrowUp" ||
        event.key === "ArrowDown" ||
        event.key === "Home" ||
        event.key === "End"
      ) {
        lastInputWasKeyboardRef.current = true;
      }
    };

    const handlePointerDown = () => {
      lastInputWasKeyboardRef.current = false;
    };

    const handlePopState = () => {
      lastInputWasKeyboardRef.current = false;
      setSolutionsFocusState(INITIAL_SOLUTIONS_FOCUS_STATE);
      const listEl = solutionsListRef.current;
      const activeEl = document.activeElement;
      if (
        listEl &&
        activeEl instanceof HTMLElement &&
        listEl.contains(activeEl)
      ) {
        activeEl.blur();
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("pointerdown", handlePointerDown, true);
    window.addEventListener("mousedown", handlePointerDown, true);
    window.addEventListener("popstate", handlePopState);

    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("pointerdown", handlePointerDown, true);
      window.removeEventListener("mousedown", handlePointerDown, true);
      window.removeEventListener("popstate", handlePopState);
      if (reducedMotionMql) {
        if (typeof reducedMotionMql.removeEventListener === "function") {
          reducedMotionMql.removeEventListener(
            "change",
            handleReducedMotionChange,
          );
        } else if (typeof reducedMotionMql.removeListener === "function") {
          reducedMotionMql.removeListener(handleReducedMotionChange);
        }
      }
    };
  }, []);

  useEffect(() => {
    if (prevSolutionsMorphActiveRef.current && !isSolutionsMorphActive) {
      lastInputWasKeyboardRef.current = false;
      setSolutionsFocusState(INITIAL_SOLUTIONS_FOCUS_STATE);
    }
    prevSolutionsMorphActiveRef.current = isSolutionsMorphActive;
  }, [isSolutionsMorphActive]);

  const isElementFocusVisible = (element: HTMLElement): boolean => {
    if (lastInputWasKeyboardRef.current) {
      return true;
    }
    try {
      return element.matches(":focus-visible");
    } catch {
      return false;
    }
  };

  const handleSolutionPointerEnter = (
    event: PointerEvent<HTMLAnchorElement>,
    index: number,
  ) => {
    if (event.pointerType === "touch") {
      return;
    }
    setSolutionsFocusState((prev) => {
      if (prev.hoveredIndex === index && prev.lastSource === "pointer") {
        return prev;
      }
      return {
        ...prev,
        hoveredIndex: index,
        lastSource: "pointer",
      };
    });
  };

  const handleSolutionsStagePointerLeave = (
    event: PointerEvent<HTMLUListElement>,
  ) => {
    if (event.pointerType === "touch") {
      return;
    }
    if (
      event.relatedTarget instanceof Node &&
      event.currentTarget.contains(event.relatedTarget)
    ) {
      return;
    }
    setSolutionsFocusState((prev) => {
      if (prev.hoveredIndex === null) {
        return prev;
      }
      return {
        ...prev,
        hoveredIndex: null,
        lastSource: prev.keyboardFocusedIndex !== null ? "keyboard" : null,
      };
    });
  };

  const handleSolutionFocus = (
    event: FocusEvent<HTMLAnchorElement>,
    index: number,
  ) => {
    if (isElementFocusVisible(event.currentTarget)) {
      setSolutionsFocusState((prev) => {
        if (
          prev.keyboardFocusedIndex === index &&
          prev.lastSource === "keyboard"
        ) {
          return prev;
        }
        return {
          ...prev,
          keyboardFocusedIndex: index,
          lastSource: "keyboard",
        };
      });
      return;
    }

    setSolutionsFocusState((prev) => {
      if (prev.keyboardFocusedIndex === null) {
        return prev;
      }
      return {
        ...prev,
        keyboardFocusedIndex: null,
        lastSource: prev.hoveredIndex !== null ? "pointer" : null,
      };
    });
  };

  const handleSolutionBlur = (index: number) => {
    setSolutionsFocusState((prev) => {
      if (prev.keyboardFocusedIndex !== index) {
        return prev;
      }
      return {
        ...prev,
        keyboardFocusedIndex: null,
        lastSource: prev.hoveredIndex !== null ? "pointer" : null,
      };
    });
  };

  const handleSolutionRowClick = (
    event: MouseEvent<HTMLAnchorElement>,
    item: HomeSolutionRow,
    index: number,
  ) => {
    if (!pageTransition || typeof window === "undefined") {
      return;
    }

    const anchor = event.currentTarget;
    if (
      anchor.getAttribute("aria-disabled") === "true" ||
      anchor.hasAttribute("disabled")
    ) {
      return;
    }

    const intercepted = shouldInterceptLinkClick({
      href: anchor.getAttribute("href") ?? item.href,
      target: anchor.getAttribute("target"),
      hasDownload: anchor.hasAttribute("download"),
      defaultPrevented: event.defaultPrevented,
      button: event.button,
      metaKey: event.metaKey,
      ctrlKey: event.ctrlKey,
      shiftKey: event.shiftKey,
      altKey: event.altKey,
      currentPathname: normalizePathname(pathname),
      currentOrigin: window.location.origin,
    });

    if (!intercepted) {
      return;
    }

    if (pageTransition.activeMorphSolutionId !== null) {
      event.preventDefault();
      return;
    }

    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const isTouchOnly =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(hover: none)").matches;
    const isHorizontalGpuMode =
      viewportWidth >= GPU_ACCORDION_DESKTOP_MIN_PX && !isTouchOnly;

    const cardRect = toViewportRect(anchor.getBoundingClientRect());
    const stageEl = solutionsListRef.current;
    const stageRect = stageEl
      ? toViewportRect(stageEl.getBoundingClientRect())
      : null;
    const computedClipPath = window.getComputedStyle(anchor).clipPath;

    const visibleSlotRect = resolveVisibleAccordionSlotRect({
      stageRect,
      cardRect,
      computedClipPath,
      isHorizontalGpuMode,
      slotIndex: index,
      expandedIndex: prefersReducedMotion ? null : solutionsExpandedIndex,
      config: SOLUTIONS_ACCORDION_CONFIG,
    });

    const origin: ResolvedMorphOrigin | null =
      visibleSlotRect &&
      isValidViewportRect(visibleSlotRect, viewportWidth, viewportHeight)
        ? {
            rect: visibleSlotRect,
            borderRadiusPx: SOLUTIONS_ACCORDION_CONFIG.borderRadiusPx,
            source: isHorizontalGpuMode ? "preview" : "row",
          }
        : null;

    event.preventDefault();
    const started = pageTransition.startHeroMorph({
      solutionId: item.id,
      destinationUrl: intercepted.destinationUrl,
      imageSrc: item.previewImageSrc,
      imageAlt: `Sistema solar ${item.title}`,
      origin,
      viewportWidth,
      viewportHeight,
    });

    if (!started) {
      pageTransition.navigateTo(intercepted.destinationUrl);
    }
  };

  return (
    <div className="home-shell">
      <Navbar variant="hero" />

      <main className="home-main">
        {/* 1. Portada Hero 1:1 de Panelios a pantalla completa */}
        <HeroSection />

        {/* 2. Pilares de valor (#pilares) sobre #ffffff */}
        <HomePillarsSection />

        {/* 3. Propósito estilo Who we are con 3 cifras reales (RF-11, RF-12, RF-13) */}
        <section
          id="proposito"
          className="home-section home-purpose-section"
          data-home-section="purpose"
          aria-labelledby="home-purpose-heading"
        >
          <div className="home-container">
            <div className="home-purpose-grid">
              <ScrollReveal
                as="p"
                className="home-purpose-label"
                variant="eyebrow"
                delayMs={SECTION_CASCADE_DELAYS_MS.eyebrow}
              >
                {HOME_PURPOSE.label}
              </ScrollReveal>

              <div className="home-purpose-main">
                <RevealText
                  as="h2"
                  id="home-purpose-heading"
                  className="home-purpose-statement"
                  baseDelayMs={SECTION_CASCADE_DELAYS_MS.heading}
                  segments={[
                    {
                      text: HOME_PURPOSE.primaryStatement,
                      className: "home-purpose-primary",
                    },
                    { text: " " },
                    {
                      text: HOME_PURPOSE.secondaryStatement,
                      className: "home-purpose-secondary",
                    },
                  ]}
                />

                <ul
                  className="home-metrics-list"
                  aria-label="Cifras de respaldo de Panelios"
                >
                  {HOME_METRICS.map((metric, index) => (
                    <ScrollReveal
                      key={metric.id}
                      as="li"
                      className="home-metric-item"
                      variant="card"
                      delayMs={SECTION_CASCADE_DELAYS_MS.cards}
                      staggerIndex={index}
                    >
                      <HomeMetricCountUp metric={metric} />
                      <span className="home-metric-label">{metric.label}</span>
                      <p className="home-metric-detail">{metric.detail}</p>
                    </ScrollReveal>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Cobertura territorial a pantalla completa en las 37 comunas de Santiago */}
        <section
          id="cobertura"
          className="home-coverage-section"
          data-home-section="coverage"
          data-navbar-dark-section="true"
          aria-labelledby="home-coverage-heading"
        >
          <div className="home-coverage-header">
            <div className="home-coverage-copy">
              <RevealText
                as="h2"
                id="home-coverage-heading"
                className="home-coverage-title"
                baseDelayMs={SECTION_CASCADE_DELAYS_MS.headingSolo}
                segments={[
                  { text: coverageHeadingBefore },
                  { text: "37", className: "tabular-num", atomic: true },
                  { text: coverageHeadingAfter },
                ]}
              />
              <ScrollReveal
                as="p"
                className="home-coverage-subcopy"
                variant="text"
                delayMs={SECTION_CASCADE_DELAYS_MS.subtitle}
              >
                {HOME_COVERAGE.subcopy}
              </ScrollReveal>
            </div>

            <ScrollReveal
              as="div"
              className="home-coverage-cta"
              variant="cta"
              delayMs={SECTION_CASCADE_DELAYS_MS.cta}
            >
              <Link
                href={HOME_COVERAGE.cta.href}
                className="home-btn-primary home-btn-primary--aqua home-coverage-cta"
              >
                <span>{HOME_COVERAGE.cta.label}</span>
                <span className="home-cta-arrow" aria-hidden="true">
                  ↗
                </span>
              </Link>
            </ScrollReveal>
          </div>

          <ScrollReveal
            className="home-coverage-map-reveal"
            variant="card"
            delayMs={SECTION_CASCADE_DELAYS_MS.cards}
          >
            <SantiagoCoverageMap />
          </ScrollReveal>
        </section>

        {/* 5. Soluciones — 3 caminos residenciales con vista previa fotográfica en hover/foco (RF-14 a RF-17) */}
        <section
          id="soluciones"
          className="home-section home-solutions-section"
          data-home-section="solutions"
          data-morph-active={isSolutionsMorphActive ? "true" : undefined}
          data-morph-selected={activeMorphSolutionId ?? undefined}
          aria-labelledby="home-solutions-heading"
        >
          <div className="home-container">
            <div className="home-section-header">
              <RevealText
                as="h2"
                id="home-solutions-heading"
                className="home-heading"
                text={HOME_SOLUTIONS.heading}
                baseDelayMs={SECTION_CASCADE_DELAYS_MS.headingSolo}
              />
              <ScrollReveal
                as="p"
                className="home-lead"
                variant="text"
                delayMs={SECTION_CASCADE_DELAYS_MS.subtitle}
              >
                {HOME_SOLUTIONS.intro}
              </ScrollReveal>
            </div>

            <ul
              ref={solutionsListRef}
              className="home-solutions-list"
              data-gpu-accordion="soluciones"
              data-expanded-index={
                solutionsExpandedIndex === null
                  ? "none"
                  : String(solutionsExpandedIndex)
              }
              onPointerLeave={handleSolutionsStagePointerLeave}
            >
              {HOME_SOLUTIONS.items.map((item, index) => {
                const isPreviewFailed = Boolean(
                  failedSolutionPreviews[item.id],
                );
                const slot = solutionSlots[index];
                const restSlot = SOLUTIONS_REST_SLOTS[index];
                const slotCssVars = getAccordionSlotCssVars(slot);
                const isCardExpanded = solutionsExpandedIndex === index;
                const isKeyboardFocused =
                  solutionsFocusState.keyboardFocusedIndex === index;

                const cardStyle = {
                  ...slotCssVars,
                  "--gpu-rest-slot-clip": restSlot.slotClipPath,
                  "--gpu-rest-accent-clip": restSlot.innerAccentClipPath,
                  "--gpu-rest-focus-inner-clip": restSlot.focusInnerClipPath,
                  "--gpu-rest-left-x": restSlot.leftExpr,
                  "--gpu-rest-media-x": restSlot.mediaShiftExpr,
                } as CSSProperties;

                return (
                  <ScrollReveal
                    key={item.id}
                    as="li"
                    className="home-solution-item"
                    variant="card"
                    delayMs={SECTION_CASCADE_DELAYS_MS.cards}
                    staggerIndex={index}
                  >
                    <Link
                      href={item.href}
                      className={`home-solution-row${
                        isCardExpanded ? " is-expanded" : ""
                      }${isKeyboardFocused ? " is-keyboard-focused" : ""}`}
                      style={cardStyle}
                      data-hero-morph-trigger="true"
                      data-slot-index={String(index)}
                      data-expanded={isCardExpanded ? "true" : "false"}
                      data-keyboard-focused={
                        isKeyboardFocused ? "true" : undefined
                      }
                      onPointerEnter={(event) =>
                        handleSolutionPointerEnter(event, index)
                      }
                      onPointerDown={() => {
                        lastInputWasKeyboardRef.current = false;
                      }}
                      onMouseDown={() => {
                        lastInputWasKeyboardRef.current = false;
                      }}
                      onFocus={(event) => handleSolutionFocus(event, index)}
                      onBlur={() => handleSolutionBlur(index)}
                      onClick={(event) =>
                        handleSolutionRowClick(event, item, index)
                      }
                    >
                      <span
                        className="home-solution-focus-ring"
                        aria-hidden="true"
                      />
                      <div className="home-solution-surface">
                        <span
                          className={`home-solution-preview${
                            isPreviewFailed
                              ? " home-solution-preview--fallback"
                              : ""
                          }`}
                          aria-hidden="true"
                        >
                          {!isPreviewFailed && (
                            <img
                              src={item.previewImageSrc}
                              alt=""
                              loading="lazy"
                              decoding="async"
                              className="home-solution-preview-img"
                              onError={() =>
                                setFailedSolutionPreviews((prev) =>
                                  prev[item.id]
                                    ? prev
                                    : { ...prev, [item.id]: true },
                                )
                              }
                            />
                          )}
                        </span>
                        <span
                          className="home-solution-accordion-scrim"
                          aria-hidden="true"
                        />
                        <div className="home-solution-content-anchor">
                          <div className="home-solution-accordion-content">
                            <span
                              className="home-solution-active-accent"
                              aria-hidden="true"
                            />
                            <h3 className="home-solution-title">
                              {item.title}
                            </h3>
                            <div className="home-solution-accordion-details">
                              <p className="home-solution-desc">
                                {item.description}
                              </p>
                              <span
                                className="home-solution-cta-hint"
                                aria-hidden="true"
                              >
                                <span>Ver solución</span>
                                <span className="home-solution-arrow">↗</span>
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </Link>
                  </ScrollReveal>
                );
              })}
            </ul>
          </div>
        </section>

        {/* 6. Resiliencia sísmica (#resiliencia) — maqueta isométrica 2.5D sobre #ffffff */}
        <SeismicResilienceSection />

        {/* 7. Tecnología y beneficios — 3 tarjetas */}
        <section
          id="beneficios"
          className="home-section home-section--tinted"
          data-home-section="benefits"
          aria-labelledby="home-benefits-heading"
        >
          <div className="home-container">
            <div className="home-section-header">
              <RevealText
                as="h2"
                id="home-benefits-heading"
                className="home-heading"
                text={HOME_BENEFITS.heading}
                baseDelayMs={SECTION_CASCADE_DELAYS_MS.headingSolo}
              />
            </div>

            <div className="home-benefits-grid">
              {HOME_BENEFITS.items.map((item, index) => (
                <ScrollReveal
                  key={item.id}
                  as="article"
                  className="home-benefit-card"
                  variant="card"
                  delayMs={SECTION_CASCADE_DELAYS_MS.cards}
                  staggerIndex={index}
                >
                  <div className="home-benefit-icon">
                    {renderBenefitIcon(item.id)}
                  </div>
                  <h3 className="home-benefit-title">{item.title}</h3>
                  <p className="home-benefit-desc">{item.description}</p>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </section>

        {/* 8. Servicio de Postventa (#postventa) sobre #ffffff (RF-20, RF-21) */}
        <HomePostventaSection />
      </main>

      {/* 9. Pie de página sobre fondo oscuro */}
      <Footer />
    </div>
  );
}
