"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePanelWattsLabel } from "@/components/PanelWattsContext";
import { RevealText } from "@/components/RevealText";
import { ScrollReveal } from "@/components/ScrollReveal";
import { HERO_CASCADE_DELAYS_MS } from "@/lib/reveal-logic";
import { TECNOLOGIAS_HERO } from "@/lib/tecnologias-data";
import "./tecnologias.css";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

export function TecnologiasHero() {
  const panelWattsLabel = usePanelWattsLabel();
  const [imageError, setImageError] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return;
    }

    const mediaQuery = window.matchMedia(REDUCED_MOTION_QUERY);
    setPrefersReducedMotion(Boolean(mediaQuery.matches));

    const handleChange = (event: MediaQueryListEvent) => {
      setPrefersReducedMotion(event.matches);
    };

    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", handleChange);
      return () => {
        mediaQuery.removeEventListener("change", handleChange);
      };
    }

    if (typeof mediaQuery.addListener === "function") {
      mediaQuery.addListener(handleChange);
      return () => {
        mediaQuery.removeListener(handleChange);
      };
    }

    return undefined;
  }, []);

  return (
    <section
      className="sw-tech-hero"
      data-tecnologias-hero="true"
      data-reduced-motion={prefersReducedMotion ? "true" : "false"}
      aria-label="Portada de Tecnologías Panelios"
    >
      <div
        className="sw-tech-hero-media"
        data-image-fallback={imageError ? "true" : "false"}
      >
        {!imageError ? (
          <img
            src={TECNOLOGIAS_HERO.imageSrc}
            alt={TECNOLOGIAS_HERO.imageAlt}
            className="sw-tech-hero-img"
            loading="eager"
            decoding="async"
            onError={() => setImageError(true)}
          />
        ) : (
          <div className="sw-tech-hero-fallback" aria-hidden="true">
            <div className="sw-tech-hero-fallback-badge">
              Ecosistema fotovoltaico Panelios · {panelWattsLabel} + Huawei SUN2000 + LUNA2000
            </div>
          </div>
        )}
      </div>

      <div className="sw-tech-hero-veil" aria-hidden="true" />

      <div className="sw-tech-hero-body" id="tecnologias-inicio">
        <div className="sw-tech-hero-copy">
          <RevealText
            as="h1"
            className="sw-tech-hero-title"
            immediate
            baseDelayMs={HERO_CASCADE_DELAYS_MS.heading}
            text={TECNOLOGIAS_HERO.headline}
          />

          <ScrollReveal
            as="p"
            className="sw-tech-hero-subtitle"
            variant="text"
            immediate
            delayMs={HERO_CASCADE_DELAYS_MS.subtitle}
          >
            {TECNOLOGIAS_HERO.subtitle}
          </ScrollReveal>
        </div>

        <ScrollReveal
          as="div"
          className="hero-right-corner sw-tech-hero-cta-wrap"
          variant="cta"
          immediate
          delayMs={HERO_CASCADE_DELAYS_MS.cta}
        >
          <Link href={TECNOLOGIAS_HERO.cta.href} className="sw-tech-hero-cta">
            <span>{TECNOLOGIAS_HERO.cta.label}</span>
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
      </div>
    </section>
  );
}
