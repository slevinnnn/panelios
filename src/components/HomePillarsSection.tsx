"use client";

import { useState, type ComponentType } from "react";
import {
  BatteryCharging,
  PlugZap,
  ShieldCheck,
  TrendingDown,
  type LucideProps,
} from "lucide-react";
import {
  HOME_PILLARS,
  type HomePillarIconId,
  type HomePillarId,
} from "@/lib/home-data";
import { RevealText } from "@/components/RevealText";
import { ScrollReveal } from "@/components/ScrollReveal";
import { SECTION_CASCADE_DELAYS_MS } from "@/lib/reveal-logic";
import "./home-pillars-section.css";

const PILLAR_ICONS: Record<HomePillarIconId, ComponentType<LucideProps>> = {
  ahorro: TrendingDown,
  resiliencia: ShieldCheck,
  respaldo: BatteryCharging,
  movilidad: PlugZap,
};

export function HomePillarsSection() {
  const [failedImages, setFailedImages] = useState<
    Partial<Record<HomePillarId, boolean>>
  >({});

  const handleImageError = (id: HomePillarId) => {
    setFailedImages((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  };

  return (
    <section
      id="pilares"
      data-home-section="pillars"
      className="home-section home-pillars-section"
      aria-labelledby="pilares-heading"
    >
      <div className="home-container sw-pillars-container">
        <RevealText
          as="h2"
          id="pilares-heading"
          className="home-heading sw-pillars-heading"
          text={HOME_PILLARS.heading}
          baseDelayMs={SECTION_CASCADE_DELAYS_MS.headingSolo}
        />

        <ul className="sw-pillars-grid">
          {HOME_PILLARS.items.map((item, index) => {
            const Icon = PILLAR_ICONS[item.iconId];
            const hasImageError = Boolean(failedImages[item.id]);

            return (
              <li
                key={item.id}
                className="sw-pillar-card"
                data-pillar-id={item.id}
              >
                <ScrollReveal
                  variant="card"
                  delayMs={SECTION_CASCADE_DELAYS_MS.cards}
                  staggerIndex={index}
                >
                  <div
                    className="sw-pillar-media"
                    data-image-fallback={hasImageError ? "true" : "false"}
                  >
                    {!hasImageError && (
                      <img
                        src={item.imageSrc}
                        alt=""
                        className="sw-pillar-image"
                        loading="lazy"
                        onError={() => handleImageError(item.id)}
                      />
                    )}
                    <span className="sw-pillar-veil" aria-hidden="true" />
                    <span className="sw-pillar-icon" aria-hidden="true">
                      <Icon
                        size={56}
                        strokeWidth={1.75}
                        color="#ffffff"
                        aria-hidden="true"
                        focusable="false"
                      />
                    </span>
                  </div>
                </ScrollReveal>
                <ScrollReveal
                  as="p"
                  className="sw-pillar-description"
                  variant="text"
                  delayMs={SECTION_CASCADE_DELAYS_MS.cards}
                  staggerIndex={index}
                >
                  {item.description}
                </ScrollReveal>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
