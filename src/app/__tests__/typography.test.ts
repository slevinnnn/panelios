import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const HOST_GROTESK_STACK_REGEX =
  /var\(--font-host-grotesk\)\s*,\s*"Host Grotesk"\s*,\s*-apple-system\s*,\s*BlinkMacSystemFont\s*,\s*"Segoe UI"\s*,\s*Roboto\s*,\s*sans-serif/;

function readProjectFile(relativePath: string): string {
  const fullPath = path.resolve(process.cwd(), relativePath);
  return readFileSync(fullPath, "utf8");
}

function collectSourceFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "__tests__") continue;
      files.push(...collectSourceFiles(full));
    } else if (/\.(css|ts|tsx)$/.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

function extractCssBlock(css: string, selectorRegex: RegExp): string {
  const match = css.match(selectorRegex);
  return match ? match[0] : "";
}

describe("Contrato tipográfico global Host Grotesk (Rebuild)", () => {
  it("configura Host Grotesk vía next/font/google (400/500/600/700, --font-host-grotesk, display: swap) en src/app/layout.tsx", () => {
    const layoutSource = readProjectFile("src/app/layout.tsx");

    expect(layoutSource).toMatch(/import\s*\{\s*Host_Grotesk\s*\}\s*from\s*["']next\/font\/google["']/);
    expect(layoutSource).toMatch(/subsets\s*:\s*\[\s*["']latin["']\s*\]/);
    expect(layoutSource).toMatch(
      /weight\s*:\s*\[\s*["']400["']\s*,\s*["']500["']\s*,\s*["']600["']\s*,\s*["']700["']\s*\]/,
    );
    expect(layoutSource).toMatch(/variable\s*:\s*["']--font-host-grotesk["']/);
    expect(layoutSource).toMatch(/display\s*:\s*["']swap["']/);
    expect(layoutSource).toMatch(/<html\s+lang="es-CL"\s+className=\{hostGrotesk\.variable\}>/);
    expect(layoutSource).not.toMatch(/platypi/i);
  });

  it("declara los metadatos literales de Panelios en src/app/layout.tsx sin menciones a Solar Wave (Spec 006 — RF-15.1, RF-17)", () => {
    const layoutSource = readProjectFile("src/app/layout.tsx");

    expect(layoutSource).toContain(
      'title: "PANELIOS — Energía Solar Residencial y Respaldo Inteligente"',
    );
    expect(layoutSource).toContain(
      '"Panelios diseña e instala paneles solares residenciales integrados a la arquitectura de tu casa con respaldo inteligente en Chile. Cotiza en línea en pesos chilenos."',
    );
    expect(layoutSource).not.toMatch(/solar\s*wave/i);
  });

  it("unifica --font-sans / --font-display y html/body con Host Grotesk en src/app/globals.css sin @font-face de Platypi", () => {
    const globalsCss = readProjectFile("src/app/globals.css");

    expect(globalsCss).not.toMatch(/@font-face/i);
    expect(globalsCss).not.toMatch(/platypi/i);
    expect(globalsCss).not.toMatch(/Georgia\s*,\s*serif/i);

    const rootBlock = extractCssBlock(globalsCss, /:root\s*\{[\s\S]*?\}/);
    expect(rootBlock).toMatch(
      new RegExp(`--font-sans\\s*:\\s*${HOST_GROTESK_STACK_REGEX.source}\\s*;`),
    );
    expect(rootBlock).toMatch(
      new RegExp(`--font-display\\s*:\\s*${HOST_GROTESK_STACK_REGEX.source}\\s*;`),
    );

    const htmlBlock = extractCssBlock(globalsCss, /\bhtml\s*\{[\s\S]*?\}/);
    expect(htmlBlock).toMatch(
      new RegExp(`font-family\\s*:\\s*${HOST_GROTESK_STACK_REGEX.source}\\s*;`),
    );

    const bodyBlock = extractCssBlock(globalsCss, /\bbody\s*\{[\s\S]*?\}/);
    expect(bodyBlock).toMatch(
      new RegExp(`font-family\\s*:\\s*${HOST_GROTESK_STACK_REGEX.source}\\s*;`),
    );

    const sectionHeadingBlock = extractCssBlock(
      globalsCss,
      /\.section-heading\s*\{[\s\S]*?\}/,
    );
    expect(sectionHeadingBlock).toMatch(
      new RegExp(`font-family\\s*:\\s*${HOST_GROTESK_STACK_REGEX.source}\\s*;`),
    );
    expect(sectionHeadingBlock).toMatch(/font-weight\s*:\s*600\s*;/);
    expect(sectionHeadingBlock).toMatch(/letter-spacing\s*:\s*-0\.025em\s*;/);

    const subpageTitleBlock = extractCssBlock(
      globalsCss,
      /\.subpage-title\s*\{[\s\S]*?\}/,
    );
    expect(subpageTitleBlock).toMatch(
      new RegExp(`font-family\\s*:\\s*${HOST_GROTESK_STACK_REGEX.source}\\s*;`),
    );
    expect(subpageTitleBlock).toMatch(/font-weight\s*:\s*600\s*;/);
    expect(subpageTitleBlock).toMatch(/letter-spacing\s*:\s*-0\.025em\s*;/);
  });

  it("no deja ninguna referencia a Platypi ni Georgia, serif en todo src/ (excluyendo __tests__)", () => {
    const srcRoot = path.resolve(process.cwd(), "src");
    const platypiFindings: string[] = [];
    const georgiaFindings: string[] = [];

    for (const file of collectSourceFiles(srcRoot)) {
      const content = readFileSync(file, "utf8");
      const relative = path.relative(process.cwd(), file).split(path.sep).join("/");
      if (/platypi/i.test(content)) {
        platypiFindings.push(relative);
      }
      if (/Georgia\s*,\s*serif/i.test(content)) {
        georgiaFindings.push(relative);
      }
    }

    expect(platypiFindings).toEqual([]);
    expect(georgiaFindings).toEqual([]);
  });

  it("actualiza DESIGN.md a Host Grotesk (400/500/600/700), sin menciones a Platypi y documentando la excepción del gradiente en oasis de luz", () => {
    const designMd = readProjectFile("DESIGN.md");

    expect(designMd).not.toMatch(/platypi/i);
    expect(designMd).toContain("Host Grotesk");
    expect(designMd).toContain("400");
    expect(designMd).toContain("500");
    expect(designMd).toContain("600");
    expect(designMd).toContain("700");
    expect(designMd).toContain(".statement-band");
    expect(designMd).toContain("oasis de luz");
    expect(designMd).toContain(
      "linear-gradient(120deg, #b45309 0%, #d97706 48%, #059669 100%)",
    );
  });
});
