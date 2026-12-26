import fs from "node:fs";
import path from "node:path";
import React from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SeismicResilienceSection } from "@/components/SeismicResilienceSection";
import {
  HOME_SEISMIC_RESILIENCE,
  findForbiddenHomeTerms,
} from "@/lib/home-data";
import { findRetiredPaletteMatches } from "@/lib/palette-audit";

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

const LEGACY_FORBIDDEN_STRINGS = [
  "BlurText",
  "StarBorder",
  "SeismicNeighborhoodScene",
  "Simular sismo",
  "Energía Solar frente a Energía Sísmica",
] as const;

describe("SeismicResilienceSection (Spec 005 T8: RF-2, RF-4, RF-11 a RF-19, RNF-1 a RNF-3)", () => {
  const originalMatchMedia = window.matchMedia;

  beforeEach(() => {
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
  });

  afterEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: originalMatchMedia,
    });
  });

  it("renderiza <section id='resiliencia' data-home-section='resilience'> sobre superficie clara sin data-navbar-dark-section, sin bg-switcher y sin modal", () => {
    const { container } = render(<SeismicResilienceSection />);

    const section = container.querySelector<HTMLElement>("section#resiliencia");
    expect(section).not.toBeNull();
    expect(section).toHaveAttribute("data-home-section", "resilience");
    expect(section).not.toHaveAttribute("data-navbar-dark-section");
    expect(section).toHaveAttribute("aria-labelledby", "resiliencia-heading");

    // Sin selector de fondo (bg-switcher)
    expect(section!.querySelector(".bg-switcher")).toBeNull();
    expect(screen.queryByRole("button", { name: /blanco/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /gris c[aá]lido/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /grafito/i })).toBeNull();

    // Sin modal ni formulario de cotización incrustado
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(section!.querySelector("form")).toBeNull();
  });

  it("muestra el encabezado <h2> sin kicker encima, el subtítulo exacto, <SeismicCanvasStage /> limpio y 0 botones en toda la sección (RF-11, RF-14, RF-20)", () => {
    const { container } = render(<SeismicResilienceSection />);
    const section = container.querySelector<HTMLElement>("section#resiliencia")!;

    const heading = within(section).getByRole("heading", {
      level: 2,
      name: HOME_SEISMIC_RESILIENCE.heading,
    });
    expect(heading).toHaveAttribute("id", "resiliencia-heading");
    expect(heading).toHaveTextContent(
      "Ingeniería antisísmica sobre tu techo.",
    );
    expect(
      section.querySelector("[class*='kicker'], [class*='eyebrow']"),
    ).toBeNull();

    expect(
      within(section).getByText(
        "Mira en acción nuestro sistema de anclaje Panelios preparado para sismos de gran intensidad y respaldo continuo.",
      ),
    ).toBeInTheDocument();

    // Escenario isométrico 2.5D limpio sin textos ni botones internos
    const stage = section.querySelector<HTMLElement>(".sw-canvas-stage");
    expect(stage).not.toBeNull();
    expect(stage?.textContent?.trim()).toBe("");

    // 0 botones en toda la sección #resiliencia (solo el enlace Solicitar cotización)
    expect(within(section).queryAllByRole("button")).toHaveLength(0);
  });

  it("renderiza la fila .specs-row de 3 especificaciones arquitectónicas con títulos y descripciones exactas (RF-18)", () => {
    const { container } = render(<SeismicResilienceSection />);
    const section = container.querySelector<HTMLElement>("section#resiliencia")!;

    const specsRow = section.querySelector<HTMLElement>(".specs-row");
    expect(specsRow).not.toBeNull();

    const specHeadings = within(specsRow!).getAllByRole("heading", { level: 3 });
    expect(specHeadings).toHaveLength(3);

    expect(HOME_SEISMIC_RESILIENCE.specs).toHaveLength(3);
    HOME_SEISMIC_RESILIENCE.specs.forEach((spec, index) => {
      expect(specHeadings[index]).toHaveTextContent(spec.title);
      expect(within(specsRow!).getByText(spec.description)).toBeInTheDocument();
    });

    expect(specHeadings.map((h) => h.textContent)).toEqual([
      "Anclaje antisísmico",
      "Cambio en milisegundos",
      "Autonomía continua",
    ]);
  });

  it("renderiza la banda .statement-band original con .statement-quote, .accent sobre 'oasis de luz', .cta-btn directo a /cotizador y .cta-note (RF-19)", async () => {
    const user = userEvent.setup();
    const { container } = render(<SeismicResilienceSection />);
    const section = container.querySelector<HTMLElement>("section#resiliencia")!;

    const statementBand = section.querySelector<HTMLElement>(".statement-band");
    expect(statementBand).not.toBeNull();

    const quote = statementBand!.querySelector<HTMLElement>(".statement-quote");
    expect(quote).not.toBeNull();
    expect(quote!.textContent).toContain(
      "Un oasis de luz cuando todo lo demás se apaga.",
    );

    const accentSpan = quote!.querySelector<HTMLElement>(".accent");
    expect(accentSpan).not.toBeNull();
    expect(accentSpan).toHaveTextContent("oasis de luz");

    const ctaLink = within(statementBand!).getByRole("link", {
      name: "Solicitar cotización",
    });
    expect(ctaLink).toHaveClass("cta-btn");
    expect(ctaLink).toHaveAttribute("href", "/cotizador");
    const decorativeArrow = ctaLink.querySelector("[aria-hidden='true']");
    expect(decorativeArrow).not.toBeNull();

    await user.click(ctaLink);
    expect(screen.queryByRole("dialog")).toBeNull();

    const ctaNote = statementBand!.querySelector<HTMLElement>(".cta-note");
    expect(ctaNote).not.toBeNull();
    expect(ctaNote).toHaveTextContent(
      "Evaluación técnica de techo y respaldo solar sin costo.",
    );
  });

  it("elimina artefactos de Spec 004, cumple contratos CSS exactos de .statement-band y mantiene 0 colores retirados (RF-4, RF-19, RNF-1 a RNF-3)", () => {
    const tsxPath = path.resolve(
      process.cwd(),
      "src/components/SeismicResilienceSection.tsx",
    );
    const cssPath = path.resolve(
      process.cwd(),
      "src/components/seismic-resilience-section.css",
    );

    const tsxContent = fs.readFileSync(tsxPath, "utf8");
    const cssContent = fs.readFileSync(cssPath, "utf8");

    for (const forbidden of LEGACY_FORBIDDEN_STRINGS) {
      expect(tsxContent).not.toContain(forbidden);
      expect(cssContent).not.toContain(forbidden);
    }

    expect(
      findForbiddenHomeTerms([
        HOME_SEISMIC_RESILIENCE.heading,
        HOME_SEISMIC_RESILIENCE.subtitle,
        ...HOME_SEISMIC_RESILIENCE.specs.flatMap((s) => [s.title, s.description]),
        HOME_SEISMIC_RESILIENCE.closing.phrase,
        HOME_SEISMIC_RESILIENCE.closing.cta.label,
        HOME_SEISMIC_RESILIENCE.closing.note,
      ]),
    ).toEqual([]);

    expect(findRetiredPaletteMatches(tsxContent)).toEqual([]);
    expect(findRetiredPaletteMatches(cssContent)).toEqual([]);

    // Fondo #ffffff y despeje superior >= 112px escritorio / >= 96px tableta-móvil
    expect(cssContent).toMatch(/background-color:\s*(?:var\(--bg-canvas,\s*)?#ffffff/i);
    expect(cssContent).toMatch(/padding(?:-top)?:\s*112px/i);
    expect(cssContent).toMatch(/padding(?:-top)?:\s*96px/i);

    // Banda .statement-band idéntica al HTML original
    expect(cssContent).toMatch(/\.statement-band[\s\S]*?background(?:-color)?:\s*#f8fafc/i);
    expect(cssContent).toMatch(
      /\.statement-band[\s\S]*?border-top:\s*1px\s+solid\s+rgba\(\s*15,\s*23,\s*42,\s*0\.07\s*\)/i,
    );
    expect(cssContent).toMatch(
      /\.statement-band[\s\S]*?padding:\s*clamp\(\s*110px,\s*17vw,\s*200px\s*\)\s+clamp\(\s*24px,\s*6vw,\s*48px\s*\)/i,
    );

    // .statement-quote y .accent con gradiente original en 'oasis de luz'
    expect(cssContent).toMatch(
      /\.statement-quote[\s\S]*?font-size:\s*clamp\(\s*2\.2rem,\s*5\.4vw,\s*4\.4rem\s*\)/i,
    );
    expect(cssContent).toMatch(
      /\.statement-quote\s+\.accent[\s\S]*?linear-gradient\(\s*120deg,\s*#b45309\s+0%,\s*#d97706\s+48%,\s*#059669\s+100%\s*\)/i,
    );
    expect(cssContent).toMatch(
      /\.statement-quote\s+\.accent[\s\S]*?background-clip:\s*text/i,
    );
    expect(cssContent).toMatch(
      /\.statement-quote\s+\.accent[\s\S]*?color:\s*transparent/i,
    );

    // Botón pill .cta-btn exacto y micro-interacción hover Spec 015 (220ms cubic-bezier(0.44, 0, 0.56, 1) + translateY(-2px))
    const ctaBtnBlock =
      cssContent.match(/\.cta-btn\s*\{[\s\S]*?\}/)?.[0] ?? "";
    expect(ctaBtnBlock).toMatch(/background(?:-color)?:\s*#0f172a/i);
    expect(ctaBtnBlock).toMatch(/color:\s*#ffffff/i);
    expect(ctaBtnBlock).toMatch(/border-radius:\s*999px/i);
    expect(ctaBtnBlock).toMatch(/min-height:\s*44px/i);
    expect(ctaBtnBlock).toMatch(
      /220ms\s+cubic-bezier\(\s*0\.44\s*,\s*0\s*,\s*0\.56\s*,\s*1\s*\)/i,
    );
    const ctaBtnHoverBlock =
      cssContent.match(/\.cta-btn:hover\s*\{[\s\S]*?\}/)?.[0] ?? "";
    expect(ctaBtnHoverBlock).toMatch(/background(?:-color)?:\s*#1e293b/i);
    expect(ctaBtnHoverBlock).toMatch(/translateY\(\s*-2px\s*\)/i);
    expect(cssContent).toMatch(
      /\.cta-btn:focus-visible[\s\S]*?outline:\s*2px\s+solid\s+#2a7d81/i,
    );
    const ctaBtnArrowBlock =
      cssContent.match(/\.cta-btn-arrow\s*\{[\s\S]*?\}/)?.[0] ?? "";
    expect(ctaBtnArrowBlock).toMatch(
      /220ms\s+cubic-bezier\(\s*0\.44\s*,\s*0\s*,\s*0\.56\s*,\s*1\s*\)/i,
    );

    expect(cssContent).not.toMatch(/text-transform:\s*uppercase/i);
  });

  it("orquesta la cascada descendente Openbrief preservando el acento sólido #2a7d81 en antisísmica y .accent en oasis de luz (Spec 015: RF-5, RF-6)", () => {
    const { container } = render(<SeismicResilienceSection />);
    const section = container.querySelector<HTMLElement>("section#resiliencia")!;

    const heading = section.querySelector<HTMLElement>("#resiliencia-heading")!;
    expect(heading).toHaveAttribute("data-reveal-level", "h2");
    const firstHeadingWord = heading.querySelector<HTMLElement>(
      '[data-reveal-word-index="0"]',
    );
    expect(firstHeadingWord!.style.getPropertyValue("--sw-reveal-delay")).toBe(
      "0ms",
    );

    const accentWord = heading.querySelector<HTMLElement>(
      ".sw-resilience-accent",
    );
    expect(accentWord).not.toBeNull();
    expect(accentWord).toHaveTextContent("antisísmica");
    expect(accentWord).toHaveAttribute("data-seismic-lock", "true");
    expect(
      accentWord!.querySelector(".sw-resilience-lock-bar"),
    ).not.toBeNull();
    expect(
      accentWord!.querySelectorAll("[data-seismic-screw]"),
    ).toHaveLength(4);
    expect(
      accentWord!.querySelectorAll(".sw-resilience-screw-thread"),
    ).toHaveLength(4);
    expect(
      accentWord!.querySelectorAll(".sw-resilience-bolt-led"),
    ).toHaveLength(4);
    expect(
      accentWord!.querySelectorAll(".sw-resilience-bolt-ripple"),
    ).toHaveLength(4);
    expect(
      accentWord!.querySelectorAll(".sw-resilience-bolt-casquillo"),
    ).toHaveLength(4);
    expect(
      accentWord!.querySelectorAll("[data-seismic-char-index]"),
    ).toHaveLength("antisísmica".length);

    const divider = section.querySelector<HTMLElement>(
      '[data-seismic-divider="true"]',
    );
    expect(divider).not.toBeNull();
    expect(divider).toHaveAttribute("aria-hidden", "true");
    expect(
      divider!.querySelector("path.sw-resilience-divider-trace"),
    ).not.toBeNull();

    const subtitle = section.querySelector<HTMLElement>(
      "p.sw-resilience-subtitle",
    );
    expect(subtitle).toHaveAttribute("data-reveal-variant", "text");
    expect(subtitle!.style.getPropertyValue("--sw-reveal-delay")).toBe("300ms");

    const stage = section.querySelector<HTMLElement>(".sw-resilience-stage");
    expect(stage).toHaveAttribute("data-reveal-variant", "card");
    expect(stage!.style.getPropertyValue("--sw-reveal-delay")).toBe("480ms");

    // Fila independiente de 3 especificaciones: 0ms (sin variable inline), 140ms, 280ms
    const specItems = section.querySelectorAll<HTMLLIElement>(
      ".sw-resilience-spec",
    );
    expect(specItems).toHaveLength(3);
    const expectedSpecDelays = ["", "140ms", "280ms"];
    specItems.forEach((li, index) => {
      const titleReveal = li.querySelector<HTMLElement>(
        '.sw-scroll-reveal[data-reveal-variant="card"]',
      );
      const descReveal = li.querySelector<HTMLElement>(
        'p.sw-resilience-spec-desc.sw-scroll-reveal[data-reveal-variant="text"]',
      );
      expect(titleReveal).not.toBeNull();
      expect(descReveal).not.toBeNull();
      expect(titleReveal!.style.getPropertyValue("--sw-reveal-delay")).toBe(
        expectedSpecDelays[index],
      );
      expect(descReveal!.style.getPropertyValue("--sw-reveal-delay")).toBe(
        expectedSpecDelays[index],
      );
    });

    // Banda final: quote (0ms) -> CTA (420ms, cta) -> nota (480ms, text)
    const statementBand = section.querySelector<HTMLElement>(".statement-band")!;
    const quoteFirstWord = statementBand.querySelector<HTMLElement>(
      '.statement-quote [data-reveal-word-index="0"]',
    );
    expect(quoteFirstWord!.style.getPropertyValue("--sw-reveal-delay")).toBe(
      "0ms",
    );
    expect(
      statementBand.querySelector<HTMLElement>(".statement-quote .accent"),
    ).toHaveTextContent("oasis de luz");

    const ctaReveal = statementBand.querySelector<HTMLElement>(
      '.sw-scroll-reveal[data-reveal-variant="cta"]',
    );
    expect(ctaReveal).not.toBeNull();
    expect(ctaReveal!.style.getPropertyValue("--sw-reveal-delay")).toBe(
      "420ms",
    );

    const noteReveal = statementBand.querySelector<HTMLElement>("p.cta-note");
    expect(noteReveal).toHaveAttribute("data-reveal-variant", "text");
    expect(noteReveal!.style.getPropertyValue("--sw-reveal-delay")).toBe(
      "480ms",
    );
  });
});
