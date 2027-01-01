"use client";

import React from "react";
import { Sparkles } from "lucide-react";
import { useAssistant } from "@/components/AssistantContext";
import { MetallicPaint } from "@/components/MetallicPaint";
import { ASSISTANT_BUTTON_LABEL } from "@/lib/assistant-logic";

// Máscara SVG cápsula para proyectar el shader MetallicPaint en #a7f0f3 dentro del botón
const PILL_MASK_SVG_DATA_URI = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="108" viewBox="0 0 320 108"><rect x="2" y="2" width="316" height="104" rx="52" fill="#000000"/></svg>`,
)}`;

export interface AssistantTriggerButtonProps {
  /** false en el hero inicial de "/" (igual color que Cotizar); true al bajar o en otras rutas (#a7f0f3 + MetallicPaint) */
  readonly animated: boolean;
  readonly compact?: boolean;
  readonly className?: string;
  readonly onBeforeOpen?: () => void;
}

export function AssistantTriggerButton({
  animated,
  compact = false,
  className = "",
  onBeforeOpen,
}: AssistantTriggerButtonProps) {
  const { isOpen, isHiddenRoute, openAssistant } = useAssistant();

  if (isHiddenRoute) return null;

  const handleClick = () => {
    onBeforeOpen?.();
    openAssistant();
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-haspopup="dialog"
      aria-expanded={isOpen}
      aria-label="Abrir Asesor Panelios (asistente virtual)"
      data-testid="assistant-trigger-btn"
      data-metallic-active={animated ? "true" : "false"}
      className={[
        "sw-assistant-trigger",
        animated ? "is-metallic" : "is-hero-match",
        compact ? "is-compact" : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {animated ? (
        <span className="sw-assistant-trigger-bg" aria-hidden="true">
          <MetallicPaint
            imageSrc={PILL_MASK_SVG_DATA_URI}
            color="#a7f0f3"
            backgroundColor="transparent"
            density={1.8}
            softness={0.28}
            dispersion={0.22}
            distortion={0.07}
            edgeBend={0.5}
            speed={0.55}
            scale={1.12}
            lightMode={true}
            intro={false}
            paused={isOpen}
          />
        </span>
      ) : null}
      <span className="sw-assistant-trigger-content">
        <Sparkles size={14} strokeWidth={2.2} aria-hidden="true" />
        <span>{ASSISTANT_BUTTON_LABEL}</span>
      </span>
    </button>
  );
}
