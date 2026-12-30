"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";
import {
  SMOOTH_SCROLL_CONFIG,
  isDocumentScrollLocked,
  shouldEnableSmoothScroll,
  shouldPreventSmoothScrollNode,
} from "@/lib/smooth-scroll-logic";
import "./smooth-scroll.css";

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function resolveAnchorOffset(target: HTMLElement): number {
  const raw = target.getAttribute("data-anchor-offset");
  if (raw !== null && raw.trim() !== "") {
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return SMOOTH_SCROLL_CONFIG.anchorOffsetPx;
}

export function SmoothScrollProvider() {
  const pathname = usePathname() ?? "/";
  const isEnabled = shouldEnableSmoothScroll(pathname);
  const lenisRef = useRef<Lenis | null>(null);
  const previousPathRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isEnabled || prefersReducedMotion()) {
      lenisRef.current?.destroy();
      lenisRef.current = null;
      return;
    }

    const lenis = new Lenis({
      autoRaf: true,
      lerp: SMOOTH_SCROLL_CONFIG.lerp,
      wheelMultiplier: SMOOTH_SCROLL_CONFIG.wheelMultiplier,
      smoothWheel: SMOOTH_SCROLL_CONFIG.smoothWheel,
      syncTouch: SMOOTH_SCROLL_CONFIG.syncTouch,
      allowNestedScroll: false,
      stopInertiaOnNavigate: true,
      respectReducedMotion: true,
      anchors: {
        offset: SMOOTH_SCROLL_CONFIG.anchorOffsetPx,
      },
      prevent: (node) => shouldPreventSmoothScrollNode(node),
    });

    lenisRef.current = lenis;

    const handleSyncScroll = (event: Event) => {
      const detail = (
        event as CustomEvent<{
          top?: number;
          targetId?: string;
          immediate?: boolean;
        }>
      ).detail;
      if (typeof detail?.targetId === "string" && detail.targetId.length > 0) {
        const target = document.getElementById(detail.targetId);
        if (target) {
          lenis.resize();
          lenis.scrollTo(target, {
            offset: resolveAnchorOffset(target),
            immediate: detail.immediate ?? false,
            force: true,
          });
        }
        return;
      }
      if (typeof detail?.top === "number" && Number.isFinite(detail.top)) {
        lenis.resize();
        lenis.scrollTo(detail.top, { immediate: true, force: true });
      }
    };
    window.addEventListener("panelios:sync-scroll", handleSyncScroll);

    const syncLockState = () => {
      const locked = isDocumentScrollLocked(
        document.body.style.overflow,
        document.documentElement.style.overflow,
      );
      if (locked) {
        lenis.stop();
      } else {
        lenis.start();
      }
    };

    const observer = new MutationObserver(syncLockState);
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ["style"],
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["style"],
    });
    syncLockState();

    const reducedMotionQuery =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;

    const handleMotionChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        lenis.destroy();
        if (lenisRef.current === lenis) {
          lenisRef.current = null;
        }
      }
    };

    reducedMotionQuery?.addEventListener?.("change", handleMotionChange);

    return () => {
      window.removeEventListener("panelios:sync-scroll", handleSyncScroll);
      reducedMotionQuery?.removeEventListener?.("change", handleMotionChange);
      observer.disconnect();
      lenis.destroy();
      if (lenisRef.current === lenis) {
        lenisRef.current = null;
      }
    };
  }, [isEnabled]);

  useEffect(() => {
    const lenis = lenisRef.current;
    const prevPath = previousPathRef.current;
    previousPathRef.current = pathname;

    if (!lenis || !isEnabled) {
      return;
    }

    let rafId = 0;
    rafId = window.requestAnimationFrame(() => {
      lenis.resize();

      const hash = window.location.hash;
      if (hash && hash.length > 1) {
        const target = document.getElementById(
          decodeURIComponent(hash.slice(1)),
        );
        if (target) {
          lenis.scrollTo(target, {
            offset: resolveAnchorOffset(target),
            immediate: true,
            force: true,
          });
          return;
        }
      }

      if (prevPath !== null && prevPath !== pathname) {
        lenis.scrollTo(0, { immediate: true, force: true });
      }
    });

    return () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [pathname, isEnabled]);

  return null;
}
