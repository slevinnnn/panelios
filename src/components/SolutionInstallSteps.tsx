"use client";

import { useEffect, useId, useState } from "react";
import type { KeyboardEvent } from "react";
import { Plus } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { RevealText } from "@/components/RevealText";
import { ScrollReveal } from "@/components/ScrollReveal";
import { SECTION_CASCADE_DELAYS_MS } from "@/lib/reveal-logic";
import type { SolutionKey } from "@/lib/solutions-canvas-logic";
import type {
  SolutionInstallStep,
  SolutionStepId,
} from "@/lib/solutions-data";

export const INSTALL_STEP_AUTO_MS = 10_000;

export interface SolutionInstallStepsProps {
  readonly solutionKey: SolutionKey;
  readonly steps: readonly [
    SolutionInstallStep,
    SolutionInstallStep,
    SolutionInstallStep,
    SolutionInstallStep,
  ];
}

export function SolutionInstallSteps({
  solutionKey,
  steps,
}: SolutionInstallStepsProps) {
  const baseId = useId();
  const prefersReducedMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    setActiveIndex(0);
  }, [solutionKey]);

  useEffect(() => {
    if (prefersReducedMotion || isPaused) {
      return;
    }

    const timer = window.setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) {
        return;
      }
      setActiveIndex((current) => (current + 1) % steps.length);
    }, INSTALL_STEP_AUTO_MS);

    return () => window.clearInterval(timer);
  }, [prefersReducedMotion, isPaused, steps.length, activeIndex]);

  const handleSelectStep = (index: number) => {
    setActiveIndex(index);
  };

  const handleKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    let nextIndex: number | null = null;
    if (event.key === "ArrowDown" || event.key === "ArrowRight") {
      nextIndex = (index + 1) % steps.length;
    } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
      nextIndex = (index - 1 + steps.length) % steps.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = steps.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      setActiveIndex(nextIndex);
      const nextStepId: SolutionStepId = steps[nextIndex].id;
      document.getElementById(`${baseId}-step-${nextStepId}`)?.focus();
    }
  };

  return (
    <section
      className="solution-steps-section"
      data-solution-section="install-steps"
      aria-labelledby={`${baseId}-heading`}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setIsPaused(false);
        }
      }}
    >
      <div className="solution-section-header">
        <RevealText
          as="h2"
          id={`${baseId}-heading`}
          className="section-heading"
          text="Tu casa solar en 4 pasos"
          baseDelayMs={SECTION_CASCADE_DELAYS_MS.headingSolo}
        />
        <ScrollReveal
          as="p"
          className="section-prose solution-section-intro"
          variant="text"
          delayMs={SECTION_CASCADE_DELAYS_MS.subtitle}
        >
          Un proceso claro de principio a fin, sin enredos ni obras eternas.
        </ScrollReveal>
      </div>

      {/* Patrón Rebuild Services: crossfade suave entre fotos sin badge + filas minimalistas sin números ni íconos */}
      <ScrollReveal variant="card" delayMs={SECTION_CASCADE_DELAYS_MS.cards}>
      <div className="solution-steps-split">
        <div
          className="solution-steps-media"
          data-active-step={steps[activeIndex]?.id ?? steps[0].id}
        >
          {steps.map((step, index) => {
            const isActive = index === activeIndex;
            return (
              <motion.div
                key={`${solutionKey}-${step.id}`}
                className="solution-steps-photo-layer"
                aria-hidden={!isActive}
                initial={false}
                animate={{
                  opacity: isActive ? 1 : 0,
                  scale: prefersReducedMotion ? 1 : isActive ? 1 : 1.03,
                }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : { duration: 0.6, ease: [0.22, 1, 0.36, 1] }
                }
                style={{ zIndex: isActive ? 2 : 1 }}
              >
                <img
                  src={step.imageSrc}
                  alt={isActive ? step.imageAlt : ""}
                  className="solution-steps-photo"
                  data-active-photo={isActive ? "true" : "false"}
                  loading={index === 0 ? "eager" : "lazy"}
                />
              </motion.div>
            );
          })}
        </div>

        <div
          className="solution-steps-list"
          role="tablist"
          aria-label="Pasos para obtener tu instalación solar"
        >
          {steps.map((step, index) => {
            const isSelected = index === activeIndex;
            const buttonId = `${baseId}-step-${step.id}`;
            const panelId = `${baseId}-panel-${step.id}`;

            return (
              <div
                key={step.id}
                className={`solution-step-row${isSelected ? " is-active" : ""}`}
                data-step-id={step.id}
              >
                <h3 className="solution-step-heading">
                  <button
                    id={buttonId}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    aria-expanded={isSelected}
                    aria-controls={panelId}
                    tabIndex={isSelected ? 0 : -1}
                    className="solution-step-trigger"
                    onClick={() => handleSelectStep(index)}
                    onKeyDown={(event) => handleKeyDown(event, index)}
                  >
                    <span className="solution-step-title">{step.title}</span>
                    <span className="solution-step-plus" aria-hidden="true">
                      <Plus size={18} strokeWidth={2} />
                    </span>
                  </button>
                </h3>

                <div
                  id={panelId}
                  role="tabpanel"
                  aria-labelledby={buttonId}
                  aria-hidden={!isSelected}
                  className="solution-step-panel-shell"
                >
                  <AnimatePresence initial={false}>
                    {isSelected ? (
                      <motion.div
                        key={`step-body-${step.id}`}
                        className="solution-step-panel-motion"
                        initial={
                          prefersReducedMotion
                            ? { opacity: 1, height: "auto" }
                            : { opacity: 0, height: 0 }
                        }
                        animate={{ opacity: 1, height: "auto" }}
                        exit={
                          prefersReducedMotion
                            ? { opacity: 0, height: 0 }
                            : { opacity: 0, height: 0 }
                        }
                        transition={
                          prefersReducedMotion
                            ? { duration: 0 }
                            : { duration: 0.36, ease: [0.22, 1, 0.36, 1] }
                        }
                      >
                        <motion.p
                          className="solution-step-description"
                          initial={
                            prefersReducedMotion
                              ? { opacity: 1, y: 0 }
                              : { opacity: 0, y: 14 }
                          }
                          animate={{ opacity: 1, y: 0 }}
                          exit={
                            prefersReducedMotion
                              ? { opacity: 0, y: 0 }
                              : { opacity: 0, y: 8 }
                          }
                          transition={
                            prefersReducedMotion
                              ? { duration: 0 }
                              : { duration: 0.36, ease: [0.22, 1, 0.36, 1] }
                          }
                        >
                          {step.description}
                        </motion.p>
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </div>

                {isSelected ? (
                  <div className="solution-step-progress-track" aria-hidden="true">
                    <span
                      key={`${solutionKey}-${step.id}-${isPaused ? "paused" : "play"}`}
                      className={`solution-step-progress-fill${
                        isPaused || prefersReducedMotion ? " is-paused" : ""
                      }`}
                    />
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
      </ScrollReveal>
    </section>
  );
}
