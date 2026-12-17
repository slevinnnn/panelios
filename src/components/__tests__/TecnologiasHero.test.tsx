import { readFileSync } from "node:fs";
import path from "node:path";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TecnologiasHero } from "@/components/TecnologiasHero";
import { findRetiredPaletteMatches } from "@/lib/palette-audit";
import {
  HERO_CASCADE_DELAYS_MS,
  REVEAL_H1_WORD_STAGGER_MS,
} from "@/lib/reveal-logic";
import { TECNOLOGIAS_HERO } from "@/lib/tecnologias-data";

function mockMatchMedia(reducedMotion: boolean) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes("prefers-reduced-motion") ? reducedMotion : false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("TecnologiasHero (Spec 013 T4: RF-4, RF-5, RF-6, RNF-1, RNF-3, RNF-6)", () => {
  it("renderiza portada sobre fondo blanco de estudio sin data-navbar-dark-section, sin carrusel y con CTA Cotizar hacia /cotizador", () => {
    mockMatchMedia(false);

    const { container } = render(<TecnologiasHero />);
    const section = container.querySelector<HTMLElement>("section.sw-tech-hero");

    expect(section).not.toBeNull();
    expect(section).not.toHaveAttribute("data-navbar-dark-section");
    expect(section).toHaveAttribute("data-reduced-motion", "false");

    // Fotografía fija única local (0 URLs externas, 0 controles de carrusel)
    const images = container.querySelectorAll("img");
    expect(images).toHaveLength(1);
    expect(images[0]).toHaveAttribute("src", TECNOLOGIAS_HERO.imageSrc);
    expect(images[0]).toHaveAttribute("alt", TECNOLOGIAS_HERO.imageAlt);
    expect(container.querySelector(".slide-controls")).toBeNull();
    expect(container.querySelector(".slide-dots")).toBeNull();
    expect(container.querySelector(".pause-btn")).toBeNull();
    expect(container.querySelector(".hero-scrim")).toBeNull();

    // H1 único con RevealText + bajada editorial + botón Cotizar -> /cotizador
    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading).toHaveTextContent(TECNOLOGIAS_HERO.headline);
    expect(screen.getByText(TECNOLOGIAS_HERO.subtitle)).toBeInTheDocument();

    const cta = screen.getByRole("link", { name: /Cotizar/i });
    expect(cta).toHaveAttribute("href", "/cotizador");
  });

  it("muestra respaldo visual limpio (#f8fafc) cuando la imagen de portada falla al cargar (RNF-6)", () => {
    mockMatchMedia(false);

    const { container } = render(<TecnologiasHero />);
    const img = container.querySelector<HTMLImageElement>("img");
    expect(img).not.toBeNull();

    fireEvent.error(img!);

    const mediaStage = container.querySelector<HTMLElement>("[data-image-fallback]");
    expect(mediaStage).toHaveAttribute("data-image-fallback", "true");
    expect(container.querySelector("img")).toBeNull();
  });

  it("refleja prefers-reduced-motion: reduce en el atributo data-reduced-motion (RNF-3)", () => {
    mockMatchMedia(true);

    const { container } = render(<TecnologiasHero />);
    const section = container.querySelector<HTMLElement>("section.sw-tech-hero");
    expect(section).toHaveAttribute("data-reduced-motion", "true");
  });

  it("cumple la paleta Platino & Aqua Splash, fondo blanco de portada, CTA Aqua Splash y 0 reglas prohibidas", () => {
    const heroTsx = readFileSync(
      path.resolve(__dirname, "../TecnologiasHero.tsx"),
      "utf8",
    );
    const css = readFileSync(
      path.resolve(__dirname, "../tecnologias.css"),
      "utf8",
    );

    expect(findRetiredPaletteMatches(heroTsx)).toEqual([]);
    expect(findRetiredPaletteMatches(css)).toEqual([]);

    for (const source of [heroTsx, css]) {
      const lower = source.toLowerCase();
      expect(lower).not.toContain("#00c2cb");
      expect(lower).not.toContain("#0891b2");
      expect(lower).not.toContain("pylontech");
      expect(lower).not.toMatch(/https?:\/\//);
    }

    expect(css.toLowerCase()).not.toContain("text-transform: uppercase");
    expect(css.toLowerCase()).not.toContain("background-clip: text");

    // Verificación explícita de la decisión aprobada de portada blanca + CTA Aqua Splash
    expect(css).toContain("min-height: 100svh");
    expect(css.toLowerCase()).toContain("#ffffff");
    expect(css.toLowerCase()).toContain("#0b1526");
    expect(css.toLowerCase()).toContain("#475569");
    expect(css.toLowerCase()).toContain("#85ced1");
    expect(css.toLowerCase()).toContain("#9edcdf");
    expect(css.toLowerCase()).toContain("#04262b");
    expect(css).toContain("min-height: 44px");
    expect(css).toContain("prefers-reduced-motion: reduce");
  });

  it("calibración Openbrief (Spec 015 T4: RF-2, RF-8, RF-12, RNF-1, RNF-2): swTechHeroSettle 1350ms sin blur (opacity 0.85->1, scale 0.95->1) y hover CTA 220ms cubic-bezier(0.44, 0, 0.56, 1) + translateY(-2px)", () => {
    const css = readFileSync(
      path.resolve(__dirname, "../tecnologias.css"),
      "utf8",
    );

    // Keyframe swTechHeroSettle: opacity 0.85 -> 1, scale(0.95) -> scale(1), 0 blur, 0 clip-path, 0 opacity: 0
    const keyframeMatch = css.match(
      /@keyframes\s+swTechHeroSettle\s*\{[\s\S]*?\n\}/,
    );
    expect(keyframeMatch).not.toBeNull();
    const keyframeBody = keyframeMatch![0];
    expect(keyframeBody).toContain("opacity: 0.85");
    expect(keyframeBody).toContain("scale(0.95)");
    expect(keyframeBody).toContain("opacity: 1");
    expect(keyframeBody).toContain("scale(1)");
    expect(keyframeBody).not.toMatch(/blur\s*\(/i);
    expect(keyframeBody).not.toMatch(/clip-path/i);
    expect(keyframeBody).not.toMatch(/opacity\s*:\s*0\s*;/);

    // .sw-tech-hero-media usa swTechHeroSettle 1350ms cubic-bezier(0.16, 1, 0.3, 1) both sin opacity: 0
    const mediaBlockMatch = css.match(/\.sw-tech-hero-media\s*\{[^}]*\}/);
    expect(mediaBlockMatch).not.toBeNull();
    expect(mediaBlockMatch![0]).toMatch(
      /animation:\s*swTechHeroSettle\s+1350ms\s+cubic-bezier\(0\.16,\s*1,\s*0\.3,\s*1\)\s+both/,
    );
    expect(mediaBlockMatch![0]).not.toMatch(/opacity\s*:\s*0\b/);

    // Hover de CTAs calibrado a 220ms cubic-bezier(0.44, 0, 0.56, 1) + translateY(-2px) (RF-8)
    for (const selector of [
      "sw-tech-hero-cta",
      "sw-tech-specs-trigger",
      "sw-tech-drawer-cta",
    ]) {
      const baseMatch = css.match(new RegExp(`\\.${selector}\\s*\\{[^}]*\\}`));
      expect(baseMatch, `bloque .${selector} ausente`).not.toBeNull();
      expect(baseMatch![0]).toMatch(
        /220ms\s+cubic-bezier\(0\.44,\s*0,\s*0\.56,\s*1\)/,
      );

      const hoverMatch = css.match(
        new RegExp(`\\.${selector}:hover\\s*\\{[^}]*\\}`),
      );
      expect(hoverMatch, `bloque .${selector}:hover ausente`).not.toBeNull();
      expect(hoverMatch![0]).toContain("translateY(-2px)");
    }

    // Flechas SVG en CTAs con micro-desplazamiento 220ms cubic-bezier(0.44, 0, 0.56, 1)
    for (const selector of ["sw-tech-hero-cta", "sw-tech-specs-trigger"]) {
      const svgMatch = css.match(
        new RegExp(`\\.${selector}\\s+svg\\s*\\{[^}]*\\}`),
      );
      expect(svgMatch, `bloque .${selector} svg ausente`).not.toBeNull();
      expect(svgMatch![0]).toMatch(
        /transform\s+220ms\s+cubic-bezier\(0\.44,\s*0,\s*0\.56,\s*1\)/,
      );

      const svgHoverMatch = css.match(
        new RegExp(`\\.${selector}:hover\\s+svg\\s*\\{[^}]*\\}`),
      );
      expect(
        svgHoverMatch,
        `bloque .${selector}:hover svg ausente`,
      ).not.toBeNull();
      expect(svgHoverMatch![0]).toMatch(/translateX\(/);
    }

    // Reduced motion cubre hero media, CTAs y flechas SVG
    expect(css).toMatch(
      /\.sw-tech-hero\[data-reduced-motion="true"\]\s+\.sw-tech-hero-media/,
    );
    expect(css).toMatch(
      /\.sw-tech-hero\[data-reduced-motion="true"\]\s+\.sw-tech-hero-cta/,
    );
    const reducedMediaMatch = css.match(
      /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*?\n\}/,
    );
    expect(reducedMediaMatch).not.toBeNull();
    expect(reducedMediaMatch![0]).toContain(".sw-tech-hero-media");
    expect(reducedMediaMatch![0]).toContain(".sw-tech-hero-cta");
    expect(reducedMediaMatch![0]).toContain(".sw-tech-hero-cta svg");
    expect(reducedMediaMatch![0]).toContain(".sw-tech-specs-trigger");
    expect(reducedMediaMatch![0]).toContain(".sw-tech-specs-trigger svg");
    expect(reducedMediaMatch![0]).toContain(".sw-tech-drawer-cta");
  });

  it("orquesta la cascada pausada RF-3 en portada clara: H1 (620ms, nivel h1, stagger 70ms) -> subtítulo text (1200ms) -> botón Cotizar cta (1340ms) (Spec 015 T4: RF-3, RF-5)", () => {
    mockMatchMedia(false);

    const { container } = render(<TecnologiasHero />);

    const heading = container.querySelector<HTMLElement>("h1.sw-tech-hero-title");
    const firstWord = heading?.querySelector<HTMLElement>(
      '.sw-reveal-word[data-reveal-word-index="0"]',
    );
    const secondWord = heading?.querySelector<HTMLElement>(
      '.sw-reveal-word[data-reveal-word-index="1"]',
    );
    const subtitle = container.querySelector<HTMLElement>("p.sw-tech-hero-subtitle");
    const ctaWrap = container.querySelector<HTMLElement>(".sw-tech-hero-cta-wrap");

    expect(heading).toHaveClass("sw-reveal-text");
    expect(heading).toHaveAttribute("data-reveal-immediate", "true");
    expect(heading).toHaveAttribute("data-reveal-level", "h1");
    expect(firstWord?.style.getPropertyValue("--sw-reveal-delay")).toBe(
      `${HERO_CASCADE_DELAYS_MS.heading}ms`,
    );
    expect(secondWord?.style.getPropertyValue("--sw-reveal-delay")).toBe(
      `${HERO_CASCADE_DELAYS_MS.heading + REVEAL_H1_WORD_STAGGER_MS}ms`,
    );

    expect(subtitle).toHaveClass("sw-scroll-reveal");
    expect(subtitle).toHaveAttribute("data-reveal-variant", "text");
    expect(subtitle).toHaveAttribute("data-reveal-immediate", "true");
    expect(subtitle?.style.getPropertyValue("--sw-reveal-delay")).toBe(
      `${HERO_CASCADE_DELAYS_MS.subtitle}ms`,
    );

    expect(ctaWrap).toHaveClass("sw-scroll-reveal");
    expect(ctaWrap).toHaveAttribute("data-reveal-variant", "cta");
    expect(ctaWrap).toHaveAttribute("data-reveal-immediate", "true");
    expect(ctaWrap?.style.getPropertyValue("--sw-reveal-delay")).toBe(
      `${HERO_CASCADE_DELAYS_MS.cta}ms`,
    );

    const h1Delay = Number.parseInt(
      firstWord?.style.getPropertyValue("--sw-reveal-delay") ?? "0",
      10,
    );
    const subtitleDelay = Number.parseInt(
      subtitle?.style.getPropertyValue("--sw-reveal-delay") ?? "0",
      10,
    );
    const ctaDelay = Number.parseInt(
      ctaWrap?.style.getPropertyValue("--sw-reveal-delay") ?? "0",
      10,
    );

    expect(h1Delay).toBe(620);
    expect(subtitleDelay).toBe(1200);
    expect(ctaDelay).toBe(1340);
    expect(h1Delay).toBeLessThan(subtitleDelay);
    expect(subtitleDelay).toBeLessThan(ctaDelay);
  });
});
