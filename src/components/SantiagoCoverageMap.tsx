"use client";

import React, {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
} from "react";
import {
  MAP_VIEWBOX_HEIGHT,
  MAP_VIEWBOX_WIDTH,
  OUTER_SILHOUETTE_PATH_D,
  REDUCED_MOTION_STATIC_ARCS,
  RESTING_NODE_RADIUS_SVG,
  SANTIAGO_COMMUNES,
  generateSilhouetteDotMatrix,
  getAlphabeticalCommuneIds,
  type SantiagoCommunePolygon,
} from "@/lib/santiago-map-data";
import {
  advanceSignalSimulation,
  computeBezierSubpath,
  computeBezierSubpathPoints,
  computeClampedLabelPosition,
  computeCommunalWaveState,
  computeQuadraticControlPoint,
  createInitialInteractionState,
  createInitialSimulationState,
  findCommuneAtPoint,
  getActiveLabelCommuneId,
  mapInteractionReducer,
  shiftSimulationClock,
  type ClampedLabelPosition,
  type MapInteractionAction,
  type MapInteractionState,
  type SignalSimulationState,
} from "@/lib/santiago-map-logic";
import "./santiago-coverage-map.css";

export interface SantiagoCoverageMapProps {
  readonly rng?: () => number;
}

type MotionMode = "pending" | "normal" | "reduced";

const COMMUNE_BY_ID: ReadonlyMap<string, SantiagoCommunePolygon> = new Map(
  SANTIAGO_COMMUNES.map((commune) => [commune.id, commune]),
);

const ALPHABETICAL_IDS: readonly string[] =
  getAlphabeticalCommuneIds(SANTIAGO_COMMUNES);

const SILHOUETTE_DOTS = generateSilhouetteDotMatrix();

/** Colapsa ~1.200 círculos individuales en 1 único <path> SVG (cero costo de repintado). */
const SILHOUETTE_DOTS_PATH_D = SILHOUETTE_DOTS.map(
  (dot) => `M${dot.x} ${dot.y}h0.01`,
).join("");

const STATIC_ARC_GEOMETRIES = REDUCED_MOTION_STATIC_ARCS.flatMap(
  ([fromId, toId]) => {
    const from = COMMUNE_BY_ID.get(fromId);
    const to = COMMUNE_BY_ID.get(toId);
    if (!from || !to) {
      return [];
    }
    const control = computeQuadraticControlPoint(from, to);
    const { pathD } = computeBezierSubpath(from, control, to, 0, 1);
    return [{ key: `${fromId}-${toId}`, fromId, toId, pathD }];
  },
);

const BEAM_TRAIL_SPAN = 0.36;
const BEAM_CORE_SPAN = 0.14;
const TOUCH_SNAP_RADIUS_SVG = 14;
const LABEL_GAP_PX = 14;
const LABEL_MARGIN_PX = 12;

let cachedCommunePath2D: Map<string, Path2D> | null = null;

function getCommunePath2DMap(): Map<string, Path2D> | null {
  if (typeof Path2D === "undefined") {
    return null;
  }
  if (!cachedCommunePath2D) {
    cachedCommunePath2D = new Map(
      SANTIAGO_COMMUNES.map((commune) => [
        commune.id,
        new Path2D(commune.pathD),
      ]),
    );
  }
  return cachedCommunePath2D;
}

function interactionReducerWrapper(
  state: MapInteractionState,
  action: MapInteractionAction,
): MapInteractionState {
  return mapInteractionReducer(state, action, ALPHABETICAL_IDS);
}

function getNowMs(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function estimateLabelWidth(name: string): number {
  return Math.min(248, Math.max(92, name.length * 8.6 + 30));
}

function isDescendantTarget(
  container: Element | null | undefined,
  target: EventTarget | null | undefined,
): boolean {
  return Boolean(
    container && target instanceof Node && container.contains(target),
  );
}

const BaseCommuneBoundariesLayer = memo(function BaseCommuneBoundariesLayer() {
  return (
    <g
      className="sw-map-internal-boundaries"
      data-map-layer="internal-boundaries"
      aria-hidden="true"
    >
      {SANTIAGO_COMMUNES.map((commune) => (
        <path
          key={commune.id}
          d={commune.pathD}
          className="sw-map-commune-base"
        />
      ))}
    </g>
  );
});

const SilhouetteDotMatrixLayer = memo(function SilhouetteDotMatrixLayer() {
  return (
    <g
      className="sw-map-dot-matrix"
      data-map-layer="dot-matrix"
      aria-hidden="true"
    >
      <path
        d={SILHOUETTE_DOTS_PATH_D}
        data-dot-count={SILHOUETTE_DOTS.length}
        className="sw-map-matrix-dot"
      />
    </g>
  );
});

const OuterContourLayer = memo(function OuterContourLayer() {
  return (
    <g
      className="sw-map-outer-contour-layer"
      data-map-layer="outer-contour"
      aria-hidden="true"
    >
      <path d={OUTER_SILHOUETTE_PATH_D} className="sw-map-outer-contour" />
    </g>
  );
});

const StaticArcsLayer = memo(function StaticArcsLayer() {
  return (
    <g
      className="sw-map-static-arcs"
      data-map-layer="static-arcs"
      aria-hidden="true"
    >
      {STATIC_ARC_GEOMETRIES.map((arc) => (
        <path
          key={arc.key}
          data-static-arc={arc.key}
          d={arc.pathD}
          className="sw-map-static-arc"
        />
      ))}
    </g>
  );
});

interface CommunePolygonItemProps {
  readonly commune: SantiagoCommunePolygon;
  readonly isActive: boolean;
  readonly isPinned: boolean;
  readonly isFocused: boolean;
  readonly isTabStop: boolean;
  readonly onRegisterNode: (communeId: string, el: SVGGElement | null) => void;
  readonly onPointerDown: (event: React.PointerEvent<SVGGElement>) => void;
  readonly onMouseEnter: (communeId: string) => void;
  readonly onMouseLeave: (
    communeId: string,
    relatedTarget: EventTarget | null,
  ) => void;
  readonly onClick: (
    communeId: string,
    event: React.MouseEvent<SVGGElement>,
  ) => void;
  readonly onFocus: (communeId: string) => void;
  readonly onKeyDown: (event: React.KeyboardEvent<SVGGElement>) => void;
}

const CommunePolygonItem = memo(function CommunePolygonItem({
  commune,
  isActive,
  isPinned,
  isFocused,
  isTabStop,
  onRegisterNode,
  onPointerDown,
  onMouseEnter,
  onMouseLeave,
  onClick,
  onFocus,
  onKeyDown,
}: CommunePolygonItemProps) {
  const setRef = useCallback(
    (el: SVGGElement | null) => {
      onRegisterNode(commune.id, el);
    },
    [commune.id, onRegisterNode],
  );

  const handleMouseEnter = useCallback(() => {
    onMouseEnter(commune.id);
  }, [commune.id, onMouseEnter]);

  const handleMouseLeave = useCallback(
    (event: React.MouseEvent<SVGGElement>) => {
      onMouseLeave(commune.id, event.relatedTarget);
    },
    [commune.id, onMouseLeave],
  );

  const handleClick = useCallback(
    (event: React.MouseEvent<SVGGElement>) => {
      onClick(commune.id, event);
    },
    [commune.id, onClick],
  );

  const handleFocus = useCallback(() => {
    onFocus(commune.id);
  }, [commune.id, onFocus]);

  return (
    <g
      ref={setRef}
      role="button"
      tabIndex={isTabStop ? 0 : -1}
      aria-label={commune.name}
      aria-pressed={isPinned}
      data-commune-id={commune.id}
      data-commune-name={commune.name}
      data-node-state={isActive ? "active" : "resting"}
      className={`sw-map-node${isActive ? " is-active" : ""}${isFocused ? " is-focused" : ""}`}
      onPointerDown={onPointerDown}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onClick={handleClick}
      onFocus={handleFocus}
      onKeyDown={onKeyDown}
    >
      <path
        d={commune.pathD}
        className="sw-map-commune-polygon"
        data-commune-polygon={commune.id}
      />
      {isActive ? (
        <circle
          cx={commune.x}
          cy={commune.y}
          r={10.5}
          className="sw-map-node-halo"
          aria-hidden="true"
        />
      ) : null}
      <circle
        cx={commune.x}
        cy={commune.y}
        r={13}
        className="sw-map-node-focus-ring"
        aria-hidden="true"
      />
      <circle
        cx={commune.x}
        cy={commune.y}
        r={isActive ? 5.2 : RESTING_NODE_RADIUS_SVG}
        className="sw-map-node-core"
      />
    </g>
  );
});

/**
 * Dibuja los haces curvos Aqua Volt y las olas expansivas recortadas al
 * polígono exacto de cada comuna en el `<canvas>` dedicado (< 0.6 ms/cuadro).
 */
function renderMapEffectsToCanvas(
  ctx: CanvasRenderingContext2D,
  widthPx: number,
  heightPx: number,
  sim: SignalSimulationState,
): void {
  if (widthPx <= 0 || heightPx <= 0) {
    return;
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, widthPx, heightPx);

  const scale = Math.min(
    widthPx / MAP_VIEWBOX_WIDTH,
    heightPx / MAP_VIEWBOX_HEIGHT,
  );
  const offsetX = (widthPx - MAP_VIEWBOX_WIDTH * scale) / 2;
  const offsetY = (heightPx - MAP_VIEWBOX_HEIGHT * scale) / 2;

  ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);

  const nowMs = sim.lastTickMs;
  const pathMap = getCommunePath2DMap();

  // 1) Olas expansivas radiales estrictamente recortadas al polígono de cada comuna (RF-12)
  for (let i = 0; i < sim.ripples.length; i += 1) {
    const ripple = sim.ripples[i];
    const target = COMMUNE_BY_ID.get(ripple.communeId);
    if (!target) continue;

    const progress = clampUnit((nowMs - ripple.startedAtMs) / ripple.durationMs);
    const wave = computeCommunalWaveState(progress, target.maxRadius);
    const polyPath = pathMap?.get(target.id);

    ctx.save();
    if (polyPath) {
      ctx.clip(polyPath);
      if (wave.surfaceFlashOpacity > 0.002) {
        ctx.fillStyle = `rgba(133, 206, 209, ${wave.surfaceFlashOpacity.toFixed(3)})`;
        ctx.fill(polyPath);
      }
    }

    if (wave.waveOpacity > 0.002 && wave.radius > 0.5) {
      const grad = ctx.createRadialGradient(
        target.x,
        target.y,
        0,
        target.x,
        target.y,
        wave.radius,
      );
      grad.addColorStop(
        0,
        `rgba(133, 206, 209, ${(0.06 * wave.waveOpacity).toFixed(3)})`,
      );
      grad.addColorStop(
        0.56,
        `rgba(133, 206, 209, ${(0.2 * wave.waveOpacity).toFixed(3)})`,
      );
      grad.addColorStop(
        0.86,
        `rgba(133, 206, 209, ${(0.56 * wave.waveOpacity).toFixed(3)})`,
      );
      grad.addColorStop(1, "rgba(133, 206, 209, 0)");

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(target.x, target.y, wave.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(133, 206, 209, ${wave.waveOpacity.toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(target.x, target.y, wave.radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (polyPath && wave.borderFlashOpacity > 0.002) {
      ctx.strokeStyle = `rgba(133, 206, 209, ${wave.borderFlashOpacity.toFixed(3)})`;
      ctx.lineWidth = 1.7;
      ctx.stroke(polyPath);
    }

    if (wave.borderFlashOpacity > 0.002) {
      ctx.fillStyle = `rgba(133, 206, 209, ${wave.borderFlashOpacity.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(target.x, target.y, RESTING_NODE_RADIUS_SVG + 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 2) Haces curvos luminosos con estela progresiva en Aqua Volt (RF-11)
  ctx.lineCap = "round";
  for (let i = 0; i < sim.beams.length; i += 1) {
    const beam = sim.beams[i];
    const from = COMMUNE_BY_ID.get(beam.fromId);
    const to = COMMUNE_BY_ID.get(beam.toId);
    if (!from || !to) continue;

    const progress = clampUnit((nowMs - beam.startedAtMs) / beam.durationMs);
    const control = computeQuadraticControlPoint(from, to);

    // Guía sutil del arco completo
    ctx.strokeStyle = "rgba(133, 206, 209, 0.1)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.quadraticCurveTo(control.x, control.y, to.x, to.y);
    ctx.stroke();

    // Estela Aqua Volt
    const trailStart = Math.max(0, progress - BEAM_TRAIL_SPAN);
    const trail = computeBezierSubpathPoints(
      from,
      control,
      to,
      trailStart,
      progress,
    );
    ctx.strokeStyle = "rgba(133, 206, 209, 0.88)";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(trail.q0.x, trail.q0.y);
    ctx.quadraticCurveTo(trail.q1.x, trail.q1.y, trail.q2.x, trail.q2.y);
    ctx.stroke();

    // Núcleo blanco luminoso
    const coreStart = Math.max(0, progress - BEAM_CORE_SPAN);
    const core = computeBezierSubpathPoints(
      from,
      control,
      to,
      coreStart,
      progress,
    );
    ctx.strokeStyle = "rgba(248, 250, 252, 0.72)";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(core.q0.x, core.q0.y);
    ctx.quadraticCurveTo(core.q1.x, core.q1.y, core.q2.x, core.q2.y);
    ctx.stroke();

    // Cabeza luminosa y chispa central
    ctx.fillStyle = "#85ced1";
    ctx.beginPath();
    ctx.arc(trail.q2.x, trail.q2.y, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.arc(trail.q2.x, trail.q2.y, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function SantiagoCoverageMap({ rng }: SantiagoCoverageMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const nodeRefs = useRef<Map<string, SVGGElement>>(new Map());
  const pendingFocusIdRef = useRef<string | null>(null);
  const lastInputWasTouchRef = useRef(false);
  const pendingLeaveCommuneRef = useRef<string | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      pendingLeaveCommuneRef.current = null;
    };
  }, []);

  const rngRef = useRef<() => number>(rng ?? Math.random);
  rngRef.current = rng ?? Math.random;

  const [interactionState, dispatch] = useReducer(
    interactionReducerWrapper,
    ALPHABETICAL_IDS,
    createInitialInteractionState,
  );
  const interactionStateRef = useRef<MapInteractionState>(interactionState);
  interactionStateRef.current = interactionState;

  const [motionMode, setMotionMode] = useState<MotionMode>("pending");
  const [isInViewport, setIsInViewport] = useState(true);
  const [isDocumentVisible, setIsDocumentVisible] = useState(true);

  // Estado de simulación 100 % en refs: 0 re-renders React por segundo durante rAF
  const simStateRef = useRef<SignalSimulationState | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const impactedIdsRef = useRef<Set<string>>(new Set());

  const [labelPosition, setLabelPosition] = useState<ClampedLabelPosition>({
    left: LABEL_MARGIN_PX,
    top: LABEL_MARGIN_PX,
    placement: "above",
  });

  const activeCommuneId = getActiveLabelCommuneId(interactionState);
  const activeCommuneIdRef = useRef<string | null>(activeCommuneId);
  activeCommuneIdRef.current = activeCommuneId;

  const activeCommune = activeCommuneId
    ? (COMMUNE_BY_ID.get(activeCommuneId) ?? null)
    : null;
  const tabStopCommuneId =
    interactionState.focusedId ?? interactionState.lastKeyboardId;

  // Sincroniza clases `.is-impacted` directo en DOM sin pasar por React state
  const syncImpactedNodesInDom = useCallback(
    (nextImpactedIds: ReadonlySet<string>) => {
      const prev = impactedIdsRef.current;
      const activeId = activeCommuneIdRef.current;

      for (const id of prev) {
        if (!nextImpactedIds.has(id)) {
          const el = nodeRefs.current.get(id);
          if (el) {
            el.classList.remove("is-impacted");
            if (id !== activeId) {
              el.setAttribute("data-node-state", "resting");
            }
          }
        }
      }

      for (const id of nextImpactedIds) {
        if (!prev.has(id)) {
          const el = nodeRefs.current.get(id);
          if (el) {
            el.classList.add("is-impacted");
            if (id !== activeId) {
              el.setAttribute("data-node-state", "impacted");
            }
          }
        }
      }

      impactedIdsRef.current = new Set(nextImpactedIds);
    },
    [],
  );

  // Reaplicar estado `.is-impacted` si React actualiza `className` de una comuna al cambiar `activeCommuneId`
  useLayoutEffect(() => {
    for (const id of impactedIdsRef.current) {
      const el = nodeRefs.current.get(id);
      if (el) {
        el.classList.add("is-impacted");
        if (id !== activeCommuneId) {
          el.setAttribute("data-node-state", "impacted");
        }
      }
    }
  }, [activeCommuneId]);

  // Preferencia de movimiento reducido inicial y conmutación en vivo (RF-18)
  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      setMotionMode("normal");
      return;
    }

    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    setMotionMode(mediaQuery.matches ? "reduced" : "normal");

    const handleChange = (event: MediaQueryListEvent) => {
      setMotionMode(event.matches ? "reduced" : "normal");
    };

    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", handleChange);
      return () => {
        mediaQuery.removeEventListener("change", handleChange);
      };
    }

    if (typeof mediaQuery.addListener === "function") {
      mediaQuery.addListener(handleChange);
      return () => {
        mediaQuery.removeListener(handleChange);
      };
    }

    return undefined;
  }, []);

  // Pausa automática cuando el mapa sale del viewport (RF-13, RNF-4)
  useEffect(() => {
    const containerEl = containerRef.current;
    if (
      !containerEl ||
      typeof window === "undefined" ||
      typeof window.IntersectionObserver !== "function"
    ) {
      return undefined;
    }

    const observer = new window.IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        if (!entry) return;
        setIsInViewport(entry.isIntersecting || entry.intersectionRatio > 0);
      },
      { threshold: 0 },
    );

    observer.observe(containerEl);
    return () => {
      observer.disconnect();
    };
  }, []);

  // Pausa automática cuando la pestaña queda inactiva (RF-13, RNF-4)
  useEffect(() => {
    if (typeof document === "undefined") {
      return undefined;
    }

    const syncVisibility = () => {
      setIsDocumentVisible(document.visibilityState !== "hidden");
    };

    syncVisibility();
    document.addEventListener("visibilitychange", syncVisibility);
    return () => {
      document.removeEventListener("visibilitychange", syncVisibility);
    };
  }, []);

  // Ajuste de resolución Retina del `<canvas>` de efectos SOLO cuando cambia el tamaño del contenedor
  useEffect(() => {
    const stageEl = stageRef.current;
    const canvasEl = fxCanvasRef.current;
    if (!stageEl || !canvasEl || typeof window === "undefined") {
      return undefined;
    }

    const syncCanvasSize = () => {
      const rect = stageEl.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pw = Math.max(1, Math.round(rect.width * dpr));
      const ph = Math.max(1, Math.round(rect.height * dpr));
      if (canvasEl.width !== pw || canvasEl.height !== ph) {
        canvasEl.width = pw;
        canvasEl.height = ph;
        const ctx = canvasEl.getContext("2d");
        if (ctx && simStateRef.current) {
          renderMapEffectsToCanvas(ctx, pw, ph, simStateRef.current);
        }
      }
    };

    syncCanvasSize();
    window.addEventListener("resize", syncCanvasSize, { passive: true });

    let ro: ResizeObserver | null = null;
    if (typeof window.ResizeObserver === "function") {
      ro = new window.ResizeObserver(syncCanvasSize);
      ro.observe(stageEl);
    }

    return () => {
      window.removeEventListener("resize", syncCanvasSize);
      ro?.disconnect();
    };
  }, []);

  // Bucle de animación 100 % fuera de React (Canvas FX + 0 setState por cuadro) (RF-11, RF-12, RF-13, RF-18)
  const isAnimationActive =
    motionMode === "normal" && isInViewport && isDocumentVisible;

  useEffect(() => {
    const canvasEl = fxCanvasRef.current;
    const ctx = canvasEl?.getContext("2d") ?? null;

    const updateCanvasDataAttrs = (
      beamCount: number,
      rippleCommunes: readonly string[],
    ) => {
      if (!canvasEl) return;
      const beamStr = String(beamCount);
      if (canvasEl.dataset.activeBeams !== beamStr) {
        canvasEl.dataset.activeBeams = beamStr;
      }
      const rippleStr = String(rippleCommunes.length);
      if (canvasEl.dataset.activeRipples !== rippleStr) {
        canvasEl.dataset.activeRipples = rippleStr;
      }
      const communesStr = rippleCommunes.join(",");
      if (canvasEl.dataset.rippleCommunes !== communesStr) {
        canvasEl.dataset.rippleCommunes = communesStr;
      }
    };

    if (!isAnimationActive) {
      if (rafIdRef.current !== null && typeof window !== "undefined") {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      if (motionMode === "reduced") {
        simStateRef.current = null;
        syncImpactedNodesInDom(new Set());
        if (ctx && canvasEl) {
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
        }
        updateCanvasDataAttrs(0, []);
      }
      return undefined;
    }

    let cancelled = false;
    const nowMs = getNowMs();

    if (simStateRef.current === null) {
      simStateRef.current = createInitialSimulationState(
        SANTIAGO_COMMUNES,
        nowMs,
        undefined,
        rngRef.current,
      );
    } else {
      const pausedDelta = nowMs - simStateRef.current.lastTickMs;
      simStateRef.current = shiftSimulationClock(
        simStateRef.current,
        pausedDelta,
      );
    }

    const paintState = (state: SignalSimulationState) => {
      const nextImpacted = new Set<string>();
      const rippleCommunes: string[] = [];
      for (let i = 0; i < state.ripples.length; i += 1) {
        const cid = state.ripples[i].communeId;
        nextImpacted.add(cid);
        rippleCommunes.push(cid);
      }

      syncImpactedNodesInDom(nextImpacted);
      updateCanvasDataAttrs(state.beams.length, rippleCommunes);

      if (ctx && canvasEl && canvasEl.width > 0 && canvasEl.height > 0) {
        renderMapEffectsToCanvas(ctx, canvasEl.width, canvasEl.height, state);
      }
    };

    paintState(simStateRef.current);

    const tick = (frameTimeMs: number) => {
      if (cancelled || simStateRef.current === null) {
        return;
      }
      const effectiveNow = Number.isFinite(frameTimeMs)
        ? frameTimeMs
        : getNowMs();
      const next = advanceSignalSimulation(
        simStateRef.current,
        SANTIAGO_COMMUNES,
        effectiveNow,
        undefined,
        rngRef.current,
      );
      simStateRef.current = next;
      paintState(next);
      rafIdRef.current = window.requestAnimationFrame(tick);
    };

    rafIdRef.current = window.requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, [isAnimationActive, motionMode, syncImpactedNodesInDom]);

  // Sincroniza el foco del DOM tras navegación por teclado (RF-17)
  useEffect(() => {
    const pendingId = pendingFocusIdRef.current;
    if (!pendingId || pendingId !== interactionState.focusedId) {
      return;
    }
    const targetNode = nodeRefs.current.get(pendingId);
    pendingFocusIdRef.current = null;
    if (targetNode && document.activeElement !== targetNode) {
      targetNode.focus();
    }
  }, [interactionState.focusedId]);

  // Escape global cuando la etiqueta está visible (WCAG 1.4.13 + RF-15)
  useEffect(() => {
    if (!activeCommuneId) {
      return undefined;
    }
    const handleWindowKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        dispatch({ type: "KEY_ESCAPE" });
      }
    };
    window.addEventListener("keydown", handleWindowKeyDown);
    return () => {
      window.removeEventListener("keydown", handleWindowKeyDown);
    };
  }, [activeCommuneId]);

  // Clamping dinámico de la etiqueta flotante dentro de los límites visibles del mapa (RF-16)
  const recomputeLabelPosition = useCallback(() => {
    if (!activeCommune) {
      return;
    }

    const containerEl = containerRef.current;
    const svgEl = svgRef.current;
    const tooltipEl = tooltipRef.current;

    const containerRect = containerEl?.getBoundingClientRect();
    const svgRect = svgEl?.getBoundingClientRect();
    const tooltipRect = tooltipEl?.getBoundingClientRect();

    const hasContainerBox =
      containerRect !== undefined &&
      containerRect.width > 0 &&
      containerRect.height > 0;
    const hasSvgBox =
      svgRect !== undefined && svgRect.width > 0 && svgRect.height > 0;

    let containerWidth = MAP_VIEWBOX_WIDTH;
    let containerHeight = MAP_VIEWBOX_HEIGHT;
    let nodeX = activeCommune.x;
    let nodeY = activeCommune.y;

    if (hasContainerBox && hasSvgBox) {
      containerWidth = containerRect.width;
      containerHeight = containerRect.height;

      const scale = Math.min(
        svgRect.width / MAP_VIEWBOX_WIDTH,
        svgRect.height / MAP_VIEWBOX_HEIGHT,
      );
      const renderedWidth = MAP_VIEWBOX_WIDTH * scale;
      const renderedHeight = MAP_VIEWBOX_HEIGHT * scale;
      const offsetX =
        svgRect.left - containerRect.left + (svgRect.width - renderedWidth) / 2;
      const offsetY =
        svgRect.top - containerRect.top + (svgRect.height - renderedHeight) / 2;

      nodeX = offsetX + activeCommune.x * scale;
      nodeY = offsetY + activeCommune.y * scale;
    }

    const labelWidth =
      tooltipRect && tooltipRect.width > 0
        ? tooltipRect.width
        : estimateLabelWidth(activeCommune.name);
    const labelHeight =
      tooltipRect && tooltipRect.height > 0 ? tooltipRect.height : 38;

    const nextPosition = computeClampedLabelPosition({
      nodeX,
      nodeY,
      containerWidth,
      containerHeight,
      labelWidth,
      labelHeight,
      gap: LABEL_GAP_PX,
      margin: LABEL_MARGIN_PX,
    });

    setLabelPosition((prev) =>
      prev.left === nextPosition.left &&
      prev.top === nextPosition.top &&
      prev.placement === nextPosition.placement
        ? prev
        : nextPosition,
    );
  }, [activeCommune]);

  useLayoutEffect(() => {
    recomputeLabelPosition();
  }, [recomputeLabelPosition]);

  useEffect(() => {
    if (!activeCommune) {
      return undefined;
    }

    const containerEl = containerRef.current;
    const handleResize = () => {
      recomputeLabelPosition();
    };

    window.addEventListener("resize", handleResize);

    let resizeObserver: ResizeObserver | null = null;
    if (
      containerEl &&
      typeof window !== "undefined" &&
      typeof window.ResizeObserver === "function"
    ) {
      resizeObserver = new window.ResizeObserver(() => {
        recomputeLabelPosition();
      });
      resizeObserver.observe(containerEl);
    }

    return () => {
      window.removeEventListener("resize", handleResize);
      resizeObserver?.disconnect();
    };
  }, [activeCommune, recomputeLabelPosition]);

  const handleContainerBlur = useCallback(
    (event: React.FocusEvent<HTMLDivElement>) => {
      if (isDescendantTarget(containerRef.current, event.relatedTarget)) {
        return;
      }
      dispatch({ type: "BLUR_MAP" });
    },
    [],
  );

  const handleSvgPointerDown = useCallback(
    (event: React.PointerEvent<SVGSVGElement>) => {
      lastInputWasTouchRef.current = event.pointerType === "touch";
    },
    [],
  );

  const handleSvgClick = useCallback(
    (event: React.MouseEvent<SVGSVGElement>) => {
      if (lastInputWasTouchRef.current && svgRef.current) {
        const svgRect = svgRef.current.getBoundingClientRect();
        if (svgRect.width > 0 && svgRect.height > 0) {
          const scale = Math.min(
            svgRect.width / MAP_VIEWBOX_WIDTH,
            svgRect.height / MAP_VIEWBOX_HEIGHT,
          );
          const renderedWidth = MAP_VIEWBOX_WIDTH * scale;
          const renderedHeight = MAP_VIEWBOX_HEIGHT * scale;
          const offsetX = svgRect.left + (svgRect.width - renderedWidth) / 2;
          const offsetY = svgRect.top + (svgRect.height - renderedHeight) / 2;
          const svgX = (event.clientX - offsetX) / scale;
          const svgY = (event.clientY - offsetY) / scale;

          const matchedCommuneId = findCommuneAtPoint(
            { x: svgX, y: svgY },
            SANTIAGO_COMMUNES,
            TOUCH_SNAP_RADIUS_SVG,
          );
          if (matchedCommuneId) {
            dispatch({ type: "SELECT_OR_TOGGLE", communeId: matchedCommuneId });
            return;
          }
        }
      }
      dispatch({ type: "CLICK_EMPTY" });
    },
    [],
  );

  const scheduleHoverLeave = useCallback((communeId: string) => {
    pendingLeaveCommuneRef.current = communeId;
    queueMicrotask(() => {
      if (
        !isMountedRef.current ||
        pendingLeaveCommuneRef.current !== communeId
      ) {
        return;
      }
      pendingLeaveCommuneRef.current = null;
      dispatch({ type: "POINTER_LEAVE", communeId });
    });
  }, []);

  const handleNodeMouseEnter = useCallback((communeId: string) => {
    if (lastInputWasTouchRef.current) {
      return;
    }
    pendingLeaveCommuneRef.current = null;
    dispatch({ type: "POINTER_ENTER", communeId });
  }, []);

  const handleNodeMouseLeave = useCallback(
    (communeId: string, relatedTarget: EventTarget | null) => {
      if (isDescendantTarget(tooltipRef.current, relatedTarget)) {
        return;
      }
      scheduleHoverLeave(communeId);
    },
    [scheduleHoverLeave],
  );

  const handleTooltipMouseEnter = useCallback((communeId: string) => {
    if (lastInputWasTouchRef.current) {
      return;
    }
    pendingLeaveCommuneRef.current = null;
    dispatch({ type: "POINTER_ENTER", communeId });
  }, []);

  const handleTooltipMouseLeave = useCallback(
    (relatedTarget: EventTarget | null) => {
      if (!activeCommuneId) {
        return;
      }
      const activeNodeEl = nodeRefs.current.get(activeCommuneId);
      if (isDescendantTarget(activeNodeEl, relatedTarget)) {
        return;
      }
      scheduleHoverLeave(activeCommuneId);
    },
    [activeCommuneId, scheduleHoverLeave],
  );

  const handleRegisterNode = useCallback(
    (communeId: string, el: SVGGElement | null) => {
      if (el) {
        nodeRefs.current.set(communeId, el);
      } else {
        nodeRefs.current.delete(communeId);
      }
    },
    [],
  );

  const handleNodePointerDown = useCallback(
    (event: React.PointerEvent<SVGGElement>) => {
      lastInputWasTouchRef.current = event.pointerType === "touch";
    },
    [],
  );

  const handleNodeClick = useCallback(
    (communeId: string, event: React.MouseEvent<SVGGElement>) => {
      event.stopPropagation();
      dispatch({ type: "SELECT_OR_TOGGLE", communeId });
    },
    [],
  );

  const handleNodeFocus = useCallback((communeId: string) => {
    dispatch({ type: "FOCUS_NODE", communeId });
  }, []);

  const handleNodeKeyDown = useCallback(
    (event: React.KeyboardEvent<SVGGElement>) => {
      let action: MapInteractionAction | null = null;

      switch (event.key) {
        case "ArrowRight":
        case "ArrowDown":
          action = { type: "KEY_ARROW", direction: "next" };
          break;
        case "ArrowLeft":
        case "ArrowUp":
          action = { type: "KEY_ARROW", direction: "prev" };
          break;
        case "Home":
          action = { type: "KEY_HOME" };
          break;
        case "End":
          action = { type: "KEY_END" };
          break;
        case "Enter":
        case " ":
          action = { type: "KEY_TOGGLE_PIN" };
          break;
        case "Escape":
          action = { type: "KEY_ESCAPE" };
          break;
        default:
          return;
      }

      event.preventDefault();
      event.stopPropagation();

      if (
        action.type === "KEY_ARROW" ||
        action.type === "KEY_HOME" ||
        action.type === "KEY_END"
      ) {
        const predicted = mapInteractionReducer(
          interactionStateRef.current,
          action,
          ALPHABETICAL_IDS,
        );
        pendingFocusIdRef.current = predicted.focusedId;
      }

      dispatch(action);
    },
    [],
  );

  return (
    <div
      ref={containerRef}
      className="sw-coverage-map"
      role="region"
      aria-label="Mapa interactivo de cobertura en las 37 comunas de Santiago"
      onBlur={handleContainerBlur}
    >
      <div ref={stageRef} className="sw-coverage-map-stage">
        <svg
          ref={svgRef}
          className="sw-coverage-map-svg"
          viewBox={`0 0 ${MAP_VIEWBOX_WIDTH} ${MAP_VIEWBOX_HEIGHT}`}
          preserveAspectRatio="xMidYMid meet"
          role="group"
          aria-label="Mapa poligonal interactivo de las 37 comunas de Santiago"
          onPointerDown={handleSvgPointerDown}
          onClick={handleSvgClick}
        >
          {/* Capa 1: Límites divisorios internos de las 37 comunas en platino sutil (memoizada) */}
          <BaseCommuneBoundariesLayer />

          {/* Capa 2: Trama regular de puntos colapsada en 1 solo <path> SVG (memoizada) */}
          <SilhouetteDotMatrixLayer />

          {/* Capa 3: Contorno exterior nítido de la ciudad en platino destacado (memoizada) */}
          <OuterContourLayer />

          {/* Capa 4: Los 37 polígonos comunales interactivos y sus nodos centrales (Estados 2, 3 y 4) */}
          <g className="sw-map-nodes" data-map-layer="communes">
            {SANTIAGO_COMMUNES.map((commune) => (
              <CommunePolygonItem
                key={commune.id}
                commune={commune}
                isActive={activeCommuneId === commune.id}
                isPinned={interactionState.pinnedId === commune.id}
                isFocused={interactionState.focusedId === commune.id}
                isTabStop={tabStopCommuneId === commune.id}
                onRegisterNode={handleRegisterNode}
                onPointerDown={handleNodePointerDown}
                onMouseEnter={handleNodeMouseEnter}
                onMouseLeave={handleNodeMouseLeave}
                onClick={handleNodeClick}
                onFocus={handleNodeFocus}
                onKeyDown={handleNodeKeyDown}
              />
            ))}
          </g>

          {/* Capa 5: 8 arcos estáticos deterministas en movimiento reducido (RF-18) */}
          {motionMode === "reduced" ? <StaticArcsLayer /> : null}
        </svg>

        {/* Capa FX GPU dedicada: haces Aqua Volt + olas recortadas por Path2D (0 re-renders React) */}
        <canvas
          ref={fxCanvasRef}
          className={`sw-map-fx-canvas${motionMode === "reduced" ? " is-hidden" : ""}`}
          data-map-fx-canvas="true"
          data-active-beams="0"
          data-active-ripples="0"
          data-ripple-communes=""
          aria-hidden="true"
        />
      </div>

      {/* Etiqueta flotante con únicamente el nombre oficial de la comuna (RF-14, RF-15, RF-16) */}
      {activeCommune ? (
        <div
          ref={tooltipRef}
          role="tooltip"
          data-map-tooltip="true"
          data-commune-id={activeCommune.id}
          data-placement={labelPosition.placement}
          className="sw-map-tooltip"
          style={{
            left: `${labelPosition.left}px`,
            top: `${labelPosition.top}px`,
          }}
          onMouseEnter={() => handleTooltipMouseEnter(activeCommune.id)}
          onMouseLeave={(event) =>
            handleTooltipMouseLeave(event.relatedTarget)
          }
          onClick={(event) => {
            event.stopPropagation();
          }}
        >
          {activeCommune.name}
        </div>
      ) : null}

      {/* Región aria-live para lectores de pantalla anunciando el nombre oficial de la comuna (RF-17) */}
      <div className="sw-sr-only" aria-live="polite" aria-atomic="true">
        {activeCommune ? activeCommune.name : ""}
      </div>
    </div>
  );
}
