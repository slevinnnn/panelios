"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { RevealText } from "@/components/RevealText";
import { ScrollReveal } from "@/components/ScrollReveal";
import { HERO_CASCADE_DELAYS_MS } from "@/lib/reveal-logic";
import { NOSOTROS_HERO } from "@/lib/nosotros-data";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

export function NosotrosHero() {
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
      className="sw-about-hero"
      data-navbar-dark-section="true"
      data-nosotros-hero="true"
      data-reduced-motion={prefersReducedMotion ? "true" : "false"}
      aria-label="Portada Nosotros Panelios"
    >
      <div
        className="sw-about-hero-media"
        data-image-fallback={imageError ? "true" : "false"}
      >
        {!imageError ? (
          <img
            src={NOSOTROS_HERO.imageSrc}
            alt={NOSOTROS_HERO.imageAlt}
            className="sw-about-hero-img"
            loading="eager"
            decoding="async"
            onError={() => setImageError(true)}
          />
        ) : (
          <div className="sw-about-hero-fallback" aria-hidden="true" />
        )}
      </div>

      <div className="sw-about-hero-scrim" aria-hidden="true" />

      <div className="sw-about-hero-body" id="nosotros-inicio">
        <div className="sw-about-hero-copy">
          <RevealText
            as="h1"
            className="sw-about-hero-title"
            immediate
            baseDelayMs={HERO_CASCADE_DELAYS_MS.heading}
            text={NOSOTROS_HERO.headline}
          />

          <ScrollReveal
            as="p"
            className="sw-about-hero-subtitle"
            variant="text"
            immediate
            delayMs={HERO_CASCADE_DELAYS_MS.subtitle}
          >
            {NOSOTROS_HERO.subtitle}
          </ScrollReveal>
        </div>

        <ScrollReveal
          as="div"
          className="hero-right-corner sw-about-hero-cta-wrap"
          variant="cta"
          immediate
          delayMs={HERO_CASCADE_DELAYS_MS.cta}
        >
          <Link href={NOSOTROS_HERO.cta.href} className="sw-about-hero-cta">
            <span>{NOSOTROS_HERO.cta.label}</span>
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
