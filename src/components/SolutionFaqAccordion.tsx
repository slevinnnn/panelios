"use client";

import { useEffect, useId, useState } from "react";
import { Plus } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { RevealText } from "@/components/RevealText";
import { ScrollReveal } from "@/components/ScrollReveal";
import { SECTION_CASCADE_DELAYS_MS } from "@/lib/reveal-logic";
import type { SolutionKey } from "@/lib/solutions-canvas-logic";
import type { SolutionFaqItem } from "@/lib/solutions-data";

export interface SolutionFaqAccordionProps {
  readonly solutionKey: SolutionKey;
  readonly shortTitle: string;
  readonly items: readonly [
    SolutionFaqItem,
    SolutionFaqItem,
    SolutionFaqItem,
    SolutionFaqItem,
    SolutionFaqItem,
  ];
}

export function SolutionFaqAccordion({
  solutionKey,
  shortTitle,
  items,
}: SolutionFaqAccordionProps) {
  const baseId = useId();
  const prefersReducedMotion = useReducedMotion();
  const [openId, setOpenId] = useState<string | null>(items[0].id);

  useEffect(() => {
    setOpenId(items[0].id);
  }, [solutionKey, items]);

  const handleToggle = (itemId: string) => {
    setOpenId((current) => (current === itemId ? null : itemId));
  };

  return (
    <section
      className="solution-faq-section"
      data-solution-section="faq"
      aria-labelledby={`${baseId}-heading`}
    >
      <div className="solution-faq-layout">
        <div className="solution-faq-sidebar">
          <RevealText
            as="h2"
            id={`${baseId}-heading`}
            className="section-heading"
            text={`Preguntas frecuentes sobre ${shortTitle}`}
            baseDelayMs={SECTION_CASCADE_DELAYS_MS.headingSolo}
          />
          <ScrollReveal
            as="p"
            className="section-prose solution-faq-intro"
            variant="text"
            delayMs={SECTION_CASCADE_DELAYS_MS.subtitle}
          >
            Respuestas directas sobre instalación, normativa y desempeño en Chile.
          </ScrollReveal>
        </div>

        <ScrollReveal
          className="solution-faq-list"
          variant="card"
          delayMs={SECTION_CASCADE_DELAYS_MS.cards}
        >
          {items.map((item) => {
            const isOpen = openId === item.id;
            const buttonId = `${baseId}-btn-${item.id}`;
            const panelId = `${baseId}-panel-${item.id}`;

            return (
              <div
                key={item.id}
                className={`solution-faq-item${isOpen ? " is-open" : ""}`}
              >
                <h3 className="solution-faq-heading">
                  <button
                    id={buttonId}
                    type="button"
                    className="solution-faq-trigger"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => handleToggle(item.id)}
                  >
                    <span>{item.question}</span>
                    <span className="solution-faq-plus" aria-hidden="true">
                      <Plus size={18} strokeWidth={2} />
                    </span>
                  </button>
                </h3>

                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={buttonId}
                  aria-hidden={!isOpen}
                  className="solution-faq-panel-shell"
                >
                  <AnimatePresence initial={false}>
                    {isOpen ? (
                      <motion.div
                        key={`faq-body-${item.id}`}
                        className="solution-faq-panel-motion"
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
                            : { duration: 0.34, ease: [0.22, 1, 0.36, 1] }
                        }
                      >
                        <motion.p
                          className="solution-faq-answer"
                          initial={
                            prefersReducedMotion
                              ? { opacity: 1, y: 0 }
                              : { opacity: 0, y: -12 }
                          }
                          animate={{ opacity: 1, y: 0 }}
                          exit={
                            prefersReducedMotion
                              ? { opacity: 0, y: 0 }
                              : { opacity: 0, y: -6 }
                          }
                          transition={
                            prefersReducedMotion
                              ? { duration: 0 }
                              : { duration: 0.32, ease: [0.22, 1, 0.36, 1] }
                          }
                        >
                          {item.answer}
                        </motion.p>
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </div>
              </div>
            );
          })}
        </ScrollReveal>
      </div>
    </section>
  );
}
