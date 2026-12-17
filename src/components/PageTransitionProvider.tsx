"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  HERO_MORPH_EXPANDED_CLIP_PATH,
  HERO_MORPH_EXPAND_MS,
  HERO_MORPH_HANDOFF_FADE_MS,
  HERO_MORPH_SAFETY_MS,
  canStartHeroMorph,
  computeHeroMorphClipPath,
  shouldBeginHeroMorphHandoff,
} from "@/lib/hero-morph-logic";
import type {
  HeroMorphPhase,
  ResolvedMorphOrigin,
} from "@/lib/hero-morph-logic";
import {
  NAVIGATION_SAFETY_TIMEOUT_MS,
  didRouteResolve,
  isPublicShowcaseRoute,
  normalizePathname,
  shouldInterceptLinkClick,
} from "@/lib/page-transition-logic";
import type {
  RouteKind,
  RouteTransitionPhase,
} from "@/lib/page-transition-logic";
import "./page-transition.css";

export interface StartHeroMorphInput {
  readonly solutionId: string;
  readonly destinationUrl: string;
  readonly imageSrc: string;
  readonly imageAlt: string;
  readonly origin: ResolvedMorphOrigin | null;
  readonly viewportWidth: number;
  readonly viewportHeight: number;
}

export interface HeroMorphArrivalState {
  readonly destinationPathname: string;
  readonly readyForCascade: boolean;
}

export interface PageTransitionContextValue {
  readonly navigateTo: (href: string) => void;
  readonly startHeroMorph: (input: StartHeroMorphInput) => boolean;
  readonly activeMorphSolutionId: string | null;
  readonly heroMorphArrival: HeroMorphArrivalState | null;
}

interface HeroMorphOverlayState {
  readonly phase: Exclude<HeroMorphPhase, "idle">;
  readonly expanded: boolean;
  readonly imageSrc: string;
  readonly imageAlt: string;
  readonly imageFailed: boolean;
  readonly initialClipPath: string;
}

const PageTransitionContext = createContext<PageTransitionContextValue | null>(
  null,
);

export function usePageTransition(): PageTransitionContextValue | null {
  return useContext(PageTransitionContext);
}

function prefersReducedMotionNow(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function extractDestinationPathname(destinationUrl: string): string {
  try {
    const base =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://panelios.cl";
    const parsed = new URL(destinationUrl, base);
    return normalizePathname(parsed.pathname);
  } catch {
    return normalizePathname(destinationUrl.split(/[?#]/, 1)[0] ?? "");
  }
}

export function PageTransitionProvider({
  children,
}: {
  readonly children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname() ?? "/";

  const [phase, setPhase] = useState<RouteTransitionPhase>("idle");
  const [isReducedMotionNav, setIsReducedMotionNav] = useState(false);

  const [activeMorphSolutionId, setActiveMorphSolutionId] = useState<
    string | null
  >(null);
  const [heroMorphArrival, setHeroMorphArrival] =
    useState<HeroMorphArrivalState | null>(null);
  const [morphOverlay, setMorphOverlay] =
    useState<HeroMorphOverlayState | null>(null);

  const phaseRef = useRef<RouteTransitionPhase>("idle");
  const startPathnameRef = useRef<string>(normalizePathname(pathname));
  const timersRef = useRef<number[]>([]);

  const morphPhaseRef = useRef<HeroMorphPhase>("idle");
  const morphStartPathnameRef = useRef<string>(normalizePathname(pathname));
  const morphDestinationRef = useRef<string>("");
  const morphExpansionCompleteRef = useRef<boolean>(false);
  const morphRouteResolvedRef = useRef<boolean>(false);
  const morphTimersRef = useRef<number[]>([]);
  const morphRafRef = useRef<number | null>(null);

  phaseRef.current = phase;

  const clearScheduled = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const scheduleTimeout = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const clearMorphScheduled = useCallback(() => {
    for (const id of morphTimersRef.current) {
      window.clearTimeout(id);
    }
    morphTimersRef.current = [];
    if (morphRafRef.current !== null && typeof window !== "undefined") {
      window.cancelAnimationFrame(morphRafRef.current);
      morphRafRef.current = null;
    }
  }, []);

  const scheduleMorphTimeout = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    morphTimersRef.current.push(id);
    return id;
  }, []);

  const resetToIdle = useCallback(() => {
    clearScheduled();
    phaseRef.current = "idle";
    setIsReducedMotionNav(false);
    setPhase("idle");
  }, [clearScheduled]);

  const cancelHeroMorph = useCallback(() => {
    clearMorphScheduled();
    morphPhaseRef.current = "idle";
    morphDestinationRef.current = "";
    morphExpansionCompleteRef.current = false;
    morphRouteResolvedRef.current = false;
    setMorphOverlay(null);
    setActiveMorphSolutionId(null);
    setHeroMorphArrival(null);
  }, [clearMorphScheduled]);

  const tryBeginHandoff = useCallback(() => {
    if (
      !shouldBeginHeroMorphHandoff({
        phase: morphPhaseRef.current,
        expansionComplete: morphExpansionCompleteRef.current,
        routeResolved: morphRouteResolvedRef.current,
      })
    ) {
      return;
    }

    const destinationPathname = morphDestinationRef.current;
    morphPhaseRef.current = "handoff";
    setHeroMorphArrival({
      destinationPathname,
      readyForCascade: true,
    });
    setMorphOverlay((prev) =>
      prev ? { ...prev, phase: "handoff", expanded: true } : prev,
    );

    scheduleMorphTimeout(() => {
      clearMorphScheduled();
      morphPhaseRef.current = "idle";
      morphDestinationRef.current = "";
      morphExpansionCompleteRef.current = false;
      morphRouteResolvedRef.current = false;
      setMorphOverlay(null);
      setActiveMorphSolutionId(null);
    }, HERO_MORPH_HANDOFF_FADE_MS);
  }, [clearMorphScheduled, scheduleMorphTimeout]);

  const startHeroMorph = useCallback(
    (input: StartHeroMorphInput): boolean => {
      if (typeof window === "undefined") {
        return false;
      }

      const destinationPathname = extractDestinationPathname(
        input.destinationUrl,
      );
      const reducedMotion = prefersReducedMotionNow();

      if (
        !canStartHeroMorph({
          activePhase: morphPhaseRef.current,
          prefersReducedMotion: reducedMotion,
          destinationPathname,
          origin: input.origin,
        }) ||
        input.origin === null
      ) {
        return false;
      }

      clearScheduled();
      clearMorphScheduled();
      phaseRef.current = "idle";
      setPhase("idle");

      const currentNormalized = normalizePathname(pathname);
      const initialClipPath = computeHeroMorphClipPath(
        input.origin.rect,
        input.viewportWidth,
        input.viewportHeight,
        input.origin.borderRadiusPx,
      );

      morphPhaseRef.current = "expanding";
      morphStartPathnameRef.current = currentNormalized;
      morphDestinationRef.current = destinationPathname;
      morphExpansionCompleteRef.current = false;
      morphRouteResolvedRef.current = false;

      setActiveMorphSolutionId(input.solutionId);
      setHeroMorphArrival({
        destinationPathname,
        readyForCascade: false,
      });
      setMorphOverlay({
        phase: "expanding",
        expanded: false,
        imageSrc: input.imageSrc,
        imageAlt: input.imageAlt,
        imageFailed: false,
        initialClipPath,
      });

      morphRafRef.current = window.requestAnimationFrame(() => {
        morphRafRef.current = null;
        if (morphPhaseRef.current !== "expanding") {
          return;
        }
        setMorphOverlay((prev) =>
          prev ? { ...prev, expanded: true } : prev,
        );
      });

      // Navegación disparada en paralelo desde t = 0 ms (RF-5)
      router.push(input.destinationUrl);

      // Duración de expansión (600 ms): marca expansión completada y evalúa relevo
      scheduleMorphTimeout(() => {
        morphExpansionCompleteRef.current = true;
        tryBeginHandoff();
      }, HERO_MORPH_EXPAND_MS);

      // Resguardo máximo de 6000 ms (RF-9, RF-10)
      scheduleMorphTimeout(() => {
        if (morphPhaseRef.current !== "idle") {
          cancelHeroMorph();
        }
      }, HERO_MORPH_SAFETY_MS);

      return true;
    },
    [
      cancelHeroMorph,
      clearMorphScheduled,
      clearScheduled,
      pathname,
      router,
      scheduleMorphTimeout,
      tryBeginHandoff,
    ],
  );

  const navigateTo = useCallback(
    (href: string) => {
      if (typeof window === "undefined") {
        return;
      }

      if (morphPhaseRef.current !== "idle") {
        return;
      }

      const currentNormalized = normalizePathname(pathname);
      const parsed = shouldInterceptLinkClick({
        href,
        target: null,
        hasDownload: false,
        defaultPrevented: false,
        button: 0,
        metaKey: false,
        ctrlKey: false,
        shiftKey: false,
        altKey: false,
        currentPathname: currentNormalized,
        currentOrigin: window.location.origin,
      });

      if (!parsed) {
        return;
      }

      clearScheduled();
      startPathnameRef.current = currentNormalized;
      setIsReducedMotionNav(prefersReducedMotionNow());

      // Cambio directo estilo Openbrief: la página saliente queda visible
      // en opacity: 1 hasta que entra la nueva ruta con su cascada interna.
      phaseRef.current = "waiting";
      setPhase("waiting");
      router.push(parsed.destinationUrl);

      // Resguardo de 6000 ms para no dejar nunca el estado colgado.
      scheduleTimeout(() => {
        if (phaseRef.current === "waiting") {
          resetToIdle();
        }
      }, NAVIGATION_SAFETY_TIMEOUT_MS);
    },
    [clearScheduled, pathname, resetToIdle, router, scheduleTimeout],
  );

  // Al resolver la ruta (incluidas redirecciones), retorna de inmediato a idle
  // sin bajar el contenedor a opacity: 0 (0 flash blanco).
  useEffect(() => {
    const normalizedCurrent = normalizePathname(pathname);

    if (
      phaseRef.current === "waiting" &&
      didRouteResolve(normalizedCurrent, startPathnameRef.current)
    ) {
      resetToIdle();
    }

    if (morphPhaseRef.current === "expanding") {
      if (normalizedCurrent === morphDestinationRef.current) {
        morphRouteResolvedRef.current = true;
        tryBeginHandoff();
      } else if (didRouteResolve(normalizedCurrent, morphStartPathnameRef.current)) {
        cancelHeroMorph();
      }
      return;
    }

    if (
      morphPhaseRef.current === "idle" &&
      heroMorphArrival !== null &&
      normalizedCurrent !== heroMorphArrival.destinationPathname
    ) {
      setHeroMorphArrival(null);
    }
  }, [cancelHeroMorph, heroMorphArrival, pathname, resetToIdle, tryBeginHandoff]);

  // Interceptación global de clics internos sobre <a href="..."> en fase capture y popstate
  useEffect(() => {
    const handleDocumentClick = (event: MouseEvent) => {
      const targetEl = event.target as HTMLElement | null;
      const anchor = targetEl?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor) {
        return;
      }

      if (anchor.getAttribute("data-hero-morph-trigger") === "true") {
        return;
      }

      if (morphPhaseRef.current !== "idle") {
        event.preventDefault();
        return;
      }

      if (
        anchor.getAttribute("aria-disabled") === "true" ||
        anchor.hasAttribute("disabled")
      ) {
        return;
      }

      const result = shouldInterceptLinkClick({
        href: anchor.getAttribute("href"),
        target: anchor.getAttribute("target"),
        hasDownload: anchor.hasAttribute("download"),
        defaultPrevented: event.defaultPrevented,
        button: event.button,
        metaKey: event.metaKey,
        ctrlKey: event.ctrlKey,
        shiftKey: event.shiftKey,
        altKey: event.altKey,
        currentPathname: normalizePathname(pathname),
        currentOrigin: window.location.origin,
      });

      if (!result) {
        return;
      }

      event.preventDefault();
      navigateTo(result.destinationUrl);
    };

    const handlePopState = () => {
      if (phaseRef.current !== "idle") {
        resetToIdle();
      }
      if (morphPhaseRef.current !== "idle") {
        cancelHeroMorph();
      } else {
        setHeroMorphArrival(null);
      }
    };

    document.addEventListener("click", handleDocumentClick, { capture: true });
    window.addEventListener("popstate", handlePopState);

    return () => {
      document.removeEventListener("click", handleDocumentClick, {
        capture: true,
      });
      window.removeEventListener("popstate", handlePopState);
    };
  }, [cancelHeroMorph, navigateTo, pathname, resetToIdle]);

  useEffect(() => {
    return () => {
      clearScheduled();
      clearMorphScheduled();
    };
  }, [clearMorphScheduled, clearScheduled]);

  const contextValue = useMemo<PageTransitionContextValue>(
    () => ({
      navigateTo,
      startHeroMorph,
      activeMorphSolutionId,
      heroMorphArrival,
    }),
    [activeMorphSolutionId, heroMorphArrival, navigateTo, startHeroMorph],
  );

  const routeKind: RouteKind = isPublicShowcaseRoute(pathname)
    ? "public"
    : "dedicated";

  return (
    <PageTransitionContext.Provider value={contextValue}>
      <div
        className="sw-page-stage"
        data-transition-phase={phase}
        data-route-kind={routeKind}
        data-reduced-motion={isReducedMotionNav ? "true" : undefined}
      >
        {children}
      </div>

      {morphOverlay ? (
        <div
          className="sw-hero-morph-overlay"
          aria-hidden="true"
          data-morph-phase={morphOverlay.phase}
          data-morph-expanded={morphOverlay.expanded ? "true" : "false"}
          data-morph-image-failed={morphOverlay.imageFailed ? "true" : undefined}
          style={{
            clipPath: morphOverlay.expanded
              ? HERO_MORPH_EXPANDED_CLIP_PATH
              : morphOverlay.initialClipPath,
          }}
        >
          {!morphOverlay.imageFailed ? (
            <img
              className="sw-hero-morph-img"
              src={morphOverlay.imageSrc}
              alt=""
              decoding="async"
              onError={() =>
                setMorphOverlay((prev) =>
                  prev ? { ...prev, imageFailed: true } : prev,
                )
              }
            />
          ) : null}
          <div className="sw-hero-morph-scrim" />
        </div>
      ) : null}
    </PageTransitionContext.Provider>
  );
}
