import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { RevealText } from "@/components/RevealText";
import { ScrollReveal } from "@/components/ScrollReveal";
import { SolutionCanvasStage } from "@/components/SolutionCanvasStage";
import { SolutionCrossCarousel } from "@/components/SolutionCrossCarousel";
import { SolutionEnergyFlowCards } from "@/components/SolutionEnergyFlowCards";
import { SolutionFaqAccordion } from "@/components/SolutionFaqAccordion";
import { SolutionHero } from "@/components/SolutionHero";
import { SolutionIncludesBento } from "@/components/SolutionIncludesBento";
import { SolutionInstallSteps } from "@/components/SolutionInstallSteps";
import { SolutionSeismicShowcaseSection } from "@/components/SolutionSeismicShowcase";
import { SolutionStageBrandTransition } from "@/components/SolutionStageBrandTransition";
import { SECTION_CASCADE_DELAYS_MS } from "@/lib/reveal-logic";
import type { SolutionKey } from "@/lib/solutions-canvas-logic";
import {
  getOtherSolutions,
  getSolutionByKey,
} from "@/lib/solutions-data";
import "./solution-detail-page.css";

export interface SolutionDetailPageProps {
  readonly solutionKey: SolutionKey;
}

export function SolutionDetailPage({ solutionKey }: SolutionDetailPageProps) {
  const spec = getSolutionByKey(solutionKey);
  const otherSolutions = getOtherSolutions(solutionKey);

  return (
    <div className="solution-detail-shell" data-solution-page={spec.id}>
      <Navbar variant="hero" />

      <main className="solution-detail-main">
        {/* 1. Portada Hero full-bleed con carrusel de 3 fotografías aprobadas */}
        <SolutionHero spec={spec} />

        {/* Secciones sobre superficie clara #ffffff con revelaciones Openbrief */}
        <div className="solution-detail-body">
          <div className="solution-detail-container">
            {/* 2. Cómo funciona — React Bits features-16 nativo con corriente continua de luz */}
            <section
              className="solution-overview-section"
              data-solution-section="overview"
              aria-labelledby="solution-overview-heading"
            >
              <div className="solution-overview-header">
                <RevealText
                  as="h2"
                  id="solution-overview-heading"
                  className="section-heading"
                  text="Cómo funciona"
                  baseDelayMs={SECTION_CASCADE_DELAYS_MS.headingSolo}
                />
                <ScrollReveal
                  as="p"
                  className="section-prose solution-overview-summary"
                  variant="text"
                  delayMs={SECTION_CASCADE_DELAYS_MS.subtitle}
                >
                  {spec.summary}
                </ScrollReveal>
              </div>

              <SolutionEnergyFlowCards
                solutionKey={spec.id}
                shortTitle={spec.shortTitle}
                cards={spec.energyFlow}
                highlights={spec.highlights}
              />
            </section>

            {/* 3 + 3.5. Maqueta isométrica 2.5D y, si existe brandStory, puente Apple-style Zoom-Out */}
            {spec.brandStory ? (
              <SolutionStageBrandTransition
                solutionId={spec.id}
                stageTitle={spec.stageTitle}
                stageAriaLabel={spec.stageAriaLabel}
                brandStory={spec.brandStory}
              />
            ) : (
              <section
                className="solution-stage-section"
                data-solution-section="stage"
                aria-labelledby="solution-stage-heading"
              >
                <RevealText
                  as="h2"
                  id="solution-stage-heading"
                  className="form-section-title flow-stage-title"
                  text={spec.stageTitle}
                  baseDelayMs={SECTION_CASCADE_DELAYS_MS.headingSolo}
                />
                <ScrollReveal
                  className="flow-canvas-grid"
                  variant="card"
                  delayMs={SECTION_CASCADE_DELAYS_MS.cards}
                >
                  <SolutionCanvasStage
                    solution={spec.id}
                    ariaLabel={spec.stageAriaLabel}
                  />
                </ScrollReveal>
              </section>
            )}

            {/* 4. Qué incluye tu instalación — Bento 5 bloques con count-up desde 0 */}
            <SolutionIncludesBento includes={spec.includes} />

            {/* 5. Sección amplia Sistema de Anclaje Antisísmico Grado 9+ estilo Rebuild */}
            <SolutionSeismicShowcaseSection showcase={spec.seismicShowcase} />

            {/* 6. Tu casa solar en 4 pasos — Patrón Rebuild foto + acordeón + rotación 10 s */}
            <SolutionInstallSteps
              solutionKey={spec.id}
              steps={spec.installSteps}
            />

            {/* 7. Preguntas frecuentes editoriales */}
            <SolutionFaqAccordion
              solutionKey={spec.id}
              shortTitle={spec.shortTitle}
              items={spec.faqs}
            />

            {/* 8. Explora otras soluciones — React Bits CircularCarousel 3D */}
            <SolutionCrossCarousel otherSolutions={otherSolutions} />
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
