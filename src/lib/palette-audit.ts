/**
 * Lista exhaustiva de los 21 colores hexadecimales heredados a retirar según Spec 002 (RF-2, RNF-2):
 * - Ámbar y terracota: #ca6829, #e87a2e, #f3a46b, #dda07f
 * - Verde petróleo previo: #0f766e, #14b8a6, #042f2e, #5eead4, #f0fdfa
 * - Fondos y tintas cálidos o crepusculares previos: #f7f2ea, #efe7da, #161925, #1f2333,
 *   #262b3d, #f8efe6, #f6efe6, #d8cfc4, #18171b, #5a524c, #111827, #0f141f
 */
export const RETIRED_LEGACY_HEX_COLORS = [
  "#ca6829",
  "#e87a2e",
  "#f3a46b",
  "#dda07f",
  "#0f766e",
  "#14b8a6",
  "#042f2e",
  "#5eead4",
  "#f0fdfa",
  "#f7f2ea",
  "#efe7da",
  "#161925",
  "#1f2333",
  "#262b3d",
  "#f8efe6",
  "#f6efe6",
  "#d8cfc4",
  "#18171b",
  "#5a524c",
  "#111827",
  "#0f141f",
] as const;

export type RetiredLegacyHexColor = (typeof RETIRED_LEGACY_HEX_COLORS)[number];

interface RetiredColorMatcher {
  hex: RetiredLegacyHexColor;
  hexPattern: RegExp;
  rgbPattern: RegExp;
}

function hexToRgbTuple(hex: RetiredLegacyHexColor): readonly [number, number, number] {
  const clean = hex.slice(1);
  return [
    Number.parseInt(clean.slice(0, 2), 16),
    Number.parseInt(clean.slice(2, 4), 16),
    Number.parseInt(clean.slice(4, 6), 16),
  ] as const;
}

const RETIRED_COLOR_MATCHERS: readonly RetiredColorMatcher[] =
  RETIRED_LEGACY_HEX_COLORS.map((hex) => {
    const [r, g, b] = hexToRgbTuple(hex);
    return {
      hex,
      hexPattern: new RegExp(`${hex}(?:[0-9a-f]{2})?(?![0-9a-f])`, "i"),
      rgbPattern: new RegExp(
        `rgba?\\(\\s*${r}\\s*(?:,|\\s)\\s*${g}\\s*(?:,|\\s)\\s*${b}(?:\\s*(?:,|\\/)\\s*[\\d.]+%?)?\\s*\\)`,
        "i",
      ),
    };
  });

const FLOW_DIAGRAM_SVG_IN_CONTAINER_RE =
  /(<div[^>]*className=["'][^"']*\bflow-svg-container\b[^"']*["'][^>]*>\s*)<svg\b[\s\S]*?<\/svg>/gi;
const FLOW_DIAGRAM_SVG_BY_VIEWBOX_RE =
  /<svg\b[^>]*viewBox=["']0 0 820 385["'][\s\S]*?<\/svg>/gi;

/**
 * Elimina únicamente el bloque <svg> del diagrama energético animado de Soluciones
 * (excepción semántica documentada en Spec 002) antes de ejecutar la auditoría de paleta.
 */
export function stripSolucionesEnergyDiagramSvg(source: string): string {
  return source
    .replace(FLOW_DIAGRAM_SVG_IN_CONTAINER_RE, "$1")
    .replace(FLOW_DIAGRAM_SVG_BY_VIEWBOX_RE, "");
}

/**
 * Busca coincidencias insensibles a mayúsculas de cualquiera de los 21 colores retirados
 * (en formato hexadecimal completo #xxxxxx o equivalentes rgb/rgba exactos)
 * y devuelve la lista deduplicada de hallazgos en formato hexadecimal canónico.
 */
export function findRetiredPaletteMatches(source: string): string[] {
  const matches: string[] = [];

  for (const matcher of RETIRED_COLOR_MATCHERS) {
    if (matcher.hexPattern.test(source) || matcher.rgbPattern.test(source)) {
      matches.push(matcher.hex);
    }
  }

  return matches;
}
