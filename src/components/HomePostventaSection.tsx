"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { RevealText } from "@/components/RevealText";
import { ScrollReveal } from "@/components/ScrollReveal";
import { SECTION_CASCADE_DELAYS_MS } from "@/lib/reveal-logic";
import {
  HOME_POSTVENTA,
  type HomePostventaPillarId,
} from "@/lib/home-data";
import {
  PHOTO_ACCORDION_AUTO_MS,
  resolveNextAccordionIndex,
  shouldAutoAdvanceAccordion,
} from "@/lib/photo-accordion-logic";
import "./home-postventa-section.css";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

export function HomePostventaSection() {
  const baseId = useId();
  const sectionRef = useRef<HTMLElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [isInViewport, setIsInViewport] = useState(true);
  const [documentHidden, setDocumentHidden] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [failedImages, setFailedImages] = useState<
    Partial<Record<HomePostventaPillarId, boolean>>
  >({});

  const pillars = HOME_POSTVENTA.items;
  const isPaused = isHovered || isFocused;
  const autoAdvanceActive = shouldAutoAdvanceAccordion({
    isPaused,
    prefersReducedMotion,
    documentHidden,
    isInViewport,
  });

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return;
    }

    const mediaQuery = window.matchMedia(REDUCED_MOTION_QUERY);
    const updatePreference = () => {
      setPrefersReducedMotion(mediaQuery.matches);
    };

    updatePreference();

    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", updatePreference);
      return () => mediaQuery.removeEventListener("change", updatePreference);
    }

    if (typeof mediaQuery.addListener === "function") {
      mediaQuery.addListener(updatePreference);
      return () => mediaQuery.removeListener(updatePreference);
    }
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") {
      return;
    }

    const handleVisibilityChange = () => {
      setDocumentHidden(document.hidden);
    };

    handleVisibilityChange();
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  useEffect(() => {
    const node = sectionRef.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const latest = entries[entries.length - 1];
        if (latest) {
          setIsInViewport(latest.isIntersecting);
        }
      },
      { threshold: 0.15 },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!autoAdvanceActive) {
      return;
    }

    const timer = window.setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) {
        return;
      }
      setActiveIndex((current) => (current + 1) % pillars.length);
    }, PHOTO_ACCORDION_AUTO_MS);

    return () => window.clearInterval(timer);
  }, [autoAdvanceActive, pillars.length, activeIndex]);

  const handleSelectPillar = (index: number) => {
    setActiveIndex(index);
  };

  const handleKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    const nextIndex = resolveNextAccordionIndex(
      index,
      event.key,
      pillars.length,
    );

    if (nextIndex !== null) {
      event.preventDefault();
      setActiveIndex(nextIndex);
      const nextPillarId = pillars[nextIndex].id;
      document.getElementById(`${baseId}-pillar-${nextPillarId}`)?.focus();
    }
  };

  const activePillar = pillars[activeIndex] ?? pillars[0];

  return (
    <section
      ref={sectionRef}
      id="postventa"
      className="home-section home-postventa-section"
      data-home-section="postventa"
      aria-labelledby="home-postventa-heading"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={() => setIsFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setIsFocused(false);
        }
      }}
    >
      <div className="home-container">
        <div className="home-section-header home-postventa-header">
          <RevealText
            as="h2"
            id="home-postventa-heading"
            className="home-heading"
            text={HOME_POSTVENTA.heading}
            baseDelayMs={SECTION_CASCADE_DELAYS_MS.headingSolo}
          />
        </div>

        <ScrollReveal
          variant="card"
          delayMs={SECTION_CASCADE_DELAYS_MS.cards}
        >
        <div className="home-postventa-split">
          <div
            className="home-postventa-media"
            data-active-pillar={activePillar.id}
          >
            {pillars.map((pillar, index) => {
              const isActive = index === activeIndex;
              const isImageFailed = Boolean(failedImages[pillar.id]);

              return (
                <motion.div
                  key={pillar.id}
                  className="home-postventa-photo-layer"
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
                  {isImageFailed ? (
                    <div
                      className="home-postventa-photo-fallback"
                      data-image-fallback="true"
                      role={isActive ? "img" : undefined}
                      aria-label={isActive ? pillar.imageAlt : undefined}
                    />
                  ) : (
                    <img
                      src={pillar.imageSrc}
                      alt={isActive ? pillar.imageAlt : ""}
                      className="home-postventa-photo"
                      data-active-photo={isActive ? "true" : "false"}
                      loading={index === 0 ? "eager" : "lazy"}
                      decoding="async"
                      onError={() =>
                        setFailedImages((prev) =>
                          prev[pillar.id]
                            ? prev
                            : { ...prev, [pillar.id]: true },
                        )
                      }
                    />
                  )}
                </motion.div>
              );
            })}
          </div>

          <div className="home-postventa-right-col">
            <div
              className="home-postventa-list"
              role="tablist"
              aria-label="Pilares del servicio de postventa de Panelios"
            >
              {pillars.map((pillar, index) => {
                const isSelected = index === activeIndex;
                const buttonId = `${baseId}-pillar-${pillar.id}`;
                const panelId = `${baseId}-panel-${pillar.id}`;

                return (
                  <div
                    key={pillar.id}
                    className={`home-postventa-row${isSelected ? " is-active" : ""}`}
                    data-pillar-id={pillar.id}
                  >
                    <h3 className="home-postventa-row-heading">
                      <button
                        id={buttonId}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        aria-expanded={isSelected}
                        aria-controls={panelId}
                        tabIndex={isSelected ? 0 : -1}
                        className="home-postventa-trigger"
                        onClick={() => handleSelectPillar(index)}
                        onKeyDown={(event) => handleKeyDown(event, index)}
                      >
                        <span className="home-postventa-title">
                          {pillar.title}
                        </span>
                        <span className="home-postventa-plus" aria-hidden="true">
                          <Plus size={18} strokeWidth={2} />
                        </span>
                      </button>
                    </h3>

                    <div
                      id={panelId}
                      role="tabpanel"
                      aria-labelledby={buttonId}
                      aria-hidden={!isSelected}
                      className="home-postventa-panel-shell"
                    >
                      <AnimatePresence initial={false}>
                        {isSelected ? (
                          <motion.div
                            key={`postventa-body-${pillar.id}`}
                            className="home-postventa-panel-motion"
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
                                : { duration: 0.36, ease: [0.22, 1, 0.36, 1] }
                            }
                          >
                            <motion.p
                              className="home-postventa-description"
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
                              {pillar.description}
                            </motion.p>
                          </motion.div>
                        ) : null}
                      </AnimatePresence>
                    </div>

                    {isSelected ? (
                      <div
                        className="home-postventa-progress-track"
                        aria-hidden="true"
                      >
                        <span
                          key={`${pillar.id}-${autoAdvanceActive ? "play" : "paused"}`}
                          className={`home-postventa-progress-fill${
                            autoAdvanceActive ? "" : " is-paused"
                          }`}
                        />
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>

            <div className="home-postventa-cta-wrap">
              <Link
                href={HOME_POSTVENTA.cta.href}
                className="home-postventa-cta"
              >
                <span>{HOME_POSTVENTA.cta.label}</span>
                <span className="home-postventa-cta-arrow" aria-hidden="true">
                  ↗
                </span>
              </Link>
            </div>
          </div>
        </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
