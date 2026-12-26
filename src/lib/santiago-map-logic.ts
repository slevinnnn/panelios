import {
  MAP_VIEWBOX_WIDTH,
  isPointInPolygon,
  type Point2D,
  type SantiagoCommunePolygon,
} from "@/lib/santiago-map-data";

export interface SignalBeam {
  readonly id: number;
  readonly fromId: string;
  readonly toId: string;
  readonly startedAtMs: number;
  readonly durationMs: number; // [1400, 2400]
}

export interface SignalRipple {
  readonly id: number;
  readonly communeId: string;
  readonly startedAtMs: number;
  readonly durationMs: number; // 700
}

export interface SignalSimulationState {
  readonly beams: readonly SignalBeam[];
  readonly ripples: readonly SignalRipple[];
  readonly nextId: number;
  readonly lastTickMs: number;
}

export interface SignalSimulationConfig {
  readonly minActiveBeams: number; // 3
  readonly maxActiveBeams: number; // 5
  readonly minDurationMs: number; // 1400
  readonly maxDurationMs: number; // 2400
  readonly rippleDurationMs: number; // 700
  readonly minDistanceRatio: number; // 0.15 (>= 15% del ancho del mapa)
  readonly mapWidth: number; // 1000
}

export interface MapInteractionState {
  readonly focusedId: string | null;
  readonly lastKeyboardId: string;
  readonly hoveredId: string | null;
  readonly pinnedId: string | null;
  readonly transientSource: "hover" | "keyboard" | null;
  readonly labelDismissedByEscape: boolean;
}

export type MapInteractionAction =
  | { readonly type: "POINTER_ENTER"; readonly communeId: string }
  | { readonly type: "POINTER_LEAVE"; readonly communeId: string }
  | { readonly type: "SELECT_OR_TOGGLE"; readonly communeId: string }
  | { readonly type: "CLICK_EMPTY" }
  | { readonly type: "FOCUS_NODE"; readonly communeId: string }
  | { readonly type: "BLUR_MAP" }
  | { readonly type: "KEY_ARROW"; readonly direction: "next" | "prev" }
  | { readonly type: "KEY_HOME" }
  | { readonly type: "KEY_END" }
  | { readonly type: "KEY_TOGGLE_PIN" }
  | { readonly type: "KEY_ESCAPE" };

export interface ClampedLabelPosition {
  readonly left: number;
  readonly top: number;
  readonly placement: "above" | "below";
}

export interface CommunalWaveVisualState {
  readonly radius: number;
  readonly waveOpacity: number;
  readonly surfaceFlashOpacity: number;
  readonly borderFlashOpacity: number;
}

export const DEFAULT_SIGNAL_SIMULATION_CONFIG: SignalSimulationConfig = {
  minActiveBeams: 3,
  maxActiveBeams: 5,
  minDurationMs: 1400,
  maxDurationMs: 2400,
  rippleDurationMs: 700,
  minDistanceRatio: 0.15,
  mapWidth: MAP_VIEWBOX_WIDTH,
};

const PAUSE_RESET_THRESHOLD_MS = 250;
const RESUME_TICK_STEP_MS = 16;
const DEFAULT_PURE_RNG = (): number => 0.5;

function clamp(value: number, min: number, max: number): number {
  if (max < min) {
    return min;
  }
  return Math.min(max, Math.max(min, value));
}

function clampUnit(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return clamp(value, 0, 1);
}

function createDeterministicFallbackRng(seed: number): () => number {
  let state = (Math.floor(seed) ^ 0x9e3779b9) >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function resolveSimulationConfig(
  config?: Partial<SignalSimulationConfig>,
): SignalSimulationConfig {
  const merged: SignalSimulationConfig = {
    ...DEFAULT_SIGNAL_SIMULATION_CONFIG,
    ...config,
  };
  const minActiveBeams = Math.max(1, Math.round(merged.minActiveBeams));
  const maxActiveBeams = Math.max(
    minActiveBeams,
    Math.round(merged.maxActiveBeams),
  );
  const minDurationMs = Math.max(100, Math.round(merged.minDurationMs));
  const maxDurationMs = Math.max(
    minDurationMs,
    Math.round(merged.maxDurationMs),
  );
  const rippleDurationMs = Math.max(100, Math.round(merged.rippleDurationMs));

  return {
    minActiveBeams,
    maxActiveBeams,
    minDurationMs,
    maxDurationMs,
    rippleDurationMs,
    minDistanceRatio: Math.max(0, merged.minDistanceRatio),
    mapWidth: Math.max(1, merged.mapWidth),
  };
}

function pickIntInclusive(
  min: number,
  max: number,
  rng: () => number,
): number {
  if (max <= min) {
    return min;
  }
  const span = max - min + 1;
  return Math.min(max, min + Math.floor(clampUnit(rng()) * span));
}

function isPairInActiveSet(
  fromId: string,
  toId: string,
  activePairKeys?: ReadonlySet<string>,
): boolean {
  if (!activePairKeys || activePairKeys.size === 0) {
    return false;
  }
  return (
    activePairKeys.has(`${fromId}->${toId}`) ||
    activePairKeys.has(`${toId}->${fromId}`) ||
    activePairKeys.has(`${fromId}:${toId}`) ||
    activePairKeys.has(`${toId}:${fromId}`)
  );
}

/**
 * Selecciona un par aleatorio de comunas con origen !== destino y distancia
 * euclidiana >= minDistancePx, evitando duplicar rutas ya activas cuando existen alternativas.
 */
export function pickRandomBeamPair(
  nodes: readonly Pick<SantiagoCommunePolygon, "id" | "x" | "y">[],
  minDistancePx: number,
  rng: () => number = DEFAULT_PURE_RNG,
  activePairKeys?: ReadonlySet<string>,
): readonly [string, string] {
  if (nodes.length < 2) {
    throw new Error(
      "Se requieren al menos dos nodos comunales para seleccionar un par de haz.",
    );
  }

  const validUnused: Array<readonly [string, string]> = [];
  const validAll: Array<readonly [string, string]> = [];

  let fallbackPair: readonly [string, string] = [nodes[0].id, nodes[1].id];
  let maxDistFound = -1;

  for (let i = 0; i < nodes.length; i += 1) {
    const from = nodes[i];
    for (let j = 0; j < nodes.length; j += 1) {
      if (i === j) {
        continue;
      }
      const to = nodes[j];
      if (from.id === to.id) {
        continue;
      }
      const dist = Math.hypot(to.x - from.x, to.y - from.y);
      if (dist > maxDistFound) {
        maxDistFound = dist;
        fallbackPair = [from.id, to.id];
      }
      if (dist >= minDistancePx) {
        const pair: readonly [string, string] = [from.id, to.id];
        validAll.push(pair);
        if (!isPairInActiveSet(from.id, to.id, activePairKeys)) {
          validUnused.push(pair);
        }
      }
    }
  }

  const pool = validUnused.length > 0 ? validUnused : validAll;
  if (pool.length === 0) {
    return fallbackPair;
  }

  const index = Math.min(
    pool.length - 1,
    Math.floor(clampUnit(rng()) * pool.length),
  );
  return pool[index];
}

/**
 * Calcula un punto de control cuadrático perpendicular al segmento (arqueado suavemente
 * hacia arriba para preservar legibilidad dentro del viewBox).
 */
export function computeQuadraticControlPoint(
  from: Point2D,
  to: Point2D,
): Point2D {
  const mx = (from.x + to.x) / 2;
  const my = (from.y + to.y) / 2;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);

  if (dist < 0.0001) {
    return { x: mx, y: my };
  }

  let nx = -dy / dist;
  let ny = dx / dist;

  // Orientación simétrica arqueando hacia el norte (Y negativo en SVG)
  if (ny > 0 || (ny === 0 && nx < 0)) {
    nx = -nx;
    ny = -ny;
  }

  const arcHeight = Math.min(110, Math.max(24, dist * 0.22));
  return {
    x: mx + nx * arcHeight,
    y: my + ny * arcHeight,
  };
}

function evalQuadraticBezier(
  from: Point2D,
  control: Point2D,
  to: Point2D,
  t: number,
): Point2D {
  const mt = 1 - t;
  return {
    x: mt * mt * from.x + 2 * mt * t * control.x + t * t * to.x,
    y: mt * mt * from.y + 2 * mt * t * control.y + t * t * to.y,
  };
}

function formatSvgNumber(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return Object.is(rounded, -0) ? "0" : String(rounded);
}

/**
 * Subdivide matemáticamente una curva cuadrática Bézier sobre [tStart, tEnd]
 * usando la forma polar de de Casteljau sin leer medidas del DOM.
 */
export interface BezierSubpathPoints {
  readonly q0: Point2D;
  readonly q1: Point2D;
  readonly q2: Point2D;
}

export function computeBezierSubpathPoints(
  from: Point2D,
  control: Point2D,
  to: Point2D,
  tStart: number,
  tEnd: number,
): BezierSubpathPoints {
  const clampedStart = clampUnit(tStart);
  const clampedEnd = clampUnit(tEnd);
  const u = Math.min(clampedStart, clampedEnd);
  const v = Math.max(clampedStart, clampedEnd);

  const q0 = evalQuadraticBezier(from, control, to, u);
  const q2 = evalQuadraticBezier(from, control, to, v);
  const q1: Point2D = {
    x:
      (1 - u) * (1 - v) * from.x +
      ((1 - u) * v + u * (1 - v)) * control.x +
      u * v * to.x,
    y:
      (1 - u) * (1 - v) * from.y +
      ((1 - u) * v + u * (1 - v)) * control.y +
      u * v * to.y,
  };

  return { q0, q1, q2 };
}

export function computeBezierSubpath(
  from: Point2D,
  control: Point2D,
  to: Point2D,
  tStart: number,
  tEnd: number,
): { readonly pathD: string; readonly head: Point2D } {
  const { q0, q1, q2 } = computeBezierSubpathPoints(
    from,
    control,
    to,
    tStart,
    tEnd,
  );

  const pathD = `M ${formatSvgNumber(q0.x)} ${formatSvgNumber(q0.y)} Q ${formatSvgNumber(q1.x)} ${formatSvgNumber(q1.y)} ${formatSvgNumber(q2.x)} ${formatSvgNumber(q2.y)}`;

  return {
    pathD,
    head: q2,
  };
}

/**
 * Desplaza inmutablemente los relojes internos de haces y ondas tras una pausa
 * (fuera de pantalla o pestaña inactiva) evitando ráfagas acumuladas al reanudar.
 */
export function shiftSimulationClock(
  state: SignalSimulationState,
  pausedDeltaMs: number,
): SignalSimulationState {
  if (!Number.isFinite(pausedDeltaMs) || pausedDeltaMs === 0) {
    return state;
  }

  return {
    beams: state.beams.map((beam) => ({
      ...beam,
      startedAtMs: beam.startedAtMs + pausedDeltaMs,
    })),
    ripples: state.ripples.map((ripple) => ({
      ...ripple,
      startedAtMs: ripple.startedAtMs + pausedDeltaMs,
    })),
    nextId: state.nextId,
    lastTickMs: state.lastTickMs + pausedDeltaMs,
  };
}

/**
 * Crea el estado inicial de la simulación de señales con 3–5 haces en vuelo escalonados.
 */
export function createInitialSimulationState(
  nodes: readonly Pick<SantiagoCommunePolygon, "id" | "x" | "y">[],
  nowMs: number,
  config?: Partial<SignalSimulationConfig>,
  rng?: () => number,
): SignalSimulationState {
  const resolved = resolveSimulationConfig(config);
  const effectiveRng = rng ?? createDeterministicFallbackRng(nowMs + 1);
  const minDistancePx = resolved.mapWidth * resolved.minDistanceRatio;

  const initialCount = pickIntInclusive(
    resolved.minActiveBeams,
    resolved.maxActiveBeams,
    effectiveRng,
  );
  const beams: SignalBeam[] = [];
  const activePairKeys = new Set<string>();
  let nextId = 1;

  for (let i = 0; i < initialCount; i += 1) {
    const [fromId, toId] = pickRandomBeamPair(
      nodes,
      minDistancePx,
      effectiveRng,
      activePairKeys,
    );
    activePairKeys.add(`${fromId}->${toId}`);
    activePairKeys.add(`${toId}->${fromId}`);

    const durationMs =
      resolved.minDurationMs +
      Math.round(
        clampUnit(effectiveRng()) *
          (resolved.maxDurationMs - resolved.minDurationMs),
      );
    const staggerOffsetMs = Math.round((i / initialCount) * 0.5 * durationMs);

    beams.push({
      id: nextId,
      fromId,
      toId,
      startedAtMs: nowMs - staggerOffsetMs,
      durationMs,
    });
    nextId += 1;
  }

  return {
    beams,
    ripples: [],
    nextId,
    lastTickMs: nowMs,
  };
}

/**
 * Avanza la simulación de haces (3–5 simultáneos, 1400–2400 ms) y ondas de llegada (700 ms).
 * Si detecta una pausa prolongada (> 250 ms), desplaza el reloj antes de avanzar para
 * evitar ráfagas acumuladas (RF-11, RF-12, RF-13, RNF-4).
 */
export function advanceSignalSimulation(
  state: SignalSimulationState,
  nodes: readonly Pick<SantiagoCommunePolygon, "id" | "x" | "y">[],
  nowMs: number,
  config?: Partial<SignalSimulationConfig>,
  rng?: () => number,
): SignalSimulationState {
  const resolved = resolveSimulationConfig(config);
  const effectiveRng =
    rng ?? createDeterministicFallbackRng(nowMs + state.nextId * 31);
  const minDistancePx = resolved.mapWidth * resolved.minDistanceRatio;

  const deltaMs = nowMs - state.lastTickMs;
  let workingState = state;
  if (deltaMs < 0) {
    workingState = shiftSimulationClock(state, deltaMs);
  } else if (deltaMs > PAUSE_RESET_THRESHOLD_MS) {
    workingState = shiftSimulationClock(state, deltaMs - RESUME_TICK_STEP_MS);
  }

  const activeRipples: SignalRipple[] = workingState.ripples.filter((ripple) => {
    const elapsed = nowMs - ripple.startedAtMs;
    return elapsed >= 0 && elapsed < ripple.durationMs;
  });

  const activeBeams: SignalBeam[] = [];
  const activePairKeys = new Set<string>();
  let nextId = workingState.nextId;
  let completedCount = 0;

  for (const beam of workingState.beams) {
    const progress = (nowMs - beam.startedAtMs) / beam.durationMs;
    if (progress >= 1) {
      completedCount += 1;
      activeRipples.push({
        id: nextId,
        communeId: beam.toId,
        startedAtMs: nowMs,
        durationMs: resolved.rippleDurationMs,
      });
      nextId += 1;
    } else {
      activeBeams.push(beam);
      activePairKeys.add(`${beam.fromId}->${beam.toId}`);
      activePairKeys.add(`${beam.toId}->${beam.fromId}`);
    }
  }

  if (activeBeams.length > resolved.maxActiveBeams) {
    activeBeams.length = resolved.maxActiveBeams;
  }

  if (completedCount > 0 || activeBeams.length < resolved.minActiveBeams) {
    const targetCount = pickIntInclusive(
      resolved.minActiveBeams,
      resolved.maxActiveBeams,
      effectiveRng,
    );
    const desiredCount = Math.min(
      resolved.maxActiveBeams,
      Math.max(resolved.minActiveBeams, targetCount),
    );

    while (activeBeams.length < desiredCount) {
      const [fromId, toId] = pickRandomBeamPair(
        nodes,
        minDistancePx,
        effectiveRng,
        activePairKeys,
      );
      activePairKeys.add(`${fromId}->${toId}`);
      activePairKeys.add(`${toId}->${fromId}`);

      const durationMs =
        resolved.minDurationMs +
        Math.round(
          clampUnit(effectiveRng()) *
            (resolved.maxDurationMs - resolved.minDurationMs),
        );

      activeBeams.push({
        id: nextId,
        fromId,
        toId,
        startedAtMs: nowMs,
        durationMs,
      });
      nextId += 1;
    }
  }

  return {
    beams: activeBeams,
    ripples: activeRipples,
    nextId,
    lastTickMs: nowMs,
  };
}

/**
 * Calcula el estado visual de la ola expansiva radial contenida dentro de la comuna destino
 * durante los 700 ms posteriores al impacto de un haz de luz (RF-12):
 * radio de 4 -> maxRadius, cresta radial suave y destello transitorio en superficie y borde.
 */
export function computeCommunalWaveState(
  progress: number,
  maxRadius: number,
): CommunalWaveVisualState {
  const p = clampUnit(progress);
  const safeMaxRadius = Number.isFinite(maxRadius) ? Math.max(4, maxRadius) : 4;
  const eased = 1 - Math.pow(1 - p, 2.2);
  const radius = 4 + eased * Math.max(0, safeMaxRadius - 4);
  const waveOpacity = Math.sin(p * Math.PI) * 0.78;
  const surfaceFlashOpacity = Math.pow(1 - p, 1.35) * 0.24;
  const borderFlashOpacity = Math.pow(1 - p, 1.15) * 0.88;

  return {
    radius,
    waveOpacity,
    surfaceFlashOpacity,
    borderFlashOpacity,
  };
}

/**
 * Estado inicial de interacción del mapa: sin comuna seleccionada ni etiqueta visible (RF-14),
 * con la primera comuna alfabética ("cerrillos") lista como punto único de entrada de Tab (RF-17).
 */
export function createInitialInteractionState(
  alphabeticalIds: readonly string[],
): MapInteractionState {
  return {
    focusedId: null,
    lastKeyboardId: alphabeticalIds[0] ?? "",
    hoveredId: null,
    pinnedId: null,
    transientSource: null,
    labelDismissedByEscape: false,
  };
}

/**
 * Máquina de estados pura y determinista para puntero, clic/toque fijado, teclado circular
 * en orden alfabético español, Escape (sin perder foco) y dispositivos híbridos (RF-14, RF-15, RF-17).
 */
export function mapInteractionReducer(
  state: MapInteractionState,
  action: MapInteractionAction,
  alphabeticalIds: readonly string[],
): MapInteractionState {
  switch (action.type) {
    case "POINTER_ENTER": {
      return {
        ...state,
        hoveredId: action.communeId,
        transientSource: "hover",
        labelDismissedByEscape: false,
      };
    }

    case "POINTER_LEAVE": {
      if (state.hoveredId !== action.communeId) {
        return state;
      }
      return {
        ...state,
        hoveredId: null,
        transientSource:
          state.transientSource === "hover"
            ? state.focusedId !== null && !state.labelDismissedByEscape
              ? "keyboard"
              : null
            : state.transientSource,
      };
    }

    case "SELECT_OR_TOGGLE": {
      if (state.pinnedId === action.communeId) {
        return {
          ...state,
          pinnedId: null,
          hoveredId:
            state.hoveredId === action.communeId ? null : state.hoveredId,
          transientSource: null,
          labelDismissedByEscape: state.focusedId === action.communeId,
        };
      }
      return {
        ...state,
        pinnedId: action.communeId,
        labelDismissedByEscape: false,
      };
    }

    case "CLICK_EMPTY": {
      return {
        ...state,
        pinnedId: null,
        hoveredId: null,
        focusedId: null,
        transientSource: null,
        labelDismissedByEscape: false,
      };
    }

    case "FOCUS_NODE": {
      return {
        ...state,
        focusedId: action.communeId,
        lastKeyboardId: action.communeId,
        transientSource: "keyboard",
        labelDismissedByEscape: false,
      };
    }

    case "BLUR_MAP": {
      return {
        ...state,
        focusedId: null,
        transientSource:
          state.transientSource === "keyboard"
            ? state.hoveredId !== null
              ? "hover"
              : null
            : state.transientSource,
        labelDismissedByEscape: false,
      };
    }

    case "KEY_ARROW": {
      if (alphabeticalIds.length === 0) {
        return state;
      }
      const currentId = state.focusedId ?? state.lastKeyboardId;
      const currentIndex = alphabeticalIds.indexOf(currentId);

      let nextIndex: number;
      if (currentIndex === -1) {
        nextIndex = action.direction === "next" ? 0 : alphabeticalIds.length - 1;
      } else if (action.direction === "next") {
        nextIndex = (currentIndex + 1) % alphabeticalIds.length;
      } else {
        nextIndex =
          (currentIndex - 1 + alphabeticalIds.length) % alphabeticalIds.length;
      }

      const nextId = alphabeticalIds[nextIndex];
      return {
        ...state,
        focusedId: nextId,
        lastKeyboardId: nextId,
        transientSource: "keyboard",
        labelDismissedByEscape: false,
      };
    }

    case "KEY_HOME": {
      if (alphabeticalIds.length === 0) {
        return state;
      }
      const firstId = alphabeticalIds[0];
      return {
        ...state,
        focusedId: firstId,
        lastKeyboardId: firstId,
        transientSource: "keyboard",
        labelDismissedByEscape: false,
      };
    }

    case "KEY_END": {
      if (alphabeticalIds.length === 0) {
        return state;
      }
      const lastId = alphabeticalIds[alphabeticalIds.length - 1];
      return {
        ...state,
        focusedId: lastId,
        lastKeyboardId: lastId,
        transientSource: "keyboard",
        labelDismissedByEscape: false,
      };
    }

    case "KEY_TOGGLE_PIN": {
      const targetId = state.focusedId ?? state.lastKeyboardId;
      if (!targetId) {
        return state;
      }
      if (state.pinnedId === targetId) {
        return {
          ...state,
          pinnedId: null,
          transientSource: null,
          labelDismissedByEscape: true,
        };
      }
      return {
        ...state,
        pinnedId: targetId,
        focusedId: targetId,
        lastKeyboardId: targetId,
        transientSource: "keyboard",
        labelDismissedByEscape: false,
      };
    }

    case "KEY_ESCAPE": {
      return {
        ...state,
        pinnedId: null,
        transientSource: null,
        labelDismissedByEscape: true,
      };
    }
  }
}

/**
 * Resuelve de forma determinista qué comuna debe mostrar etiqueta flotante:
 * 1) Comuna fijada (`pinnedId`) siempre tiene prioridad sobre hover/foco.
 * 2) Si la etiqueta fue descartada con `Escape`, se oculta hasta nuevo estímulo explícito.
 * 3) En dispositivos híbridos sin fijado, manda el último estímulo explícito (`transientSource`).
 */
export function getActiveLabelCommuneId(
  state: MapInteractionState,
): string | null {
  if (state.pinnedId !== null) {
    return state.pinnedId;
  }
  if (state.labelDismissedByEscape) {
    return null;
  }
  if (state.transientSource === "hover" && state.hoveredId !== null) {
    return state.hoveredId;
  }
  if (state.transientSource === "keyboard" && state.focusedId !== null) {
    return state.focusedId;
  }
  return state.hoveredId ?? state.focusedId ?? null;
}

/**
 * Encuentra el nodo comunal más cercano a un punto dado en coordenadas SVG
 * dentro de un radio máximo de tolerancia (RF-10, respaldo táctil en móvil).
 */
export function findNearestCommuneNode(
  point: Point2D,
  nodes: readonly Pick<SantiagoCommunePolygon, "id" | "x" | "y">[],
  maxRadiusSvg: number,
): string | null {
  if (nodes.length === 0 || !Number.isFinite(maxRadiusSvg) || maxRadiusSvg < 0) {
    return null;
  }

  let nearestId: string | null = null;
  let minDistance = maxRadiusSvg;

  for (const node of nodes) {
    const dist = Math.hypot(node.x - point.x, node.y - point.y);
    if (dist <= minDistance) {
      minDistance = dist;
      nearestId = node.id;
    }
  }

  return nearestId;
}

/**
 * Detecta qué comuna contiene el punto dado evaluando primero la pertenencia exacta
 * al área completa de los 37 polígonos comunales y, si cae fuera, usando un radio
 * de respaldo opcional sobre el centro visual más cercano (RF-10).
 */
export function findCommuneAtPoint(
  point: Point2D,
  communes: readonly Pick<SantiagoCommunePolygon, "id" | "polygon" | "x" | "y">[],
  fallbackRadiusSvg: number = 14,
): string | null {
  if (communes.length === 0) {
    return null;
  }

  for (const commune of communes) {
    if (isPointInPolygon(point, commune.polygon)) {
      return commune.id;
    }
  }

  if (!Number.isFinite(fallbackRadiusSvg) || fallbackRadiusSvg <= 0) {
    return null;
  }

  return findNearestCommuneNode(point, communes, fallbackRadiusSvg);
}

/**
 * Reposiciona y acota (clamping) la etiqueta flotante de la comuna activa para que
 * permanezca íntegramente dentro del área visible del mapa en los 4 bordes y esquinas (RF-16).
 */
export function computeClampedLabelPosition(input: {
  nodeX: number;
  nodeY: number;
  containerWidth: number;
  containerHeight: number;
  labelWidth: number;
  labelHeight: number;
  gap?: number;
  margin?: number;
}): ClampedLabelPosition {
  const {
    nodeX,
    nodeY,
    containerWidth,
    containerHeight,
    labelWidth,
    labelHeight,
    gap = 14,
    margin = 12,
  } = input;

  const maxLeft = Math.max(margin, containerWidth - labelWidth - margin);
  const maxTop = Math.max(margin, containerHeight - labelHeight - margin);

  const aboveTop = nodeY - gap - labelHeight;
  let top: number;
  let placement: "above" | "below";

  if (aboveTop >= margin) {
    top = clamp(aboveTop, margin, maxTop);
    placement = "above";
  } else {
    top = clamp(nodeY + gap, margin, maxTop);
    placement = "below";
  }

  const left = clamp(nodeX - labelWidth / 2, margin, maxLeft);

  return {
    left,
    top,
    placement,
  };
}
