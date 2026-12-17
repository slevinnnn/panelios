import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  RETIRED_LEGACY_HEX_COLORS,
  findRetiredPaletteMatches,
  stripSolucionesEnergyDiagramSvg,
} from "@/lib/palette-audit";

function collectSourceFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "__tests__") continue;
      files.push(...collectSourceFiles(full));
    } else if (/\.(css|ts|tsx)$/.test(entry.name) && entry.name !== "palette-audit.ts") {
      files.push(full);
    }
  }
  return files;
}

describe("palette-audit (RF-2, RNF-2)", () => {
  describe("auditoría integral de src/ (cero restos cromáticos)", () => {
    it("no queda ninguno de los 21 colores retirados en src/ (salvo el svg del diagrama de Soluciones)", () => {
      const srcRoot = path.resolve(__dirname, "../..");
      const findings: { file: string; matches: string[] }[] = [];

      for (const file of collectSourceFiles(srcRoot)) {
        const normalized = file.split(path.sep).join("/");
        let content = readFileSync(file, "utf8");
        if (normalized.endsWith("src/app/soluciones/page.tsx")) {
          content = stripSolucionesEnergyDiagramSvg(content);
        }
        const matches = findRetiredPaletteMatches(content);
        if (matches.length > 0) {
          findings.push({ file: normalized, matches });
        }
      }

      expect(findings).toEqual([]);
    });
  });

  describe("RETIRED_LEGACY_HEX_COLORS", () => {
    it("contiene exactamente los 21 colores hexadecimales heredados a retirar de Spec 002 sin duplicados", () => {
      const expectedRetiredColors = [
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
      ];

      expect(RETIRED_LEGACY_HEX_COLORS).toHaveLength(21);
      expect(new Set(RETIRED_LEGACY_HEX_COLORS).size).toBe(21);
      expect([...RETIRED_LEGACY_HEX_COLORS]).toEqual(expectedRetiredColors);
    });
  });

  describe("findRetiredPaletteMatches", () => {
    it("detecta todos los hex retirados sin distinguir mayúsculas ni minúsculas y devuelve lista deduplicada", () => {
      const sample = `
        .legacy-a { color: #CA6829; background: #0f766e; border-color: #F3A46B; }
        .legacy-b { color: #ca6829; background: #161925; fill: #0F141F; }
      `;

      expect(findRetiredPaletteMatches(sample)).toEqual([
        "#ca6829",
        "#f3a46b",
        "#0f766e",
        "#161925",
        "#0f141f",
      ]);
    });

    it("detecta equivalentes rgb y rgba de los acentos retirados ámbar y verde petróleo", () => {
      const sample = `
        .amber { box-shadow: 0 0 20px rgba(202, 104, 41, 0.35); color: rgb(232, 122, 46); }
        .teal { background: rgba(15, 118, 110, 0.12); border: 1px solid rgba(20, 184, 166, 0.4); }
        .modern-space { color: rgb(94 234 212 / 0.8); }
      `;

      expect(findRetiredPaletteMatches(sample)).toEqual([
        "#ca6829",
        "#e87a2e",
        "#0f766e",
        "#14b8a6",
        "#5eead4",
      ]);
    });

    it("no genera falsos positivos con la paleta oficial Platino & Aqua Volt ni excepciones semánticas", () => {
      const validPlatinumAquaCss = `
        :root {
          --bg-canvas: #ffffff;
          --bg-platinum-soft: #edf1f4;
          --bg-carbon: #0c1317;
          --bg-carbon-elevated: #142026;
          --border-platinum: #b6c2cc;
          --border-control: #64748b;
          --accent-electric: #2a7d81;
          --accent-electric-hover: #216468;
          --accent-electric-tint: #eef8f9;
          --accent-aqua: #85ced1;
          --accent-aqua-hover: #9edcdf;
          --accent-aqua-active: #6bbec2;
          --ink-on-aqua: #04262b;
          --ink-primary: #0f172a;
          --ink-secondary: #475569;
          --ink-on-dark: #f8fafc;
          --ink-on-dark-muted: #cbd5e1;
          --semantic-error: #dc2626;
          --semantic-error-bg: #fef2f2;
          --semantic-whatsapp: #15803d;
          --semantic-whatsapp-hover: #166534;
          --spotlight: rgba(133, 206, 209, 0.22);
          --glass: rgba(12, 19, 23, 0.28);
        }
      `;

      expect(findRetiredPaletteMatches(validPlatinumAquaCss)).toEqual([]);
    });
  });

  describe("stripSolucionesEnergyDiagramSvg", () => {
    it("elimina únicamente el bloque <svg> del diagrama energético de Soluciones preservando el resto del archivo", () => {
      const sampleSolucionesTsx = `
        <div className="panel-card">
          <svg viewBox="0 0 24 24"><path stroke="#ca6829" d="M15 18l-6-6 6-6" /></svg>
          <span style={{ color: "#f8fafc" }}>585W</span>
        </div>
        <section className="flow-diagram-section">
          <div className="flow-svg-container">
            <svg viewBox="0 0 820 385" role="img" aria-label="Diagrama animado">
              <radialGradient id="techSunCore">
                <stop offset="80%" stopColor="#e87a2e" />
                <stop offset="100%" stopColor="#ca6829" />
              </radialGradient>
            </svg>
          </div>
        </section>
      `;

      const stripped = stripSolucionesEnergyDiagramSvg(sampleSolucionesTsx);

      expect(stripped).not.toContain('stopColor="#e87a2e"');
      expect(stripped).not.toContain('viewBox="0 0 820 385"');
      expect(stripped).toContain('className="flow-svg-container"');
      expect(stripped).toContain('color: "#f8fafc"');
      // El ícono SVG fuera del diagrama NO se elimina y sigue siendo auditado
      expect(findRetiredPaletteMatches(stripped)).toEqual(["#ca6829"]);
    });

    it("también elimina un <svg> de diagrama energético identificado por viewBox 0 0 820 385 sin afectar texto fuera", () => {
      const sample = `
        <div style={{ color: "#0f172a" }}>Encabezado</div>
        <svg viewBox="0 0 820 385"><stop stopColor="#e87a2e" /></svg>
        <div style={{ color: "#0f766e" }}>Resto fuera</div>
      `;

      const stripped = stripSolucionesEnergyDiagramSvg(sample);
      expect(stripped).not.toContain("#e87a2e");
      expect(findRetiredPaletteMatches(stripped)).toEqual(["#0f766e"]);
    });
  });
});
