import fs from "node:fs";
import path from "node:path";
import React from "react";
import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SolucionesPage from "@/app/soluciones/page";
import FinanciamientoPage from "@/app/financiamiento/page";
import NosotrosPage from "@/app/nosotros/page";
import CotizadorPage from "@/app/cotizador/page";
import { AdminLoginForm } from "@/components/AdminLoginForm";
import { findRetiredPaletteMatches } from "@/lib/palette-audit";
import {
  EDITORIAL_ROUTE_DELAYS_MS,
  REVEAL_BLOCK_STAGGER_MS,
  REVEAL_CTA_HOVER_MS,
  REVEAL_H1_WORD_STAGGER_MS,
  REVEAL_HOVER_EASING,
  REVEAL_NAV_HOVER_MS,
} from "@/lib/reveal-logic";

const mockPush = vi.fn();

vi.mock("next/navigation", () => ({
  usePathname: () => "/soluciones",
  useRouter: () => ({
    push: mockPush,
    refresh: vi.fn(),
  }),
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock("next/script", () => ({
  default: ({
    src,
    strategy,
  }: {
    src?: string;
    strategy?: string;
    onLoad?: () => void;
  }) => (
    <div
      data-testid="next-script"
      data-src={src}
      data-strategy={strategy}
      hidden
    />
  ),
}));

function readProjectFile(relativePath: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), relativePath), "utf-8");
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

function makeRect(top: number, height: number, width = 360): DOMRect {
  return {
    top,
    bottom: top + height,
    height,
    width,
    left: 0,
    right: width,
    x: 0,
    y: top,
    toJSON: () => ({}),
  } as DOMRect;
}

describe("Rutas editoriales sin foto Hero, micro-interacciones hover y no-regresión utilitaria (Spec 015 T6 — RF-4, RF-8, RF-9, RF-11, RF-12, RNF-1, RNF-4, CL-3)", () => {
  const originalObserver = window.IntersectionObserver;

  beforeEach(() => {
    mockPush.mockReset();
    Object.defineProperty(window, "innerWidth", {
      writable: true,
      configurable: true,
      value: 1440,
    });
    Object.defineProperty(window, "innerHeight", {
      writable: true,
      configurable: true,
      value: 900,
    });
    Object.defineProperty(window, "scrollY", {
      writable: true,
      configurable: true,
      value: 0,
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
  });

  afterEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(window, "IntersectionObserver", {
      writable: true,
      configurable: true,
      value: originalObserver,
    });
  });

  describe("RF-4 & CL-3: Cascada editorial sin foto Hero (/soluciones, /financiamiento, /nosotros)", () => {
    it("/soluciones aplica EDITORIAL_ROUTE_DELAYS_MS (150ms H1 -> 550ms ficha lateral -> 750/890/1030ms tarjetas) sobre el pliegue y delega a scrollDelayMs=0 bajo el pliegue en móvil 360×640", () => {
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
        () => makeRect(120, 300, 420),
      );

      const { container, unmount } = render(<SolucionesPage />);

      const h1 = container.querySelector<HTMLElement>("h1#soluciones-heading");
      expect(h1).not.toBeNull();
      expect(h1).toHaveAttribute("data-reveal-level", "h1");
      expect(h1).toHaveAttribute("data-reveal-immediate", "true");

      const h1Word0 = container.querySelector<HTMLElement>(
        'h1#soluciones-heading .sw-reveal-word[data-reveal-word-index="0"]',
      );
      const h1Word1 = container.querySelector<HTMLElement>(
        'h1#soluciones-heading .sw-reveal-word[data-reveal-word-index="1"]',
      );
      expect(h1Word0?.style.getPropertyValue("--sw-reveal-delay")).toBe("150ms");
      expect(h1Word1?.style.getPropertyValue("--sw-reveal-delay")).toBe(
        `${EDITORIAL_ROUTE_DELAYS_MS.heading + REVEAL_H1_WORD_STAGGER_MS}ms`,
      );

      const panelWrap = container.querySelector<HTMLElement>(
        ".panel-card-carousel-wrap",
      );
      expect(panelWrap).not.toBeNull();
      expect(panelWrap).toHaveAttribute("data-reveal-variant", "card");
      expect(panelWrap).toHaveAttribute("data-reveal-immediate", "true");
      expect(panelWrap?.style.getPropertyValue("--sw-reveal-delay")).toBe(
        `${EDITORIAL_ROUTE_DELAYS_MS.solucionesPanelCard}ms`,
      );
      expect(panelWrap?.style.getPropertyValue("--sw-reveal-delay")).toBe("550ms");

      const cardWrappers = Array.from(
        container.querySelectorAll<HTMLElement>(".solution-card-reveal"),
      );
      expect(cardWrappers).toHaveLength(3);
      expect(
        cardWrappers.map((el) => el.style.getPropertyValue("--sw-reveal-delay")),
      ).toEqual(["750ms", "890ms", "1030ms"]);
      cardWrappers.forEach((card, index) => {
        expect(card).toHaveAttribute("data-reveal-variant", "card");
        expect(card).toHaveAttribute("data-reveal-immediate", "true");
        expect(card.style.getPropertyValue("--sw-reveal-delay")).toBe(
          `${EDITORIAL_ROUTE_DELAYS_MS.solucionesCards + index * REVEAL_BLOCK_STAGGER_MS}ms`,
        );
      });
      unmount();

      // Móvil 360×640: tarjetas y ficha fuera del pliegue delegan a scroll con scrollDelayMs={0}
      Object.defineProperty(window, "innerWidth", {
        writable: true,
        configurable: true,
        value: 360,
      });
      Object.defineProperty(window, "innerHeight", {
        writable: true,
        configurable: true,
        value: 640,
      });
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
        function mockMobileRect(this: HTMLElement): DOMRect {
          if (this.classList.contains("solution-card-reveal")) {
            return makeRect(820, 260, 328);
          }
          if (this.classList.contains("panel-card-carousel-wrap")) {
            return makeRect(700, 320, 328);
          }
          return makeRect(96, 120, 328);
        },
      );

      const mobile = render(<SolucionesPage />);
      const mobilePanel = mobile.container.querySelector<HTMLElement>(
        ".panel-card-carousel-wrap",
      );
      expect(mobilePanel).toHaveAttribute("data-reveal-state", "hidden");
      expect(mobilePanel?.style.getPropertyValue("--sw-reveal-delay")).toBe("");

      const mobileCards = Array.from(
        mobile.container.querySelectorAll<HTMLElement>(".solution-card-reveal"),
      );
      expect(mobileCards).toHaveLength(3);
      expect(mobileCards[0]).toHaveAttribute("data-reveal-state", "hidden");
      expect(mobileCards[0].style.getPropertyValue("--sw-reveal-delay")).toBe("");
      expect(mobileCards[1].style.getPropertyValue("--sw-reveal-delay")).toBe(
        "140ms",
      );
      expect(mobileCards[2].style.getPropertyValue("--sw-reveal-delay")).toBe(
        "280ms",
      );
      mobile.unmount();
    });

    it.each([
      {
        route: "/financiamiento",
        file: "src/app/financiamiento/page.tsx",
        Component: FinanciamientoPage,
      },
    ])(
      "$route aplica EDITORIAL_ROUTE_DELAYS_MS (150ms H1 -> 730ms subtítulo -> 920/1060/1200ms tarjetas) sobre el pliegue y scrollDelayMs=0 bajo el pliegue en móvil",
      ({ file, Component }) => {
        const source = readProjectFile(file);
        expect(source).not.toMatch(/^\s*["']use client["']/m);
        expect(source).toContain("EDITORIAL_ROUTE_DELAYS_MS");
        expect(source).not.toContain("HERO_CASCADE_DELAYS_MS");

        vi.spyOn(
          HTMLElement.prototype,
          "getBoundingClientRect",
        ).mockImplementation(() => makeRect(120, 260, 420));

        const { container, unmount } = render(<Component />);

        const h1 = container.querySelector<HTMLElement>("h1.subpage-title");
        expect(h1).toHaveAttribute("data-reveal-level", "h1");
        expect(h1).toHaveAttribute("data-reveal-immediate", "true");

        const h1Word0 = container.querySelector<HTMLElement>(
          'h1.subpage-title .sw-reveal-word[data-reveal-word-index="0"]',
        );
        const h1Word1 = container.querySelector<HTMLElement>(
          'h1.subpage-title .sw-reveal-word[data-reveal-word-index="1"]',
        );
        expect(h1Word0?.style.getPropertyValue("--sw-reveal-delay")).toBe("150ms");
        expect(h1Word1?.style.getPropertyValue("--sw-reveal-delay")).toBe("220ms");

        const lead = container.querySelector<HTMLElement>("p.subpage-lead");
        expect(lead).toHaveAttribute("data-reveal-variant", "text");
        expect(lead).toHaveAttribute("data-reveal-immediate", "true");
        expect(lead?.style.getPropertyValue("--sw-reveal-delay")).toBe(
          `${EDITORIAL_ROUTE_DELAYS_MS.subtitle}ms`,
        );
        expect(lead?.style.getPropertyValue("--sw-reveal-delay")).toBe("730ms");

        const cards = Array.from(
          container.querySelectorAll<HTMLElement>("article.cotizador-card"),
        );
        expect(cards).toHaveLength(3);
        expect(
          cards.map((card) => card.style.getPropertyValue("--sw-reveal-delay")),
        ).toEqual(["920ms", "1060ms", "1200ms"]);
        cards.forEach((card, index) => {
          expect(card).toHaveAttribute("data-reveal-variant", "card");
          expect(card).toHaveAttribute("data-reveal-immediate", "true");
          expect(card.style.getPropertyValue("--sw-reveal-delay")).toBe(
            `${EDITORIAL_ROUTE_DELAYS_MS.cards + index * REVEAL_BLOCK_STAGGER_MS}ms`,
          );
        });
        unmount();

        // Móvil 360×640: tarjetas bajo el pliegue usan scrollDelayMs={0} (0 / 140 / 280 ms)
        Object.defineProperty(window, "innerWidth", {
          writable: true,
          configurable: true,
          value: 360,
        });
        Object.defineProperty(window, "innerHeight", {
          writable: true,
          configurable: true,
          value: 640,
        });
        vi.spyOn(
          HTMLElement.prototype,
          "getBoundingClientRect",
        ).mockImplementation(function mockMobileRect(this: HTMLElement): DOMRect {
          const isCard = this.classList.contains("cotizador-card");
          return makeRect(isCard ? 780 : 96, 220, 328);
        });

        const mobile = render(<Component />);
        const mobileCards = Array.from(
          mobile.container.querySelectorAll<HTMLElement>(
            "article.cotizador-card",
          ),
        );
        expect(mobileCards[0]).toHaveAttribute("data-reveal-state", "hidden");
        expect(mobileCards[0].style.getPropertyValue("--sw-reveal-delay")).toBe(
          "",
        );
        expect(mobileCards[1].style.getPropertyValue("--sw-reveal-delay")).toBe(
          "140ms",
        );
        expect(mobileCards[2].style.getPropertyValue("--sw-reveal-delay")).toBe(
          "280ms",
        );
        mobile.unmount();
      },
    );
  });

  describe("RF-8, RF-12, RNF-1 & RNF-4: Micro-interacciones hover 200ms/220ms cubic-bezier(0.44, 0, 0.56, 1) y reduced-motion", () => {
    const hoverEasingEscaped = REVEAL_HOVER_EASING.replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&",
    );

    it("navbar.css alinea .nav-links a y .mobile-drawer a a 200ms y .nav-cta a 220ms + translateY(-2px) respetando prefers-reduced-motion", () => {
      const css = readProjectFile("src/components/navbar.css");

      const navLinksBlock = extractCssBlock(
        css,
        /\.sw-navbar\s+\.nav-links\s+a\s*\{[\s\S]*?\}/,
      );
      expect(navLinksBlock).toMatch(
        new RegExp(`color\\s+${REVEAL_NAV_HOVER_MS}ms\\s+${hoverEasingEscaped}`),
      );

      const mobileLinksBlock = extractCssBlock(
        css,
        /\.sw-navbar\s+\.mobile-drawer\s+a\s*\{[\s\S]*?\}/,
      );
      expect(mobileLinksBlock).toMatch(
        new RegExp(`color\\s+${REVEAL_NAV_HOVER_MS}ms\\s+${hoverEasingEscaped}`),
      );

      const navCtaBlock = extractCssBlock(
        css,
        /\.sw-navbar\s+\.nav-cta\s*\{[\s\S]*?\}/,
      );
      expect(navCtaBlock).toMatch(
        new RegExp(
          `transform\\s+${REVEAL_CTA_HOVER_MS}ms\\s+${hoverEasingEscaped}`,
        ),
      );
      expect(navCtaBlock).toMatch(
        new RegExp(
          `background-color\\s+${REVEAL_CTA_HOVER_MS}ms\\s+${hoverEasingEscaped}`,
        ),
      );

      const navCtaHoverBlock = extractCssBlock(
        css,
        /\.sw-navbar\s+\.nav-cta:hover\s*\{[\s\S]*?\}/,
      );
      expect(navCtaHoverBlock).toMatch(/transform:\s*translateY\(-2px\)/);

      const reducedBlock = extractBalancedMediaBlock(
        css,
        "@media (prefers-reduced-motion: reduce)",
      );
      expect(reducedBlock).toContain(".sw-navbar .nav-links a");
      expect(reducedBlock).toContain(".sw-navbar .nav-cta");
      expect(reducedBlock).toMatch(
        /\.sw-navbar\s+\.nav-cta:hover\s*\{[\s\S]*?transform:\s*none/,
      );
      expect(findRetiredPaletteMatches(css)).toEqual([]);
    });

    it("soluciones.css alinea .solution-selectable-card (y su flecha SVG) a 220ms cubic-bezier(0.44, 0, 0.56, 1) + translateY(-2px), con reduced-motion, paleta válida y cero text-transform: uppercase", () => {
      const css = readProjectFile("src/app/soluciones/soluciones.css");

      const cardBlock = extractCssBlock(
        css,
        /\.solution-selectable-card\s*\{[\s\S]*?\}/,
      );
      expect(cardBlock).toMatch(
        new RegExp(
          `transform\\s+${REVEAL_CTA_HOVER_MS}ms\\s+${hoverEasingEscaped}`,
        ),
      );
      expect(cardBlock).toMatch(
        new RegExp(
          `border-color\\s+${REVEAL_CTA_HOVER_MS}ms\\s+${hoverEasingEscaped}`,
        ),
      );
      expect(cardBlock).toMatch(
        new RegExp(
          `box-shadow\\s+${REVEAL_CTA_HOVER_MS}ms\\s+${hoverEasingEscaped}`,
        ),
      );

      const cardHoverBlock = extractCssBlock(
        css,
        /\.solution-selectable-card:hover\s*\{[\s\S]*?\}/,
      );
      expect(cardHoverBlock).toMatch(/transform:\s*translateY\(-2px\)/);
      expect(cardHoverBlock).toMatch(/border-color:\s*#85ced1/i);

      const cardArrowBlock = extractCssBlock(
        css,
        /\.solution-selectable-card\s+svg\s*\{[\s\S]*?\}/,
      );
      expect(cardArrowBlock).toMatch(
        new RegExp(
          `transform\\s+${REVEAL_CTA_HOVER_MS}ms\\s+${hoverEasingEscaped}`,
        ),
      );
      const cardArrowHoverBlock = extractCssBlock(
        css,
        /\.solution-selectable-card:hover\s+svg\s*\{[\s\S]*?\}/,
      );
      expect(cardArrowHoverBlock).toMatch(/transform:\s*translateX\(3px\)/);

      const reducedBlock = extractBalancedMediaBlock(
        css,
        "@media (prefers-reduced-motion: reduce)",
      );
      expect(reducedBlock).not.toBe("");
      expect(reducedBlock).toContain(".solution-selectable-card");
      expect(reducedBlock).toMatch(/transition:\s*none/);
      expect(reducedBlock).toMatch(/transform:\s*none/);

      expect(css).not.toMatch(/text-transform:\s*uppercase/i);
      expect(findRetiredPaletteMatches(css)).toEqual([]);
    });

    it("globals.css alinea .btn-electric/.btn-amber a 220ms cubic-bezier(0.44, 0, 0.56, 1) + translateY(-2px), con reduced-motion, paleta válida y cero text-transform: uppercase", () => {
      const css = readProjectFile("src/app/globals.css");

      const btnBlock = extractCssBlock(
        css,
        /\.btn-electric\s*,\s*\.btn-amber\s*\{[\s\S]*?\}/,
      );
      expect(btnBlock).toMatch(
        new RegExp(
          `transform\\s+${REVEAL_CTA_HOVER_MS}ms\\s+${hoverEasingEscaped}`,
        ),
      );
      expect(btnBlock).toMatch(
        new RegExp(
          `background-color\\s+${REVEAL_CTA_HOVER_MS}ms\\s+${hoverEasingEscaped}`,
        ),
      );
      expect(btnBlock).toMatch(
        new RegExp(
          `border-color\\s+${REVEAL_CTA_HOVER_MS}ms\\s+${hoverEasingEscaped}`,
        ),
      );

      const btnHoverBlock = extractCssBlock(
        css,
        /\.btn-electric:hover:not\(:disabled\)\s*,\s*\.btn-amber:hover:not\(:disabled\)\s*\{[\s\S]*?\}/,
      );
      expect(btnHoverBlock).toMatch(/transform:\s*translateY\(-2px\)/);

      const reducedBlock = extractBalancedMediaBlock(
        css,
        "@media (prefers-reduced-motion: reduce)",
      );
      expect(reducedBlock).toContain(".btn-electric");
      expect(reducedBlock).toContain(".btn-amber");
      expect(reducedBlock).toMatch(/transform:\s*none/i);

      expect(css).not.toMatch(/text-transform:\s*uppercase/i);
      expect(findRetiredPaletteMatches(css)).toEqual([]);
    });

    it("auditoría transversal RF-8: todos los botones CTA principales del sitio usan 220ms cubic-bezier(0.44, 0, 0.56, 1) y translateY(-2px)", () => {
      const ctaTargets = [
        {
          file: "src/components/hero-section.css",
          selector: /\.hero\s+\.btn-primary\s*\{[\s\S]*?\}/,
          hoverSelector: /\.hero\s+\.btn-primary:hover\s*\{[\s\S]*?\}/,
        },
        {
          file: "src/app/home.css",
          selector: /\.home-btn-primary\s*\{[\s\S]*?\}/,
          hoverSelector: /\.home-btn-primary:hover\s*\{[\s\S]*?\}/,
        },
        {
          file: "src/components/seismic-resilience-section.css",
          selector: /\.cta-btn\s*\{[\s\S]*?\}/,
          hoverSelector: /\.cta-btn:hover\s*\{[\s\S]*?\}/,
        },
        {
          file: "src/components/tecnologias.css",
          selector: /\.sw-tech-hero-cta\s*\{[\s\S]*?\}/,
          hoverSelector: /\.sw-tech-hero-cta:hover\s*\{[\s\S]*?\}/,
        },
        {
          file: "src/components/footer.css",
          selector: /\.sw-footer-cta-primary\s*\{[\s\S]*?\}/,
          hoverSelector: /\.sw-footer-cta-primary:hover\s*\{[\s\S]*?\}/,
        },
      ] as const;

      for (const { file, selector, hoverSelector } of ctaTargets) {
        const css = readProjectFile(file);
        const baseBlock = extractCssBlock(css, selector);
        const hoverBlock = extractCssBlock(css, hoverSelector);
        expect(baseBlock, `${file} base block`).toMatch(
          new RegExp(`${REVEAL_CTA_HOVER_MS}ms\\s+${hoverEasingEscaped}`),
        );
        expect(hoverBlock, `${file} hover block`).toMatch(
          /transform:\s*translateY\(-2px\)/,
        );
      }
    });
  });

  describe("RF-11: No-regresión utilitaria en /cotizador, /ingresar y /administrador", () => {
    it("las rutas y componentes utilitarios no importan ni aplican RevealText, ScrollReveal ni retardos de cascada editorial", () => {
      const utilityFiles = [
        "src/app/cotizador/page.tsx",
        "src/components/CotizadorInteractivo.tsx",
        "src/app/ingresar/page.tsx",
        "src/components/AdminLoginForm.tsx",
        "src/app/administrador/page.tsx",
        "src/components/AdminPanelApp.tsx",
      ];

      for (const file of utilityFiles) {
        const source = readProjectFile(file);
        expect(source, file).not.toMatch(/RevealText|ScrollReveal/);
        expect(source, file).not.toMatch(/reveal-logic|reveal-runtime/);
        expect(source, file).not.toMatch(
          /HERO_CASCADE_DELAYS_MS|EDITORIAL_ROUTE_DELAYS_MS|SECTION_CASCADE_DELAYS_MS/,
        );
        expect(source, file).not.toMatch(/sw-reveal-text|sw-scroll-reveal/);
      }
    });

    it("/cotizador y /ingresar montan de inmediato sin nodos sw-reveal-text ni sw-scroll-reveal", async () => {
      const cotizador = render(await CotizadorPage());
      expect(
        cotizador.container.querySelectorAll(".sw-reveal-text"),
      ).toHaveLength(0);
      expect(
        cotizador.container.querySelectorAll(".sw-scroll-reveal"),
      ).toHaveLength(0);
      expect(
        screen.getByRole("heading", {
          level: 1,
          name: "¿Cuál es tu relación con la propiedad?",
        }),
      ).toBeInTheDocument();
      cotizador.unmount();

      const login = render(<AdminLoginForm />);
      expect(login.container.querySelectorAll(".sw-reveal-text")).toHaveLength(
        0,
      );
      expect(
        login.container.querySelectorAll(".sw-scroll-reveal"),
      ).toHaveLength(0);
      expect(
        screen.getByRole("button", { name: /Ingresar/i }),
      ).toBeInTheDocument();
      login.unmount();
    });
  });
});
