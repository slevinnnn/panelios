"use client";

import {
  Fragment,
  createElement,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  REVEAL_OBSERVER_THRESHOLD,
  computeStaggerDelayMs,
  computeWordRevealMaxDelayMs,
  extractRevealPlainText,
  resolveInitialRevealMode,
  resolveRevealWordStaggerMs,
  resolveViewportRootMargin,
  tokenizeRevealSegments,
  type RevealHeadingLevel,
  type RevealSegment,
  type RevealState,
} from "@/lib/reveal-logic";
import {
  matchesReducedMotionPreference,
  readDocumentScrollHeight,
  registerHiddenRevealTarget,
} from "@/lib/reveal-runtime";
import "./reveal.css";

export type RevealTextTag = "h1" | "h2" | "h3" | "h4" | "p" | "span";

export interface RevealTextProps {
  readonly as?: RevealTextTag;
  /** Nivel tipográfico de blur y recorrido (`"h1"` o `"h2"`). Por defecto se infiere desde `as`. */
  readonly level?: RevealHeadingLevel;
  readonly text?: string;
  readonly segments?: readonly RevealSegment[];
  readonly id?: string;
  readonly className?: string;
  /**
   * Para titulares sobre el pliegue inicial (portadas Hero): dispara la revelación
   * inmediatamente al montar sin esperar scroll ni ocultar el SSR inicial.
   */
  readonly immediate?: boolean;
  readonly baseDelayMs?: number;
  readonly staggerMs?: number;
  readonly maxDelayMs?: number;
}

export function RevealText({
  as = "h2",
  level,
  text = "",
  segments,
  id,
  className,
  immediate = false,
  baseDelayMs = 0,
  staggerMs,
  maxDelayMs,
}: RevealTextProps) {
  const ref = useRef<HTMLElement | null>(null);
  const [revealState, setRevealState] = useState<RevealState>("idle");
  const [immediateActive, setImmediateActive] = useState(false);

  const resolvedLevel: RevealHeadingLevel = level ?? (as === "h1" ? "h1" : "h2");
  const resolvedStaggerMs =
    staggerMs ?? resolveRevealWordStaggerMs(resolvedLevel);
  const resolvedMaxDelayMs =
    maxDelayMs ?? computeWordRevealMaxDelayMs(baseDelayMs);

  const normalizedSegments = useMemo<readonly RevealSegment[]>(
    () => (segments && segments.length > 0 ? segments : [{ text }]),
    [segments, text],
  );

  const plainText = useMemo(
    () => extractRevealPlainText(normalizedSegments),
    [normalizedSegments],
  );

  const tokens = useMemo(
    () => tokenizeRevealSegments(normalizedSegments),
    [normalizedSegments],
  );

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
      setRevealState("visible");
      return;
    }

    if (mode === "animate-immediate") {
      setImmediateActive(true);
      setRevealState("visible");
      return;
    }

    setImmediateActive(false);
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

  const stateClass =
    revealState === "hidden"
      ? " sw-reveal-text--hidden"
      : revealState === "visible"
        ? " sw-reveal-text--visible"
        : "";
  const immediateClass = immediateActive
    ? " sw-reveal-text--immediate-active"
    : "";
  const combinedClass = `sw-reveal-text${stateClass}${immediateClass}${
    className ? ` ${className}` : ""
  }`;

  const visualChildren = (
    <span className="sw-reveal-visual" aria-hidden="true">
      {tokens.map((token, idx) => {
        if (token.kind === "whitespace") {
          return <Fragment key={`ws-${idx}`}>{token.text}</Fragment>;
        }

        const delayMs = computeStaggerDelayMs(
          token.wordIndex,
          resolvedStaggerMs,
          baseDelayMs,
          resolvedMaxDelayMs,
        );
        const wordClass = token.className
          ? `sw-reveal-word ${token.className}`
          : "sw-reveal-word";

        return (
          <span
            key={`w-${token.wordIndex}`}
            className={wordClass}
            data-reveal-word-index={token.wordIndex}
            style={{ "--sw-reveal-delay": `${delayMs}ms` } as CSSProperties}
          >
            {token.text}
          </span>
        );
      })}
    </span>
  );

  return createElement(
    as,
    {
      ref,
      id,
      className: combinedClass,
      "aria-label": plainText,
      "data-reveal-state": revealState,
      "data-reveal-level": resolvedLevel,
      ...(immediate ? { "data-reveal-immediate": "true" } : {}),
    },
    visualChildren,
  );
}
