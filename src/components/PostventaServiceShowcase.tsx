"use client";

import { useId, useState } from "react";
import { Plus } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { PostventaSplitServiceItem } from "@/lib/postventa-data";

export interface PostventaServiceShowcaseProps {
  readonly items: readonly PostventaSplitServiceItem[];
  readonly ariaLabel: string;
  readonly testId?: string;
}

export function PostventaServiceShowcase({
  items,
  ariaLabel,
  testId,
}: PostventaServiceShowcaseProps) {
  const baseId = useId();
  const prefersReducedMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);

  if (items.length === 0) return null;
  const activeItem = items[activeIndex] ?? items[0];

  return (
    <div className="sw-pv-split-interactive" data-testid={testId}>
      <div
        className="sw-pv-split-media"
        data-active-service={activeItem.id}
      >
        {items.map((service, index) => {
          const isActive = index === activeIndex;
          return (
            <motion.div
              key={service.id}
              className="sw-pv-split-photo-layer"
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
                src={service.imageSrc}
                alt={isActive ? service.imageAlt : ""}
                className="sw-pv-split-photo"
                loading={index === 0 ? "eager" : "lazy"}
              />
            </motion.div>
          );
        })}
      </div>

      <div
        className="sw-pv-split-list"
        role="tablist"
        aria-label={ariaLabel}
      >
        {items.map((service, index) => {
          const isSelected = index === activeIndex;
          const buttonId = `${baseId}-btn-${service.id}`;
          const panelId = `${baseId}-panel-${service.id}`;

          return (
            <div
              key={service.id}
              className={`sw-pv-split-item${isSelected ? " is-active" : ""}`}
            >
              <h3 className="sw-pv-split-heading">
                <button
                  id={buttonId}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-expanded={isSelected}
                  aria-controls={panelId}
                  className="sw-pv-split-trigger"
                  onClick={() => setActiveIndex(index)}
                >
                  <span>{service.title}</span>
                  <span className="sw-pv-split-plus" aria-hidden="true">
                    <Plus size={16} strokeWidth={2} />
                  </span>
                </button>
              </h3>

              <div
                id={panelId}
                role="tabpanel"
                aria-labelledby={buttonId}
                aria-hidden={!isSelected}
              >
                <AnimatePresence initial={false}>
                  {isSelected ? (
                    <motion.div
                      key={`desc-${service.id}`}
                      style={{ overflow: "hidden" }}
                      initial={
                        prefersReducedMotion
                          ? { opacity: 1, height: "auto" }
                          : { opacity: 0, height: 0, y: 12 }
                      }
                      animate={{ opacity: 1, height: "auto", y: 0 }}
                      exit={{ opacity: 0, height: 0, y: 8 }}
                      transition={
                        prefersReducedMotion
                          ? { duration: 0 }
                          : {
                              height: {
                                duration: 0.36,
                                ease: [0.22, 1, 0.36, 1],
                              },
                              opacity: {
                                duration: 0.28,
                                ease: [0.22, 1, 0.36, 1],
                              },
                              y: {
                                duration: 0.34,
                                ease: [0.22, 1, 0.36, 1],
                              },
                            }
                      }
                    >
                      <p className="sw-pv-split-desc">{service.description}</p>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
