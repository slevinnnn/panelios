import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { findRetiredPaletteMatches } from "@/lib/palette-audit";

function readProjectFile(relativePath: string): string {
  const fullPath = path.resolve(process.cwd(), relativePath);
  return fs.readFileSync(fullPath, "utf-8");
}

function projectFileExists(relativePath: string): boolean {
  const fullPath = path.resolve(process.cwd(), relativePath);
  return fs.existsSync(fullPath);
}

function extractCssBlock(css: string, selectorRegex: RegExp): string {
  const match = css.match(selectorRegex);
  return match ? match[0] : "";
}

function extractBalancedMediaBlock(css: string, mediaHeader: string): string {
  const startIndex = css.indexOf(mediaHeader);
  if (startIndex === -1) {
    return "";
  }
  const openBraceIndex = css.indexOf("{", startIndex);
  if (openBraceIndex === -1) {
    return "";
  }
  let depth = 0;
  for (let i = openBraceIndex; i < css.length; i += 1) {
    if (css[i] === "{") {
      depth += 1;
    } else if (css[i] === "}") {
      depth -= 1;
      if (depth === 0) {
        return css.slice(startIndex, i + 1);
      }
    }
  }
  return "";
}

function extractPaddingTopPx(cssBlock: string): number | null {
  const explicit = cssBlock.match(/padding-top\s*:\s*(\d+)px/i);
  if (explicit) {
    return Number(explicit[1]);
  }
  const shorthand = cssBlock.match(/padding\s*:\s*(\d+)px\b/i);
  if (shorthand) {
    return Number(shorthand[1]);
  }
  return null;
}

describe("Tokens Platino & Aqua Volt y espaciado superior de subpáginas (RF-1, RF-2, RF-3, RF-4, RF-18, RF-19, RF-20, RNF-1, RNF-2, RNF-4)", () => {
  const globalsCss = readProjectFile("src/app/globals.css");
  const solucionesCss = readProjectFile("src/app/soluciones/soluciones.css");

  describe("src/app/globals.css — tokens globales Platino & Aqua Volt y cero colores retirados", () => {
    it("define en :root todos los tokens oficiales Platino & Aqua Volt y --navbar-fixed-clearance >= 100px", () => {
      const rootBlock = extractCssBlock(globalsCss, /:root\s*\{[\s\S]*?\}/);
      expect(rootBlock).not.toBe("");

      expect(rootBlock).toMatch(/--bg-canvas\s*:\s*#ffffff\s*;/i);
      expect(rootBlock).toMatch(/--bg-platinum-soft\s*:\s*#edf1f4\s*;/i);
      expect(rootBlock).toMatch(/--bg-carbon\s*:\s*#0c1317\s*;/i);
      expect(rootBlock).toMatch(/--bg-carbon-elevated\s*:\s*#142026\s*;/i);
      expect(rootBlock).toMatch(/--border-platinum\s*:\s*#b6c2cc\s*;/i);
      expect(rootBlock).toMatch(/--border-control\s*:\s*#64748b\s*;/i);
      expect(rootBlock).toMatch(/--accent-electric\s*:\s*#2a7d81\s*;/i);
      expect(rootBlock).toMatch(/--accent-electric-hover\s*:\s*#216468\s*;/i);
      expect(rootBlock).toMatch(/--accent-electric-tint\s*:\s*#eef8f9\s*;/i);
      expect(rootBlock).toMatch(/--accent-aqua\s*:\s*#85ced1\s*;/i);
      expect(rootBlock).toMatch(/--accent-aqua-hover\s*:\s*#9edcdf\s*;/i);
      expect(rootBlock).toMatch(/--accent-aqua-active\s*:\s*#6bbec2\s*;/i);
      expect(rootBlock).toMatch(/--ink-on-aqua\s*:\s*#04262b\s*;/i);
      expect(rootBlock).toMatch(/--ink-primary\s*:\s*#0f172a\s*;/i);
      expect(rootBlock).toMatch(/--ink-secondary\s*:\s*#475569\s*;/i);
      expect(rootBlock).toMatch(/--ink-on-dark\s*:\s*#f8fafc\s*;/i);
      expect(rootBlock).toMatch(/--ink-on-dark-muted\s*:\s*#cbd5e1\s*;/i);
      expect(rootBlock).toMatch(/--semantic-error\s*:\s*#dc2626\s*;/i);
      expect(rootBlock).toMatch(/--semantic-error-bg\s*:\s*#fef2f2\s*;/i);
      expect(rootBlock).toMatch(/--semantic-whatsapp\s*:\s*#15803d\s*;/i);
      expect(rootBlock).toMatch(/--semantic-whatsapp-hover\s*:\s*#166534\s*;/i);

      const clearanceMatch = rootBlock.match(
        /--navbar-fixed-clearance\s*:\s*(\d+)px\s*;/i,
      );
      expect(clearanceMatch).not.toBeNull();
      expect(Number(clearanceMatch?.[1])).toBeGreaterThanOrEqual(100);
    });

    it("no conserva tokens heredados en :root y devuelve [] en findRetiredPaletteMatches(globalsCss)", () => {
      const rootBlock = extractCssBlock(globalsCss, /:root\s*\{[\s\S]*?\}/);
      expect(rootBlock).not.toMatch(/--bg-parchment/i);
      expect(rootBlock).not.toMatch(/--bg-twilight/i);
      expect(rootBlock).not.toMatch(/--accent-amber/i);
      expect(rootBlock).not.toMatch(/--accent-teal/i);
      expect(rootBlock).not.toMatch(/--border-warm/i);

      expect(findRetiredPaletteMatches(globalsCss)).toEqual([]);
    });

    it("actualiza html, body, ::selection, caret-color, ::-webkit-scrollbar y :focus-visible a Platino & Aqua Splash", () => {
      const selectionBlock = extractCssBlock(globalsCss, /::selection\s*\{[\s\S]*?\}/);
      expect(selectionBlock).toMatch(/background-color\s*:\s*var\(--accent-aqua\)/i);
      expect(selectionBlock).toMatch(/color\s*:\s*var\(--ink-on-aqua\)/i);

      const htmlBlock = extractCssBlock(globalsCss, /\bhtml\s*\{[\s\S]*?\}/);
      expect(htmlBlock).toMatch(/background-color\s*:\s*var\(--bg-canvas\)/i);
      expect(htmlBlock).toMatch(/color\s*:\s*var\(--ink-primary\)/i);
      expect(htmlBlock).toMatch(/caret-color\s*:\s*var\(--accent-electric\)/i);

      const bodyBlock = extractCssBlock(globalsCss, /\bbody\s*\{[\s\S]*?\}/);
      expect(bodyBlock).toMatch(/background-color\s*:\s*var\(--bg-canvas\)/i);
      expect(bodyBlock).toMatch(/color\s*:\s*var\(--ink-primary\)/i);
      expect(bodyBlock).toMatch(/overflow-x\s*:\s*clip\s*;/i);
      expect(bodyBlock).not.toMatch(/overflow-x\s*:\s*hidden\s*;/i);

      const scrollbarTrackBlock = extractCssBlock(
        globalsCss,
        /::-webkit-scrollbar-track\s*\{[\s\S]*?\}/,
      );
      expect(scrollbarTrackBlock).toMatch(/background\s*:\s*var\(--bg-platinum-soft\)/i);

      const scrollbarThumbBlock = extractCssBlock(
        globalsCss,
        /::-webkit-scrollbar-thumb\s*\{[\s\S]*?\}/,
      );
      expect(scrollbarThumbBlock).toMatch(
        /background\s*:\s*var\(--(?:border-control|accent-electric)\)/i,
      );

      const focusBlock = extractCssBlock(globalsCss, /:focus-visible\s*\{[\s\S]*?\}/);
      expect(focusBlock).toMatch(/outline\s*:\s*2px\s+solid\s+var\(--accent-electric\)/i);
    });
  });

  describe("src/app/globals.css — base clara de subpáginas, botones compartidos y limpieza del antiguo cotizador (Spec 007 RF-1, RF-15)", () => {
    it("conserva intactas las clases compartidas .subpage-shell, .cotizador-card, .subpage-card, .form-section-title, .tabular-num y .cta-closing-banner", () => {
      const subpageShell = extractCssBlock(globalsCss, /\.subpage-shell\s*\{[\s\S]*?\}/);
      expect(subpageShell).toMatch(/background(?:-color)?\s*:\s*var\(--bg-canvas\)/i);
      expect(subpageShell).toMatch(/color\s*:\s*var\(--ink-primary\)/i);

      const cotizadorCard = extractCssBlock(
        globalsCss,
        /\.cotizador-card[\s\S]*?\{[\s\S]*?\}/,
      );
      expect(cotizadorCard).toContain(".subpage-card");
      expect(cotizadorCard).toMatch(/background-color\s*:\s*var\(--bg-canvas\)/i);
      expect(cotizadorCard).toMatch(/border\s*:\s*1px\s+solid\s+var\(--border-platinum\)/i);

      const formSectionTitle = extractCssBlock(
        globalsCss,
        /\.form-section-title\s*\{[\s\S]*?\}/,
      );
      expect(formSectionTitle).not.toBe("");
      expect(formSectionTitle).toMatch(/color\s*:\s*var\(--ink-primary\)/i);

      const tabularNum = extractCssBlock(globalsCss, /\.tabular-num\s*\{[\s\S]*?\}/);
      expect(tabularNum).toMatch(/font-variant-numeric\s*:\s*tabular-nums/i);

      const closingBanner = extractCssBlock(
        globalsCss,
        /\.cta-closing-banner\s*\{[\s\S]*?\}/,
      );
      expect(closingBanner).toMatch(/background(?:-color)?\s*:\s*var\(--bg-platinum-soft\)/i);
      expect(closingBanner).toMatch(/color\s*:\s*var\(--ink-primary\)/i);
      expect(closingBanner).toMatch(/border\s*:\s*1px\s+solid\s+var\(--border-platinum\)/i);
    });

    it("conserva .btn-electric con estados hover y disabled WCAG AA en Aqua Splash", () => {
      const btnElectric = extractCssBlock(globalsCss, /\.btn-electric[^{]*\{[\s\S]*?\}/);
      expect(btnElectric).not.toBe("");
      expect(btnElectric).toMatch(/background-color\s*:\s*var\(--accent-aqua\)/i);
      expect(btnElectric).toMatch(/color\s*:\s*var\(--ink-on-aqua\)/i);

      const btnElectricHover = extractCssBlock(
        globalsCss,
        /\.btn-electric:hover:not\(:disabled\)[^{]*\{[\s\S]*?\}/,
      );
      expect(btnElectricHover).toMatch(/background-color\s*:\s*var\(--accent-aqua-active\)/i);

      const btnElectricDisabled = extractCssBlock(
        globalsCss,
        /\.btn-electric:disabled[^{]*\{[\s\S]*?\}/,
      );
      expect(btnElectricDisabled).toMatch(/background-color\s*:\s*var\(--bg-platinum-soft\)/i);
      expect(btnElectricDisabled).toMatch(/color\s*:\s*var\(--ink-secondary\)/i);
      expect(btnElectricDisabled).toMatch(/border(?:-color)?\s*:[^;]*var\(--border-platinum\)/i);
    });

    it("elimina las clases exclusivas y huérfanas del antiguo cotizador en globals.css (RF-1)", () => {
      const orphanCotizadorClasses = [
        ".cotizador-layout",
        ".step-rail",
        ".step-rail-node",
        ".roof-map-box",
        ".quote-result-ledger",
        ".ledger-table",
        ".contact-sidebar-card",
        ".contact-detail-row",
        ".blocker-banner",
        ".choice-pills",
        ".choice-pill",
        ".form-grid",
        ".form-field",
        ".form-label",
        ".form-input",
        ".form-select",
        ".hybrid-autonomy-box",
        ".aesthetic-slider-wrap",
        ".range-input",
        ".btn-whatsapp",
        ".btn-secondary-light",
      ];

      for (const selector of orphanCotizadorClasses) {
        expect(globalsCss).not.toContain(selector);
      }
    });
  });

  describe("src/app/globals.css — compensación superior de .subpage-container para la barra fija", () => {
    it("reserva padding-top >= 112px en escritorio para .subpage-container", () => {
      const desktopBlock = extractCssBlock(
        globalsCss,
        /\.subpage-container\s*\{[\s\S]*?\}/,
      );
      expect(desktopBlock).not.toBe("");

      const desktopPaddingTop = extractPaddingTopPx(desktopBlock);
      expect(desktopPaddingTop).not.toBeNull();
      expect(desktopPaddingTop!).toBeGreaterThanOrEqual(112);
    });

    it("reserva padding-top >= 100px en móvil (@media max-width: 900px) para .subpage-container", () => {
      const mobileMediaIndex = globalsCss.indexOf("@media (max-width: 900px)");
      expect(mobileMediaIndex).toBeGreaterThan(-1);

      const mobileSection = globalsCss.slice(mobileMediaIndex);
      const mobileSubpageBlock = extractCssBlock(
        mobileSection,
        /\.subpage-container\s*\{[\s\S]*?\}/,
      );
      expect(mobileSubpageBlock).not.toBe("");

      const mobilePaddingTop = extractPaddingTopPx(mobileSubpageBlock);
      expect(mobilePaddingTop).not.toBeNull();
      expect(mobilePaddingTop!).toBeGreaterThanOrEqual(100);
    });

    it("define el modificador .subpage-shell.has-site-footer sin anular el padding-top de .subpage-container", () => {
      expect(globalsCss).toMatch(/\.subpage-shell\.has-site-footer\s*\{[\s\S]*?padding-bottom\s*:\s*0/i);

      const containerWithFooter = extractCssBlock(
        globalsCss,
        /\.subpage-shell\.has-site-footer\s+\.subpage-container\s*\{[\s\S]*?\}/,
      );
      expect(containerWithFooter).not.toBe("");
      expect(containerWithFooter).not.toMatch(/\bpadding\s*:/);
      expect(containerWithFooter).not.toMatch(/padding-top\s*:/);
    });

    it("las subpáginas sin foto Hero (/soluciones, /financiamiento) usan .subpage-container", () => {
      const subpages = [
        "src/app/soluciones/page.tsx",
        "src/app/financiamiento/page.tsx",
      ];

      for (const pagePath of subpages) {
        const content = readProjectFile(pagePath);
        expect(content).toContain("subpage-container");
      }
    });
  });

  describe("src/app/globals.css — acotamiento de prefers-reduced-motion sin congelar Soluciones (RNF-4)", () => {
    it("acota @media (prefers-reduced-motion: reduce) sin usar el selector universal * ni congelar .flow-diagram-section o .soluciones-white-shell", () => {
      const reducedMotionBlock = extractBalancedMediaBlock(
        globalsCss,
        "@media (prefers-reduced-motion: reduce)",
      );
      expect(reducedMotionBlock).not.toBe("");
      expect(reducedMotionBlock).toMatch(/html\s*\{[\s\S]*?scroll-behavior\s*:\s*auto/i);

      // No universal selector that would freeze Soluciones animations/carousel
      expect(reducedMotionBlock).not.toMatch(/(^|[\s{,])\*\s*(,|::before|::after|\{)/m);
      expect(reducedMotionBlock).not.toMatch(/animation-duration\s*:/i);
      expect(reducedMotionBlock).not.toContain(".flow-diagram-section");
      expect(reducedMotionBlock).not.toContain(".soluciones-white-shell");
    });
  });

  describe("src/app/soluciones/soluciones.css — convivencia con la barra fija y preservación de animaciones", () => {
    it("ajusta .soluciones-hero-split al despeje superior de la barra fija en escritorio y móvil, y define .soluciones-white-shell.has-site-footer", () => {
      const heroSplitBlock = extractCssBlock(
        solucionesCss,
        /\.soluciones-hero-split\s*\{[\s\S]*?\}/,
      );
      expect(heroSplitBlock).toMatch(/min-height\s*:\s*calc\(100vh\s*-\s*120px\)/i);

      expect(solucionesCss).toMatch(
        /\.soluciones-white-shell\.has-site-footer\s*\{[\s\S]*?padding-bottom\s*:\s*0/i,
      );

      const mobileIndex = solucionesCss.indexOf("@media (max-width: 900px)");
      expect(mobileIndex).toBeGreaterThan(-1);
      const mobileSection = solucionesCss.slice(mobileIndex);
      expect(mobileSection).toMatch(
        /\.soluciones-hero-split\s*\{[\s\S]*?min-height\s*:\s*auto/i,
      );
    });

    it("mantiene intactos el carrusel de paneles y el escenario isométrico 2.5D limpio", () => {
      const stageCss = readProjectFile("src/components/solution-canvas-stage.css");
      expect(solucionesCss).toContain(".panel-card-carousel-wrap");
      expect(solucionesCss).toContain(".panel-showcase-stage");
      expect(solucionesCss).toContain("@keyframes slideInLeftToRight");
      expect(solucionesCss).toContain("@keyframes slideInRightToLeft");
      expect(solucionesCss).toContain(".slide-ltr");
      expect(solucionesCss).toContain(".slide-rtl");
      expect(stageCss).toMatch(/\.sw-solution-frame\s*\{/);
      expect(stageCss).toMatch(/aspect-ratio\s*:\s*16\s*\/\s*9\.4/);
      expect(stageCss).toMatch(/border-radius\s*:\s*24px/);
    });

    it("define tarjetas enlace .solution-selectable-card sin subrayado, título #f8fafc, foco visible #85ced1 y retira reglas obsoletas de .flow-diagram-section e .is-selected (RF-8, RF-9, RF-20, RNF-1, RNF-3)", () => {
      const cardBlock = extractCssBlock(
        solucionesCss,
        /\.solution-selectable-card\s*\{[\s\S]*?\}/,
      );
      expect(cardBlock).toMatch(/background-color\s*:\s*#142026/i);
      expect(cardBlock).toMatch(/border\s*:\s*1px\s+solid\s+#b6c2cc/i);
      expect(cardBlock).toMatch(/text-decoration\s*:\s*none/i);

      const darkCardTitle = extractCssBlock(
        solucionesCss,
        /\.solution-selectable-card\s+\.form-section-title\s*\{[\s\S]*?\}/,
      );
      expect(darkCardTitle).toMatch(/color\s*:\s*#f8fafc/i);

      const darkFocusBlock = extractCssBlock(
        solucionesCss,
        /\.solution-selectable-card:focus-visible\s*\{[\s\S]*?\}/,
      );
      expect(darkFocusBlock).toMatch(/outline\s*:\s*2px\s+solid\s+#85ced1/i);
      expect(darkFocusBlock).toMatch(/outline-offset\s*:\s*3px/i);

      expect(solucionesCss).not.toContain(".flow-diagram-section");
      expect(solucionesCss).not.toContain(".flow-stage-title");
      expect(solucionesCss).not.toContain(".flow-canvas-grid");
      expect(solucionesCss).not.toContain(".solution-selectable-card.is-selected");
      expect(findRetiredPaletteMatches(solucionesCss)).toEqual([]);
    });

    it("evita recorte en .panel-model-fixed-title manteniendo altura fija de .panel-showcase-stage en escritorio y altura automática en móvil (RNF-3)", () => {
      const titleBlock = extractCssBlock(
        solucionesCss,
        /\.panel-model-fixed-title\s*\{[\s\S]*?\}/,
      );
      expect(titleBlock).not.toBe("");
      expect(titleBlock).toMatch(/overflow\s*:\s*visible/i);
      expect(titleBlock).toMatch(/height\s*:\s*auto/i);
      expect(titleBlock).toMatch(/max-height\s*:\s*none/i);
      expect(titleBlock).not.toMatch(/overflow\s*:\s*hidden/i);
      expect(titleBlock).not.toMatch(/max-height\s*:\s*3\.3rem/i);

      const mobileMedia = extractBalancedMediaBlock(
        solucionesCss,
        "@media (max-width: 900px)",
      );
      const mobileTitleBlock = extractCssBlock(
        mobileMedia,
        /\.panel-model-fixed-title\s*\{[\s\S]*?\}/,
      );
      expect(mobileTitleBlock).toMatch(/height\s*:\s*auto/i);
      expect(mobileTitleBlock).toMatch(/min-height\s*:\s*0/i);
      expect(mobileTitleBlock).toMatch(/max-height\s*:\s*none/i);
      expect(mobileTitleBlock).toMatch(/overflow\s*:\s*visible/i);
    });

    it("evita solapamiento de .panel-side-arrow en <= 1260px con padding lateral despejado y reubica las flechas fuera del contenido en <= 900px (RNF-3)", () => {
      const tabletMedia = extractBalancedMediaBlock(
        solucionesCss,
        "@media (max-width: 1260px)",
      );
      expect(tabletMedia).not.toBe("");
      const tabletStageBlock = extractCssBlock(
        tabletMedia,
        /\.panel-showcase-stage\s*\{[\s\S]*?\}/,
      );
      expect(tabletStageBlock).toMatch(/padding\s*:\s*28px\s+62px/i);

      const mobileMedia = extractBalancedMediaBlock(
        solucionesCss,
        "@media (max-width: 900px)",
      );
      expect(mobileMedia).not.toBe("");
      const mobileStageBlock = extractCssBlock(
        mobileMedia,
        /\.panel-showcase-stage\s*\{[\s\S]*?\}/,
      );
      expect(mobileStageBlock).toMatch(/padding\s*:\s*22px\s+18px/i);

      const mobileArrowBlock = extractCssBlock(
        mobileMedia,
        /\.panel-side-arrow\s*\{[\s\S]*?\}/,
      );
      expect(mobileArrowBlock).toMatch(/position\s*:\s*static/i);
    });
  });

  describe("src/app/globals.css — padding móvil 360px en tarjetas compartidas (RNF-3)", () => {
    it("reduce el padding de .cotizador-card y .subpage-card a 22px 18px en <= 900px sin reglas huérfanas del cotizador antiguo", () => {
      const mobileMedia = extractBalancedMediaBlock(
        globalsCss,
        "@media (max-width: 900px)",
      );
      expect(mobileMedia).not.toBe("");
      expect(mobileMedia).toMatch(
        /\.cotizador-card\s*,\s*\.subpage-card\s*\{[\s\S]*?padding\s*:\s*22px\s+18px/i,
      );
      expect(mobileMedia).not.toContain(".cotizador-layout");
      expect(mobileMedia).not.toContain(".step-rail");
      expect(mobileMedia).not.toContain(".quote-result-ledger");
      expect(mobileMedia).not.toContain(".contact-sidebar-card");
    });
  });

  describe("src/app/cotizador/cotizador.css — fidelidad 1:1 encapsulada bajo .panelios-cotizador-root (Spec 007 — RF-3, RF-4, RF-6, RF-13.3, RNF-1, RNF-2)", () => {
    it("existe src/app/cotizador/cotizador.css y no contiene ninguno de los 21 colores retirados", () => {
      expect(projectFileExists("src/app/cotizador/cotizador.css")).toBe(true);
      const cotizadorCss = readProjectFile("src/app/cotizador/cotizador.css");
      expect(findRetiredPaletteMatches(cotizadorCss)).toEqual([]);
    });

    it("declara los 11 tokens del HTML fuente, tipografía Inter y reset estrictamente encapsulados bajo .panelios-cotizador-root sin fugas globales", () => {
      const cotizadorCss = readProjectFile("src/app/cotizador/cotizador.css");

      // Sin :root global, sin html/body global, sin * global ni input[type="range"] sin prefijo
      expect(cotizadorCss).not.toMatch(/(^|\s):root\s*\{/m);
      expect(cotizadorCss).not.toMatch(/(^|[\s,}])html\s*(,|\{)/im);
      expect(cotizadorCss).not.toMatch(/(^|[\s,}])body\s*(,|\{)/im);
      expect(cotizadorCss).not.toMatch(/^\s*\*\s*\{/m);
      expect(cotizadorCss).not.toMatch(/^\s*input\[type="range"\]/m);

      const rootScopeBlock = extractCssBlock(
        cotizadorCss,
        /\.panelios-cotizador-root\s*\{[\s\S]*?\}/,
      );
      expect(rootScopeBlock).not.toBe("");
      expect(rootScopeBlock).toMatch(/--ink\s*:\s*#0b1526\s*;/i);
      expect(rootScopeBlock).toMatch(/--slate\s*:\s*#475569\s*;/i);
      expect(rootScopeBlock).toMatch(/--muted\s*:\s*#64748b\s*;/i);
      expect(rootScopeBlock).toMatch(/--bg\s*:\s*#ffffff\s*;/i);
      expect(rootScopeBlock).toMatch(/--stage-bg\s*:\s*#f1f5f9\s*;/i);
      expect(rootScopeBlock).toMatch(/--border\s*:\s*#e2e8f0\s*;/i);
      expect(rootScopeBlock).toMatch(/--gold\s*:\s*#d97706\s*;/i);
      expect(rootScopeBlock).toMatch(/--gold-soft\s*:\s*rgba\(\s*245,\s*158,\s*11,\s*0\.12\s*\)\s*;/i);
      expect(rootScopeBlock).toMatch(/--emerald\s*:\s*#059669\s*;/i);
      expect(rootScopeBlock).toMatch(/--emerald-soft\s*:\s*rgba\(\s*16,\s*185,\s*129,\s*0\.12\s*\)\s*;/i);
      expect(rootScopeBlock).toMatch(/--danger\s*:\s*#dc2626\s*;/i);
      expect(rootScopeBlock).toMatch(
        /font-family\s*:\s*var\(--font-host-grotesk\),\s*"Host Grotesk",\s*-apple-system,\s*BlinkMacSystemFont,\s*"Segoe UI",\s*Roboto,\s*sans-serif\s*;/i,
      );

      expect(cotizadorCss).toMatch(
        /\.panelios-cotizador-root\s*\*[\s\S]*?\{[\s\S]*?box-sizing\s*:\s*border-box\s*;[\s\S]*?margin\s*:\s*0\s*;[\s\S]*?padding\s*:\s*0\s*;/i,
      );
      expect(cotizadorCss).toMatch(
        /\.panelios-cotizador-root\s+input\[type="range"\]\s*\{[\s\S]*?accent-color\s*:\s*var\(--ink\)/i,
      );
    });

    it("encapsula absolutamente todos los selectores de reglas dentro de .panelios-cotizador-root", () => {
      const cotizadorCss = readProjectFile("src/app/cotizador/cotizador.css");

      // Quitar comentarios y bloques @keyframes para validar todos los selectores CSS reales
      const withoutComments = cotizadorCss.replace(/\/\*[\s\S]*?\*\//g, "");
      const withoutKeyframes = withoutComments.replace(
        /@keyframes\s+[\w-]+\s*\{[\s\S]*?\}\s*\}/g,
        "",
      );

      // Extraer encabezados de reglas con '{' excluyendo at-rules (@media)
      const selectorHeaders: string[] = [];
      const tokenRe = /([^{}]+)\{/g;
      let match: RegExpExecArray | null;
      while ((match = tokenRe.exec(withoutKeyframes)) !== null) {
        const cleaned = match[1].replace(/^[\s}]+/, "").trim();
        if (!cleaned || cleaned.startsWith("@")) continue;
        for (const sel of cleaned.split(",")) {
          const trimmed = sel.trim();
          if (trimmed) selectorHeaders.push(trimmed);
        }
      }

      expect(selectorHeaders.length).toBeGreaterThan(50);
      const leaked = selectorHeaders.filter(
        (sel) => !sel.startsWith(".panelios-cotizador-root"),
      );
      expect(leaked).toEqual([]);
    });

    it("reproduce 1:1 el layout 50/50 sticky, barra de progreso, tooltips, responsive <= 900px y anclaje de #savingsCalcTooltip en <= 520px", () => {
      const cotizadorCss = readProjectFile("src/app/cotizador/cotizador.css");

      const appShell = extractCssBlock(
        cotizadorCss,
        /\.panelios-cotizador-root\s+\.app-shell\s*\{[\s\S]*?\}/,
      );
      expect(appShell).toMatch(/grid-template-columns\s*:\s*1fr\s+1fr/i);
      expect(appShell).toMatch(/min-height\s*:\s*100vh/i);

      const housePane = extractCssBlock(
        cotizadorCss,
        /\.panelios-cotizador-root\s+\.house-pane\s*\{[\s\S]*?\}/,
      );
      expect(housePane).toMatch(/position\s*:\s*sticky/i);
      expect(housePane).toMatch(/top\s*:\s*0/i);
      expect(housePane).toMatch(/height\s*:\s*100vh/i);
      expect(housePane).toMatch(
        /radial-gradient\(\s*circle at 50% 42%,\s*#f8fafc 0%,\s*#e8eef5 100%\s*\)/i,
      );

      const progressFill = extractCssBlock(
        cotizadorCss,
        /\.panelios-cotizador-root\s+\.progress-fill\s*\{[\s\S]*?\}/,
      );
      expect(progressFill).toMatch(
        /linear-gradient\(\s*90deg,\s*#0b1526 0%,\s*#d97706 100%\s*\)/i,
      );

      const stageTooltip = extractCssBlock(
        cotizadorCss,
        /\.panelios-cotizador-root\s+\.stage-info-trigger\s+\.info-tooltip\s*\{[\s\S]*?\}/,
      );
      expect(stageTooltip).toMatch(/width\s*:\s*328px/i);

      const summaryGrid = extractCssBlock(
        cotizadorCss,
        /\.panelios-cotizador-root\s+\.summary-grid\s*\{[\s\S]*?\}/,
      );
      expect(summaryGrid).toMatch(/grid-template-columns\s*:\s*repeat\(2,\s*1fr\)/i);

      expect(cotizadorCss).toContain("@keyframes fadeSlide");
      expect(cotizadorCss).toMatch(/\.panelios-cotizador-root\s+#roofMap\s*\{[\s\S]*?height\s*:\s*220px/i);
      expect(cotizadorCss).toMatch(/\.panelios-cotizador-root\s+\.mobile-final-house\s*\{[\s\S]*?height\s*:\s*240px/i);

      const mobile900 = extractBalancedMediaBlock(
        cotizadorCss,
        "@media (max-width: 900px)",
      );
      expect(mobile900).not.toBe("");
      expect(mobile900).toMatch(/\.panelios-cotizador-root\s+\.app-shell\s*\{[\s\S]*?grid-template-columns\s*:\s*1fr/i);
      expect(mobile900).toMatch(/\.panelios-cotizador-root\s+\.house-pane\s*\{[\s\S]*?display\s*:\s*none/i);
      expect(mobile900).toMatch(/\.panelios-cotizador-root\s+\.mobile-brand-bar\s*\{[\s\S]*?display\s*:\s*flex/i);
      expect(mobile900).toMatch(/\.panelios-cotizador-root\s+\.mobile-final-house\s*\{[\s\S]*?display\s*:\s*block/i);
      expect(mobile900).toMatch(/\.panelios-cotizador-root\s+\.scale-row\s*\{[\s\S]*?grid-template-columns\s*:\s*repeat\(5,\s*1fr\)/i);

      const narrow520 = extractBalancedMediaBlock(
        cotizadorCss,
        "@media (max-width: 520px)",
      );
      expect(narrow520).not.toBe("");
      expect(narrow520).toMatch(/left\s*:\s*calc\(\s*-50vw\s*\+\s*61px\s*\)\s*;/i);
      expect(narrow520).toMatch(/right\s*:\s*auto\s*;/i);
      expect(narrow520).toMatch(/width\s*:\s*min\(\s*265px\s*,\s*calc\(\s*100vw\s*-\s*48px\s*\)\s*\)\s*;/i);
      expect(narrow520).toMatch(/max-width\s*:\s*calc\(\s*100vw\s*-\s*48px\s*\)\s*;/i);
      expect(narrow520).toMatch(/#savingsCalcTooltip|\.sum-card\s+\.info-tooltip/i);
      expect(narrow520).not.toContain(".summary-grid");
    });
  });

  describe("Contraste WCAG 2.1 AA sobre portada Panelios (Spec 006 — RF-3, RF-4, RF-8, RF-9, RNF-1)", () => {
    it("define hero-overlay transparente, pastillas glassmorphism en navbar.css y scrim/legibilidad en hero-section.css (sin reglas legacy en home.css)", () => {
      const navbarCss = readProjectFile("src/components/navbar.css");
      const heroCss = readProjectFile("src/components/hero-section.css");
      const homeCss = readProjectFile("src/app/home.css");

      const heroOverlayVars = extractCssBlock(
        navbarCss,
        /\.sw-navbar\[data-surface="hero-overlay"\]\s*\{[\s\S]*?\}/,
      );
      expect(heroOverlayVars).toMatch(/top\s*:\s*0\s*;/i);
      expect(heroOverlayVars).toMatch(/--pnl-brand-color\s*:\s*#ffffff\s*;/i);

      const heroOverlayPill = extractCssBlock(
        navbarCss,
        /\.sw-navbar\[data-surface="hero-overlay"\]\s+\.sw-navbar-pill\s*\{[\s\S]*?\}/,
      );
      expect(heroOverlayPill).toMatch(/background\s*:\s*transparent\s*;/i);
      expect(heroOverlayPill).toMatch(/border-radius\s*:\s*0\s*;/i);

      const darkSurfacePill = extractCssBlock(
        navbarCss,
        /\.sw-navbar\[data-surface="dark-surface"\]\s+\.sw-navbar-pill\s*\{[\s\S]*?\}/,
      );
      expect(darkSurfacePill).toMatch(/background\s*:\s*rgba\(\s*11,\s*21,\s*38,\s*0\.56\s*\)/i);
      expect(darkSurfacePill).toMatch(/border-radius\s*:\s*999px/i);

      const lightSurfacePill = extractCssBlock(
        navbarCss,
        /\.sw-navbar\[data-surface="light-surface"\]\s+\.sw-navbar-pill\s*\{[\s\S]*?\}/,
      );
      expect(lightSurfacePill).toMatch(/background\s*:\s*rgba\(\s*255,\s*255,\s*255,\s*0\.72\s*\)/i);
      expect(lightSurfacePill).toMatch(/border-radius\s*:\s*999px/i);

      const heroScrim = extractCssBlock(heroCss, /\.hero\s+\.hero-scrim\s*\{[\s\S]*?\}/);
      expect(heroScrim).toMatch(/rgba\(\s*8,\s*14,\s*26,\s*0\.56\s*\)\s*0%/i);
      expect(heroScrim).toMatch(/rgba\(\s*8,\s*14,\s*26,\s*0\.78\s*\)\s*100%/i);
      expect(heroScrim).toMatch(/rgba\(\s*8,\s*14,\s*26,\s*0\.72\s*\)\s*0%/i);

      const heroTitle = extractCssBlock(heroCss, /\.hero\s+\.hero-title\s*\{[\s\S]*?\}/);
      expect(heroTitle).toMatch(
        /text-shadow\s*:\s*0\s+8px\s+32px\s+rgba\(\s*8,\s*14,\s*26,\s*0\.42\s*\)/i,
      );

      expect(homeCss).not.toMatch(/\.home-hero-veil\b/);
      expect(homeCss).not.toMatch(/\.home-hero-subcopy\b/);
    });
  });
});
