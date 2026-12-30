"use client";

import { useEffect, useId, useRef, useState } from "react";
import { motion, useMotionValue, useReducedMotion } from "motion/react";
import { GhostFibers } from "@/components/GhostFibers";
import { RevealText } from "@/components/RevealText";
import { ScrollReveal } from "@/components/ScrollReveal";
import { SolutionBrandStory } from "@/components/SolutionBrandStory";
import { SolutionCanvasStage } from "@/components/SolutionCanvasStage";
import { SECTION_CASCADE_DELAYS_MS } from "@/lib/reveal-logic";
import type { SolutionKey } from "@/lib/solutions-canvas-logic";
import type { SolutionBrandStorySpec } from "@/lib/solutions-data";
import {
  clamp01,
  computeStageBrandZoomState,
  findEuclideanFocalPointFromAlpha,
  resolvePivotCharIndex,
  type FocalPointResult,
  type Rect2D,
} from "@/lib/stage-brand-zoom-logic";
import "./solution-stage-brand-transition.css";

export interface SolutionStageBrandTransitionProps {
  readonly solutionId: SolutionKey;
  readonly stageTitle: string;
  readonly stageAriaLabel: string;
  readonly brandStory: SolutionBrandStorySpec;
}

interface MeasuredLine {
  readonly text: string;
  readonly x: number;
  readonly baselineY: number;
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

interface MeasuredLayout {
  readonly vw: number;
  readonly vh: number;
  readonly dpr: number;
  readonly font: string;
  readonly letterSpacing: string;
  readonly accentLine: MeasuredLine;
  readonly primaryLine: MeasuredLine;
  readonly cardRect: Rect2D;
  readonly focal: FocalPointResult;
}

const DESKTOP_ZOOM_MEDIA_QUERY = "(min-width: 900px)";
const MIN_STICKY_FRAME_PX = 620;
const CARD_CORNER_RADIUS_PX = 24;

type Canvas2DWithTracking = CanvasRenderingContext2D & {
  letterSpacing?: string;
};

function applyFontAndTracking(
  ctx: CanvasRenderingContext2D,
  font: string,
  letterSpacing: string,
): void {
  ctx.font = font;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  const extended = ctx as Canvas2DWithTracking;
  if ("letterSpacing" in extended) {
    extended.letterSpacing = letterSpacing;
  }
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
): void {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  ctx.beginPath();
  if (r <= 0.25) {
    ctx.rect(x, y, w, h);
    ctx.closePath();
    return;
  }
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Puerta editorial reutilizable estilo Apple (Masked Headline Zoom-Out):
 * - Fase 0 (~95vh): pausa contemplando la maqueta 2.5D en su tamaño original
 *   exacto (nunca se expande ni cambia de tamaño).
 * - Fase 1 (~173vh): ventana tipográfica estricta (`source-in` sobre fondo
 *   100 % opaco `#ffffff`, cero fade blanco, cero blur) arrancando desde la "s"
 *   central de "oasis" con curva front-loaded para cerrar el espacio sobre la
 *   animación 2.5D inmóvil hasta aterrizar 1:1 en `scale = 1`.
 * - Fase 2 (~72vh): cambio de color suave hacia `#2a7d81` / `#0b1526` + entrada
 *   editorial de lazos, nota lateral e introducción, con relevo 0.000px al DOM.
 */
export function SolutionStageBrandTransition({
  solutionId,
  stageTitle,
  stageAriaLabel,
  brandStory,
}: SolutionStageBrandTransitionProps) {
  const runwayRef = useRef<HTMLElement | null>(null);
  const stickyRef = useRef<HTMLDivElement | null>(null);
  const canvasStageRef = useRef<HTMLDivElement | null>(null);
  const portalCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mirrorHeadingRef = useRef<HTMLDivElement | null>(null);
  const mirrorAccentRef = useRef<HTMLSpanElement | null>(null);
  const mirrorPrimaryTextRef = useRef<HTMLSpanElement | null>(null);

  const prefersReducedMotion = useReducedMotion();
  const headingUid = useId().replace(/:/g, "");
  const [isDesktopViewport, setIsDesktopViewport] = useState(false);
  const [isFibersActive, setIsFibersActive] = useState(false);
  const fibersActiveRef = useRef(false);

  // MotionValues conducidos directamente por el bucle rAF sin disparar re-renders React
  const stageHeadingOpacity = useMotionValue(1);
  const stageHeadingY = useMotionValue(0);
  const canvasFrameOpacity = useMotionValue(1);
  const portalCanvasOpacity = useMotionValue(0);
  const editorialBackdropOpacity = useMotionValue(0);
  const editorialFibersOpacity = useMotionValue(0);
  const editorialHeadlineOpacity = useMotionValue(0);
  const editorialMetaOpacity = useMotionValue(0);
  const editorialMetaY = useMotionValue(18);
  const stickyEditorialLayerOpacity = useMotionValue(1);
  const realBrandHeaderOpacity = useMotionValue(0);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return;
    }

    const mediaQuery = window.matchMedia(DESKTOP_ZOOM_MEDIA_QUERY);
    const syncViewport = () => setIsDesktopViewport(mediaQuery.matches);
    syncViewport();

    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", syncViewport);
      return () => mediaQuery.removeEventListener("change", syncViewport);
    }

    mediaQuery.addListener(syncViewport);
    return () => mediaQuery.removeListener(syncViewport);
  }, []);

  const isDesktopZoomActive = isDesktopViewport && !prefersReducedMotion;

  useEffect(() => {
    if (!isDesktopZoomActive || typeof window === "undefined") {
      stageHeadingOpacity.set(1);
      stageHeadingY.set(0);
      canvasFrameOpacity.set(1);
      portalCanvasOpacity.set(0);
      editorialBackdropOpacity.set(0);
      editorialFibersOpacity.set(0);
      editorialHeadlineOpacity.set(0);
      editorialMetaOpacity.set(0);
      editorialMetaY.set(18);
      stickyEditorialLayerOpacity.set(0);
      realBrandHeaderOpacity.set(1);
      fibersActiveRef.current = false;
      setIsFibersActive(false);
      return;
    }

    const portalCanvas = portalCanvasRef.current;
    const stageCtx = portalCanvas?.getContext("2d");
    if (!portalCanvas || !stageCtx) return;

    const maskBuffer = document.createElement("canvas");
    const maskCtx = maskBuffer.getContext("2d");
    const sceneBuffer = document.createElement("canvas");
    const sceneCtx = sceneBuffer.getContext("2d");
    if (!maskCtx || !sceneCtx) return;

    let layout: MeasuredLayout | null = null;
    let isRunwayVisible = true;
    let rafId = 0;

    const measureLayout = (): MeasuredLayout | null => {
      const stickyEl = stickyRef.current;
      const h2El = mirrorHeadingRef.current;
      const accentEl = mirrorAccentRef.current;
      const primaryEl = mirrorPrimaryTextRef.current;
      if (!stickyEl || !h2El || !accentEl || !primaryEl) return null;

      // Medir el propio portalCanvas para lograr alineación 0.000px incluso con scrollbar Windows
      const portalRect = portalCanvas.getBoundingClientRect();
      const vw = Math.max(Math.round(portalRect.width), 320);
      const vh = Math.max(Math.round(portalRect.height), MIN_STICKY_FRAME_PX);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const portalLeft = portalRect.left;
      const portalTop = portalRect.top;

      const pw = Math.floor(vw * dpr);
      const ph = Math.floor(vh * dpr);
      if (portalCanvas.width !== pw || portalCanvas.height !== ph) {
        portalCanvas.width = pw;
        portalCanvas.height = ph;
        maskBuffer.width = pw;
        maskBuffer.height = ph;
        sceneBuffer.width = pw;
        sceneBuffer.height = ph;
      }

      const computed = window.getComputedStyle(h2El);
      const fontSizePx = Number.parseFloat(computed.fontSize) || 96;
      const fontWeight = computed.fontWeight || "400";
      const fontFamily =
        computed.fontFamily || 'Georgia, "Times New Roman", serif';
      const font = `${fontWeight} ${fontSizePx.toFixed(2)}px ${fontFamily}`;
      const letterSpacing =
        computed.letterSpacing && computed.letterSpacing !== "normal"
          ? computed.letterSpacing
          : `${(-0.04 * fontSizePx).toFixed(3)}px`;

      maskCtx.save();
      maskCtx.setTransform(1, 0, 0, 1, 0, 0);
      applyFontAndTracking(maskCtx, font, letterSpacing);

      const measureLine = (el: HTMLElement, text: string): MeasuredLine => {
        const rect = el.getBoundingClientRect();
        const m =
          typeof maskCtx.measureText === "function"
            ? maskCtx.measureText(text)
            : null;
        const fontAscent =
          m &&
          typeof m.fontBoundingBoxAscent === "number" &&
          m.fontBoundingBoxAscent > 0
            ? m.fontBoundingBoxAscent
            : (m?.actualBoundingBoxAscent ?? fontSizePx * 0.72);
        const fontDescent =
          m &&
          typeof m.fontBoundingBoxDescent === "number" &&
          m.fontBoundingBoxDescent >= 0
            ? m.fontBoundingBoxDescent
            : (m?.actualBoundingBoxDescent ?? fontSizePx * 0.22);

        const left = rect.left - portalLeft;
        const top = rect.top - portalTop;
        const midY = top + rect.height / 2;
        const baselineY = midY + (fontAscent - fontDescent) / 2;

        return {
          text,
          x: left,
          baselineY,
          left,
          top,
          width: rect.width,
          height: rect.height,
        };
      };

      const accentLine = measureLine(accentEl, brandStory.headingAccent);
      const primaryLine = measureLine(primaryEl, brandStory.headingPrimary);

      // Medir la posición horizontal exacta de la letra pivote ("s" central de "Un oa[s]is")
      const pivotIdx = resolvePivotCharIndex(
        brandStory.headingAccent,
        brandStory.headingPrimaryAlignPrefix,
      );
      const pivotPrefix = brandStory.headingAccent.slice(0, pivotIdx);
      const pivotChar = brandStory.headingAccent[pivotIdx] ?? "s";
      const prefixWidth =
        typeof maskCtx.measureText === "function"
          ? maskCtx.measureText(pivotPrefix).width
          : accentLine.width * 0.56;
      const charEndWidth =
        typeof maskCtx.measureText === "function"
          ? maskCtx.measureText(
              brandStory.headingAccent.slice(0, pivotIdx + 1),
            ).width
          : accentLine.width * 0.68;
      maskCtx.restore();

      // Medir rectángulo fijo exacto de la maqueta 2.5D (se conserva constante en toda la transición)
      const frameEl =
        canvasStageRef.current?.querySelector<HTMLElement>(
          ".sw-solution-frame",
        );
      let cardRect: Rect2D;
      if (frameEl) {
        const fr = frameEl.getBoundingClientRect();
        cardRect = {
          x: fr.left - portalLeft,
          y: fr.top - portalTop,
          width: fr.width,
          height: fr.height,
        };
      } else {
        const w = Math.min(1092, vw - 48);
        const h = Math.min(640, (w * 9.4) / 16);
        cardRect = {
          x: (vw - w) / 2,
          y: (vh - h) / 2 + 24,
          width: w,
          height: h,
        };
      }

      // Calcular punto focal euclidiano EXCLUSIVAMENTE dentro de la "s" central de "oasis"
      const charLeft = accentLine.x + prefixWidth;
      const charWidth = Math.max(charEndWidth - prefixWidth, fontSizePx * 0.35);
      const pad = 10;
      const boxLeft = charLeft - pad;
      const boxTop = accentLine.top - pad;
      const boxW = charWidth + pad * 2;
      const boxH = accentLine.height + pad * 2;

      const sampleScale = 1.5;
      const sampleW = Math.max(48, Math.ceil(boxW * sampleScale));
      const sampleH = Math.max(48, Math.ceil(boxH * sampleScale));

      const sampleCanvas = document.createElement("canvas");
      sampleCanvas.width = sampleW;
      sampleCanvas.height = sampleH;
      const sctx = sampleCanvas.getContext("2d", { willReadFrequently: true });

      let focal: FocalPointResult = {
        fx: charLeft + charWidth * 0.5,
        fy: accentLine.top + accentLine.height * 0.54,
        r: Math.max(fontSizePx * 0.055, 5),
        startScale: 85,
      };

      if (
        sctx &&
        typeof sctx.fillText === "function" &&
        typeof sctx.getImageData === "function"
      ) {
        sctx.clearRect(0, 0, sampleW, sampleH);
        sctx.save();
        sctx.scale(sampleScale, sampleScale);
        sctx.translate(-boxLeft, -boxTop);
        sctx.fillStyle = "#000000";
        applyFontAndTracking(sctx, font, letterSpacing);
        sctx.fillText(pivotChar, charLeft, accentLine.baselineY);
        sctx.restore();

        const imgData = sctx.getImageData(0, 0, sampleW, sampleH);
        focal = findEuclideanFocalPointFromAlpha(
          imgData.data,
          sampleW,
          sampleH,
          {
            sampleScale,
            originX: boxLeft,
            originY: boxTop,
            targetCoverW: cardRect.width,
            targetCoverH: cardRect.height,
          },
        );
      }

      return {
        vw,
        vh,
        dpr,
        font,
        letterSpacing,
        accentLine,
        primaryLine,
        cardRect,
        focal,
      };
    };

    const readScrollMetrics = (): { progress: number; remainingPx: number } => {
      const runway = runwayRef.current;
      if (!runway) return { progress: 0, remainingPx: Number.POSITIVE_INFINITY };
      const rect = runway.getBoundingClientRect();
      const frameH = Math.max(window.innerHeight, MIN_STICKY_FRAME_PX);
      const travel = runway.offsetHeight - frameH;
      if (travel <= 1) return { progress: 0, remainingPx: Number.POSITIVE_INFINITY };
      const remainingPx = travel + rect.top;
      return {
        progress: clamp01(-rect.top / travel),
        remainingPx,
      };
    };

    const renderPortalFrame = (
      m: MeasuredLayout,
      state: ReturnType<typeof computeStageBrandZoomState>,
    ) => {
      const { vw, vh, dpr, focal, accentLine, primaryLine } = m;

      // Leer SIEMPRE el rectángulo vivo del card 2.5D asentado (evita cualquier salto +46px de ScrollReveal)
      let cardRect = m.cardRect;
      const liveFrameEl =
        canvasStageRef.current?.querySelector<HTMLElement>(
          ".sw-solution-frame",
        );
      if (liveFrameEl) {
        const pr = portalCanvas.getBoundingClientRect();
        const fr = liveFrameEl.getBoundingClientRect();
        if (fr.width > 10 && fr.height > 10) {
          cardRect = {
            x: fr.left - pr.left,
            y: fr.top - pr.top,
            width: fr.width,
            height: fr.height,
          };
        }
      }

      // 1) Fondo blanco 100 % opaco (cero fugas, cero fade blanco)
      stageCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      stageCtx.globalCompositeOperation = "source-over";
      stageCtx.globalAlpha = 1;
      stageCtx.fillStyle = "#ffffff";
      stageCtx.fillRect(0, 0, vw, vh);

      // 2) Preparar la máscara tipográfica en `maskBuffer` naciendo desde la "s" central
      //    sobre el centro exacto de la maqueta 2.5D inmóvil
      maskCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      maskCtx.globalCompositeOperation = "source-over";
      maskCtx.clearRect(0, 0, vw, vh);

      const cardCenterX = cardRect.x + cardRect.width / 2;
      const cardCenterY = cardRect.y + cardRect.height / 2;
      const w = 1 - state.zoomEasedT;
      const focalScreenX = cardCenterX * w + focal.fx * (1 - w);
      const focalScreenY = cardCenterY * w + focal.fy * (1 - w);

      // Distancia al vértice más lejano del card 2.5D desde el foco actual
      const maxCardCornerDist = Math.hypot(
        Math.max(
          Math.abs(focalScreenX - cardRect.x),
          Math.abs(cardRect.x + cardRect.width - focalScreenX),
        ),
        Math.max(
          Math.abs(focalScreenY - cardRect.y),
          Math.abs(cardRect.y + cardRect.height - focalScreenY),
        ),
      );

      maskCtx.fillStyle = "#000000";
      if (focal.r * state.scale > maxCardCornerDist * 1.04) {
        // 100 % de la maqueta 2.5D está estrictamente dentro de la tinta sólida de la "s"
        maskCtx.fillRect(0, 0, vw, vh);
      } else {
        maskCtx.save();
        maskCtx.translate(focalScreenX, focalScreenY);
        maskCtx.scale(state.scale, state.scale);
        maskCtx.translate(-focal.fx, -focal.fy);
        applyFontAndTracking(maskCtx, m.font, m.letterSpacing);
        maskCtx.fillText(accentLine.text, accentLine.x, accentLine.baselineY);
        maskCtx.fillText(
          primaryLine.text,
          primaryLine.x,
          primaryLine.baselineY,
        );
        maskCtx.restore();
      }

      // 3) Copiar el cuadro vivo de la maqueta 2.5D en `sceneBuffer` A SU TAMAÑO FIJO EXACTO
      //    (cero escalado, cero expansión: son únicamente las letras las que cierran el espacio)
      sceneCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      sceneCtx.clearRect(0, 0, vw, vh);

      const sourceCanvas =
        canvasStageRef.current?.querySelector<HTMLCanvasElement>(
          "canvas.sw-solution-canvas",
        );

      if (sourceCanvas && sourceCanvas.width > 0 && sourceCanvas.height > 0) {
        sceneCtx.save();
        drawRoundedRectPath(
          sceneCtx,
          cardRect.x,
          cardRect.y,
          cardRect.width,
          cardRect.height,
          CARD_CORNER_RADIUS_PX,
        );
        sceneCtx.clip();
        sceneCtx.drawImage(
          sourceCanvas,
          cardRect.x,
          cardRect.y,
          cardRect.width,
          cardRect.height,
        );

        // Velo de contraste suave SOLO cuando las letras cierran sobre fondo blanco
        if (state.contrastScrimAlpha > 0.002) {
          sceneCtx.fillStyle = `rgba(11, 21, 38, ${state.contrastScrimAlpha.toFixed(3)})`;
          sceneCtx.fillRect(
            cardRect.x,
            cardRect.y,
            cardRect.width,
            cardRect.height,
          );
        }

        sceneCtx.restore();
      }

      // 4) Composición `source-in` estricta: la 2.5D solo existe DENTRO de las letras
      maskCtx.setTransform(1, 0, 0, 1, 0, 0);
      maskCtx.globalCompositeOperation = "source-in";
      maskCtx.drawImage(sceneBuffer, 0, 0);

      // 5) Copiar sobre el lienzo blanco 100 % opaco
      stageCtx.setTransform(1, 0, 0, 1, 0, 0);
      stageCtx.drawImage(maskBuffer, 0, 0);
    };

    const applyProgress = () => {
      if (!layout) {
        layout = measureLayout();
      }
      const { progress: p, remainingPx } = readScrollMetrics();
      const startScale = layout ? layout.focal.startScale : 85;
      const state = computeStageBrandZoomState(p, startScale, remainingPx);

      stageHeadingOpacity.set(state.stageHeadingOpacity);
      stageHeadingY.set(state.stageHeadingY);
      // Ocultar el card DOM de fondo cuando el cierre blanco toma el control (incluyendo #oasis-de-luz)
      canvasFrameOpacity.set(state.solidBackdropActive ? 0 : 1);
      portalCanvasOpacity.set(state.portalActive ? 1 : 0);
      editorialBackdropOpacity.set(state.solidBackdropActive ? 1 : 0);
      editorialFibersOpacity.set(state.editorialMetaOpacity * 0.78);
      editorialHeadlineOpacity.set(state.editorialHeadlineOpacity);
      editorialMetaOpacity.set(state.editorialMetaOpacity);
      editorialMetaY.set(state.editorialMetaY);
      stickyEditorialLayerOpacity.set(state.handoffToRealSection ? 0 : 1);
      realBrandHeaderOpacity.set(state.handoffToRealSection ? 1 : 0);

      const nextFibersActive = state.editorialMetaOpacity > 0.01;
      if (fibersActiveRef.current !== nextFibersActive) {
        fibersActiveRef.current = nextFibersActive;
        setIsFibersActive(nextFibersActive);
      }

      if (state.portalActive && layout) {
        renderPortalFrame(layout, state);
      }
    };

    const tick = () => {
      if (isRunwayVisible) {
        applyProgress();
      }
      rafId = window.requestAnimationFrame(tick);
    };

    const handleResize = () => {
      layout = measureLayout();
      applyProgress();
    };

    const isTargetingBrandStoryAnchor = (): boolean => {
      const rawHash = window.location.hash;
      if (!rawHash || rawHash.length <= 1) return false;
      try {
        return decodeURIComponent(rawHash.slice(1)) === brandStory.anchorId;
      } catch {
        return rawHash.slice(1) === brandStory.anchorId;
      }
    };

    let userInteractedSinceMount = false;
    const markUserInteracted = () => {
      userInteractedSinceMount = true;
    };

    const alignToSettledBrandStory = () => {
      if (!isTargetingBrandStoryAnchor()) return;
      const runway = runwayRef.current;
      if (!runway) return;
      const rect = runway.getBoundingClientRect();
      const frameH = Math.max(window.innerHeight, MIN_STICKY_FRAME_PX);
      const travel = runway.offsetHeight - frameH;
      if (travel <= 1) return;

      // Posición exacta donde remainingPx === 0 y progress === 1:
      // el título "oasis de luz" queda ya revelado y listo para bajar por la sección.
      const settledY = Math.max(0, Math.round(rect.top + window.scrollY + travel));
      window.scrollTo({ top: settledY, behavior: "instant" as ScrollBehavior });
      window.dispatchEvent(
        new CustomEvent("panelios:sync-scroll", { detail: { top: settledY } }),
      );
      applyProgress();
    };

    const handleScroll = () => {
      applyProgress();
    };

    const handleHashChange = () => {
      if (isTargetingBrandStoryAnchor()) {
        userInteractedSinceMount = false;
        alignToSettledBrandStory();
      } else {
        applyProgress();
      }
    };

    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined" && runwayRef.current) {
      io = new IntersectionObserver(
        (entries) => {
          isRunwayVisible = entries.some((entry) => entry.isIntersecting);
          if (isRunwayVisible) {
            applyProgress();
          }
        },
        { rootMargin: "200px 0px 200px 0px" },
      );
      io.observe(runwayRef.current);
    }

    layout = measureLayout();
    let alignRaf1 = 0;
    let alignRaf2 = 0;
    if (isTargetingBrandStoryAnchor()) {
      alignToSettledBrandStory();
      alignRaf1 = window.requestAnimationFrame(() => {
        if (!userInteractedSinceMount) {
          alignToSettledBrandStory();
        }
        alignRaf2 = window.requestAnimationFrame(() => {
          if (!userInteractedSinceMount) {
            alignToSettledBrandStory();
          }
        });
      });
    } else {
      applyProgress();
    }

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        layout = measureLayout();
        if (!userInteractedSinceMount && isTargetingBrandStoryAnchor()) {
          alignToSettledBrandStory();
        } else {
          applyProgress();
        }
      });
    }

    window.addEventListener("wheel", markUserInteracted, { passive: true });
    window.addEventListener("touchstart", markUserInteracted, { passive: true });
    window.addEventListener("keydown", markUserInteracted, { passive: true });
    window.addEventListener("resize", handleResize, { passive: true });
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("hashchange", handleHashChange, {
      passive: true,
    });
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      if (alignRaf1) window.cancelAnimationFrame(alignRaf1);
      if (alignRaf2) window.cancelAnimationFrame(alignRaf2);
      io?.disconnect();
      window.removeEventListener("wheel", markUserInteracted);
      window.removeEventListener("touchstart", markUserInteracted);
      window.removeEventListener("keydown", markUserInteracted);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("hashchange", handleHashChange);
    };
  }, [
    isDesktopZoomActive,
    brandStory.anchorId,
    brandStory.headingAccent,
    brandStory.headingPrimary,
    brandStory.headingPrimaryAlignPrefix,
    stageHeadingOpacity,
    stageHeadingY,
    canvasFrameOpacity,
    portalCanvasOpacity,
    editorialBackdropOpacity,
    editorialFibersOpacity,
    editorialHeadlineOpacity,
    editorialMetaOpacity,
    editorialMetaY,
    stickyEditorialLayerOpacity,
    realBrandHeaderOpacity,
  ]);

  return (
    <>
      <section
        ref={runwayRef}
        className={`solution-stage-section${
          isDesktopZoomActive ? " solution-stage-section--zoom-bridge" : ""
        }`}
        data-solution-section="stage"
        data-stage-brand-transition={
          isDesktopZoomActive ? "apple-zoom-out" : "fallback-flow"
        }
        aria-labelledby="solution-stage-heading"
      >
        <div
          ref={stickyRef}
          className={`solution-zoom-sticky${
            isDesktopZoomActive ? " is-active" : ""
          }`}
        >
          {/* Capa 1: Escenario 2.5D limpio a su tamaño fijo original */}
          <div ref={canvasStageRef} className="solution-zoom-canvas-stage">
            <motion.div
              className="solution-zoom-stage-heading-wrap"
              style={
                isDesktopZoomActive
                  ? { opacity: stageHeadingOpacity, y: stageHeadingY }
                  : undefined
              }
            >
              <RevealText
                as="h2"
                id="solution-stage-heading"
                className="form-section-title flow-stage-title"
                text={stageTitle}
                baseDelayMs={SECTION_CASCADE_DELAYS_MS.headingSolo}
              />
            </motion.div>

            <ScrollReveal
              className="flow-canvas-grid"
              variant="card"
              delayMs={SECTION_CASCADE_DELAYS_MS.cards}
            >
              <motion.div
                className="solution-zoom-canvas-frame"
                style={
                  isDesktopZoomActive
                    ? { opacity: canvasFrameOpacity }
                    : undefined
                }
              >
                <SolutionCanvasStage
                  solution={solutionId}
                  ariaLabel={stageAriaLabel}
                />
              </motion.div>
            </ScrollReveal>
          </div>

          {/* Capa 2: Canvas portal estricto `source-in` (fondo blanco 100 % opaco + ventana desde "s") */}
          {isDesktopZoomActive ? (
            <motion.canvas
              ref={portalCanvasRef}
              className="solution-zoom-portal-canvas"
              data-zoom-portal-canvas="true"
              aria-hidden="true"
              style={{ opacity: portalCanvasOpacity }}
            />
          ) : null}

          {/* Capa 3A: Fondo blanco + GhostFibers (aparece con el título en Fase 2 y se mantiene sin salto al hacer scroll) */}
          {isDesktopZoomActive ? (
            <div className="solution-zoom-editorial-bg" aria-hidden="true">
              <motion.div
                className="solution-zoom-solid-backdrop"
                style={{ opacity: editorialBackdropOpacity }}
              />
              <motion.div
                className="solution-zoom-fibers-layer"
                data-brand-story-fibers={isFibersActive ? "visible" : "hidden"}
                style={{ opacity: editorialFibersOpacity }}
              >
                <GhostFibers
                  className="solution-brand-story-fibers-canvas"
                  glowColor="#85ced1"
                  lineColor="#81bfc2"
                  secondaryColor="#a7f0f3"
                  layers={1}
                  twist={1.5}
                  threads={54}
                  particles={0.15}
                  sparkle={0.35}
                  foldGlow={1.5}
                  glow={0.6}
                  depthOfField={0.6}
                  flow={0.05}
                  volume={0.3}
                  lightMode={true}
                  vignette={0.35}
                  intro={false}
                  paused={!isFibersActive}
                />
              </motion.div>
            </div>
          ) : null}

          {/* Capa 3B: Aterrizaje editorial 1:1 del texto (cambio de color a #2a7d81 / #0b1526 + nota e intro) */}
          {isDesktopZoomActive ? (
            <motion.div
              className="solution-zoom-editorial-layer"
              aria-hidden="true"
              style={{ opacity: stickyEditorialLayerOpacity }}
            >
              <div className="solution-zoom-editorial-slot">
                <div className="solution-brand-story-header">
                  <div className="solution-brand-story-top">
                    <motion.div
                      ref={mirrorHeadingRef}
                      className="solution-brand-story-display"
                      style={{ opacity: editorialHeadlineOpacity }}
                      data-zoom-settled-headline={`mirror-${headingUid}`}
                    >
                      <span
                        ref={mirrorAccentRef}
                        className="solution-brand-story-accent"
                      >
                        {brandStory.headingAccent}
                      </span>
                      <span className="solution-brand-story-primary">
                        {brandStory.headingPrimaryAlignPrefix ? (
                          <span
                            className="solution-brand-story-align-spacer"
                            aria-hidden="true"
                          >
                            {brandStory.headingPrimaryAlignPrefix}
                          </span>
                        ) : null}
                        <span ref={mirrorPrimaryTextRef}>
                          {brandStory.headingPrimary}
                        </span>
                      </span>
                    </motion.div>

                    <motion.p
                      className="solution-brand-story-side-note"
                      style={{
                        opacity: editorialMetaOpacity,
                        y: editorialMetaY,
                      }}
                    >
                      {brandStory.sideNote}
                    </motion.p>
                  </div>

                  <motion.div
                    className="solution-brand-story-intro"
                    style={{
                      opacity: editorialMetaOpacity,
                      y: editorialMetaY,
                    }}
                  >
                    <p className="solution-brand-story-eyebrow">
                      {brandStory.eyebrow}
                    </p>
                    <p className="solution-brand-story-lead">
                      {brandStory.leadParagraph}
                    </p>
                  </motion.div>
                </div>
              </div>
            </motion.div>
          ) : null}
        </div>
      </section>

      <SolutionBrandStory
        story={brandStory}
        zoomCoupled={isDesktopZoomActive}
        coupledHeaderOpacity={
          isDesktopZoomActive ? realBrandHeaderOpacity : undefined
        }
        renderFibers={!isDesktopZoomActive}
      />
    </>
  );
}
