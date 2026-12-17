import fs from "node:fs";
import path from "node:path";
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SolucionesPage from "@/app/soluciones/page";
import OnGridSolutionPage from "@/app/soluciones/on-grid/page";
import OffGridSolutionPage from "@/app/soluciones/off-grid/page";
import HibridoSolutionPage from "@/app/soluciones/hibrido/page";
import CotizadorPage, { metadata as cotizadorMetadata } from "@/app/cotizador/page";
import FinanciamientoPage from "@/app/financiamiento/page";
import NosotrosPage from "@/app/nosotros/page";
import { findRetiredPaletteMatches } from "@/lib/palette-audit";
import {
  EDITORIAL_ROUTE_DELAYS_MS,
  REVEAL_BLOCK_STAGGER_MS,
} from "@/lib/reveal-logic";
import { SOLUTION_KEYS, SOLUTIONS_CATALOG } from "@/lib/solutions-data";

vi.mock("next/navigation", () => ({
  usePathname: () => "/soluciones",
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
  }) => <div data-testid="next-script" data-src={src} data-strategy={strategy} hidden />,
}));

function readProjectFile(relativePath: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), relativePath), "utf-8");
}

function cssBlock(css: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = css.match(new RegExp(`(?:^|\\n)${escaped}\\s*\\{[^}]*\\}`));
  return match ? match[0] : "";
}

describe("Soluciones · Índice catálogo Platino & Aqua Volt (Spec 008 T5 — RF-8, RF-9, RF-20, RNF-1, RNF-3)", () => {
  const css = readProjectFile("src/app/soluciones/soluciones.css");
  const tsx = readProjectFile("src/app/soluciones/page.tsx");

  describe("estilos", () => {
    it("usa fondo claro #ffffff en el contenedor", () => {
      expect(cssBlock(css, ".soluciones-white-shell")).toMatch(
        /background-color:\s*#ffffff/i,
      );
    });

    it("ficha de panel carbono con borde platino 1px y línea superior blanca", () => {
      const block = cssBlock(css, ".panel-showcase-stage");
      expect(block).toMatch(/#0c1317/i);
      expect(block).toMatch(/border:\s*1px solid #b6c2cc/i);
      expect(block).toMatch(/inset 0 1px 0 rgba\(255, 255, 255, 0\.\d+\)/);
      expect(block).toMatch(/height:\s*420px/);
    });

    it("tarjetas enlace carbono #142026, borde platino, sin subrayado y hover aqua #85ced1 (sin .is-selected)", () => {
      const block = cssBlock(css, ".solution-selectable-card");
      expect(block).toMatch(/#142026/i);
      expect(block).toMatch(/1px solid #b6c2cc/i);
      expect(block).toMatch(/inset 0 1px 0 rgba\(255, 255, 255, 0\.\d+\)/);
      expect(block).toMatch(/text-decoration:\s*none/i);
      expect(cssBlock(css, ".solution-selectable-card:hover")).toMatch(
        /#85ced1/i,
      );
      expect(css).not.toContain(".is-selected");
    });

    it("título de tarjeta seleccionable legible sobre carbono (#f8fafc)", () => {
      expect(
        cssBlock(css, ".solution-selectable-card .form-section-title"),
      ).toMatch(/color:\s*#f8fafc/i);
    });

    it("foco visible #85ced1 en tarjetas seleccionables oscuras", () => {
      const block = cssBlock(css, ".solution-selectable-card:focus-visible");
      expect(block).toMatch(/outline:\s*2px solid #85ced1/i);
      expect(block).toMatch(/outline-offset:\s*3px/);
    });

    it("controles sobre claro con borde #64748b y hover #85ced1", () => {
      expect(cssBlock(css, ".panel-side-arrow")).toMatch(/#64748b/i);
      expect(cssBlock(css, ".panel-side-arrow:hover")).toMatch(/#85ced1/i);
    });

    it("retira de soluciones.css las reglas obsoletas .flow-diagram-section, .flow-stage-title y .flow-canvas-grid", () => {
      expect(css).not.toContain(".flow-diagram-section");
      expect(css).not.toContain(".flow-stage-title");
      expect(css).not.toContain(".flow-canvas-grid");
    });

    it("no usa variables heredadas retiradas", () => {
      expect(css).not.toMatch(
        /--accent-amber|--bg-twilight|--ink-dark|--ink-light/,
      );
    });

    it("0 colores retirados en soluciones.css, soluciones/page.tsx y SolutionCanvasStage", () => {
      expect(findRetiredPaletteMatches(css)).toEqual([]);
      expect(findRetiredPaletteMatches(tsx)).toEqual([]);
      expect(
        findRetiredPaletteMatches(
          readProjectFile("src/components/SolutionCanvasStage.tsx"),
        ),
      ).toEqual([]);
      expect(
        findRetiredPaletteMatches(
          readProjectFile("src/components/solution-canvas-stage.css"),
        ),
      ).toEqual([]);
    });

    it("el escenario isométrico 2.5D conserva sus colores semánticos solares, batería, red y falla", () => {
      const stageTsx = readProjectFile("src/components/SolutionCanvasStage.tsx");
      for (const hex of ["#fbbf24", "#10b981", "#34d399", "#38bdf8"]) {
        expect(stageTsx.toLowerCase()).toContain(hex);
      }
    });
  });

  describe("comportamiento preservado e índice /soluciones", () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it("carrusel de 2 paneles: flechas y rotación a los 15 s", () => {
      render(<SolucionesPage />);
      expect(
        screen.getByRole("heading", { name: /Renesola/ }),
      ).toBeInTheDocument();
      fireEvent.click(
        screen.getByRole("button", { name: /Cambiar de panel solar \(siguiente\)/ }),
      );
      expect(
        screen.getByRole("heading", { name: /Jinko All Black 445W/ }),
      ).toBeInTheDocument();
      fireEvent.click(
        screen.getByRole("button", { name: /Cambiar de panel solar \(anterior\)/ }),
      );
      expect(
        screen.getByRole("heading", { name: /Renesola/ }),
      ).toBeInTheDocument();
      act(() => {
        vi.advanceTimersByTime(15000);
      });
      expect(
        screen.getByRole("heading", { name: /Jinko All Black 445W/ }),
      ).toBeInTheDocument();
    });

    it("3 tarjetas <Link> hacia /soluciones/on-grid, /off-grid y /hibrido con 'Explorar solución' + flecha SVG, RevealText/ScrollReveal, 0 '%' en tarjetas y sin .flow-diagram-section ni maqueta 2.5D", () => {
      const { container } = render(<SolucionesPage />);

      expect(container.querySelector("header")).not.toBeNull();
      expect(container.querySelector("footer.sw-footer")).not.toBeNull();
      expect(container.querySelector("main .cta-closing-banner")).toBeNull();

      const h1 = container.querySelector<HTMLElement>("h1#soluciones-heading");
      expect(h1).not.toBeNull();
      expect(h1).toHaveClass("sw-reveal-text");
      expect(h1).toHaveAttribute("data-reveal-immediate", "true");
      expect(h1).toHaveAttribute(
        "aria-label",
        "Soluciones y Tecnologías Solares para Casas Residenciales",
      );
      expect(
        container.querySelectorAll("main .sw-scroll-reveal").length,
      ).toBeGreaterThanOrEqual(3);

      const cards = container.querySelectorAll<HTMLAnchorElement>(
        ".solution-selectable-card",
      );
      expect(cards).toHaveLength(3);

      const expectedHrefs = [
        "/soluciones/on-grid",
        "/soluciones/off-grid",
        "/soluciones/hibrido",
      ];

      cards.forEach((card, index) => {
        const key = SOLUTION_KEYS[index];
        const spec = SOLUTIONS_CATALOG[key];

        expect(card.tagName).toBe("A");
        expect(card).toHaveAttribute("href", expectedHrefs[index]);
        expect(card).not.toHaveAttribute("role", "button");
        expect(card).not.toHaveAttribute("aria-pressed");
        expect(card).not.toHaveClass("is-selected");
        expect(card.textContent).toContain(spec.title);
        expect(card.textContent).toContain("Explorar solución");
        expect(card.textContent).not.toContain("%");
        expect(card.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
      });

      expect(container.querySelector(".flow-diagram-section")).toBeNull();
      expect(container.querySelector("figure.sw-solution-frame")).toBeNull();
      expect(container.querySelector(".flow-svg-container")).toBeNull();
      expect(tsx).not.toContain("SolutionCanvasStage");
      expect(tsx).toContain("@/lib/solutions-data");
    });

    it("las 3 rutas dedicadas renderizan su maqueta isométrica 2.5D limpia <SolutionCanvasStage /> (RF-20)", () => {
      const routeCases = [
        { Page: OnGridSolutionPage, key: "on-grid" },
        { Page: OffGridSolutionPage, key: "off-grid" },
        { Page: HibridoSolutionPage, key: "hibrido" },
      ] as const;

      for (const { Page, key } of routeCases) {
        const { container, unmount } = render(<Page />);
        const stage = container.querySelector("figure.sw-solution-frame");
        expect(stage).not.toBeNull();
        expect(stage).toHaveAttribute("data-solution-stage", key);
        expect(stage?.textContent?.trim()).toBe("");
        expect(stage?.querySelectorAll("button")).toHaveLength(0);
        unmount();
      }
    });
  });
});


describe("Cotizador · Panelios Interactivo 50/50 Split-Screen (Spec 007 — RF-1, RF-2, RF-15, RNF-1)", () => {
  const globalsCss = readProjectFile("src/app/globals.css");
  const cotizadorFiles = [
    "src/app/cotizador/page.tsx",
    "src/app/cotizador/cotizador.css",
    "src/components/CotizadorInteractivo.tsx",
    "src/lib/cotizador-logic.ts",
    "src/lib/cotizador-canvas.ts",
    "src/app/financiamiento/page.tsx",
    "src/app/nosotros/page.tsx",
  ];

  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ quote: { id: "PNL-TEST" } }),
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("0 colores retirados en todos los archivos del nuevo cotizador, Financiamiento y Nosotros", () => {
    for (const file of cotizadorFiles) {
      expect(findRetiredPaletteMatches(readProjectFile(file)), file).toEqual([]);
    }
  });

  it("no usa variables heredadas ni .btn-amber en los archivos del cotizador y subpáginas", () => {
    for (const file of cotizadorFiles) {
      expect(readProjectFile(file), file).not.toMatch(
        /--accent-amber|--bg-twilight|--ink-dark|--ink-light|btn-amber/,
      );
    }
  });

  it("src/app/cotizador/page.tsx es Server Component con metadata literal de RF-2.1 y RoofMapPicker.tsx fue retirado", () => {
    const pageSource = readProjectFile("src/app/cotizador/page.tsx");
    expect(pageSource).not.toMatch(/^\s*["']use client["']/m);
    expect(cotizadorMetadata.title).toBe("PANELIOS — Cotizador Solar Interactivo");
    expect(cotizadorMetadata.description).toBe(
      "Configura tu casa solar Panelios paso a paso con vista 2.5D en vivo, ubicación satelital y cálculo estimado inmediato en CLP.",
    );

    const roofMapPickerPath = path.resolve(
      process.cwd(),
      "src/components/RoofMapPicker.tsx",
    );
    expect(fs.existsSync(roofMapPickerPath)).toBe(false);
    expect(pageSource).not.toContain("RoofMapPicker");
  });

  it("globals.css conserva tokens de base clara para subpáginas y usa overflow-x: clip en body", () => {
    expect(globalsCss).toMatch(/--border-control:\s*#64748b/i);
    expect(globalsCss).toMatch(/--accent-electric:\s*#2a7d81/i);
    expect(cssBlock(globalsCss, ".subpage-shell")).toMatch(/var\(--bg-canvas\)/);
    expect(cssBlock(globalsCss, "body")).toMatch(/overflow-x:\s*clip/i);
  });

  it("renderiza layout split-screen 50/50 encapsulado sin Navbar ni Footer y con lockups PANELIOS hacia /", () => {
    const { container } = render(<CotizadorPage />);

    expect(container.querySelector(".panelios-cotizador-root")).not.toBeNull();
    expect(container.querySelector(".app-shell")).not.toBeNull();
    expect(container.querySelector("aside.house-pane")).not.toBeNull();
    expect(container.querySelector("main.form-pane")).not.toBeNull();
    expect(container.querySelector("canvas#houseCanvas")).not.toBeNull();
    expect(container.querySelector("footer")).toBeNull();
    expect(container.querySelector("nav")).toBeNull();

    const brandLinks = screen.getAllByRole("link", {
      name: /Panelios — Volver al inicio/i,
    });
    expect(brandLinks).toHaveLength(2);
    for (const link of brandLinks) {
      expect(link).toHaveAttribute("href", "/");
      expect(link).toHaveClass("brand-lockup");
    }
  });

  it("recorre los 7 pasos del flujo Panelios: bloqueo arrendatario, 37 comunas, techo, consumo, sistema, estética y resumen final con envío no bloqueante", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ quote: { id: "PNL-1700000001" } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const { container } = render(<CotizadorPage />);
    const nextBtn = container.querySelector<HTMLButtonElement>("#nextBtn")!;
    const backBtn = container.querySelector<HTMLButtonElement>("#backBtn")!;

    // Paso 1: bloqueo arrendatario y desbloqueo como dueño
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "¿Cuál es tu relación con la propiedad?",
      }),
    ).toBeInTheDocument();
    expect(backBtn).toBeDisabled();
    expect(nextBtn).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: /Soy arrendatario\/a/i }));
    expect(container.querySelector("#tenantNotice")).toHaveClass("visible");
    expect(nextBtn).toBeDisabled();

    fireEvent.click(
      screen.getByRole("button", { name: /Soy dueño\/a de la propiedad/i }),
    );
    expect(container.querySelector("#tenantNotice")).not.toHaveClass("visible");
    expect(nextBtn).not.toBeDisabled();

    // Paso 2: ubicación (La Florida inicial con Enel -> permite avanzar)
    fireEvent.click(nextBtn);
    expect(container.querySelector('[data-step="2"]')).toHaveClass("active");
    expect(nextBtn).not.toBeDisabled();

    // Paso 3: material de techo
    fireEvent.click(nextBtn);
    expect(container.querySelector('[data-step="3"]')).toHaveClass("active");
    expect(nextBtn).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: /Teja asfáltica/i }));
    expect(container.querySelector("#stageStatus")?.textContent).toBe(
      "Instalando techo de teja asfáltica",
    );
    expect(nextBtn).not.toBeDisabled();

    // Paso 4: gasto mensual en CLP
    fireEvent.click(nextBtn);
    expect(container.querySelector('[data-step="4"]')).toHaveClass("active");
    expect(nextBtn).toBeDisabled();
    const slider = container.querySelector<HTMLInputElement>("#billSlider")!;
    fireEvent.change(slider, { target: { value: "60000" } });
    expect(nextBtn).not.toBeDisabled();

    // Paso 5: tipo de sistema
    fireEvent.click(nextBtn);
    expect(container.querySelector('[data-step="5"]')).toHaveClass("active");
    expect(nextBtn).toBeDisabled();
    fireEvent.click(container.querySelector<HTMLButtonElement>("#sysOnGrid")!);
    expect(nextBtn).not.toBeDisabled();

    // Paso 6: preferencia estética (subir sobre 5 -> Full Black 445W)
    fireEvent.click(nextBtn);
    expect(container.querySelector('[data-step="6"]')).toHaveClass("active");
    fireEvent.click(container.querySelector<HTMLButtonElement>('[data-aes="8"]')!);
    expect(container.querySelector("#aesBadge")?.textContent).toBe("Full Black 445W");

    // Paso 7: resumen final y envío del formulario
    fireEvent.click(nextBtn);
    expect(container.querySelector('[data-step="7"]')).toHaveClass("active");
    expect(nextBtn).toHaveStyle({ display: "none" });
    expect(backBtn).not.toBeDisabled();
    expect(container.querySelector("#sumTotalCost")?.textContent).toMatch(
      /\$[\d.]+ CLP/,
    );
    expect(container.querySelector("#sumPanelType")?.textContent).toBe(
      "Full Black 445W",
    );

    fireEvent.change(screen.getByLabelText("Tu nombre"), {
      target: { value: "Francisca Soto" },
    });
    fireEvent.change(screen.getByLabelText("WhatsApp / Teléfono"), {
      target: { value: "+56 9 1234 5678" },
    });
    fireEvent.change(
      screen.getByLabelText("Correo para recibir tu cotización formal"),
      {
        target: { value: "francisca@ejemplo.cl" },
      },
    );

    await act(async () => {
      fireEvent.submit(container.querySelector<HTMLFormElement>("#finalForm")!);
    });

    expect(container.querySelector("#sentBanner")).toHaveClass("visible");
    expect(container.querySelector("#submitQuoteBtn")?.textContent).toBe(
      "✓ Solicitud enviada",
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/cotizaciones");
    expect(JSON.parse(String(init.body)).source).toBe(
      "cotizador-interactivo-panelios",
    );
  });
});

describe("Financiamiento y Nosotros · Platino & Aqua Splash y cierre unificado (Spec 010 T7: RF-1, RF-2, RF-22, RF-24)", () => {
  it("Financiamiento: Server Component con RevealText/ScrollReveal, 3 modalidades en tarjetas, sin .cta-closing-banner duplicado y Footer panorámico unificado", () => {
    const finSource = readProjectFile("src/app/financiamiento/page.tsx");
    expect(finSource).not.toMatch(/^\s*["']use client["']/m);

    const { container } = render(<FinanciamientoPage />);
    const main = container.querySelector("main")!;
    const h1 = container.querySelector<HTMLElement>("h1.subpage-title");
    expect(h1).not.toBeNull();
    expect(h1).toHaveClass("sw-reveal-text");
    expect(h1).toHaveAttribute("data-reveal-immediate", "true");
    expect(h1).toHaveAttribute(
      "aria-label",
      "Opciones de Financiamiento para tu Proyecto Solar Residencial",
    );

    const cards = container.querySelectorAll("article.cotizador-card");
    expect(cards).toHaveLength(3);
    cards.forEach((card) => {
      expect(card).toHaveClass("sw-scroll-reveal");
    });

    expect(main.querySelector(".cta-closing-banner")).toBeNull();
    const footer = container.querySelector("footer.sw-footer");
    expect(footer).not.toBeNull();
    expect(
      screen.getByRole("link", { name: /Cotizar mi casa/i }),
    ).toHaveAttribute("href", "/cotizador");
    expect(container.querySelector(".subpage-shell")).not.toBeNull();
  });

  it("Nosotros: Server Component con RevealText/ScrollReveal, 4 secciones editoriales alineadas a las 37 comunas, sin .cta-closing-banner duplicado y Footer panorámico unificado", () => {
    const nosSource = readProjectFile("src/app/nosotros/page.tsx");
    expect(nosSource).not.toMatch(/^\s*["']use client["']/m);

    const { container } = render(<NosotrosPage />);
    const main = container.querySelector("main")!;
    const h1 = container.querySelector<HTMLElement>("h1.sw-about-hero-title");
    expect(h1).not.toBeNull();
    expect(h1).toHaveClass("sw-reveal-text");
    expect(h1).toHaveAttribute("data-reveal-immediate", "true");

    const splits = container.querySelectorAll("article.sw-about-split-row");
    expect(splits).toHaveLength(2);
    const stats = container.querySelectorAll(".sw-about-stat-item");
    expect(stats).toHaveLength(3);
    stats.forEach((stat) => {
      expect(stat).toHaveClass("sw-scroll-reveal");
    });

    expect(main.querySelector(".cta-closing-banner")).toBeNull();

    const pageText = container.textContent ?? "";
    expect(pageText).toContain("37 comunas");
    expect(pageText).not.toMatch(/52\s*comunas/i);
    for (const outsideCommune of ["Chicureo", "Calera de Tango", "Buin", "Talagante"]) {
      expect(pageText).not.toContain(outsideCommune);
    }

    const footer = container.querySelector("footer.sw-footer");
    expect(footer).not.toBeNull();
    const footerText = footer?.textContent ?? "";
    expect(footerText).not.toContain("37 comunas · Santiago");
    expect(footerText).toContain("Empresa");
    expect(footerText).toContain("WhatsApp");
    expect(footerText).toContain("Gmail");
    expect(footerText).toContain("PANELIOS");
    expect(
      screen.getByRole("link", { name: /Cotizar mi casa/i }),
    ).toHaveAttribute("href", "/cotizador");
  });
});

describe("Rebranding integral Panelios y folio PNL- en subpáginas y documentación (Spec 006 T7 / Spec 007 T6 — RF-15, RF-16)", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ quote: { id: "PNL-1700000001" } }),
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("Cotizador usa marca Panelios en lockup, Paso 7 y confirmación sin bloquear si falla /api/cotizaciones, con 0 menciones a Solar Wave ni SW-", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Network error")));

    const { container } = render(<CotizadorPage />);
    const nextBtn = container.querySelector<HTMLButtonElement>("#nextBtn")!;

    expect(container.textContent).toContain("PANELIOS");
    expect(container.textContent).not.toMatch(/Solar\s*Wave/i);
    expect(container.textContent).not.toContain("SW-");

    // Avanzar rápidamente del Paso 1 al Paso 7
    fireEvent.click(
      screen.getByRole("button", { name: /Soy dueño\/a de la propiedad/i }),
    );
    fireEvent.click(nextBtn); // -> Paso 2
    fireEvent.click(nextBtn); // -> Paso 3
    fireEvent.click(screen.getByRole("button", { name: /Teja chilena/i }));
    fireEvent.click(nextBtn); // -> Paso 4
    fireEvent.change(container.querySelector<HTMLInputElement>("#billSlider")!, {
      target: { value: "80000" },
    });
    fireEvent.click(nextBtn); // -> Paso 5
    fireEvent.click(container.querySelector<HTMLButtonElement>("#sysHybrid")!);
    fireEvent.click(nextBtn); // -> Paso 6
    fireEvent.click(nextBtn); // -> Paso 7

    expect(container.textContent).toContain("Tu casa Panelios está lista");
    expect(container.textContent).toContain("Recibir cotización formal de Panelios");
    expect(container.textContent).not.toMatch(/Solar\s*Wave/i);
    expect(container.textContent).not.toContain("SW-");

    fireEvent.change(screen.getByLabelText("Tu nombre"), {
      target: { value: "Diego Pérez" },
    });
    fireEvent.change(screen.getByLabelText("WhatsApp / Teléfono"), {
      target: { value: "+56 9 8765 4321" },
    });
    fireEvent.change(
      screen.getByLabelText("Correo para recibir tu cotización formal"),
      {
        target: { value: "diego@ejemplo.cl" },
      },
    );

    await act(async () => {
      fireEvent.submit(container.querySelector<HTMLFormElement>("#finalForm")!);
    });

    // Confirmación inmediata incluso cuando falla el respaldo en /api/cotizaciones
    expect(container.querySelector("#sentBanner")).toHaveClass("visible");
    expect(container.querySelector("#sentBanner")?.textContent).toContain(
      "Un ingeniero de Panelios revisará la ubicación satelital de tu techo",
    );
    expect(container.querySelector("#submitQuoteBtn")?.textContent).toBe(
      "✓ Solicitud enviada",
    );
    expect(container.textContent).not.toMatch(/Solar\s*Wave/i);
    expect(container.textContent).not.toContain("SW-");
  });

  it("Financiamiento y Nosotros muestran marca Panelios y 0 menciones a Solar Wave", () => {
    const fin = render(<FinanciamientoPage />);
    expect(fin.container.textContent).toContain("factura electrónica emitida por Panelios");
    expect(fin.container.textContent).not.toMatch(/Solar Wave/i);
    fin.unmount();

    const nos = render(<NosotrosPage />);
    expect(nos.container.textContent).toContain("Panelios nació en Santiago");
    expect(
      screen.getByLabelText("Independencia energética y estética arquitectónica"),
    ).toBeInTheDocument();
    expect(nos.container.textContent).not.toMatch(/Solar Wave/i);
    nos.unmount();
  });

  it("archivos fuente de subpáginas, nuevo cotizador, API, DESIGN.md y PRODUCT.md mantienen 0 apariciones de Solar Wave y sin folios SW-", () => {
    const auditedFiles = [
      "src/app/api/cotizaciones/route.ts",
      "src/app/cotizador/page.tsx",
      "src/app/cotizador/cotizador.css",
      "src/components/CotizadorInteractivo.tsx",
      "src/lib/cotizador-logic.ts",
      "src/lib/cotizador-canvas.ts",
      "src/app/financiamiento/page.tsx",
      "src/app/nosotros/page.tsx",
      "src/app/soluciones/page.tsx",
      "DESIGN.md",
      "PRODUCT.md",
    ];

    for (const file of auditedFiles) {
      const content = readProjectFile(file);
      expect(content, file).not.toMatch(/Solar\s*Wave|solar-wave|brand-icon\.png/i);
      expect(content, file).not.toMatch(/`SW-\$\{/);
    }

    const designMd = readProjectFile("DESIGN.md");
    expect(designMd).toMatch(/^name:\s*Panelios$/m);
    expect(designMd).toContain("Spec 007");
    expect(designMd).toContain(".panelios-cotizador-root");
    expect(designMd).toContain("cotizador.css");
    expect(designMd).toContain("cotizador-logic.ts");
    expect(designMd).toContain("cotizador-canvas.ts");
    expect(designMd).toContain("CotizadorInteractivo.tsx");
    expect(designMd).toContain("overflow-x: clip");
    expect(designMd).not.toContain("RoofMapPicker");
    expect(readProjectFile("PRODUCT.md")).toContain("**Nombre de marca:** Panelios.");
  });
});

describe("Cascada inicial RF-1 en /soluciones, /financiamiento y /nosotros (Spec 011 T3: RF-1, RF-3, RF-4, RF-10)", () => {
  const originalObserver = window.IntersectionObserver;

  beforeEach(() => {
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

  function mockRectsInViewport() {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      () =>
        ({
          top: 120,
          bottom: 420,
          height: 300,
          width: 400,
          left: 0,
          right: 400,
          x: 0,
          y: 120,
          toJSON: () => ({}),
        }) as DOMRect,
    );
  }

  it("/soluciones: H1 (150ms) -> ficha de paneles (550ms) -> 3 tarjetas (750ms + 140ms*i) sobre el pliegue, y scrollDelayMs=0 bajo el pliegue en móvil 360px", () => {
    mockRectsInViewport();
    const { container, unmount } = render(<SolucionesPage />);

    const h1FirstWord = container.querySelector<HTMLElement>(
      'h1#soluciones-heading .sw-reveal-word[data-reveal-word-index="0"]',
    );
    expect(h1FirstWord?.style.getPropertyValue("--sw-reveal-delay")).toBe(
      `${EDITORIAL_ROUTE_DELAYS_MS.heading}ms`,
    );

    const panelWrap = container.querySelector<HTMLElement>(
      ".panel-card-carousel-wrap",
    );
    expect(panelWrap).toHaveClass("sw-scroll-reveal");
    expect(panelWrap).toHaveAttribute("data-reveal-variant", "card");
    expect(panelWrap).toHaveAttribute("data-reveal-immediate", "true");
    expect(panelWrap?.style.getPropertyValue("--sw-reveal-delay")).toBe(
      `${EDITORIAL_ROUTE_DELAYS_MS.solucionesPanelCard}ms`,
    );

    const cardWrappers = Array.from(
      container.querySelectorAll<HTMLElement>(".solution-card-reveal"),
    );
    expect(cardWrappers).toHaveLength(3);
    cardWrappers.forEach((card, index) => {
      expect(card).toHaveAttribute("data-reveal-variant", "card");
      expect(card).toHaveAttribute("data-reveal-immediate", "true");
      expect(card.style.getPropertyValue("--sw-reveal-delay")).toBe(
        `${EDITORIAL_ROUTE_DELAYS_MS.solucionesCards + index * REVEAL_BLOCK_STAGGER_MS}ms`,
      );
    });
    unmount();

    // Simular móvil 360px donde las tarjetas quedan debajo del pliegue (rect.top >= 700)
    Object.defineProperty(window, "innerHeight", {
      writable: true,
      configurable: true,
      value: 700,
    });
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      function mockMobileRect(this: HTMLElement): DOMRect {
        const isCard = this.classList.contains("solution-card-reveal");
        const top = isCard ? 850 : 80;
        return {
          top,
          bottom: top + 280,
          height: 280,
          width: 320,
          left: 0,
          right: 320,
          x: 0,
          y: top,
          toJSON: () => ({}),
        } as DOMRect;
      },
    );

    const mobile = render(<SolucionesPage />);
    const mobileCards = Array.from(
      mobile.container.querySelectorAll<HTMLElement>(".solution-card-reveal"),
    );
    expect(mobileCards[0]).toHaveAttribute("data-reveal-state", "hidden");
    expect(mobileCards[0].style.getPropertyValue("--sw-reveal-delay")).toBe("");
    expect(mobileCards[1].style.getPropertyValue("--sw-reveal-delay")).toBe(
      `${REVEAL_BLOCK_STAGGER_MS}ms`,
    );
    expect(mobileCards[2].style.getPropertyValue("--sw-reveal-delay")).toBe(
      `${REVEAL_BLOCK_STAGGER_MS * 2}ms`,
    );
    mobile.unmount();
  });

  it("/financiamiento: H1 (150ms) -> subtítulo text (730ms) -> 3 tarjetas card (920ms + 140ms*i) con fallback scrollDelayMs=0 bajo el pliegue", () => {
    const pages = [{ name: "Financiamiento", Component: FinanciamientoPage }] as const;

    for (const { Component } of pages) {
      mockRectsInViewport();
      const { container, unmount } = render(<Component />);

      const h1FirstWord = container.querySelector<HTMLElement>(
        'h1.subpage-title .sw-reveal-word[data-reveal-word-index="0"]',
      );
      const lead = container.querySelector<HTMLElement>("p.subpage-lead");
      const cards = Array.from(
        container.querySelectorAll<HTMLElement>("article.cotizador-card"),
      );

      expect(h1FirstWord?.style.getPropertyValue("--sw-reveal-delay")).toBe(
        `${EDITORIAL_ROUTE_DELAYS_MS.heading}ms`,
      );
      expect(lead).toHaveAttribute("data-reveal-variant", "text");
      expect(lead).toHaveAttribute("data-reveal-immediate", "true");
      expect(lead?.style.getPropertyValue("--sw-reveal-delay")).toBe(
        `${EDITORIAL_ROUTE_DELAYS_MS.subtitle}ms`,
      );

      expect(cards).toHaveLength(3);
      cards.forEach((card, index) => {
        expect(card).toHaveAttribute("data-reveal-variant", "card");
        expect(card).toHaveAttribute("data-reveal-immediate", "true");
        expect(card.style.getPropertyValue("--sw-reveal-delay")).toBe(
          `${EDITORIAL_ROUTE_DELAYS_MS.cards + index * REVEAL_BLOCK_STAGGER_MS}ms`,
        );
      });
      unmount();

      // Bajo el pliegue (móvil): cae a scroll con scrollDelayMs = 0
      Object.defineProperty(window, "innerHeight", {
        writable: true,
        configurable: true,
        value: 700,
      });
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
        function mockMobileRect(this: HTMLElement): DOMRect {
          const isCard = this.classList.contains("cotizador-card");
          const top = isCard ? 820 : 60;
          return {
            top,
            bottom: top + 240,
            height: 240,
            width: 320,
            left: 0,
            right: 320,
            x: 0,
            y: top,
            toJSON: () => ({}),
          } as DOMRect;
        },
      );

      const mobile = render(<Component />);
      const mobileCards = Array.from(
        mobile.container.querySelectorAll<HTMLElement>("article.cotizador-card"),
      );
      expect(mobileCards[0]).toHaveAttribute("data-reveal-state", "hidden");
      expect(mobileCards[0].style.getPropertyValue("--sw-reveal-delay")).toBe("");
      expect(mobileCards[1].style.getPropertyValue("--sw-reveal-delay")).toBe(
        `${REVEAL_BLOCK_STAGGER_MS}ms`,
      );
      expect(mobileCards[2].style.getPropertyValue("--sw-reveal-delay")).toBe(
        `${REVEAL_BLOCK_STAGGER_MS * 2}ms`,
      );
      mobile.unmount();

      Object.defineProperty(window, "innerHeight", {
        writable: true,
        configurable: true,
        value: 900,
      });
    }
  });
});
