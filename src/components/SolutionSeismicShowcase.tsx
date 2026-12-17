import { RevealText } from "@/components/RevealText";
import { ScrollReveal } from "@/components/ScrollReveal";
import { SECTION_CASCADE_DELAYS_MS } from "@/lib/reveal-logic";
import type { SolutionSeismicShowcase } from "@/lib/solutions-data";

export interface SolutionSeismicShowcaseProps {
  readonly showcase: SolutionSeismicShowcase;
}

export function SolutionSeismicShowcaseSection({
  showcase,
}: SolutionSeismicShowcaseProps) {
  return (
    <section
      className="solution-seismic-section"
      data-solution-section="seismic"
      data-seismic-feature="grado-9-plus"
      aria-labelledby="solution-seismic-heading"
    >
      <div className="solution-section-header">
        <RevealText
          as="h2"
          id="solution-seismic-heading"
          className="section-heading"
          text={showcase.heading}
          baseDelayMs={SECTION_CASCADE_DELAYS_MS.headingSolo}
        />
        <ScrollReveal
          as="p"
          className="section-prose solution-section-intro"
          variant="text"
          delayMs={SECTION_CASCADE_DELAYS_MS.subtitle}
        >
          {showcase.summary}
        </ScrollReveal>
      </div>

      {/* Inspirado en Rebuild Process + Why Choose Us: gran tarjeta fotográfica + bloque arquitectónico 9+ + 2 detalles reales */}
      <div className="solution-seismic-hero-grid">
        <ScrollReveal
          className="solution-seismic-hero-media"
          variant="card"
          delayMs={SECTION_CASCADE_DELAYS_MS.cards}
          staggerIndex={0}
        >
          <img
            src={showcase.heroImageSrc}
            alt={showcase.heroImageAlt}
            className="solution-seismic-hero-img"
            loading="lazy"
          />
        </ScrollReveal>

        <ScrollReveal
          className="solution-seismic-dark-card"
          variant="card"
          delayMs={SECTION_CASCADE_DELAYS_MS.cards}
          staggerIndex={1}
        >
          <div className="solution-seismic-dark-top">
            <span className="solution-seismic-dark-figure tabular-num">
              {showcase.figure}
            </span>
            <span className="solution-seismic-dark-label">
              Resistencia estructural certificada
            </span>
          </div>

          <p className="solution-seismic-dark-copy">
            Cada anclaje trabaja unido a la estructura portante de tu techo para soportar movimientos sísmicos grado 9+ y vientos intensos sin soltarse ni filtrar agua.
          </p>

          <ul
            className="solution-seismic-dark-specs"
            aria-label="Especificaciones de anclaje antisísmico"
          >
            {showcase.specs.map((specLabel) => (
              <li key={specLabel} className="solution-seismic-dark-spec">
                {specLabel}
              </li>
            ))}
          </ul>
        </ScrollReveal>
      </div>

      {/* 2 bloques fotográficos amplios de detalle constructivo (teja chilena y techo de zinc) */}
      <div className="solution-seismic-details-grid">
        {showcase.cards.slice(0, 2).map((card, index) => (
          <ScrollReveal
            key={card.id}
            as="article"
            className="solution-seismic-detail-card"
            variant="card"
            delayMs={SECTION_CASCADE_DELAYS_MS.standaloneBlock}
            staggerIndex={index}
          >
            <div className="solution-seismic-detail-media">
              <img
                src={card.imageSrc}
                alt={card.imageAlt}
                className="solution-seismic-detail-img"
                loading="lazy"
              />
            </div>

            <div className="solution-seismic-detail-body">
              <span className="solution-seismic-detail-code tabular-num">
                {card.code}
              </span>
              <h3 className="solution-seismic-detail-title">{card.title}</h3>
              <p className="solution-seismic-detail-copy">{card.description}</p>
            </div>
          </ScrollReveal>
        ))}
      </div>
    </section>
  );
}
