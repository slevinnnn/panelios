"use client";

import type { CSSProperties } from "react";
import { Fragment, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { GhostFibers } from "@/components/GhostFibers";
import { POSTVENTA_REASONS } from "@/lib/postventa-data";
import "./postventa-preventive-care.css";

export interface PostventaPreventiveCareSectionProps {
  readonly headingId: string;
}

const DESKTOP_CARE_MEDIA_QUERY = "(min-width: 900px)";

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function PostventaPreventiveCareSection({
  headingId,
}: PostventaPreventiveCareSectionProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const stepRefs = useRef<(HTMLElement | null)[]>([]);
  const prefersReducedMotion = useReducedMotion();

  const [isDesktopInteractive, setIsDesktopInteractive] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return undefined;
    }

    const mq = window.matchMedia(DESKTOP_CARE_MEDIA_QUERY);
    const sync = () => setIsDesktopInteractive(mq.matches);
    sync();

    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", sync);
      return () => mq.removeEventListener("change", sync);
    }
    mq.addListener(sync);
    return () => mq.removeListener(sync);
  }, []);

  const isScrollChoreographyActive =
    isDesktopInteractive && !prefersReducedMotion;

  useEffect(() => {
    const count = POSTVENTA_REASONS.length;

    const resetSteps = () => {
      for (let i = 0; i < count; i += 1) {
        const el = stepRefs.current[i];
        if (!el) continue;
        el.style.opacity = "";
        el.style.transform = "";
      }
    };

    if (!isScrollChoreographyActive || typeof window === "undefined") {
      resetSteps();
      return undefined;
    }

    let rafId = 0;
    let isSectionVisible = true;
    let currentActive = 0;

    const evaluateSteps = () => {
      rafId = 0;
      const vh = Math.max(window.innerHeight, 600);
      const focusY = vh * 0.52;
      let closestIdx = 0;
      let closestDist = Number.POSITIVE_INFINITY;

      for (let i = 0; i < count; i += 1) {
        const el = stepRefs.current[i];
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        const centerY = rect.top + rect.height * 0.5;
        const signedOffset = centerY - focusY;
        const dist = Math.abs(signedOffset);

        if (dist < closestDist) {
          closestDist = dist;
          closestIdx = i;
        }

        // Suave atenuación editorial al entrar o salir del foco central (estilo ClearPath)
        const normalized = clamp(dist / (vh * 0.56), 0, 1);
        const eased = 1 - normalized * normalized;
        const opacity = 0.24 + eased * 0.76;
        const shiftY = clamp(signedOffset / (vh * 0.56), -1, 1) * 14;

        el.style.opacity = opacity.toFixed(3);
        el.style.transform = `translate3d(0, ${shiftY.toFixed(2)}px, 0)`;
      }

      if (closestIdx !== currentActive) {
        currentActive = closestIdx;
        setActiveIndex(closestIdx);
      }
    };

    const scheduleEvaluate = () => {
      if (!isSectionVisible || rafId !== 0) return;
      rafId = window.requestAnimationFrame(evaluateSteps);
    };

    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined" && sectionRef.current) {
      io = new IntersectionObserver(
        (entries) => {
          isSectionVisible = entries.some((entry) => entry.isIntersecting);
          if (isSectionVisible) {
            scheduleEvaluate();
          }
        },
        { rootMargin: "260px 0px 260px 0px" },
      );
      io.observe(sectionRef.current);
    }

    evaluateSteps();
    window.addEventListener("scroll", scheduleEvaluate, { passive: true });
    window.addEventListener("resize", scheduleEvaluate, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      io?.disconnect();
      window.removeEventListener("scroll", scheduleEvaluate);
      window.removeEventListener("resize", scheduleEvaluate);
      resetSteps();
    };
  }, [isScrollChoreographyActive]);

  const tickerStyle = {
    "--care-step-index": activeIndex,
  } as CSSProperties;

  return (
    <section
      ref={sectionRef}
      id="razones-mantencion"
      className="sw-pv-care-section"
      data-postventa-section="reasons"
      data-care-active-step={activeIndex + 1}
      aria-labelledby={headingId}
    >
      {/* Fondo React Bits GhostFibers (preset minimal + parámetros solicitados, lightMode) */}
      <div className="sw-pv-care-bg-track" aria-hidden="true">
        <div className="sw-pv-care-bg-sticky">
          <GhostFibers
            className="sw-pv-care-bg-canvas"
            glowColor="#85ced1"
            lineColor="#81bfc2"
            secondaryColor="#a7f0f3"
            layers={1}
            twist={1.5}
            threads={54}
            particles={0.15}
            sparkle={0.35}
            foldGlow={1.5}
            glow={0.6}
            depthOfField={0.6}
            flow={0.05}
            volume={0.3}
            lightMode={true}
            vignette={0.3}
          />
        </div>
      </div>

      <div className="sw-pv-care-inner">
        <div className="sw-pv-care-header">
          <h2 id={headingId} className="sw-pv-care-title">
            Cuidado{" "}
            <span className="sw-pv-care-title-accent">Preventivo</span>
          </h2>

          <div className="sw-pv-care-lead-row">
            <p className="sw-pv-care-lead">
              Tu planta solar está construida para acompañarte por décadas; el
              cuidado preventivo conserva su rendimiento y respaldo intactos.
            </p>
          </div>
        </div>

        <div className="sw-pv-care-steps-layout">
          <div className="sw-pv-care-steps-col">
            <div className="sw-pv-care-top-spacer" aria-hidden="true" />

            {POSTVENTA_REASONS.map((reason, index) => (
              <Fragment key={reason.id}>
                {index > 0 ? (
                  <div className="sw-pv-care-step-gap" aria-hidden="true" />
                ) : null}

                <article
                  ref={(el) => {
                    stepRefs.current[index] = el;
                  }}
                  className="sw-pv-care-step"
                  data-care-step={index + 1}
                >
                  <span
                    className="sw-pv-care-step-inline-num tabular-num"
                    aria-hidden="true"
                  >
                    0{index + 1}
                  </span>
                  <h3 className="sw-pv-care-step-title">{reason.title}</h3>
                  <p className="sw-pv-care-step-desc">{reason.description}</p>
                </article>
              </Fragment>
            ))}

            <div className="sw-pv-care-bottom-spacer" aria-hidden="true" />
          </div>

          <div className="sw-pv-care-spacer-col" aria-hidden="true" />

          <div className="sw-pv-care-counter-col" aria-hidden="true">
            <div className="sw-pv-care-counter-sticky">
              <div
                className="sw-pv-care-ticker tabular-num"
                style={tickerStyle}
                data-testid="care-step-ticker"
              >
                <span className="sw-pv-care-ticker-static">0</span>
                <span className="sw-pv-care-ticker-window">
                  <span className="sw-pv-care-ticker-strip">
                    {POSTVENTA_REASONS.map((reason, index) => (
                      <span
                        key={reason.id}
                        className="sw-pv-care-ticker-digit"
                      >
                        {index + 1}
                      </span>
                    ))}
                  </span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
