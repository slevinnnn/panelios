import fs from "node:fs";
import path from "node:path";
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import NosotrosPage, { metadata } from "@/app/nosotros/page";
import {
  NOSOTROS_HERO,
  NOSOTROS_IMAGE_PATHS,
  NOSOTROS_MANIFESTO,
  NOSOTROS_METADATA,
  NOSOTROS_RESILIENCE,
  NOSOTROS_SPLITS,
} from "@/lib/nosotros-data";
import { findRetiredPaletteMatches } from "@/lib/palette-audit";
import {
  HERO_CASCADE_DELAYS_MS,
  REVEAL_H1_WORD_STAGGER_MS,
} from "@/lib/reveal-logic";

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

const NOSOTROS_FILES = [
  "src/app/nosotros/page.tsx",
  "src/app/nosotros/nosotros.css",
  "src/components/NosotrosHero.tsx",
  "src/components/NosotrosEditorialSections.tsx",
  "src/lib/nosotros-data.ts",
] as const;

beforeEach(() => {
  mockUsePathname.mockReturnValue("/nosotros");
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
  Object.defineProperty(window, "scrollY", {
    writable: true,
    configurable: true,
    value: 0,
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("src/app/nosotros/page.tsx — Página Nosotros editorial arquitectónica", () => {
  it("exporta metadata SEO de Panelios sin referencias a Solar Wave y es Server Component", () => {
    expect(metadata.title).toBe(NOSOTROS_METADATA.title);
    expect(metadata.description).toBe(NOSOTROS_METADATA.description);
    expect(String(metadata.title)).toContain("Panelios");
    expect(String(metadata.title)).not.toMatch(/solar\s*wave/i);

    const pageSource = fs.readFileSync(
      path.resolve(process.cwd(), "src/app/nosotros/page.tsx"),
      "utf-8",
    );
    expect(pageSource).not.toMatch(/^\s*["']use client["']/m);
  });

  it("verifica la existencia en disco de las 5 fotografías locales bajo public/assets/nosotros/*.jpg", () => {
    for (const relPath of Object.values(NOSOTROS_IMAGE_PATHS)) {
      expect(relPath.startsWith("/assets/nosotros/")).toBe(true);
      const absPath = path.resolve(process.cwd(), "public", relPath.slice(1));
      expect(fs.existsSync(absPath), `Falta imagen ${relPath}`).toBe(true);
      expect(fs.statSync(absPath).size).toBeGreaterThan(0);
    }
  });

  it("renderiza las 4 secciones editoriales, las 5 fotografías, el propósito en Santiago, los 2 splits y los 3 hechos reales de respaldo", () => {
    const { container } = render(<NosotrosPage />);

    // Hero oscuro a pantalla completa con cascada Openbrief (620 / 1200 / 1340 ms)
    const hero = container.querySelector<HTMLElement>("[data-nosotros-hero='true']");
    expect(hero).not.toBeNull();
    expect(hero).toHaveAttribute("data-navbar-dark-section", "true");

    const h1 = container.querySelector<HTMLElement>("h1.sw-about-hero-title");
    expect(h1).toHaveAttribute("aria-label", NOSOTROS_HERO.headline);
    const word0 = container.querySelector<HTMLElement>(
      'h1.sw-about-hero-title .sw-reveal-word[data-reveal-word-index="0"]',
    );
    const word1 = container.querySelector<HTMLElement>(
      'h1.sw-about-hero-title .sw-reveal-word[data-reveal-word-index="1"]',
    );
    expect(word0?.style.getPropertyValue("--sw-reveal-delay")).toBe(
      `${HERO_CASCADE_DELAYS_MS.heading}ms`,
    );
    expect(word1?.style.getPropertyValue("--sw-reveal-delay")).toBe(
      `${HERO_CASCADE_DELAYS_MS.heading + REVEAL_H1_WORD_STAGGER_MS}ms`,
    );

    const heroSubtitle = container.querySelector<HTMLElement>(
      "p.sw-about-hero-subtitle",
    );
    expect(heroSubtitle?.style.getPropertyValue("--sw-reveal-delay")).toBe(
      `${HERO_CASCADE_DELAYS_MS.subtitle}ms`,
    );
    expect(heroSubtitle?.textContent).toContain("Panelios nació en Santiago");

    const heroCtaWrap = container.querySelector<HTMLElement>(
      ".sw-about-hero-cta-wrap",
    );
    expect(heroCtaWrap?.style.getPropertyValue("--sw-reveal-delay")).toBe(
      `${HERO_CASCADE_DELAYS_MS.cta}ms`,
    );
    const ctaLink = heroCtaWrap?.querySelector<HTMLAnchorElement>("a");
    expect(ctaLink).toHaveAttribute("href", "/cotizador");

    // Sección 2: Manifiesto de transición energética en Chile + panorámica
    expect(
      container.querySelector("#proposito-nosotros"),
    ).toBeInTheDocument();
    expect(container.textContent).toContain(NOSOTROS_MANIFESTO.eyebrow);
    expect(
      container.querySelector(`img[src="${NOSOTROS_IMAGE_PATHS.transicion}"]`),
    ).toBeInTheDocument();

    // Sección 3: 2 splits alternados (Independencia + Estética)
    const splits = container.querySelectorAll(".sw-about-split-row");
    expect(splits).toHaveLength(2);
    expect(splits[0]).not.toHaveClass("sw-about-split-row--reversed");
    expect(splits[1]).toHaveClass("sw-about-split-row--reversed");
    for (const split of NOSOTROS_SPLITS) {
      expect(container.textContent).toContain(split.eyebrow);
      expect(
        container.querySelector(`img[src="${split.imageSrc}"]`),
      ).toBeInTheDocument();
    }

    // Sección 2 (Quiénes somos) + 3 bloques estilo Rebuild "Our approach"
    expect(container.querySelectorAll(".sw-about-editorial-grid")).toHaveLength(1);
    expect(container.querySelectorAll(".sw-about-section-label")).toHaveLength(1);
    expect(container.querySelectorAll(".sw-about-rebuild-block")).toHaveLength(3);
    expect(container.querySelectorAll(".sw-about-rebuild-kicker")).toHaveLength(3);

    // Sección 4: Bloque oscuro de energía continua + foto ancha + 3 datos reales con count-up
    const resilience = container.querySelector<HTMLElement>(
      "#continuidad-nosotros",
    );
    expect(resilience).toHaveAttribute("data-navbar-dark-section", "true");
    expect(
      resilience?.querySelector(".sw-about-rebuild-frame--wide"),
    ).toBeInTheDocument();
    expect(
      container.querySelector(`img[src="${NOSOTROS_IMAGE_PATHS.respaldo}"]`),
    ).toHaveClass("sw-about-photo--respaldo");
    expect(resilience?.querySelectorAll("[data-countup-stat]")).toHaveLength(3);
    for (const stat of NOSOTROS_RESILIENCE.stats) {
      expect(resilience?.textContent).toContain(stat.value);
      expect(resilience?.textContent).toContain(stat.label);
    }

    // Respaldo visual limpio ante error de imagen Hero
    const heroImg = container.querySelector<HTMLImageElement>(".sw-about-hero-img");
    expect(heroImg).not.toBeNull();
    fireEvent.error(heroImg!);
    expect(
      container.querySelector(".sw-about-hero-media"),
    ).toHaveAttribute("data-image-fallback", "true");

    // 0 menciones a Solar Wave y Footer panorámico intacto
    expect(container.textContent).not.toMatch(/Solar\s*Wave/i);
    expect(screen.getByRole("contentinfo")).toBeInTheDocument();
  });

  it("mantiene 0 colores retirados, 0 URLs externas, 0 text-transform: uppercase y Hero settle 1350ms sin blur", () => {
    for (const relFile of NOSOTROS_FILES) {
      const content = fs.readFileSync(
        path.resolve(process.cwd(), relFile),
        "utf-8",
      );
      expect(findRetiredPaletteMatches(content), relFile).toEqual([]);
      expect(content, relFile).not.toMatch(/https?:\/\/.*\.(jpg|jpeg|png|webp)/i);
      expect(content, relFile).not.toMatch(/Solar\s*Wave/i);
    }

    const css = fs.readFileSync(
      path.resolve(process.cwd(), "src/app/nosotros/nosotros.css"),
      "utf-8",
    );
    expect(css).not.toMatch(/text-transform\s*:\s*uppercase/i);
    expect(css).toContain("swAboutHeroSettle 1350ms cubic-bezier(0.16, 1, 0.3, 1) both");
    expect(css).toContain("opacity: 0.12");
    expect(css).toContain("transform: scale(0.94)");
    expect(css).not.toMatch(/blur\(/i);
    expect(css).toContain("220ms cubic-bezier(0.44, 0, 0.56, 1)");
    expect(css).toContain("max-width: 1080px");
    expect(css).toContain("height: 540px");
    expect(css).toContain("height: 460px");
    expect(css).toContain("border-radius: 12px");
    expect(css).toContain("object-position: 68% center");
  });
});
