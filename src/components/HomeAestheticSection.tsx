"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { HOME_AESTHETIC } from "@/lib/home-data";
import {
  clamp01,
  computeAestheticParallaxFrame,
  computeAestheticSplitFrame,
} from "@/lib/aesthetic-split-logic";
import "./home-aesthetic-section.css";

const DESKTOP_SPLIT_MEDIA_QUERY = "(min-width: 1024px)";
const MIN_STAGE_HEIGHT_PX = 660;

export function HomeAestheticSection() {
  const runwayRef = useRef<HTMLDivElement | null>(null);
  const leftDoorRef = useRef<HTMLDivElement | null>(null);
  const rightDoorRef = useRef<HTMLDivElement | null>(null);
  const leftShadeRef = useRef<HTMLDivElement | null>(null);
  const rightShadeRef = useRef<HTMLDivElement | null>(null);
  const nextLayerRef = useRef<HTMLDivElement | null>(null);
  const lineRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const leadRef = useRef<HTMLParagraphElement | null>(null);
  const copyRef = useRef<HTMLParagraphElement | null>(null);
  const ctaWrapRef = useRef<HTMLDivElement | null>(null);
  const primaryPhotoWrapRef = useRef<HTMLDivElement | null>(null);
  const primaryPhotoInnerRef = useRef<HTMLDivElement | null>(null);
  const secondaryPhotoWrapRef = useRef<HTMLDivElement | null>(null);
  const secondaryPhotoInnerRef = useRef<HTMLDivElement | null>(null);

  const prefersReducedMotion = useReducedMotion();
  const [isDesktopViewport, setIsDesktopViewport] = useState(false);
  const [isCoverRevealed, setIsCoverRevealed] = useState(false);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return undefined;
    }

    const mediaQuery = window.matchMedia(DESKTOP_SPLIT_MEDIA_QUERY);
    const syncViewport = () => setIsDesktopViewport(mediaQuery.matches);
    syncViewport();

    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", syncViewport);
      return () => mediaQuery.removeEventListener("change", syncViewport);
    }

    mediaQuery.addListener(syncViewport);
    return () => mediaQuery.removeListener(syncViewport);
  }, []);

  const isDesktopSplit = isDesktopViewport && !prefersReducedMotion;

  // Disparo automático del revelado palabra por palabra (estilo RevealText Panelios) al entrar en pantalla
  useEffect(() => {
    if (!isDesktopSplit || typeof window === "undefined") {
      setIsCoverRevealed(true);
      return undefined;
    }

    const node = runwayRef.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setIsCoverRevealed(true);
      return undefined;
    }

    const rect = node.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.85) {
      setIsCoverRevealed(true);
      return undefined;
    }

    const coverIo = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsCoverRevealed(true);
          coverIo.disconnect();
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -12% 0px" },
    );
    coverIo.observe(node);

    return () => coverIo.disconnect();
  }, [isDesktopSplit]);

  // Bucle 60 FPS en GPU (0 re-renders y 0 reflows durante scroll)
  useEffect(() => {
    const resetStyles = () => {
      if (nextLayerRef.current) nextLayerRef.current.style.transform = "";
      lineRefs.current.forEach((el) => {
        if (el) el.style.transform = "";
      });
      if (leadRef.current) {
        leadRef.current.style.opacity = "";
        leadRef.current.style.transform = "";
      }
      if (copyRef.current) {
        copyRef.current.style.opacity = "";
        copyRef.current.style.transform = "";
      }
      if (ctaWrapRef.current) {
        ctaWrapRef.current.style.opacity = "";
        ctaWrapRef.current.style.transform = "";
      }
      if (primaryPhotoWrapRef.current) {
        primaryPhotoWrapRef.current.style.transform = "";
      }
      if (primaryPhotoInnerRef.current) {
        primaryPhotoInnerRef.current.style.transform = "";
      }
      if (secondaryPhotoWrapRef.current) {
        secondaryPhotoWrapRef.current.style.transform = "";
      }
      if (secondaryPhotoInnerRef.current) {
        secondaryPhotoInnerRef.current.style.transform = "";
      }
    };

    if (!isDesktopSplit || typeof window === "undefined") {
      resetStyles();
      return undefined;
    }

    let isVisible = true;
    let dirty = true;
    let rafId = 0;

    const renderFrame = () => {
      const runway = runwayRef.current;
      if (!runway) return;

      const rect = runway.getBoundingClientRect();
      const stageH = Math.max(window.innerHeight, MIN_STAGE_HEIGHT_PX);
      const travel = runway.offsetHeight - stageH;
      const splitP = travel > 1 ? clamp01(-rect.top / travel) : 1;

      const split = computeAestheticSplitFrame(splitP);

      // 1. Puertas 3D izquierda y derecha (Split Reveal sin jitter en bordes)
      if (leftDoorRef.current) {
        leftDoorRef.current.style.transform = `translate3d(${split.leftTranslatePct.toFixed(3)}%, 0, 0) rotateY(${split.leftRotateDeg.toFixed(3)}deg)`;
        leftDoorRef.current.style.visibility = split.doorsVisible
          ? "visible"
          : "hidden";
      }
      if (rightDoorRef.current) {
        rightDoorRef.current.style.transform = `translate3d(${split.rightTranslatePct.toFixed(3)}%, 0, 0) rotateY(${split.rightRotateDeg.toFixed(3)}deg)`;
        rightDoorRef.current.style.visibility = split.doorsVisible
          ? "visible"
          : "hidden";
      }
      if (leftShadeRef.current) {
        leftShadeRef.current.style.opacity = split.shadeOpacity.toFixed(3);
      }
      if (rightShadeRef.current) {
        rightShadeRef.current.style.opacity = split.shadeOpacity.toFixed(3);
      }

      // 2. Sección revelada avanzando suavemente (scale 0.92 -> 1.0)
      if (nextLayerRef.current) {
        nextLayerRef.current.style.transform = `scale(${split.nextScale.toFixed(4)})`;
      }

      // 3. Líneas enmascaradas del titular H2
      split.headlineLinesT.forEach((lineT, index) => {
        const lineEl = lineRefs.current[index];
        if (!lineEl) return;
        const yPct = (1 - lineT) * 125;
        lineEl.style.transform =
          yPct < 0.05
            ? "translate3d(0, 0%, 0)"
            : `translate3d(0, ${yPct.toFixed(2)}%, 0)`;
      });

      // 4. Etiqueta sutil, párrafo y botón CTA pill
      const bodyY = (1 - split.bodyRevealT) * 18;
      const bodyOp = split.bodyRevealT.toFixed(3);
      const bodyTransform = `translate3d(0, ${bodyY.toFixed(2)}px, 0)`;

      if (leadRef.current) {
        leadRef.current.style.opacity = bodyOp;
        leadRef.current.style.transform = bodyTransform;
      }
      if (copyRef.current) {
        copyRef.current.style.opacity = bodyOp;
        copyRef.current.style.transform = bodyTransform;
      }
      if (ctaWrapRef.current) {
        ctaWrapRef.current.style.opacity = bodyOp;
        ctaWrapRef.current.style.transform = bodyTransform;
      }

      // 5. Parallax doble estilo ClearPath en las 2 fotografías superpuestas
      const parallaxP = clamp01(
        (stageH * 0.35 - rect.top) / Math.max(runway.offsetHeight + stageH * 0.35, 1),
      );
      const parallax = computeAestheticParallaxFrame(parallaxP);

      if (primaryPhotoWrapRef.current) {
        primaryPhotoWrapRef.current.style.transform = `translate3d(0, ${parallax.primaryOuterY.toFixed(2)}px, 0)`;
      }
      if (primaryPhotoInnerRef.current) {
        primaryPhotoInnerRef.current.style.transform = `translate3d(0, ${parallax.primaryInnerY.toFixed(2)}px, 0)`;
      }
      if (secondaryPhotoWrapRef.current) {
        secondaryPhotoWrapRef.current.style.transform = `translate3d(0, ${parallax.secondaryOuterY.toFixed(2)}px, 0)`;
      }
      if (secondaryPhotoInnerRef.current) {
        secondaryPhotoInnerRef.current.style.transform = `translate3d(0, ${parallax.secondaryInnerY.toFixed(2)}px, 0)`;
      }
    };

    const tick = () => {
      if (isVisible && dirty) {
        renderFrame();
        dirty = false;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    const handleScrollOrResize = () => {
      if (isVisible) {
        renderFrame();
        dirty = false;
      } else {
        dirty = true;
      }
    };

    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined" && runwayRef.current) {
      io = new IntersectionObserver(
        (entries) => {
          isVisible = entries.some((entry) => entry.isIntersecting);
          if (isVisible) {
            renderFrame();
            dirty = false;
          }
        },
        { rootMargin: "240px 0px 240px 0px" },
      );
      io.observe(runwayRef.current);
    }

    renderFrame();
    dirty = false;
    window.addEventListener("scroll", handleScrollOrResize, { passive: true });
    window.addEventListener("resize", handleScrollOrResize, { passive: true });
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      io?.disconnect();
      window.removeEventListener("scroll", handleScrollOrResize);
      window.removeEventListener("resize", handleScrollOrResize);
      resetStyles();
    };
  }, [isDesktopSplit]);

  return (
    <section
      id="beneficios"
      data-home-section="benefits"
      data-aesthetic-split={isDesktopSplit ? "true" : "false"}
      className={`home-section home-section--tinted home-aesthetic-section${isDesktopSplit ? " is-split-active" : ""}`}
      aria-labelledby="home-benefits-heading"
    >
      <div
        ref={runwayRef}
        className={`sw-aesthetic-runway${isDesktopSplit ? " is-active" : ""}`}
      >
        <div
          className={`sw-aesthetic-stage${isDesktopSplit ? " is-active" : ""}`}
        >
          {/* Capa revelada: estilo «Real people. Real change.» adaptado a Panelios */}
          <div ref={nextLayerRef} className="sw-aesthetic-next">
            <div className="home-container sw-aesthetic-container">
              <div className="sw-aesthetic-row-lead">
                <p ref={leadRef} className="sw-aesthetic-lead">
                  {HOME_AESTHETIC.leadLabel}
                </p>
              </div>

              <div className="sw-aesthetic-grid">
                {/* Columna izquierda: titular en 2 líneas + párrafo + pill CTA */}
                <div className="sw-aesthetic-col-copy">
                  <div className="sw-aesthetic-copy-stack">
                    <h2
                      id="home-benefits-heading"
                      className="sw-aesthetic-heading"
                      data-reveal-level="h2"
                      aria-label={HOME_AESTHETIC.heading}
                    >
                      {HOME_AESTHETIC.headingLines.map((line, index) => (
                        <span key={line} className="sw-split-mask">
                          <span
                            ref={(el) => {
                              lineRefs.current[index] = el;
                            }}
                            className="sw-split-line"
                            data-reveal-word-index={index === 0 ? "0" : undefined}
                            style={
                              index === 0
                                ? ({
                                    "--sw-reveal-delay": "0ms",
                                  } as React.CSSProperties)
                                : undefined
                            }
                          >
                            {line}
                          </span>
                        </span>
                      ))}
                    </h2>

                    <p ref={copyRef} className="sw-aesthetic-copy">
                      {HOME_AESTHETIC.description}
                    </p>
                  </div>

                  <div ref={ctaWrapRef} className="sw-aesthetic-cta-wrap">
                    <Link
                      href={HOME_AESTHETIC.cta.href}
                      className="sw-aesthetic-cta"
                    >
                      <span className="sw-aesthetic-cta-dot" aria-hidden="true" />
                      <span>{HOME_AESTHETIC.cta.label}</span>
                      <ArrowRight
                        size={17}
                        strokeWidth={2}
                        className="sw-aesthetic-cta-arrow"
                        aria-hidden="true"
                        focusable="false"
                      />
                    </Link>
                  </div>
                </div>

                {/* Espaciador arquitectónico central (1/12 en desktop) */}
                <div className="sw-aesthetic-spacer" aria-hidden="true" />

                {/* Columna derecha: 2 fotografías superpuestas con bordes redondeados y parallax doble */}
                <div className="sw-aesthetic-col-photos">
                  <div
                    ref={primaryPhotoWrapRef}
                    className="sw-aesthetic-photo-primary"
                  >
                    <div
                      ref={primaryPhotoInnerRef}
                      className="sw-aesthetic-photo-inner sw-aesthetic-photo-inner--primary"
                    >
                      <img
                        src={HOME_AESTHETIC.primaryImage.src}
                        alt={HOME_AESTHETIC.primaryImage.alt}
                        className="sw-aesthetic-img"
                        loading="lazy"
                      />
                      <span className="sw-aesthetic-grain" aria-hidden="true" />
                    </div>
                  </div>

                  <div
                    ref={secondaryPhotoWrapRef}
                    className="sw-aesthetic-photo-secondary"
                  >
                    <div
                      ref={secondaryPhotoInnerRef}
                      className="sw-aesthetic-photo-inner sw-aesthetic-photo-inner--secondary"
                    >
                      <img
                        src={HOME_AESTHETIC.secondaryImage.src}
                        alt={HOME_AESTHETIC.secondaryImage.alt}
                        className="sw-aesthetic-img"
                        loading="lazy"
                      />
                      <span className="sw-aesthetic-grain" aria-hidden="true" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Puertas 3D Split Reveal (solo en desktop con movimiento activo) */}
          {isDesktopSplit && (
            <>
              <div
                ref={leftDoorRef}
                className="sw-split-door sw-split-door--left"
                data-split-door="left"
              >
                <img
                  src={HOME_AESTHETIC.splitImage.src}
                  alt={HOME_AESTHETIC.splitImage.alt}
                  className="sw-split-cover-img"
                />
                <span className="sw-split-sky-scrim" aria-hidden="true" />
                <p
                  className={`sw-split-cover-title${isCoverRevealed ? " is-revealed" : ""}`}
                  aria-label={HOME_AESTHETIC.splitHeadline}
                >
                  <span className="sw-split-cover-line-top">
                    <span
                      className="sw-split-cover-word"
                      style={{ "--sw-cover-delay": "0ms" } as React.CSSProperties}
                    >
                      Estética
                    </span>{" "}
                    <span
                      className="sw-split-cover-word"
                      style={{ "--sw-cover-delay": "90ms" } as React.CSSProperties}
                    >
                      que
                    </span>
                  </span>
                  <span className="sw-split-cover-line-main">
                    <span
                      className="sw-split-cover-word"
                      style={{ "--sw-cover-delay": "180ms" } as React.CSSProperties}
                    >
                      genera
                    </span>{" "}
                    <span
                      className="sw-split-cover-word sw-split-cover-accent"
                      style={{ "--sw-cover-delay": "280ms" } as React.CSSProperties}
                    >
                      energía.
                    </span>
                  </span>
                </p>
                <div
                  ref={leftShadeRef}
                  className="sw-split-shade"
                  aria-hidden="true"
                />
              </div>

              <div
                ref={rightDoorRef}
                className="sw-split-door sw-split-door--right"
                data-split-door="right"
                aria-hidden="true"
              >
                <img
                  src={HOME_AESTHETIC.splitImage.src}
                  alt=""
                  className="sw-split-cover-img"
                />
                <span className="sw-split-sky-scrim" aria-hidden="true" />
                <p
                  className={`sw-split-cover-title${isCoverRevealed ? " is-revealed" : ""}`}
                >
                  <span className="sw-split-cover-line-top">
                    <span
                      className="sw-split-cover-word"
                      style={{ "--sw-cover-delay": "0ms" } as React.CSSProperties}
                    >
                      Estética
                    </span>{" "}
                    <span
                      className="sw-split-cover-word"
                      style={{ "--sw-cover-delay": "90ms" } as React.CSSProperties}
                    >
                      que
                    </span>
                  </span>
                  <span className="sw-split-cover-line-main">
                    <span
                      className="sw-split-cover-word"
                      style={{ "--sw-cover-delay": "180ms" } as React.CSSProperties}
                    >
                      genera
                    </span>{" "}
                    <span
                      className="sw-split-cover-word sw-split-cover-accent"
                      style={{ "--sw-cover-delay": "280ms" } as React.CSSProperties}
                    >
                      energía.
                    </span>
                  </span>
                </p>
                <div
                  ref={rightShadeRef}
                  className="sw-split-shade"
                  aria-hidden="true"
                />
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
