"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useReducedMotion } from "motion/react";
import { HOME_PILLARS, type HomePillarId } from "@/lib/home-data";
import { RevealText } from "@/components/RevealText";
import { ScrollReveal } from "@/components/ScrollReveal";
import { SECTION_CASCADE_DELAYS_MS } from "@/lib/reveal-logic";
import {
  PILLAR_CARD_BASE_HEIGHT_PX,
  PILLAR_WAVE_MAX_INSET_PX,
  computeCursorProximityCardTargets,
  computePillarParallaxOffsetY,
  computePillarsViewportProgress,
} from "@/lib/home-pillars-motion";
import "./home-pillars-section.css";

const DESKTOP_PARALLAX_MEDIA_QUERY = "(min-width: 1024px)";
const CARD_CORNER_RADIUS_PX = 12;
const HEIGHT_SPRING_SPEED = 11;

export function HomePillarsSection() {
  const gridRef = useRef<HTMLUListElement | null>(null);
  const frameRefs = useRef<(HTMLDivElement | null)[]>([]);
  const parallaxRefs = useRef<(HTMLDivElement | null)[]>([]);
  const titleWrapRefs = useRef<(HTMLDivElement | null)[]>([]);
  const bottomWrapRefs = useRef<(HTMLDivElement | null)[]>([]);

  const prefersReducedMotion = useReducedMotion();
  const [isDesktopInteractive, setIsDesktopInteractive] = useState(false);
  const [failedImages, setFailedImages] = useState<
    Partial<Record<HomePillarId, boolean>>
  >({});

  const handleImageError = (id: HomePillarId) => {
    setFailedImages((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  };

  const handleHashLinkClick = (
    event: React.MouseEvent<HTMLAnchorElement>,
    href: string,
  ) => {
    if (!href.startsWith("#") || typeof window === "undefined") {
      return;
    }
    const targetId = href.slice(1);
    const target = document.getElementById(targetId);
    if (!target) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    try {
      window.history.pushState(null, "", href);
    } catch {
      // Ignore history restrictions
    }

    const prefersReduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const rawOffset = target.getAttribute("data-anchor-offset");
    const parsedOffset =
      rawOffset !== null && rawOffset.trim() !== "" ? Number(rawOffset) : -96;
    const offset = Number.isFinite(parsedOffset) ? parsedOffset : -96;

    if (prefersReduced) {
      const top = Math.max(
        0,
        Math.round(target.getBoundingClientRect().top + window.scrollY + offset),
      );
      window.scrollTo({ top, behavior: "auto" });
      return;
    }

    window.dispatchEvent(
      new CustomEvent("panelios:sync-scroll", {
        detail: { targetId, immediate: false },
      }),
    );

    // Respaldo nativo si Lenis no está activo (por ejemplo en navegadores táctiles/tests)
    if (!document.documentElement.classList.contains("lenis")) {
      const top = Math.max(
        0,
        Math.round(target.getBoundingClientRect().top + window.scrollY + offset),
      );
      window.scrollTo({ top, behavior: "smooth" });
    }
  };

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return undefined;
    }

    const mediaQuery = window.matchMedia(DESKTOP_PARALLAX_MEDIA_QUERY);
    const syncViewport = () => setIsDesktopInteractive(mediaQuery.matches);
    syncViewport();

    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", syncViewport);
      return () => mediaQuery.removeEventListener("change", syncViewport);
    }

    mediaQuery.addListener(syncViewport);
    return () => mediaQuery.removeListener(syncViewport);
  }, []);

  const isMotionActive = isDesktopInteractive && !prefersReducedMotion;

  // Bucle 60 FPS en GPU: parallax vertical en scroll + alturas reactivas a X del cursor global
  useEffect(() => {
    const count = HOME_PILLARS.items.length;

    const resetInlineMotion = () => {
      for (let i = 0; i < count; i += 1) {
        const frameEl = frameRefs.current[i];
        const parallaxEl = parallaxRefs.current[i];
        const titleEl = titleWrapRefs.current[i];
        const bottomEl = bottomWrapRefs.current[i];
        if (frameEl) frameEl.style.clipPath = "";
        if (parallaxEl) parallaxEl.style.transform = "";
        if (titleEl) titleEl.style.transform = "";
        if (bottomEl) bottomEl.style.transform = "";
      }
    };

    if (!isMotionActive || typeof window === "undefined") {
      resetInlineMotion();
      return undefined;
    }

    let isVisible = true;
    let needsUpdate = true;
    let rafId = 0;
    let lastTimeMs = performance.now();
    let cursorX: number | null = null;
    let cachedBaseHeight = PILLAR_CARD_BASE_HEIGHT_PX;
    let cachedCentersX: number[] = [];

    const currentInsets = new Array<number>(count).fill(
      PILLAR_WAVE_MAX_INSET_PX,
    );
    const targetInsets = new Array<number>(count).fill(
      PILLAR_WAVE_MAX_INSET_PX,
    );

    const measureGeometry = () => {
      const centers: number[] = [];
      for (let i = 0; i < count; i += 1) {
        const el = frameRefs.current[i];
        if (!el) {
          centers.push(0);
          continue;
        }
        const r = el.getBoundingClientRect();
        centers.push(r.left + r.width * 0.5);
        if (i === 0 && r.height > 0) {
          cachedBaseHeight = r.height;
        }
      }
      cachedCentersX = centers;
    };

    const recomputeHeightTargets = () => {
      if (cachedCentersX.length !== count) {
        measureGeometry();
      }
      const targets = computeCursorProximityCardTargets(
        cursorX,
        cachedCentersX,
        cachedBaseHeight,
      );
      for (let i = 0; i < targets.length; i += 1) {
        targetInsets[i] = targets[i].insetY;
      }
    };

    const applyDomStyles = (imageOffsetY: number) => {
      for (let i = 0; i < count; i += 1) {
        const insetY = currentInsets[i];
        const frameEl = frameRefs.current[i];
        const parallaxEl = parallaxRefs.current[i];
        const titleEl = titleWrapRefs.current[i];
        const bottomEl = bottomWrapRefs.current[i];

        if (frameEl) {
          frameEl.style.clipPath = `inset(${insetY.toFixed(2)}px 0px ${insetY.toFixed(2)}px 0px round ${CARD_CORNER_RADIUS_PX}px)`;
        }
        if (parallaxEl) {
          parallaxEl.style.transform = `translate3d(0, ${imageOffsetY.toFixed(2)}px, 0)`;
        }
        if (titleEl) {
          titleEl.style.transform = `translate3d(0, ${insetY.toFixed(2)}px, 0)`;
        }
        if (bottomEl) {
          bottomEl.style.transform = `translate3d(0, ${(-insetY).toFixed(2)}px, 0)`;
        }
      }
    };

    const readImageOffsetY = (): number => {
      const grid = gridRef.current;
      if (!grid) return 0;
      const rect = grid.getBoundingClientRect();
      const progress = computePillarsViewportProgress(
        rect.top,
        rect.height,
        window.innerHeight,
      );
      return computePillarParallaxOffsetY(progress);
    };

    const tick = (nowMs: number) => {
      const dt = Math.min(Math.max((nowMs - lastTimeMs) / 1000, 0.001), 0.05);
      lastTimeMs = nowMs;

      if (isVisible && needsUpdate) {
        const alpha = 1 - Math.exp(-HEIGHT_SPRING_SPEED * dt);
        let stillSettling = false;

        for (let i = 0; i < count; i += 1) {
          const diff = targetInsets[i] - currentInsets[i];
          if (Math.abs(diff) > 0.05) {
            currentInsets[i] += diff * alpha;
            stillSettling = true;
          } else {
            currentInsets[i] = targetInsets[i];
          }
        }

        applyDomStyles(readImageOffsetY());
        needsUpdate = stillSettling;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      cursorX = event.clientX;
      recomputeHeightTargets();
      needsUpdate = true;
    };

    const handleScroll = () => {
      needsUpdate = true;
    };

    const handleResize = () => {
      measureGeometry();
      recomputeHeightTargets();
      needsUpdate = true;
    };

    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined" && gridRef.current) {
      io = new IntersectionObserver(
        (entries) => {
          isVisible = entries.some((entry) => entry.isIntersecting);
          if (isVisible) {
            measureGeometry();
            recomputeHeightTargets();
            needsUpdate = true;
          }
        },
        { rootMargin: "240px 0px 240px 0px" },
      );
      io.observe(gridRef.current);
    }

    measureGeometry();
    recomputeHeightTargets();
    for (let i = 0; i < count; i += 1) {
      currentInsets[i] = targetInsets[i];
    }
    applyDomStyles(readImageOffsetY());
    needsUpdate = false;

    window.addEventListener("pointermove", handlePointerMove, {
      passive: true,
    });
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleResize, { passive: true });
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      io?.disconnect();
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleResize);
      resetInlineMotion();
    };
  }, [isMotionActive]);

  return (
    <section
      id="pilares"
      data-home-section="pillars"
      data-pillars-parallax={isMotionActive ? "true" : "false"}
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

        <ul ref={gridRef} className="sw-pillars-grid">
          {HOME_PILLARS.items.map((item, index) => {
            const hasImageError = Boolean(failedImages[item.id]);

            return (
              <li
                key={item.id}
                className="sw-pillar-card"
                data-pillar-id={item.id}
              >
                <ScrollReveal
                  variant="card"
                  className="sw-pillar-reveal"
                  delayMs={SECTION_CASCADE_DELAYS_MS.cards}
                  staggerIndex={index}
                >
                  {item.href.startsWith("#") ? (
                    <a
                      href={item.href}
                      className="sw-pillar-link"
                      aria-label={`${item.title}: ${item.description}`}
                      onClick={(event) => handleHashLinkClick(event, item.href)}
                    >
                      <div
                        ref={(el) => {
                          frameRefs.current[index] = el;
                        }}
                        className="sw-pillar-media"
                        data-image-fallback={hasImageError ? "true" : "false"}
                      >
                        <div
                          ref={(el) => {
                            parallaxRefs.current[index] = el;
                          }}
                          className="sw-pillar-parallax-layer"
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
                          <span className="sw-pillar-grain" aria-hidden="true" />
                        </div>

                        <span className="sw-pillar-veil" aria-hidden="true" />

                        <div
                          ref={(el) => {
                            titleWrapRefs.current[index] = el;
                          }}
                          className="sw-pillar-title-wrap"
                        >
                          <h3 className="sw-pillar-title">{item.title}</h3>
                        </div>

                        <div
                          ref={(el) => {
                            bottomWrapRefs.current[index] = el;
                          }}
                          className="sw-pillar-bottom-wrap"
                        >
                          <p className="sw-pillar-description">
                            {item.description}
                          </p>

                          <div className="sw-pillar-more" aria-hidden="true">
                            <span className="sw-pillar-more-dot" />
                            <span className="sw-pillar-more-label">Ver más</span>
                          </div>
                        </div>
                      </div>
                    </a>
                  ) : (
                    <Link
                      href={item.href}
                      className="sw-pillar-link"
                      aria-label={`${item.title}: ${item.description}`}
                    >
                      <div
                        ref={(el) => {
                          frameRefs.current[index] = el;
                        }}
                        className="sw-pillar-media"
                        data-image-fallback={hasImageError ? "true" : "false"}
                      >
                        <div
                          ref={(el) => {
                            parallaxRefs.current[index] = el;
                          }}
                          className="sw-pillar-parallax-layer"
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
                          <span className="sw-pillar-grain" aria-hidden="true" />
                        </div>

                        <span className="sw-pillar-veil" aria-hidden="true" />

                        <div
                          ref={(el) => {
                            titleWrapRefs.current[index] = el;
                          }}
                          className="sw-pillar-title-wrap"
                        >
                          <h3 className="sw-pillar-title">{item.title}</h3>
                        </div>

                        <div
                          ref={(el) => {
                            bottomWrapRefs.current[index] = el;
                          }}
                          className="sw-pillar-bottom-wrap"
                        >
                          <p className="sw-pillar-description">
                            {item.description}
                          </p>

                          <div className="sw-pillar-more" aria-hidden="true">
                            <span className="sw-pillar-more-dot" />
                            <span className="sw-pillar-more-label">Ver más</span>
                          </div>
                        </div>
                      </div>
                    </Link>
                  )}
                </ScrollReveal>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
