"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { RevealText } from "@/components/RevealText";
import { ScrollReveal } from "@/components/ScrollReveal";
import { HERO_CASCADE_DELAYS_MS } from "@/lib/reveal-logic";
import {
  HERO_COPY,
  HERO_SLIDES,
  MAX_FRAME_DT_MS,
  SLIDE_DURATION_MS,
  advanceHeroSlideshow,
  computeSlideProgressPercent,
  goToHeroSlide,
  resolveInitialHeroPaused,
  shouldRunHeroSlideshow,
  type HeroSlideshowState,
} from "@/lib/hero-data";
import "./hero-section.css";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

export function HeroSection() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [documentHidden, setDocumentHidden] = useState(false);
  const [isInViewport, setIsInViewport] = useState(true);
  const [failedSlides, setFailedSlides] = useState<
    Partial<Record<string, boolean>>
  >({});

  const heroSectionRef = useRef<HTMLElement | null>(null);
  const slideshowRef = useRef<HeroSlideshowState>({
    currentIndex: 0,
    elapsedMs: 0,
  });
  const fillRefs = useRef<Array<HTMLSpanElement | null>>([]);

  const syncBarFills = useCallback((activeIdx: number, elapsedMs: number) => {
    for (let i = 0; i < HERO_SLIDES.length; i += 1) {
      const fill = fillRefs.current[i];
      if (!fill) continue;
      const pct = computeSlideProgressPercent(
        i,
        activeIdx,
        elapsedMs,
        SLIDE_DURATION_MS,
      );
      fill.style.transform = `scaleX(${pct / 100})`;
    }
  }, []);

  // Sincroniza prefers-reduced-motion al montar y en vivo ante cambios de matchMedia (RF-7, CL-2)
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

  // Pausa automática cuando la pestaña queda oculta sin sobreescribir pausa manual (RF-7, CL-3)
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

  // Pausa el bucle rAF del Hero cuando sale del viewport para no competir con el scroll suave
  useEffect(() => {
    const node = heroSectionRef.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        if (entry) {
          setIsInViewport(entry.isIntersecting);
        }
      },
      { threshold: 0 },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Inicializa el ancho de las barras de progreso al montar
  useEffect(() => {
    syncBarFills(
      slideshowRef.current.currentIndex,
      slideshowRef.current.elapsedMs,
    );
  }, [syncBarFills]);

  // Bucle requestAnimationFrame para avance suave del carrusel (RF-6, RNF-4)
  useEffect(() => {
    if (!isInViewport || !shouldRunHeroSlideshow({ isPaused, documentHidden })) {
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
        HERO_SLIDES.length,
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
          fill.style.transform = `scaleX(${pct / 100})`;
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
  }, [isInViewport, isPaused, documentHidden, syncBarFills]);

  const handleSelectSlide = (index: number) => {
    const next = goToHeroSlide(index, HERO_SLIDES.length);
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

  return (
    <section
      ref={heroSectionRef}
      className="hero panelios-hero"
      data-home-section="hero"
      data-navbar-hero="true"
      data-reduced-motion={prefersReducedMotion ? "true" : "false"}
      aria-label="Portada principal"
    >
      {/* Auto-changing 6-photo slideshow */}
      <div className="hero-slides" aria-hidden="true">
        {HERO_SLIDES.map((slide, index) => {
          const hasImageError = Boolean(failedSlides[slide.id]);
          return (
            <div
              key={slide.id}
              className={index === currentIndex ? "slide active" : "slide"}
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

      {/* Lower-Aligned Hero Copy (Left) + Primary Cotizar CTA & Slideshow Controls (Bottom-Right) */}
      <div className="hero-body" id="inicio">
        <div className="hero-copy">
          <RevealText
            as="h1"
            className="hero-title"
            immediate
            baseDelayMs={HERO_CASCADE_DELAYS_MS.heading}
            segments={[
              { text: HERO_COPY.titlePrefix },
              {
                text: HERO_COPY.titleAccent,
                className: "oasis-accent",
                atomic: true,
              },
              { text: HERO_COPY.titleSuffix },
            ]}
          />

          <ScrollReveal
            as="p"
            className="hero-subtitle"
            variant="text"
            immediate
            delayMs={HERO_CASCADE_DELAYS_MS.subtitle}
          >
            {HERO_COPY.subtitle}
          </ScrollReveal>
        </div>

        <div className="hero-right-corner">
          <ScrollReveal
            as="div"
            className="hero-cta-reveal"
            variant="cta"
            immediate
            delayMs={HERO_CASCADE_DELAYS_MS.cta}
          >
            <Link href={HERO_COPY.cta.href} className="btn-primary">
              <span>{HERO_COPY.cta.label}</span>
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
            as="div"
            className="hero-controls-reveal"
            variant="cta"
            immediate
            delayMs={HERO_CASCADE_DELAYS_MS.controls}
          >
            <div
              className="slide-controls"
              aria-label="Control de galería de fondo"
            >
              <div className="slide-dots">
                {HERO_SLIDES.map((slide, index) => (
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
