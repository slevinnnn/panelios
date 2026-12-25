"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { MouseEvent, PointerEvent } from "react";
import Link from "next/link";
import gsap from "gsap";
import "./accordion-gallery.css";

export interface AccordionGalleryItem {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly href: string;
  readonly imageSrc: string;
  readonly ctaLabel?: string;
}

export interface AccordionGalleryProps {
  readonly items: readonly AccordionGalleryItem[];
  readonly defaultIndex?: number;
  readonly prefersReducedMotion?: boolean;
  readonly onItemClick?: (
    event: MouseEvent<HTMLAnchorElement>,
    item: AccordionGalleryItem,
    index: number,
  ) => void;
}

const ACTIVE_FLEX_GROW = 3.15;
const COLLAPSED_FLEX_GROW = 1;
const DESKTOP_MEDIA_QUERY = "(min-width: 900px)";

export function AccordionGallery({
  items,
  defaultIndex = 0,
  prefersReducedMotion = false,
  onItemClick,
}: AccordionGalleryProps) {
  const safeDefaultIndex = Math.min(
    Math.max(0, defaultIndex),
    Math.max(0, items.length - 1),
  );
  const [activeIndex, setActiveIndex] = useState<number>(safeDefaultIndex);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const panelRefs = useRef<(HTMLLIElement | null)[]>([]);
  const imageRefs = useRef<(HTMLImageElement | null)[]>([]);
  const hasAnimatedOnceRef = useRef(false);

  useLayoutEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const isDesktop =
      typeof window.matchMedia === "function"
        ? window.matchMedia(DESKTOP_MEDIA_QUERY).matches
        : true;

    const isFirstRun = !hasAnimatedOnceRef.current;
    hasAnimatedOnceRef.current = true;

    const duration = prefersReducedMotion || isFirstRun ? 0 : 0.95;
    const imageDuration = prefersReducedMotion || isFirstRun ? 0 : 1.1;

    panelRefs.current.forEach((panelEl, idx) => {
      if (!panelEl) {
        return;
      }
      if (!isDesktop) {
        gsap.set(panelEl, { clearProps: "flexGrow" });
        return;
      }

      const targetFlexGrow = idx === activeIndex ? ACTIVE_FLEX_GROW : COLLAPSED_FLEX_GROW;
      if (duration === 0) {
        gsap.set(panelEl, { flexGrow: targetFlexGrow });
      } else {
        gsap.to(panelEl, {
          flexGrow: targetFlexGrow,
          duration,
          ease: "power3.out",
          overwrite: "auto",
        });
      }
    });

    imageRefs.current.forEach((imgEl, idx) => {
      if (!imgEl) {
        return;
      }
      if (!isDesktop || prefersReducedMotion) {
        gsap.set(imgEl, { clearProps: "transform" });
        return;
      }

      const isActive = idx === activeIndex;
      const parallaxX = isActive ? 0 : idx < activeIndex ? -2.8 : 2.8;

      if (imageDuration === 0) {
        gsap.set(imgEl, { scale: isActive ? 1.03 : 1.09, xPercent: parallaxX });
      } else {
        gsap.to(imgEl, {
          scale: isActive ? 1.03 : 1.09,
          xPercent: parallaxX,
          duration: imageDuration,
          ease: "power3.out",
          overwrite: "auto",
        });
      }
    });
  }, [activeIndex, prefersReducedMotion, items.length]);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }

    const mql = window.matchMedia(DESKTOP_MEDIA_QUERY);
    const handleBreakpointChange = (event: MediaQueryListEvent) => {
      panelRefs.current.forEach((panelEl, idx) => {
        if (!panelEl) return;
        if (event.matches) {
          gsap.set(panelEl, {
            flexGrow: idx === activeIndex ? ACTIVE_FLEX_GROW : COLLAPSED_FLEX_GROW,
          });
        } else {
          gsap.set(panelEl, { clearProps: "flexGrow" });
        }
      });
    };

    mql.addEventListener?.("change", handleBreakpointChange);
    return () => {
      mql.removeEventListener?.("change", handleBreakpointChange);
    };
  }, [activeIndex]);

  const handlePointerEnter = (
    event: PointerEvent<HTMLAnchorElement>,
    index: number,
  ) => {
    if (event.pointerType === "touch") {
      return;
    }
    setActiveIndex(index);
  };

  return (
    <ul
      className="ag-gallery home-solutions-list"
      data-accordion-gallery="soluciones"
      data-expanded-index={String(activeIndex)}
      role="list"
    >
      {items.map((item, index) => {
        const isActive = index === activeIndex;
        const isFailed = Boolean(failedImages[item.id]);

        return (
          <li
            key={item.id}
            ref={(el) => {
              panelRefs.current[index] = el;
            }}
            className={`ag-panel-item${isActive ? " is-active" : ""}`}
            data-default-active={index === safeDefaultIndex ? "true" : undefined}
          >
            <Link
              href={item.href}
              className={`ag-panel home-solution-row${
                isActive ? " is-expanded" : ""
              }`}
              data-hero-morph-trigger="true"
              data-slot-index={String(index)}
              data-expanded={isActive ? "true" : "false"}
              onPointerEnter={(event) => handlePointerEnter(event, index)}
              onFocus={() => setActiveIndex(index)}
              onClick={(event) => onItemClick?.(event, item, index)}
            >
              <span
                className={`ag-panel-media${
                  isFailed ? " ag-panel-media--fallback" : ""
                }`}
                aria-hidden="true"
              >
                {!isFailed && (
                  <img
                    ref={(el) => {
                      imageRefs.current[index] = el;
                    }}
                    src={item.imageSrc}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="ag-panel-img"
                    onError={() =>
                      setFailedImages((prev) =>
                        prev[item.id] ? prev : { ...prev, [item.id]: true },
                      )
                    }
                  />
                )}
              </span>

              <span className="ag-panel-scrim" aria-hidden="true" />

              <div className="ag-panel-content">
                <span className="ag-panel-accent" aria-hidden="true" />
                <h3 className="ag-panel-title">{item.title}</h3>

                <div className="ag-panel-details" aria-hidden={!isActive}>
                  <div className="ag-panel-details-inner">
                    <p className="ag-panel-desc">{item.description}</p>
                    <span className="ag-panel-cta" aria-hidden="true">
                      <span>{item.ctaLabel ?? "Ver solución"}</span>
                      <span className="ag-panel-arrow">↗</span>
                    </span>
                  </div>
                </div>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
