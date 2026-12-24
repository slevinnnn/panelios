"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { usePanelWatts } from "@/components/PanelWattsContext";
import { RevealText } from "@/components/RevealText";
import { ScrollReveal } from "@/components/ScrollReveal";
import { formatPanelWattsPlus } from "@/lib/cotizador-logic";
import { SECTION_CASCADE_DELAYS_MS } from "@/lib/reveal-logic";
import type {
  SolutionIncludeItem,
  SolutionIncludesSpec,
} from "@/lib/solutions-data";

export interface SolutionIncludesBentoProps {
  readonly includes: SolutionIncludesSpec;
}

function formatCountValue(item: SolutionIncludeItem, value: number): string {
  if (item.countDecimals && item.countDecimals > 0) {
    const fixed = value.toFixed(item.countDecimals).replace(".", ",");
    return `${item.countPrefix ?? ""}${fixed}${item.countSuffix ?? ""}`;
  }
  const rounded = Math.round(value);
  const formattedNumber = item.formatThousands
    ? rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")
    : String(rounded);
  return `${item.countPrefix ?? ""}${formattedNumber}${item.countSuffix ?? ""}`;
}

function BentoCountUp({ item }: { readonly item: SolutionIncludeItem }) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const [hasEntered, setHasEntered] = useState(false);
  const [displayText, setDisplayText] = useState(item.figureDisplay);

  useEffect(() => {
    setDisplayText(item.figureDisplay);
  }, [item.figureDisplay]);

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
      setDisplayText(item.figureDisplay);
      return;
    }

    let rafId = 0;
    const durationMs = 1150;
    const startTime = performance.now();

    setDisplayText(formatCountValue(item, 0));

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = item.countTo * eased;
      setDisplayText(
        progress >= 1
          ? item.figureDisplay
          : formatCountValue(item, current),
      );
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [hasEntered, prefersReducedMotion, item]);

  return (
    <span ref={ref} className="solution-include-figure tabular-num">
      {displayText}
    </span>
  );
}

function resolveArchunTone(index: number): "dark" | "light" | "accent" {
  if (index === 0) return "dark";
  if (index === 4) return "accent";
  return "light";
}

export function SolutionIncludesBento({ includes }: SolutionIncludesBentoProps) {
  const panelWatts = usePanelWatts();
  const resolvedItems = includes.items.map((item) =>
    item.iconId === "panels"
      ? {
          ...item,
          countTo: panelWatts,
          figureDisplay: formatPanelWattsPlus(panelWatts),
        }
      : item,
  );

  return (
    <section
      className="solution-includes-section"
      data-solution-section="includes"
      aria-labelledby="solution-includes-heading"
    >
      {/* Cabecera dividida estilo Archun Why Choose Us */}
      <div className="solution-includes-header">
        <RevealText
          as="h2"
          id="solution-includes-heading"
          className="section-heading"
          text={includes.heading}
          baseDelayMs={SECTION_CASCADE_DELAYS_MS.headingSolo}
        />
        <ScrollReveal
          as="p"
          className="section-prose solution-includes-intro"
          variant="text"
          delayMs={SECTION_CASCADE_DELAYS_MS.subtitle}
        >
          {includes.intro}
        </ScrollReveal>
      </div>

      {/* Layout Archun: 5 bloques Bento (2 arriba + 3 abajo) a la izquierda + gran imagen vertical a la derecha */}
      <div className="solution-includes-split">
        <ScrollReveal
          variant="card"
          delayMs={SECTION_CASCADE_DELAYS_MS.cards}
          staggerIndex={0}
        >
          <ul className="solution-includes-grid" aria-label={includes.heading}>
            {resolvedItems.map((item, index) => (
              <li
                key={item.id}
                className="solution-include-card"
                data-bento-slot={index + 1}
                data-include-kind={item.iconId}
                data-archun-tone={resolveArchunTone(index)}
              >
                <div className="solution-include-top">
                  <BentoCountUp item={item} />
                </div>

                <div className="solution-include-divider" aria-hidden="true" />

                <h3 className="solution-include-title">{item.title}</h3>
              </li>
            ))}
          </ul>
        </ScrollReveal>

        <ScrollReveal
          className="solution-includes-media"
          variant="card"
          delayMs={SECTION_CASCADE_DELAYS_MS.cards}
          staggerIndex={1}
        >
          <img
            src={includes.imageSrc}
            alt={includes.imageAlt}
            className="solution-includes-photo"
            loading="lazy"
          />
        </ScrollReveal>
      </div>
    </section>
  );
}
