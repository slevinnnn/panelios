"use client";

import type { PointerEvent } from "react";
import {
  BatteryCharging,
  Cpu,
  DollarSign,
  ShieldCheck,
  Sun,
  Zap,
} from "lucide-react";
import { ScrollReveal } from "@/components/ScrollReveal";
import { SECTION_CASCADE_DELAYS_MS } from "@/lib/reveal-logic";
import type { SolutionKey } from "@/lib/solutions-canvas-logic";
import type {
  EnergyFlowIconId,
  SolutionEnergyFlowCard,
} from "@/lib/solutions-data";
import "./solution-energy-flow-cards.css";

export interface SolutionEnergyFlowCardsProps {
  readonly solutionKey: SolutionKey;
  readonly shortTitle: string;
  readonly cards: readonly [
    SolutionEnergyFlowCard,
    SolutionEnergyFlowCard,
    SolutionEnergyFlowCard,
  ];
  readonly highlights: readonly [string, string, string];
}

function renderFlowIcon(iconId: EnergyFlowIconId) {
  switch (iconId) {
    case "sun":
      return <Sun size={20} strokeWidth={1.85} aria-hidden="true" />;
    case "cpu":
      return <Cpu size={20} strokeWidth={1.85} aria-hidden="true" />;
    case "dollar":
      return <DollarSign size={20} strokeWidth={2} aria-hidden="true" />;
    case "zap":
      return <Zap size={20} strokeWidth={1.85} aria-hidden="true" />;
    case "battery":
      return <BatteryCharging size={20} strokeWidth={1.85} aria-hidden="true" />;
    case "shield":
      return <ShieldCheck size={20} strokeWidth={1.85} aria-hidden="true" />;
  }
}

export function SolutionEnergyFlowCards({
  solutionKey,
  shortTitle,
  cards,
  highlights,
}: SolutionEnergyFlowCardsProps) {
  const gradientId = `features16-current-${solutionKey}`;
  const destinationStopColor = solutionKey === "on-grid" ? "#0284c7" : "#059669";

  const handleCardPointerMove = (event: PointerEvent<HTMLLIElement>) => {
    if (event.pointerType === "touch") {
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    event.currentTarget.style.setProperty("--spot-x", `${x}px`);
    event.currentTarget.style.setProperty("--spot-y", `${y}px`);
  };

  return (
    <ScrollReveal variant="card" delayMs={SECTION_CASCADE_DELAYS_MS.cards}>
      <div
        className="energy-flow-shell features-16-stage"
        data-energy-flow-solution={solutionKey}
      >
      {/* Corriente continua de luz estrictamente horizontal y alineada al eje central de las 3 ventanas */}
      <svg
        className="energy-flow-beam-svg"
        aria-hidden="true"
        viewBox="0 0 1200 118"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#f5c842" />
            <stop offset="50%" stopColor="#2a7d81" />
            <stop offset="100%" stopColor={destinationStopColor} />
          </linearGradient>
        </defs>

        <line
          className="energy-flow-track-path"
          x1="0"
          y1="59"
          x2="1200"
          y2="59"
          stroke="#cbd5e1"
          strokeWidth="1.5"
        />
        <line
          className="energy-flow-current-glow"
          x1="0"
          y1="59"
          x2="1200"
          y2="59"
          stroke={`url(#${gradientId})`}
          strokeWidth="8"
          strokeLinecap="round"
        />
        <line
          className="energy-flow-current-path"
          x1="0"
          y1="59"
          x2="1200"
          y2="59"
          stroke={`url(#${gradientId})`}
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>

      <ul
        className="solution-benefits-grid energy-flow-grid"
        aria-label={`Beneficios clave de ${shortTitle}`}
      >
        {cards.map((card, index) => (
          <li
            key={card.id}
            className="solution-benefit-card energy-flow-card"
            data-tint={card.tint}
            data-flow-step={card.stepNumber}
            onPointerMove={handleCardPointerMove}
          >
            <div className="energy-flow-card-window" aria-hidden="true">
              <span className="energy-flow-window-aura" />
              <span className="energy-flow-window-beam" />
              <span className="energy-flow-node-badge">
                {renderFlowIcon(card.iconId)}
              </span>
            </div>

            <div className="energy-flow-card-copy">
              <div className="energy-flow-card-eyebrow">
                <span className="solution-benefit-index energy-flow-step-numeral tabular-num">
                  {card.stepNumber}
                </span>
                <span className="energy-flow-badge">{card.badge}</span>
              </div>

              <h3 className="energy-flow-card-title">{card.title}</h3>
              <p className="solution-benefit-text energy-flow-card-body">
                {highlights[index]}
              </p>
            </div>
          </li>
        ))}
      </ul>
      </div>
    </ScrollReveal>
  );
}
