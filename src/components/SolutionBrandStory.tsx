"use client";

import { useId } from "react";
import { motion, type MotionValue } from "motion/react";
import { GhostFibers } from "@/components/GhostFibers";
import { MaskedBrandHeadline } from "@/components/MaskedBrandHeadline";
import { ScrollReveal } from "@/components/ScrollReveal";
import {
  REVEAL_BLOCK_STAGGER_MS,
  SECTION_CASCADE_DELAYS_MS,
} from "@/lib/reveal-logic";
import type {
  BrandStoryShapeVariant,
  SolutionBrandStorySpec,
} from "@/lib/solutions-data";
import "./solution-brand-story.css";

export interface SolutionBrandStoryProps {
  readonly story: SolutionBrandStorySpec;
  /** Activo en desktop cuando el riel sticky 2.5D -> zoom-out aterriza 1:1 en esta cabecera. */
  readonly zoomCoupled?: boolean;
  /** MotionValue que releva 0 -> 1 en el instante exacto del aterrizaje sticky. */
  readonly coupledHeaderOpacity?: MotionValue<number>;
  /** Cuando es false, el fondo GhostFibers lo provee la capa sticky de la transición (1 solo WebGL2). */
  readonly renderFibers?: boolean;
}

interface PebbleShapeGeometry {
  /** Normalized [0..1] closed Bézier path for clipPathUnits="objectBoundingBox". */
  readonly clipPathD: string;
  /** Offset hairline contour path in viewBox="0 0 100 100" that peeks out asymmetrically. */
  readonly strokePathD: string;
}

const PEBBLE_SHAPES: Readonly<Record<BrandStoryShapeVariant, PebbleShapeGeometry>> = {
  "pebble-a": {
    clipPathD:
      "M 0.48 0.03 C 0.76 0.02, 0.97 0.16, 0.97 0.41 C 0.97 0.67, 0.77 0.96, 0.50 0.97 C 0.27 0.98, 0.14 0.77, 0.07 0.56 C 0.01 0.36, 0.02 0.19, 0.16 0.10 C 0.25 0.04, 0.36 0.03, 0.48 0.03 Z",
    strokePathD:
      "M 40 7 C 66 3, 92 22, 95 49 C 98 73, 78 96, 49 95 C 24 94, 4 74, 4 49 C 4 27, 16 11, 40 7 Z",
  },
  "pebble-b": {
    clipPathD:
      "M 0.40 0.04 C 0.63 0.03, 0.86 0.22, 0.95 0.46 C 1.01 0.64, 0.94 0.81, 0.74 0.88 C 0.52 0.96, 0.26 0.99, 0.13 0.86 C 0.01 0.74, 0.02 0.46, 0.11 0.26 C 0.18 0.10, 0.27 0.04, 0.40 0.04 Z",
    strokePathD:
      "M 52 6 C 78 9, 95 30, 93 56 C 91 81, 69 97, 45 96 C 23 95, 7 78, 8 53 C 9 28, 26 3, 52 6 Z",
  },
  "pebble-c": {
    clipPathD:
      "M 0.36 0.08 C 0.59 0.03, 0.88 0.16, 0.96 0.39 C 1.01 0.56, 0.91 0.77, 0.70 0.89 C 0.49 1.00, 0.22 0.97, 0.10 0.80 C 0.00 0.66, 0.02 0.41, 0.12 0.24 C 0.19 0.13, 0.26 0.10, 0.36 0.08 Z",
    strokePathD:
      "M 44 3 C 71 2, 92 18, 94 43 C 96 67, 79 93, 52 96 C 27 99, 7 82, 5 57 C 3 31, 18 4, 44 3 Z",
  },
  "pebble-d": {
    clipPathD:
      "M 0.54 0.05 C 0.80 0.02, 0.98 0.19, 0.97 0.44 C 0.96 0.70, 0.74 0.92, 0.48 0.96 C 0.25 0.99, 0.14 0.83, 0.07 0.63 C 0.01 0.44, 0.04 0.24, 0.21 0.13 C 0.31 0.07, 0.42 0.06, 0.54 0.05 Z",
    strokePathD:
      "M 48 4 C 74 6, 94 26, 94 52 C 94 76, 73 97, 46 95 C 21 93, 4 72, 6 47 C 8 22, 24 2, 48 4 Z",
  },
};

export function SolutionBrandStory({
  story,
  zoomCoupled = false,
  coupledHeaderOpacity,
  renderFibers = true,
}: SolutionBrandStoryProps) {
  const uid = useId().replace(/:/g, "");
  const headingId = `solution-brand-story-heading-${uid}`;

  return (
    <section
      id={story.anchorId}
      className={`solution-brand-story-section${
        zoomCoupled ? " is-zoom-coupled" : ""
      }`}
      data-solution-section="brand-story"
      data-anchor-offset={zoomCoupled ? "0" : undefined}
      aria-labelledby={headingId}
    >
      {/* Definiciones SVG compartidas para las 4 siluetas orgánicas tipo piedra de río */}
      <svg
        className="solution-brand-story-defs"
        width="0"
        height="0"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          {(
            Object.entries(PEBBLE_SHAPES) as [
              BrandStoryShapeVariant,
              PebbleShapeGeometry,
            ][]
          ).map(([variant, shape]) => (
            <clipPath
              key={variant}
              id={`brand-story-clip-${uid}-${variant}`}
              clipPathUnits="objectBoundingBox"
            >
              <path d={shape.clipPathD} />
            </clipPath>
          ))}
        </defs>
      </svg>

      {/* Cabecera editorial estilo ClearPath (acoplada 1:1 al zoom-out en desktop o masked line-reveal en móvil) */}
      <motion.div
        className="solution-brand-story-header-slot"
        style={
          zoomCoupled && coupledHeaderOpacity
            ? { opacity: coupledHeaderOpacity }
            : undefined
        }
      >
        {renderFibers ? (
          <div
            className="solution-brand-story-fibers-backdrop is-visible"
            data-brand-story-fibers="visible"
            aria-hidden="true"
          >
            <GhostFibers
              className="solution-brand-story-fibers-canvas"
              glowColor="#85ced1"
              lineColor="#81bfc2"
              secondaryColor="#a7f0f3"
              layers={1}
              twist={1.5}
              threads={54}
              particles={0.15}
              sparkle={0.35}
              foldGlow={1.5}
              glow={0.6}
              depthOfField={0.6}
              flow={0.05}
              volume={0.3}
              lightMode={true}
              vignette={0.35}
              intro={false}
            />
          </div>
        ) : null}

        <div className="solution-brand-story-header">

          <div className="solution-brand-story-top">
            {zoomCoupled ? (
              <h2
                id={headingId}
                className="solution-brand-story-display"
                data-masked-headline="apple-zoom-out"
              >
                <span className="solution-brand-story-accent">
                  {story.headingAccent}
                </span>
                <span className="solution-brand-story-primary">
                  {story.headingPrimaryAlignPrefix ? (
                    <span
                      className="solution-brand-story-align-spacer"
                      aria-hidden="true"
                    >
                      {story.headingPrimaryAlignPrefix}
                    </span>
                  ) : null}
                  <span>{story.headingPrimary}</span>
                </span>
              </h2>
            ) : (
              <MaskedBrandHeadline
                id={headingId}
                headingAccent={story.headingAccent}
                headingPrimary={story.headingPrimary}
                headingPrimaryAlignPrefix={story.headingPrimaryAlignPrefix}
              />
            )}

            {zoomCoupled ? (
              <p className="solution-brand-story-side-note">{story.sideNote}</p>
            ) : (
              <ScrollReveal
                as="p"
                className="solution-brand-story-side-note"
                variant="text"
                delayMs={SECTION_CASCADE_DELAYS_MS.subtitle}
              >
                {story.sideNote}
              </ScrollReveal>
            )}
          </div>

          <div className="solution-brand-story-intro">
            {zoomCoupled ? (
              <>
                <p className="solution-brand-story-eyebrow">{story.eyebrow}</p>
                <p className="solution-brand-story-lead">
                  {story.leadParagraph}
                </p>
              </>
            ) : (
              <>
                <ScrollReveal
                  as="p"
                  className="solution-brand-story-eyebrow"
                  variant="text"
                  delayMs={SECTION_CASCADE_DELAYS_MS.subtitle}
                >
                  {story.eyebrow}
                </ScrollReveal>

                <ScrollReveal
                  as="p"
                  className="solution-brand-story-lead"
                  variant="text"
                  delayMs={SECTION_CASCADE_DELAYS_MS.subtitle}
                >
                  {story.leadParagraph}
                </ScrollReveal>
              </>
            )}
          </div>
        </div>
      </motion.div>

      {/* Grilla editorial 2×2 de 4 pilares con silueta orgánica + contorno 1px desplazado */}
      <ul className="solution-brand-story-grid" role="list">
        {story.cards.map((card, index) => {
          const shape = PEBBLE_SHAPES[card.shapeVariant];
          const clipId = `brand-story-clip-${uid}-${card.shapeVariant}`;

          return (
            <li key={card.id} className="solution-brand-story-grid-item">
              <ScrollReveal
                as="article"
                className="solution-brand-story-card"
                variant="card"
                delayMs={
                  SECTION_CASCADE_DELAYS_MS.standaloneBlock +
                  (index % 2) * REVEAL_BLOCK_STAGGER_MS
                }
              >
                <div
                  className={`solution-brand-story-art is-${card.shapeVariant}`}
                >
                  {/* Contorno fino 1px desplazado detrás de la silueta */}
                  <svg
                    className="solution-brand-story-stroke"
                    viewBox="0 0 100 100"
                    fill="none"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                    focusable="false"
                  >
                    <path
                      d={shape.strokePathD}
                      stroke="#2a7d81"
                      strokeOpacity="0.28"
                      strokeWidth="1.15"
                      vectorEffect="non-scaling-stroke"
                    />
                  </svg>

                  {/* Fotografía recortada en silueta orgánica + grano analógico sutil */}
                  <div
                    className="solution-brand-story-mask"
                    style={{ clipPath: `url(#${clipId})` }}
                  >
                    <img
                      src={card.imageSrc}
                      alt={card.imageAlt}
                      className="solution-brand-story-photo"
                      loading="lazy"
                      decoding="async"
                    />
                    <span
                      className="solution-brand-story-grain"
                      aria-hidden="true"
                    />
                  </div>
                </div>

                <div className="solution-brand-story-copy">
                  <h3 className="solution-brand-story-card-title">
                    {card.title}
                  </h3>
                  <p className="solution-brand-story-card-desc">
                    {card.description}
                  </p>
                </div>
              </ScrollReveal>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
