"use client";

import { useMemo } from "react";
import Link from "next/link";
import CircularCarousel from "@/components/CircularCarousel";
import type { CircularCarouselItem } from "@/components/CircularCarousel";
import { usePageTransition } from "@/components/PageTransitionProvider";
import { RevealText } from "@/components/RevealText";
import { ScrollReveal } from "@/components/ScrollReveal";
import { SECTION_CASCADE_DELAYS_MS } from "@/lib/reveal-logic";
import type { SolutionDetailSpec } from "@/lib/solutions-data";

export interface SolutionCrossCarouselProps {
  readonly otherSolutions: readonly [SolutionDetailSpec, SolutionDetailSpec];
}

interface SolutionCarouselEntry extends CircularCarouselItem {
  readonly solutionHref: string;
  readonly solutionId: SolutionDetailSpec["id"];
}

export function SolutionCrossCarousel({
  otherSolutions,
}: SolutionCrossCarouselProps) {
  const pageTransition = usePageTransition();

  const carouselItems = useMemo<SolutionCarouselEntry[]>(() => {
    const [first, second] = otherSolutions;
    const firstAll = [...first.hero.slides, ...first.carouselExtraSlides];
    const secondAll = [...second.hero.slides, ...second.carouselExtraSlides];
    const entries: SolutionCarouselEntry[] = [];

    for (let i = 0; i < 5; i += 1) {
      const a = firstAll[i];
      const b = secondAll[i];
      if (a) {
        entries.push({
          src: a.src,
          alt: a.alt,
          title: first.shortTitle,
          solutionHref: first.href,
          solutionId: first.id,
        });
      }
      if (b) {
        entries.push({
          src: b.src,
          alt: b.alt,
          title: second.shortTitle,
          solutionHref: second.href,
          solutionId: second.id,
        });
      }
    }

    return entries;
  }, [otherSolutions]);

  const handleItemClick = (_item: CircularCarouselItem, index: number) => {
    const target = carouselItems[index];
    if (!target || typeof window === "undefined") return;
    if (pageTransition) {
      pageTransition.navigateTo(target.solutionHref);
      return;
    }
    window.location.assign(target.solutionHref);
  };

  return (
    <section
      className="solution-cross-section"
      data-solution-section="cross-nav"
      aria-labelledby="solution-cross-heading"
    >
      <div className="solution-cross-header">
        <RevealText
          as="h2"
          id="solution-cross-heading"
          className="section-heading solution-cross-heading"
          text="Explora otras soluciones"
          baseDelayMs={SECTION_CASCADE_DELAYS_MS.headingSolo}
        />
        <ScrollReveal
          as="p"
          className="section-prose solution-section-intro"
          variant="text"
          delayMs={SECTION_CASCADE_DELAYS_MS.subtitle}
        >
          Haz clic en cualquier fotografía para conocer otra arquitectura solar para tu hogar.
        </ScrollReveal>
      </div>

      {/* Carrusel circular 3D hacia afuera a pantalla completa sobre blanco */}
      <ScrollReveal
        className="solution-carousel-stage"
        variant="card"
        delayMs={SECTION_CASCADE_DELAYS_MS.cards}
      >
        <CircularCarousel
          items={carouselItems}
          preset="cylinder"
          intro="none"
          cardWidth={340}
          aspectRatio={16 / 10}
          gap={26}
          tilt={-4}
          perspective={2400}
          autoplay="drift"
          speed={10}
          draggable
          snap={false}
          pauseOnHover
          focusOnClick={false}
          fadeColor="#ffffff"
          depthFade={0.42}
          innerShade={0.72}
          cornerRadius={22}
          captions={false}
          onItemClick={handleItemClick}
          className="solution-circular-carousel"
        />
      </ScrollReveal>

      {/* Enlaces semánticos accesibles para lectores de pantalla y teclado */}
      <nav
        className="solution-cross-sr-links"
        aria-label="Acceso directo a otras soluciones solares"
      >
        {otherSolutions.map((other) => (
          <Link
            key={other.id}
            href={other.href}
            className="solution-cross-sr-link"
          >
            {other.title}
          </Link>
        ))}
      </nav>
    </section>
  );
}
