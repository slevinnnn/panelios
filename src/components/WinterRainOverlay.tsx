"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import type { SeasonKey, TechTabKey } from "@/lib/tecnologias-data";
import {
  advanceSimulationClock,
  shouldMountWinterRain,
  shouldRunWinterRainLoop,
} from "@/lib/tecnologias-logic";

/** Cantidad acotada de gotas livianas (<= 75) para preservar fluidez 60fps. */
export const WINTER_RAIN_DROP_COUNT = 64;

/** Duración breve de la ráfaga de transición invernal (2,4 s con desvanecimiento final). */
export const WINTER_RAIN_BURST_MS = 2400;
export const WINTER_RAIN_FADE_MS = 400;

export interface WinterRainOverlayProps {
  /** Control booleano directo de activación del efecto de lluvia invernal. */
  readonly active?: boolean;
  /** Pestaña activa del laboratorio (alternativa declarativa ligada a shouldMountWinterRain). */
  readonly activeTab?: TechTabKey;
  /** Estación activa en el simulador de Paneles. */
  readonly season?: SeasonKey;
  /** Referencia opcional al contenedor de simuladores observado por IntersectionObserver. */
  readonly observeTargetRef?: RefObject<HTMLElement | null>;
  /** Selector CSS de respaldo para observar la sección de simuladores en el viewport. */
  readonly observeSelector?: string;
}

interface RainDrop {
  x: number;
  y: number;
  length: number;
  speedY: number;
  driftX: number;
  alpha: number;
  lineWidth: number;
  tone: 0 | 1 | 2;
}

function deterministicNoise(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function createDropPool(width: number, height: number): RainDrop[] {
  const safeW = Math.max(320, width);
  const safeH = Math.max(320, height);
  const drops: RainDrop[] = [];

  for (let i = 0; i < WINTER_RAIN_DROP_COUNT; i += 1) {
    const r1 = deterministicNoise(i + 1.13);
    const r2 = deterministicNoise(i * 2.37 + 7.19);
    const r3 = deterministicNoise(i * 3.11 + 19.41);
    const r4 = deterministicNoise(i * 5.03 + 31.73);
    const depth = 0.45 + r3 * 0.55;

    drops.push({
      x: r1 * safeW,
      y: r2 * safeH,
      length: 11 + depth * 15,
      speedY: 260 + depth * 220,
      driftX: -(28 + depth * 26),
      alpha: 0.16 + depth * 0.24,
      lineWidth: 0.75 + depth * 0.65,
      tone: (i % 3) as 0 | 1 | 2,
    });
  }

  return drops;
}

function getInitialReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function getDropStrokeStyle(tone: 0 | 1 | 2, alpha: number): string {
  if (tone === 0) return `rgba(133, 206, 209, ${alpha})`;
  if (tone === 1) return `rgba(42, 125, 129, ${alpha * 0.78})`;
  return `rgba(148, 163, 184, ${alpha * 0.85})`;
}

export function WinterRainOverlay({
  active,
  activeTab,
  season,
  observeTargetRef,
  observeSelector = "#simulador-tecnologias",
}: WinterRainOverlayProps) {
  const [reducedMotion, setReducedMotion] = useState<boolean>(getInitialReducedMotion);
  const [inViewport, setInViewport] = useState<boolean>(true);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [burstCompleted, setBurstCompleted] = useState<boolean>(false);
  const [isFadingOut, setIsFadingOut] = useState<boolean>(false);

  const overlayRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }

    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mediaQuery.matches);

    const handleChange = (event: MediaQueryListEvent) => {
      setReducedMotion(event.matches);
    };

    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", handleChange);
    } else if (typeof mediaQuery.addListener === "function") {
      mediaQuery.addListener(handleChange);
    }

    return () => {
      if (typeof mediaQuery.removeEventListener === "function") {
        mediaQuery.removeEventListener("change", handleChange);
      } else if (typeof mediaQuery.removeListener === "function") {
        mediaQuery.removeListener(handleChange);
      }
    };
  }, []);

  const shouldBeActive =
    activeTab !== undefined && season !== undefined
      ? shouldMountWinterRain({ activeTab, season, reducedMotion }) &&
        (active ?? true)
      : Boolean(active) && !reducedMotion;

  useEffect(() => {
    if (!shouldBeActive) {
      setBurstCompleted(false);
      setIsFadingOut(false);
      return;
    }

    setBurstCompleted(false);
    setIsFadingOut(false);

    const fadeTimer = window.setTimeout(() => {
      setIsFadingOut(true);
    }, Math.max(0, WINTER_RAIN_BURST_MS - WINTER_RAIN_FADE_MS));

    const endTimer = window.setTimeout(() => {
      setBurstCompleted(true);
    }, WINTER_RAIN_BURST_MS);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(endTimer);
    };
  }, [shouldBeActive]);

  const mounted = shouldBeActive && !burstCompleted;

  useEffect(() => {
    if (!mounted) {
      setIsRunning(false);
      return;
    }

    const canvas = canvasRef.current;
    const overlay = overlayRef.current;
    if (!canvas || !overlay) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setIsRunning(false);
      return;
    }

    let animFrameId: number | null = null;
    let lastTimestamp: number | null = null;
    let clockSec = 0;
    let viewW = Math.max(320, window.innerWidth || 1280);
    let viewH = Math.max(320, window.innerHeight || 720);
    let isInViewportNow = true;
    let isDocumentHiddenNow =
      typeof document !== "undefined" ? Boolean(document.hidden) : false;

    setInViewport(true);

    let drops = createDropPool(viewW, viewH);

    const syncCanvasSize = () => {
      const nextW = Math.max(320, window.innerWidth || 1280);
      const nextH = Math.max(320, window.innerHeight || 720);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.round(nextW * dpr);
      canvas.height = Math.round(nextH * dpr);
      if (typeof ctx.setTransform === "function") {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      } else {
        ctx.scale(dpr, dpr);
      }

      if (Math.abs(nextW - viewW) > 80 || Math.abs(nextH - viewH) > 80) {
        drops = createDropPool(nextW, nextH);
      }
      viewW = nextW;
      viewH = nextH;
    };

    const drawFrame = (dtSec: number) => {
      ctx.clearRect(0, 0, viewW, viewH);
      ctx.lineCap = "round";

      for (let i = 0; i < drops.length; i += 1) {
        const drop = drops[i];
        drop.x += drop.driftX * dtSec;
        drop.y += drop.speedY * dtSec;

        if (drop.y > viewH + drop.length) {
          drop.y = -drop.length - deterministicNoise(clockSec * 13 + i) * 32;
          drop.x = deterministicNoise(clockSec * 7 + i * 3.1) * (viewW + 80);
        }
        if (drop.x < -40) {
          drop.x = viewW + 20;
        }

        const dx = (drop.driftX / drop.speedY) * drop.length;
        ctx.strokeStyle = getDropStrokeStyle(drop.tone, drop.alpha);
        ctx.lineWidth = drop.lineWidth;
        ctx.beginPath();
        ctx.moveTo(drop.x, drop.y);
        ctx.lineTo(drop.x + dx, drop.y + drop.length);
        ctx.stroke();
      }
    };

    const stopLoop = () => {
      if (animFrameId !== null) {
        window.cancelAnimationFrame(animFrameId);
        animFrameId = null;
      }
      lastTimestamp = null;
      setIsRunning(false);
    };

    const scheduleLoop = () => {
      const canRun = shouldRunWinterRainLoop({
        mounted: true,
        inViewport: isInViewportNow,
        documentHidden: isDocumentHiddenNow,
        reducedMotion: false,
      });

      if (!canRun) {
        stopLoop();
        return;
      }

      if (animFrameId !== null) {
        return;
      }

      setIsRunning(true);
      lastTimestamp =
        typeof performance !== "undefined" ? performance.now() : null;

      const tick = (timestamp: number) => {
        animFrameId = null;

        let dtSec = 1 / 60;
        if (lastTimestamp !== null) {
          const rawDt = (timestamp - lastTimestamp) / 1000;
          const nextClock = advanceSimulationClock(clockSec, rawDt, 0.05);
          dtSec = Math.max(0.001, nextClock - clockSec);
          clockSec = nextClock;
        }
        lastTimestamp = timestamp;

        drawFrame(dtSec);

        const keepRunning = shouldRunWinterRainLoop({
          mounted: true,
          inViewport: isInViewportNow,
          documentHidden: isDocumentHiddenNow,
          reducedMotion: false,
        });

        if (keepRunning) {
          animFrameId = window.requestAnimationFrame(tick);
        } else {
          setIsRunning(false);
        }
      };

      animFrameId = window.requestAnimationFrame(tick);
    };

    syncCanvasSize();
    drawFrame(0);
    scheduleLoop();

    const handleResize = () => {
      syncCanvasSize();
      drawFrame(0);
    };
    window.addEventListener("resize", handleResize);

    let intersectionObserver: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      const observedElement =
        observeTargetRef?.current ??
        (observeSelector
          ? document.querySelector<HTMLElement>(observeSelector)
          : null) ??
        overlay;

      intersectionObserver = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (!entry) return;
          isInViewportNow = entry.isIntersecting;
          setInViewport(entry.isIntersecting);
          scheduleLoop();
        },
        { threshold: 0.05 },
      );
      intersectionObserver.observe(observedElement);
    }

    const handleVisibilityChange = () => {
      isDocumentHiddenNow = Boolean(document.hidden);
      scheduleLoop();
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      stopLoop();
      window.removeEventListener("resize", handleResize);
      intersectionObserver?.disconnect();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [mounted, observeSelector, observeTargetRef]);

  if (!mounted) {
    return null;
  }

  return (
    <div
      ref={overlayRef}
      className="sw-winter-rain-overlay"
      aria-hidden="true"
      data-winter-rain="true"
      data-in-viewport={inViewport ? "true" : "false"}
      data-running={isRunning ? "true" : "false"}
      style={{
        position: "fixed",
        inset: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        zIndex: 50,
        opacity: inViewport && !isFadingOut ? 1 : 0,
        transition: `opacity ${WINTER_RAIN_FADE_MS}ms ease`,
      }}
    >
      <canvas
        ref={canvasRef}
        className="sw-winter-rain-canvas"
        aria-hidden="true"
        style={{
          width: "100%",
          height: "100%",
          display: "block",
        }}
      />
    </div>
  );
}
