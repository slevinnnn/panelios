"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { RevealText } from "@/components/RevealText";
import { ScrollReveal } from "@/components/ScrollReveal";
import { SeismicCanvasStage } from "@/components/SeismicCanvasStage";
import { HOME_SEISMIC_RESILIENCE } from "@/lib/home-data";
import { SECTION_CASCADE_DELAYS_MS } from "@/lib/reveal-logic";
import {
  SEISMIC_SCREWS,
  clamp01,
  computeCharSpringOffsetY,
  computeSeismicAnchorFrame,
} from "@/lib/seismic-anchor-logic";
import "./seismic-resilience-section.css";

export interface SeismicResilienceSectionProps {
  readonly className?: string;
}

const DESKTOP_STICKY_MEDIA_QUERY = "(min-width: 900px)";
const MIN_STICKY_FRAME_PX = 660;
const SEISMIC_ACCENT_WORD = "antisísmica";
const SEISMIC_ACCENT_CHARS = Array.from(SEISMIC_ACCENT_WORD);

/**
 * Trazo sismógrafo irregular realista (viewBox 1200×52):
 * - Breve base plana (0..92)
 * - Ondas P precursoras irregulares + picos S asimétricos (92..660, sincronizado 1:1 con el temblor)
 * - Amortiguación progresiva irregular al caer los 4 pernos (660..895)
 * - Línea 100 % recta al quedar fijado el 4º perno (895..1200)
 */
const SEISMOGRAPH_PATH_D =
  "M 0 26 L 92 26 L 106 23.5 L 118 29 L 128 22 L 141 31.5 L 154 19 L 166 28.5 L 181 14 L 195 37 L 208 18 L 222 41 L 236 9 L 252 44.5 L 267 16 L 279 34 L 295 5.5 L 311 47 L 327 12.5 L 340 31 L 354 21 L 369 43 L 386 7.5 L 403 45.5 L 418 15 L 433 38.5 L 448 11 L 463 40 L 478 19 L 492 33 L 508 8.5 L 525 43.5 L 541 14.5 L 556 36 L 571 18.5 L 586 39 L 603 13 L 619 35.5 L 635 19 L 650 32 L 667 17.5 L 683 33.5 L 699 20.5 L 714 31 L 731 21.5 L 747 30 L 764 22.5 L 780 28.5 L 797 23.5 L 814 27.8 L 832 24.5 L 850 26.9 L 870 25.4 L 892 26 L 1200 26";

/**
 * Sección #resiliencia de Inicio (Spec 005 T8 + Spec 010 RF-18, RF-19):
 * - Desktop (>= 900px, sin reduced-motion): riel sticky extendido (~285vh) en pantalla
 *   blanca con "Ingeniería antisísmica sobre tu techo.", sismógrafo irregular
 *   sincronizado 1:1 con el temblor vertical elástico de "antisísmica", caída
 *   escalonada de 4 pernos hexagonales de acero cepillado sobre el riel inferior
 *   (con arandela, rosca giratoria, casquillo, micro-LED y pulso ripple #00B4D8),
 *   retiro limpio del sismógrafo y aprovechamiento total del alto para la maqueta 2.5D.
 * - Móvil (< 900px) o `prefers-reduced-motion`: flujo limpio sin pin, con los 4
 *   pernos fijados sobre el riel inferior y LED encendido.
 */
export function SeismicResilienceSection({
  className,
}: SeismicResilienceSectionProps = {}) {
  const uid = useId().replace(/:/g, "");
  const steelGradId = `sw-bolt-steel-${uid}`;
  const washerGradId = `sw-bolt-washer-${uid}`;
  const shaftGradId = `sw-bolt-shaft-${uid}`;
  const shaftClipId = `sw-bolt-clip-${uid}`;

  const runwayRef = useRef<HTMLDivElement | null>(null);
  const heroGroupRef = useRef<HTMLDivElement | null>(null);
  const dividerWrapRef = useRef<HTMLDivElement | null>(null);
  const dividerTraceRef = useRef<SVGPathElement | null>(null);
  const dividerAnchorRef = useRef<SVGCircleElement | null>(null);
  const charRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const screwBodyRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const screwShaftRefs = useRef<(SVGGElement | null)[]>([]);
  const screwThreadGroovesRefs = useRef<(SVGGElement | null)[]>([]);
  const screwLedRefs = useRef<(SVGCircleElement | null)[]>([]);
  const screwThreadRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const screwRippleRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const screwCasquilloRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const lockBarRef = useRef<HTMLSpanElement | null>(null);
  const subtitleWrapRef = useRef<HTMLParagraphElement | null>(null);
  const stageWrapRef = useRef<HTMLDivElement | null>(null);

  const prefersReducedMotion = useReducedMotion();
  const [isDesktopViewport, setIsDesktopViewport] = useState(false);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return undefined;
    }

    const mediaQuery = window.matchMedia(DESKTOP_STICKY_MEDIA_QUERY);
    const syncViewport = () => setIsDesktopViewport(mediaQuery.matches);
    syncViewport();

    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", syncViewport);
      return () => mediaQuery.removeEventListener("change", syncViewport);
    }

    mediaQuery.addListener(syncViewport);
    return () => mediaQuery.removeListener(syncViewport);
  }, []);

  const isDesktopSticky = isDesktopViewport && !prefersReducedMotion;

  // Bucle 60 FPS fuera de React (0 re-renders durante scroll o temblor sísmico)
  useEffect(() => {
    if (!isDesktopSticky || typeof window === "undefined") {
      // Estado limpio en reposo para móvil / reduced-motion
      if (dividerWrapRef.current) {
        dividerWrapRef.current.style.opacity = "0";
        dividerWrapRef.current.style.transform = "";
      }
      if (dividerTraceRef.current) {
        dividerTraceRef.current.style.strokeDashoffset = "0";
      }
      if (dividerAnchorRef.current) {
        dividerAnchorRef.current.style.opacity = "1";
        dividerAnchorRef.current.style.transform = "scale(1)";
      }
      if (heroGroupRef.current) {
        heroGroupRef.current.style.transform = "";
      }
      charRefs.current.forEach((el) => {
        if (el) el.style.transform = "";
      });
      screwBodyRefs.current.forEach((el) => {
        if (el) {
          el.style.transform = "translate3d(-50%, 0px, 0)";
          el.style.opacity = "1";
        }
      });
      screwShaftRefs.current.forEach((el) => {
        if (el) {
          el.style.opacity = "0";
          el.style.transform = "scaleY(0)";
        }
      });
      screwLedRefs.current.forEach((el) => {
        if (el) el.style.opacity = "1";
      });
      screwThreadRefs.current.forEach((el) => {
        if (el) el.style.opacity = "0";
      });
      screwRippleRefs.current.forEach((el) => {
        if (el) el.style.opacity = "0";
      });
      screwCasquilloRefs.current.forEach((el) => {
        if (el) el.style.opacity = "1";
      });
      if (lockBarRef.current) {
        lockBarRef.current.style.transform = "scaleX(1)";
        lockBarRef.current.style.opacity = "1";
      }
      return undefined;
    }

    let isVisible = true;
    let rafId = 0;

    const readProgress = (): number => {
      const runway = runwayRef.current;
      if (!runway) return 0;
      const rect = runway.getBoundingClientRect();
      const frameH = Math.max(window.innerHeight, MIN_STICKY_FRAME_PX);
      const travel = runway.offsetHeight - frameH;
      if (travel <= 1) return 0;
      return clamp01(-rect.top / travel);
    };

    const renderFrame = (timeMs: number) => {
      const p = readProgress();
      const frame = computeSeismicAnchorFrame(p);
      const timeSec = timeMs * 0.001;

      // 1. Sismógrafo irregular sincronizado 1:1 con el sismo, desaparece al subir la frase
      if (dividerWrapRef.current) {
        dividerWrapRef.current.style.opacity = frame.dividerOpacity.toFixed(3);
        dividerWrapRef.current.style.transform = `translate3d(0, ${frame.dividerY.toFixed(2)}px, 0)`;
      }
      if (dividerTraceRef.current) {
        dividerTraceRef.current.style.strokeDashoffset = String(
          (1 - frame.dividerPathLength).toFixed(4),
        );
      }
      if (dividerAnchorRef.current) {
        dividerAnchorRef.current.style.opacity =
          frame.dividerAnchorT.toFixed(3);
        dividerAnchorRef.current.style.transform = `scale(${(0.35 + frame.dividerAnchorT * 0.65).toFixed(3)})`;
      }

      // 2. Temblor vertical elástico de las 11 letras de "antisísmica" (0 px tras el 4º perno)
      for (let i = 0; i < SEISMIC_ACCENT_CHARS.length; i += 1) {
        const el = charRefs.current[i];
        if (!el) continue;
        const dy = computeCharSpringOffsetY(
          i,
          SEISMIC_ACCENT_CHARS.length,
          timeSec,
          frame,
        );
        el.style.transform =
          Math.abs(dy) < 0.02
            ? "translate3d(0, 0px, 0)"
            : `translate3d(0, ${dy.toFixed(2)}px, 0)`;
      }

      // 3. Caída escalonada de los 4 pernos hexagonales sobre el riel inferior + ripple cian
      for (let i = 0; i < frame.screws.length; i += 1) {
        const s = frame.screws[i];
        const bodyEl = screwBodyRefs.current[i];
        if (bodyEl) {
          bodyEl.style.opacity = s.screwOpacity.toFixed(3);
          bodyEl.style.transform = `translate3d(-50%, ${s.offsetY.toFixed(2)}px, 0)`;
        }
        const shaftEl = screwShaftRefs.current[i];
        if (shaftEl) {
          const shaftScale = Math.max(0, 1 - s.seatedT);
          shaftEl.style.opacity = shaftScale.toFixed(3);
          shaftEl.style.transform = `scaleY(${shaftScale.toFixed(3)})`;
        }
        const groovesEl = screwThreadGroovesRefs.current[i];
        if (groovesEl) {
          groovesEl.setAttribute(
            "transform",
            `translate(0 ${s.threadSpinY.toFixed(2)})`,
          );
        }
        const ledEl = screwLedRefs.current[i];
        if (ledEl) {
          ledEl.style.opacity = s.ledOpacity.toFixed(3);
        }
        const threadEl = screwThreadRefs.current[i];
        if (threadEl) {
          threadEl.style.opacity = s.threadOpacity.toFixed(3);
          const threadBottomOffset = Math.min(0, s.offsetY);
          threadEl.style.transform = `translate3d(-50%, ${threadBottomOffset.toFixed(2)}px, 0)`;
        }
        const rippleEl = screwRippleRefs.current[i];
        if (rippleEl) {
          rippleEl.style.opacity = s.rippleOpacity.toFixed(3);
          rippleEl.style.transform = `translate3d(-50%, -50%, 0) scale(${s.rippleScale.toFixed(3)})`;
        }
        const casquilloEl = screwCasquilloRefs.current[i];
        if (casquilloEl) {
          casquilloEl.style.opacity = s.casquilloOpacity.toFixed(3);
        }
      }

      // 4. Riel estructural fino de 1px bajo "antisísmica"
      if (lockBarRef.current) {
        lockBarRef.current.style.opacity = frame.railLockT.toFixed(3);
        lockBarRef.current.style.transform = `scaleX(${frame.railLockT.toFixed(4)})`;
      }

      // 5. Pantalla blanca sola (scale 1.22) -> elevación al tope superior (scale 1.0) + maqueta 2.5D formato original 16:9.4
      if (heroGroupRef.current) {
        const vh = Math.max(window.innerHeight, MIN_STICKY_FRAME_PX);
        const soloOffsetPx = Math.min(vh * 0.34, 290);
        const yPx = (1 - frame.headerLiftT) * soloOffsetPx;
        const scale = 1 + (1 - frame.headerLiftT) * 0.22;
        heroGroupRef.current.style.transform = `translate3d(0, ${yPx.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
      }

      if (subtitleWrapRef.current) {
        subtitleWrapRef.current.style.opacity = frame.subtitleOpacity.toFixed(3);
        subtitleWrapRef.current.style.transform = `translate3d(0, ${frame.subtitleY.toFixed(2)}px, 0)`;
      }

      if (stageWrapRef.current) {
        stageWrapRef.current.style.opacity = frame.stageOpacity.toFixed(3);
        stageWrapRef.current.style.transform = `translate3d(0, ${frame.stageY.toFixed(2)}px, 0) scale(${frame.stageScale.toFixed(4)})`;
      }
    };

    const tick = (nowMs: number) => {
      if (isVisible) {
        renderFrame(nowMs);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    const handleScrollOrResize = () => {
      renderFrame(performance.now());
    };

    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined" && runwayRef.current) {
      io = new IntersectionObserver(
        (entries) => {
          isVisible = entries.some((entry) => entry.isIntersecting);
          if (isVisible) {
            renderFrame(performance.now());
          }
        },
        { rootMargin: "200px 0px 200px 0px" },
      );
      io.observe(runwayRef.current);
    }

    renderFrame(performance.now());
    window.addEventListener("scroll", handleScrollOrResize, { passive: true });
    window.addEventListener("resize", handleScrollOrResize, { passive: true });
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      io?.disconnect();
      window.removeEventListener("scroll", handleScrollOrResize);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, [isDesktopSticky]);

  const { heading, subtitle, specs, closing } = HOME_SEISMIC_RESILIENCE;
  const headingAccentIndex = heading.indexOf(SEISMIC_ACCENT_WORD);
  const headingBefore =
    headingAccentIndex >= 0
      ? heading.slice(0, headingAccentIndex).trimEnd()
      : heading;
  const headingAfter =
    headingAccentIndex >= 0
      ? heading.slice(headingAccentIndex + SEISMIC_ACCENT_WORD.length).trimStart()
      : "";
  const highlightIndex = closing.phrase.indexOf(closing.highlight);

  const rootClassName = className
    ? `home-section home-resilience-section${isDesktopSticky ? " is-seismic-sticky" : ""} ${className}`
    : `home-section home-resilience-section${isDesktopSticky ? " is-seismic-sticky" : ""}`;

  return (
    <section
      id="resiliencia"
      data-home-section="resilience"
      data-seismic-sticky={isDesktopSticky ? "true" : "false"}
      data-anchor-offset={isDesktopSticky ? "0" : undefined}
      className={rootClassName}
      aria-labelledby="resiliencia-heading"
    >
      {/* Definiciones SVG compartidas para los 4 pernos estructurales de acero cepillado */}
      <svg
        className="sw-resilience-bolt-defs"
        width="0"
        height="0"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <linearGradient id={steelGradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#334155" />
            <stop offset="28%" stopColor="#E2E8F0" />
            <stop offset="52%" stopColor="#94A3B8" />
            <stop offset="78%" stopColor="#475569" />
            <stop offset="100%" stopColor="#1E293B" />
          </linearGradient>
          <linearGradient id={washerGradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#475569" />
            <stop offset="32%" stopColor="#E2E8F0" />
            <stop offset="68%" stopColor="#94A3B8" />
            <stop offset="100%" stopColor="#1E293B" />
          </linearGradient>
          <linearGradient id={shaftGradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#1E293B" />
            <stop offset="35%" stopColor="#94A3B8" />
            <stop offset="64%" stopColor="#E2E8F0" />
            <stop offset="100%" stopColor="#334155" />
          </linearGradient>
          <clipPath id={shaftClipId}>
            <rect x="8.2" y="12.6" width="7.6" height="19.6" rx="1.3" />
          </clipPath>
        </defs>
      </svg>

      {/* Bloque sticky extendido (+50%: ~285vh en desktop): pantalla blanca -> sismo irregular -> 4 pernos -> maqueta 2.5D alta */}
      <div
        ref={runwayRef}
        className={`sw-resilience-runway${isDesktopSticky ? " is-active" : ""}`}
      >
        <div
          className={`sw-resilience-sticky${isDesktopSticky ? " is-active" : ""}`}
        >
          <div className="home-container sw-resilience-sticky-inner">
            <div ref={heroGroupRef} className="sw-resilience-hero-group">
              {/* Sismógrafo irregular flotante encima del titular: desaparece al subir la frase sin ocupar alto final */}
              <div
                ref={dividerWrapRef}
                className="sw-resilience-divider"
                data-seismic-divider="true"
                aria-hidden="true"
              >
                <svg
                  className="sw-resilience-divider-svg"
                  viewBox="0 0 1200 52"
                  fill="none"
                  preserveAspectRatio="none"
                  focusable="false"
                >
                  <path
                    d={SEISMOGRAPH_PATH_D}
                    className="sw-resilience-divider-track"
                    vectorEffect="non-scaling-stroke"
                  />
                  <path
                    ref={dividerTraceRef}
                    d={SEISMOGRAPH_PATH_D}
                    pathLength={1}
                    strokeDasharray="1"
                    strokeDashoffset="0"
                    className="sw-resilience-divider-trace"
                    vectorEffect="non-scaling-stroke"
                  />
                  <circle
                    ref={dividerAnchorRef}
                    cx={892}
                    cy={26}
                    r={3.2}
                    className="sw-resilience-divider-anchor"
                  />
                </svg>
              </div>

              <header className="sw-resilience-header">
                <h2
                  id="resiliencia-heading"
                  className="home-heading sw-resilience-heading"
                  data-reveal-level="h2"
                >
                  <span
                    className="sw-resilience-word"
                    data-reveal-word-index="0"
                    style={{ "--sw-reveal-delay": "0ms" } as React.CSSProperties}
                  >
                    {headingBefore}
                  </span>
                  {headingAccentIndex >= 0 ? " " : null}

                  {headingAccentIndex >= 0 ? (
                    <span
                      className="sw-resilience-accent sw-resilience-lock-word"
                      data-seismic-lock="true"
                    >
                      {/* Letras individuales de "antisísmica" para el temblor vertical con resorte */}
                      <span className="sw-resilience-lock-chars">
                        {SEISMIC_ACCENT_CHARS.map((char, index) => (
                          <span
                            key={`${char}-${index}`}
                            ref={(el) => {
                              charRefs.current[index] = el;
                            }}
                            className="sw-resilience-lock-char"
                            data-seismic-char-index={index}
                          >
                            {char}
                          </span>
                        ))}
                      </span>

                      {/* Riel estructural de 1px en la parte BAJA de "antisísmica" */}
                      <span
                        className="sw-resilience-lock-rail"
                        aria-hidden="true"
                      >
                        <span
                          ref={lockBarRef}
                          className="sw-resilience-lock-bar"
                        />
                      </span>

                      {/* 4 pernos estructurales hexagonales aterrizando sobre el riel INFERIOR */}
                      <span
                        className="sw-resilience-screws-layer"
                        aria-hidden="true"
                      >
                        {SEISMIC_SCREWS.map((screw, index) => (
                          <span
                            key={screw.id}
                            className="sw-resilience-screw-slot"
                            data-seismic-screw={screw.id}
                            style={{ left: `${screw.xFraction * 100}%` }}
                          >
                            {/* Casquillo/zócalo fijo sobre el riel de 1px */}
                            <span
                              ref={(el) => {
                                screwCasquilloRefs.current[index] = el;
                              }}
                              className="sw-resilience-bolt-casquillo"
                            />

                            {/* Pulso ripple cian (#00B4D8) que se expande y desvanece al hacer tope */}
                            <span
                              ref={(el) => {
                                screwRippleRefs.current[index] = el;
                              }}
                              className="sw-resilience-bolt-ripple"
                            />

                            {/* Hilo vertical fino punteado (estilo cotizador) que desaparece al aterrizar */}
                            <span
                              ref={(el) => {
                                screwThreadRefs.current[index] = el;
                              }}
                              className="sw-resilience-screw-thread"
                            />

                            {/* Perno estructural 2D: cabeza hexagonal acero cepillado + biseles + LED #00B4D8 + arandela + vástago roscado */}
                            <span
                              ref={(el) => {
                                screwBodyRefs.current[index] = el;
                              }}
                              className="sw-resilience-screw-body"
                            >
                              <svg
                                width="15"
                                height="21"
                                viewBox="0 0 24 34"
                                fill="none"
                                className="sw-resilience-screw-svg"
                                focusable="false"
                              >
                                {/* Vástago roscado animado con clipPath (gira y se hunde en el casquillo) */}
                                <g
                                  ref={(el) => {
                                    screwShaftRefs.current[index] = el;
                                  }}
                                  className="sw-resilience-screw-shaft"
                                >
                                  <g clipPath={`url(#${shaftClipId})`}>
                                    <rect
                                      x="8.2"
                                      y="12.6"
                                      width="7.6"
                                      height="19.6"
                                      rx="1.3"
                                      fill={`url(#${shaftGradId})`}
                                    />
                                    <g
                                      ref={(el) => {
                                        screwThreadGroovesRefs.current[index] =
                                          el;
                                      }}
                                    >
                                      <path
                                        d="M7 11.4 L17 9.2 M7 15.0 L17 12.8 M7 18.6 L17 16.4 M7 22.2 L17 20.0 M7 25.8 L17 23.6 M7 29.4 L17 27.2 M7 33.0 L17 30.8"
                                        stroke="#1E293B"
                                        strokeOpacity="0.72"
                                        strokeWidth="1.05"
                                        strokeLinecap="round"
                                      />
                                    </g>
                                  </g>
                                </g>

                                {/* Arandela plana metálica haciendo tope exacto sobre el riel de 1px */}
                                <rect
                                  x="1.4"
                                  y="10.2"
                                  width="21.2"
                                  height="2.5"
                                  rx="1.15"
                                  fill={`url(#${washerGradId})`}
                                  stroke="#1E293B"
                                  strokeWidth="0.5"
                                />

                                {/* Cabeza hexagonal compacta con acero cepillado y dos biseles verticales */}
                                <rect
                                  x="3.1"
                                  y="2.1"
                                  width="17.8"
                                  height="8.1"
                                  rx="1.9"
                                  fill={`url(#${steelGradId})`}
                                  stroke="#1E293B"
                                  strokeWidth="0.65"
                                />
                                <line
                                  x1="8.0"
                                  y1="2.5"
                                  x2="8.0"
                                  y2="9.8"
                                  stroke="#1E293B"
                                  strokeOpacity="0.52"
                                  strokeWidth="0.95"
                                />
                                <line
                                  x1="16.0"
                                  y1="2.5"
                                  x2="16.0"
                                  y2="9.8"
                                  stroke="#E2E8F0"
                                  strokeOpacity="0.82"
                                  strokeWidth="0.95"
                                />

                                {/* Micro-indicador LED cian (#00B4D8) central que se enciende al quedar fijado */}
                                <circle
                                  cx="12"
                                  cy="6.15"
                                  r="1.55"
                                  fill="#1E293B"
                                />
                                <circle
                                  ref={(el) => {
                                    screwLedRefs.current[index] = el;
                                  }}
                                  cx="12"
                                  cy="6.15"
                                  r="1.35"
                                  fill="#00B4D8"
                                  className="sw-resilience-bolt-led"
                                />
                              </svg>
                            </span>
                          </span>
                        ))}
                      </span>
                    </span>
                  ) : null}

                  {headingAfter ? " " : null}
                  {headingAfter ? (
                    <span className="sw-resilience-word">{headingAfter}</span>
                  ) : null}
                </h2>
              </header>
            </div>

            {isDesktopSticky ? (
              <>
                <p
                  ref={subtitleWrapRef}
                  className="sw-resilience-subtitle sw-resilience-sticky-subtitle"
                  data-reveal-variant="text"
                  style={
                    {
                      "--sw-reveal-delay": `${SECTION_CASCADE_DELAYS_MS.subtitle}ms`,
                    } as React.CSSProperties
                  }
                >
                  {subtitle}
                </p>

                <div
                  ref={stageWrapRef}
                  className="sw-resilience-stage sw-resilience-sticky-stage"
                  data-reveal-variant="card"
                  style={
                    {
                      "--sw-reveal-delay": `${SECTION_CASCADE_DELAYS_MS.cards}ms`,
                    } as React.CSSProperties
                  }
                >
                  <SeismicCanvasStage />
                </div>
              </>
            ) : (
              <>
                <ScrollReveal
                  as="p"
                  className="sw-resilience-subtitle"
                  variant="text"
                  delayMs={SECTION_CASCADE_DELAYS_MS.subtitle}
                >
                  {subtitle}
                </ScrollReveal>

                <ScrollReveal
                  className="sw-resilience-stage"
                  variant="card"
                  delayMs={SECTION_CASCADE_DELAYS_MS.cards}
                >
                  <SeismicCanvasStage />
                </ScrollReveal>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Resto de la sección en flujo natural debajo del bloque sticky */}
      <div className="home-container sw-resilience-container sw-resilience-specs-container">
        <ul
          className="specs-row sw-resilience-specs"
          aria-label="Especificaciones arquitectónicas de resiliencia sísmica solar"
        >
          {specs.map((spec, index) => (
            <li
              key={spec.id}
              className="sw-resilience-spec"
              data-spec-id={spec.id}
            >
              <ScrollReveal
                variant="card"
                delayMs={SECTION_CASCADE_DELAYS_MS.standaloneBlock}
                staggerIndex={index}
              >
                <h3 className="sw-resilience-spec-title">{spec.title}</h3>
              </ScrollReveal>
              <ScrollReveal
                as="p"
                className="sw-resilience-spec-desc"
                variant="text"
                delayMs={SECTION_CASCADE_DELAYS_MS.standaloneBlock}
                staggerIndex={index}
              >
                {spec.description}
              </ScrollReveal>
            </li>
          ))}
        </ul>
      </div>

      <div className="statement-band">
        <RevealText
          as="p"
          className="statement-quote"
          baseDelayMs={SECTION_CASCADE_DELAYS_MS.headingSolo}
          segments={
            highlightIndex >= 0
              ? [
                  { text: closing.phrase.slice(0, highlightIndex) },
                  {
                    text: closing.highlight,
                    className: "accent",
                    atomic: true,
                  },
                  {
                    text: closing.phrase.slice(
                      highlightIndex + closing.highlight.length,
                    ),
                  },
                ]
              : [{ text: closing.phrase }]
          }
        />

        <ScrollReveal
          variant="cta"
          delayMs={SECTION_CASCADE_DELAYS_MS.cta}
        >
          <Link href={closing.cta.href} className="cta-btn">
            <span>{closing.cta.label}</span>
            <ArrowRight
              size={18}
              strokeWidth={2}
              className="cta-btn-arrow"
              aria-hidden="true"
              focusable="false"
            />
          </Link>
        </ScrollReveal>

        <ScrollReveal
          as="p"
          className="cta-note"
          variant="text"
          delayMs={SECTION_CASCADE_DELAYS_MS.cards}
        >
          {closing.note}
        </ScrollReveal>
      </div>
    </section>
  );
}
