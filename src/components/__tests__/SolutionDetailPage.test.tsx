import fs from "node:fs";
import path from "node:path";
import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import OnGridSolutionPage, {
  metadata as onGridMetadata,
} from "@/app/soluciones/on-grid/page";
import OffGridSolutionPage, {
  metadata as offGridMetadata,
} from "@/app/soluciones/off-grid/page";
import HibridoSolutionPage, {
  metadata as hibridoMetadata,
} from "@/app/soluciones/hibrido/page";
import { SolutionDetailPage } from "@/components/SolutionDetailPage";
import { findForbiddenHomeTerms } from "@/lib/home-data";
import { findRetiredPaletteMatches } from "@/lib/palette-audit";
import {
  REVEAL_BLOCK_STAGGER_MS,
  SECTION_CASCADE_DELAYS_MS,
} from "@/lib/reveal-logic";
import type { SolutionKey } from "@/lib/solutions-canvas-logic";
import {
  SOLUTIONS_CATALOG,
  getOtherSolutions,
} from "@/lib/solutions-data";

const mockPathname = vi.fn<() => string>();
const mockPush = vi.fn<(href: string) => void>();

vi.mock("next/navigation", () => ({
  usePathname: () => mockPathname(),
  useRouter: () => ({ push: mockPush }),
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    onClick,
    ...rest
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a
      href={href}
      {...rest}
      onClick={(event) => {
        event.preventDefault();
        onClick?.(event);
      }}
    >
      {children}
    </a>
  ),
}));

function createMock2DContext(): CanvasRenderingContext2D {
  const grad = { addColorStop: vi.fn() } as unknown as CanvasGradient;
  return {
    setTransform: vi.fn(),
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    arc: vi.fn(),
    ellipse: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    setLineDash: vi.fn(),
    createLinearGradient: vi.fn(() => grad),
    createRadialGradient: vi.fn(() => grad),
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    lineCap: "butt",
    lineJoin: "miter",
    shadowColor: "",
    shadowBlur: 0,
    globalAlpha: 1,
    filter: "none",
  } as unknown as CanvasRenderingContext2D;
}

const ROUTE_CASES = [
  {
    key: "on-grid" as SolutionKey,
    routeFile: "src/app/soluciones/on-grid/page.tsx",
    Component: OnGridSolutionPage,
    metadata: onGridMetadata,
    expectedOtherHrefs: ["/soluciones/off-grid", "/soluciones/hibrido"],
  },
  {
    key: "off-grid" as SolutionKey,
    routeFile: "src/app/soluciones/off-grid/page.tsx",
    Component: OffGridSolutionPage,
    metadata: offGridMetadata,
    expectedOtherHrefs: ["/soluciones/on-grid", "/soluciones/hibrido"],
  },
  {
    key: "hibrido" as SolutionKey,
    routeFile: "src/app/soluciones/hibrido/page.tsx",
    Component: HibridoSolutionPage,
    metadata: hibridoMetadata,
    expectedOtherHrefs: ["/soluciones/on-grid", "/soluciones/off-grid"],
  },
] as const;

describe("SolutionDetailPage y rutas Server Component /soluciones/* (RF-6, RF-7, RF-13..RF-19, RNF-1..RNF-5, CL-1..CL-5)", () => {
  beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
      () => createMock2DContext(),
    );
    vi.spyOn(window, "requestAnimationFrame").mockImplementation(() => 1);
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});

    Object.defineProperty(window, "ResizeObserver", {
      writable: true,
      configurable: true,
      value: class MockResizeObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    });

    Object.defineProperty(window, "IntersectionObserver", {
      writable: true,
      configurable: true,
      value: class MockIntersectionObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    });

    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });

    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      function mockRect(this: HTMLElement): DOMRect {
        if (this.hasAttribute("data-navbar-hero")) {
          return {
            top: 0,
            bottom: 800,
            height: 800,
            width: 1280,
            left: 0,
            right: 1280,
            x: 0,
            y: 0,
            toJSON: () => ({}),
          } as DOMRect;
        }
        if (this.hasAttribute("data-navbar-dark-section")) {
          return {
            top: 2400,
            bottom: 2800,
            height: 400,
            width: 1280,
            left: 0,
            right: 1280,
            x: 0,
            y: 2400,
            toJSON: () => ({}),
          } as DOMRect;
        }
        return {
          top: 0,
          bottom: 0,
          height: 0,
          width: 0,
          left: 0,
          right: 0,
          x: 0,
          y: 0,
          toJSON: () => ({}),
        } as DOMRect;
      },
    );

    Object.defineProperty(window, "scrollY", {
      writable: true,
      configurable: true,
      value: 0,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    mockPathname.mockReset();
  });

  describe("Server Components y metadatos literales (RF-6, RF-7, RNF-1)", () => {
    it.each(ROUTE_CASES)(
      "$routeFile es un Server Component (sin 'use client') y exporta metadata literal de RF-7 para $key",
      ({ key, routeFile, metadata }) => {
        const expected = SOLUTIONS_CATALOG[key].metadata;
        const source = fs.readFileSync(
          path.resolve(process.cwd(), routeFile),
          "utf-8",
        );

        expect(source).not.toMatch(/^\s*["']use client["']/m);
        expect(metadata.title).toBe(expected.title);
        expect(metadata.description).toBe(expected.description);
        expect(String(metadata.title)).not.toContain("%");
        expect(String(metadata.description)).not.toContain("%");
        expect(String(metadata.title)).not.toMatch(/solar\s*wave/i);
        expect(String(metadata.description)).not.toMatch(/solar\s*wave/i);
        expect(
          findForbiddenHomeTerms([
            String(metadata.title),
            String(metadata.description),
          ]),
        ).toEqual([]);
      },
    );
  });

  describe("Estructura semántica completa de cada ruta dedicada (RF-1..RF-3, RF-22, RF-24, RNF-1..RNF-3)", () => {
    it.each(ROUTE_CASES)(
      "renderiza Navbar (hero-overlay), SolutionHero con RevealText, 3 beneficios literales, maqueta 2.5D limpia, 2 tarjetas cruzadas, sin cierre duplicado y Footer panorámico en $key",
      ({ key, Component, expectedOtherHrefs }) => {
        const spec = SOLUTIONS_CATALOG[key];
        mockPathname.mockReturnValue(spec.href);

        const { container } = render(<Component />);

        // Landmarks únicos: 1 <header>, 1 <main>, 1 <h1>, 1 <footer> (RNF-3)
        const headers = container.querySelectorAll("header");
        const mains = container.querySelectorAll("main");
        const h1s = container.querySelectorAll("h1");
        const footers = container.querySelectorAll("footer");

        expect(headers).toHaveLength(1);
        expect(mains).toHaveLength(1);
        expect(h1s).toHaveLength(1);
        expect(footers).toHaveLength(1);

        // Navbar en ruta Hero inicia en hero-overlay sin parpadeo (RF-16, CL-2)
        const header = headers[0];
        expect(header).toHaveClass("sw-navbar");
        expect(header).toHaveAttribute("data-surface", "hero-overlay");

        // 1. Hero de solución dentro de <main> (RF-13..RF-15)
        const main = mains[0];
        const heroSection = main.querySelector<HTMLElement>(
          `section.hero[data-solution-hero="${spec.id}"]`,
        );
        expect(heroSection).not.toBeNull();
        expect(heroSection).toHaveAttribute("data-navbar-hero", "true");
        expect(h1s[0]).toHaveClass("sw-reveal-text");
        expect(h1s[0]).toHaveAttribute("data-reveal-immediate", "true");
        expect(h1s[0]).toHaveAttribute("aria-label", spec.hero.headline);
        expect(h1s[0].textContent).toBe(spec.hero.headline);
        expect(h1s[0].querySelector(".oasis-accent")?.textContent).toBe(
          spec.hero.titleAccent,
        );
        expect(
          heroSection?.querySelectorAll(".hero-slides .slide"),
        ).toHaveLength(3);
        expect(heroSection?.querySelectorAll(".slide-bar")).toHaveLength(3);
        expect(heroSection?.querySelector(".pause-btn")).not.toBeNull();
        expect(container.querySelector("#quoteModal")).toBeNull();

        const heroCta = within(heroSection!).getByRole("link", {
          name: "Cotizar",
        });
        expect(heroCta).toHaveAttribute("href", "/cotizador");
        expect(heroCta).toHaveClass("btn-primary");

        // 2. Sección de propuesta y los 3 beneficios clave estilo Feature 16 (RF-17)
        const overviewSection = main.querySelector<HTMLElement>(
          '[data-solution-section="overview"]',
        );
        expect(overviewSection).not.toBeNull();
        expect(overviewSection).not.toHaveAttribute("data-navbar-dark-section");
        expect(overviewSection?.textContent).toContain(spec.summary);
        expect(
          overviewSection?.querySelector("svg.energy-flow-beam-svg"),
        ).not.toBeNull();

        const benefitItems = within(overviewSection!).getAllByRole("listitem");
        expect(benefitItems).toHaveLength(3);
        spec.highlights.forEach((highlight, index) => {
          expect(benefitItems[index].textContent).toContain(highlight);
          expect(benefitItems[index]).toHaveAttribute(
            "data-tint",
            spec.energyFlow[index].tint,
          );
        });

        // 3. Sección protagonista de la maqueta isométrica 2.5D 100 % limpia (RF-18)
        const stageSection = main.querySelector<HTMLElement>(
          '[data-solution-section="stage"]',
        );
        expect(stageSection).not.toBeNull();
        expect(stageSection).not.toHaveAttribute("data-navbar-dark-section");

        const stageHeading = within(stageSection!).getByRole("heading", {
          level: 2,
        });
        expect(stageHeading.textContent).toBe(spec.stageTitle);
        expect(stageSection?.querySelectorAll("p")).toHaveLength(0);
        expect(stageSection?.querySelectorAll("button")).toHaveLength(0);
        expect(stageSection?.querySelectorAll("a")).toHaveLength(0);

        const figure = stageSection?.querySelector<HTMLElement>(
          "figure.sw-solution-frame",
        );
        expect(figure).not.toBeNull();
        expect(figure).toHaveAttribute("role", "img");
        expect(figure).toHaveAttribute("aria-label", spec.stageAriaLabel);
        expect(figure).toHaveAttribute("data-solution-stage", spec.id);
        expect(figure?.textContent?.trim()).toBe("");
        expect(figure?.querySelectorAll("button")).toHaveLength(0);

        // 3b. Tu casa solar en 4 pasos (patrón Rebuild foto sin pill + filas limpias sin números ni íconos)
        const stepsSection = main.querySelector<HTMLElement>(
          '[data-solution-section="install-steps"]',
        );
        expect(stepsSection).not.toBeNull();
        expect(stepsSection).not.toHaveAttribute("data-navbar-dark-section");
        expect(within(stepsSection!).getAllByRole("tab")).toHaveLength(4);
        expect(
          stepsSection!.querySelector(".solution-steps-media-pill"),
        ).toBeNull();
        expect(stepsSection!.querySelector(".solution-step-icon")).toBeNull();
        expect(stepsSection!.querySelector(".solution-step-number")).toBeNull();
        const activeStepPhoto = stepsSection!.querySelector<HTMLImageElement>(
          'img.solution-steps-photo[data-active-photo="true"]',
        );
        expect(activeStepPhoto?.getAttribute("src")).toBe(
          spec.installSteps[0].imageSrc,
        );

        // 3c. Bento estilo Archun: 5 bloques solo con cifra + titular (sin párrafo) + imagen vertical derecha
        const includesSection = main.querySelector<HTMLElement>(
          '[data-solution-section="includes"]',
        );
        expect(includesSection).not.toBeNull();
        expect(includesSection).not.toHaveAttribute("data-navbar-dark-section");
        const equipmentList = includesSection!.querySelector(
          "ul.solution-includes-grid",
        );
        expect(equipmentList).not.toBeNull();
        const bentoCards = within(equipmentList as HTMLElement).getAllByRole(
          "listitem",
        );
        expect(bentoCards).toHaveLength(5);
        expect(equipmentList!.querySelectorAll("p")).toHaveLength(0);
        expect(
          includesSection!.querySelector('[data-include-kind="seismic"]'),
        ).not.toBeNull();
        expect(
          includesSection!.querySelector('[data-include-kind="app"]'),
        ).not.toBeNull();
        expect(includesSection?.textContent?.toLowerCase()).not.toContain("te4");
        const bentoSidePhoto = includesSection!.querySelector<HTMLImageElement>(
          "img.solution-includes-photo",
        );
        expect(bentoSidePhoto?.getAttribute("src")).toBe(spec.includes.imageSrc);

        // 3d. Sección amplia Sistema de Anclaje Antisísmico Grado 9+ con 3 fotos
        const seismicSection = main.querySelector<HTMLElement>(
          '[data-solution-section="seismic"][data-seismic-feature="grado-9-plus"]',
        );
        expect(seismicSection).not.toBeNull();
        expect(seismicSection).not.toHaveAttribute("data-navbar-dark-section");
        expect(seismicSection?.textContent?.toLowerCase()).toContain(
          "anclaje antisísmico",
        );
        expect(seismicSection?.textContent?.toLowerCase()).toContain("grado 9+");
        expect(seismicSection?.querySelectorAll("img").length).toBeGreaterThanOrEqual(
          3,
        );

        // 3e. Acordeón de 5 Preguntas Frecuentes (primera abierta por defecto)
        const faqSection = main.querySelector<HTMLElement>(
          '[data-solution-section="faq"]',
        );
        expect(faqSection).not.toBeNull();
        expect(faqSection).not.toHaveAttribute("data-navbar-dark-section");
        const faqButtons = within(faqSection!).getAllByRole("button");
        expect(faqButtons).toHaveLength(5);
        expect(faqButtons[0]).toHaveAttribute("aria-expanded", "true");
        expect(faqButtons[1]).toHaveAttribute("aria-expanded", "false");

        // 4. Pantalla completa blanca con React Bits CircularCarousel hacia afuera (10 fotos + etiqueta inferior izquierda, sin tarjetas debajo)
        const crossSection = main.querySelector<HTMLElement>(
          '[data-solution-section="cross-nav"]',
        );
        expect(crossSection).not.toBeNull();
        expect(crossSection).not.toHaveAttribute("data-navbar-dark-section");
        const carousel = crossSection!.querySelector(".circular-carousel");
        expect(carousel).not.toBeNull();
        expect(carousel).toHaveAttribute("data-shape", "cylinder");
        expect(
          crossSection!.querySelectorAll(".circular-carousel__card"),
        ).toHaveLength(10);
        expect(
          crossSection!.querySelectorAll(".circular-carousel__card-badge").length,
        ).toBeGreaterThan(0);
        expect(crossSection!.querySelector(".solution-cross-grid")).toBeNull();

        const crossLinks = Array.from(
          crossSection!.querySelectorAll<HTMLAnchorElement>(
            "a.solution-cross-sr-link",
          ),
        );
        expect(crossLinks).toHaveLength(2);
        expect(crossLinks.map((link) => link.getAttribute("href"))).toEqual(
          expectedOtherHrefs,
        );

        const otherSolutions = getOtherSolutions(spec.id);
        otherSolutions.forEach((other, index) => {
          expect(crossLinks[index].getAttribute("href")).toBe(other.href);
          expect(crossLinks[index].textContent).toContain(other.title);
        });

        // 5. Sin banner fotográfico de cierre duplicado en <main> (Spec 010: RF-24)
        expect(main.querySelector("section.cta-closing-banner")).toBeNull();
        expect(main.querySelector(".solution-closing-photo-cta")).toBeNull();
        expect(
          main.querySelector('img[src="/assets/seismic/seismic-twilight-cta.jpg"]'),
        ).toBeNull();

        // Revelaciones Openbrief propagadas en encabezados y secciones de <main> (RF-1, RF-2)
        const mainRevealHeadings = main.querySelectorAll("h2.sw-reveal-text");
        expect(mainRevealHeadings.length).toBeGreaterThanOrEqual(7);
        expect(main.querySelectorAll(".sw-scroll-reveal").length).toBeGreaterThanOrEqual(7);

        // 6. Pie de página panorámico unificado <Footer /> como único CTA final crepuscular (RF-22, RF-24)
        expect(footers[0]).toHaveClass("sw-footer");
        expect(footers[0]).toHaveAttribute("data-navbar-dark-section", "true");
        expect(
          container.querySelectorAll(
            'img[src="/assets/seismic/seismic-twilight-cta.jpg"]',
          ),
        ).toHaveLength(1);
        expect(
          within(footers[0]).getByRole("link", { name: /Cotizar mi casa/i }),
        ).toHaveAttribute("href", "/cotizador");

        // Auditoría de copy: 0 porcentajes comerciales no verificados, 0 Solar Wave en el DOM completo, y 0 términos prohibidos en <main>
        // (el botón de WhatsApp en <footer> es explícitamente solicitado en la columna Contacto; 98,4 % es eficiencia técnica oficial del inversor)
        const stripVerifiedHardwarePct = (value: string) =>
          value.replace(/98,4\s*%/g, "98,4");
        const fullText = container.textContent ?? "";
        const mainText = main.textContent ?? "";
        expect(stripVerifiedHardwarePct(fullText)).not.toContain("%");
        expect(fullText).not.toMatch(/solar\s*wave/i);
        expect(
          findForbiddenHomeTerms([stripVerifiedHardwarePct(mainText)]),
        ).toEqual([]);
      },
    );

    it("actualiza limpiamente Hero, beneficios, maqueta y tarjetas cruzadas al cambiar solutionKey (CL-3)", () => {
      mockPathname.mockReturnValue("/soluciones/on-grid");
      const { container, rerender } = render(
        <SolutionDetailPage solutionKey="on-grid" />,
      );

      expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
        SOLUTIONS_CATALOG["on-grid"].hero.headline,
      );
      expect(
        container.querySelector("figure.sw-solution-frame"),
      ).toHaveAttribute("data-solution-stage", "on-grid");

      mockPathname.mockReturnValue("/soluciones/hibrido");
      rerender(<SolutionDetailPage solutionKey="hibrido" />);

      expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
        SOLUTIONS_CATALOG.hibrido.hero.headline,
      );
      expect(
        container.querySelector("figure.sw-solution-frame"),
      ).toHaveAttribute("data-solution-stage", "hibrido");
      expect(container.textContent).toContain(
        SOLUTIONS_CATALOG.hibrido.highlights[0],
      );

      const crossHrefs = Array.from(
        container.querySelectorAll<HTMLAnchorElement>(
          "a.solution-cross-sr-link",
        ),
      ).map((link) => link.getAttribute("href"));
      expect(crossHrefs).toEqual([
        "/soluciones/on-grid",
        "/soluciones/off-grid",
      ]);
    });
  });

  describe("Interacción Rebuild en 4 pasos (cambio de foto, teclado, rotación 10 s) y acordeón FAQ", () => {
    it("cambia la fotografía y descripción al hacer clic o usar teclado en los 4 pasos, y alterna el acordeón FAQ", () => {
      mockPathname.mockReturnValue("/soluciones/hibrido");
      const { container } = render(<HibridoSolutionPage />);

      const stepsSection = container.querySelector<HTMLElement>(
        '[data-solution-section="install-steps"]',
      )!;
      const stepTabs = within(stepsSection).getAllByRole("tab");
      expect(stepTabs[0]).toHaveAttribute("aria-selected", "true");

      const getStepImgSrc = () =>
        stepsSection
          .querySelector<HTMLImageElement>(
            'img.solution-steps-photo[data-active-photo="true"]',
          )
          ?.getAttribute("src");

      expect(getStepImgSrc()).toBe(
        "/assets/solution-steps/step-1-cotizacion.jpg",
      );

      // Clic en Paso 2 (Visita técnica) cambia la foto y despliega la descripción
      fireEvent.click(stepTabs[1]);
      expect(stepTabs[1]).toHaveAttribute("aria-selected", "true");
      expect(getStepImgSrc()).toBe("/assets/solution-steps/step-2-visita.jpg");

      // Teclado ArrowDown -> Paso 3 (Instalación en 1–2 días)
      fireEvent.keyDown(stepTabs[1], { key: "ArrowDown" });
      expect(stepTabs[2]).toHaveAttribute("aria-selected", "true");
      expect(getStepImgSrc()).toBe(
        "/assets/solution-steps/step-3-instalacion.jpg",
      );

      // Acordeón FAQ: abre segunda pregunta (sismo grado 9+) y cierra la primera
      const faqSection = container.querySelector<HTMLElement>(
        '[data-solution-section="faq"]',
      )!;
      const faqButtons = within(faqSection).getAllByRole("button");
      expect(faqButtons[0]).toHaveAttribute("aria-expanded", "true");
      expect(faqButtons[1]).toHaveAttribute("aria-expanded", "false");

      fireEvent.click(faqButtons[1]);
      expect(faqButtons[0]).toHaveAttribute("aria-expanded", "false");
      expect(faqButtons[1]).toHaveAttribute("aria-expanded", "true");

      const secondPanelId = faqButtons[1].getAttribute("aria-controls")!;
      const secondPanel = document.getElementById(secondPanelId)!;
      expect(secondPanel).toHaveAttribute("aria-hidden", "false");
      expect(secondPanel.textContent?.toLowerCase()).toContain("grado 9+");
    });
  });

  describe("Auditoría de estilos en solution-detail-page.css, solution-energy-flow-cards.css y CircularCarousel.css (RF-19, RNF-1..RNF-5, CL-4)", () => {
    it("cumple paleta Platino & Aqua Volt (0 colores retirados), 0 background-clip: text, 0 uppercase, foco visible #2a7d81, tarjetas #f8fafc con borde 1px #b6c2cc y responsive móvil", () => {
      const cssFiles = [
        "src/components/solution-detail-page.css",
        "src/components/solution-energy-flow-cards.css",
        "src/components/solution-brand-story.css",
        "src/components/CircularCarousel.css",
      ];

      const detailCss = fs.readFileSync(
        path.resolve(process.cwd(), cssFiles[0]),
        "utf-8",
      );

      for (const relativeCssPath of cssFiles) {
        const css = fs.readFileSync(
          path.resolve(process.cwd(), relativeCssPath),
          "utf-8",
        );

        // 0 colores retirados (RNF-1)
        expect(findRetiredPaletteMatches(css), relativeCssPath).toEqual([]);

        // 0 background-clip: text ni text-transform: uppercase (RNF-2)
        expect(css, relativeCssPath).not.toMatch(/background-clip:\s*text/i);
        expect(css, relativeCssPath).not.toMatch(/text-transform:\s*uppercase/i);

        // 0 bordes laterales gruesos (> 1px)
        expect(css, relativeCssPath).not.toMatch(
          /border-(?:left|right):\s*[2-9]\d*px/i,
        );

        // prefers-reduced-motion acotado (nunca regla universal *) (RNF-5)
        expect(css, relativeCssPath).not.toMatch(
          /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*?\*\s*[,{]/,
        );
      }

      // Sección full-screen blanca para CircularCarousel + foco visible #2a7d81
      expect(detailCss).toMatch(/\.solution-cross-section\b[^}]*min-height:\s*100svh/is);
      expect(detailCss).toMatch(/\.solution-cross-section\b[^}]*#ffffff/is);
      expect(detailCss).toMatch(
        /\.solution-cross-sr-link:focus-visible\b[^}]*#2a7d81/is,
      );

      // Sin estilos muertos de cierre duplicado ni reglas duplicadas de .sw-scroll-reveal (Spec 010: RF-2, RF-24)
      expect(detailCss).not.toContain(".solution-closing-");
      expect(detailCss).not.toContain(".sw-scroll-reveal");

      // Protección contra desborde horizontal y adaptación móvil (RNF-4, CL-4)
      expect(detailCss).toMatch(/overflow-x:\s*clip/i);
      expect(detailCss).toMatch(/@media\s*\(max-width:\s*(?:768|900)px\)/);
    });
  });

  describe("Cascada interna descendente sin wrappers ScrollReveal anidados (Spec 011: RF-2, RF-3, RF-4, RF-5)", () => {
    const readDelayMs = (element: Element | null): number => {
      if (!element) {
        return -1;
      }
      const raw = (element as HTMLElement).style.getPropertyValue(
        "--sw-reveal-delay",
      );
      if (!raw) {
        return 0;
      }
      const parsed = Number.parseInt(raw, 10);
      return Number.isNaN(parsed) ? 0 : parsed;
    };

    const readHeadingDelayMs = (section: HTMLElement): number => {
      const firstWord = section.querySelector(
        'h2.sw-reveal-text .sw-reveal-word[data-reveal-word-index="0"]',
      );
      return readDelayMs(firstWord);
    };

    it.each(ROUTE_CASES)(
      "no envuelve ninguna <section> con ScrollReveal padre ni anida ScrollReveal dentro de ScrollReveal en $key (RF-5)",
      ({ key, Component }) => {
        mockPathname.mockReturnValue(SOLUTIONS_CATALOG[key].href);
        const { container } = render(<Component />);
        const main = container.querySelector("main")!;

        const sectionKeys = [
          "overview",
          "stage",
          "install-steps",
          "includes",
          "seismic",
          "faq",
          "cross-nav",
        ] as const;

        for (const sectionKey of sectionKeys) {
          const section = main.querySelector<HTMLElement>(
            `section[data-solution-section="${sectionKey}"]`,
          );
          expect(section, `section=${sectionKey}`).not.toBeNull();
          expect(
            section!.closest(".sw-scroll-reveal"),
            `section=${sectionKey} no debe estar envuelta por .sw-scroll-reveal`,
          ).toBeNull();
        }

        // Ningún .sw-scroll-reveal dentro de <main> debe contener otro .sw-scroll-reveal descendiente
        const nestedReveals = main.querySelectorAll(
          ".sw-scroll-reveal .sw-scroll-reveal",
        );
        expect(nestedReveals).toHaveLength(0);
      },
    );

    it("orquesta orden estrictamente descendente y variantes text/card con valores exactos Spec 015 (0 / 300 / 480 / stagger 140ms) en las 7 secciones de detalle (RF-5, RF-6)", () => {
      mockPathname.mockReturnValue("/soluciones/on-grid");
      const { container } = render(<OnGridSolutionPage />);
      const main = container.querySelector("main")!;

      // Verificar valores exactos de tokens centrales Spec 015
      expect(SECTION_CASCADE_DELAYS_MS.headingSolo).toBe(0);
      expect(SECTION_CASCADE_DELAYS_MS.subtitle).toBe(300);
      expect(SECTION_CASCADE_DELAYS_MS.cards).toBe(480);
      expect(SECTION_CASCADE_DELAYS_MS.standaloneBlock).toBe(0);
      expect(REVEAL_BLOCK_STAGGER_MS).toBe(140);

      // 1. overview: H2 (0) -> summary text (300) -> energy-flow cards (480)
      const overview = main.querySelector<HTMLElement>(
        'section[data-solution-section="overview"]',
      )!;
      const overviewH2Delay = readHeadingDelayMs(overview);
      const overviewSummary = overview.querySelector(
        "p.solution-overview-summary.sw-scroll-reveal",
      );
      const overviewCards = overview
        .querySelector(".energy-flow-shell")
        ?.closest(".sw-scroll-reveal");
      expect(overviewH2Delay).toBe(SECTION_CASCADE_DELAYS_MS.headingSolo);
      expect(overviewSummary).toHaveAttribute("data-reveal-variant", "text");
      expect(readDelayMs(overviewSummary)).toBe(
        SECTION_CASCADE_DELAYS_MS.subtitle,
      );
      expect(overviewCards).toHaveAttribute("data-reveal-variant", "card");
      expect(readDelayMs(overviewCards ?? null)).toBe(
        SECTION_CASCADE_DELAYS_MS.cards,
      );
      expect(overviewH2Delay).toBeLessThan(readDelayMs(overviewSummary));
      expect(readDelayMs(overviewSummary)).toBeLessThan(
        readDelayMs(overviewCards ?? null),
      );

      // 2. stage: H2 (0) -> maqueta card (480)
      const stage = main.querySelector<HTMLElement>(
        'section[data-solution-section="stage"]',
      )!;
      const stageH2Delay = readHeadingDelayMs(stage);
      const stageCanvasReveal = stage.querySelector(
        ".flow-canvas-grid.sw-scroll-reveal",
      );
      expect(stageH2Delay).toBe(SECTION_CASCADE_DELAYS_MS.headingSolo);
      expect(stageCanvasReveal).toHaveAttribute("data-reveal-variant", "card");
      expect(readDelayMs(stageCanvasReveal)).toBe(
        SECTION_CASCADE_DELAYS_MS.cards,
      );
      expect(stageH2Delay).toBeLessThan(readDelayMs(stageCanvasReveal));

      // 3. install-steps: H2 (0) -> intro text (300) -> split card (480)
      const steps = main.querySelector<HTMLElement>(
        'section[data-solution-section="install-steps"]',
      )!;
      const stepsH2Delay = readHeadingDelayMs(steps);
      const stepsIntro = steps.querySelector(
        "p.solution-section-intro.sw-scroll-reveal",
      );
      const stepsSplitReveal = steps
        .querySelector(".solution-steps-split")
        ?.closest(".sw-scroll-reveal");
      expect(stepsH2Delay).toBe(SECTION_CASCADE_DELAYS_MS.headingSolo);
      expect(stepsIntro).toHaveAttribute("data-reveal-variant", "text");
      expect(readDelayMs(stepsIntro)).toBe(SECTION_CASCADE_DELAYS_MS.subtitle);
      expect(stepsSplitReveal).toHaveAttribute("data-reveal-variant", "card");
      expect(readDelayMs(stepsSplitReveal ?? null)).toBe(
        SECTION_CASCADE_DELAYS_MS.cards,
      );

      // 4. includes: H2 (0) -> intro text (300) -> bento grid card (480) -> side photo card (620)
      const includes = main.querySelector<HTMLElement>(
        'section[data-solution-section="includes"]',
      )!;
      const includesH2Delay = readHeadingDelayMs(includes);
      const includesIntro = includes.querySelector(
        "p.solution-includes-intro.sw-scroll-reveal",
      );
      const includesGridReveal = includes
        .querySelector("ul.solution-includes-grid")
        ?.closest(".sw-scroll-reveal");
      const includesMediaReveal = includes.querySelector(
        ".solution-includes-media.sw-scroll-reveal",
      );
      expect(includesH2Delay).toBe(SECTION_CASCADE_DELAYS_MS.headingSolo);
      expect(includesIntro).toHaveAttribute("data-reveal-variant", "text");
      expect(readDelayMs(includesIntro)).toBe(
        SECTION_CASCADE_DELAYS_MS.subtitle,
      );
      expect(includesGridReveal).toHaveAttribute("data-reveal-variant", "card");
      expect(readDelayMs(includesGridReveal ?? null)).toBe(
        SECTION_CASCADE_DELAYS_MS.cards,
      );
      expect(includesMediaReveal).toHaveAttribute(
        "data-reveal-variant",
        "card",
      );
      expect(readDelayMs(includesMediaReveal)).toBe(
        SECTION_CASCADE_DELAYS_MS.cards + REVEAL_BLOCK_STAGGER_MS,
      );

      // 5. seismic: H2 (0) -> summary text (300) -> hero media (480) -> dark card (620)
      //    + details grid standalone (0, 140)
      const seismic = main.querySelector<HTMLElement>(
        'section[data-solution-section="seismic"]',
      )!;
      const seismicEyebrow = seismic
        .querySelector(".solution-seismic-eyebrow")
        ?.closest(".sw-scroll-reveal");
      const seismicH2Delay = readHeadingDelayMs(seismic);
      const seismicIntro = seismic.querySelector(
        "p.solution-section-intro.sw-scroll-reveal",
      );
      const seismicHeroMedia = seismic.querySelector(
        ".solution-seismic-hero-media.sw-scroll-reveal",
      );
      const seismicDarkCard = seismic.querySelector(
        ".solution-seismic-dark-card.sw-scroll-reveal",
      );
      const seismicDetails = seismic.querySelectorAll(
        ".solution-seismic-detail-card.sw-scroll-reveal",
      );
      expect(seismicEyebrow).toBeUndefined();
      expect(seismicH2Delay).toBe(SECTION_CASCADE_DELAYS_MS.headingSolo);
      expect(seismicIntro).toHaveAttribute("data-reveal-variant", "text");
      expect(readDelayMs(seismicIntro)).toBe(
        SECTION_CASCADE_DELAYS_MS.subtitle,
      );
      expect(seismicHeroMedia).toHaveAttribute("data-reveal-variant", "card");
      expect(readDelayMs(seismicHeroMedia)).toBe(
        SECTION_CASCADE_DELAYS_MS.cards,
      );
      expect(seismicDarkCard).toHaveAttribute("data-reveal-variant", "card");
      expect(readDelayMs(seismicDarkCard)).toBe(
        SECTION_CASCADE_DELAYS_MS.cards + REVEAL_BLOCK_STAGGER_MS,
      );
      expect(seismicDetails).toHaveLength(2);
      expect(seismicDetails[0]).toHaveAttribute("data-reveal-variant", "card");
      expect(seismicDetails[1]).toHaveAttribute("data-reveal-variant", "card");
      expect(readDelayMs(seismicDetails[0])).toBe(
        SECTION_CASCADE_DELAYS_MS.standaloneBlock,
      );
      expect(readDelayMs(seismicDetails[1])).toBe(
        SECTION_CASCADE_DELAYS_MS.standaloneBlock + REVEAL_BLOCK_STAGGER_MS,
      );

      // 6. faq: H2 (0) -> intro text (300) -> faq list card (480)
      const faq = main.querySelector<HTMLElement>(
        'section[data-solution-section="faq"]',
      )!;
      const faqH2Delay = readHeadingDelayMs(faq);
      const faqIntro = faq.querySelector(
        "p.solution-faq-intro.sw-scroll-reveal",
      );
      const faqListReveal = faq.querySelector(
        ".solution-faq-list.sw-scroll-reveal",
      );
      expect(faqH2Delay).toBe(SECTION_CASCADE_DELAYS_MS.headingSolo);
      expect(faqIntro).toHaveAttribute("data-reveal-variant", "text");
      expect(readDelayMs(faqIntro)).toBe(SECTION_CASCADE_DELAYS_MS.subtitle);
      expect(faqListReveal).toHaveAttribute("data-reveal-variant", "card");
      expect(readDelayMs(faqListReveal)).toBe(SECTION_CASCADE_DELAYS_MS.cards);

      // 7. cross-nav: H2 (0) -> intro text (300) -> carousel stage card (480)
      const crossNav = main.querySelector<HTMLElement>(
        'section[data-solution-section="cross-nav"]',
      )!;
      const crossH2Delay = readHeadingDelayMs(crossNav);
      const crossIntro = crossNav.querySelector(
        "p.solution-section-intro.sw-scroll-reveal",
      );
      const crossStageReveal = crossNav.querySelector(
        ".solution-carousel-stage.sw-scroll-reveal",
      );
      expect(crossH2Delay).toBe(SECTION_CASCADE_DELAYS_MS.headingSolo);
      expect(crossIntro).toHaveAttribute("data-reveal-variant", "text");
      expect(readDelayMs(crossIntro)).toBe(SECTION_CASCADE_DELAYS_MS.subtitle);
      expect(crossStageReveal).toHaveAttribute("data-reveal-variant", "card");
      expect(readDelayMs(crossStageReveal)).toBe(
        SECTION_CASCADE_DELAYS_MS.cards,
      );
    });
  });

  describe("Sección editorial reutilizable SolutionBrandStory (Oasis de luz en /soluciones/hibrido)", () => {
    it("renderiza Oasis de luz con 4 tarjetas orgánicas entre stage e includes solo en Híbrido, sin botones ni ScrollReveal anidados", () => {
      mockPathname.mockReturnValue("/soluciones/hibrido");
      const { container } = render(<HibridoSolutionPage />);
      const main = container.querySelector("main")!;

      const brandStory = main.querySelector<HTMLElement>(
        'section[data-solution-section="brand-story"]',
      );
      expect(brandStory).not.toBeNull();
      expect(brandStory!.closest(".sw-scroll-reveal")).toBeNull();

      // Orden exacto: stage -> brand-story -> includes -> seismic -> install-steps
      const orderedSections = Array.from(
        main.querySelectorAll<HTMLElement>("section[data-solution-section]"),
      ).map((section) => section.getAttribute("data-solution-section"));
      const stageIdx = orderedSections.indexOf("stage");
      const brandIdx = orderedSections.indexOf("brand-story");
      const includesIdx = orderedSections.indexOf("includes");
      const seismicIdx = orderedSections.indexOf("seismic");
      const stepsIdx = orderedSections.indexOf("install-steps");
      expect(brandIdx).toBe(stageIdx + 1);
      expect(includesIdx).toBe(brandIdx + 1);
      expect(seismicIdx).toBe(includesIdx + 1);
      expect(stepsIdx).toBe(seismicIdx + 1);

      expect(brandStory!.id).toBe("oasis-de-luz");
      expect(brandStory!.textContent).toContain("Un oasis");
      expect(brandStory!.textContent).toContain("de luz");
      expect(brandStory!.textContent).toContain("El sistema híbrido Panelios");
      const stageSection = main.querySelector<HTMLElement>(
        'section[data-solution-section="stage"]',
      );
      expect(stageSection).toHaveAttribute("data-stage-brand-transition");
      const maskedHeadline = brandStory!.querySelector(
        "h2[data-masked-headline]",
      );
      expect(maskedHeadline).not.toBeNull();
      expect(maskedHeadline!.closest(".sw-scroll-reveal")).toBeNull();
      expect(
        brandStory!.querySelector(".solution-brand-story-align-spacer")
          ?.textContent,
      ).toBe("Un oa");
      expect(
        brandStory!.querySelectorAll(".solution-brand-story-card"),
      ).toHaveLength(4);
      expect(
        brandStory!.querySelectorAll("img.solution-brand-story-photo"),
      ).toHaveLength(4);
      expect(brandStory!.querySelectorAll("button, a")).toHaveLength(0);
    });

    it("en las 3 rutas de soluciones renderiza Qué incluye tu instalación (includes) -> Anclaje antisísmico (seismic) -> Tu casa solar en 4 pasos (install-steps)", () => {
      const cases = [
        { route: "/soluciones/on-grid", Component: OnGridSolutionPage },
        { route: "/soluciones/off-grid", Component: OffGridSolutionPage },
        { route: "/soluciones/hibrido", Component: HibridoSolutionPage },
      ] as const;

      for (const { route, Component } of cases) {
        mockPathname.mockReturnValue(route);
        const { container, unmount } = render(<Component />);
        const orderedSections = Array.from(
          container.querySelectorAll<HTMLElement>(
            "main section[data-solution-section]",
          ),
        ).map((section) => section.getAttribute("data-solution-section"));
        const includesIdx = orderedSections.indexOf("includes");
        const seismicIdx = orderedSections.indexOf("seismic");
        const stepsIdx = orderedSections.indexOf("install-steps");
        expect(includesIdx).toBeGreaterThan(-1);
        expect(seismicIdx).toBe(includesIdx + 1);
        expect(stepsIdx).toBe(seismicIdx + 1);
        unmount();
      }
    });

    it("activa la transición Apple-style knockout zoom-out en desktop (>= 900px) acoplando stage y brand-story en Híbrido", () => {
      const originalMatchMedia = window.matchMedia;
      window.matchMedia = vi.fn().mockImplementation((query: string) => ({
        matches: query.includes("min-width: 900px"),
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })) as unknown as typeof window.matchMedia;

      try {
        mockPathname.mockReturnValue("/soluciones/hibrido");
        const { container } = render(<HibridoSolutionPage />);
        const stage = container.querySelector<HTMLElement>(
          'section[data-solution-section="stage"]',
        );
        const brandStory = container.querySelector<HTMLElement>(
          'section[data-solution-section="brand-story"]',
        );

        expect(stage).toHaveAttribute(
          "data-stage-brand-transition",
          "apple-zoom-out",
        );
        expect(
          stage!.querySelector('canvas[data-zoom-portal-canvas="true"]'),
        ).not.toBeNull();
        expect(brandStory).toHaveClass("is-zoom-coupled");
        expect(
          brandStory!.querySelector('h2[data-masked-headline="apple-zoom-out"]'),
        ).not.toBeNull();
      } finally {
        window.matchMedia = originalMatchMedia;
      }
    });

    it("no renderiza brand-story en On-Grid ni Off-Grid mientras no tengan brandStory configurado", () => {
      mockPathname.mockReturnValue("/soluciones/on-grid");
      const onGrid = render(<OnGridSolutionPage />);
      expect(
        onGrid.container.querySelector(
          'section[data-solution-section="brand-story"]',
        ),
      ).toBeNull();
      onGrid.unmount();

      mockPathname.mockReturnValue("/soluciones/off-grid");
      const offGrid = render(<OffGridSolutionPage />);
      expect(
        offGrid.container.querySelector(
          'section[data-solution-section="brand-story"]',
        ),
      ).toBeNull();
    });
  });
});
