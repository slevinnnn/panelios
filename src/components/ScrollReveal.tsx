"use client";

import {
  createElement,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  REVEAL_BLOCK_MAX_DELAY_MS,
  REVEAL_BLOCK_STAGGER_MS,
  REVEAL_OBSERVER_THRESHOLD,
  computeStaggerDelayMs,
  resolveInitialRevealMode,
  resolveViewportRootMargin,
  type RevealState,
  type RevealVariant,
} from "@/lib/reveal-logic";
import {
  matchesReducedMotionPreference,
  readDocumentScrollHeight,
  registerHiddenRevealTarget,
} from "@/lib/reveal-runtime";
import "./reveal.css";

export type ScrollRevealTag =
  | "div"
  | "li"
  | "article"
  | "section"
  | "header"
  | "figure"
  | "p"
  | "aside";

export interface ScrollRevealProps {
  readonly children: ReactNode;
  readonly as?: ScrollRevealTag;
  readonly className?: string;
  /** Variante perceptual de ritmo y desplazamiento (default `"card"`). */
  readonly variant?: RevealVariant;
  /** Retardo heredado en segundos (compatible con usos previos). */
  readonly delay?: number;
  /** Retardo base explícito en milisegundos. */
  readonly delayMs?: number;
  /**
   * Retardo base alternativo en milisegundos cuando `immediate={true}` pero el bloque
   * cae debajo del pliegue inicial (p. ej. tarjetas en móvil 360px). Default: `0`.
   */
  readonly scrollDelayMs?: number;
  /** Índice de escalonamiento entre elementos hermanos (140 ms por paso). */
  readonly staggerIndex?: number;
  readonly maxDelayMs?: number;
  readonly immediate?: boolean;
}

export function ScrollReveal({
  children,
  as = "div",
  className,
  variant = "card",
  delay = 0,
  delayMs,
  scrollDelayMs = 0,
  staggerIndex,
  maxDelayMs = REVEAL_BLOCK_MAX_DELAY_MS,
  immediate = false,
}: ScrollRevealProps) {
  const ref = useRef<HTMLElement | null>(null);
  const [revealState, setRevealState] = useState<RevealState>("idle");
  const [immediateActive, setImmediateActive] = useState(false);
  const [fellBackToScroll, setFellBackToScroll] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    const prefersReducedMotion = matchesReducedMotionPreference();
    const supportsObserver = typeof IntersectionObserver !== "undefined";
    const rect = node.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const scrollY = window.scrollY ?? window.pageYOffset ?? 0;
    const documentHeight = readDocumentScrollHeight();

    const mode = resolveInitialRevealMode({
      immediate,
      rectTop: rect.top,
      rectBottom: rect.bottom,
      viewportHeight,
      viewportWidth,
      scrollY,
      documentHeight,
      prefersReducedMotion,
      supportsObserver,
    });

    if (mode === "visible-static") {
      setImmediateActive(false);
      setFellBackToScroll(false);
      setRevealState("visible");
      return;
    }

    if (mode === "animate-immediate") {
      setFellBackToScroll(false);
      setImmediateActive(true);
      setRevealState("visible");
      return;
    }

    setImmediateActive(false);
    setFellBackToScroll(immediate);
    setRevealState("hidden");

    let isSettled = false;
    let unregisterSafeguard: (() => void) | null = null;

    const settleVisible = () => {
      if (isSettled) return;
      isSettled = true;
      observer.disconnect();
      unregisterSafeguard?.();
      unregisterSafeguard = null;
      setImmediateActive(false);
      setRevealState("visible");
    };

    const observer = new IntersectionObserver(
      (entries) => {
        if (
          entries.some(
            (entry) =>
              entry.isIntersecting ||
              (entry.boundingClientRect &&
                entry.boundingClientRect.bottom <= 0),
          )
        ) {
          settleVisible();
        }
      },
      {
        threshold: REVEAL_OBSERVER_THRESHOLD,
        rootMargin: resolveViewportRootMargin(viewportWidth, viewportHeight),
      },
    );

    observer.observe(node);
    unregisterSafeguard = registerHiddenRevealTarget(node, {
      onReveal: settleVisible,
      onReducedMotion: settleVisible,
    });

    return () => {
      isSettled = true;
      observer.disconnect();
      unregisterSafeguard?.();
      unregisterSafeguard = null;
    };
  }, [immediate]);

  const resolvedBaseDelayMs = fellBackToScroll
    ? Math.max(0, scrollDelayMs)
    : delayMs !== undefined
      ? Math.max(0, delayMs)
      : delay > 0
        ? Math.round(delay * 1000)
        : 0;

  const resolvedDelayMs =
    staggerIndex !== undefined
      ? computeStaggerDelayMs(
          staggerIndex,
          REVEAL_BLOCK_STAGGER_MS,
          resolvedBaseDelayMs,
          maxDelayMs,
        )
      : resolvedBaseDelayMs;

  const stateClass =
    revealState === "hidden"
      ? " sw-scroll-reveal--hidden"
      : revealState === "visible"
        ? " sw-scroll-reveal--visible"
        : "";
  const immediateClass = immediateActive
    ? " sw-scroll-reveal--immediate-active"
    : "";

  const combinedClass = `sw-scroll-reveal${stateClass}${immediateClass}${
    className ? ` ${className}` : ""
  }`;

  const style: CSSProperties | undefined =
    resolvedDelayMs > 0
      ? ({ "--sw-reveal-delay": `${resolvedDelayMs}ms` } as CSSProperties)
      : undefined;

  return createElement(
    as,
    {
      ref,
      className: combinedClass,
      style,
      "data-reveal-state": revealState,
      "data-reveal-variant": variant,
      ...(immediate ? { "data-reveal-immediate": "true" } : {}),
    },
    children,
  );
}
