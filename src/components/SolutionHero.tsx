"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePageTransition } from "@/components/PageTransitionProvider";
import { RevealText } from "@/components/RevealText";
import { ScrollReveal } from "@/components/ScrollReveal";
import { HERO_MORPH_HANDOFF_FADE_MS } from "@/lib/hero-morph-logic";
import { normalizePathname } from "@/lib/page-transition-logic";
import {
  HERO_CASCADE_DELAYS_MS,
  HERO_MORPH_HANDOFF_DELAYS_MS,
} from "@/lib/reveal-logic";
import {
  MAX_FRAME_DT_MS,
  SLIDE_DURATION_MS,
  advanceHeroSlideshow,
  computeSlideProgressPercent,
  goToHeroSlide,
  resolveInitialHeroPaused,
  shouldRunHeroSlideshow,
  type HeroSlideshowState,
} from "@/lib/hero-data";
import type { SolutionDetailSpec } from "@/lib/solutions-data";
import "./hero-section.css";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

export interface SolutionHeroProps {
  readonly spec: SolutionDetailSpec;
}

export function SolutionHero({ spec }: SolutionHeroProps) {
  const { hero } = spec;
  const slides = hero.slides;
  const slideCount = slides.length;

  const transition = usePageTransition();
  const normalizedSpecHref = normalizePathname(spec.href);
  const morphArrival = transition?.heroMorphArrival ?? null;
  const isMorphArrival =
    morphArrival !== null &&
    morphArrival.destinationPathname === normalizedSpecHref;
  const morphCascadeReady = !isMorphArrival || morphArrival.readyForCascade;

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [documentHidden, setDocumentHidden] = useState(false);
  const [kenBurnsHold, setKenBurnsHold] = useState<boolean>(isMorphArrival);
  const [failedSlides, setFailedSlides] = useState<
    Partial<Record<string, boolean>>
  >({});

  const slideshowRef = useRef<HeroSlideshowState>({
    currentIndex: 0,
    elapsedMs: 0,
  });
  const fillRefs = useRef<Array<HTMLSpanElement | null>>([]);

  const syncBarFills = useCallback(
    (activeIdx: number, elapsedMs: number) => {
      for (let i = 0; i < slideCount; i += 1) {
        const fill = fillRefs.current[i];
        if (!fill) continue;
        const pct = computeSlideProgressPercent(
          i,
          activeIdx,
          elapsedMs,
          SLIDE_DURATION_MS,
        );
        fill.style.width = `${pct}%`;
      }
    },
    [slideCount],
  );

  // Sincroniza prefers-reduced-motion al montar y en vivo ante cambios de matchMedia (RF-14, CL-5)
  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return;
    }

    const mql = window.matchMedia(REDUCED_MOTION_QUERY);
    const applyMotionPreference = (matches: boolean) => {
      setPrefersReducedMotion(matches);
      setIsPaused(resolveInitialHeroPaused(matches));
    };

    applyMotionPreference(Boolean(mql.matches));

    const handleChange = (event: MediaQueryListEvent) => {
      applyMotionPreference(event.matches);
    };

    if (typeof mql.addEventListener === "function") {
      mql.addEventListener("change", handleChange);
      return () => {
        mql.removeEventListener("change", handleChange);
      };
    }

    if (typeof mql.addListener === "function") {
      mql.addListener(handleChange);
      return () => {
        mql.removeListener(handleChange);
      };
    }

    return undefined;
  }, []);

  // Pausa automática cuando la pestaña queda oculta sin sobreescribir pausa manual (RF-14, CL-5)
  useEffect(() => {
    if (typeof document === "undefined") {
      return;
    }

    setDocumentHidden(Boolean(document.hidden));

    const handleVisibilityChange = () => {
      setDocumentHidden(Boolean(document.hidden));
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  // Sostiene Foto 1 en escala neutra 1,0 durante el relevo Hero Morph y libera Ken Burns suavemente tras el fundido del overlay (RF-6, CL-6)
  useEffect(() => {
    if (!isMorphArrival) {
      setKenBurnsHold(false);
      return;
    }

    if (!morphCascadeReady) {
      setKenBurnsHold(true);
      return;
    }

    const timerId = window.setTimeout(() => {
      setKenBurnsHold(false);
    }, HERO_MORPH_HANDOFF_FADE_MS);

    return () => {
      window.clearTimeout(timerId);
    };
  }, [isMorphArrival, morphCascadeReady, spec.id]);

  // Resincroniza las barras tras el remontaje limpio de .hero-right-corner al liberarse la cascada Hero Morph
  useEffect(() => {
    if (isMorphArrival && morphCascadeReady) {
      syncBarFills(
        slideshowRef.current.currentIndex,
        slideshowRef.current.elapsedMs,
      );
    }
  }, [isMorphArrival, morphCascadeReady, syncBarFills]);

  // Reinicia limpiamente índice, progreso, barras y fallbacks al montar o cambiar de solución (CL-3)
  useEffect(() => {
    slideshowRef.current = { currentIndex: 0, elapsedMs: 0 };
    setCurrentIndex(0);
    setFailedSlides({});
    syncBarFills(0, 0);
  }, [spec.id, syncBarFills]);

  const effectivePaused = isPaused || (isMorphArrival && !morphCascadeReady);

  // Bucle requestAnimationFrame para avance suave del carrusel de 3 diapositivas (RF-14, RNF-5)
  useEffect(() => {
    if (!shouldRunHeroSlideshow({ isPaused: effectivePaused, documentHidden })) {
      return;
    }

    let rafId: number | null = null;
    let lastTick: number | null = null;

    const tick = (now: number) => {
      if (lastTick === null) {
        lastTick = now;
      }
      const dt = now - lastTick;
      lastTick = now;

      const prev = slideshowRef.current;
      const next = advanceHeroSlideshow(
        prev,
        dt,
        slideCount,
        SLIDE_DURATION_MS,
        MAX_FRAME_DT_MS,
      );
      slideshowRef.current = next;

      if (next.currentIndex !== prev.currentIndex) {
        setCurrentIndex(next.currentIndex);
        syncBarFills(next.currentIndex, next.elapsedMs);
      } else {
        const fill = fillRefs.current[next.currentIndex];
        if (fill) {
          const pct = computeSlideProgressPercent(
            next.currentIndex,
            next.currentIndex,
            next.elapsedMs,
            SLIDE_DURATION_MS,
          );
          fill.style.width = `${pct}%`;
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [effectivePaused, documentHidden, slideCount, spec.id, syncBarFills]);

  const handleSelectSlide = (index: number) => {
    setKenBurnsHold(false);
    const next = goToHeroSlide(index, slideCount);
    slideshowRef.current = next;
    setCurrentIndex(next.currentIndex);
    syncBarFills(next.currentIndex, next.elapsedMs);
  };

  const handleTogglePause = () => {
    setIsPaused((prev) => !prev);
  };

  const handleSlideImageError = (slideId: string) => {
    setFailedSlides((prev) =>
      prev[slideId] ? prev : { ...prev, [slideId]: true },
    );
  };

  const cascadeKey = isMorphArrival
    ? morphCascadeReady
      ? "morph-ready"
      : "morph-hold"
    : "standard";

  const cascadeDelays = isMorphArrival
    ? HERO_MORPH_HANDOFF_DELAYS_MS
    : HERO_CASCADE_DELAYS_MS;

  return (
    <section
      className="hero panelios-hero"
      data-solution-hero={spec.id}
      data-navbar-hero="true"
      data-reduced-motion={prefersReducedMotion ? "true" : "false"}
      data-morph-arrival={isMorphArrival ? "true" : undefined}
      data-ken-burns-hold={isMorphArrival && kenBurnsHold ? "true" : undefined}
      data-morph-cascade-ready={
        isMorphArrival ? (morphCascadeReady ? "true" : "false") : undefined
      }
      aria-label={`Portada ${spec.title}`}
    >
      {/* Carrusel rotativo de 3 fotografías aprobadas con efecto Ken Burns */}
      <div className="hero-slides">
        {slides.map((slide, index) => {
          const isActive = index === currentIndex;
          const hasImageError = Boolean(failedSlides[slide.id]);
          return (
            <div
              key={slide.id}
              className={isActive ? "slide active" : "slide"}
              aria-hidden={isActive ? undefined : true}
              data-slide-index={index}
              data-image-fallback={hasImageError ? "true" : "false"}
            >
              {!hasImageError && (
                <img
                  src={slide.src}
                  alt={slide.alt}
                  loading={index === 0 ? "eager" : "lazy"}
                  decoding="async"
                  onError={() => handleSlideImageError(slide.id)}
                />
              )}
            </div>
          );
        })}
      </div>

      <div className="hero-scrim" aria-hidden="true" />

      {/* Copy inferior izquierda + CTA Cotizar y controles de 3 diapositivas a la derecha */}
      <div className="hero-body">
        <div className="hero-copy">
          <RevealText
            key={`h1-${cascadeKey}`}
            as="h1"
            className="hero-title"
            immediate
            baseDelayMs={cascadeDelays.heading}
            segments={[
              { text: hero.titlePrefix },
              {
                text: hero.titleAccent,
                className: "oasis-accent",
                atomic: true,
              },
              { text: hero.titleSuffix },
            ]}
          />

          <ScrollReveal
            key={`sub-${cascadeKey}`}
            as="p"
            className="hero-subtitle"
            variant="text"
            immediate
            delayMs={cascadeDelays.subtitle}
          >
            {hero.subtitle}
          </ScrollReveal>
        </div>

        <div className="hero-right-corner">
          <ScrollReveal
            key={`cta-${cascadeKey}`}
            as="div"
            className="hero-cta-reveal"
            variant="cta"
            immediate
            delayMs={cascadeDelays.cta}
          >
            <Link href={hero.cta.href} className="btn-primary">
              <span>{hero.cta.label}</span>
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                focusable="false"
              >
                <line x1="5" y1="12" x2="19" y2="12" />
                <polyline points="12 5 19 12 12 19" />
              </svg>
            </Link>
          </ScrollReveal>

          <ScrollReveal
            key={`controls-${cascadeKey}`}
            as="div"
            className="hero-controls-reveal"
            variant="cta"
            immediate
            delayMs={cascadeDelays.controls}
          >
            <div
              className="slide-controls"
              aria-label="Control de galería de fondo"
            >
              <div className="slide-dots">
                {slides.map((slide, index) => (
                  <button
                    key={slide.id}
                    className={
                      index === currentIndex ? "slide-bar active" : "slide-bar"
                    }
                    type="button"
                    data-idx={index}
                    aria-label={slide.label}
                    aria-current={index === currentIndex ? "true" : undefined}
                    onClick={() => handleSelectSlide(index)}
                  >
                    <span
                      ref={(el) => {
                        fillRefs.current[index] = el;
                      }}
                      className="slide-bar-fill"
                    />
                  </button>
                ))}
              </div>
              <button
                className="pause-btn"
                type="button"
                aria-pressed={isPaused}
                aria-label={isPaused ? "Reanudar galería" : "Pausar galería"}
                onClick={handleTogglePause}
              >
                {isPaused ? "▶" : "❚❚"}
              </button>
            </div>
          </ScrollReveal>
        </div>
      </div>
    </section>
  );
}
