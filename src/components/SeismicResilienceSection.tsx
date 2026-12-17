"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { RevealText } from "@/components/RevealText";
import { ScrollReveal } from "@/components/ScrollReveal";
import { SeismicCanvasStage } from "@/components/SeismicCanvasStage";
import { HOME_SEISMIC_RESILIENCE } from "@/lib/home-data";
import { SECTION_CASCADE_DELAYS_MS } from "@/lib/reveal-logic";
import "./seismic-resilience-section.css";

export interface SeismicResilienceSectionProps {
  readonly className?: string;
}

/**
 * Sección #resiliencia de Inicio (Spec 005 T8 + Spec 010 RF-18, RF-19):
 * Superficie clara fija #ffffff con encabezado antisísmico editorial, maqueta isométrica 2.5D
 * limpia en <canvas> (sin descripciones ni controles internos), fila .specs-row de
 * 3 especificaciones arquitectónicas y banda .statement-band original hacia /cotizador.
 */
export function SeismicResilienceSection({
  className,
}: SeismicResilienceSectionProps = {}) {
  const { heading, subtitle, specs, closing } = HOME_SEISMIC_RESILIENCE;
  const headingAccentWord = "antisísmica";
  const headingAccentIndex = heading.indexOf(headingAccentWord);
  const highlightIndex = closing.phrase.indexOf(closing.highlight);

  const rootClassName = className
    ? `home-section home-resilience-section ${className}`
    : "home-section home-resilience-section";

  return (
    <section
      id="resiliencia"
      data-home-section="resilience"
      className={rootClassName}
      aria-labelledby="resiliencia-heading"
    >
      <div className="home-container sw-resilience-container">
        <header className="sw-resilience-header">
          <RevealText
            as="h2"
            id="resiliencia-heading"
            className="home-heading sw-resilience-heading"
            baseDelayMs={SECTION_CASCADE_DELAYS_MS.headingSolo}
            segments={
              headingAccentIndex >= 0
                ? [
                    { text: heading.slice(0, headingAccentIndex) },
                    {
                      text: headingAccentWord,
                      className: "sw-resilience-accent",
                      atomic: true,
                    },
                    {
                      text: heading.slice(
                        headingAccentIndex + headingAccentWord.length,
                      ),
                    },
                  ]
                : [{ text: heading }]
            }
          />
          <ScrollReveal
            as="p"
            className="sw-resilience-subtitle"
            variant="text"
            delayMs={SECTION_CASCADE_DELAYS_MS.subtitle}
          >
            {subtitle}
          </ScrollReveal>
        </header>

        <ScrollReveal
          className="sw-resilience-stage"
          variant="card"
          delayMs={SECTION_CASCADE_DELAYS_MS.cards}
        >
          <SeismicCanvasStage />
        </ScrollReveal>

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
