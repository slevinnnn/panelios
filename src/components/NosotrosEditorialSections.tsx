"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { RevealText } from "@/components/RevealText";
import { ScrollReveal } from "@/components/ScrollReveal";
import { SECTION_CASCADE_DELAYS_MS } from "@/lib/reveal-logic";
import {
  NOSOTROS_MANIFESTO,
  NOSOTROS_RESILIENCE,
  NOSOTROS_SPLITS,
  type NosotrosResilienceStat,
} from "@/lib/nosotros-data";

function RebuildKickerIcon() {
  return (
    <svg
      className="sw-about-rebuild-kicker-icon"
      width="12"
      height="12"
      viewBox="0 0 12 12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
    >
      <line x1="6" y1="1" x2="6" y2="11" />
      <line x1="1" y1="6" x2="11" y2="6" />
      <line x1="2.46" y1="2.46" x2="9.54" y2="9.54" />
      <line x1="9.54" y1="2.46" x2="2.46" y2="9.54" />
    </svg>
  );
}

function formatStatCountValue(
  stat: NosotrosResilienceStat,
  numericValue: number,
): string {
  const prefix = stat.countPrefix ?? "";
  const suffix = stat.countSuffix ?? "";
  const decimals = stat.decimals ?? 0;
  const formatted =
    decimals > 0
      ? numericValue.toFixed(decimals)
      : String(Math.round(numericValue));
  return `${prefix}${formatted}${suffix}`;
}

function NosotrosStatCountUp({
  stat,
}: {
  readonly stat: NosotrosResilienceStat;
}) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const [hasEntered, setHasEntered] = useState(false);
  const [displayText, setDisplayText] = useState(stat.value);

  useEffect(() => {
    setDisplayText(stat.value);
  }, [stat.value]);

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
      setDisplayText(stat.value);
      return;
    }

    let rafId = 0;
    const durationMs = 1150;
    const startTime = performance.now();

    setDisplayText(formatStatCountValue(stat, 0));

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = stat.countTo * eased;

      if (progress < 1) {
        setDisplayText(formatStatCountValue(stat, current));
        rafId = window.requestAnimationFrame(tick);
      } else {
        setDisplayText(stat.value);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [hasEntered, prefersReducedMotion, stat]);

  return (
    <span
      ref={ref}
      className="sw-about-stat-value tabular-num"
      data-countup-stat={stat.id}
      aria-label={stat.value}
    >
      {displayText}
    </span>
  );
}

export function NosotrosEditorialSections() {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const markFailed = (key: string) => {
    setFailedImages((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  };

  return (
    <>
      {/* Sección 2: Manifiesto de transición energética en Chile (estilo Quiénes somos + panorámica) */}
      <section
        id="proposito-nosotros"
        className="sw-about-manifesto"
        aria-labelledby="nosotros-manifesto-heading"
      >
        <div className="sw-about-container">
          <div className="sw-about-editorial-grid">
            <ScrollReveal
              as="p"
              className="sw-about-section-label"
              variant="eyebrow"
              delayMs={SECTION_CASCADE_DELAYS_MS.eyebrow}
            >
              {NOSOTROS_MANIFESTO.eyebrow}
            </ScrollReveal>

            <div className="sw-about-editorial-main">
              <div className="sw-about-manifesto-copy">
                <RevealText
                  as="h2"
                  id="nosotros-manifesto-heading"
                  className="sw-about-heading"
                  baseDelayMs={SECTION_CASCADE_DELAYS_MS.heading}
                  text={NOSOTROS_MANIFESTO.heading}
                />
                <ScrollReveal
                  as="p"
                  className="sw-about-lead"
                  variant="text"
                  delayMs={SECTION_CASCADE_DELAYS_MS.body}
                >
                  {NOSOTROS_MANIFESTO.body}
                </ScrollReveal>
              </div>

              <ScrollReveal
                as="figure"
                className="sw-about-panoramic-frame"
                variant="card"
                delayMs={SECTION_CASCADE_DELAYS_MS.media}
              >
                {!failedImages.transicion ? (
                  <img
                    src={NOSOTROS_MANIFESTO.imageSrc}
                    alt={NOSOTROS_MANIFESTO.imageAlt}
                    className="sw-about-photo"
                    loading="lazy"
                    decoding="async"
                    onError={() => markFailed("transicion")}
                  />
                ) : (
                  <div className="sw-about-photo-fallback" aria-hidden="true">
                    <span>Transición energética limpia desde Santiago</span>
                  </div>
                )}
              </ScrollReveal>
            </div>
          </div>
        </div>
      </section>

      {/* Sección 3: Independencia energética (foto izq.) y Estética arquitectónica (foto der.) estilo Rebuild "Our approach" */}
      <section
        id="pilares-nosotros"
        className="sw-about-splits"
        aria-label="Independencia energética y estética arquitectónica"
      >
        <div className="sw-about-rebuild-container sw-about-rebuild-stack">
          {NOSOTROS_SPLITS.map((item) => {
            const isReversed = item.imagePosition === "right";
            const hasFailed = Boolean(failedImages[item.id]);

            return (
              <div key={item.id} className="sw-about-rebuild-block">
                <article
                  className={`sw-about-split-row sw-about-rebuild-split${isReversed ? " sw-about-split-row--reversed" : ""}`}
                  aria-labelledby={`nosotros-split-${item.id}`}
                >
                  <ScrollReveal
                    as="div"
                    className="sw-about-rebuild-media"
                    variant="card"
                    delayMs={SECTION_CASCADE_DELAYS_MS.media}
                  >
                    <div className="sw-about-rebuild-frame">
                      {!hasFailed ? (
                        <img
                          src={item.imageSrc}
                          alt={item.imageAlt}
                          className="sw-about-photo"
                          loading="lazy"
                          decoding="async"
                          onError={() => markFailed(item.id)}
                        />
                      ) : (
                        <div
                          className="sw-about-photo-fallback"
                          aria-hidden="true"
                        >
                          <span>{item.fallbackLabel}</span>
                        </div>
                      )}
                    </div>
                  </ScrollReveal>

                  <div className="sw-about-rebuild-copy">
                    <div className="sw-about-rebuild-head">
                      <ScrollReveal
                        as="p"
                        className="sw-about-rebuild-kicker"
                        variant="eyebrow"
                        delayMs={SECTION_CASCADE_DELAYS_MS.eyebrow}
                      >
                        <RebuildKickerIcon />
                        <span>{item.eyebrow}</span>
                      </ScrollReveal>

                      <RevealText
                        as="h2"
                        id={`nosotros-split-${item.id}`}
                        className="sw-about-rebuild-heading"
                        baseDelayMs={SECTION_CASCADE_DELAYS_MS.heading}
                        text={item.heading}
                      />
                    </div>

                    <ScrollReveal
                      as="p"
                      className="sw-about-rebuild-body"
                      variant="text"
                      delayMs={SECTION_CASCADE_DELAYS_MS.body}
                    >
                      {item.body}
                    </ScrollReveal>
                  </div>
                </article>
              </div>
            );
          })}
        </div>
      </section>

      {/* Sección 4: Bloque oscuro estilo Rebuild (foto 540×460 a la izq., texto a la der.) + 3 números con count-up debajo */}
      <section
        id="continuidad-nosotros"
        className="sw-about-resilience"
        data-navbar-dark-section="true"
        aria-labelledby="nosotros-resilience-heading"
      >
        <div className="sw-about-rebuild-container">
          <div className="sw-about-rebuild-block sw-about-rebuild-block--dark">
            <div className="sw-about-rebuild-split sw-about-rebuild-split--wide-media">
              <ScrollReveal
                as="figure"
                className="sw-about-rebuild-media sw-about-rebuild-media--wide"
                variant="card"
                delayMs={SECTION_CASCADE_DELAYS_MS.media}
              >
                <div className="sw-about-rebuild-frame sw-about-rebuild-frame--wide">
                  {!failedImages.respaldo ? (
                    <img
                      src={NOSOTROS_RESILIENCE.imageSrc}
                      alt={NOSOTROS_RESILIENCE.imageAlt}
                      className="sw-about-photo sw-about-photo--respaldo"
                      loading="lazy"
                      decoding="async"
                      onError={() => markFailed("respaldo")}
                    />
                  ) : (
                    <div
                      className="sw-about-photo-fallback sw-about-photo-fallback--dark"
                      aria-hidden="true"
                    >
                      <span>{NOSOTROS_RESILIENCE.fallbackLabel}</span>
                    </div>
                  )}
                </div>
              </ScrollReveal>

              <div className="sw-about-rebuild-copy">
                <div className="sw-about-rebuild-head">
                  <ScrollReveal
                    as="p"
                    className="sw-about-rebuild-kicker sw-about-rebuild-kicker--dark"
                    variant="eyebrow"
                    delayMs={SECTION_CASCADE_DELAYS_MS.eyebrow}
                  >
                    <RebuildKickerIcon />
                    <span>{NOSOTROS_RESILIENCE.eyebrow}</span>
                  </ScrollReveal>

                  <RevealText
                    as="h2"
                    id="nosotros-resilience-heading"
                    className="sw-about-rebuild-heading sw-about-rebuild-heading--dark"
                    baseDelayMs={SECTION_CASCADE_DELAYS_MS.heading}
                    text={NOSOTROS_RESILIENCE.heading}
                  />
                </div>

                <ScrollReveal
                  as="p"
                  className="sw-about-rebuild-body sw-about-rebuild-body--dark"
                  variant="text"
                  delayMs={SECTION_CASCADE_DELAYS_MS.body}
                >
                  {NOSOTROS_RESILIENCE.body}
                </ScrollReveal>
              </div>
            </div>

            <div
              className="sw-about-stats-strip"
              aria-label="Respaldo técnico de Panelios"
            >
              {NOSOTROS_RESILIENCE.stats.map((stat, index) => (
                <ScrollReveal
                  key={stat.id}
                  as="div"
                  className="sw-about-stat-item"
                  variant="card"
                  delayMs={SECTION_CASCADE_DELAYS_MS.media}
                  staggerIndex={index}
                >
                  <NosotrosStatCountUp stat={stat} />
                  <span className="sw-about-stat-label">{stat.label}</span>
                  <span className="sw-about-stat-note">{stat.note}</span>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
