import { describe, expect, it } from "vitest";
import {
  MAP_VIEWBOX_WIDTH,
  SANTIAGO_COMMUNES,
  getAlphabeticalCommuneIds,
  type Point2D,
} from "@/lib/santiago-map-data";
import {
  DEFAULT_SIGNAL_SIMULATION_CONFIG,
  advanceSignalSimulation,
  computeBezierSubpath,
  computeClampedLabelPosition,
  computeCommunalWaveState,
  computeQuadraticControlPoint,
  createInitialInteractionState,
  createInitialSimulationState,
  findCommuneAtPoint,
  findNearestCommuneNode,
  getActiveLabelCommuneId,
  mapInteractionReducer,
  pickRandomBeamPair,
  shiftSimulationClock,
} from "@/lib/santiago-map-logic";

function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function evalQuadraticBezier(
  p0: Point2D,
  p1: Point2D,
  p2: Point2D,
  t: number,
): Point2D {
  const mt = 1 - t;
  return {
    x: mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x,
    y: mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y,
  };
}

function parseQuadraticPath(pathD: string): {
  q0: Point2D;
  q1: Point2D;
  q2: Point2D;
} {
  const match = pathD.match(
    /^M\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+Q\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)$/,
  );
  if (!match) {
    throw new Error(`Invalid quadratic pathD: ${pathD}`);
  }
  return {
    q0: { x: Number(match[1]), y: Number(match[2]) },
    q1: { x: Number(match[3]), y: Number(match[4]) },
    q2: { x: Number(match[5]), y: Number(match[6]) },
  };
}

describe("santiago-map-logic (37 comunas + ola expansiva comunal)", () => {
  const communes = SANTIAGO_COMMUNES;
  const communeById = new Map(communes.map((commune) => [commune.id, commune]));
  const alphabeticalIds = getAlphabeticalCommuneIds();

  describe("pickRandomBeamPair sobre las 37 comunas (RF-11)", () => {
    it("elige siempre pares con origen !== destino y distancia >= 15% del ancho del mapa", () => {
      const minDistancePx = MAP_VIEWBOX_WIDTH * 0.15;
      const rng = createSeededRng(42);

      for (let i = 0; i < 80; i += 1) {
        const [fromId, toId] = pickRandomBeamPair(communes, minDistancePx, rng);
        expect(fromId).not.toBe(toId);

        const from = communeById.get(fromId)!;
        const to = communeById.get(toId)!;
        expect(from).toBeDefined();
        expect(to).toBeDefined();

        const dist = Math.hypot(to.x - from.x, to.y - from.y);
        expect(dist).toBeGreaterThanOrEqual(minDistancePx);
      }
    });

    it("evita repetir pares activos (en ambos sentidos) y no se bloquea con rng constante", () => {
      const smallNodes = [
        { id: "a", x: 0, y: 0 },
        { id: "b", x: 300, y: 0 },
        { id: "c", x: 600, y: 0 },
      ];
      const activePairs = new Set(["a->b", "b->a"]);
      const [fromId, toId] = pickRandomBeamPair(
        smallNodes,
        150,
        () => 0,
        activePairs,
      );

      expect(fromId).not.toBe(toId);
      expect(activePairs.has(`${fromId}->${toId}`)).toBe(false);
      expect(activePairs.has(`${toId}->${fromId}`)).toBe(false);
    });

    it("usa fallback seguro si todos los pares válidos están activos y lanza error con menos de 2 nodos", () => {
      const twoNodes = [
        { id: "a", x: 0, y: 0 },
        { id: "b", x: 250, y: 0 },
      ];
      const [fromId, toId] = pickRandomBeamPair(
        twoNodes,
        150,
        () => 0.5,
        new Set(["a->b", "b->a"]),
      );
      expect(fromId).not.toBe(toId);

      expect(() =>
        pickRandomBeamPair([{ id: "solo", x: 100, y: 100 }], 150, () => 0),
      ).toThrow();
    });
  });

  describe("computeQuadraticControlPoint y computeBezierSubpath (RF-11, RF-18)", () => {
    it("calcula un punto de control no colineal arqueado suavemente sobre el segmento", () => {
      const from: Point2D = { x: 150, y: 320 };
      const to: Point2D = { x: 650, y: 320 };
      const control = computeQuadraticControlPoint(from, to);

      expect(control.x).toBeCloseTo(400, 4);
      expect(control.y).toBeLessThan(320);

      const reversedControl = computeQuadraticControlPoint(to, from);
      expect(reversedControl.x).toBeCloseTo(control.x, 4);
      expect(reversedControl.y).toBeCloseTo(control.y, 4);
    });

    it("subdivide exactamente la curva cuadrática Bézier en [tStart, tEnd] con cabeza exacta", () => {
      const from: Point2D = { x: 120, y: 400 };
      const to: Point2D = { x: 760, y: 260 };
      const control = computeQuadraticControlPoint(from, to);

      const full = computeBezierSubpath(from, control, to, 0, 1);
      const parsedFull = parseQuadraticPath(full.pathD);
      expect(parsedFull.q0.x).toBeCloseTo(from.x, 1);
      expect(parsedFull.q0.y).toBeCloseTo(from.y, 1);
      expect(parsedFull.q1.x).toBeCloseTo(control.x, 1);
      expect(parsedFull.q1.y).toBeCloseTo(control.y, 1);
      expect(parsedFull.q2.x).toBeCloseTo(to.x, 1);
      expect(parsedFull.q2.y).toBeCloseTo(to.y, 1);
      expect(full.head.x).toBeCloseTo(to.x, 4);
      expect(full.head.y).toBeCloseTo(to.y, 4);

      const partial = computeBezierSubpath(from, control, to, 0.25, 0.75);
      const parsedPartial = parseQuadraticPath(partial.pathD);
      const expectedStart = evalQuadraticBezier(from, control, to, 0.25);
      const expectedMid = evalQuadraticBezier(from, control, to, 0.5);
      const expectedHead = evalQuadraticBezier(from, control, to, 0.75);

      expect(parsedPartial.q0.x).toBeCloseTo(expectedStart.x, 1);
      expect(parsedPartial.q0.y).toBeCloseTo(expectedStart.y, 1);
      expect(parsedPartial.q2.x).toBeCloseTo(expectedHead.x, 1);
      expect(parsedPartial.q2.y).toBeCloseTo(expectedHead.y, 1);
      expect(partial.head.x).toBeCloseTo(expectedHead.x, 4);
      expect(partial.head.y).toBeCloseTo(expectedHead.y, 4);

      const subMid = evalQuadraticBezier(
        parsedPartial.q0,
        parsedPartial.q1,
        parsedPartial.q2,
        0.5,
      );
      expect(subMid.x).toBeCloseTo(expectedMid.x, 1);
      expect(subMid.y).toBeCloseTo(expectedMid.y, 1);
    });
  });

  describe("computeCommunalWaveState (RF-12)", () => {
    it("expande el radio de 4 hasta maxRadius en progress ∈ [0, 1] y desvanece limpiamente al finalizar", () => {
      const maxRadius = 180;
      const start = computeCommunalWaveState(0, maxRadius);
      const quarter = computeCommunalWaveState(0.25, maxRadius);
      const mid = computeCommunalWaveState(0.5, maxRadius);
      const threeQuarter = computeCommunalWaveState(0.75, maxRadius);
      const end = computeCommunalWaveState(1, maxRadius);

      // Radio inicial, crecimiento monótono y cobertura 100 % al final
      expect(start.radius).toBeCloseTo(4, 4);
      expect(quarter.radius).toBeGreaterThan(start.radius);
      expect(mid.radius).toBeGreaterThan(quarter.radius);
      expect(threeQuarter.radius).toBeGreaterThan(mid.radius);
      expect(end.radius).toBeCloseTo(maxRadius, 4);

      // Pulso suave de ola radial: 0 en extremos, pico ~0.78 en el centro
      expect(start.waveOpacity).toBeCloseTo(0, 4);
      expect(mid.waveOpacity).toBeCloseTo(0.78, 2);
      expect(end.waveOpacity).toBeCloseTo(0, 4);

      // Destello de superficie y borde: máximo al impacto, decrece limpiamente a 0
      expect(start.surfaceFlashOpacity).toBeCloseTo(0.24, 3);
      expect(start.borderFlashOpacity).toBeCloseTo(0.88, 3);
      expect(mid.surfaceFlashOpacity).toBeGreaterThan(0);
      expect(mid.surfaceFlashOpacity).toBeLessThan(start.surfaceFlashOpacity);
      expect(mid.borderFlashOpacity).toBeGreaterThan(0);
      expect(mid.borderFlashOpacity).toBeLessThan(start.borderFlashOpacity);
      expect(end.surfaceFlashOpacity).toBeCloseTo(0, 4);
      expect(end.borderFlashOpacity).toBeCloseTo(0, 4);
    });

    it("acota entradas fuera de rango (progress < 0, > 1, NaN o maxRadius pequeño)", () => {
      const below = computeCommunalWaveState(-0.4, 120);
      const atZero = computeCommunalWaveState(0, 120);
      expect(below).toEqual(atZero);

      const above = computeCommunalWaveState(1.8, 120);
      const atOne = computeCommunalWaveState(1, 120);
      expect(above).toEqual(atOne);

      const nanState = computeCommunalWaveState(Number.NaN, 120);
      expect(nanState).toEqual(atZero);

      const tinyRadius = computeCommunalWaveState(1, 2);
      expect(tinyRadius.radius).toBe(4);
    });
  });

  describe("simulación de haces, ondas de llegada y pausa limpia (RF-11, RF-12, RF-13, RNF-4)", () => {
    it("inicia con 3 a 5 haces simultáneos válidos, duración 1400–2400 ms y sin ondas iniciales", () => {
      expect(DEFAULT_SIGNAL_SIMULATION_CONFIG).toEqual({
        minActiveBeams: 3,
        maxActiveBeams: 5,
        minDurationMs: 1400,
        maxDurationMs: 2400,
        rippleDurationMs: 700,
        minDistanceRatio: 0.15,
        mapWidth: MAP_VIEWBOX_WIDTH,
      });

      const minDistancePx = MAP_VIEWBOX_WIDTH * 0.15;
      const rng = createSeededRng(101);
      const initial = createInitialSimulationState(
        communes,
        1000,
        undefined,
        rng,
      );

      expect(initial.beams.length).toBeGreaterThanOrEqual(3);
      expect(initial.beams.length).toBeLessThanOrEqual(5);
      expect(initial.ripples).toHaveLength(0);
      expect(initial.lastTickMs).toBe(1000);

      for (const beam of initial.beams) {
        expect(beam.fromId).not.toBe(beam.toId);
        expect(beam.durationMs).toBeGreaterThanOrEqual(1400);
        expect(beam.durationMs).toBeLessThanOrEqual(2400);
        expect(beam.startedAtMs).toBeLessThanOrEqual(1000);
        expect(1000 - beam.startedAtMs).toBeLessThan(beam.durationMs);

        const from = communeById.get(beam.fromId)!;
        const to = communeById.get(beam.toId)!;
        expect(Math.hypot(to.x - from.x, to.y - from.y)).toBeGreaterThanOrEqual(
          minDistancePx,
        );
      }
    });

    it("mantiene 3–5 haces simultáneos, emite onda de 700 ms al llegar y la disipa tras 700 ms", () => {
      const minDistancePx = MAP_VIEWBOX_WIDTH * 0.15;
      const rng = createSeededRng(777);
      let state = createInitialSimulationState(communes, 0, undefined, rng);

      let observedRipplesCount = 0;
      const observedBeamCounts = new Set<number>();

      for (let nowMs = 100; nowMs <= 12000; nowMs += 100) {
        state = advanceSignalSimulation(
          state,
          communes,
          nowMs,
          undefined,
          rng,
        );
        observedBeamCounts.add(state.beams.length);

        expect(state.beams.length).toBeGreaterThanOrEqual(3);
        expect(state.beams.length).toBeLessThanOrEqual(5);
        expect(state.lastTickMs).toBe(nowMs);

        for (const beam of state.beams) {
          expect(beam.fromId).not.toBe(beam.toId);
          expect(beam.durationMs).toBeGreaterThanOrEqual(1400);
          expect(beam.durationMs).toBeLessThanOrEqual(2400);
          const from = communeById.get(beam.fromId)!;
          const to = communeById.get(beam.toId)!;
          expect(
            Math.hypot(to.x - from.x, to.y - from.y),
          ).toBeGreaterThanOrEqual(minDistancePx);
        }

        for (const ripple of state.ripples) {
          expect(ripple.durationMs).toBe(700);
          expect(nowMs - ripple.startedAtMs).toBeGreaterThanOrEqual(0);
          expect(nowMs - ripple.startedAtMs).toBeLessThan(700);
          observedRipplesCount += 1;
        }
      }

      expect(observedRipplesCount).toBeGreaterThan(10);
      expect(observedBeamCounts.size).toBeGreaterThanOrEqual(2);
    });

    it("crea onda exacta en la comuna destino al completar un haz y expira exactamente a los 700 ms", () => {
      const rng = createSeededRng(55);
      const customState = {
        beams: [
          {
            id: 1,
            fromId: "quilicura",
            toId: "puente-alto",
            startedAtMs: 1000,
            durationMs: 1500,
          },
          {
            id: 2,
            fromId: "pudahuel",
            toId: "las-condes",
            startedAtMs: 1200,
            durationMs: 2200,
          },
          {
            id: 3,
            fromId: "padre-hurtado",
            toId: "san-jose-de-maipo",
            startedAtMs: 1300,
            durationMs: 2300,
          },
        ],
        ripples: [],
        nextId: 4,
        lastTickMs: 2400,
      };

      const atArrival = advanceSignalSimulation(
        customState,
        communes,
        2500,
        undefined,
        rng,
      );
      expect(atArrival.ripples).toHaveLength(1);
      expect(atArrival.ripples[0]).toMatchObject({
        communeId: "puente-alto",
        startedAtMs: 2500,
        durationMs: 700,
      });

      let current = atArrival;
      for (const t of [2700, 2900, 3100, 3150]) {
        current = advanceSignalSimulation(
          current,
          communes,
          t,
          undefined,
          rng,
        );
      }
      expect(
        current.ripples.some(
          (r) => r.communeId === "puente-alto" && r.startedAtMs === 2500,
        ),
      ).toBe(true);

      const afterExpiry = advanceSignalSimulation(
        current,
        communes,
        3200,
        undefined,
        rng,
      );
      expect(
        afterExpiry.ripples.some(
          (r) => r.communeId === "puente-alto" && r.startedAtMs === 2500,
        ),
      ).toBe(false);
    });

    it("shiftSimulationClock desplaza timestamps inmutablemente y evita ráfagas acumuladas tras pausas largas", () => {
      const rng = createSeededRng(99);
      const initial = createInitialSimulationState(
        communes,
        500,
        undefined,
        rng,
      );

      const shifted = shiftSimulationClock(initial, 45_000);
      expect(shifted).not.toBe(initial);
      expect(shifted.lastTickMs).toBe(45_500);
      expect(shifted.beams.map((b) => b.startedAtMs)).toEqual(
        initial.beams.map((b) => b.startedAtMs + 45_000),
      );
      expect(initial.lastTickMs).toBe(500);

      const resumed = advanceSignalSimulation(
        initial,
        communes,
        60_500,
        undefined,
        rng,
      );
      expect(resumed.lastTickMs).toBe(60_500);
      expect(resumed.ripples).toHaveLength(0);
      expect(resumed.beams.length).toBe(initial.beams.length);
      expect(resumed.beams.map((b) => b.id)).toEqual(
        initial.beams.map((b) => b.id),
      );
    });
  });

  describe("mapInteractionReducer y getActiveLabelCommuneId sobre las 37 comunas (RF-14, RF-15, RF-17)", () => {
    it("inicia sin comuna seleccionada ni etiqueta visible y con Cerrillos como punto de entrada de teclado", () => {
      const state = createInitialInteractionState(alphabeticalIds);

      expect(state.pinnedId).toBeNull();
      expect(state.hoveredId).toBeNull();
      expect(state.focusedId).toBeNull();
      expect(state.lastKeyboardId).toBe("cerrillos");
      expect(getActiveLabelCommuneId(state)).toBeNull();
    });

    it("gestiona hover temporal sin parpadeos ante POINTER_LEAVE desfasados", () => {
      let state = createInitialInteractionState(alphabeticalIds);

      state = mapInteractionReducer(
        state,
        { type: "POINTER_ENTER", communeId: "santiago" },
        alphabeticalIds,
      );
      expect(getActiveLabelCommuneId(state)).toBe("santiago");

      state = mapInteractionReducer(
        state,
        { type: "POINTER_ENTER", communeId: "providencia" },
        alphabeticalIds,
      );
      state = mapInteractionReducer(
        state,
        { type: "POINTER_LEAVE", communeId: "santiago" },
        alphabeticalIds,
      );
      expect(getActiveLabelCommuneId(state)).toBe("providencia");

      state = mapInteractionReducer(
        state,
        { type: "POINTER_LEAVE", communeId: "providencia" },
        alphabeticalIds,
      );
      expect(getActiveLabelCommuneId(state)).toBeNull();
    });

    it("mantiene prioridad determinista de comuna fijada sobre hover, permite alternar y libera en área vacía", () => {
      let state = createInitialInteractionState(alphabeticalIds);

      state = mapInteractionReducer(
        state,
        { type: "SELECT_OR_TOGGLE", communeId: "maipu" },
        alphabeticalIds,
      );
      expect(state.pinnedId).toBe("maipu");
      expect(getActiveLabelCommuneId(state)).toBe("maipu");

      state = mapInteractionReducer(
        state,
        { type: "POINTER_ENTER", communeId: "las-condes" },
        alphabeticalIds,
      );
      expect(getActiveLabelCommuneId(state)).toBe("maipu");

      state = mapInteractionReducer(
        state,
        { type: "POINTER_LEAVE", communeId: "las-condes" },
        alphabeticalIds,
      );
      expect(getActiveLabelCommuneId(state)).toBe("maipu");

      state = mapInteractionReducer(
        state,
        { type: "SELECT_OR_TOGGLE", communeId: "nunoa" },
        alphabeticalIds,
      );
      expect(state.pinnedId).toBe("nunoa");
      expect(getActiveLabelCommuneId(state)).toBe("nunoa");

      state = mapInteractionReducer(
        state,
        { type: "SELECT_OR_TOGGLE", communeId: "nunoa" },
        alphabeticalIds,
      );
      expect(state.pinnedId).toBeNull();
      expect(getActiveLabelCommuneId(state)).toBeNull();

      state = mapInteractionReducer(
        state,
        { type: "SELECT_OR_TOGGLE", communeId: "pirque" },
        alphabeticalIds,
      );
      expect(getActiveLabelCommuneId(state)).toBe("pirque");

      state = mapInteractionReducer(
        state,
        { type: "CLICK_EMPTY" },
        alphabeticalIds,
      );
      expect(state.pinnedId).toBeNull();
      expect(getActiveLabelCommuneId(state)).toBeNull();
    });

    it("cierra la etiqueta con Escape (fijada o temporal) conservando el foco de teclado en la comuna actual", () => {
      let state = createInitialInteractionState(alphabeticalIds);

      state = mapInteractionReducer(
        state,
        { type: "FOCUS_NODE", communeId: "providencia" },
        alphabeticalIds,
      );
      state = mapInteractionReducer(
        state,
        { type: "KEY_TOGGLE_PIN" },
        alphabeticalIds,
      );
      expect(state.pinnedId).toBe("providencia");
      expect(getActiveLabelCommuneId(state)).toBe("providencia");

      state = mapInteractionReducer(
        state,
        { type: "KEY_ESCAPE" },
        alphabeticalIds,
      );
      expect(state.pinnedId).toBeNull();
      expect(state.focusedId).toBe("providencia");
      expect(getActiveLabelCommuneId(state)).toBeNull();

      state = mapInteractionReducer(
        state,
        { type: "BLUR_MAP" },
        alphabeticalIds,
      );
      state = mapInteractionReducer(
        state,
        { type: "POINTER_ENTER", communeId: "puente-alto" },
        alphabeticalIds,
      );
      expect(getActiveLabelCommuneId(state)).toBe("puente-alto");

      state = mapInteractionReducer(
        state,
        { type: "KEY_ESCAPE" },
        alphabeticalIds,
      );
      expect(getActiveLabelCommuneId(state)).toBeNull();

      state = mapInteractionReducer(
        state,
        { type: "POINTER_ENTER", communeId: "san-bernardo" },
        alphabeticalIds,
      );
      expect(getActiveLabelCommuneId(state)).toBe("san-bernardo");
    });

    it("oculta etiqueta temporal al salir con Tab/blur pero preserva comuna fijada y lastKeyboardId", () => {
      let state = createInitialInteractionState(alphabeticalIds);

      state = mapInteractionReducer(
        state,
        { type: "FOCUS_NODE", communeId: "macul" },
        alphabeticalIds,
      );
      expect(getActiveLabelCommuneId(state)).toBe("macul");

      state = mapInteractionReducer(
        state,
        { type: "BLUR_MAP" },
        alphabeticalIds,
      );
      expect(state.focusedId).toBeNull();
      expect(state.lastKeyboardId).toBe("macul");
      expect(getActiveLabelCommuneId(state)).toBeNull();

      state = mapInteractionReducer(
        state,
        { type: "FOCUS_NODE", communeId: "macul" },
        alphabeticalIds,
      );
      state = mapInteractionReducer(
        state,
        { type: "KEY_TOGGLE_PIN" },
        alphabeticalIds,
      );
      state = mapInteractionReducer(
        state,
        { type: "BLUR_MAP" },
        alphabeticalIds,
      );
      expect(state.focusedId).toBeNull();
      expect(state.pinnedId).toBe("macul");
      expect(getActiveLabelCommuneId(state)).toBe("macul");
    });

    it("recorre circularmente las 37 comunas en orden alfabético español (Cerrillos ↔ Vitacura) con flechas, Home y End", () => {
      let state = createInitialInteractionState(alphabeticalIds);

      state = mapInteractionReducer(
        state,
        { type: "FOCUS_NODE", communeId: "cerrillos" },
        alphabeticalIds,
      );
      state = mapInteractionReducer(
        state,
        { type: "KEY_ARROW", direction: "prev" },
        alphabeticalIds,
      );
      expect(state.focusedId).toBe("vitacura");
      expect(getActiveLabelCommuneId(state)).toBe("vitacura");

      state = mapInteractionReducer(
        state,
        { type: "KEY_ARROW", direction: "next" },
        alphabeticalIds,
      );
      expect(state.focusedId).toBe("cerrillos");
      expect(getActiveLabelCommuneId(state)).toBe("cerrillos");

      state = mapInteractionReducer(
        state,
        { type: "KEY_ARROW", direction: "next" },
        alphabeticalIds,
      );
      expect(state.focusedId).toBe("cerro-navia");

      state = mapInteractionReducer(
        state,
        { type: "KEY_END" },
        alphabeticalIds,
      );
      expect(state.focusedId).toBe("vitacura");
      expect(state.lastKeyboardId).toBe("vitacura");

      state = mapInteractionReducer(
        state,
        { type: "KEY_HOME" },
        alphabeticalIds,
      );
      expect(state.focusedId).toBe("cerrillos");
      expect(state.lastKeyboardId).toBe("cerrillos");

      state = mapInteractionReducer(
        state,
        { type: "KEY_TOGGLE_PIN" },
        alphabeticalIds,
      );
      expect(state.pinnedId).toBe("cerrillos");
      expect(getActiveLabelCommuneId(state)).toBe("cerrillos");

      state = mapInteractionReducer(
        state,
        { type: "KEY_TOGGLE_PIN" },
        alphabeticalIds,
      );
      expect(state.pinnedId).toBeNull();
      expect(state.focusedId).toBe("cerrillos");
      expect(getActiveLabelCommuneId(state)).toBeNull();
    });

    it("resuelve correctamente dispositivos híbridos (último estímulo explícito cuando no hay fijado)", () => {
      let state = createInitialInteractionState(alphabeticalIds);

      state = mapInteractionReducer(
        state,
        { type: "POINTER_ENTER", communeId: "las-condes" },
        alphabeticalIds,
      );
      expect(getActiveLabelCommuneId(state)).toBe("las-condes");

      state = mapInteractionReducer(
        state,
        { type: "FOCUS_NODE", communeId: "nunoa" },
        alphabeticalIds,
      );
      expect(getActiveLabelCommuneId(state)).toBe("nunoa");

      state = mapInteractionReducer(
        state,
        { type: "POINTER_ENTER", communeId: "santiago" },
        alphabeticalIds,
      );
      expect(getActiveLabelCommuneId(state)).toBe("santiago");

      state = mapInteractionReducer(
        state,
        { type: "KEY_ARROW", direction: "next" },
        alphabeticalIds,
      );
      expect(state.focusedId).toBe("padre-hurtado");
      expect(getActiveLabelCommuneId(state)).toBe("padre-hurtado");
    });
  });

  describe("findCommuneAtPoint y findNearestCommuneNode (RF-10)", () => {
    it("detecta cualquier punto interior del polígono completo de una comuna (incluso lejos de su centro visual)", () => {
      for (const commune of communes) {
        expect(
          findCommuneAtPoint({ x: commune.x, y: commune.y }, communes),
        ).toBe(commune.id);
      }

      // Probar un punto cerca de un vértice de Las Condes desplazado hacia el centro visual
      const lasCondes = communeById.get("las-condes")!;
      const farVertex = lasCondes.polygon.reduce((furthest, pt) =>
        Math.hypot(pt.x - lasCondes.x, pt.y - lasCondes.y) >
        Math.hypot(furthest.x - lasCondes.x, furthest.y - lasCondes.y)
          ? pt
          : furthest,
      );
      const nearCornerInside: Point2D = {
        x: lasCondes.x + (farVertex.x - lasCondes.x) * 0.75,
        y: lasCondes.y + (farVertex.y - lasCondes.y) * 0.75,
      };
      expect(findCommuneAtPoint(nearCornerInside, communes, 0)).toBe(
        "las-condes",
      );

      // Fuera del mapa devuelve null
      expect(findCommuneAtPoint({ x: 5, y: 5 }, communes, 12)).toBeNull();
      expect(findCommuneAtPoint({ x: 500, y: 400 }, [], 20)).toBeNull();
    });

    it("mantiene findNearestCommuneNode operativo dentro del radio máximo y retorna null fuera de alcance", () => {
      const santiago = communeById.get("santiago")!;

      expect(
        findNearestCommuneNode(
          { x: santiago.x + 3, y: santiago.y - 4 },
          communes,
          12,
        ),
      ).toBe("santiago");

      expect(
        findNearestCommuneNode({ x: 5, y: 5 }, communes, 10),
      ).toBeNull();

      expect(findNearestCommuneNode({ x: 100, y: 100 }, [], 50)).toBeNull();
    });
  });

  describe("computeClampedLabelPosition (RF-16)", () => {
    const containerWidth = 800;
    const containerHeight = 656;
    const labelWidth = 180;
    const labelHeight = 36;
    const margin = 12;

    it("posiciona encima del nodo en el centro del mapa", () => {
      const pos = computeClampedLabelPosition({
        nodeX: 400,
        nodeY: 320,
        containerWidth,
        containerHeight,
        labelWidth,
        labelHeight,
      });

      expect(pos.placement).toBe("above");
      expect(pos.left).toBe(310);
      expect(pos.top).toBe(270);
    });

    it("mantiene la etiqueta dentro de los límites en los 4 bordes y las 4 esquinas", () => {
      const edgeAndCornerCases: Array<{
        name: string;
        nodeX: number;
        nodeY: number;
        expectedPlacement: "above" | "below";
      }> = [
        { name: "borde norte (Lo Barnechea / Quilicura)", nodeX: 400, nodeY: 20, expectedPlacement: "below" },
        { name: "borde sur (Pirque / San Bernardo)", nodeX: 400, nodeY: 644, expectedPlacement: "above" },
        { name: "borde oeste (Pudahuel / Padre Hurtado)", nodeX: 18, nodeY: 320, expectedPlacement: "above" },
        { name: "borde este (San José de Maipo)", nodeX: 786, nodeY: 320, expectedPlacement: "above" },
        { name: "esquina noroeste", nodeX: 10, nodeY: 12, expectedPlacement: "below" },
        { name: "esquina noreste", nodeX: 790, nodeY: 12, expectedPlacement: "below" },
        { name: "esquina suroeste", nodeX: 10, nodeY: 646, expectedPlacement: "above" },
        { name: "esquina sureste", nodeX: 790, nodeY: 646, expectedPlacement: "above" },
      ];

      for (const testCase of edgeAndCornerCases) {
        const pos = computeClampedLabelPosition({
          nodeX: testCase.nodeX,
          nodeY: testCase.nodeY,
          containerWidth,
          containerHeight,
          labelWidth,
          labelHeight,
          margin,
        });

        expect(pos.placement, testCase.name).toBe(testCase.expectedPlacement);
        expect(pos.left, testCase.name).toBeGreaterThanOrEqual(margin);
        expect(pos.left + labelWidth, testCase.name).toBeLessThanOrEqual(
          containerWidth - margin,
        );
        expect(pos.top, testCase.name).toBeGreaterThanOrEqual(margin);
        expect(pos.top + labelHeight, testCase.name).toBeLessThanOrEqual(
          containerHeight - margin,
        );
      }
    });

    it("no desborda en contenedor móvil estrecho con nombre largo (Pedro Aguirre Cerda)", () => {
      const pos = computeClampedLabelPosition({
        nodeX: 318,
        nodeY: 18,
        containerWidth: 328,
        containerHeight: 268,
        labelWidth: 210,
        labelHeight: 38,
      });

      expect(pos.placement).toBe("below");
      expect(pos.left).toBeGreaterThanOrEqual(12);
      expect(pos.left + 210).toBeLessThanOrEqual(328 - 12);
      expect(pos.top).toBeGreaterThanOrEqual(12);
      expect(pos.top + 38).toBeLessThanOrEqual(268 - 12);
    });
  });
});
