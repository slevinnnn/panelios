import { readFileSync } from "node:fs";
import path from "node:path";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { HomePillarsSection } from "@/components/HomePillarsSection";
import { HOME_PILLARS } from "@/lib/home-data";
import { findRetiredPaletteMatches } from "@/lib/palette-audit";

afterEach(() => {
  cleanup();
});

describe("HomePillarsSection (#pilares — diseño editorial ClearPath + enlaces)", () => {
  it("renderiza la sección raíz #pilares sobre superficie clara sin data-navbar-dark-section ni kicker", () => {
    const { container } = render(<HomePillarsSection />);
    const section = container.querySelector("section#pilares");

    expect(section).not.toBeNull();
    expect(section).toHaveAttribute("data-home-section", "pillars");
    expect(section).toHaveAttribute("aria-labelledby", "pilares-heading");
    expect(section).toHaveClass("home-section", "home-pillars-section");
    expect(section).not.toHaveAttribute("data-navbar-dark-section");

    const heading = screen.getByRole("heading", {
      level: 2,
      name: HOME_PILLARS.heading,
    });
    expect(heading).toHaveAttribute("id", "pilares-heading");
    expect(heading.textContent).toBe("Transforma la energía de tu hogar");

    // Sin h1 ni kicker antes del h2
    expect(container.querySelector("h1")).toBeNull();
    expect(heading.previousElementSibling).toBeNull();
  });

  it("muestra exactamente 4 tarjetas interactivas con títulos, textos cortos, fotos locales alt='', indicador Ver más y enlaces correctos", () => {
    const { container } = render(<HomePillarsSection />);
    const cards = container.querySelectorAll<HTMLElement>(".sw-pillar-card");

    expect(cards).toHaveLength(4);
    expect(container.querySelectorAll("button")).toHaveLength(0);

    const expectedRoutes = [
      { title: "Genera y ahorra", href: "/soluciones/on-grid" },
      { title: "Anclaje antisísmico", href: "/soluciones/hibrido" },
      { title: "Almacenamiento y respaldo", href: "/soluciones/off-grid" },
      { title: "Energía limpia", href: "/tecnologias" },
    ];

    HOME_PILLARS.items.forEach((item, index) => {
      const card = cards[index];
      expect(card).toHaveAttribute("data-pillar-id", item.id);

      const link = card.querySelector<HTMLAnchorElement>("a.sw-pillar-link");
      expect(link).not.toBeNull();
      expect(link).toHaveAttribute("href", expectedRoutes[index].href);

      const media = card.querySelector<HTMLElement>(".sw-pillar-media");
      expect(media).not.toBeNull();
      expect(media).toHaveAttribute("data-image-fallback", "false");

      const img = card.querySelector<HTMLImageElement>("img.sw-pillar-image");
      expect(img).not.toBeNull();
      expect(img).toHaveAttribute("src", item.imageSrc);
      expect(img).toHaveAttribute("alt", "");
      expect(img).toHaveAttribute("loading", "lazy");

      const titleEl = within(card).getByRole("heading", {
        level: 3,
        name: expectedRoutes[index].title,
      });
      expect(titleEl).toHaveClass("sw-pillar-title");

      expect(within(card).getByText(item.description)).toBeInTheDocument();

      const moreWrap = card.querySelector<HTMLElement>(".sw-pillar-more");
      expect(moreWrap).not.toBeNull();
      expect(moreWrap).toHaveAttribute("aria-hidden", "true");
      expect(moreWrap?.textContent).toContain("Ver más");
    });
  });

  it("oculta la imagen rota al dispararse onError y mantiene el respaldo oscuro, título, descripción y enlace intactos", () => {
    const { container } = render(<HomePillarsSection />);
    const cards = container.querySelectorAll<HTMLElement>(".sw-pillar-card");
    const secondCard = cards[1];
    const secondImg = secondCard.querySelector<HTMLImageElement>("img.sw-pillar-image");

    expect(secondImg).not.toBeNull();
    fireEvent.error(secondImg!);

    const secondMedia = secondCard.querySelector<HTMLElement>(".sw-pillar-media");
    expect(secondMedia).toHaveAttribute("data-image-fallback", "true");
    expect(secondCard.querySelector("img.sw-pillar-image")).toBeNull();

    expect(
      within(secondCard).getByRole("heading", {
        level: 3,
        name: HOME_PILLARS.items[1].title,
      }),
    ).toBeInTheDocument();
    expect(
      within(secondCard).getByText(HOME_PILLARS.items[1].description),
    ).toBeInTheDocument();
    expect(
      secondCard.querySelector<HTMLAnchorElement>("a.sw-pillar-link"),
    ).toHaveAttribute("href", "/soluciones/hibrido");

    expect(container.querySelectorAll("img.sw-pillar-image")).toHaveLength(3);
  });

  it("cumple paleta oficial Platino & Aqua Volt, grilla 4/2x2/1, esquinas 12px, hover suave y prefers-reduced-motion", () => {
    const cssPath = path.resolve(__dirname, "../home-pillars-section.css");
    const tsxPath = path.resolve(__dirname, "../HomePillarsSection.tsx");
    const css = readFileSync(cssPath, "utf8");
    const tsx = readFileSync(tsxPath, "utf8");

    expect(findRetiredPaletteMatches(css)).toEqual([]);
    expect(findRetiredPaletteMatches(tsx)).toEqual([]);

    expect(css).not.toMatch(/background-clip\s*:\s*text/i);
    expect(css).not.toMatch(/text-transform\s*:\s*uppercase/i);
    expect(css).not.toMatch(/border-(?:left|right)\s*:\s*(?:[2-9]|\d{2,})px/i);

    expect(css).toMatch(/padding-top\s*:\s*112px/i);
    expect(css).toMatch(/padding-top\s*:\s*96px/i);

    expect(css).toMatch(/repeat\(\s*4\s*,\s*minmax\(0,\s*1fr\)\s*\)/);
    expect(css).toMatch(/repeat\(\s*2\s*,\s*minmax\(0,\s*1fr\)\s*\)/);
    expect(css).toMatch(/@media\s*\(\s*max-width\s*:\s*1023px\s*\)/);
    expect(css).toMatch(/@media\s*\(\s*max-width\s*:\s*767px\s*\)/);

    expect(css).toMatch(/border-radius\s*:\s*12px/);
    expect(css).toMatch(/overflow\s*:\s*hidden/);
    expect(css).toMatch(/scale\(\s*1\.05\s*\)/);
    expect(css).toMatch(/@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/);
  });

  it("orquesta la cascada descendente Openbrief: H2 en 0ms seguido por las 4 tarjetas desde 480ms escalonadas cada 140ms", () => {
    const { container } = render(<HomePillarsSection />);
    const heading = container.querySelector<HTMLElement>("#pilares-heading");
    expect(heading).not.toBeNull();
    expect(heading).toHaveAttribute("data-reveal-level", "h2");

    const firstWord = heading!.querySelector<HTMLElement>(
      '[data-reveal-word-index="0"]',
    );
    expect(firstWord).not.toBeNull();
    expect(firstWord!.style.getPropertyValue("--sw-reveal-delay")).toBe("0ms");

    const cards = container.querySelectorAll<HTMLElement>(".sw-pillar-card");
    expect(cards).toHaveLength(4);

    const expectedDelays = ["480ms", "620ms", "760ms", "900ms"];
    cards.forEach((card, index) => {
      const mediaReveal = card.querySelector<HTMLElement>(
        '.sw-scroll-reveal[data-reveal-variant="card"]',
      );
      expect(mediaReveal).not.toBeNull();
      expect(mediaReveal!.style.getPropertyValue("--sw-reveal-delay")).toBe(
        expectedDelays[index],
      );
    });
  });
});
