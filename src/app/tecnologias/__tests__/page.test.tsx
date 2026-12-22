import fs from "node:fs";
import path from "node:path";
import React from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import TecnologiasPage, { metadata } from "@/app/tecnologias/page";
import { FOOTER_NAV_LINKS, FOOTER_SOLUTION_LINKS } from "@/lib/footer-data";
import { findRetiredPaletteMatches } from "@/lib/palette-audit";
import {
  TECH_CATALOG,
  TECH_IMAGE_PATHS,
  TECH_TAB_KEYS,
  TECNOLOGIAS_HERO,
  TECNOLOGIAS_METADATA,
} from "@/lib/tecnologias-data";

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

function createMockCanvas2DContext(): CanvasRenderingContext2D {
  return {
    save: vi.fn(),
    restore: vi.fn(),
    scale: vi.fn(),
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
    setLineDash: vi.fn(),
    fillText: vi.fn(),
    measureText: vi.fn(() => ({ width: 48 })),
    createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
    createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    lineCap: "butt",
    lineJoin: "miter",
    font: "",
    textAlign: "left",
    textBaseline: "alphabetic",
    shadowColor: "",
    shadowBlur: 0,
    globalAlpha: 1,
  } as unknown as CanvasRenderingContext2D;
}

const TECNOLOGIAS_MODULE_FILES = [
  "src/app/tecnologias/page.tsx",
  "src/components/TecnologiasHero.tsx",
  "src/components/TecnologiasLab.tsx",
  "src/components/TecnologiasCanvas25D.tsx",
  "src/components/WinterRainOverlay.tsx",
  "src/components/tecnologias.css",
  "src/lib/tecnologias-data.ts",
  "src/lib/tecnologias-logic.ts",
] as const;

let originalGetContext: typeof HTMLCanvasElement.prototype.getContext;

beforeEach(() => {
  mockUsePathname.mockReturnValue("/tecnologias");
  originalGetContext = HTMLCanvasElement.prototype.getContext;
  const mockCtx = createMockCanvas2DContext();
  HTMLCanvasElement.prototype.getContext = vi.fn(
    () => mockCtx,
  ) as unknown as typeof HTMLCanvasElement.prototype.getContext;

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

  vi.spyOn(window, "requestAnimationFrame").mockImplementation(() => 1);
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
  document.body.style.overflow = "";
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  HTMLCanvasElement.prototype.getContext = originalGetContext;
  document.body.style.overflow = "";
});

describe("src/app/tecnologias/page.tsx — Ruta pública /tecnologias e integración completa (Spec 013 T5)", () => {
  it("exporta metadata SEO de Panelios sin referencias a Solar Wave ni Pylontech y es un Server Component (RF-1, RF-9)", () => {
    expect(metadata).toBeDefined();
    expect(metadata.title).toBe(TECNOLOGIAS_METADATA.title);
    expect(metadata.description).toBe(TECNOLOGIAS_METADATA.description);
    expect(String(metadata.title)).toContain("Panelios");
    expect(String(metadata.description)).toContain("Panelios");
    expect(String(metadata.title)).not.toMatch(/solar\s*wave/i);
    expect(String(metadata.description)).not.toMatch(/solar\s*wave/i);
    expect(String(metadata.title)).not.toMatch(/pylontech/i);
    expect(String(metadata.description)).not.toMatch(/pylontech/i);

    const pageSource = fs.readFileSync(
      path.resolve(process.cwd(), "src/app/tecnologias/page.tsx"),
      "utf-8",
    );
    expect(pageSource).not.toMatch(/["']use client["']/);
  });

  it("verifica la existencia física en disco de las 5 imágenes locales aprobadas en public/assets/tecnologias/*.jpg con tamaño > 0 (RF-5)", () => {
    const expectedFiles = [
      "/assets/tecnologias/hero.jpg",
      "/assets/tecnologias/panel-585w.jpg",
      "/assets/tecnologias/inversor-huawei.jpg",
      "/assets/tecnologias/bateria-huawei.jpg",
      "/assets/tecnologias/anclaje-panelios.jpg",
    ] as const;

    expect(Object.values(TECH_IMAGE_PATHS)).toEqual(expectedFiles);

    for (const relPath of expectedFiles) {
      const diskPath = path.resolve(process.cwd(), `public${relPath}`);
      expect(fs.existsSync(diskPath)).toBe(true);
      expect(fs.statSync(diskPath).size).toBeGreaterThan(0);
    }
  });

  it("renderiza landmarks únicos (<header> banner, <h1>, <main>, <footer> dark-section intacto), .has-site-footer y Navbar en light-surface con aria-current='page' en Tecnologías (RF-1 a RF-6)", () => {
    const { container } = render(<TecnologiasPage />);

    // Contenedor raíz coherente con rutas públicas con Footer
    const shell = container.querySelector<HTMLElement>(".has-site-footer");
    expect(shell).not.toBeNull();

    // 1 único <header> en todo el documento y 1 único landmark banner (Navbar)
    expect(container.querySelectorAll("header")).toHaveLength(1);
    const topLevelBanners = Array.from(
      container.querySelectorAll<HTMLElement>("header, [role='banner']"),
    ).filter(
      (el) =>
        el.getAttribute("role") === "banner" ||
        !el.closest("main, section, article, aside, nav"),
    );
    expect(topLevelBanners).toHaveLength(1);
    expect(screen.getAllByRole("banner")).toHaveLength(1);

    const navbar = topLevelBanners[0];
    expect(navbar).toHaveClass("sw-navbar");
    expect(navbar).toHaveAttribute("data-surface", "light-surface");
    expect(navbar).toHaveAttribute("data-pill", "true");

    // Enlace «Tecnologías» activo en Navbar con aria-current="page" y sin «Ingresar»
    const desktopNav = within(navbar).getByRole("navigation", {
      name: /Navegación principal/i,
    });
    const techLink = within(desktopNav).getByRole("link", {
      name: "Tecnologías",
    });
    expect(techLink).toHaveAttribute("href", "/tecnologias");
    expect(techLink).toHaveAttribute("aria-current", "page");
    expect(techLink).toHaveClass("is-active");
    expect(within(navbar).queryByRole("link", { name: "Ingresar" })).toBeNull();

    // 1 único <main>
    const mains = container.querySelectorAll("main");
    expect(mains).toHaveLength(1);
    const main = mains[0];

    // 1 único <h1> dentro del Hero de <main>
    const headings1 = screen.getAllByRole("heading", { level: 1 });
    expect(headings1).toHaveLength(1);
    expect(headings1[0]).toHaveTextContent(TECNOLOGIAS_HERO.headline);
    expect(main.contains(headings1[0])).toBe(true);

    // 1 único <footer> panorámico fuera de <main>, con data-navbar-dark-section="true" y enlaces intactos
    const footers = container.querySelectorAll("footer");
    expect(footers).toHaveLength(1);
    const footer = footers[0];
    expect(footer).toHaveClass("sw-footer");
    expect(footer).toHaveAttribute("data-navbar-dark-section", "true");
    expect(footer.closest("main")).toBeNull();

    const empresaNav = within(footer).getByRole("navigation", {
      name: /Empresa en el pie de página/i,
    });
    const empresaLinks = within(empresaNav).getAllByRole("link");
    expect(
      empresaLinks.map((link) => ({
        label: link.textContent?.trim(),
        href: link.getAttribute("href"),
      })),
    ).toEqual(
      FOOTER_NAV_LINKS.map((item) => ({ label: item.label, href: item.href })),
    );
    expect(
      within(empresaNav).queryByRole("link", { name: /Tecnologías/i }),
    ).toBeNull();

    const solucionesFooterNav = within(footer).getByRole("navigation", {
      name: /Soluciones solares en el pie de página/i,
    });
    const solucionesFooterLinks = within(solucionesFooterNav).getAllByRole("link");
    expect(solucionesFooterLinks).toHaveLength(FOOTER_SOLUTION_LINKS.length);
  });

  it("integra el flujo completo Hero (foto fija sin carrusel + CTA Cotizar) + Laboratorio (4 pestañas) + Drawer accesible (RF-4 a RF-25)", () => {
    const { container } = render(<TecnologiasPage />);

    // Hero: foto fija única, sin controles de carrusel, CTA Cotizar -> /cotizador
    const hero = container.querySelector<HTMLElement>(
      '[data-tecnologias-hero="true"]',
    );
    expect(hero).not.toBeNull();
    const heroImgs = hero!.querySelectorAll<HTMLImageElement>("img");
    expect(heroImgs).toHaveLength(1);
    expect(heroImgs[0]).toHaveAttribute("src", TECH_IMAGE_PATHS.hero);
    expect(hero!.querySelector(".slide-bar, .pause-btn")).toBeNull();

    const heroCta = within(hero!).getByRole("link", { name: /Cotizar/i });
    expect(heroCta).toHaveAttribute("href", "/cotizador");

    // Laboratorio: navegar por las 4 pestañas y verificar imagen local + ficha técnica en Drawer
    const tablist = screen.getByRole("tablist", {
      name: /Tecnologías Panelios/i,
    });
    const tabs = within(tablist).getAllByRole("tab");
    expect(tabs).toHaveLength(4);

    for (let i = 0; i < TECH_TAB_KEYS.length; i += 1) {
      const key = TECH_TAB_KEYS[i];
      const spec = TECH_CATALOG[key];
      fireEvent.click(tabs[i]);
      expect(tabs[i]).toHaveAttribute("aria-selected", "true");
      expect(screen.getByTestId("tech-product-card-img")).toHaveAttribute(
        "src",
        spec.imageSrc,
      );

      // Ninguna imagen del documento usa URL externa
      const allImgs = Array.from(
        container.querySelectorAll<HTMLImageElement>("img"),
      );
      for (const img of allImgs) {
        const src = img.getAttribute("src") ?? "";
        expect(src).not.toMatch(/^https?:\/\//i);
      }
    }

    // Abrir Drawer en la pestaña activa (04 Anclaje Panelios) y cerrar con Escape
    const triggerBtn = screen.getByRole("button", {
      name: /Ver especificaciones técnicas/i,
    });
    triggerBtn.focus();
    fireEvent.click(triggerBtn);

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveTextContent(TECH_CATALOG.anclaje.modelName);

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(triggerBtn);
  });

  it("garantiza 0 menciones a Pylontech y 0 URLs externas de imágenes tanto en el DOM renderizado como en todos los módulos de tecnologías (RF-5, RF-9)", () => {
    const { container } = render(<TecnologiasPage />);

    // Verificar DOM en las 4 pestañas (incluyendo Drawer abierto en Batería)
    const tablist = screen.getByRole("tablist", {
      name: /Tecnologías Panelios/i,
    });
    const tabs = within(tablist).getAllByRole("tab");

    for (const tab of tabs) {
      fireEvent.click(tab);
      expect((container.textContent ?? "").toLowerCase()).not.toContain(
        "pylontech",
      );
      const imgs = Array.from(
        container.querySelectorAll<HTMLImageElement>("img"),
      );
      for (const img of imgs) {
        expect(img.getAttribute("src") ?? "").not.toMatch(/^https?:\/\//i);
      }
    }

    // Abrir Drawer en 03 Batería Huawei LUNA2000 y verificar 0 Pylontech
    fireEvent.click(tabs[2]);
    fireEvent.click(
      screen.getByRole("button", { name: /Ver especificaciones técnicas/i }),
    );
    expect((container.textContent ?? "").toLowerCase()).not.toContain(
      "pylontech",
    );
    fireEvent.keyDown(document, { key: "Escape" });

    // Verificar código fuente de todos los módulos de tecnologías
    for (const relFile of TECNOLOGIAS_MODULE_FILES) {
      const fullPath = path.resolve(process.cwd(), relFile);
      const source = fs.readFileSync(fullPath, "utf-8");
      // Ninguna referencia real a Pylontech fuera de comentarios de contrato
      const withoutComments = source
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/\/\/.*$/gm, "");
      expect(withoutComments.toLowerCase()).not.toContain("pylontech");
      expect(withoutComments).not.toMatch(
        /https?:\/\/[^\s"'`)]+\.(?:jpg|jpeg|png|webp|avif|svg)/i,
      );
    }
  });
});

describe("Auditoría integral Spec 013 T6 — paleta, marca, ausencia de Pylontech/URLs externas y Footer intacto (RF-3, RF-5, RF-9, RNF-1)", () => {
  it("garantiza 0 colores retirados, 0 #00C2CB/#0891B2, 0 Pylontech/US5000, 0 URLs externas, 0 text-transform: uppercase, 0 background-clip: text y 0 Solar Wave en todos los módulos de tecnologías", () => {
    const violations: string[] = [];

    for (const relFile of TECNOLOGIAS_MODULE_FILES) {
      const fullPath = path.resolve(process.cwd(), relFile);
      const source = fs.readFileSync(fullPath, "utf-8");

      const retiredMatches = findRetiredPaletteMatches(source);
      if (retiredMatches.length > 0) {
        violations.push(`${relFile}: colores retirados [${retiredMatches.join(", ")}]`);
      }

      if (/#00c2cb\b|#0891b2\b/i.test(source)) {
        violations.push(`${relFile}: contiene cian externo (#00C2CB o #0891B2)`);
      }

      if (/pylontech|us5000/i.test(source)) {
        violations.push(`${relFile}: contiene referencia a Pylontech o US5000`);
      }

      if (/https?:\/\//i.test(source)) {
        violations.push(`${relFile}: contiene URL externa (http:// o https://)`);
      }

      if (/text-transform\s*:\s*uppercase/i.test(source)) {
        violations.push(`${relFile}: contiene text-transform: uppercase`);
      }

      if (/(?:-webkit-)?background-clip\s*:\s*text/i.test(source)) {
        violations.push(`${relFile}: contiene background-clip: text`);
      }

      if (/solar\s*wave/i.test(source)) {
        violations.push(`${relFile}: contiene referencia a Solar Wave`);
      }
    }

    expect(violations).toEqual([]);
  });

  it("mantiene 0 menciones a US5000 y Solar Wave en el DOM renderizado de /tecnologias y conserva exactamente los 4 enlaces de Empresa en Footer (Financiamiento, Nosotros, Postventa, Cotizador)", () => {
    expect(FOOTER_NAV_LINKS).toEqual([
      { key: "financiamiento", label: "Financiamiento", href: "/financiamiento" },
      { key: "nosotros", label: "Nosotros", href: "/nosotros" },
      { key: "postventa", label: "Postventa", href: "/postventa" },
      { key: "cotizador", label: "Cotizador", href: "/cotizador" },
    ]);

    const { container } = render(<TecnologiasPage />);
    const tablist = screen.getByRole("tablist", {
      name: /Tecnologías Panelios/i,
    });
    const tabs = within(tablist).getAllByRole("tab");

    for (const tab of tabs) {
      fireEvent.click(tab);
      const text = container.textContent ?? "";
      expect(text).not.toMatch(/pylontech|us5000/i);
      expect(text).not.toMatch(/solar\s*wave/i);
    }

    const footer = container.querySelector("footer");
    expect(footer).not.toBeNull();
    const empresaNav = within(footer!).getByRole("navigation", {
      name: /Empresa en el pie de página/i,
    });
    const empresaLinks = within(empresaNav).getAllByRole("link");
    expect(
      empresaLinks.map((link) => ({
        label: link.textContent?.trim(),
        href: link.getAttribute("href"),
      })),
    ).toEqual([
      { label: "Financiamiento", href: "/financiamiento" },
      { label: "Nosotros", href: "/nosotros" },
      { label: "Postventa", href: "/postventa" },
      { label: "Cotizador", href: "/cotizador" },
    ]);
  });
});
