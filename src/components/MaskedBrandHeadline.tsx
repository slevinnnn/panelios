"use client";

import { useRef } from "react";
import { motion, useInView, useReducedMotion } from "motion/react";

export interface MaskedBrandHeadlineProps {
  readonly id: string;
  readonly headingAccent: string;
  readonly headingPrimary: string;
  readonly headingPrimaryAlignPrefix?: string;
}

/** Curva editorial ease-out (Emil Kowalski / GPU transform-only). */
const MASKED_EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];
const MASKED_DURATION_S = 0.72;
const MASKED_LINE_STAGGER_S = 0.12;
const REDUCED_DURATION_S = 0.35;

/**
 * Titular editorial escalonado con transición Masked Headline (línea por línea).
 * Cada línea vive dentro de una máscara `overflow: hidden` con sangrado vertical
 * compensado para no recortar ascendentes/descendentes y anima únicamente
 * `transform: translate3d(0, 118%, 0) -> translate3d(0, 0%, 0)` en GPU.
 * Un único `useInView` sobre el `<h2>` garantiza que ambas líneas disparen
 * siempre juntas en cascada (0ms -> 120ms), una sola vez.
 */
export function MaskedBrandHeadline({
  id,
  headingAccent,
  headingPrimary,
  headingPrimaryAlignPrefix,
}: MaskedBrandHeadlineProps) {
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const isInView = useInView(headingRef, { once: true, amount: 0.3 });
  const prefersReducedMotion = useReducedMotion();

  const hiddenState = prefersReducedMotion
    ? { opacity: 0, transform: "translate3d(0, 0%, 0)" }
    : { opacity: 1, transform: "translate3d(0, 118%, 0)" };

  const visibleState = { opacity: 1, transform: "translate3d(0, 0%, 0)" };

  const duration = prefersReducedMotion
    ? REDUCED_DURATION_S
    : MASKED_DURATION_S;

  return (
    <h2
      ref={headingRef}
      id={id}
      className="solution-brand-story-display"
      data-masked-headline="line-reveal"
    >
      <span className="solution-brand-story-mask-line">
        <motion.span
          className="solution-brand-story-accent"
          data-masked-line="accent"
          initial={hiddenState}
          animate={isInView ? visibleState : hiddenState}
          transition={{
            duration,
            delay: 0,
            ease: MASKED_EASE_OUT,
          }}
        >
          {headingAccent}
        </motion.span>
      </span>

      <span className="solution-brand-story-mask-line">
        <motion.span
          className="solution-brand-story-primary"
          data-masked-line="primary"
          initial={hiddenState}
          animate={isInView ? visibleState : hiddenState}
          transition={{
            duration,
            delay: prefersReducedMotion ? 0.06 : MASKED_LINE_STAGGER_S,
            ease: MASKED_EASE_OUT,
          }}
        >
          {headingPrimaryAlignPrefix ? (
            <span
              className="solution-brand-story-align-spacer"
              aria-hidden="true"
            >
              {headingPrimaryAlignPrefix}
            </span>
          ) : null}
          <span>{headingPrimary}</span>
        </motion.span>
      </span>
    </h2>
  );
}
