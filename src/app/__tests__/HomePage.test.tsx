import fs from "node:fs";
import path from "node:path";
import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import HomePage from "@/app/page";
import {
  FOOTER_CONTACT,
  FOOTER_CTA,
  FOOTER_NAV_LINKS,
  FOOTER_SOLUTION_LINKS,
  getFooterCopyrightParts,
} from "@/lib/footer-data";
import { HERO_COPY, HERO_SLIDES } from "@/lib/hero-data";
import {
  HOME_BENEFITS,
  HOME_COVERAGE,
  HOME_METRICS,
  HOME_PILLARS,
  HOME_POSTVENTA,
  HOME_PURPOSE,
  HOME_SEISMIC_RESILIENCE,
  HOME_SOLUTIONS,
  collectHomeCopyStrings,
  findForbiddenHomeTerms,
} from "@/lib/home-data";
import {
  SOLUTIONS_ACCORDION_CONFIG,
  computeAccordionSlots,
  getAccordionSlotCssVars,
} from "@/lib/gpu-accordion-logic";
import { NAVBAR_MORPH_SCROLL_PX } from "@/lib/navbar-logic";
import { findRetiredPaletteMatches } from "@/lib/palette-audit";

const mockUsePathname = vi.fn<() => string | null>();

vi.mock("next/navigation", () => ({
  usePathname: () => mockUsePathname(),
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

const DISCARDED_SEISMIC_FOURTH_SENTENCE =
  "El sol carga al atardecer; tus baterías mantienen el suministro cuando la red falla.";
const VERIFIED_HOME_NUMBERS = new Set(["3", "5", "100", "37", "24", "7"]);

function mockReducedMotion(matches: boolean) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query === "(prefers-reduced-motion: reduce)" ? matches : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

describe("HomePage (Inicio)", () => {
  beforeEach(() => {
    mockUsePathname.mockReturnValue("/");
    mockReducedMotion(false);
    Object.defineProperty(window, "scrollY", {
      writable: true,
      configurable: true,
      value: 0,
    });
    vi.mocked(window.scrollTo).mockClear();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe("orden exacto de las 9 secciones, alternancia cromática e integración con Navbar y Footer (Spec 010: RF-1 a RF-24, RNF-1 a RNF-5)", () => {
    it("renderiza la barra fija y las 9 secciones en el orden acordado con #postventa entre #beneficios y Footer y sin #ahorro ni #cierre", () => {
      const { container } = render(<HomePage />);

      // Único landmark banner real (HTML-AAM: <header> fuera de main/section/article/aside/nav) y 0 <header> en el Hero (RF-13)
      const topLevelBanners = Array.from(
        container.querySelectorAll<HTMLElement>("header, [role='banner']"),
      ).filter(
        (el) =>
          el.getAttribute("role") === "banner" ||
          !el.closest("main, section, article, aside, nav"),
      );
      expect(topLevelBanners).toHaveLength(1);
      const banner = topLevelBanners[0];
      expect(banner).toHaveClass("sw-navbar");
      expect(
        container.querySelector('[data-home-section="hero"] header'),
      ).toBeNull();

      const orderedBlocks = Array.from(
        container.querySelectorAll<HTMLElement>(
          "[data-home-section], footer.sw-footer",
        ),
      );

      expect(orderedBlocks).toHaveLength(9);
      expect(
        orderedBlocks.map((el) =>
          el.tagName === "FOOTER" ? "footer" : el.getAttribute("data-home-section"),
        ),
      ).toEqual([
        "hero",
        "pillars",
        "purpose",
        "coverage",
        "solutions",
        "resilience",
        "benefits",
        "postventa",
        "footer",
      ]);

      expect(orderedBlocks[0]).toHaveAttribute("data-navbar-hero", "true");
      expect(orderedBlocks[1]).toHaveAttribute("id", "pilares");
      expect(orderedBlocks[1]).toHaveAttribute("data-home-section", "pillars");
      expect(orderedBlocks[1]).not.toHaveAttribute("data-navbar-dark-section");
      expect(orderedBlocks[2]).toHaveAttribute("id", "proposito");
      expect(orderedBlocks[2]).not.toHaveAttribute("data-navbar-dark-section");
      expect(orderedBlocks[3]).toHaveAttribute("id", "cobertura");
      expect(orderedBlocks[3]).toHaveAttribute("data-navbar-dark-section", "true");
      expect(orderedBlocks[4]).toHaveAttribute("id", "soluciones");
      expect(orderedBlocks[4]).not.toHaveAttribute("data-navbar-dark-section");
      expect(orderedBlocks[5]).toHaveAttribute("id", "resiliencia");
      expect(orderedBlocks[5]).toHaveAttribute("data-home-section", "resilience");
      expect(orderedBlocks[5]).not.toHaveAttribute("data-navbar-dark-section");
      expect(orderedBlocks[6]).toHaveAttribute("id", "beneficios");
      expect(orderedBlocks[6]).toHaveClass("home-section--tinted");
      expect(orderedBlocks[6]).not.toHaveAttribute("data-navbar-dark-section");
      expect(orderedBlocks[7]).toHaveAttribute("id", "postventa");
      expect(orderedBlocks[7]).toHaveAttribute("data-home-section", "postventa");
      expect(orderedBlocks[7]).not.toHaveAttribute("data-navbar-dark-section");
      expect(orderedBlocks[8].tagName).toBe("FOOTER");
      expect(orderedBlocks[8]).toHaveClass("sw-footer");
      expect(orderedBlocks[8]).toHaveAttribute("data-navbar-dark-section", "true");
      expect(orderedBlocks[8].closest("main")).toBeNull();

      expect(container.querySelector("#ahorro")).toBeNull();
      expect(container.querySelector("#cierre")).toBeNull();

      // Alternancia cromática: exactamente 8 secciones dentro de <main> y ninguna banda oscura adyacente en las 9 secciones (RF-22, RF-25)
      const mainSections = Array.from(
        container.querySelectorAll<HTMLElement>("main [data-home-section]"),
      );
      expect(mainSections).toHaveLength(8);
      for (let i = 0; i < orderedBlocks.length - 1; i += 1) {
        const currentIsDark =
          orderedBlocks[i].getAttribute("data-navbar-dark-section") === "true" ||
          orderedBlocks[i].getAttribute("data-navbar-hero") === "true";
        const nextIsDark =
          orderedBlocks[i + 1].getAttribute("data-navbar-dark-section") === "true" ||
          orderedBlocks[i + 1].getAttribute("data-navbar-hero") === "true";
        expect(currentIsDark && nextIsDark).toBe(false);
      }
    });

    it("conmuta la barra fija en el ciclo completo hero-overlay -> dark-surface (scrollY >= 40 en Hero) -> light-surface (#pilares, #proposito) -> dark-surface (#cobertura) -> light-surface (#soluciones, #resiliencia, #beneficios, #postventa) -> dark-surface (Footer) -> hero-overlay al volver arriba (Spec 010: RF-25, CL-7)", () => {
      const { container } = render(<HomePage />);
      const banner = container.querySelector<HTMLElement>("header.sw-navbar");
      expect(banner).not.toBeNull();
      const hero = container.querySelector<HTMLElement>('[data-home-section="hero"]');
      const pillars = container.querySelector<HTMLElement>("#pilares");
      const purpose = container.querySelector<HTMLElement>("#proposito");
      const coverage = container.querySelector<HTMLElement>("#cobertura");
      const solutions = container.querySelector<HTMLElement>("#soluciones");
      const resilience = container.querySelector<HTMLElement>("#resiliencia");
      const benefits = container.querySelector<HTMLElement>("#beneficios");
      const postventa = container.querySelector<HTMLElement>("#postventa");
      const footer = container.querySelector<HTMLElement>("footer.sw-footer");

      expect(hero).not.toBeNull();
      expect(pillars).not.toBeNull();
      expect(purpose).not.toBeNull();
      expect(coverage).not.toBeNull();
      expect(solutions).not.toBeNull();
      expect(resilience).not.toBeNull();
      expect(benefits).not.toBeNull();
      expect(postventa).not.toBeNull();
      expect(footer).not.toBeNull();

      const makeRect = (top: number, height: number): DOMRect =>
        ({
          top,
          bottom: top + height,
          height,
          width: 1280,
          left: 0,
          right: 1280,
          x: 0,
          y: top,
          toJSON: () => ({}),
        }) as DOMRect;

      const sectionHeights: ReadonlyArray<readonly [HTMLElement, number]> = [
        [hero!, 800],
        [pillars!, 720],
        [purpose!, 520],
        [coverage!, 900],
        [solutions!, 660],
        [resilience!, 820],
        [benefits!, 660],
        [postventa!, 620],
        [footer!, 680],
      ];

      const scrollToY = (scrollY: number) => {
        Object.defineProperty(window, "scrollY", {
          writable: true,
          configurable: true,
          value: scrollY,
        });
        let offset = 0;
        for (const [el, height] of sectionHeights) {
          const top = offset - scrollY;
          el.getBoundingClientRect = () => makeRect(top, height);
          offset += height;
        }
        fireEvent.scroll(window);
      };

      // 0. En scrollY = 0 sobre el Hero -> hero-overlay
      scrollToY(0);
      expect(banner).toHaveAttribute("data-surface", "hero-overlay");

      // 0b. Al alcanzar scrollY = NAVBAR_MORPH_SCROLL_PX (40) aún dentro del Hero -> dark-surface
      scrollToY(NAVBAR_MORPH_SCROLL_PX);
      expect(banner).toHaveAttribute("data-surface", "dark-surface");

      // 1. Sobre #pilares (800..1520) -> light-surface
      scrollToY(840);
      expect(banner).toHaveAttribute("data-surface", "light-surface");

      // 2. Sobre #proposito (1520..2040) -> light-surface
      scrollToY(1560);
      expect(banner).toHaveAttribute("data-surface", "light-surface");

      // 3. Solapando la sección oscura #cobertura (2040..2940) -> dark-surface
      scrollToY(2150);
      expect(banner).toHaveAttribute("data-surface", "dark-surface");

      // 4. Sobre #soluciones (2940..3600) -> light-surface
      scrollToY(3100);
      expect(banner).toHaveAttribute("data-surface", "light-surface");

      // 5. Sobre #resiliencia (3600..4420) -> light-surface
      scrollToY(3660);
      expect(banner).toHaveAttribute("data-surface", "light-surface");

      // 6. Sobre #beneficios (4420..5080) -> light-surface
      scrollToY(4500);
      expect(banner).toHaveAttribute("data-surface", "light-surface");

      // 7. Sobre #postventa (5080..5700) -> light-surface
      scrollToY(5120);
      expect(banner).toHaveAttribute("data-surface", "light-surface");

      // 8. Solapando el Footer panorámico oscuro (5700..6380) -> dark-surface
      scrollToY(5760);
      expect(banner).toHaveAttribute("data-surface", "dark-surface");

      // 9. Al volver arriba (scrollY = 0) -> regresa a hero-overlay
      scrollToY(0);
      expect(banner).toHaveAttribute("data-surface", "hero-overlay");
    });
  });

  describe("Sección 1: portada Hero 1:1 de Panelios integrada en Inicio (Spec 006: RF-1 a RF-7, RF-13, RF-18, CL-1)", () => {
    it("renderiza HeroSection con las 6 WebP, .hero-scrim, h1 literal con acento dorado en oasis, subtítulo literal, CTA Cotizar directo a /cotizador sin modal ni panel lateral anterior", () => {
      const { container } = render(<HomePage />);
      const hero = container.querySelector<HTMLElement>('[data-home-section="hero"]');
      expect(hero).not.toBeNull();
      expect(hero!.tagName).toBe("SECTION");
      expect(hero).toHaveClass("hero", "panelios-hero");
      expect(hero).toHaveAttribute("data-navbar-hero", "true");

      const slidesWrap = hero!.querySelector<HTMLElement>(".hero-slides");
      expect(slidesWrap).not.toBeNull();
      expect(slidesWrap).toHaveAttribute("aria-hidden", "true");

      const slideImgs = Array.from(
        slidesWrap!.querySelectorAll<HTMLImageElement>(".slide img"),
      );
      expect(slideImgs).toHaveLength(6);
      slideImgs.forEach((img, index) => {
        expect(img).toHaveAttribute("src", HERO_SLIDES[index].src);
        expect(img).toHaveAttribute("alt", HERO_SLIDES[index].alt);
      });

      const scrim = hero!.querySelector<HTMLElement>(".hero-scrim");
      expect(scrim).not.toBeNull();
      expect(scrim).toHaveAttribute("aria-hidden", "true");

      const h1 = within(hero!).getByRole("heading", { level: 1 });
      expect(h1).toHaveTextContent(HERO_COPY.headline);
      const oasisAccent = h1.querySelector<HTMLElement>(".oasis-accent");
      expect(oasisAccent).not.toBeNull();
      expect(oasisAccent).toHaveTextContent("oasis");

      expect(within(hero!).getByText(HERO_COPY.subtitle)).toBeInTheDocument();

      const primaryCta = within(hero!).getByRole("link", {
        name: HERO_COPY.cta.label,
      });
      expect(primaryCta).toHaveAttribute("href", "/cotizador");
      expect(primaryCta).toHaveClass("btn-primary");
      expect(within(hero!).getAllByRole("link")).toHaveLength(1);

      // Controles de galería: 6 barras + botón pausa/reanudación
      const slideBars = hero!.querySelectorAll<HTMLButtonElement>(".slide-bar");
      expect(slideBars).toHaveLength(6);
      const pauseBtn = hero!.querySelector<HTMLButtonElement>(".pause-btn");
      expect(pauseBtn).not.toBeNull();
      expect(pauseBtn).toHaveTextContent("❚❚");
      expect(pauseBtn).toHaveAttribute("aria-label", "Pausar galería");
      expect(pauseBtn).toHaveAttribute("aria-pressed", "false");

      // Sin modal #quoteModal ni restos del Hero asimétrico anterior
      expect(container.querySelector("#quoteModal")).toBeNull();
      expect(hero!.querySelector("aside.home-hero-panel")).toBeNull();
      expect(within(hero!).queryByRole("link", { name: /Explorar/i })).toBeNull();
      expect(hero!.textContent ?? "").not.toContain("Soluciones residenciales");
      expect(hero!.textContent ?? "").not.toMatch(/[★☆]/);
    });

    it("mantiene legibilidad, CTA Cotizar y controles intactos si una fotografía del Hero falla al cargar (CL-1)", () => {
      const { container } = render(<HomePage />);
      const hero = container.querySelector<HTMLElement>('[data-home-section="hero"]');
      expect(hero).not.toBeNull();

      const firstImg = hero!.querySelector<HTMLImageElement>(".slide img");
      expect(firstImg).not.toBeNull();
      fireEvent.error(firstImg!);

      expect(
        hero!.querySelectorAll<HTMLImageElement>(".slide img"),
      ).toHaveLength(5);
      expect(
        within(hero!).getByRole("heading", { level: 1 }),
      ).toHaveTextContent(HERO_COPY.headline);
      expect(within(hero!).getByText(HERO_COPY.subtitle)).toBeInTheDocument();
      expect(
        within(hero!).getByRole("link", { name: HERO_COPY.cta.label }),
      ).toHaveAttribute("href", "/cotizador");
    });
  });

  describe("Secciones 2 a 9: pilares, propósito, cobertura 37 comunas, soluciones, resiliencia sísmica, beneficios, servicio de postventa y pie de página (Spec 010: RF-11 a RF-24, RNF-1 a RNF-5)", () => {
    it("muestra #pilares inmediatamente tras el Hero con titular Transforma la energía de tu hogar, 4 imágenes /assets/plates/pillar-*.jpg y las 4 descripciones exactas sin kicker (RF-1, RF-2, RF-4 a RF-9)", () => {
      const { container } = render(<HomePage />);
      const hero = container.querySelector<HTMLElement>('[data-home-section="hero"]');
      const pillars = container.querySelector<HTMLElement>("#pilares");
      const purpose = container.querySelector<HTMLElement>("#proposito");

      expect(hero).not.toBeNull();
      expect(pillars).not.toBeNull();
      expect(purpose).not.toBeNull();

      expect(pillars).toHaveAttribute("data-home-section", "pillars");
      expect(pillars).not.toHaveAttribute("data-navbar-dark-section");

      expect(
        Boolean(
          hero!.compareDocumentPosition(pillars!) &
            Node.DOCUMENT_POSITION_FOLLOWING,
        ),
      ).toBe(true);
      expect(
        Boolean(
          pillars!.compareDocumentPosition(purpose!) &
            Node.DOCUMENT_POSITION_FOLLOWING,
        ),
      ).toBe(true);

      expect(
        within(pillars!).getByRole("heading", {
          level: 2,
          name: "Transforma la energía de tu hogar",
        }),
      ).toBeInTheDocument();
      expect(
        pillars!.querySelector("[class*='kicker'], [class*='eyebrow']"),
      ).toBeNull();

      const cards = within(pillars!).getAllByRole("listitem");
      expect(cards).toHaveLength(4);

      for (let i = 0; i < HOME_PILLARS.items.length; i += 1) {
        const expected = HOME_PILLARS.items[i];
        expect(within(cards[i]).getByText(expected.description)).toBeInTheDocument();

        const img = cards[i].querySelector<HTMLImageElement>("img");
        expect(img).not.toBeNull();
        expect(img).toHaveAttribute("src", expected.imageSrc);
        expect(expected.imageSrc).toMatch(/^\/assets\/plates\/pillar-\d+-[a-z]+\.jpg$/);
        expect(img).toHaveAttribute("alt", "");

        const publicAssetPath = path.resolve(
          process.cwd(),
          `public${expected.imageSrc}`,
        );
        expect(fs.existsSync(publicAssetPath)).toBe(true);
      }

      // Las 4 tarjetas de #pilares son editoriales (sin enlaces ni botones)
      expect(within(pillars!).queryAllByRole("link")).toHaveLength(0);
      expect(within(pillars!).queryAllByRole("button")).toHaveLength(0);
    });

    it("muestra Propósito estilo Who we are con etiqueta Quiénes somos, h2 en dos tonos sin exclusivamente, segundo tramo exacto y las 3 cifras reales con separadores finos (Spec 010: RF-11, RF-12, RF-13)", () => {
      const { container } = render(<HomePage />);
      const purpose = container.querySelector<HTMLElement>(
        '[data-home-section="purpose"]',
      );
      expect(purpose).not.toBeNull();
      expect(purpose).toHaveClass("home-purpose-section");

      const labelEl = purpose!.querySelector<HTMLElement>(".home-purpose-label");
      expect(labelEl).not.toBeNull();
      expect(labelEl).toHaveTextContent("Quiénes somos");

      const expectedPrimary =
        "Especialistas en energía solar residencial. Diseñamos sistemas eficientes que respetan la estética de tu techo.";
      const expectedSecondary =
        "Trabajamos con claridad desde el inicio: conoces una estimación transparente antes de coordinar la visita técnica a tu domicilio.";
      expect(HOME_PURPOSE.primaryStatement).toBe(expectedPrimary);
      expect(HOME_PURPOSE.secondaryStatement).toBe(expectedSecondary);

      const expectedHeadingText = `${expectedPrimary} ${expectedSecondary}`;
      const heading = within(purpose!).getByRole("heading", {
        level: 2,
        name: expectedHeadingText,
      });
      expect(heading).toHaveClass("home-purpose-statement");

      const primarySpans = heading.querySelectorAll<HTMLElement>(
        ".home-purpose-primary",
      );
      const secondarySpans = heading.querySelectorAll<HTMLElement>(
        ".home-purpose-secondary",
      );
      expect(primarySpans.length).toBeGreaterThan(0);
      expect(secondarySpans.length).toBeGreaterThan(0);
      expect(
        Array.from(primarySpans)
          .map((span) => span.textContent)
          .join(" "),
      ).toBe(expectedPrimary);
      expect(
        Array.from(secondarySpans)
          .map((span) => span.textContent)
          .join(" "),
      ).toBe(expectedSecondary);
      expect(purpose!.textContent?.toLowerCase() ?? "").not.toContain(
        "exclusivamente",
      );

      const purposeMain = purpose!.querySelector<HTMLElement>(
        ".home-purpose-main",
      );
      expect(purposeMain).not.toBeNull();
      const metricsList = purposeMain!.querySelector<HTMLUListElement>(
        "ul.home-metrics-list",
      );
      expect(metricsList).not.toBeNull();
      expect(metricsList).toHaveAttribute(
        "aria-label",
        "Cifras de respaldo de Panelios",
      );

      const expectedMetrics = [
        {
          value: "+5",
          label: "años de experiencia",
          detail:
            "Trayectoria enfocada en instalaciones fotovoltaicas domiciliarias en Santiago.",
        },
        {
          value: "+100",
          label: "instalaciones",
          detail:
            "Viviendas urbanas y rurales que hoy generan electricidad limpia desde su cubierta.",
        },
        {
          value: "37",
          label: "comunas de Santiago",
          detail:
            "Cobertura en terreno para evaluación técnica e instalación residencial.",
        },
      ];
      const metricItems = within(metricsList!).getAllByRole("listitem");
      expect(metricItems).toHaveLength(3);
      for (let i = 0; i < expectedMetrics.length; i += 1) {
        const expected = expectedMetrics[i];
        expect(HOME_METRICS[i]).toMatchObject(expected);
        const valueEl = within(metricItems[i]).getByText(expected.value);
        expect(valueEl).toHaveClass("tabular-num");
        expect(within(metricItems[i]).getByText(expected.label)).toBeInTheDocument();
        expect(within(metricItems[i]).getByText(expected.detail)).toBeInTheDocument();
      }
      expect(purpose!.textContent ?? "").not.toMatch(/52\s*comunas/i);
      expect(purpose!.textContent ?? "").toContain(
        "Especialistas en energía solar residencial",
      );
      expect(purpose!.textContent ?? "").not.toMatch(/solar\s*wave/i);
    });

    it("muestra la sección a pantalla completa #cobertura con h2 único (37 en tabular-num), bajada, botón Aqua Volt Cotizar mi casa ↗ hacia /cotizador y las 37 comunas interactivas (RF-4 a RF-8, RF-17, RF-20)", () => {
      const { container } = render(<HomePage />);

      // Preserva el h1 único del Hero
      const allH1 = screen.getAllByRole("heading", { level: 1 });
      expect(allH1).toHaveLength(1);
      expect(allH1[0]).toHaveTextContent(HERO_COPY.headline);

      const coverage = container.querySelector<HTMLElement>("#cobertura");
      expect(coverage).not.toBeNull();
      expect(coverage).toHaveClass("home-coverage-section");
      expect(coverage).toHaveAttribute("data-home-section", "coverage");
      expect(coverage).toHaveAttribute("data-navbar-dark-section", "true");
      expect(coverage).toHaveAttribute("aria-labelledby", "home-coverage-heading");

      const coverageHeadings = within(coverage!).getAllByRole("heading");
      expect(coverageHeadings).toHaveLength(1);
      const coverageHeading = within(coverage!).getByRole("heading", {
        level: 2,
        name: HOME_COVERAGE.heading,
      });
      expect(coverageHeading).toHaveAttribute("id", "home-coverage-heading");

      const tabular37 = coverageHeading.querySelector<HTMLElement>(".tabular-num");
      expect(tabular37).not.toBeNull();
      expect(tabular37).toHaveTextContent("37");

      expect(within(coverage!).getByText(HOME_COVERAGE.subcopy)).toBeInTheDocument();

      const coverageCta = within(coverage!).getByRole("link", {
        name: HOME_COVERAGE.cta.label,
      });
      expect(coverageCta).toHaveAttribute("href", "/cotizador");
      expect(coverageCta).toHaveClass("home-btn-primary", "home-btn-primary--aqua");
      const ctaArrow = coverageCta.querySelector<HTMLElement>(".home-cta-arrow");
      expect(ctaArrow).not.toBeNull();
      expect(ctaArrow).toHaveTextContent("↗");
      expect(ctaArrow).toHaveAttribute("aria-hidden", "true");

      // Mapa interactivo con las 37 comunas y roving tabindex (1 sola parada de Tab)
      const communeNodes = coverage!.querySelectorAll<SVGGElement>("[data-commune-id]");
      expect(communeNodes).toHaveLength(37);
      const tabbableNodes = Array.from(communeNodes).filter(
        (node) => node.getAttribute("tabindex") === "0",
      );
      expect(tabbableNodes).toHaveLength(1);
    });

    it("muestra el acordeón fotográfico a pantalla completa de 3 soluciones residenciales (sin Financiamiento) con las 3 fotos oficiales, descripciones recicladas, pista Ver solución y respaldo onError seguro", () => {
      const { container } = render(<HomePage />);
      const solutions = container.querySelector<HTMLElement>("#soluciones");
      expect(solutions).not.toBeNull();

      expect(
        within(solutions!).getByRole("heading", {
          level: 2,
          name: "3 caminos pensados para la realidad eléctrica de tu casa",
        }),
      ).toBeInTheDocument();
      expect(
        within(solutions!).getByText(
          "Revisa nuestras 3 alternativas residenciales y elige la que mejor acompaña a tu hogar.",
        ),
      ).toBeInTheDocument();

      const solutionsText = (solutions!.textContent ?? "").toLowerCase();
      expect(solutionsText).not.toContain("financiamiento");
      expect(solutionsText).not.toContain("plan de inversión");

      const rowLinks = within(solutions!).getAllByRole("link");
      expect(rowLinks).toHaveLength(3);

      expect(
        rowLinks.map((link) => ({
          title: within(link).getByRole("heading", { level: 3 }).textContent?.trim(),
          href: link.getAttribute("href"),
        })),
      ).toEqual([
        { title: "On-Grid", href: "/soluciones/on-grid" },
        { title: "Off-Grid", href: "/soluciones/off-grid" },
        { title: "Híbrido", href: "/soluciones/hibrido" },
      ]);

      const expectedPreviewPaths = [
        "/assets/solutions/on-grid-1.jpg",
        "/assets/solutions/off-grid-1.jpg",
        "/assets/solutions/hibrido-1.jpg",
      ] as const;

      for (let i = 0; i < HOME_SOLUTIONS.items.length; i += 1) {
        const row = rowLinks[i];
        const expected = HOME_SOLUTIONS.items[i];
        expect(expected.previewImageSrc).toBe(expectedPreviewPaths[i]);
        expect(within(row).getByText(expected.description)).toBeInTheDocument();

        const preview = row.querySelector<HTMLElement>(".home-solution-preview");
        const details = row.querySelector<HTMLElement>(
          ".home-solution-accordion-details",
        );
        const ctaHint = row.querySelector<HTMLElement>(".home-solution-cta-hint");
        expect(preview).not.toBeNull();
        expect(details).not.toBeNull();
        expect(ctaHint).not.toBeNull();
        expect(preview).toHaveAttribute("aria-hidden", "true");
        expect(ctaHint).toHaveAttribute("aria-hidden", "true");
        expect(ctaHint?.textContent).toContain("Ver solución");

        const img = preview!.querySelector<HTMLImageElement>("img");
        expect(img).not.toBeNull();
        expect(img).toHaveAttribute("src", expectedPreviewPaths[i]);
        expect(img).toHaveAttribute("alt", "");
        expect(img).toHaveAttribute("loading", "lazy");
        expect(img).toHaveAttribute("decoding", "async");

        const publicAssetPath = path.resolve(
          process.cwd(),
          `public${expectedPreviewPaths[i]}`,
        );
        expect(fs.existsSync(publicAssetPath)).toBe(true);
        expect(fs.statSync(publicAssetPath).size).toBeGreaterThan(0);
      }

      // Respaldo seguro onError (CL-3): si una fotografía falla, no queda ícono roto
      const firstPreview = rowLinks[0].querySelector<HTMLElement>(
        ".home-solution-preview",
      )!;
      const firstImg = firstPreview.querySelector<HTMLImageElement>("img")!;
      fireEvent.error(firstImg);
      expect(firstPreview.querySelector("img")).toBeNull();
      expect(firstPreview).toHaveClass("home-solution-preview--fallback");
    });

    it("muestra #resiliencia entre #soluciones y #beneficios con titular, maqueta isométrica 2.5D limpia (0 botones y 0 textos superpuestos), 3 specs arquitectónicas y banda .statement-band con Solicitar cotización hacia /cotizador sin bg-switcher ni modal (RF-10 a RF-20)", () => {
      const { container } = render(<HomePage />);

      const solutions = container.querySelector<HTMLElement>("#soluciones");
      const resilience = container.querySelector<HTMLElement>("#resiliencia");
      const benefits = container.querySelector<HTMLElement>("#beneficios");

      expect(solutions).not.toBeNull();
      expect(resilience).not.toBeNull();
      expect(benefits).not.toBeNull();

      expect(resilience).toHaveClass("home-section", "home-resilience-section");
      expect(resilience).toHaveAttribute("data-home-section", "resilience");
      expect(resilience).not.toHaveAttribute("data-navbar-dark-section");

      expect(
        Boolean(
          solutions!.compareDocumentPosition(resilience!) &
            Node.DOCUMENT_POSITION_FOLLOWING,
        ),
      ).toBe(true);
      expect(
        Boolean(
          resilience!.compareDocumentPosition(benefits!) &
            Node.DOCUMENT_POSITION_FOLLOWING,
        ),
      ).toBe(true);

      // Preserva h1 único en Hero y <h2> antisísmico exacto sin kicker (Spec 010: RF-18)
      expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
      expect(
        within(resilience!).getByRole("heading", {
          level: 2,
          name: "Ingeniería antisísmica sobre tu techo.",
        }),
      ).toBeInTheDocument();
      expect(
        within(resilience!).getByText(
          "Mira en acción nuestro sistema de anclaje Panelios preparado para sismos de gran intensidad y respaldo continuo.",
        ),
      ).toBeInTheDocument();

      // Sin bg-switcher, sin modal, sin artefactos Spec 004
      expect(resilience!.querySelector("[role='dialog']")).toBeNull();
      expect(resilience!.querySelector("[class*='switcher']")).toBeNull();
      expect(resilience!.querySelector(".sw-blur-text")).toBeNull();
      expect(resilience!.querySelector(".sw-star-border")).toBeNull();
      expect(
        within(resilience!).queryByRole("button", { name: /Simular sismo/i }),
      ).toBeNull();

      // Escenario <canvas> 100 % limpio: 0 botones y 0 textos/controles superpuestos (RF-14, RF-15)
      expect(within(resilience!).queryAllByRole("button")).toHaveLength(0);
      const canvasStage = resilience!.querySelector<HTMLElement>(
        "figure.sw-canvas-stage",
      );
      expect(canvasStage).not.toBeNull();
      expect(canvasStage!.querySelector("canvas.sw-seismic-canvas")).not.toBeNull();
      expect(
        canvasStage!.querySelector("canvas.sw-seismic-canvas"),
      ).not.toHaveAttribute("tabindex");
      expect(canvasStage!.textContent?.trim()).toBe("");
      expect(
        resilience!.querySelector(
          ".frame-status, .frame-controls, [class*='frame-status'], [class*='frame-controls'], [aria-live]",
        ),
      ).toBeNull();

      // Las 3 especificaciones arquitectónicas exactas en .specs-row (RF-18)
      const specsList = resilience!.querySelector<HTMLUListElement>(".specs-row");
      expect(specsList).not.toBeNull();
      const specItems = specsList!.querySelectorAll<HTMLLIElement>(
        ".sw-resilience-spec",
      );
      expect(specItems).toHaveLength(3);
      expect(
        Array.from(specItems).map((li) => ({
          title: within(li).getByRole("heading", { level: 3 }).textContent?.trim(),
          description: li
            .querySelector(".sw-resilience-spec-desc")
            ?.textContent?.trim(),
        })),
      ).toEqual(
        HOME_SEISMIC_RESILIENCE.specs.map((spec) => ({
          title: spec.title,
          description: spec.description,
        })),
      );

      // Banda tipográfica .statement-band y enlace Solicitar cotización -> /cotizador (RF-19)
      const statementBand = resilience!.querySelector<HTMLElement>(
        ".statement-band",
      );
      expect(statementBand).not.toBeNull();
      const quoteEl = statementBand!.querySelector<HTMLElement>(".statement-quote");
      expect(quoteEl).not.toBeNull();
      expect(quoteEl).toHaveTextContent(HOME_SEISMIC_RESILIENCE.closing.phrase);
      const accentEl = quoteEl!.querySelector<HTMLElement>(".accent");
      expect(accentEl).not.toBeNull();
      expect(accentEl).toHaveTextContent("oasis de luz");
      expect(
        within(statementBand!).getByText(HOME_SEISMIC_RESILIENCE.closing.note),
      ).toBeInTheDocument();

      const ctaLink = within(statementBand!).getByRole("link", {
        name: "Solicitar cotización",
      });
      expect(ctaLink).toHaveClass("cta-btn");
      expect(ctaLink).toHaveAttribute("href", "/cotizador");
      const arrowSvg = ctaLink.querySelector("svg");
      expect(arrowSvg).not.toBeNull();
      expect(arrowSvg).toHaveAttribute("aria-hidden", "true");

      // Sin emojis, kickers, términos prohibidos ni 4ª frase descartada
      const resilienceText = resilience!.textContent ?? "";
      expect(resilienceText).not.toContain("\uFE0F");
      expect(resilienceText.replace(/\u2197/g, "")).not.toMatch(
        /\p{Extended_Pictographic}/u,
      );
      expect(resilienceText).not.toContain(DISCARDED_SEISMIC_FOURTH_SENTENCE);
      expect(findForbiddenHomeTerms([resilienceText])).toEqual([]);
      expect(
        resilience!.querySelector("[class*='kicker'], [class*='eyebrow']"),
      ).toBeNull();
    });

    it("muestra Tecnología y beneficios con 3 tarjetas editoriales sin etiquetas kicker en mayúsculas", () => {
      const { container } = render(<HomePage />);
      const benefits = container.querySelector<HTMLElement>(
        '[data-home-section="benefits"]',
      );
      expect(benefits).not.toBeNull();

      expect(
        within(benefits!).getByRole("heading", {
          level: 2,
          name: HOME_BENEFITS.heading,
        }),
      ).toBeInTheDocument();

      const cards = benefits!.querySelectorAll("article");
      expect(cards).toHaveLength(3);

      for (let i = 0; i < HOME_BENEFITS.items.length; i += 1) {
        const item = HOME_BENEFITS.items[i];
        expect(
          within(cards[i]).getByRole("heading", { level: 3, name: item.title }),
        ).toBeInTheDocument();
        expect(within(cards[i]).getByText(item.description)).toBeInTheDocument();
      }
    });

    it("muestra Servicio de Postventa (#postventa) con textos exactos de RF-21, 3 pilares interactivos desplegables + 3 fotografías /assets/postventa/*.jpg y elimina #ahorro/#cierre (Spec 010: RF-20, RF-21, RF-24, CL-3)", () => {
      const { container } = render(<HomePage />);

      expect(container.querySelector("#ahorro")).toBeNull();
      expect(container.querySelector("#cierre")).toBeNull();
      expect(container.querySelector('[data-home-section="savings"]')).toBeNull();
      expect(container.querySelector('[data-home-section="closing"]')).toBeNull();
      expect(container.querySelector("figure.sw-savings-visual")).toBeNull();

      const postventa = container.querySelector<HTMLElement>(
        '[data-home-section="postventa"]',
      );
      expect(postventa).not.toBeNull();
      expect(postventa).toHaveAttribute("id", "postventa");
      expect(postventa).not.toHaveAttribute("data-navbar-dark-section");

      const expectedPostventaHeading =
        "Tu inversión solar respaldada por nuestra postventa";

      expect(HOME_POSTVENTA.heading).toBe(expectedPostventaHeading);
      expect(HOME_POSTVENTA.intro).toBe("");
      expect(
        within(postventa!).getByRole("heading", {
          level: 2,
          name: expectedPostventaHeading,
        }),
      ).toBeInTheDocument();
      expect(postventa!.querySelector("p.home-postventa-intro")).toBeNull();
      const postventaLinks = within(postventa!).getAllByRole("link");
      expect(postventaLinks).toHaveLength(1);
      expect(postventaLinks[0]).toHaveAttribute("href", "/postventa");
      expect(postventaLinks[0]).toHaveTextContent(/Conocer nuestra postventa/i);

      const expectedPillars = [
        {
          title: "Soporte cercano ante cualquier duda",
          description:
            "Orientación directa después de la puesta en marcha para que uses tu sistema con total tranquilidad.",
          imageSrc: "/assets/postventa/soporte-dudas.jpg",
        },
        {
          title: "Guía de monitoreo y uso diario",
          description:
            "Te ayudamos a interpretar tu generación solar, tus excedentes y el estado de respaldo de tu hogar.",
          imageSrc: "/assets/postventa/monitoreo-uso.jpg",
        },
        {
          title: "Respaldo continuo de nuestro equipo",
          description:
            "Seguimiento técnico residencial en las 37 comunas de Santiago para cuidar el rendimiento de tu inversión en el tiempo.",
          imageSrc: "/assets/postventa/respaldo-continuo.jpg",
        },
      ] as const;

      const tabs = within(postventa!).getAllByRole("tab");
      expect(tabs).toHaveLength(3);
      expect(tabs.map((tab) => tab.textContent?.trim())).toEqual(
        expectedPillars.map((item) => item.title),
      );

      // Las 3 fotografías editoriales aprobadas existen en disco (> 0 bytes) y están montadas
      const photos = Array.from(
        postventa!.querySelectorAll<HTMLImageElement>("img.home-postventa-photo"),
      );
      expect(photos).toHaveLength(3);
      expect(photos.map((img) => img.getAttribute("src"))).toEqual(
        expectedPillars.map((item) => item.imageSrc),
      );
      for (const pillar of expectedPillars) {
        const assetPath = path.resolve(process.cwd(), `public${pillar.imageSrc}`);
        expect(fs.existsSync(assetPath)).toBe(true);
        expect(fs.statSync(assetPath).size).toBeGreaterThan(0);
      }

      // Al iniciar solo el primer pilar está seleccionado y expandido
      expect(tabs[0]).toHaveAttribute("aria-selected", "true");
      expect(tabs[1]).toHaveAttribute("aria-selected", "false");
      expect(tabs[2]).toHaveAttribute("aria-selected", "false");
      expect(
        within(postventa!).getByText(expectedPillars[0].description),
      ).toBeInTheDocument();
      expect(
        postventa!
          .querySelector<HTMLImageElement>(
            'img.home-postventa-photo[data-active-photo="true"]',
          )
          ?.getAttribute("src"),
      ).toBe(expectedPillars[0].imageSrc);

      // Interacción por clic en el segundo y tercer pilar actualiza tab activo, descripción y foto
      fireEvent.click(tabs[1]);
      expect(tabs[1]).toHaveAttribute("aria-selected", "true");
      expect(tabs[0]).toHaveAttribute("aria-selected", "false");
      expect(
        within(postventa!).getByText(expectedPillars[1].description),
      ).toBeInTheDocument();
      expect(
        postventa!
          .querySelector<HTMLImageElement>(
            'img.home-postventa-photo[data-active-photo="true"]',
          )
          ?.getAttribute("src"),
      ).toBe(expectedPillars[1].imageSrc);

      fireEvent.click(tabs[2]);
      expect(tabs[2]).toHaveAttribute("aria-selected", "true");
      expect(tabs[1]).toHaveAttribute("aria-selected", "false");
      expect(
        within(postventa!).getByText(expectedPillars[2].description),
      ).toBeInTheDocument();
      expect(
        postventa!
          .querySelector<HTMLImageElement>(
            'img.home-postventa-photo[data-active-photo="true"]',
          )
          ?.getAttribute("src"),
      ).toBe(expectedPillars[2].imageSrc);

      // Respaldo seguro si falla una fotografía de postventa (CL-3)
      const activePhoto = postventa!.querySelector<HTMLImageElement>(
        'img.home-postventa-photo[data-active-photo="true"]',
      )!;
      fireEvent.error(activePhoto);
      expect(
        postventa!.querySelector('[data-image-fallback="true"]'),
      ).not.toBeNull();
    });

    it("renderiza el Footer panorámico estilo Openbrief con fotografía crepuscular, CTA unificado, panel glassmorphism, copyright dividido dinámico, 3 columnas h3 y PANELIOS blanco sólido decorativo (Spec 010: RF-22, RF-23, RF-25, CL-3, CL-6, CL-8)", () => {
      const { container } = render(<HomePage />);

      const footer = screen.getByRole("contentinfo");
      expect(footer).toHaveClass("sw-footer");
      expect(footer).toHaveAttribute("data-navbar-dark-section", "true");

      const surface = footer.querySelector<HTMLElement>(".sw-footer-surface");
      expect(surface).not.toBeNull();

      // Fotografía crepuscular residencial /assets/seismic/seismic-twilight-cta.jpg
      const bgImg = footer.querySelector<HTMLImageElement>("img.sw-footer-bg-img");
      expect(bgImg).not.toBeNull();
      expect(bgImg).toHaveAttribute(
        "src",
        "/assets/seismic/seismic-twilight-cta.jpg",
      );
      expect(bgImg).toHaveAttribute("alt", "");
      expect(bgImg).toHaveAttribute("aria-hidden", "true");
      const twilightPath = path.resolve(
        process.cwd(),
        `public${FOOTER_CTA.backgroundImageSrc}`,
      );
      expect(fs.existsSync(twilightPath)).toBe(true);
      expect(fs.statSync(twilightPath).size).toBeGreaterThan(0);

      // Zona superior: invitación CTA unificada
      expect(
        within(footer).getByText("Energía solar residencial en Santiago"),
      ).toBeInTheDocument();
      expect(
        within(footer).getByRole("heading", {
          level: 2,
          name: "Convierte tu casa en un oasis de luz",
        }),
      ).toBeInTheDocument();
      expect(within(footer).getByText(FOOTER_CTA.subtitle)).toBeInTheDocument();

      const primaryCta = within(footer).getByRole("link", {
        name: /Cotizar mi casa/i,
      });
      expect(primaryCta).toHaveClass("sw-footer-cta-primary");
      expect(primaryCta).toHaveAttribute("href", "/cotizador");
      expect(footer.querySelector(".sw-footer-cta-secondary")).toBeNull();

      // Zona inferior: panel glassmorphism + copyright dividido dinámico
      const glassPanel = footer.querySelector<HTMLElement>(".sw-footer-glass");
      expect(glassPanel).not.toBeNull();

      const expectedCopyright = getFooterCopyrightParts(new Date());
      expect(
        glassPanel!.querySelector(".sw-footer-copyright-left"),
      ).toHaveTextContent(expectedCopyright.left);
      expect(
        glassPanel!.querySelector(".sw-footer-copyright-divider"),
      ).toHaveAttribute("aria-hidden", "true");
      expect(
        glassPanel!.querySelector(".sw-footer-copyright-right"),
      ).toHaveTextContent("Todos los derechos reservados");

      // Marca Helios limpia sin descripción ni insignia 37 comunas · Santiago
      expect(glassPanel!.textContent ?? "").not.toMatch(
        /37 comunas · Santiago/i,
      );

      // 3 columnas con encabezados h3 en capitalización normal
      const columnHeadings = within(glassPanel!).getAllByRole("heading", {
        level: 3,
      });
      expect(columnHeadings).toHaveLength(3);
      expect(columnHeadings.map((h) => h.textContent?.trim())).toEqual([
        "Empresa",
        "Soluciones",
        "Contacto",
      ]);

      for (const navLink of FOOTER_NAV_LINKS) {
        expect(
          within(glassPanel!).getByRole("link", { name: navLink.label }),
        ).toHaveAttribute("href", navLink.href);
      }
      for (const solLink of FOOTER_SOLUTION_LINKS) {
        expect(
          within(glassPanel!).getByRole("link", { name: solLink.label }),
        ).toHaveAttribute("href", solLink.href);
      }

      const wspLink = within(glassPanel!).getByRole("link", {
        name: /Contactar a Panelios por WhatsApp/i,
      });
      expect(wspLink).toHaveAttribute("href", FOOTER_CONTACT.whatsappHref);

      const gmailLink = within(glassPanel!).getByRole("link", {
        name: /Escribir a Panelios por Gmail/i,
      });
      expect(gmailLink).toHaveAttribute("href", FOOTER_CONTACT.emailHref);

      expect(
        within(glassPanel!).getByText("Lunes a Viernes de 9:00 a 18:00 hrs"),
      ).toBeInTheDocument();

      // 3 botones sociales inactivos (CL-8)
      const socialButtons = within(glassPanel!).getAllByRole("button");
      expect(socialButtons).toHaveLength(3);
      for (const btn of socialButtons) {
        expect(btn).toHaveAttribute("aria-disabled", "true");
      }

      // Marca monumental PANELIOS blanca sólida marcada como decorativa (aria-hidden="true")
      const wordmark = glassPanel!.querySelector<HTMLElement>(".sw-footer-wordmark");
      expect(wordmark).not.toBeNull();
      expect(wordmark).toHaveTextContent("PANELIOS");
      expect(wordmark).toHaveAttribute("aria-hidden", "true");

      // Respaldo carbono si la fotografía crepuscular falla al cargar (CL-3)
      fireEvent.error(bgImg!);
      expect(footer.querySelector("img.sw-footer-bg-img")).toBeNull();
      expect(surface).toHaveClass("sw-footer-surface--fallback");

      // Confirmar que ningún banner de cierre duplicado existe en el contenedor raíz
      expect(container.querySelector(".cta-closing-banner")).toBeNull();
      expect(container.querySelector(".solution-closing-photo-cta")).toBeNull();
    });

    it("integra las revelaciones Openbrief (RevealText y ScrollReveal) en todas las secciones de Inicio y respeta prefers-reduced-motion y acceso inmediato (Spec 010: RF-1, RF-2, RF-3, CL-4, CL-7)", () => {
      const { container, unmount } = render(<HomePage />);

      // RevealText presente en los titulares principales de Inicio y Footer
      const revealTextNodes = Array.from(
        container.querySelectorAll<HTMLElement>(".sw-reveal-text[data-reveal-state]"),
      );
      expect(revealTextNodes.length).toBeGreaterThanOrEqual(10);

      // Portada Hero h1 usa modo immediate para no retrasar LCP y conserva .oasis-accent
      const heroH1 = container.querySelector<HTMLElement>(
        '[data-home-section="hero"] h1.sw-reveal-text',
      );
      expect(heroH1).not.toBeNull();
      expect(heroH1).toHaveAttribute("data-reveal-immediate", "true");
      expect(heroH1).toHaveAttribute("aria-label", HERO_COPY.headline);
      expect(heroH1!.querySelector(".sw-reveal-visual")).toHaveAttribute(
        "aria-hidden",
        "true",
      );
      expect(
        heroH1!.querySelectorAll(".sw-reveal-word[data-reveal-word-index]").length,
      ).toBeGreaterThan(0);

      // Cada sección de contenido y el Footer aplican RevealText a su titular principal
      const expectedRevealHeadings = [
        "#pilares h2.sw-reveal-text",
        "#proposito h2.sw-reveal-text",
        "#cobertura h2.sw-reveal-text",
        "#soluciones h2.sw-reveal-text",
        "#resiliencia h2.sw-reveal-text",
        "#resiliencia p.statement-quote.sw-reveal-text",
        "#beneficios h2.sw-reveal-text",
        "#postventa h2.sw-reveal-text",
        "footer.sw-footer h2.sw-reveal-text",
      ];
      for (const selector of expectedRevealHeadings) {
        const node = container.querySelector<HTMLElement>(selector);
        expect(node, `Falta RevealText en ${selector}`).not.toBeNull();
        expect(node).toHaveAttribute("data-reveal-state");
        expect(node).toHaveAttribute("aria-label", node!.textContent ?? "");
        expect(node!.querySelector(".sw-reveal-visual")).toHaveAttribute(
          "aria-hidden",
          "true",
        );
      }

      // ScrollReveal presente en bloques de apoyo, tarjetas, métricas, filas, mapa y panel del Footer
      const scrollRevealNodes = Array.from(
        container.querySelectorAll<HTMLElement>(
          ".sw-scroll-reveal[data-reveal-state]",
        ),
      );
      expect(scrollRevealNodes.length).toBeGreaterThanOrEqual(20);
      expect(
        container.querySelector(
          "footer.sw-footer .sw-footer-glass.sw-scroll-reveal",
        ),
      ).not.toBeNull();

      unmount();

      // Con prefers-reduced-motion: reduce, ningún elemento queda oculto ni con animación immediate activa (RF-3)
      mockReducedMotion(true);
      const reduced = render(<HomePage />);
      const reducedRevealTexts = Array.from(
        reduced.container.querySelectorAll<HTMLElement>(".sw-reveal-text"),
      );
      const reducedScrollReveals = Array.from(
        reduced.container.querySelectorAll<HTMLElement>(".sw-scroll-reveal"),
      );
      expect(reducedRevealTexts.length).toBeGreaterThanOrEqual(10);
      expect(reducedScrollReveals.length).toBeGreaterThanOrEqual(20);
      for (const node of [...reducedRevealTexts, ...reducedScrollReveals]) {
        expect(node).toHaveAttribute("data-reveal-state", "visible");
        expect(node).not.toHaveClass("sw-reveal-text--hidden");
        expect(node).not.toHaveClass("sw-reveal-text--immediate-active");
        expect(node).not.toHaveClass("sw-scroll-reveal--hidden");
      }
    });
  });

  describe("ausencia total de contenido prohibido, dígitos no verificados, formularios, WhatsApp y elementos obsoletos (Spec 010: RNF-2)", () => {
    it("excluye empresas/industria, testimonios, estrellas, portafolio, formularios, WhatsApp, emojis, dígitos no verificados, 4ª frase descartada y la grilla de techos antigua", () => {
      const { container } = render(<HomePage />);
      const main = container.querySelector("main");
      expect(main).not.toBeNull();

      // Audita también el catálogo centralizado de copy de Inicio (home-data.ts)
      const collectedCopy = collectHomeCopyStrings();
      expect(findForbiddenHomeTerms(collectedCopy)).toEqual([]);
      expect(collectedCopy.join(" ")).not.toContain("%");
      expect(collectedCopy.join(" ")).not.toMatch(/solar\s*wave/i);

      const mainText = main!.textContent ?? "";
      const fullPageText = container.textContent ?? "";
      expect(findForbiddenHomeTerms([mainText])).toEqual([]);
      expect(mainText).not.toContain("%");
      expect(mainText).not.toMatch(/[★☆]/);
      expect(fullPageText).not.toMatch(/52\s*comunas/i);
      expect(fullPageText).not.toContain(DISCARDED_SEISMIC_FOURTH_SENTENCE);
      expect(fullPageText).not.toMatch(/solar\s*wave/i);
      expect(container.innerHTML).not.toMatch(/solar\s*wave/i);
      // Excluye emojis y secuencias de presentación emoji (\uFE0F), permitiendo solo los glifos de control multimedia ▶/❚❚ y la flecha tipográfica decorativa ↗ (RF-18)
      expect(mainText).not.toContain("\uFE0F");
      expect(mainText.replace(/[\u2197\u25B6\u275A]/g, "")).not.toMatch(
        /\p{Extended_Pictographic}/u,
      );

      // Solo cifras verificadas en el copy editorial de <main> (+5, +100, 37 y 24/7), excluyendo el respaldo técnico JSDOM de <canvas>
      const mainClone = main!.cloneNode(true) as HTMLElement;
      mainClone
        .querySelectorAll(".sw-canvas-fallback")
        .forEach((node) => node.remove());
      const editorialMainText = mainClone.textContent ?? "";
      expect(editorialMainText).toContain("+5");
      expect(editorialMainText).toContain("+100");
      expect(editorialMainText).toContain("37");
      expect(editorialMainText).toContain("24/7");
      const mainNumbers = editorialMainText.match(/\d+/g) ?? [];
      expect(mainNumbers.length).toBeGreaterThanOrEqual(5);
      for (const num of mainNumbers) {
        expect(VERIFIED_HOME_NUMBERS.has(num)).toBe(true);
      }

      // Sin grilla de tipos de techo anterior ni textos reutilizados
      expect(mainText).not.toContain("Teja chilena");
      expect(mainText).not.toContain("Pizarreño");
      expect(mainText).not.toContain("Losa de cemento");
      expect(mainText).not.toContain("Ir al Cotizador Online");
      expect(mainText).not.toContain("Ingeniería de montaje adaptada");

      // Sin formularios, calculadoras incrustadas ni enlaces de WhatsApp dentro del contenido principal (<main>)
      expect(container.querySelector("form")).toBeNull();
      expect(container.querySelector("input, select, textarea")).toBeNull();
      const mainLinks = Array.from(main!.querySelectorAll("a"));
      for (const link of mainLinks) {
        const href = (link.getAttribute("href") ?? "").toLowerCase();
        expect(href).not.toContain("whatsapp");
        expect(href).not.toContain("wa.me");
      }

      // Extensión Spec 009 RF-1: el botón "Ingresar" (/ingresar) vive en la barra superior de Inicio sin añadir formularios ni modales a la portada
      const header = container.querySelector<HTMLElement>("header.sw-navbar");
      expect(header).not.toBeNull();
      const loginLink = within(header!).getByRole("link", { name: "Ingresar" });
      expect(loginLink).toHaveAttribute("href", "/ingresar");
      expect(loginLink).toHaveClass("nav-login-btn");

      // Regla No-Kicker: no se renderizan etiquetas eyebrow/kicker sobre títulos
      expect(main!.querySelector("[class*='kicker'], [class*='eyebrow']")).toBeNull();
    });
  });

  describe("accesibilidad por teclado y contrato CSS en src/app/home.css y módulos de Inicio (Spec 010: RF-1 a RF-25, RNF-1 a RNF-5, CL-5)", () => {
    it("permite enfocar exactamente los 6 enlaces interactivos en main mediante teclado (sin Financiamiento en #soluciones ni #ahorro/#cierre) y expone 0 botones en #resiliencia (Spec 010: RF-14, RF-19, RF-20, RF-24)", () => {
      const { container } = render(<HomePage />);
      const main = container.querySelector("main");
      expect(main).not.toBeNull();

      expect(container.querySelector("#ahorro")).toBeNull();
      expect(container.querySelector("#cierre")).toBeNull();

      const mainInteractiveLinks = within(main!).getAllByRole("link");
      // Hero CTA Cotizar (1) + Cobertura CTA (1) + Soluciones (3) + Resiliencia Solicitar cotización (1) + Postventa (1) = 7 enlaces enfocables en main
      expect(mainInteractiveLinks).toHaveLength(7);
      expect(
        mainInteractiveLinks.map((link) => link.getAttribute("href")),
      ).toEqual([
        "/cotizador",
        "/cotizador",
        "/soluciones/on-grid",
        "/soluciones/off-grid",
        "/soluciones/hibrido",
        "/cotizador",
        "/postventa",
      ]);
      expect(
        mainInteractiveLinks.some(
          (link) => link.getAttribute("href") === "/financiamiento",
        ),
      ).toBe(false);

      for (const link of mainInteractiveLinks) {
        link.focus();
        expect(link).toHaveFocus();
      }

      const resilience = container.querySelector<HTMLElement>("#resiliencia")!;
      expect(within(resilience).queryAllByRole("button")).toHaveLength(0);
      const resilienceCta = within(resilience).getByRole("link", {
        name: "Solicitar cotización",
      });
      expect(resilienceCta).toHaveAttribute("href", "/cotizador");
      resilienceCta.focus();
      expect(resilienceCta).toHaveFocus();
    });

    it("define en src/app/home.css el contrato de .home-coverage-section (layout apilado 100svh, carbono #0c1317, borde platino 1px + línea blanca 12%-22%, despeje >=112px escritorio / >=96px móvil-tableta, expansión en baja altura max-height y foco Aqua Volt)", () => {
      const cssPath = path.resolve(process.cwd(), "src/app/home.css");
      const css = fs.readFileSync(cssPath, "utf-8");

      const coverageBlockMatch = css.match(
        /(?:^|\n)\.home-coverage-section\s*\{([^}]*)\}/,
      );
      expect(coverageBlockMatch).not.toBeNull();
      const coverageRule = coverageBlockMatch![1];

      expect(coverageRule).toMatch(/width:\s*100%/i);
      expect(coverageRule).toMatch(/min-height:\s*100svh/i);
      expect(coverageRule).toMatch(/display:\s*flex/i);
      expect(coverageRule).toMatch(/flex-direction:\s*column/i);
      expect(coverageRule).toMatch(/#0c1317/i);
      expect(coverageRule).toMatch(
        /border-top:\s*1px\s+solid[\s\S]*?#b6c2cc/i,
      );
      expect(coverageRule).toMatch(
        /border-bottom:\s*1px\s+solid[\s\S]*?#b6c2cc/i,
      );
      expect(coverageRule).toMatch(
        /inset\s+0\s+1px\s+0\s+rgba\(\s*255\s*,\s*255\s*,\s*255\s*,\s*0\.(1[2-9]|2[0-2])\s*\)/i,
      );

      // Despeje superior >= 112px en escritorio
      const desktopPaddingTopMatch = coverageRule.match(
        /padding(?:-top)?:\s*(\d+)px/i,
      );
      expect(desktopPaddingTopMatch).not.toBeNull();
      expect(Number(desktopPaddingTopMatch![1])).toBeGreaterThanOrEqual(112);

      // Despeje superior >= 96px en tableta (<= 1023px) y móvil (<= 480px)
      const tabletCoverageMatch = css.match(
        /@media\s*\(max-width:\s*1023px\)[\s\S]*?\.home-coverage-section\s*\{([^}]*)\}/i,
      );
      expect(tabletCoverageMatch).not.toBeNull();
      const tabletPaddingTopMatch = tabletCoverageMatch![1].match(
        /padding(?:-top)?:\s*(\d+)px/i,
      );
      expect(tabletPaddingTopMatch).not.toBeNull();
      expect(Number(tabletPaddingTopMatch![1])).toBeGreaterThanOrEqual(96);

      const mobileCoverageMatch = css.match(
        /@media\s*\(max-width:\s*480px\)[\s\S]*?\.home-coverage-section\s*\{([^}]*)\}/i,
      );
      expect(mobileCoverageMatch).not.toBeNull();
      const mobilePaddingTopMatch = mobileCoverageMatch![1].match(
        /padding(?:-top)?:\s*(\d+)px/i,
      );
      expect(mobilePaddingTopMatch).not.toBeNull();
      expect(Number(mobilePaddingTopMatch![1])).toBeGreaterThanOrEqual(96);

      // Expansión automática en pantallas de baja altura (max-height)
      expect(css).toMatch(
        /@media\s*\(max-height:\s*\d+px\)[\s\S]*?\.home-coverage-section\s*\{[\s\S]*?min-height:\s*auto/i,
      );

      // Foco visible en Aqua Volt (#85ced1) para el CTA de cobertura
      expect(css).toMatch(
        /\.home-coverage-section\s+\.home-btn-primary:focus-visible[\s\S]*?#85ced1/i,
      );
    });

    it("limpia en src/app/home.css las reglas del Hero asimétrico anterior, rebrandea la cabecera a Panelios, conserva Platino & Aqua Volt para las secciones 2-9 y mantiene 0 colores retirados en page.tsx y home.css", () => {
      const cssPath = path.resolve(process.cwd(), "src/app/home.css");
      const pagePath = path.resolve(process.cwd(), "src/app/page.tsx");
      expect(fs.existsSync(cssPath)).toBe(true);
      expect(fs.existsSync(pagePath)).toBe(true);

      const css = fs.readFileSync(cssPath, "utf-8");
      const pageSource = fs.readFileSync(pagePath, "utf-8");

      // Cero restos de los 21 colores heredados retirados y cero menciones a Solar Wave
      expect(findRetiredPaletteMatches(css)).toEqual([]);
      expect(findRetiredPaletteMatches(pageSource)).toEqual([]);
      expect(css).toMatch(/Panelios/);
      expect(css).not.toMatch(/solar\s*wave/i);
      expect(pageSource).not.toMatch(/solar\s*wave/i);

      // Paleta Platino & Aqua Volt preservada para las secciones 2 a 9
      expect(css).toMatch(/#ffffff/i);
      expect(css).toMatch(/#edf1f4/i);
      expect(css).toMatch(/#0c1317/i);
      expect(css).toMatch(/#142026/i);
      expect(css).toMatch(/#b6c2cc/i);
      expect(css).toMatch(/#64748b/i);
      expect(css).toMatch(/#2a7d81/i);
      expect(css).toMatch(/#eef8f9/i);
      expect(css).toMatch(/#85ced1/i);
      expect(css).toMatch(/#9edcdf/i);
      expect(css).toMatch(/#6bbec2/i);
      expect(css).toMatch(/#04262b/i);
      expect(css).toMatch(/#0f172a/i);
      expect(css).toMatch(/#475569/i);
      expect(css).toMatch(/#f8fafc/i);
      expect(css).toMatch(/#cbd5e1/i);

      // Sin reglas obsoletas del Hero Asimétrico Pro anterior en home.css
      expect(css).not.toMatch(/\.home-hero\b/);
      expect(css).not.toMatch(/\.home-hero-media\b/);
      expect(css).not.toMatch(/\.home-hero-img\b/);
      expect(css).not.toMatch(/\.home-hero-veil\b/);
      expect(css).not.toMatch(/\.home-hero-inner\b/);
      expect(css).not.toMatch(/\.home-hero-content\b/);
      expect(css).not.toMatch(/\.home-hero-title\b/);
      expect(css).not.toMatch(/\.home-hero-subcopy\b/);
      expect(css).not.toMatch(/\.home-hero-actions\b/);
      expect(css).not.toMatch(/\.home-btn-secondary\b/);
      expect(css).not.toMatch(/\.home-hero-panel/);

      // Secciones restantes intactas: compensación de #soluciones, botones primarios, focos y adaptabilidad
      expect(css).toMatch(/\.home-btn-primary\s*\{/);
      expect(css).toMatch(/\.home-btn-primary--aqua\s*\{/);
      expect(css).toMatch(/scroll-margin-top:\s*104px/i);
      expect(css).toMatch(/:focus-visible/);
      expect(css).toMatch(/:focus-visible[\s\S]*?#2a7d81/i);
      expect(css).toMatch(/:focus-visible[\s\S]*?#85ced1/i);
      expect(css).toMatch(/@media\s*\(max-width:\s*480px\)/);
      expect(css).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)/);

      // Contratos CSS de Spec 010: #proposito estilo Who we are (separadores finos), preview hover de #soluciones y prevención de desborde horizontal (CL-5)
      expect(css).toMatch(/\.home-shell\s*\{[\s\S]*?overflow-x:\s*clip/i);
      expect(css).toMatch(
        /\.home-purpose-grid\s*\{[\s\S]*?border-top:\s*1px\s+solid[\s\S]*?#b6c2cc[\s\S]*?grid-template-columns:\s*minmax\(160px,\s*220px\)\s+minmax\(0,\s*1fr\)/i,
      );
      expect(css).toMatch(/\.home-purpose-primary\s*\{[\s\S]*?#0f172a/i);
      expect(css).toMatch(/\.home-purpose-secondary\s*\{[\s\S]*?#64748b/i);
      expect(css).toMatch(
        /\.home-metric-item\s*\+\s*\.home-metric-item\s*\{[\s\S]*?border-left:\s*1px\s+solid[\s\S]*?#b6c2cc/i,
      );
      expect(css).toMatch(
        /@media\s*\(max-width:\s*767px\)[\s\S]*?\.home-metric-item\s*\+\s*\.home-metric-item\s*\{[\s\S]*?border-top:\s*1px\s+solid[\s\S]*?#b6c2cc/i,
      );
      expect(css).toMatch(
        /\.home-solutions-section\s*\{[\s\S]*?min-height:\s*100svh/i,
      );
      expect(css).not.toMatch(/\bflex-grow\b/i);
      expect(css).not.toMatch(/\bgrid-template-rows\b/i);
      expect(css).toMatch(
        /@media\s*\(min-width:\s*900px\)\s+and\s+\(hover:\s*hover\)[\s\S]*?\.home-solution-row[\s\S]*?clip-path:\s*var\(--gpu-slot-clip\)/i,
      );
      expect(css).toMatch(
        /@media\s*\(max-width:\s*899px\)\s*,\s*\(hover:\s*none\)[\s\S]*?\.home-solutions-list\s*\{[\s\S]*?flex-direction:\s*column/i,
      );

      // Sin reglas huérfanas de #ahorro ni #cierre en home.css (Spec 010: RF-20, RF-24)
      expect(css).not.toMatch(/\.home-savings-/);
      expect(css).not.toMatch(/\.home-closing-/);

      // Micro-interacciones hover CTA Spec 015 (220ms cubic-bezier(0.44, 0, 0.56, 1) + translateY(-2px))
      const homeBtnBlock = css.match(/\.home-btn-primary\s*\{[\s\S]*?\}/)?.[0] ?? "";
      expect(homeBtnBlock).toMatch(
        /220ms\s+cubic-bezier\(\s*0\.44\s*,\s*0\s*,\s*0\.56\s*,\s*1\s*\)/i,
      );
      const homeBtnHoverBlock =
        css.match(/\.home-btn-primary:hover\s*\{[\s\S]*?\}/)?.[0] ?? "";
      expect(homeBtnHoverBlock).toMatch(/translateY\(\s*-2px\s*\)/i);
      const homeBtnAquaHoverBlock =
        css.match(/\.home-btn-primary--aqua:hover\s*\{[\s\S]*?\}/)?.[0] ?? "";
      expect(homeBtnAquaHoverBlock).toMatch(/translateY\(\s*-2px\s*\)/i);
      const homeArrowBlock = css.match(/\.home-cta-arrow\s*\{[\s\S]*?\}/)?.[0] ?? "";
      expect(homeArrowBlock).toMatch(
        /220ms\s+cubic-bezier\(\s*0\.44\s*,\s*0\s*,\s*0\.56\s*,\s*1\s*\)/i,
      );

      // Reglas editoriales: sin texto con gradiente, sin kickers en mayúsculas, sin bordes laterales > 1px
      expect(css).not.toMatch(/background-clip:\s*text/i);
      expect(css).not.toMatch(/text-transform:\s*uppercase/i);
      expect(css).not.toMatch(/border-(left|right):\s*([2-9]|\d{2,})px/i);
    });

    it("verifica en los módulos CSS de Inicio (incluidos #postventa, Footer panorámico y reveal.css) los despejes (>=112px / >=96px), 0 colores retirados, las dos únicas excepciones aprobadas de background-clip: text (.oasis-accent y .statement-quote .accent), tipografía global Host Grotesk (0 Platypi) y eliminación definitiva de SavingsVisual, SpotlightCard, Spec 004 y three (Spec 010: RF-1 a RF-25, RNF-1, RNF-5, CL-5)", () => {
      const homeCssPath = path.resolve(process.cwd(), "src/app/home.css");
      const heroCssPath = path.resolve(
        process.cwd(),
        "src/components/hero-section.css",
      );
      const pillarsCssPath = path.resolve(
        process.cwd(),
        "src/components/home-pillars-section.css",
      );
      const resilienceCssPath = path.resolve(
        process.cwd(),
        "src/components/seismic-resilience-section.css",
      );
      const stageCssPath = path.resolve(
        process.cwd(),
        "src/components/seismic-canvas-stage.css",
      );
      const postventaCssPath = path.resolve(
        process.cwd(),
        "src/components/home-postventa-section.css",
      );
      const footerCssPath = path.resolve(
        process.cwd(),
        "src/components/footer.css",
      );
      const revealCssPath = path.resolve(
        process.cwd(),
        "src/components/reveal.css",
      );

      const cssFiles = [
        homeCssPath,
        heroCssPath,
        pillarsCssPath,
        resilienceCssPath,
        stageCssPath,
        postventaCssPath,
        footerCssPath,
        revealCssPath,
      ];

      for (const filePath of cssFiles) {
        expect(fs.existsSync(filePath)).toBe(true);
        const content = fs.readFileSync(filePath, "utf-8");
        expect(findRetiredPaletteMatches(content)).toEqual([]);
        expect(content).not.toMatch(/text-transform:\s*uppercase/i);
        expect(content).not.toMatch(/border-(left|right):\s*([2-9]|\d{2,})px/i);
        expect(content).not.toMatch(/Platypi/i);

        if (filePath === heroCssPath) {
          // Excepción aprobada #1 (Spec 006 RF-4, RNF-3): background-clip: text solo en .hero .oasis-accent
          const oasisRuleMatch = content.match(
            /\.hero\s+\.oasis-accent\s*\{([^}]*)\}/,
          );
          expect(oasisRuleMatch).not.toBeNull();
          expect(oasisRuleMatch![1]).toMatch(
            /linear-gradient\(\s*120deg\s*,\s*#fde68a\s+0%\s*,\s*#fbbf24\s+55%\s*,\s*#f59e0b\s+100%\s*\)/i,
          );
          expect(oasisRuleMatch![1]).toMatch(/background-clip:\s*text/i);

          const withoutOasisRule = content.replace(
            /\.hero\s+\.oasis-accent\s*\{[^}]*\}/g,
            "",
          );
          expect(withoutOasisRule).not.toMatch(/background-clip:\s*text/i);
        } else if (filePath === resilienceCssPath) {
          // Excepción aprobada #2 (Spec 005 RF-19 / Spec 006 RNF-3): background-clip: text solo en .statement-quote .accent
          const accentRuleMatch = content.match(
            /\.statement-quote\s+\.accent\s*\{([^}]*)\}/,
          );
          expect(accentRuleMatch).not.toBeNull();
          expect(accentRuleMatch![1]).toMatch(
            /linear-gradient\(\s*120deg\s*,\s*#b45309\s+0%\s*,\s*#d97706\s+48%\s*,\s*#059669\s+100%\s*\)/i,
          );
          expect(accentRuleMatch![1]).toMatch(/background-clip:\s*text/i);

          const withoutAccentRule = content.replace(
            /\.statement-quote\s+\.accent\s*\{[^}]*\}/g,
            "",
          );
          expect(withoutAccentRule).not.toMatch(/background-clip:\s*text/i);
        } else {
          expect(content).not.toMatch(/background-clip:\s*text/i);
        }
      }

      // Contratos CSS del Footer panorámico estilo Openbrief a ancho completo (RF-23, RNF-1, RNF-5, CL-5)
      const footerCss = fs.readFileSync(footerCssPath, "utf-8");
      expect(footerCss).toMatch(
        /\.sw-footer-surface\s*\{[\s\S]*?max-width:\s*none[\s\S]*?border-radius:\s*0[\s\S]*?background-color:\s*#0c1317/i,
      );
      expect(footerCss).toMatch(
        /\.sw-footer-glass\s*\{[\s\S]*?border-radius:\s*24px[\s\S]*?backdrop-filter:\s*blur\(24px\)/i,
      );
      expect(footerCss).toMatch(
        /@supports\s+not\s*\(backdrop-filter:\s*blur\(1px\)\)[\s\S]*?\.sw-footer-glass/i,
      );
      expect(footerCss).toMatch(
        /\.sw-footer-cta-primary\s*\{[\s\S]*?background-color:\s*#85ced1[\s\S]*?color:\s*#04262b/i,
      );
      expect(footerCss).toMatch(
        /\.sw-footer-wordmark\s*\{[\s\S]*?color:\s*#ffffff/i,
      );
      expect(footerCss).toMatch(
        /@media\s*\(max-width:\s*640px\)[\s\S]*?\.sw-footer-grid\s*\{[\s\S]*?grid-template-columns:\s*1fr/i,
      );

      // Tipografía global Host Grotesk en layout.tsx / globals.css y 0 referencias a Platypi, SavingsVisual o SpotlightCard en src/ (no-tests) y DESIGN.md (RNF-1, RF-20)
      const layoutSource = fs.readFileSync(
        path.resolve(process.cwd(), "src/app/layout.tsx"),
        "utf-8",
      );
      const globalsCss = fs.readFileSync(
        path.resolve(process.cwd(), "src/app/globals.css"),
        "utf-8",
      );
      const designMd = fs.readFileSync(
        path.resolve(process.cwd(), "DESIGN.md"),
        "utf-8",
      );
      expect(layoutSource).toMatch(/import\s+localFont\s+from\s+["']next\/font\/local["']/);
      expect(layoutSource).toMatch(/host-grotesk-latin\.woff2/);
      expect(layoutSource).toMatch(/variable:\s*["']--font-host-grotesk["']/);
      expect(globalsCss).toMatch(/--font-sans:[\s\S]*?var\(--font-host-grotesk\)/);
      expect(globalsCss).toMatch(/--font-display:[\s\S]*?var\(--font-host-grotesk\)/);
      expect(designMd).not.toMatch(/Platypi/i);

      const collectNonTestSrcFiles = (dir: string): string[] => {
        const entries = fs.readdirSync(dir, { withFileTypes: true });
        const results: string[] = [];
        for (const entry of entries) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            if (entry.name === "__tests__") continue;
            results.push(...collectNonTestSrcFiles(full));
          } else if (/\.(ts|tsx|css)$/i.test(entry.name)) {
            results.push(full);
          }
        }
        return results;
      };
      for (const srcFile of collectNonTestSrcFiles(path.resolve(process.cwd(), "src"))) {
        const srcContent = fs.readFileSync(srcFile, "utf-8");
        expect(srcContent, `Platypi residual en ${srcFile}`).not.toMatch(/Platypi/i);
        expect(srcContent, `SavingsVisual residual en ${srcFile}`).not.toMatch(
          /\bSavingsVisual\b/,
        );
        expect(srcContent, `SpotlightCard residual en ${srcFile}`).not.toMatch(
          /\bSpotlightCard\b/,
        );
      }

      // Artefactos exclusivos de Spec 004 y módulos retirados en Spec 010 (RF-20) eliminados
      const removedLegacyPaths = [
        "src/lib/seismic-resilience-data.ts",
        "src/lib/seismic-resilience-logic.ts",
        "src/components/SeismicNeighborhoodScene.tsx",
        "src/components/seismic-neighborhood-scene.css",
        "src/components/BlurText.tsx",
        "src/components/blur-text.css",
        "src/components/StarBorder.tsx",
        "src/components/star-border.css",
        "src/components/SavingsVisual.tsx",
        "src/components/savings-visual.css",
        "src/components/SpotlightCard.tsx",
        "src/components/spotlight-card.css",
        "src/components/__tests__/SavingsVisual.test.tsx",
      ];
      for (const relPath of removedLegacyPaths) {
        expect(fs.existsSync(path.resolve(process.cwd(), relPath))).toBe(false);
      }

      const pkgJson = JSON.parse(
        fs.readFileSync(path.resolve(process.cwd(), "package.json"), "utf-8"),
      ) as {
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
      };
      expect(pkgJson.dependencies?.three).toBeUndefined();
      expect(pkgJson.devDependencies?.["@types/three"]).toBeUndefined();

      const homeCss = fs.readFileSync(homeCssPath, "utf-8");
      const pillarsCss = fs.readFileSync(pillarsCssPath, "utf-8");
      const resilienceCss = fs.readFileSync(resilienceCssPath, "utf-8");

      // Sin override obsoleto de Spec 004 en home.css
      expect(homeCss).not.toMatch(/\.sw-resilience-cta/);

      // Despejes de #pilares y #resiliencia en home.css (>= 112px escritorio, >= 96px tableta/móvil)
      for (const sectionClass of [
        "home-pillars-section",
        "home-resilience-section",
      ]) {
        const desktopMatch = homeCss.match(
          new RegExp(`\\.home-section\\.${sectionClass}\\s*\\{([^}]*)\\}`),
        );
        expect(desktopMatch).not.toBeNull();
        const desktopPad = desktopMatch![1].match(/padding(?:-top)?:\s*(\d+)px/i);
        expect(desktopPad).not.toBeNull();
        expect(Number(desktopPad![1])).toBeGreaterThanOrEqual(112);

        const tabletMatch = homeCss.match(
          new RegExp(
            `@media\\s*\\(max-width:\\s*1023px\\)[\\s\\S]*?\\.home-section\\.${sectionClass}\\s*\\{([^}]*)\\}`,
            "i",
          ),
        );
        expect(tabletMatch).not.toBeNull();
        const tabletPad = tabletMatch![1].match(/padding(?:-top)?:\s*(\d+)px/i);
        expect(tabletPad).not.toBeNull();
        expect(Number(tabletPad![1])).toBeGreaterThanOrEqual(96);

        const mobileMatch = homeCss.match(
          new RegExp(
            `@media\\s*\\(max-width:\\s*480px\\)[\\s\\S]*?\\.home-section\\.${sectionClass}\\s*\\{([^}]*)\\}`,
            "i",
          ),
        );
        expect(mobileMatch).not.toBeNull();
        const mobilePad = mobileMatch![1].match(/padding(?:-top)?:\s*(\d+)px/i);
        expect(mobilePad).not.toBeNull();
        expect(Number(mobilePad![1])).toBeGreaterThanOrEqual(96);
      }

      // Superficies claras #ffffff y banda .statement-band original (#f8fafc, pill #0f172a -> #1e293b, foco #2a7d81)
      expect(pillarsCss).toMatch(/#ffffff/i);
      expect(resilienceCss).toMatch(/#ffffff/i);
      expect(resilienceCss).toMatch(/\.statement-band\s*\{[\s\S]*?#f8fafc/i);
      expect(resilienceCss).toMatch(/\.cta-btn\s*\{[\s\S]*?#0f172a/i);
      expect(resilienceCss).toMatch(/\.cta-btn:hover\s*\{[\s\S]*?#1e293b/i);
      expect(resilienceCss).toMatch(/\.cta-btn:focus-visible\s*\{[\s\S]*?#2a7d81/i);
    });
  });

  describe("cascada descendente estricta Openbrief en secciones de Inicio (Spec 015: RF-5, RF-6, CL-5)", () => {
    it("ordena #proposito (eyebrow texto plano 0ms -> H2 140ms con tope 1090ms -> 3 métricas card 480/620/760ms) preservando HomeMetricCountUp", () => {
      const { container } = render(<HomePage />);
      const purpose = container.querySelector<HTMLElement>("#proposito")!;

      const label = purpose.querySelector<HTMLElement>(".home-purpose-label");
      expect(label).toHaveAttribute("data-reveal-variant", "eyebrow");
      expect(label!.style.getPropertyValue("--sw-reveal-delay")).toBe("");

      const heading = purpose.querySelector<HTMLElement>(
        "#home-purpose-heading",
      )!;
      expect(heading).toHaveAttribute("data-reveal-level", "h2");
      const words = heading.querySelectorAll<HTMLElement>(".sw-reveal-word");
      expect(words.length).toBeGreaterThan(10);
      expect(words[0].style.getPropertyValue("--sw-reveal-delay")).toBe(
        "140ms",
      );
      // Tope determinista <= base (140ms) + 950ms = 1090ms en titulares extensos (RF-5, CL-6)
      for (const word of Array.from(words)) {
        const delayMs = Number.parseInt(
          word.style.getPropertyValue("--sw-reveal-delay"),
          10,
        );
        expect(delayMs).toBeLessThanOrEqual(1090);
      }

      const metrics = purpose.querySelectorAll<HTMLElement>(
        "li.home-metric-item",
      );
      expect(metrics).toHaveLength(3);
      expect(
        Array.from(metrics).map((el) => ({
          variant: el.getAttribute("data-reveal-variant"),
          delay: el.style.getPropertyValue("--sw-reveal-delay"),
        })),
      ).toEqual([
        { variant: "card", delay: "480ms" },
        { variant: "card", delay: "620ms" },
        { variant: "card", delay: "760ms" },
      ]);
    });

    it("ordena #cobertura (H2 0ms -> bajada 300ms text -> CTA 420ms cta -> mapa 480ms card), #soluciones y #beneficios", () => {
      const { container } = render(<HomePage />);

      // #cobertura
      const coverage = container.querySelector<HTMLElement>("#cobertura")!;
      expect(
        coverage
          .querySelector<HTMLElement>(
            '#home-coverage-heading [data-reveal-word-index="0"]',
          )!
          .style.getPropertyValue("--sw-reveal-delay"),
      ).toBe("0ms");

      const coverageSubcopy = coverage.querySelector<HTMLElement>(
        ".home-coverage-subcopy",
      )!;
      expect(coverageSubcopy).toHaveAttribute("data-reveal-variant", "text");
      expect(coverageSubcopy.style.getPropertyValue("--sw-reveal-delay")).toBe(
        "300ms",
      );

      const coverageCtaLink = within(coverage).getByRole("link", {
        name: HOME_COVERAGE.cta.label,
      });
      const coverageCtaReveal =
        coverageCtaLink.closest<HTMLElement>(".sw-scroll-reveal");
      expect(coverageCtaReveal).not.toBeNull();
      expect(coverageCtaReveal).toHaveAttribute("data-reveal-variant", "cta");
      expect(
        coverageCtaReveal!.style.getPropertyValue("--sw-reveal-delay"),
      ).toBe("420ms");

      const coverageMapReveal = coverage.querySelector<HTMLElement>(
        ".home-coverage-map-reveal",
      )!;
      expect(coverageMapReveal).toHaveAttribute("data-reveal-variant", "card");
      expect(
        coverageMapReveal.style.getPropertyValue("--sw-reveal-delay"),
      ).toBe("480ms");

      // #soluciones
      const solutions = container.querySelector<HTMLElement>("#soluciones")!;
      expect(
        solutions
          .querySelector<HTMLElement>(
            '#home-solutions-heading [data-reveal-word-index="0"]',
          )!
          .style.getPropertyValue("--sw-reveal-delay"),
      ).toBe("0ms");
      const solutionsLead = solutions.querySelector<HTMLElement>(".home-lead")!;
      expect(solutionsLead).toHaveAttribute("data-reveal-variant", "text");
      expect(solutionsLead.style.getPropertyValue("--sw-reveal-delay")).toBe(
        "300ms",
      );
      const solutionRows = solutions.querySelectorAll<HTMLElement>(
        ".home-solutions-list > li.sw-scroll-reveal",
      );
      expect(solutionRows).toHaveLength(3);
      expect(
        Array.from(solutionRows).map((el) => ({
          variant: el.getAttribute("data-reveal-variant"),
          delay: el.style.getPropertyValue("--sw-reveal-delay"),
        })),
      ).toEqual([
        { variant: "card", delay: "480ms" },
        { variant: "card", delay: "620ms" },
        { variant: "card", delay: "760ms" },
      ]);

      // #beneficios
      const benefits = container.querySelector<HTMLElement>("#beneficios")!;
      expect(
        benefits
          .querySelector<HTMLElement>(
            '#home-benefits-heading [data-reveal-word-index="0"]',
          )!
          .style.getPropertyValue("--sw-reveal-delay"),
      ).toBe("0ms");
      expect(benefits.querySelector(".home-lead")).toBeNull();
      const benefitCards = benefits.querySelectorAll<HTMLElement>(
        "article.home-benefit-card",
      );
      expect(benefitCards).toHaveLength(3);
      expect(
        Array.from(benefitCards).map((el) => ({
          variant: el.getAttribute("data-reveal-variant"),
          delay: el.style.getPropertyValue("--sw-reveal-delay"),
        })),
      ).toEqual([
        { variant: "card", delay: "480ms" },
        { variant: "card", delay: "620ms" },
        { variant: "card", delay: "760ms" },
      ]);
    });
  });

  describe("Acordeón fotográfico 100 % GPU en #soluciones (Spec 016: RF-1 a RF-10, RF-12 a RF-15, CL-1 a CL-8)", () => {
    it("inicializa el escenario GPU en reposo igualitario con data-gpu-accordion='soluciones', data-expanded-index='none' y variables CSS de getAccordionSlotCssVars", () => {
      const { container } = render(<HomePage />);
      const solutions = container.querySelector<HTMLElement>("#soluciones")!;
      const list = solutions.querySelector<HTMLUListElement>(
        "ul.home-solutions-list",
      )!;
      expect(list).not.toBeNull();
      expect(list).toHaveAttribute("data-gpu-accordion", "soluciones");
      expect(list).toHaveAttribute("data-expanded-index", "none");

      const restSlots = computeAccordionSlots(SOLUTIONS_ACCORDION_CONFIG, null);
      const rowLinks = within(list).getAllByRole("link");
      expect(rowLinks).toHaveLength(3);

      rowLinks.forEach((row, index) => {
        const expectedVars = getAccordionSlotCssVars(restSlots[index]);
        expect(row).toHaveAttribute("data-slot-index", String(index));
        expect(row).toHaveAttribute("data-expanded", "false");
        expect(row).not.toHaveAttribute("data-keyboard-focused");

        for (const [varName, expectedValue] of Object.entries(expectedVars)) {
          expect(row.style.getPropertyValue(varName)).toBe(expectedValue);
        }

        expect(
          row.querySelector(".home-solution-focus-ring"),
        ).toHaveAttribute("aria-hidden", "true");
        expect(row.querySelector(".home-solution-surface")).not.toBeNull();
        expect(
          row.querySelector(".home-solution-content-anchor"),
        ).not.toBeNull();
        expect(
          row.querySelector(".home-solution-active-accent"),
        ).toHaveAttribute("aria-hidden", "true");
      });
    });

    it("mantiene expandedIndex único, conserva estabilidad al cruzar la brecha de 14 px y vuelve a reposo al salir del contenedor (RF-2, RF-3, CL-1)", () => {
      const { container } = render(<HomePage />);
      const list = container.querySelector<HTMLUListElement>(
        "#soluciones ul.home-solutions-list",
      )!;
      const rowLinks = within(list).getAllByRole("link");

      // 1. Entrada de puntero en tarjeta 0 (On-Grid)
      fireEvent.pointerEnter(rowLinks[0], { pointerType: "mouse" });
      expect(list).toHaveAttribute("data-expanded-index", "0");
      expect(rowLinks[0]).toHaveAttribute("data-expanded", "true");
      expect(rowLinks[1]).toHaveAttribute("data-expanded", "false");
      expect(rowLinks[2]).toHaveAttribute("data-expanded", "false");

      const expanded0Slots = computeAccordionSlots(
        SOLUTIONS_ACCORDION_CONFIG,
        0,
      );
      rowLinks.forEach((row, idx) => {
        const vars = getAccordionSlotCssVars(expanded0Slots[idx]);
        expect(row.style.getPropertyValue("--gpu-slot-clip")).toBe(
          vars["--gpu-slot-clip"],
        );
        expect(row.style.getPropertyValue("--gpu-media-x")).toBe(
          vars["--gpu-media-x"],
        );
        expect(row.style.getPropertyValue("--gpu-left-x")).toBe(
          vars["--gpu-left-x"],
        );
      });

      // 2. Cruce de brecha de 14 px: salir de tarjeta 0 hacia el fondo del <ul> NO colapsa a reposo
      fireEvent.pointerLeave(rowLinks[0], {
        pointerType: "mouse",
        relatedTarget: list,
      });
      expect(list).toHaveAttribute("data-expanded-index", "0");
      expect(rowLinks[0]).toHaveAttribute("data-expanded", "true");

      // 3. Entrada directa en tarjeta 2 (Híbrido): transición directa sin solapamiento
      fireEvent.pointerEnter(rowLinks[2], { pointerType: "mouse" });
      expect(list).toHaveAttribute("data-expanded-index", "2");
      expect(rowLinks[0]).toHaveAttribute("data-expanded", "false");
      expect(rowLinks[1]).toHaveAttribute("data-expanded", "false");
      expect(rowLinks[2]).toHaveAttribute("data-expanded", "true");

      const expanded2Slots = computeAccordionSlots(
        SOLUTIONS_ACCORDION_CONFIG,
        2,
      );
      expect(rowLinks[2].style.getPropertyValue("--gpu-slot-clip")).toBe(
        getAccordionSlotCssVars(expanded2Slots[2])["--gpu-slot-clip"],
      );

      // 4. Puntero táctil (pointerType: "touch") no altera el acordeón horizontal
      fireEvent.pointerEnter(rowLinks[1], { pointerType: "touch" });
      expect(list).toHaveAttribute("data-expanded-index", "2");

      // 5. Salir del contenedor completo retorna limpiamente a reposo
      fireEvent.pointerLeave(list, { pointerType: "mouse" });
      expect(list).toHaveAttribute("data-expanded-index", "none");
      expect(rowLinks[2]).toHaveAttribute("data-expanded", "false");
    });

    it("evita solapamiento entre :hover y :focus-visible y limpia foco residual tras clic de ratón o popstate (RF-2, RF-8, CL-2, CL-4)", () => {
      const { container } = render(<HomePage />);
      const list = container.querySelector<HTMLUListElement>(
        "#soluciones ul.home-solutions-list",
      )!;
      const rowLinks = within(list).getAllByRole("link");

      // Foco por teclado (:focus-visible) sobre tarjeta 0
      fireEvent.keyDown(window, { key: "Tab" });
      fireEvent.focus(rowLinks[0]);
      expect(list).toHaveAttribute("data-expanded-index", "0");
      expect(rowLinks[0]).toHaveAttribute("data-expanded", "true");
      expect(rowLinks[0]).toHaveAttribute("data-keyboard-focused", "true");
      expect(rowLinks[0]).toHaveClass("is-keyboard-focused");

      // Mientras tarjeta 0 tiene foco de teclado, el cursor entra en tarjeta 2 -> solo 1 tarjeta expandida (tarjeta 2)
      fireEvent.pointerEnter(rowLinks[2], { pointerType: "mouse" });
      expect(list).toHaveAttribute("data-expanded-index", "2");
      expect(rowLinks[0]).toHaveAttribute("data-expanded", "false");
      expect(rowLinks[2]).toHaveAttribute("data-expanded", "true");

      // Al salir el cursor del contenedor, prevalece el foco de teclado vigente en tarjeta 0
      fireEvent.pointerLeave(list, { pointerType: "mouse" });
      expect(list).toHaveAttribute("data-expanded-index", "0");
      expect(rowLinks[0]).toHaveAttribute("data-expanded", "true");

      // Al perder foco de teclado vuelve a reposo
      fireEvent.blur(rowLinks[0]);
      expect(list).toHaveAttribute("data-expanded-index", "none");
      expect(rowLinks[0]).not.toHaveAttribute("data-keyboard-focused");

      // Clic de ratón (pointerdown -> focus) NO activa estado de foco de teclado ni atasca la tarjeta
      fireEvent.pointerDown(rowLinks[1], { pointerType: "mouse" });
      fireEvent.focus(rowLinks[1]);
      expect(rowLinks[1]).not.toHaveAttribute("data-keyboard-focused");
      expect(list).toHaveAttribute("data-expanded-index", "none");

      // Evento popstate limpia cualquier expansión o foco residual
      fireEvent.keyDown(window, { key: "Tab" });
      fireEvent.focus(rowLinks[1]);
      expect(list).toHaveAttribute("data-expanded-index", "1");
      fireEvent(window, new PopStateEvent("popstate"));
      expect(list).toHaveAttribute("data-expanded-index", "none");
      expect(rowLinks[1]).not.toHaveAttribute("data-keyboard-focused");
    });

    it("mantiene ranuras igualitarias estables bajo prefers-reduced-motion: reduce al hacer hover o foco (RF-14, CL-7)", () => {
      mockReducedMotion(true);
      const { container } = render(<HomePage />);
      const list = container.querySelector<HTMLUListElement>(
        "#soluciones ul.home-solutions-list",
      )!;
      const rowLinks = within(list).getAllByRole("link");
      const restSlots = computeAccordionSlots(SOLUTIONS_ACCORDION_CONFIG, null);

      fireEvent.pointerEnter(rowLinks[1], { pointerType: "mouse" });
      expect(list).toHaveAttribute("data-expanded-index", "1");
      expect(rowLinks[1]).toHaveAttribute("data-expanded", "true");

      // Las ranuras NO cambian de proporción bajo movimiento reducido
      rowLinks.forEach((row, idx) => {
        expect(row.style.getPropertyValue("--gpu-slot-clip")).toBe(
          getAccordionSlotCssVars(restSlots[idx])["--gpu-slot-clip"],
        );
      });
    });

    it("cumple en src/app/home.css el contrato 100 % GPU de #soluciones sin border exterior, sin box-shadow animado, con anillo concéntrico, ScrollReveal vertical-only y fallback táctil/móvil (RF-1, RF-4 a RF-9, RF-12 a RF-14, RNF-1 a RNF-5)", () => {
      const css = fs.readFileSync(
        path.resolve(process.cwd(), "src/app/home.css"),
        "utf-8",
      );

      // Cero animaciones Layout/Paint prohibidas en #soluciones
      expect(css).not.toMatch(/\bflex-grow\b/i);
      expect(css).not.toMatch(/\bgrid-template-rows\b/i);
      expect(css).not.toMatch(
        /\.home-solution-row[\s\S]{0,400}?transition:[^;]*\b(box-shadow|border-color|width|height|flex-grow)\b/i,
      );

      // Tarjeta limpia sin borde exterior ni sombra
      const rowBaseMatch = css.match(/\.home-solution-row\s*\{([^}]*)\}/);
      expect(rowBaseMatch).not.toBeNull();
      expect(rowBaseMatch![1]).toMatch(/border:\s*0\b/i);
      expect(rowBaseMatch![1]).toMatch(/box-shadow:\s*none/i);

      // Escenario GPU en escritorio >= 900px con hover: hover
      const gpuDesktopMatch = css.match(
        /@media\s*\(min-width:\s*900px\)\s+and\s+\(hover:\s*hover\)\s*\{([\s\S]*?)\n\}/,
      );
      expect(gpuDesktopMatch).not.toBeNull();
      const gpuCss = gpuDesktopMatch![1];

      expect(gpuCss).toMatch(/clip-path:\s*var\(--gpu-slot-clip\)/i);
      expect(gpuCss).toMatch(
        /clip-path\s+950ms\s+cubic-bezier\(0\.22,\s*1,\s*0\.36,\s*1\)\s+0ms/i,
      );
      expect(gpuCss).toMatch(
        /transform:\s*translate3d\(var\(--gpu-media-x\),\s*0,\s*0\)/i,
      );
      expect(gpuCss).toMatch(
        /transform:\s*translate3d\(var\(--gpu-left-x\),\s*0,\s*0\)/i,
      );
      expect(gpuCss).toMatch(
        /transform\s+950ms\s+cubic-bezier\(0\.22,\s*1,\s*0\.36,\s*1\)\s+0ms/i,
      );

      // Anillo concéntrico de foco (#2a7d81 + #85ced1 + --gpu-focus-inner-clip) sin recorte
      expect(gpuCss).toMatch(/\.home-solution-focus-ring/);
      expect(gpuCss).toMatch(/clip-path:\s*var\(--gpu-accent-clip\)/i);
      expect(gpuCss).toMatch(/clip-path:\s*var\(--gpu-focus-inner-clip\)/i);
      expect(gpuCss).toMatch(/#2a7d81/i);
      expect(gpuCss).toMatch(/#85ced1/i);

      // Acento interior Aqua Splash y coreografía vertical GPU de detalles (entrada 140-160ms delay / 680-760ms; salida 0ms delay / 320-420ms)
      expect(gpuCss).toMatch(/\.home-solution-active-accent/);
      expect(gpuCss).toMatch(/translate3d\(0,\s*14px,\s*0\)/i);
      expect(gpuCss).toMatch(
        /opacity\s+(?:6[89]\d|7[0-5]\d|760)ms\s+cubic-bezier\(0\.22,\s*1,\s*0\.36,\s*1\)\s+(?:14\d|15\d|160)ms/i,
      );
      expect(gpuCss).toMatch(
        /opacity\s+(?:3[2-9]\d|4[01]\d|420)ms\s+cubic-bezier\(0\.22,\s*1,\s*0\.36,\s*1\)\s+0ms/i,
      );
      expect(gpuCss).toMatch(/translate3d\(2px,\s*-2px,\s*0\)/i);

      // ScrollReveal vertical-only sin scale(...) en capas superpuestas
      const revealHiddenMatch = gpuCss.match(
        /\.home-solution-item\.sw-scroll-reveal\.sw-scroll-reveal--hidden[\s\S]*?\{([^}]*)\}/,
      );
      expect(revealHiddenMatch).not.toBeNull();
      expect(revealHiddenMatch![1]).toMatch(/translate3d\(0,\s*46px,\s*0\)/i);
      expect(revealHiddenMatch![1]).not.toMatch(/scale\(/i);

      // Fallback estático táctil / móvil <= 899px o hover: none
      const touchFallbackMatch = css.match(
        /@media\s*\(max-width:\s*899px\)\s*,\s*\(hover:\s*none\)\s*\{([\s\S]*?)\n\}/,
      );
      expect(touchFallbackMatch).not.toBeNull();
      const touchCss = touchFallbackMatch![1];
      expect(touchCss).toMatch(/flex-direction:\s*column/i);
      expect(touchCss).toMatch(/gap:\s*16px/i);
      expect(touchCss).toMatch(/min-height:\s*270px/i);
      expect(touchCss).toMatch(/clip-path:\s*none/i);

      // Modo reducido sin transiciones y con bloqueo a reposo igualitario
      expect(css).toMatch(/--gpu-rest-slot-clip/);
      expect(findRetiredPaletteMatches(css)).toEqual([]);
      expect(css).not.toMatch(/text-transform:\s*uppercase/i);
    });
  });
});
