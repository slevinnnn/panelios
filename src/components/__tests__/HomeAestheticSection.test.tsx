import fs from "node:fs";
import path from "node:path";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { HomeAestheticSection } from "@/components/HomeAestheticSection";
import { HOME_AESTHETIC } from "@/lib/home-data";
import { findRetiredPaletteMatches } from "@/lib/palette-audit";

afterEach(() => {
  cleanup();
});

describe("HomeAestheticSection (#beneficios — Split Reveal 3D + estilo ClearPath)", () => {
  it("renderiza la sección #beneficios con titular de 2 líneas, párrafo editorial, CTA Conoce nuestra visión hacia /nosotros y las 2 fotografías locales", () => {
    const { container } = render(<HomeAestheticSection />);
    const section = container.querySelector<HTMLElement>("section#beneficios");

    expect(section).not.toBeNull();
    expect(section).toHaveAttribute("data-home-section", "benefits");
    expect(section).toHaveAttribute("aria-labelledby", "home-benefits-heading");
    expect(section).toHaveClass("home-section", "home-section--tinted");
    expect(section).not.toHaveAttribute("data-navbar-dark-section");

    expect(
      within(section!).getByText(HOME_AESTHETIC.leadLabel),
    ).toBeInTheDocument();

    const heading = screen.getByRole("heading", {
      level: 2,
      name: HOME_AESTHETIC.heading,
    });
    expect(heading).toHaveAttribute("id", "home-benefits-heading");
    expect(heading.querySelectorAll(".sw-split-line")).toHaveLength(2);

    expect(
      within(section!).getByText(HOME_AESTHETIC.description),
    ).toBeInTheDocument();

    const cta = within(section!).getByRole("link", {
      name: HOME_AESTHETIC.cta.label,
    });
    expect(cta).toHaveAttribute("href", "/nosotros");
    expect(cta).toHaveClass("sw-aesthetic-cta");

    // Verifica las 2 imágenes editoriales locales y la imagen de portada del Split Reveal
    const imgs = section!.querySelectorAll<HTMLImageElement>("img.sw-aesthetic-img");
    expect(imgs).toHaveLength(2);
    expect(imgs[0]).toHaveAttribute("src", HOME_AESTHETIC.primaryImage.src);
    expect(imgs[1]).toHaveAttribute("src", HOME_AESTHETIC.secondaryImage.src);

    for (const src of [
      HOME_AESTHETIC.splitImage.src,
      HOME_AESTHETIC.primaryImage.src,
      HOME_AESTHETIC.secondaryImage.src,
    ]) {
      expect(fs.existsSync(path.resolve(process.cwd(), `public${src}`))).toBe(
        true,
      );
    }

    // Sin clases eyebrow/kicker ni botones redundantes
    expect(
      section!.querySelector("[class*='kicker'], [class*='eyebrow']"),
    ).toBeNull();
    expect(within(section!).queryAllByRole("button")).toHaveLength(0);
  });

  it("cumple paleta oficial, esquinas redondeadas 16px, tipografía Host Grotesk, perspectiva 3D y prefers-reduced-motion", () => {
    const cssPath = path.resolve(__dirname, "../home-aesthetic-section.css");
    const tsxPath = path.resolve(__dirname, "../HomeAestheticSection.tsx");
    const css = fs.readFileSync(cssPath, "utf8");
    const tsx = fs.readFileSync(tsxPath, "utf8");

    expect(findRetiredPaletteMatches(css)).toEqual([]);
    expect(findRetiredPaletteMatches(tsx)).toEqual([]);

    expect(css).not.toMatch(/background-clip\s*:\s*text/i);
    expect(css).not.toMatch(/text-transform\s*:\s*uppercase/i);
    expect(css).toMatch(/perspective\s*:\s*1600px/);
    expect(css).toMatch(/border-radius\s*:\s*16px/);
    expect(css).toMatch(/padding\s*:\s*112px\s+0/);
    expect(css).toMatch(/padding\s*:\s*96px\s+0/);
    expect(css).toMatch(/@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/);
  });
});
