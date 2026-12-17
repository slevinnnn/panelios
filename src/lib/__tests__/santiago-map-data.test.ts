import { describe, expect, it } from "vitest";
import {
  MAP_VIEWBOX_HEIGHT,
  MAP_VIEWBOX_WIDTH,
  OUTER_CONTOUR_SEGMENTS,
  OUTER_SILHOUETTE_PATH_D,
  REDUCED_MOTION_STATIC_ARCS,
  RESTING_NODE_RADIUS_SVG,
  SANTIAGO_COMMUNES,
  SANTIAGO_COMMUNE_COUNT,
  computePolygonMaxRadius,
  computeVisualCenter,
  extractOuterContourSegments,
  generateSilhouetteDotMatrix,
  getAlphabeticalCommuneIds,
  isPointInPolygon,
  pointToSegmentDistance,
  signedDistanceToPolygon,
  type Point2D,
} from "@/lib/santiago-map-data";

const OFFICIAL_37_COMMUNES = [
  "Cerrillos",
  "Cerro Navia",
  "Conchalí",
  "El Bosque",
  "Estación Central",
  "Huechuraba",
  "Independencia",
  "La Cisterna",
  "La Florida",
  "La Granja",
  "La Pintana",
  "La Reina",
  "Las Condes",
  "Lo Barnechea",
  "Lo Espejo",
  "Lo Prado",
  "Macul",
  "Maipú",
  "Ñuñoa",
  "Padre Hurtado",
  "Pedro Aguirre Cerda",
  "Peñalolén",
  "Pirque",
  "Providencia",
  "Pudahuel",
  "Puente Alto",
  "Quilicura",
  "Quinta Normal",
  "Recoleta",
  "Renca",
  "San Bernardo",
  "San Joaquín",
  "San José de Maipo",
  "San Miguel",
  "San Ramón",
  "Santiago",
  "Vitacura",
] as const;

const EXCLUDED_OUTER_RM_COMMUNES = [
  "Alhué",
  "Buin",
  "Calera de Tango",
  "Colina",
  "Curacaví",
  "El Monte",
  "Isla de Maipo",
  "Lampa",
  "María Pinto",
  "Melipilla",
  "Paine",
  "Peñaflor",
  "San Pedro",
  "Talagante",
  "Tiltil",
] as const;

const EXPECTED_STATIC_ARC_NAME_PAIRS: readonly (readonly [string, string])[] = [
  ["Quilicura", "Las Condes"],
  ["Huechuraba", "Maipú"],
  ["Lo Barnechea", "Pudahuel"],
  ["Vitacura", "San Bernardo"],
  ["Pudahuel", "Peñalolén"],
  ["Padre Hurtado", "La Florida"],
  ["Santiago", "Puente Alto"],
  ["San Bernardo", "San José de Maipo"],
];

function computeSignedPolygonArea(polygon: readonly Point2D[]): number {
  let sum = 0;
  for (let i = 0; i < polygon.length; i += 1) {
    const curr = polygon[i];
    const next = polygon[(i + 1) % polygon.length];
    sum += curr.x * next.y - next.x * curr.y;
  }
  return sum / 2;
}

function canonicalEdgeKey(a: Point2D, b: Point2D): string {
  const ax = Math.round(a.x * 10);
  const ay = Math.round(a.y * 10);
  const bx = Math.round(b.x * 10);
  const by = Math.round(b.y * 10);
  return ax < bx || (ax === bx && ay <= by)
    ? `${ax},${ay}|${bx},${by}`
    : `${bx},${by}|${ax},${ay}`;
}

describe("santiago-map-data (37 comunas fieles a cartografía de referencia)", () => {
  describe("catálogo oficial de las 37 comunas de Santiago (RF-9)", () => {
    it("contiene exactamente las 37 comunas oficiales sin duplicados, omisiones ni comunas rurales externas", () => {
      expect(SANTIAGO_COMMUNE_COUNT).toBe(37);
      expect(SANTIAGO_COMMUNES).toHaveLength(37);
      expect(MAP_VIEWBOX_WIDTH).toBe(1000);
      expect(MAP_VIEWBOX_HEIGHT).toBe(820);
      expect(RESTING_NODE_RADIUS_SVG).toBe(3.8);

      const ids = SANTIAGO_COMMUNES.map((c) => c.id);
      const names = SANTIAGO_COMMUNES.map((c) => c.name);

      expect(new Set(ids).size).toBe(37);
      expect(new Set(names).size).toBe(37);

      const expectedSorted = [...OFFICIAL_37_COMMUNES].sort((a, b) =>
        a.localeCompare(b, "es-CL"),
      );
      const actualSorted = [...names].sort((a, b) =>
        a.localeCompare(b, "es-CL"),
      );
      expect(actualSorted).toEqual(expectedSorted);

      const nameSet = new Set(names);
      for (const excluded of EXCLUDED_OUTER_RM_COMMUNES) {
        expect(nameSet.has(excluded)).toBe(false);
      }
    });
  });

  describe("8 arcos estáticos deterministas para movimiento reducido (RF-18)", () => {
    it("define exactamente los 8 pares deterministas dentro de las 37 comunas con separación >= 15% del ancho", () => {
      expect(REDUCED_MOTION_STATIC_ARCS).toHaveLength(8);

      const byId = new Map(SANTIAGO_COMMUNES.map((c) => [c.id, c]));
      const minDistance = MAP_VIEWBOX_WIDTH * 0.15;

      const actualNamePairs = REDUCED_MOTION_STATIC_ARCS.map(
        ([fromId, toId]) => {
          expect(fromId).not.toBe(toId);
          const from = byId.get(fromId);
          const to = byId.get(toId);
          expect(from).toBeDefined();
          expect(to).toBeDefined();

          const dist = Math.hypot(to!.x - from!.x, to!.y - from!.y);
          expect(dist).toBeGreaterThanOrEqual(minDistance);

          return [from!.name, to!.name] as const;
        },
      );

      expect(actualNamePairs).toEqual(EXPECTED_STATIC_ARC_NAME_PAIRS);
    });
  });

  describe("orden alfabético español para navegación por teclado (RF-17)", () => {
    it("ordena las 37 comunas en español desde Cerrillos hasta Vitacura con Ñuñoa entre Maipú y Padre Hurtado", () => {
      const orderedIds = getAlphabeticalCommuneIds();
      expect(orderedIds).toHaveLength(37);
      expect(new Set(orderedIds).size).toBe(37);

      const byId = new Map(SANTIAGO_COMMUNES.map((c) => [c.id, c.name]));
      const orderedNames = orderedIds.map((id) => byId.get(id)!);

      expect(orderedNames[0]).toBe("Cerrillos");
      expect(orderedNames[orderedNames.length - 1]).toBe("Vitacura");

      const maipuIdx = orderedNames.indexOf("Maipú");
      const nunoaIdx = orderedNames.indexOf("Ñuñoa");
      const padreHurtadoIdx = orderedNames.indexOf("Padre Hurtado");

      expect(maipuIdx).toBeGreaterThanOrEqual(0);
      expect(nunoaIdx).toBe(maipuIdx + 1);
      expect(padreHurtadoIdx).toBe(nunoaIdx + 1);

      for (let i = 1; i < orderedNames.length; i += 1) {
        expect(
          orderedNames[i - 1].localeCompare(orderedNames[i], "es-CL"),
        ).toBeLessThan(0);
      }
    });
  });

  describe("geometría pura: punto en polígono, distancia con signo, centro visual y radio máximo (RF-10, RF-12)", () => {
    it("implementa isPointInPolygon y pointToSegmentDistance correctamente en formas convexas y cóncavas", () => {
      const concavePolygon: Point2D[] = [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 100 },
        { x: 50, y: 40 },
        { x: 0, y: 100 },
      ];

      expect(isPointInPolygon({ x: 50, y: 20 }, concavePolygon)).toBe(true);
      expect(isPointInPolygon({ x: 20, y: 70 }, concavePolygon)).toBe(true);
      expect(isPointInPolygon({ x: 50, y: 80 }, concavePolygon)).toBe(false);
      expect(isPointInPolygon({ x: 120, y: 50 }, concavePolygon)).toBe(false);

      expect(
        pointToSegmentDistance({ x: 50, y: 10 }, { x: 0, y: 0 }, { x: 100, y: 0 }),
      ).toBeCloseTo(10, 6);
      expect(
        pointToSegmentDistance({ x: -3, y: 4 }, { x: 0, y: 0 }, { x: 100, y: 0 }),
      ).toBeCloseTo(5, 6);
      expect(
        pointToSegmentDistance({ x: 3, y: 4 }, { x: 0, y: 0 }, { x: 0, y: 0 }),
      ).toBeCloseTo(5, 6);

      expect(signedDistanceToPolygon({ x: 50, y: 20 }, concavePolygon)).toBeGreaterThan(0);
      expect(signedDistanceToPolygon({ x: 50, y: 80 }, concavePolygon)).toBeLessThan(0);
    });

    it("computeVisualCenter calcula un centro estrictamente interior incluso en polígonos cóncavos en U donde el centroide cae fuera", () => {
      const uShape: Point2D[] = [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 100 },
        { x: 76, y: 100 },
        { x: 76, y: 24 },
        { x: 24, y: 24 },
        { x: 24, y: 100 },
        { x: 0, y: 100 },
      ];

      const center = computeVisualCenter(uShape);
      expect(isPointInPolygon({ x: center.x, y: center.y }, uShape)).toBe(true);
      expect(center.clearance).toBeGreaterThan(10);
      expect(
        signedDistanceToPolygon({ x: center.x, y: center.y }, uShape),
      ).toBeCloseTo(center.clearance, 2);
    });

    it("computePolygonMaxRadius cubre el 100% de los vértices del polígono más el margen solicitado", () => {
      const rect: Point2D[] = [
        { x: 10, y: 10 },
        { x: 110, y: 10 },
        { x: 110, y: 70 },
        { x: 10, y: 70 },
      ];
      const center: Point2D = { x: 60, y: 40 };
      const exactCornerDist = Math.hypot(50, 30);

      expect(computePolygonMaxRadius(center, rect, 0)).toBeCloseTo(
        exactCornerDist,
        4,
      );
      expect(computePolygonMaxRadius(center, rect, 6)).toBeCloseTo(
        exactCornerDist + 6,
        4,
      );
    });
  });

  describe("37 polígonos topológicos fieles, centros interiores y radios máximos (RF-9, RF-10, RF-12)", () => {
    it("todos los 37 polígonos son válidos, tienen área positiva, caben en 1000×820 y tienen pathD válido", () => {
      for (const commune of SANTIAGO_COMMUNES) {
        expect(
          commune.polygon.length,
          `${commune.name} debe tener al menos 4 vértices`,
        ).toBeGreaterThanOrEqual(4);

        const area = Math.abs(computeSignedPolygonArea(commune.polygon));
        expect(area, `${commune.name} debe tener área positiva`).toBeGreaterThan(
          50,
        );

        expect(commune.pathD).toMatch(/^M\s+[\d.-]+\s+[\d.-]+(\s+L\s+[\d.-]+\s+[\d.-]+)+\s+Z$/);

        for (const pt of commune.polygon) {
          expect(pt.x).toBeGreaterThanOrEqual(0);
          expect(pt.x).toBeLessThanOrEqual(MAP_VIEWBOX_WIDTH);
          expect(pt.y).toBeGreaterThanOrEqual(0);
          expect(pt.y).toBeLessThanOrEqual(MAP_VIEWBOX_HEIGHT);
        }
      }
    });

    it("sitúa cada centro visual estrictamente dentro de su polígono con holgura positiva (incluidas comunas cóncavas y céntricas)", () => {
      const concaveAndSmallNames = [
        "Pudahuel",
        "Puente Alto",
        "San José de Maipo",
        "Padre Hurtado",
        "Huechuraba",
        "Pirque",
        "Lo Prado",
        "San Ramón",
        "La Cisterna",
        "La Granja",
        "Lo Espejo",
        "Independencia",
        "Pedro Aguirre Cerda",
        "San Joaquín",
        "San Miguel",
      ];

      const byName = new Map(SANTIAGO_COMMUNES.map((c) => [c.name, c]));

      for (const commune of SANTIAGO_COMMUNES) {
        const center: Point2D = { x: commune.x, y: commune.y };
        expect(
          isPointInPolygon(center, commune.polygon),
          `El centro visual de ${commune.name} cayó fuera de su polígono`,
        ).toBe(true);
        expect(
          commune.clearance,
          `La holgura de ${commune.name} debe ser estrictamente positiva`,
        ).toBeGreaterThan(8);
        expect(
          signedDistanceToPolygon(center, commune.polygon),
        ).toBeGreaterThan(8);

        // Ningún centro visual puede caer dentro de otra comuna vecina
        for (const other of SANTIAGO_COMMUNES) {
          if (other.id === commune.id) continue;
          expect(
            isPointInPolygon(center, other.polygon),
            `El centro visual de ${commune.name} cayó dentro de ${other.name}`,
          ).toBe(false);
        }

        // maxRadius cubre el 100 % de los vértices de la comuna
        let furthestVertexDist = 0;
        for (const vertex of commune.polygon) {
          const dist = Math.hypot(vertex.x - commune.x, vertex.y - commune.y);
          if (dist > furthestVertexDist) {
            furthestVertexDist = dist;
          }
        }
        expect(commune.maxRadius).toBeGreaterThanOrEqual(furthestVertexDist);
      }

      for (const name of concaveAndSmallNames) {
        const commune = byName.get(name);
        expect(commune, `Falta la comuna ${name}`).toBeDefined();
        expect(
          isPointInPolygon({ x: commune!.x, y: commune!.y }, commune!.polygon),
        ).toBe(true);
        expect(commune!.clearance).toBeGreaterThan(8);
      }
    });

    it("preserva la orientación norte-arriba y las posiciones cardinales reales de la ciudad", () => {
      const byName = new Map(SANTIAGO_COMMUNES.map((c) => [c.name, c]));

      // Norte arriba, sur abajo
      expect(byName.get("Quilicura")!.y).toBeLessThan(byName.get("Santiago")!.y);
      expect(byName.get("Huechuraba")!.y).toBeLessThan(byName.get("Santiago")!.y);
      expect(byName.get("Lo Barnechea")!.y).toBeLessThan(byName.get("Las Condes")!.y);
      expect(byName.get("Santiago")!.y).toBeLessThan(byName.get("San Bernardo")!.y);
      expect(byName.get("Santiago")!.y).toBeLessThan(byName.get("Puente Alto")!.y);
      expect(byName.get("Puente Alto")!.y).toBeLessThan(byName.get("Pirque")!.y);

      // Poniente a la izquierda, oriente a la derecha
      expect(byName.get("Pudahuel")!.x).toBeLessThan(byName.get("Santiago")!.x);
      expect(byName.get("Maipú")!.x).toBeLessThan(byName.get("Santiago")!.x);
      expect(byName.get("Padre Hurtado")!.x).toBeLessThan(byName.get("Maipú")!.x);
      expect(byName.get("Santiago")!.x).toBeLessThan(byName.get("Las Condes")!.x);
      expect(byName.get("Santiago")!.x).toBeLessThan(byName.get("Peñalolén")!.x);
      expect(byName.get("Puente Alto")!.x).toBeLessThan(
        byName.get("San José de Maipo")!.x,
      );
    });
  });

  describe("malla topológica sin grietas, contorno exterior y divisiones internas (RF-9)", () => {
    it("extrae un contorno exterior continuo cerrado y fronteras internas exactamente compartidas (count === 2)", () => {
      const edgeCounts = new Map<string, number>();
      for (const commune of SANTIAGO_COMMUNES) {
        const poly = commune.polygon;
        for (let i = 0; i < poly.length; i += 1) {
          const key = canonicalEdgeKey(poly[i], poly[(i + 1) % poly.length]);
          edgeCounts.set(key, (edgeCounts.get(key) ?? 0) + 1);
        }
      }

      let outerCount = 0;
      let internalCount = 0;
      let overlapCount = 0;
      for (const count of edgeCounts.values()) {
        if (count === 1) outerCount += 1;
        else if (count === 2) internalCount += 1;
        else overlapCount += 1;
      }

      expect(outerCount).toBeGreaterThan(100);
      expect(internalCount).toBeGreaterThan(100);
      expect(overlapCount).toBe(0);

      const extracted = extractOuterContourSegments();
      expect(extracted).toHaveLength(outerCount);
      expect(OUTER_CONTOUR_SEGMENTS).toHaveLength(outerCount);

      // Cada vértice del contorno exterior debe tener grado 2 (contorno cerrado sin grietas)
      const vertexDegree = new Map<string, number>();
      for (const seg of extracted) {
        const k1 = `${Math.round(seg.from.x * 10)},${Math.round(seg.from.y * 10)}`;
        const k2 = `${Math.round(seg.to.x * 10)},${Math.round(seg.to.y * 10)}`;
        vertexDegree.set(k1, (vertexDegree.get(k1) ?? 0) + 1);
        vertexDegree.set(k2, (vertexDegree.get(k2) ?? 0) + 1);
      }
      for (const deg of vertexDegree.values()) {
        expect(deg).toBe(2);
      }

      expect(OUTER_SILHOUETTE_PATH_D).toMatch(
        /^M\s+[\d.-]+\s+[\d.-]+(\s+L\s+[\d.-]+\s+[\d.-]+)+\s+Z$/,
      );
    });
  });

  describe("matriz de puntos determinista recortada a la unión de los 37 polígonos (RF-9)", () => {
    it("genera una matriz determinista, no vacía y 100 % contenida en la unión de las 37 comunas", () => {
      const dotsA = generateSilhouetteDotMatrix();
      const dotsB = generateSilhouetteDotMatrix();

      expect(dotsA).toEqual(dotsB);
      expect(dotsA.length).toBeGreaterThan(500);

      const coveredCommuneIds = new Set<string>();
      for (const dot of dotsA) {
        expect(dot.x).toBeGreaterThanOrEqual(0);
        expect(dot.x).toBeLessThanOrEqual(MAP_VIEWBOX_WIDTH);
        expect(dot.y).toBeGreaterThanOrEqual(0);
        expect(dot.y).toBeLessThanOrEqual(MAP_VIEWBOX_HEIGHT);

        const containing = SANTIAGO_COMMUNES.find((commune) =>
          isPointInPolygon(dot, commune.polygon),
        );
        expect(containing).toBeDefined();
        if (containing) {
          coveredCommuneIds.add(containing.id);
        }
      }

      // Todas las 37 comunas reciben trama de puntos en su interior
      expect(coveredCommuneIds.size).toBe(37);

      const denserDots = generateSilhouetteDotMatrix(12);
      const sparserDots = generateSilhouetteDotMatrix(22);
      expect(denserDots.length).toBeGreaterThan(sparserDots.length);
    });
  });
});
